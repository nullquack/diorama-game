/**
 * What the Hearth sends into its island when a run is over (view/endings.ts plays it, docs/round4/world.md 2.5 and 2.6): light in the ground along every road and out to the rim, a seal on every gate it reaches, stars that wake round its pillar; or the dark that runs out from it, and the clouds that close over the picture.
 * One mesh, one draw call, built while the island loads and hidden until then. Everything in it reads the depth of the finished picture instead of testing against it: the light lies on cobbles, grass and steps alike and passes behind towers and figures.
 *   const v = new Veins(def, gates, heart, sides); scene.add(v.mesh);    v.show.set(front, light, dark, veil); v.more.x = stars
 */
import * as THREE from 'three';
import { LAYER } from '@/render/shared';
import { PAINTED_SKY_UNIFORMS } from '@/render/painted';
import { Path, type P2 } from '@/sim/path';
import type { Gate } from '@/kit/gates';
import type { LevelDef } from '@/levels/types';
import { FX_FRAG, FX_PARS, PREMUL, fxUniforms } from '../fx/common';
import { GLYPHS } from './crystal';

const KIND = { VEIN: 0, SEAL: 1, DARK: 2, VEIL: 3, STAR: 4 } as const;
/** how wide the light lies, roads and side veins, and how much wider the strip is that carries its glow */ const WIDE = 0.55, THIN = 0.3, HALO = 3;
const STARS = 14;

const VERT = /* glsl */`
attribute vec4 aV; /* what, metres from the Hearth (or an angle), across -1..1, seed */ varying vec3 vW; varying vec4 vV; varying vec2 vU, vLens;
uniform vec4 uShow, uMore; uniform vec3 uHeart;
void main(){
  int k = int(aV.x + .5); vV = aV; vW = position; vU = position.xy; vLens = vec2(projectionMatrix[0][0], projectionMatrix[1][1]); gl_Position = vec4(0., 0., 2., 1.); /* nothing, unless it is its hour */
  if (k == ${KIND.DARK} || k == ${KIND.VEIL}) { if ((k == ${KIND.DARK} ? uShow.z : uShow.w) > .003) gl_Position = vec4(position.xy, 0., 1.); return; }
  if (k == ${KIND.STAR}) { float on = clamp(uMore.x*1.6 - abs(aV.y)/3.1416*.6, 0., 1.), tw = .82 + .18*sin(uMore.y*3.1 + aV.w*40.); if (on < .003) return; vV.z = on;
    float s = (1. + 1.5*fract(aV.w*7.3))*uMore.z*tw*(on < 1. ? 1. + 1.1*sin(on*3.1416) : 1.)*min(1., on*3.); vec3 c = uHeart + vec3(sin(aV.y)*uMore.w, uMore.w*1.55 + 1.3*sin(aV.w*29.), cos(aV.y)*uMore.w); vec4 v = viewMatrix*vec4(c, 1.); vW = c; v.xy += position.xy*s; gl_Position = projectionMatrix*v; return; }
  if (uShow.y > .003 && uShow.x > aV.y - 1.) gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.);
}`;
const FRAG = /* glsl */`
varying vec3 vW; varying vec4 vV; varying vec2 vU, vLens; uniform vec4 uShow, uMore; uniform vec3 uHeart, uPkLit;
${FX_PARS}${FX_FRAG}
/** where in the world the solid thing behind this pixel is */
vec3 solidAt(out vec4 pic){ vec2 uv = gl_FragCoord.xy/uResolution; pic = texture(tOpaque, uv); float dz = linDepth(texture(tOpaqueDepth, uv).r); vec2 t = (uv*2. - 1.)/vLens; vec3 v = vec3(t*dz, -dz); return cameraPosition + transpose(mat3(viewMatrix))*v; }
void main(){
  int k = int(vV.x + .5); const vec3 WHITE = vec3(1.25), BLUE = vec3(.42, .80, 1.), GOLD = vec3(1., .80, .34);
  if (k == ${KIND.VEIL}) { float a = uShow.w; gl_FragColor = vec4(uPkLit*a, a); return; }
  if (k == ${KIND.DARK}) { // the light goes out from the Hearth outward: lamps and windows nearly all of theirs, everything else drops into dusk. Clouds and sky keep theirs (they write 1 into alpha, cel.ts never does)
    vec4 pic; vec3 P = solidAt(pic); if (pic.a > .985) discard; float d = length(P.xz - uHeart.xz), on = smoothstep(0., 2.4, uShow.x - d); if (on < .01) discard;
    float l = dot(pic.rgb, vec3(.25, .6, .15))/uInvExp, lamp = smoothstep(.55, 1.3, l)*smoothstep(.0, .25, max(pic.r, pic.g) - pic.b*.8), a = on*uShow.z*mix(.46, .90, lamp), rim = smoothstep(1.3, 0., abs(uShow.x - d - 1.2)); gl_FragColor = vec4(vec3(.075, .065, .20)*uInvExp*a*.5 + BLUE*rim*.10*uInvExp*uShow.z, a); return; }
  if (k == ${KIND.STAR}) { vec2 q = abs(vU); float a = min(q.x, q.y), b = max(q.x, q.y), d = .085*(1. - b)*(1. - b) + .006*(1. - b) - a, r = length(vU), al = clamp(d/max(fwidth(d), 1e-4) + .5, 0., 1.)*step(b, 1.); vec3 c = mix(WHITE, BLUE*1.3, smoothstep(.1, .8, b))*al + GOLD*.30*pow(max(0., 1. - r), 3.); gl_FragColor = vec4(c*uInvExp*vV.z, al*.8*vV.z); return; }
  float s = vV.y, front = uShow.x, d = front - s, K = uShow.y; if (d < 0.) discard;
  if (k == ${KIND.SEAL}) { if (sceneDepth() < linDepth(gl_FragCoord.z) - .30) discard; float t = clamp(d/max(uMore.z*3.4, .1), 0., 1.), flash = exp(-d*.16), x = abs(vV.z), w = mix(.20, .42, flash), on = step(vV.w, t*1.02); if (on < .5) discard;
    float core = 1. - smoothstep(w - .04, w + .04, x), halo = (1. - x)*(1. - x)*(.35 + .65*flash); gl_FragColor = vec4((mix(GOLD, WHITE, core)*core + GOLD*halo*.8)*uInvExp*K, (core*.9 + halo*.25)*K); return; }
  // on the ground: only where the ground is. What stands in front of it hides it, what lies on it carries it
  vec4 pic; vec3 P = solidAt(pic); float above = P.y - vW.y, off = length(P.xz - vW.xz), fit = (1. - smoothstep(.40, .62, above))*smoothstep(-.80, -.50, above)*(1. - smoothstep(1.2, 1.8, off))*step(pic.a, .985); if (fit < .01) discard;
  float x = abs(vV.z)*${HALO.toFixed(1)}, head = exp(-d*.30), wob = .74 + .17*sin(s*1.9 + vV.w*9.) + .12*sin(s*4.7 + vV.w*5.), run = fract(s*.11 - uMore.y*1.15 + vV.w), beat = smoothstep(.55, .95, run)*(1. - smoothstep(.97, 1., run)), w = wob*mix(.78, 1.25, max(head, beat*.55))*smoothstep(0., .5, d), px = fwidth(x)*.8;
  float body = 1. - smoothstep(w - px, w + px, x), core = 1. - smoothstep(w*.48 - px, w*.48 + px, x), halo = pow(max(0., 1. - x/${HALO.toFixed(1)}), 2.)*mix(.30, .95, max(head, beat*.4));
  vec3 c = mix(BLUE*1.06, WHITE, max(core, head*.6)); float al = body*(.86 + .14*head); gl_FragColor = vec4((c*al + BLUE*halo*(1. - al)*.75)*uInvExp, al*.94 + halo*.18)*fit*K*(1. - smoothstep(.72, 1., abs(vV.z)));
}`;

/** a way for the light: points on the ground, metres from the Hearth at each of them */
export interface Vein { pts: P2[]; s: number[]; gate: number /* -1: it ends at the rim */ }

const edge = (def: Pick<LevelDef, 'bounds'>, x: number, z: number): number => { const b = def.bounds; if (b.type === 'circle') return b.r - Math.hypot(x, z); const qx = Math.abs(x) - b.hx + b.r, qz = Math.abs(z) - b.hz + b.r; return b.r - Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) - Math.min(Math.max(qx, qz), 0); };
/** too deep for the light to be seen in the ground */
const deep = (def: LevelDef, x: number, z: number): boolean => def.waterY !== null && def.height(x, z) < def.waterY - 0.25;

/** Every road from its end to its gate, and `sides` veins from points spread over the roads to the nearest rim, with two bends, never across deep water. */
export function layVeins(def: LevelDef, sides: number): Vein[] {
  const out: Vein[] = [], roads: Vein[] = [], l = def.lamp;
  def.paths.forEach((p, i) => { const q = new Path(p.pts, p.width, i), to = (p.gate?.s ?? 3) - 0.4, pts: P2[] = [], s: number[] = [], e = q.at(q.length), first = Math.hypot(e.x - l.x, e.z - l.z); for (let d = 0, n = Math.ceil((q.length - to) / 0.5); d <= n; d++) { const u = (d / n) * (q.length - to), c = q.at(q.length - u); pts.push([c.x, c.z]); s.push(first * 0.5 + u); } roads.push({ pts, s, gate: i }); });
  out.push(...roads); const ends: P2[] = [];
  const reach = (x: number, z: number): { a: number; d: number } | null => { let best: { a: number; d: number } | null = null, score = 1e9; for (let i = 0; i < 32; i++) { const a = (i / 32) * Math.PI * 2; let d = 0, ok = true; while (d < 40) { d += 0.5; const qx = x + Math.sin(a) * d, qz = z + Math.cos(a) * d; if (edge(def, qx, qz) < 0.35) break; if (deep(def, qx, qz)) { ok = false; break; } } if (!ok || d < 2.5) continue; const ex = x + Math.sin(a) * d, ez = z + Math.cos(a) * d, near = ends.reduce((m, e) => Math.min(m, Math.hypot(e[0] - ex, e[1] - ez)), 99), v = d + Math.max(0, 9 - near) * 2.2; if (v < score) { score = v; best = { a, d }; } } return best; };
  for (let i = 0; i < sides; i++) {
    const r = roads[i % roads.length], m = Math.ceil(sides / roads.length), k = Math.floor(((Math.floor(i / roads.length) + 0.6) / (m + 0.4)) * (r.pts.length - 1)), o = r.pts[k], b = reach(o[0], o[1]); if (!b) continue;
    const way = (bend: number): P2[] => { const nx = Math.cos(b.a), nz = -Math.sin(b.a), q: P2[] = []; for (let j = 0, n = Math.ceil(b.d / 0.5); j <= n; j++) { const u = j / n, f = bend * (u < 0.33 ? u / 0.33 : u < 0.68 ? 1 - ((u - 0.33) / 0.35) * 1.7 : -0.7 * (1 - (u - 0.68) / 0.32)); q.push([o[0] + Math.sin(b.a) * b.d * u + nx * f, o[1] + Math.cos(b.a) * b.d * u + nz * f]); } return q; };
    const w = Math.min(1.5, b.d * 0.14) * (i & 1 ? 1 : -1), pts = [way(w), way(-w), way(0)].find((q) => q.every(([x, z]) => !deep(def, x, z) && edge(def, x, z) > 0.1)); if (!pts) continue;
    let d = r.s[k]; const s = pts.map((p, j) => (d += j ? Math.hypot(p[0] - pts[j - 1][0], p[1] - pts[j - 1][1]) : 0)); ends.push(pts[pts.length - 1]); out.push({ pts, s, gate: -1 });
  }
  return out;
}

export class Veins {
  readonly mesh: THREE.Mesh; readonly veins: Vein[]; readonly length: number; readonly tris: number;
  /** x how far the front has come, metres · y light in the ground 0..1 · z the dark 0..1 · w the clouds before the eye 0..1 */ readonly show = new THREE.Vector4(0, 0, 0, 0);
  /** x stars awake 0..1 · y seconds · z size of things · w how far round the pillar the stars stand */ readonly more = new THREE.Vector4(0, 0, 1, 9);
  /** metres from the Hearth at which the light reaches each gate, roads first, then air */ readonly gateAt: number[];
  constructor(def: LevelDef, gates: readonly Gate[], heart: THREE.Vector3, sides = 10) {
    const pos: number[] = [], v: number[] = [], idx: number[] = [], put = (x: number, y: number, z: number, k: number, s: number, a: number, seed: number): number => { pos.push(x, y, z); v.push(k, s, a, seed); return pos.length / 3 - 1; };
    this.veins = layVeins(def, sides); let far = 0;
    this.veins.forEach((w, i) => { const wide = (w.gate < 0 ? THIN : WIDE) * 0.5 * HALO, n = w.pts.length, seed = (i * 0.381) % 1; for (let j = 0; j < n; j++) { const a = w.pts[Math.max(0, j - 1)], b = w.pts[Math.min(n - 1, j + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l, [x, z] = w.pts[j], y = def.height(x, z); for (const e of [-1, 1]) { const qx = x + nx * wide * e, qz = z + nz * wide * e, h = def.height(qx, qz); put(qx, (Math.abs(h - y) < 0.35 ? h : y) + 0.05, qz, KIND.VEIN, w.s[j], e, seed); } if (j) { const q = pos.length / 3; idx.push(q - 4, q - 3, q - 2, q - 3, q - 1, q - 2); } } far = Math.max(far, w.s[n - 1]); });
    this.length = far; this.gateAt = gates.map((g, i) => (i < def.paths.length ? this.veins[i].s[this.veins[i].s.length - 1] : Math.min(far, Math.hypot(g.mouth.x - heart.x, g.mouth.z - heart.z))));
    gates.forEach((g, i) => { // the seal: a ring, and the first sign of the star script in it, drawn stroke by stroke
      const p = g.plan, big = Math.min(p.w, p.h) * 0.46, cy = g.air ? p.y : p.y + p.h * 0.52, ox = Math.sin(p.heading), oz = Math.cos(p.heading), out = 0.3, at = (x: number, y: number): [number, number, number] => [p.x + ox * out + oz * x, cy + y, p.z + oz * out - ox * x], W = big * 0.16;
      const line = (pts: P2[], t0: number, t1: number): void => { for (let j = 0; j < pts.length - 1; j++) { const [ax, ay] = pts[j], [bx, by] = pts[j + 1], l = Math.hypot(bx - ax, by - ay) || 1, tx = ((bx - ax) / l) * W * 0.5, ty = ((by - ay) / l) * W * 0.5, t = t0 + ((t1 - t0) * (j + 0.5)) / (pts.length - 1), q = [[ax - tx - ty * 2, ay - ty + tx * 2, 1], [ax - tx + ty * 2, ay - ty - tx * 2, -1], [bx + tx - ty * 2, by + ty + tx * 2, 1], [bx + tx + ty * 2, by + ty - tx * 2, -1]].map(([x, y, e]) => put(...at(x, y), KIND.SEAL, this.gateAt[i], e, t)); idx.push(q[0], q[1], q[2], q[1], q[3], q[2]); } };
      line(Array.from({ length: 29 }, (_, j): P2 => [Math.sin((j / 28) * Math.PI * 2) * big, Math.cos((j / 28) * Math.PI * 2) * big]), 0, 0.55); GLYPHS[0].forEach((q, j, all) => line(q.map(([x, y]): P2 => [x * big * 1.15, y * big * 1.15]), 0.5 + (0.45 * j) / all.length, 0.5 + (0.45 * (j + 1)) / all.length)); });
    for (let i = 0; i < STARS; i++) { const a = ((i + 0.5) / STARS) * Math.PI * 2 - Math.PI, q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => put(x, y, 0, KIND.STAR, a, 0, (i * 0.618) % 1)); idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
    for (const k of [KIND.DARK, KIND.VEIL]) { const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => put(x, y, 0, k, 0, 0, 0)); idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aV', new THREE.Float32BufferAttribute(v, 4)); g.setIndex(idx); this.tris = idx.length / 3;
    const m = new THREE.ShaderMaterial({ name: 'hearth veins', vertexShader: VERT, fragmentShader: FRAG, ...PREMUL, depthTest: false, side: THREE.DoubleSide, uniforms: fxUniforms({ uShow: { value: this.show }, uMore: { value: this.more }, uHeart: { value: heart }, uPkLit: PAINTED_SKY_UNIFORMS.uPkLit }) });
    this.mesh = new THREE.Mesh(g, m); this.mesh.name = 'hearth veins'; this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 60; this.mesh.layers.set(LAYER.FX);
  }
  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
