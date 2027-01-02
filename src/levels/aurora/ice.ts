/**
 * The fjord's skin: one surface of snow and wind-polished ice, sawn along the slab's edge, the bay and the tide crack.
 * Everything is painted in flat tones: snow in tongues with one crisp edge, ice in four blues with a few bold white cracks and one deeper layer that moves
 * against them as one looks round. The cut faces show the same blues in layers. The tide crack is a jigsaw of loose floes.
 */
import * as THREE from 'three';
import type { Engine } from '@/render/engine';
import { depthMaterialFor, patchMaterial, type Patch } from '@/render/patch';
import { Rng } from '@/core/rng';
import { clamp01, damp, noise2, smooth } from '@/core/math';
import { AURORA_GLSL, AURORA_UNIFORMS } from './aurora';
import { CRACK, ICE_BOTTOM, MOUTH, bayD, crackD, drawn, driftAt, glacierD, hullD, landD, ridgeD, roads, surface } from './land';
import { Cutter, skirt } from './snowfield';

export const uTex = { tIce: { value: null as THREE.Texture | null }, tTracks: { value: null as THREE.Texture | null } };
/** x = how far the tide crack is open, y = tremble, z = light trapped in the ice (0..1 more) */
export const uFloe = { value: new THREE.Vector4(0, 0, 0, 0) };

/** paint, linear, ready for GLSL */
const ink = (hex: string): string => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };
/** how far (units) the r and g channel of the ice texture reach, and how often it repeats */
const TILE = 0.052, REACH = (1 / TILE / 9).toFixed(3);
/** the palette of the whole diorama: white, pale blue and violet for snow, four flat greens-to-blues for ice */
const PAINT = /* glsl */`
const vec3 SNOW = ${ink('#dfe9fa')}, SNOW_B = ${ink('#c3d3f5')}, SNOW_V = ${ink('#a9b7ec')}, /* the same three beside a road, by day: deeper, so that the road stays the lightest thing there */ NEAR = ${ink('#c3d2f3')}, NEAR_B = ${ink('#abbfee')}, NEAR_V = ${ink('#98a9e8')}, BANK = ${ink('#8ea3ea')}, ROAD = ${ink('#eff0f6')}, ROAD_B = ${ink('#cfc6e2')}, ROCK_A = ${ink('#8d93bd')}, ROCK_B = ${ink('#646b9c')};
const vec3 ICE_W = ${ink('#e6f7f8')}, ICE_A = ${ink('#b5e6ee')}, ICE_B = ${ink('#86d0e6')}, ICE_C = ${ink('#5cb2da')}, ICE_D = ${ink('#3f8fca')};
uniform sampler2D tIce;
vec3 iceTone(float t, float w){ vec3 c = mix(ICE_A, ICE_B, celStep(.26, t, w)); c = mix(c, ICE_C, celStep(.52, t, w)); return mix(c, ICE_D, celStep(.78, t, w)); }
/** a drawn fracture: d and half width in units, fw = size of a pixel. Far away it thins out instead of flickering */
float iceLine(float d, float h, float fw){ float w = max(h, fw*.6); return smoothstep(w + fw*.7, w - fw*.7, d)*min(1., h/(fw*.6)); }
/** bright edge of anything cut or broken: where the surface bends sharply */
float iceEdge(vec3 n, vec3 p){ return smoothstep(5., 9., length(fwidth(n))/max(length(fwidth(p)), 1e-4)); }
`;
/** the lights of the north on something polished, cut into strips of two strengths */
const STRIPS = /* glsl */`{ float al = max(au_.r, max(au_.g, au_.b)), aw = max(fwidth(al)*.8, .015); reflectedLight.indirectSpecular += au_/max(al, 1e-3)*(smoothstep(.07 - aw, .07 + aw, al)*.13 + smoothstep(.26 - aw, .26 + aw, al)*.20 + smoothstep(.62 - aw, .62 + aw, al)*.26)*uAur.w`;

/** the snow-and-ice material. Needs attribute aSurf = (ice 0..1, slope rock 0..1, distance to a floe's edge, pressure 0..1) */
function surfacePatch(floes?: { uT: THREE.IUniform; uQ: THREE.IUniform; n: number }): Patch {
  return {
    key: `aurSurf3:${floes ? floes.n : 0}`,
    uniforms: { ...AURORA_UNIFORMS, tIce: uTex.tIce, tTracks: uTex.tTracks, uFloe, ...(floes ? { uFT: floes.uT, uFQ: floes.uQ } : {}) },
    vertexPars: /* glsl */`attribute vec4 aSurf; attribute float aRoad; varying vec4 vSurf; varying vec3 vRest; varying float vRoad; ${floes ? FLOE_VERT(floes.n) : ''}`,
    vertexNormal: floes ? 'objectNormal = floeN(objectNormal);' : '', vertexPos: /* glsl */`vRest = position; vSurf = aSurf; vRoad = aRoad; ${floes ? 'transformed = floeP(transformed);' : ''}`,
    fragPars: /* glsl */`${AURORA_GLSL}${PAINT} uniform sampler2D tTracks; uniform vec4 uFloe; varying vec4 vSurf; varying vec3 vRest; varying float vRoad; float gI; vec2 gSl; vec3 gAlb;`,
    fragColor: /* glsl */`
      vec2 xz = vRest.xz; float fw = length(fwidth(xz))*.7 + 1e-4; vec4 tr = texture2D(tTracks, xz/vec2(60., 52.) + .5); gSl = (tr.rg - .5)*2.5; vec3 V = normalize(cameraPosition - vWPos);
      vec2 rp = vec2(dot(xz, vec2(.93, .37)), dot(xz, vec2(-.37, .93))); vec4 n1 = texture2D(tNoiseA, xz*.043); float big = texture2D(tNoiseA, rp*vec2(.015, .046)).r, fin = texture2D(tNoiseA, rp*vec2(.040, .13) + .37).r;
      // snow: the wind lays it in tongues, each with a soft blue back and one crisp edge
      float q = (big*.76 + fin*.24)*3.6, cw = fwidth(q), k = fract(q), calm = smoothstep(.36, .60, n1.a)*smoothstep(.45, .12, cw), back = smoothstep(.34, .95, k)*(1. - smoothstep(1. - max(cw*1.2, .015), 1., k));
      // rd = how far outside the edge of the nearest road, by = that it lies near one and it is day
      float rd = vRoad - 1.46 - (texture2D(tNoiseA, xz*.055).r - .5)*.42, lit_ = 1. - smoothstep(.10, .55, uNight), by = lit_*smoothstep(4.4, 2.4, rd); vec3 sA = mix(SNOW, NEAR, by), sB = mix(SNOW_B, NEAR_B, by), sV = mix(SNOW_V, NEAR_V, by);
      vec3 snow = mix(sA, sB, back*(.30 + .55*calm)); snow = mix(snow, sV, celStep(.80, k, .02)*back*calm*.30);
      // where people went: warm trodden snow with a blue edge; footpaths and runners are only the blue
      float road = tr.b, sunny = dot(gSl, uCelDir.xz); snow = mix(snow, sV, (1. - celStep(.52 + (fin - .5)*.5, rd, .02))*lit_*.8); snow = mix(snow, mix(SNOW_V, BANK, lit_), max(celStep(.17, road, .05)*.72, (1. - celStep(.17, rd, .02))*lit_)); float R = celStep(.55, road + (fin - .5)*.10, .04); snow = mix(snow, ROAD, R); snow = mix(snow, mix(SNOW_V, ROAD_B, R), celStep(.36, tr.a, .05)*(.45 + .35*R));
      snow = mix(snow, vec3(1.)*ICE_W, celStep(.16, sunny, .04)*(1. - R)*.5*(1. - .8*by));
      // ice: swept clean in a few big lakes
      float f = (vSurf.x + (n1.r - .5)*.26 + (fin - .5)*.16)*(1. - smoothstep(.12, .5, road)); float I = celStep(.50, f, .008); vec3 col = snow; gI = I;
      if (I > .003){
        vec3 rd = refract(-V, vec3(0., 1., 0.), 1./1.31); vec2 off = rd.xz/max(-rd.y, .45); vec4 s0 = texture2D(tIce, xz*${TILE}), s1 = texture2D(tIce, (xz + off*.75).yx*${TILE} + vec2(.37, .11));
        float th = smoothstep(.50, .86, f)*.42 + n1.a*.62 + (big - .5)*.30; vec3 ic = iceTone(th, .012); ic = mix(ICE_W, ic, celStep(.545, f, .008));    // a pale lip where the snow ends
        ic = mix(ic, ICE_A, iceLine(s1.g*${REACH}, .04 + .16*s1.a*s1.a, fw)*.42); ic = mix(ic, ICE_W, celStep(.30, s1.b, .05)*.38*smoothstep(.09, .03, fw));                    // what is frozen in, deeper down
        ic = mix(ic, ICE_W, iceLine(s0.r*${REACH}, .015 + .075*s0.a*s0.a, fw)*.92); ic = mix(ic, ICE_A, celStep(.60, vSurf.w*.8 + (fin - .5)*.7, .02)*.75);                 // cracks on top, crushed white where it grinds
        float g = dot(xz + V.xz*2.4, vec2(.80, -.60))*.070 + (n1.r - .5)*.02, s = fract(g), gw = max(fwidth(g), .004), sh = smoothstep(.40, .52, big);                          // slanted panes of shine that slide as one looks round
        ic = mix(ic, ICE_W, (celStep(.70, s, gw) - celStep(.86, s, gw))*sh*.26); ic *= mix(vec3(1.), vec3(.74, .80, .93), celStep(.36, tr.a, .05)*(1. - smoothstep(.12, .4, road))); col = mix(snow, ic, I);
      }
      // rock where the snow cannot hold on: two flat tones, cut on the slant
      { float rk = celStep(.5, vSurf.y + (fin - .5)*.5, .02), fc = texture2D(tNoiseA, vec2(vRest.x*.05 + vRest.y*.09, vRest.z*.05 - vRest.y*.04)).r; col = mix(col, mix(ROCK_A, ROCK_B, celStep(.52, fc, .02)), rk); gI *= 1. - rk; }
      ${floes ? /* glsl */`{ float sd = vSurf.z + (fin - .5)*.05, open = uFloe.x, warn = uFloe.y; float ln = iceLine(sd, .035 + .05*warn + .10*open, fw); col = mix(col, mix(mix(ICE_C, ICE_W, warn), ICE_W, open), ln*mix(.75, 1., max(open, warn))); }` : ''}
      // after dark the snow and the ice sink into blue and the road stays: still the lightest shape in the picture
      col *= mix(vec3(1.), mix(vec3(.46, .56, .78), vec3(.96, .97, 1.), R*(1. - I)), uNight);
      gAlb = col; diffuseColor.rgb = col;`,
    fragRough: 'roughnessFactor = mix(.95, .34, gI);',
    fragNormal: /* glsl */`{ vec3 wn = normalize(normalize(vWNrm) - vec3(gSl.x, 0., gSl.y)*.55*(1. - gI)); normal = normalize((viewMatrix*vec4(wn, 0.)).xyz); }`,
    fragLight: /* glsl */`{ vec3 wn = inverseTransformDirection(normal, viewMatrix); reflectedLight.indirectDiffuse += aurLight(vWPos, wn)*gAlb*uAur.z*(1. - .35*gI);
      if (gI > .01 && uAur.x > .002){ vec3 V = normalize(cameraPosition - vWPos), au_ = aurMirror(vWPos, reflect(-V, vec3(0., 1., 0.)), 1.2); ${STRIPS}*gI*(.55 + .6*(1. - V.y)); } } }`,
  };
}
const FLOE_VERT = (n: number): string => /* glsl */`attribute vec4 aFloe; uniform vec4 uFT[${n}], uFQ[${n}]; vec3 qr(vec4 q, vec3 v){ return v + 2.*cross(q.xyz, cross(q.xyz, v) + q.w*v); } vec3 floeN(vec3 n){ return qr(uFQ[int(aFloe.w + .5)], n); } vec3 floeP(vec3 p){ int i = int(aFloe.w + .5); return qr(uFQ[i], p - aFloe.xyz) + aFloe.xyz + uFT[i].xyz; }`;

/** cut faces: a cap of snow, then the ice in flat layers from pale to deep, with a few cracks and frozen air */
function wallPatch(floes?: { uT: THREE.IUniform; uQ: THREE.IUniform; n: number }): Patch {
  return {
    key: `aurWall2:${floes ? floes.n : 0}`, uniforms: { ...AURORA_UNIFORMS, tIce: uTex.tIce, uFloe, ...(floes ? { uFT: floes.uT, uFQ: floes.uQ } : {}) },
    vertexPars: /* glsl */`attribute float aTop, aExtra; varying float vTop; varying vec3 vRest; ${floes ? FLOE_VERT(floes.n) : ''}`, vertexNormal: floes ? 'objectNormal = floeN(objectNormal);' : '', vertexPos: `vRest = position; vTop = aTop; ${floes ? 'transformed = floeP(transformed);' : ''}`,
    fragPars: /* glsl */`${AURORA_GLSL}${PAINT} uniform vec4 uFloe; varying float vTop; varying vec3 vRest; vec3 gAlb; float gCap;`,
    fragColor: /* glsl */`{ float s = vRest.x + vRest.z, y = vRest.y, dep = vTop - y, fw = length(fwidth(vRest))*.7 + 1e-4; float a = texture2D(tNoiseA, vec2(s*.022, .23)).r, b = texture2D(tNoiseA, vec2(s*.075, y*.03 + .6)).r;
      gCap = 1. - celStep(mix(.05, .20, smoothstep(.02, .12, vTop)) + (b - .5)*.16, dep, .008); float t = dep*.52 + (a - .5)*.46 + (b - .5)*.10; vec4 k = texture2D(tIce, vec2(s*.050, y*.085 + .3));
      vec3 c = iceTone(t, .012); c = mix(ICE_W, c, celStep(.10, t, .012)); float sl = fract(s*.17 + y*.30 + a*.6), sw = max(fwidth(s*.17 + y*.30), .004); c = mix(c, ICE_A, (celStep(.62, sl, sw) - celStep(.80, sl, sw))*.30);
      c = mix(c, ICE_W, iceLine(k.r*${REACH}, .012 + .07*k.a*k.a, fw)*.8); c = mix(c, ICE_W, celStep(.34, k.b, .05)*.45*smoothstep(.09, .03, fw)); gAlb = mix(c, mix(SNOW_B, SNOW, celStep(.5, b, .02)), gCap)*mix(vec3(1.), vec3(.54, .63, .82), uNight); diffuseColor.rgb = gAlb; }`,
    fragRough: 'roughnessFactor = mix(.40, .95, gCap);',
    // ice in the shade is not violet like everything else: a little of the day comes through it
    fragLight: /* glsl */`reflectedLight.indirectDiffuse += gAlb*(1. - gCap)*(vec3(.02, .14, .17) + vec3(.03, .12, .14)*uFloe.x)*(1. - .55*gLit) + aurLight(vWPos, vec3(0., .5, 0.))*gAlb*uAur.z*.7;`,
  };
}

/** floes adrift in the bay: x, z, radius */
export const ADRIFT: [number, number, number][] = [[22.6, 19.7, 2.15], [26.7, 17.3, 1.45], [17.9, 22.7, 1.55], [26.6, 22.9, 1.75], [21.4, 23.9, 1.0], [14.3, 24.5, 1.05], [19.2, 19.3, 0.62], [28.6, 20.0, 0.7], [23.5, 16.4, 0.6], [16.2, 24.9, 0.5], [24.4, 24.9, 0.55]];
interface Floe { bay?: boolean; x: number; z: number; r: number; t: THREE.Vector3; v: THREE.Vector3; ax: THREE.Vector3; a: number; w: number; aim: number; sink: number; ph: number }
const iceness = (x: number, z: number): number => { const d = landD(x, z); return clamp01((1 - smooth(0.12, 0.55, driftAt(x, z))) * smooth(-0.5, -1.9, d)) * (1 - smooth(-1.6, 0.2, glacierD(x, z))); };

/** distance to the middle of the nearest road one can see, at most 9 */
const LINE = roads.map((q) => Array.from({ length: Math.ceil((q.length - MOUTH) / 0.5) + 1 }, (_, i) => q.at(Math.min(q.length, MOUTH + i * 0.5))));
const roadD = (x: number, z: number): number => { let d = 9; for (const l of LINE) for (let i = 0; i + 1 < l.length; i++) { const a = l[i], b = l[i + 1]; if (Math.abs(a.x - x) > d + 1 || Math.abs(a.z - z) > d + 1) continue; const bx = b.x - a.x, bz = b.z - a.z, t = clamp01(((x - a.x) * bx + (z - a.z) * bz) / (bx * bx + bz * bz || 1e-9)); d = Math.min(d, Math.hypot(x - a.x - bx * t, z - a.z - bz * t)); } return d; };
/** where the ice grinds: ridges, the tide crack, the ship's sides, the shore */
const pressure = (x: number, z: number): number => Math.max(smooth(-2.6, 0.1, ridgeD(x, z)), 0.8 * smooth(-0.9, 0.3, crackD(x, z)), smooth(-2.4, -0.2, hullD(x, z)), 0.4 * smooth(-2.6, -1.0, landD(x, z)), 0.5 * smooth(-0.9, 0, bayD(x, z)));
export class Fjord {
  readonly group = new THREE.Group(); private floes: Floe[] = []; private T: THREE.Vector4[] = []; private Q: THREE.Vector4[] = []; private open = 0; private goal = 0; private kick = 0; private shake = 0; private geos: THREE.BufferGeometry[] = [];
  readonly surf: THREE.MeshStandardMaterial; readonly wall: THREE.MeshStandardMaterial;
  /** rim = distance to the edge of the island, positive inside */
  constructor(engine: Engine, rim: (x: number, z: number) => number) {
    const low = engine.quality.name === 'low';
    const base = Cutter.grid(-30, -26, 30, 26, low ? 0.4 : 0.25); base.cut(rim).cut((x, z) => -bayD(x, z)); const crackArea = base.clone(); const ground = base.cut((x, z) => -crackD(x, z)).pack(); crackArea.cut(crackD).pack();
    this.T.push(new THREE.Vector4()); this.Q.push(new THREE.Vector4(0, 0, 0, 1)); const still = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.setAttribute('aFloe', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 4), 4)) as THREE.BufferGeometry; const base0 = still(this.top(ground));
    // cut faces wherever the ice ends: slab edge, bay, crack
    const onIce = (x: number, z: number): boolean => landD(x, z) < 0.35; const edges = ground.rim().filter(([a, b]) => onIce((ground.x[a] + ground.x[b]) / 2, (ground.z[a] + ground.z[b]) / 2));
    const rel = (x: number, y: number, z: number): number => 0.10 * (noise2(x * 0.9 + z * 1.1, y * 2.2) - 0.5) + 0.06 * (noise2(x * 2.6 - z * 2.3, y * 4) - 0.5);
    const wall0 = still(skirt(ground, edges, surface, (x, z) => ICE_BOTTOM + 0.30 * (noise2(x * 0.45, z * 0.45) - 0.5) + 0.12 * (noise2(x * 1.9, z * 1.9) - 0.5), { rows: low ? 4 : 7, relief: (x, y, z, k) => (k === 0 ? 0 : 0.03 + rel(x, y, z) - 0.02 * smooth(0.7, 1, k)) }));
    // the jigsaw
    const rng = new Rng('floes'), seeds: { x: number; z: number }[] = []; for (const l of CRACK) for (let i = 0; i < l.length - 1; i++) { const [ax, az] = l[i], [bx, bz] = l[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 1.95)), nx = -(bz - az) / L, nz = (bx - ax) / L; for (let k = 0; k < n; k++) { const t = (k + rng.range(0.25, 0.75)) / n, two = rng.chance(0.5), s = rng.range(0.6, 0.9); for (const q of two ? [-s, s] : [rng.range(-0.25, 0.25)]) seeds.push({ x: ax + (bx - ax) * t + nx * q + rng.range(-0.2, 0.2), z: az + (bz - az) * t + nz * q + rng.range(-0.2, 0.2) }); } }
    const tops: THREE.BufferGeometry[] = [], sides: THREE.BufferGeometry[] = [];
    seeds.forEach((s) => {
      const c = crackArea.clone(); { const keep: number[] = []; for (let i = 0; i < c.tri.length; i += 3) { const x = c.x[c.tri[i]], z = c.z[c.tri[i]]; if (Math.hypot(x - s.x, z - s.z) < 3.4) keep.push(c.tri[i], c.tri[i + 1], c.tri[i + 2]); } c.tri = keep; c.pack(); }
      const near = seeds.filter((q) => q !== s && Math.hypot(q.x - s.x, q.z - s.z) < 5.2); const bis = near.map((q) => { const dx = q.x - s.x, dz = q.z - s.z, l = Math.hypot(dx, dz), mx = (q.x + s.x) / 2, mz = (q.z + s.z) / 2; return (x: number, z: number): number => -((x - mx) * dx + (z - mz) * dz) / l; });
      for (const f of bis) { if (!c.tri.length) return; c.cut(f).pack(); } if (c.tri.length < 9) return; const id = this.floes.length + 1; let X = 0, Z = 0; for (let i = 0; i < c.x.length; i++) { X += c.x[i]; Z += c.z[i]; } X /= c.x.length; Z /= c.z.length; let r = 0, shore = -9; for (let i = 0; i < c.x.length; i++) { r = Math.max(r, Math.hypot(c.x[i] - X, c.z[i] - Z)); shore = Math.max(shore, landD(c.x[i], c.z[i])); } const Y = surface(X, Z) - 0.3;
      const ed = (x: number, z: number): number => { let d = crackD(x, z); for (const f of bis) d = Math.min(d, f(x, z)); return d; }; const g = this.top(c, ed), sk = skirt(c, c.rim(), surface, () => -0.62, { rows: low ? 2 : 3, relief: (x, y, z, k) => (k === 0 ? 0 : -0.02 - 0.14 * k * k + 0.05 * (noise2(x * 2 + z, y * 3) - 0.5)) });
      for (const q of [g, sk]) { const n = q.attributes.position.count, f = new Float32Array(n * 4); for (let i = 0; i < n; i++) { f[i * 4] = X; f[i * 4 + 1] = Y; f[i * 4 + 2] = Z; f[i * 4 + 3] = id; } q.setAttribute('aFloe', new THREE.BufferAttribute(f, 4)); } tops.push(g); sides.push(sk);
      const th = rng.range(0, 6.28), soft = Math.max(smooth(-0.15, -1.1, shore), 0.4 * smooth(-0.6, -1.2, landD(X, Z))) /* nearly fast to the shore */; this.floes.push({ x: X, z: Z, r, t: new THREE.Vector3(), v: new THREE.Vector3(), ax: new THREE.Vector3(Math.cos(th), 0, Math.sin(th)), a: 0, w: 0, aim: (rng.range(0.10, 0.30) + (rng.chance(0.3) ? rng.range(0.25, 0.5) : 0)) * soft, sink: (rng.chance(0.46) ? rng.range(0.62, 1.0) : rng.range(0.08, 0.24)) * soft, ph: rng.range(0, 6.28) }); this.T.push(new THREE.Vector4()); this.Q.push(new THREE.Vector4(0, 0, 0, 1));
    });
    ADRIFT.forEach(([x0, z0, r0]) => { if (rim(x0, z0) < r0 + 0.5) return; // none may stick out over the falls
      const c = Cutter.grid(x0 - r0 * 1.3, z0 - r0 * 1.3, x0 + r0 * 1.3, z0 + r0 * 1.3, Math.max(0.14, r0 * 0.13)), n = rng.int(6, 8), P: [number, number, number][] = []; for (let k = 0; k < n; k++) { const a = ((k + rng.range(-0.28, 0.28)) / n) * 6.2832; P.push([Math.cos(a), Math.sin(a), r0 * rng.range(0.78, 1.08)]); }
      const f0 = (x: number, z: number): number => { let d = 9; for (const [nx, nz, l] of P) d = Math.min(d, l - (x - x0) * nx - (z - z0) * nz); return d + 0.10 * (noise2(x * 2.4, z * 2.4) - 0.5); }; c.cut(f0).pack(); const id = this.floes.length + 1; const g = this.top(c, () => 1), sk = skirt(c, c.rim(), surface, () => -0.95, { rows: low ? 3 : 5, relief: (x, y, z, k) => (k === 0 ? 0 : 0.05 - 0.55 * k * k + 0.09 * (noise2(x * 2 + z, y * 3) - 0.5)) }); const S = g.attributes.aSurf as THREE.BufferAttribute; for (let i = 0; i < S.count; i++) S.setX(i, 0.25 * S.getX(i));
      for (const q of [g, sk]) { const m = q.attributes.position.count, f = new Float32Array(m * 4); for (let i = 0; i < m; i++) { f[i * 4] = x0; f[i * 4 + 1] = -0.4; f[i * 4 + 2] = z0; f[i * 4 + 3] = id; } q.setAttribute('aFloe', new THREE.BufferAttribute(f, 4)); } tops.push(g); sides.push(sk);
      const th = rng.range(0, 6.28); this.floes.push({ bay: true, x: x0, z: z0, r: r0, t: new THREE.Vector3(), v: new THREE.Vector3(), ax: new THREE.Vector3(Math.cos(th), 0, Math.sin(th)), a: 0, w: 0, aim: 0, sink: 0.10, ph: rng.range(0, 6.28) }); this.T.push(new THREE.Vector4()); this.Q.push(new THREE.Vector4(0, 0, 0, 1));
    });
    const F = { uT: { value: this.T }, uQ: { value: this.Q }, n: this.T.length }; this.surf = patchMaterial(new THREE.MeshStandardMaterial({ roughness: 0.8 }), surfacePatch(F)); this.wall = patchMaterial(new THREE.MeshStandardMaterial({ roughness: 0.3 }), wallPatch(F)); this.surf.name = 'aurora-surface'; this.wall.name = 'aurora-icewall'; for (const m of [this.surf, this.wall]) { m.userData.noCaustics = m.userData.noWet = true; m.userData.ink = 0; } this.wall.userData.noSSR = true;
    this.add(merge([base0, ...tops]), this.surf, 'surface').customDepthMaterial = depthMaterialFor(this.surf); this.add(merge([wall0, ...sides]), this.wall, 'icewall').customDepthMaterial = this.group.children[0].customDepthMaterial /* same floes, one program */;
  }
  private add(g: THREE.BufferGeometry, m: THREE.Material, name: string): THREE.Mesh { const o = new THREE.Mesh(g, m); o.name = name; o.castShadow = o.receiveShadow = true; this.group.add(o); this.geos.push(g); return o; }
  private top(c: Cutter, edge?: (x: number, z: number) => number): THREE.BufferGeometry {
    const n = c.x.length, P = new Float32Array(n * 3), N = new Float32Array(n * 3), S = new Float32Array(n * 4), W = new Float32Array(n), e = 0.22; for (let i = 0; i < n; i++) { const x = c.x[i], z = c.z[i], y = drawn(x, z), dx = (surface(x + e, z) - surface(x - e, z)) / (2 * e), dz = (surface(x, z + e) - surface(x, z - e)) / (2 * e), l = Math.hypot(dx, 1, dz); P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; N[i * 3] = -dx / l; N[i * 3 + 1] = 1 / l; N[i * 3 + 2] = -dz / l; S[i * 4] = iceness(x, z); S[i * 4 + 1] = y > 1.6 ? smooth(0.7, 1.35, Math.hypot(dx, dz)) : 0; S[i * 4 + 2] = edge ? edge(x, z) : 1; S[i * 4 + 3] = pressure(x, z); W[i] = roadD(x, z); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('aSurf', new THREE.BufferAttribute(S, 4)); g.setAttribute('aRoad', new THREE.BufferAttribute(W, 1)); g.setIndex(c.tri); return g;
  }
  /** the mechanism: warn → tremble, active → break, idle → freeze over */
  mech(phase: 'warn' | 'active' | 'idle', p: number): void {
    if (phase === 'warn') { this.shake = p; this.goal = 0; } else if (phase === 'active') { if (this.goal === 0) { this.kick = 1; } this.shake = 0; this.goal = p < 0.8 ? 1 : 1 - smooth(0.8, 1, p); } else { this.shake = 0; this.goal = 0; }
  }
  get opening(): number { return this.open; }
  floeAt(i: number): { x: number; z: number } { return this.floes[i % this.floes.length]; } get count(): number { return this.floes.length; }
  update(dt: number, t: number): void {
    this.open = damp(this.open, this.goal, this.goal > this.open ? 7 : 1.1, dt); const o = this.open < 0.002 ? 0 : this.open; uFloe.value.x = o; uFloe.value.y = this.shake;
    const still = o === 0 && this.shake === 0 && this.kick === 0; for (let i = 0; i < this.floes.length; i++) {
      const f = this.floes[i], T = this.T[i + 1], Q = this.Q[i + 1]; if (f.bay) { const k = 1 / (0.6 + f.r); f.a = (0.030 + 0.05 * o) * k * 1.6 * Math.sin(t * 0.9 * k + f.ph); T.set(0.30 * Math.sin(t * 0.05 + f.ph) + 0.06 * Math.sin(t * 0.31 + f.ph * 3), -f.sink + 0.030 * Math.sin(t * 1.1 * k + f.ph * 2) * (1 + 2 * o), 0.26 * Math.cos(t * 0.043 + f.ph * 2), 0); const y = 0.10 * Math.sin(t * 0.037 + f.ph * 5), s = Math.sin(f.a / 2); Q.set(f.ax.x * s, Math.sin(y / 2), f.ax.z * s, 1).normalize(); continue; } if (still && f.a === 0) continue; if (this.kick) { f.v.y = 1.6 + 2.6 * Math.abs(Math.sin(f.ph * 7)); f.w = (Math.sin(f.ph * 3) > 0 ? 1 : -1) * (2.2 + 2 * Math.abs(Math.cos(f.ph * 5))); }
      const wy = -f.sink * o + 0.07 * o * Math.sin(t * 1.9 + f.ph + f.x * 0.5) + this.shake * 0.035 * Math.sin(t * 47 + f.ph * 9), wa = f.aim * o * (Math.sin(f.ph * 3) > 0 ? 1 : -1) + 0.09 * o * Math.sin(t * 1.5 + f.ph * 2) + this.shake * 0.016 * Math.sin(t * 53 + f.ph * 5);
      f.v.y += ((wy - f.t.y) * 60 - f.v.y * 6.5) * dt; f.t.y += f.v.y * dt; f.w += ((wa - f.a) * 46 - f.w * 5) * dt; f.a += f.w * dt; const lx = Math.sin(f.ph * 5) * 0.16 * o, lz = Math.cos(f.ph * 4) * 0.16 * o; f.t.x += (lx - f.t.x) * Math.min(1, dt * 3); f.t.z += (lz - f.t.z) * Math.min(1, dt * 3);
      if (still && Math.abs(f.a) + Math.abs(f.t.y) + Math.abs(f.w) < 0.004) { f.a = f.w = 0; f.t.set(0, 0, 0); f.v.set(0, 0, 0); } T.set(f.t.x, f.t.y, f.t.z, 0); const s = Math.sin(f.a / 2); Q.set(f.ax.x * s, 0, f.ax.z * s, Math.cos(f.a / 2));
    } this.kick = 0;
  }
  dispose(): void { for (const g of this.geos) g.dispose(); this.group.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; m?.dispose(); }); }
}
function merge(gs: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry(); let nv = 0, ni = 0; for (const g of gs) { nv += g.attributes.position.count; ni += g.index!.count; } for (const k of Object.keys(gs[0].attributes)) { const s = gs[0].attributes[k].itemSize, a = new Float32Array(nv * s); let o = 0; for (const g of gs) { a.set(g.attributes[k].array as Float32Array, o); o += g.attributes[k].count * s; } out.setAttribute(k, new THREE.BufferAttribute(a, s)); }
  const idx = new Uint32Array(ni); let o = 0, b = 0; for (const g of gs) { const q = g.index!; for (let i = 0; i < q.count; i++) idx[o++] = q.getX(i) + b; b += g.attributes.position.count; g.dispose(); } out.setIndex(new THREE.BufferAttribute(idx, 1)); return out;
}
/** pressure ridges and glacier: any closed shape in world space becomes painted ice, deep at the foot and pale at the top, with bright edges and snow where it lies level. aIce = (paler 0..1, extra snow, distance to the nearest upright edge, distance down from the top edge; 9 = no such edge) */
export function blockMaterial(): THREE.MeshStandardMaterial {
  const m = patchMaterial(new THREE.MeshStandardMaterial({ roughness: 0.4 }), {
    key: 'aurBlock3', uniforms: { ...AURORA_UNIFORMS, tIce: uTex.tIce }, vertexPars: 'attribute vec4 aIce; varying vec4 vIce; varying vec3 vRest;', vertexPos: 'vRest = position; vIce = aIce;',
    fragPars: /* glsl */`${AURORA_GLSL}${PAINT} varying vec4 vIce; varying vec3 vRest; vec3 gAlb; float gCap;`,
    fragColor: /* glsl */`{ vec3 N = normalize(vWNrm); float s = vRest.x*.8 + vRest.z, y = vRest.y, a = texture2D(tNoiseA, vec2(s*.050, y*.020 + .1)).r, b = texture2D(tNoiseA, vec2(s*.11, y*.10 + .5)).r; gCap = celStep(.70, N.y + vIce.y*.35 + (b - .5)*.10, .015); float drip = texture2D(tNoiseA, vec2((vRest.x + vRest.z*.7)*.16, .41)).r; gCap = max(gCap, step(vIce.w, 8.)*(1. - celStep(.10 + .75*smoothstep(.32, .66, drip), vIce.w, .02))); // snow hangs over the top in a lip
      // long upright planes, one tone each
      float t = .96 - vIce.x*.72 - smoothstep(-.2, 5.5, y)*.55 + (a - .5)*.60; vec3 c = iceTone(t, .012); c = mix(c, ICE_A, celStep(.62, a, .015)*.35); c = mix(c, ICE_W, iceEdge(N, vRest)*.85); { float e = min(vIce.z, vIce.w), fw = length(fwidth(vRest))*.7 + 1e-4; c = mix(c, ICE_W, iceLine(e, .055, fw)*.95); c = mix(c, ICE_A, iceLine(abs(vIce.z - .30), .03, fw)*step(vIce.z, 8.)*.35); } gAlb = mix(c, mix(SNOW, SNOW_B, celStep(.60, b, .02)*.6), gCap)*mix(vec3(1.), vec3(.60, .68, .85), uNight); diffuseColor.rgb = gAlb; gInk = .32; }`,
    fragRough: 'roughnessFactor = mix(.40, .95, gCap);',
    fragLight: /* glsl */`reflectedLight.indirectDiffuse += gAlb*(1. - gCap)*vec3(.02, .13, .16)*(1. - .55*gLit) + aurLight(vWPos, normalize(vWNrm))*gAlb*uAur.z*.8;`,
  }); m.name = 'aurora-block'; m.userData.noCaustics = m.userData.noWet = m.userData.noSSR = true; m.userData.ink = 0.32; return m;
}
export { merge as mergeGeometry };
