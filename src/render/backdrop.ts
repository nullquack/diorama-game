/**
 * What an island floats in: the painted sky all round (painted.ts) and, far below, a sea of clouds with deep gaps between the heads, slow in the wind, with a few towers standing out of it and single heads drifting by.
 *   sea     one disc of rings, finer near the island, lifted by the same tile of billows it is painted with: real parallax, one draw call, no blending.
 *   heads   single clouds that turn to face you: towers of cumulus beside the island, small ones that travel with the wind, a wreath round the tip of the root. One instanced call in the FX layer.
 *   sky     a sphere. Below the horizon the sea carries on until the air has taken it.
 * All of it follows the time of day through painted.ts. The sea also takes the shade of the island above it and, at night, the light of its crystals (`glow`).
 *   engine.backdrop.level   height of the sea, default -40          engine.backdrop.rise   units it has come up from there: an island whose Hearth goes out sinks into it
 * Nothing here knows about a level; what hangs below and beside an island is built by kit/island.
 */
import * as THREE from 'three';
import { detail } from '@/core/detail';
import { Rng } from '@/core/rng';
import { CEL_GLSL, CEL_UNIFORMS } from './cel';
import type { AirState } from './atmo';
import { LAYER, U } from './shared';
import { PAINTED_SKY_GLSL, PAINTED_SKY_PARS, PAINTED_SKY_UNIFORMS, PUFF_CELLS, bakeBillows, bakePuffs, syncPainted } from './painted';

/** how far the disc reaches; beyond it the sky shader paints on */
const REACH = 300;
/** side of the tile of billows, texels */
const TILE = 1024;
const SEA_GLSL = /* glsl */`
#define TILE ${TILE}.0
uniform float uSea, uDrift; uniform vec4 uFoot;
const float LA = 292.0, LB = 187.0; const mat2 RB = mat2(0.8, 0.6, -0.6, 0.8);
vec2 seaA(vec2 p){ return (p - vec2(0.94, 0.34) * uDrift) / LA; }
vec2 seaB(vec2 p){ return (RB * p - vec2(0.62, 0.78) * uDrift * 1.2) / LB + 0.37; }
float swellAt(vec2 p){ return (textureLod(tNoise, p / 610.0 + 0.13, 1.0).r - 0.5) * 17.0; }
/** x, y = height of the two layers of heads over the sea's own level. The second one only fills what the first leaves open */
vec2 seaTops(vec4 a, vec4 b){ return vec2(a.b * 15.0, b.b * 10.0 - 3.6); }
/** the tile through a soft round brush: a cubic filter at one coarse level. No edge in it is shorter than two texels of that level, so nothing small is left of it and nothing shows its texels */
vec4 broad(vec2 uv, float lod){
  float n = TILE / exp2(lod); vec2 p = uv * n - 0.5, f = fract(p), i = p - f; vec2 f2 = f * f, f3 = f2 * f, w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0, w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0, w3 = f3 / 6.0, w2 = 1.0 - w0 - w1 - w3, g0 = w0 + w1, g1 = w2 + w3, h0 = (i - 0.5 + w1 / g0) / n, h1 = (i + 1.5 + w3 / g1) / n;
  return (textureLod(tBillow, h0, lod) * g0.x + textureLod(tBillow, vec2(h1.x, h0.y), lod) * g1.x) * g0.y + (textureLod(tBillow, vec2(h0.x, h1.y), lod) * g0.x + textureLod(tBillow, h1, lod) * g1.x) * g1.y;
}
/** outside of the island's outline, negative under it */
float foot(vec2 p){ vec2 q = abs(p) - uFoot.xy + uFoot.z; return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - uFoot.z; }
`;
const HEAD = /* glsl */`precision highp float; uniform float uTime; uniform sampler2D tNoise; uniform vec3 uCamPos;${CEL_GLSL}${PAINTED_SKY_GLSL}${SEA_GLSL}
uniform vec4 uGlow; uniform vec3 uGlowCol; uniform float uFull;
/** 1 in the sun, 0 where the island stands in front of it */
float underSun(vec3 p){ vec2 q = p.xz - uCelDir.xz / max(uCelDir.y, 0.42) * p.y; return smoothstep(-15.0, 7.0, foot(q) + (textureLod(tBillow, seaA(q), 4.0).b - 0.3) * 9.0); }
vec3 finish(vec3 c, vec3 p, float air){
  float g = max(0.0, 1.0 - distance(p, uGlow.xyz) / max(uGlow.w, 1.0)); c += (0.25 * uPkLit + 0.75 * uPkShade + 0.02) * uGlowCol * (0.55 * smoothstep(0.0, 0.5, g) * g + 0.5 * g * g);
  vec3 v = p - uCamPos; float l = length(v); return mix(c, pkAir(v / l), pkHaze(l) * air);
}
`;
const SEA_VERT = /* glsl */`precision highp float; uniform float uTime; uniform sampler2D tNoise; uniform vec3 uCamPos;${PAINTED_SKY_PARS}
${SEA_GLSL}varying vec3 vW;
void main(){
  vec2 p = position.xz; float lod = clamp(log2(position.y / LA * 1024.0) + 0.35, 1.5, 7.0); vec4 a = textureLod(tBillow, seaA(p), lod), b = textureLod(tBillow, seaB(p), lod + 0.75); vec2 t = seaTops(a, b);
  vW = vec3(p.x, uSea + swellAt(p) * smoothstep(20.0, 60.0, length(p)) + max(0.0, max(t.x, t.y)), p.y); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}`;
const SEA_FRAG = /* glsl */`${HEAD}varying vec3 vW;
void main(){
  // the light falls on the big forms only (a coarse level), the outline of a head is a little finer. Seen from above, where the board lies on top of it, the sea is broader still
  vec2 p = vW.xz; vec3 v = vW - uCamPos; float dist = length(v); v /= dist; float steep = smoothstep(0.38, 0.72, -v.y), lo = mix(1.9, 3.7, steep);
  vec2 ua = seaA(p), ub = seaB(p); vec4 a = broad(ua, lo), b = broad(ub, lo); vec2 t = seaTops(a, b);
  float w = 0.6 + dist * 0.004, k = smoothstep(-w, w, t.x - t.y), cov = smoothstep(0.30, 0.62, mix(b.a, a.a, k)); vec2 na = a.rg / max(a.a, 0.2) * 2.0 - 1.0, nb = (b.rg / max(b.a, 0.2) * 2.0 - 1.0) * RB; vec2 n2 = mix(nb, na, k); vec3 n = normalize(vec3(n2.x, sqrt(max(0.05, 1.0 - dot(n2, n2))), n2.y));
  vec3 L = pkSide(-vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2])); L = normalize(vec3(L.x, L.y * mix(0.95, 0.62, steep), L.z)); float top = max(t.x, t.y), h = clamp(top / 13.0, 0.0, 1.0), sun = underSun(vW);
  float own = (1.0 - steep) * smoothstep(0.5, 5.0, dot(seaTops(textureLod(tBillow, seaA(p + normalize(L.xz) * 11.0), 3.0), vec4(0.0)), vec2(1.0, 0.0)) - a.b * 15.0 - 1.5) * k;   // the side that stands in the shade of its neighbour
  // two tones, no more: tops in the light, everything else one blue that deepens slowly between the heads
  float curl = (mix(texture2D(tBillow, ub, 1.0).b, texture2D(tBillow, ua, 1.0).b, k) - mix(b.b, a.b, k)) * (1.0 - steep) * smoothstep(260.0, 120.0, dist);   // from the side the edge of the light curls with the small heads
  float d = dot(n, L) * cov + 2.2 * curl - 0.5 * own + 0.34 * (h - 0.5) - 0.55 * (1.0 - sun) - 0.06 * steep, e = max(fwidth(d) * 0.8, 0.02), cut = mix(0.50, 0.40, steep), lit = smoothstep(cut - e, cut + e, d), soft = smoothstep(-0.2, 1.0, d), night = uPkAir.x;
  vec3 low = mix(mix(uPkMid, uPkTop, 0.34), uPkShade, 0.30 + 0.55 * smoothstep(0.05, 0.65, h) * cov) * mix(0.90, 1.0, sun), rim = mix(uPkShade, uPkLit, 0.48), hi = mix(rim, uPkLit, smoothstep(0.46, 1.02, d));   // the rims take the shade of the hour: fixed blue would be foreign under a pink sky
  // while it rises the gaps fill: what an island sinks into is cloud, not blue air. Two tones remain, both of them bright
  low = mix(low, mix(uPkShade, uPkLit, 0.40 + 0.25 * soft), uFull * 0.92);
  // under the board it holds back: half the contrast, a shade darker and bluer
  hi = mix(hi, mix(low, mix(rim, uPkLit, mix(0.25, 1.0, uFull)), mix(0.40, 0.75, uFull)) * mix(0.94, 1.0, uFull), steep);
  gl_FragColor = vec4(max(finish(mix(low * mix(0.97, 1.03, soft), hi, lit), vW, 1.0), vec3(0.0)), 1.0);
}`;
const PUFF_VERT = /* glsl */`precision highp float; uniform float uTime; uniform sampler2D tNoise; uniform vec3 uCamPos;${PAINTED_SKY_PARS}
${SEA_GLSL}
attribute vec4 aAt, aHow, aCell; varying vec3 vW; varying vec2 vUv, vQ; varying vec3 vX, vY, vZ; varying vec2 vK;
void main(){
  float kind = aHow.w, ph = aHow.x * 6.2832, size = aAt.w, big = step(4.0, uFoot.x); vec2 dir = aAt.xz; vec3 at;
  if (kind > 1.5) at = vec3(aAt.x, uSea + aAt.y, aAt.z);                                       // the wreath round the tip of the root
  else {
    if (kind > 0.5) { float an = ph + uTime * (0.0042 + 0.004 * fract(aHow.x * 7.3)); dir = vec2(sin(an), cos(an)) * aAt.x; }   // travellers
    float l = max(length(dir), 1e-3); vec2 e = dir / l, r = uFoot.xy / max(abs(e), vec2(1e-3)); float rim = min(min(r.x, r.y), length(uFoot.xy) * 0.9); at = vec3(e.x * (rim + l), uSea + aAt.y, e.y * (rim + l));
  }
  at.y += 0.5 * sin(uTime * 0.11 + ph) * step(0.5, kind); size *= mix(step(kind, 0.5), 1.0, big);
  // a tower stands upright; what floats by is painted on a card that looks at you
  vec3 X = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), Y = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); Y = normalize(mix(Y, vec3(0.0, 1.0, 0.0), kind < 0.5 ? 0.85 : 0.35)); vec3 Z = normalize(cross(X, Y)); X *= sign(aHow.y);
  vQ = position.xy; vUv = mix(aCell.xz, aCell.yw, position.xy); vX = X; vY = Y; vZ = Z; vK = vec2(kind, abs(aHow.y) - 1.0); if (size < 32.0) vK.y *= 1.0 - smoothstep(0.50, 0.74, viewMatrix[1][2]);   // single heads are for the view from the side: under the board there is only the sea
  vW = at + X * (position.x - 0.5) * 2.0 * size + Y * (position.y - (kind < 0.5 ? 0.10 : 0.45)) * 2.0 * size * aHow.z; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}`;
const PUFF_FRAG = /* glsl */`${HEAD}varying vec3 vW; varying vec2 vUv, vQ; varying vec3 vX, vY, vZ; varying vec2 vK;
void main(){
  vec4 t = texture2D(tPuff, vUv); if (vK.y < 0.01) discard; t *= smoothstep(-0.012, 0.012, min(vQ.x, 1.0 - vQ.x) - 0.03 - 0.10 * vQ.y * vQ.y - 0.022 * abs(sin(vQ.y * 15.0 + vUv.x * 9.0)));   // a neighbour in the strip ends in billows, not at the edge of the card
  float soft = vK.x < 0.5 ? 0.04 : 0.16, a = smoothstep(0.44 - soft, 0.56 + soft, t.a) * smoothstep(0.0, vK.x < 0.5 ? 0.30 : 0.42, vQ.y) * vK.y; if (a < 0.01) discard;
  vec3 q = t.rgb / max(t.a, 0.2); vec2 e = q.xy * 2.0 - 1.0; vec3 n = normalize(vX * e.x + vY * e.y + vZ * sqrt(max(0.05, 1.0 - dot(e, e))));
  vec3 L = pkSide(-vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2])), c;
  // the light stands a little higher and nearer to the painter than on the sea: white heads, one blue belly each
  L = normalize(L * vec3(0.62, 1.0, 0.62) + (vec3(0.0, 0.70, 0.0) + vZ * 0.16) * mix(1.0, 0.15, smoothstep(0.3, 0.8, vZ.y))); c = finish(pkCloud(n, L, clamp(q.z * 2.1 - 0.35, -0.4, 1.3), mix(0.55, 1.0, underSun(vW))), vW, 0.62); gl_FragColor = vec4(max(c, vec3(0.0)) * a, a);
}`;
const SKY_FRAG = /* glsl */`${HEAD}varying vec3 vW;
void main(){
  vec3 d = normalize(vW - uCamPos), c = paintedSky(d);
  if (d.y < 0.0) { // the sea beyond the disc: the same heads, smaller and smaller, until the air has them
    float l = max(uCamPos.y - uSea, 6.0) / max(-d.y, 1e-3); vec2 p = uCamPos.xz + d.xz * l; vec4 a = textureLod(tBillow, seaA(p), clamp(log2(l / 130.0) + 1.0 - 0.5 * log2(max(-d.y, 0.02)), 1.0, 7.0)); vec2 e = a.rg / max(a.a, 0.2) * 2.0 - 1.0;
    c = pkCloud(normalize(vec3(e.x, sqrt(max(0.05, 1.0 - dot(e, e))), e.y)), pkSide(-vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2])), a.b, 1.0); c = mix(mix(uPkShade, uPkMid, 0.3), c, smoothstep(0.2, 0.7, a.a)); c = mix(c, pkAir(d), max(pkHaze(l), 0.80)); }
  gl_FragColor = vec4(max(c, vec3(0.0)), 1.0);
}`;

/** rings round the middle, each step about as long as it is wide. y = length of a step: how coarse the tile may be read there */
function disc(n: number): THREE.BufferGeometry {
  const r: number[] = [0]; for (let q = 9; q < REACH; q *= 1 + 6.2832 / n * 0.95) r.push(q); r.push(REACH); const p: number[] = [0, 2, 0], idx: number[] = [], id = (j: number, i: number): number => (j ? 1 + (j - 1) * n + (((i % n) + n) % n) : 0);
  for (let j = 1; j < r.length; j++) for (let i = 0; i < n; i++) { const a = ((i + (j % 2) * 0.5) / n) * 6.2832; p.push(Math.sin(a) * r[j], Math.max(0.5, (r[j] * 6.2832) / n), Math.cos(a) * r[j]); }
  for (let i = 0; i < n; i++) idx.push(0, id(1, i), id(1, i + 1)); for (let j = 1; j < r.length - 1; j++) for (let i = 0; i < n; i++) { const o = j % 2, a = id(j, i), b = id(j, i + 1), c = id(j + 1, i + o), e = id(j + 1, i + o - 1); idx.push(a, c, b, a, e, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); return g;
}
/** towers: [direction x, z, units outside the rim, half width, which of the four]. They keep to the back and the sides, and low in front, where the camera stands */
const TOWERS: [number, number, number, number, number][] = [[0.10, -1.0, 205, 74, 0], [-0.80, -0.66, 165, 58, 2], [0.86, -0.56, 150, 62, 0], [-0.25, -1.0, 120, 34, 3], [0.55, -0.9, 110, 30, 1], [-1.0, 0.05, 120, 40, 2], [1.0, 0.25, 130, 44, 3], [-0.95, 0.5, 90, 26, 1], [0.75, 0.75, 100, 30, 1], [-0.5, 0.9, 110, 32, 3], [0.1, 1.0, 130, 36, 1]];
function heads(lite: boolean): THREE.InstancedBufferGeometry {
  const R = new Rng('cloud heads'), A: number[] = [], H: number[] = [], C: number[] = [], put = (x: number, y: number, z: number, r: number, cell: number, kind: number, thick: number): void => { const c = PUFF_CELLS[cell]; A.push(x, y, z, r); H.push(R.next(), R.sign() * (1 + thick), 1 / c[4], kind); C.push(c[0], c[1], c[2], c[3]); };
  for (const [dx, dz, out, w, cell] of TOWERS) { const l = Math.hypot(dx, dz), x = (dx / l) * out, z = (dz / l) * out; put(x, 2, z, w, cell, 0, 0.999); if (!lite) { const s = R.sign(); put(x * 0.93 - (dz / l) * w * 0.9 * s, 0, z * 0.93 + (dx / l) * w * 0.9 * s, w * 0.55, R.int(0, 3), 0, 0.999); } }
  for (let i = 0, n = lite ? 6 : 12; i < n; i++) { const a = i * 2.39996 + 0.5, d = 26 + 92 * ((i + 0.5) / n); put(Math.sin(a) * d, R.range(3, 7), Math.cos(a) * d, R.range(15, 24) * (0.8 + d * 0.005), R.chance(0.6) ? R.int(4, 9) : R.pick([1, 3]), 0, 0.96); }   // heads that rest on the sea
  for (let i = 0, n = lite ? 5 : 9; i < n; i++) put(R.range(14, 60), R.range(6, 13), 0, R.range(9, 14), R.int(4, 9), 1, R.range(0.72, 0.95));                         // travellers
  for (let i = 0, n = lite ? 4 : 7; i < n; i++) { const a = i * 2.39996, d = 7 + 6 * Math.sqrt(i); put(Math.cos(a) * d, R.range(2, 5), Math.sin(a) * d, R.range(12, 18), R.int(4, 9), 2, 0.85); }   // the wreath
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('aHow', new THREE.InstancedBufferAttribute(new Float32Array(H), 4)); g.setAttribute('aCell', new THREE.InstancedBufferAttribute(new Float32Array(C), 4)); g.instanceCount = A.length / 4; return g;
}

export class Backdrop {
  readonly group = new THREE.Group();
  /** height of the sea of clouds */ level = -40; /** how far it has come up from there */ rise = 0; private fall: { from: number; at: number; dur: number } | null = null;
  /** the sea goes back to where it belongs, in so many seconds: an island that has sunk is asked for once more */ settle(sec = 0.8): void { if (this.rise !== 0) this.fall = { from: this.rise, at: U.uTime.value as number, dur: sec }; }
  private u: Record<string, THREE.IUniform>; private puffs: THREE.WebGLRenderTarget | null = null; private billows: THREE.WebGLRenderTarget | null = null; private baked = false; private built = '';
  private sea: THREE.Mesh; private heads: THREE.Mesh; private light = { x: 0, y: -12, z: 0, r: 46, c: new THREE.Color(0.35, 0.95, 1.0), k: 0.9 };
  constructor() {
    const u = this.u = { ...CEL_UNIFORMS, ...PAINTED_SKY_UNIFORMS, uCamPos: U.uCamPos, uSea: { value: this.level }, uDrift: { value: 0 }, uFoot: { value: new THREE.Vector4(30, 26, 3, 0) }, uGlow: { value: new THREE.Vector4(0, -12, 0, 46) }, uGlowCol: { value: new THREE.Color(0, 0, 0) }, uFull: { value: 0 } };
    const mat = (name: string, vertexShader: string, fragmentShader: string, side: THREE.Side): THREE.ShaderMaterial => new THREE.ShaderMaterial({ name, uniforms: u, vertexShader, fragmentShader, side, toneMapped: false });
    const sky = mat('sky', `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z = gl_Position.w * 0.99999; }`, SKY_FRAG, THREE.BackSide); sky.depthWrite = false;
    this.sea = new THREE.Mesh(new THREE.BufferGeometry(), mat('cloud sea', SEA_VERT, SEA_FRAG, THREE.FrontSide)); this.heads = new THREE.Mesh(new THREE.InstancedBufferGeometry(), mat('cloud heads', PUFF_VERT, PUFF_FRAG, THREE.DoubleSide)); this.build();
    { const m = this.heads.material as THREE.ShaderMaterial; m.transparent = true; m.depthWrite = false; m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; this.heads.layers.set(LAYER.FX); }
    const dome = new THREE.Mesh(new THREE.SphereGeometry(330, 32, 20), sky); this.sea.name = 'cloud sea'; this.heads.name = 'cloud heads'; dome.name = 'sky';
    // last of all solid things and from near to far: whatever stands in front saves them the work
    this.heads.renderOrder = -5; this.sea.renderOrder = 1000; dome.renderOrder = 1001; for (const m of [this.sea, this.heads, dome]) m.frustumCulled = false;
    this.group.add(this.sea, this.heads, dome); this.group.userData.backdrop = true; this.group.name = 'backdrop';
  }
  private build(): void {
    const q = detail.name; if (q === this.built) return; this.built = q; const lite = q === 'low'; this.sea.geometry.dispose(); this.heads.geometry.dispose(); this.sea.geometry = disc(lite ? 80 : q === 'medium' ? 112 : 136); this.heads.geometry = heads(lite);
  }
  /** hx/hz half extents, corner radius (hx = circle): the outline of the island, for its shade on the clouds and to keep the towers clear of it. The rest belonged to a desk and is not used */
  setFootprint(hx: number, hz: number, corner: number, _y?: number, _plinth?: number, _tall?: number): void { this.u.uFoot.value.set(hx, hz, Math.min(corner, hx, hz), 0); }
  /** the light the crystals of an island throw on the clouds below at night. k = strength, 0 = none. Returns a function that puts it out, unless somebody has lit another since */
  glow(x: number, y: number, z: number, r: number, color: THREE.ColorRepresentation, k = 1): () => void { const g = this.light, id = ++this.lit; g.x = x; g.y = y; g.z = z; g.r = r; g.c.set(color); g.k = k; return () => { if (id === this.lit) g.k = 0; }; }
  private lit = 0;
  /** 1 = a moon in the sky at night. The engine sets 0 when something in the level is named 'moon' */
  set moon(v: number) { PAINTED_SKY_UNIFORMS.uPkMoon.value = v; }
  /** the clouds are lost with the graphics context */
  rebake(): void { this.baked = false; }
  sync(r: THREE.WebGLRenderer, a: AirState): void {
    if (!this.baked) { this.baked = true; this.puffs?.dispose(); this.billows?.dispose(); this.puffs = bakePuffs(r); this.billows = bakeBillows(r, TILE); PAINTED_SKY_UNIFORMS.tPuff.value = this.puffs.texture; PAINTED_SKY_UNIFORMS.tBillow.value = this.billows.texture; }
    if (this.fall) { const f = this.fall, k = 1 - ((U.uTime.value as number) - f.at) / f.dur; this.rise = k > 0 && k <= 1 ? f.from * k * k * (3 - 2 * k) : 0; if (this.rise === 0) this.fall = null; }
    this.build(); syncPainted(a); const u = this.u, g = this.light; u.uSea.value = this.level + this.rise; { const f = Math.min(1, Math.max(0, this.rise / 24 - 0.1)); u.uFull.value = f * f * (3 - 2 * f); } u.uDrift.value = (U.uTime.value as number) * 0.42; (u.uGlow.value as THREE.Vector4).set(g.x, g.y, g.z, g.r); (u.uGlowCol.value as THREE.Color).copy(g.c).multiplyScalar(g.k * a.night);
  }
  dispose(): void { this.puffs?.dispose(); this.billows?.dispose(); for (const c of this.group.children) { const m = c as THREE.Mesh; m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }
}
