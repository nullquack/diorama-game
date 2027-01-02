/**
 * Fish. Three schools, each one long ribbon of silk; clownfish that never leave home; and one old koi with horns (koi.ts).
 * Nobody here thinks. Every place and every heading is a smooth function of the clock along a prepared line, so nothing can hesitate, flip or tremble at any frame rate or after any length of play.
 */
import * as THREE from 'three';
import { Rng } from '@/core/rng';
import { clamp01, lerp, smooth } from '@/core/math';
import { detail } from '@/core/detail';
import { depthMaterialFor, patchMaterial, type Patch } from '@/render/patch';
import type { Engine } from '@/render/engine';
import { CURTAIN, PLACES as P, height } from './land';
import { Koi } from './koi';

type C3 = [number, number, number]; const hex = (s: string): C3 => { const c = new THREE.Color(s); return [c.r, c.g, c.b]; }; const mix = (a: C3, b: C3, t: number): C3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
interface Body {
  /** half height of back and belly, half width, at t = 0 nose … 1 root of the tail */
  top(t: number): number; bot(t: number): number; wid(t: number): number;
  /** t along, v −1 belly … 1 back → colour, and how much of it glows at night */
  col(t: number, v: number): [C3, number]; fin(t: number, r: number): [C3, number];
  tail: { len: number; h: number; fork: number; veil?: number }; dorsal: [number, number, number] /* from, to, height */; anal: [number, number, number]; pect: number; eye: number; eyeAt: [number, number]; iris?: string; rings?: number; seg?: number;
}
/** nose at z=+0.5, root of the tail at z=−0.3, unit length without the tail fin */
function fishGeo(b: Body): THREE.BufferGeometry {
  const p: number[] = [], c: number[] = [], k: number[] = [], ix: number[] = []; const small = (b.rings ?? 14) < 40 && detail.name === 'low', R = small ? 8 : b.rings ?? 14, S = small ? 6 : b.seg ?? 10, z = (t: number): number => 0.5 - 0.8 * t;
  const v = (x: number, y: number, q: number, col: [C3, number], fin = 0): number => { p.push(x, y, q); c.push(...col[0]); k.push(fin, col[1]); return p.length / 3 - 1; };
  for (let i = 0; i <= R; i++) { const t = i / R; for (let j = 0; j <= S; j++) { const a = (j / S) * Math.PI * 2, s = Math.sin(a), y = Math.cos(a); v(s * b.wid(t) * (1 - 0.15 * Math.abs(y)), y > 0 ? y * b.top(t) : y * b.bot(t), z(t), b.col(t, y)); } } for (let i = 0; i < R; i++) for (let j = 0; j < S; j++) { const a = i * (S + 1) + j, d = a + S + 1; ix.push(a, d, a + 1, a + 1, d, d + 1); }
  const strip = (n: number, m: number, f: (u: number, w: number) => C3, cf: (u: number, w: number) => [C3, number]): void => { const o = p.length / 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const q = f(i / n, j / m); v(q[0], q[1], q[2], cf(i / n, j / m), 0.15 + 0.85 * (j / m)); } for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = o + i * (m + 1) + j, d = a + m + 1; ix.push(a, d, a + 1, a + 1, d, d + 1); } };
  const T = b.tail, big = (b.rings ?? 14) > 40, n1 = big ? 14 : 6, m1 = big ? 8 : 3;
  strip(n1, m1, (u, w) => { const s = u * 2 - 1, e = Math.abs(s); return [0, lerp(s * 0.05, s * T.h, w), -0.27 - w * T.len * (1 - T.fork * (1 - e) * (1 - 0.3 * e)) * (1 + (T.veil ?? 0) * Math.sin(e * 5) * 0.12)]; }, (_u, w) => b.fin(1, w));
  { const [a, d, h] = b.dorsal; strip(big ? 14 : 6, big ? 4 : 2, (u, w) => { const t = lerp(a, d, u); return [0, b.top(t) * 0.92 + w * h * Math.pow(Math.sin(Math.PI * Math.pow(0.06 + u * 0.92, 0.7)), 0.8), z(t) - w * h * 0.55]; }, (u, w) => b.fin(lerp(a, d, u), w)); }
  { const [a, d, h] = b.anal; if (h) strip(big ? 8 : 4, big ? 4 : 2, (u, w) => { const t = lerp(a, d, u); return [0, -b.bot(t) * 0.92 - w * h * Math.sin(Math.PI * (0.1 + u * 0.85)), z(t) - w * h * 0.7]; }, (u, w) => b.fin(lerp(a, d, u), w)); }
  for (const s of [-1, 1]) strip(big ? 6 : 3, big ? 4 : 2, (u, w) => { const t = 0.36, a = lerp(-0.7, 0.5, u); return [s * (b.wid(t) * 0.92 + w * b.pect * 0.62), -b.bot(t) * 0.35 + Math.sin(a) * w * b.pect * 0.6, z(t) - w * b.pect * Math.cos(a)]; }, (_u, w) => b.fin(0.4, w));
  const [et, ey] = b.eyeAt; for (const s of [-1, 1]) for (const [r, col, off] of [[b.eye, hex(b.iris ?? '#f4f0e0'), 0], [b.eye * 0.62, [0.004, 0.004, 0.006] as C3, b.eye * 0.55]] as const) { const o = p.length / 3, n = big ? 8 : 2, m = big ? 14 : 6, X = s * (b.wid(et) * 0.86 + off); for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const a = (i / n) * Math.PI * 0.55, q = (j / m) * Math.PI * 2; v(X + s * Math.cos(a) * r * 0.7, ey * b.top(et) + Math.sin(a) * Math.cos(q) * r, z(et) + Math.sin(a) * Math.sin(q) * r, [col as C3, 0]); } for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = o + i * (m + 1) + j, d = a + m + 1; if (s > 0) ix.push(a, d, a + 1, a + 1, d, d + 1); else ix.push(a, a + 1, d, a + 1, d + 1, d); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(k, 2)); g.setIndex(ix); g.computeVertexNormals();
  // close the seam round the body
  const n = g.attributes.normal as THREE.BufferAttribute; for (let i = 0; i <= R; i++) { const a = i * (S + 1), d = a + S; const x = n.getX(a) + n.getX(d), y = n.getY(a) + n.getY(d), q = n.getZ(a) + n.getZ(d), l = Math.hypot(x, y, q) || 1; n.setXYZ(a, x / l, y / l, q / l); n.setXYZ(d, x / l, y / l, q / l); } return g;
}
const prof = (h: number, peak: number, root: number, blunt = 0.55) => (t: number): number => { const a = t < peak ? Math.pow(Math.sin((t / peak) * Math.PI * 0.5), blunt) : lerp(1, root / h, smooth(0, 1, (t - peak) / (1 - peak))); return Math.max(0.0015, h * a); };

const LEMON: Body = (() => { const y = hex('#ffe042'), d = hex('#ffc01e'), w = hex('#fffdf0'), n = hex('#24306e'); return { top: prof(0.30, 0.42, 0.035, 0.75), bot: prof(0.29, 0.44, 0.035, 0.75), wid: prof(0.075, 0.36, 0.02), rings: 26, seg: 10, col: (t, v) => (t > 0.11 && t < 0.19 ? [n, 0] : t >= 0.19 && t < 0.40 ? [w, 0.12] : t > 0.80 && t < 0.88 ? [n, 0] : [mix(y, d, clamp01(v * 0.6)), 0.10]), fin: (t, r) => [t > 0.95 ? w : mix(y, n, smooth(0.72, 0.9, r)), 0.05], tail: { len: 0.24, h: 0.2, fork: 0.35 }, dorsal: [0.2, 0.94, 0.20], anal: [0.42, 0.94, 0.17], pect: 0.16, eye: 0.034, eyeAt: [0.15, 0.45], iris: '#2a2210' }; })();
const NEON: Body = (() => { const s = hex('#3f6fd0'), b = hex('#3fe8ff'), r = hex('#ff86b4'), w = hex('#fbf4ff'); return { top: prof(0.12, 0.35, 0.035), bot: prof(0.13, 0.4, 0.035), wid: prof(0.07, 0.34, 0.018), rings: 9, seg: 12, col: (t, v) => { const band = v > 0.05 && v < 0.62 && t < 0.9, red = v <= 0.05 && t > 0.42; return band ? [b, 1] : red ? [r, 0.35] : [v > 0.6 ? s : w, 0]; }, fin: (_t, r2) => [mix(w, s, r2), 0], tail: { len: 0.18, h: 0.13, fork: 0.5 }, dorsal: [0.42, 0.62, 0.1], anal: [0.55, 0.8, 0.08], pect: 0.1, eye: 0.036, eyeAt: [0.13, 0.3], iris: '#8ff0ff' }; })();
const ANTHIAS: Body = (() => { const a = hex('#ff7f86'), o = hex('#ffb066'), l = hex('#e6a8f4'); return { top: prof(0.17, 0.34, 0.04), bot: prof(0.16, 0.38, 0.04), wid: prof(0.075, 0.34, 0.02), rings: 10, seg: 8, col: (t, v) => [mix(mix(a, o, clamp01(0.4 - v * 0.7)), l, smooth(0.55, 1, t) * 0.8 + (t < 0.15 ? 0.2 : 0)), 0.05], fin: (t, r) => [mix(t > 0.9 ? l : a, o, r * 0.6), 0.08], tail: { len: 0.34, h: 0.2, fork: 0.72 }, dorsal: [0.24, 0.9, 0.12], anal: [0.6, 0.86, 0.1], pect: 0.15, eye: 0.036, eyeAt: [0.15, 0.4], iris: '#ffd86a' }; })();
const CLOWN: Body = (() => { const o = hex('#ff6a10'), w = hex('#fff8ee'), k = hex('#140a06'); const st = (t: number): [C3, number] => { for (const [c, h] of [[0.27, 0.055], [0.56, 0.06], [0.9, 0.035]]) { const d = Math.abs(t - c); if (d < h) return [w, 0.1]; if (d < h + 0.022) return [k, 0]; } return [o, 0.05]; }; return { top: prof(0.19, 0.36, 0.055), bot: prof(0.19, 0.4, 0.055), wid: prof(0.09, 0.34, 0.025), rings: 30, seg: 10, col: (t) => st(t), fin: (_t, r) => [r > 0.72 ? k : o, 0.03], tail: { len: 0.2, h: 0.14, fork: -0.2 }, dorsal: [0.26, 0.92, 0.1], anal: [0.62, 0.9, 0.09], pect: 0.17, eye: 0.036, eyeAt: [0.13, 0.35], iris: '#3a1a08' }; })();
/** a small fish with the wings of a swallow: the only ones here who know that there is an outside */
export const FLYER: Body = (() => { const s = hex('#2f7fe0'), b = hex('#8ff4ff'), w = hex('#f6fbff'), o = hex('#ffb04a'); return { top: prof(0.105, 0.3, 0.03), bot: prof(0.10, 0.36, 0.03), wid: prof(0.075, 0.3, 0.018), rings: 14, seg: 10, col: (t, v) => (v > 0.25 ? [s, 0.1] : v > -0.1 ? [b, 0.9] : [w, 0.1]), fin: (t, r) => [mix(t > 0.9 ? s : b, t > 0.9 ? o : w, smooth(0.35, 0.9, r)), 0.35], tail: { len: 0.26, h: 0.17, fork: 0.7 }, dorsal: [0.5, 0.78, 0.09], anal: [0.62, 0.84, 0.07], pect: 0.50, eye: 0.036, eyeAt: [0.13, 0.3], iris: '#fff3c0' }; })();

const SWIM = (uGlow: THREE.IUniform<number>): Patch => ({
  key: 'fish4', uniforms: { uGlowF: uGlow }, vertexPars: 'attribute vec3 aSwim; attribute vec2 aK; varying vec2 vFk;',
  // aSwim: phase of the tail beat, its strength, bend of the whole body in a turn
  vertexPos: /* glsl */`float s_ = 0.5 - transformed.z; vFk = aK; transformed.x += (sin(aSwim.x - s_*4.4)*aSwim.y + aSwim.z*1.3)*(0.012 + 0.13*s_*s_); transformed.x += aK.x*sin(aSwim.x*1.6 - s_*7.0 + transformed.y*6.0)*0.012;`,
  fragPars: 'varying vec2 vFk; uniform float uGlowF;', fragRough: 'roughnessFactor = mix(0.6, 0.8, step(0.1, vFk.x));', fragEmissive: 'totalEmissiveRadiance += vColor.rgb*(0.10 + vFk.y*uGlowF);',
} satisfies Patch);

export class Shoal {
  readonly mesh: THREE.InstancedMesh; readonly sw: Float32Array; private attr: THREE.InstancedBufferAttribute; private depth: THREE.Material | null = null;
  constructor(body: Body, readonly n: number, key: string, glow: THREE.IUniform<number>, o: { shadow?: boolean } = {}) {
    const g = fishGeo(body); this.sw = new Float32Array(n * 3); this.attr = new THREE.InstancedBufferAttribute(this.sw, 3); this.attr.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aSwim', this.attr);
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }); m.userData.ink = 0; m.userData.rim = 0; patchMaterial(m, SWIM(glow)); this.mesh = new THREE.InstancedMesh(g, m, n); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.name = 'fish:' + key; this.mesh.userData.noFit = true;
    if (o.shadow) { this.mesh.castShadow = true; this.mesh.customDepthMaterial = this.depth = depthMaterialFor(m); }
  }
  /** position, unit heading, size */
  put(i: number, x: number, y: number, z: number, dx: number, dy: number, dz: number, s: number): void {
    const l = Math.hypot(dx, dz) || 1, rx = dz / l, rz = -dx / l, uy = dz * rx - dx * rz; const a = this.mesh.instanceMatrix.array as Float32Array, o = i * 16;
    const Ux = dy * rz, Uz = -dy * rx; a[o] = rx * s; a[o + 1] = 0; a[o + 2] = rz * s; a[o + 3] = 0; a[o + 4] = Ux * s; a[o + 5] = uy * s; a[o + 6] = Uz * s; a[o + 7] = 0; a[o + 8] = dx * s; a[o + 9] = dy * s; a[o + 10] = dz * s; a[o + 11] = 0; a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1;
  }
  flush(): void { this.mesh.instanceMatrix.needsUpdate = true; this.attr.needsUpdate = true; }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.depth?.dispose(); this.mesh.dispose(); }
}

/** A closed line through the water, laid out in even steps and ironed smooth: place, direction and bend by arc length. */
export class Lane {
  readonly length: number; private readonly n = 1024; private readonly d: Float32Array; readonly out = { x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 1, bend: 0 };
  constructor(pts: [number, number, number][], iron = 5) {
    const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), true, 'centripetal'); c.arcLengthDivisions = 3000; const n = this.n; let q = new Float32Array(n * 3); const v = new THREE.Vector3(); for (let i = 0; i < n; i++) { c.getPointAt(i / n, v); q.set([v.x, v.y, v.z], i * 3); }
    const L0 = c.getLength(), w = Math.round((1.1 * n) / L0), ironed = (a: Float32Array, m: number): Float32Array => { const r = new Float32Array(a.length); for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { let s = 0; for (let j = -w; j <= w; j++) s += a[((i + j + n) % n) * m + k]; r[i * m + k] = s / (2 * w + 1); } return r; };
    for (let k = 0; k < iron; k++) q = ironed(q, 3) as Float32Array<ArrayBuffer>; let L = 0; for (let i = 0; i < n; i++) { const a = i * 3, b = ((i + 1) % n) * 3; L += Math.hypot(q[b] - q[a], q[b + 1] - q[a + 1], q[b + 2] - q[a + 2]); } this.length = L;
    let e = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const a = ((i - 1 + n) % n) * 3, b = ((i + 1) % n) * 3, x = q[b] - q[a], y = q[b + 1] - q[a + 1], z = q[b + 2] - q[a + 2], l = Math.hypot(x, y, z); e.set([x / l, y / l, z / l, 0], i * 4); } for (let i = 0; i < n; i++) { const a = ((i - 1 + n) % n) * 4, b = ((i + 1) % n) * 4; e[i * 4 + 3] = ((e[a] * e[b + 2] - e[a + 2] * e[b]) * -1) / ((2 * L) / n); } e = ironed(ironed(e, 4), 4) as Float32Array<ArrayBuffer>;
    this.d = new Float32Array(n * 7); for (let i = 0; i < n; i++) this.d.set([q[i * 3], q[i * 3 + 1], q[i * 3 + 2], e[i * 4], e[i * 4 + 1], e[i * 4 + 2], e[i * 4 + 3]], i * 7);
  }
  at(s: number): Lane['out'] { const n = this.n, u = (((s / this.length) % 1) + 1) % 1 * n, i = Math.floor(u) % n, f = u - Math.floor(u), a = i * 7, b = ((i + 1) % n) * 7, d = this.d, o = this.out; o.x = d[a] + (d[b] - d[a]) * f; o.y = d[a + 1] + (d[b + 1] - d[a + 1]) * f; o.z = d[a + 2] + (d[b + 2] - d[a + 2]) * f; const x = d[a + 3] + (d[b + 3] - d[a + 3]) * f, y = d[a + 4] + (d[b + 4] - d[a + 4]) * f, z = d[a + 5] + (d[b + 5] - d[a + 5]) * f, l = Math.hypot(x, y, z); o.dx = x / l; o.dy = y / l; o.dz = z / l; o.bend = d[a + 6] + (d[b + 6] - d[a + 6]) * f; return o; }
}

const ay = height(P.arch.x, P.arch.z) + 2.5;
/**
 * The lines they swim. The law of this water: seen from the playing chair, wherever the hero stands, nobody swims in front of a gate, a road, a plot or the Hearth. What is at height y hides the ground half to one and a half y behind it, so everybody keeps to the back wall, the left wall and the front lip, and nobody to the right, where the skull and the tower look out.
 * long, wide, tall: the ribbon of the school, or the animal
 */
export const LANES = {
  anthias: { long: 15, wide: 1.4, tall: 0.95, lane: new Lane([[-29.4, 7.2, -1.0], [-29.2, 7.8, -6.5], [-27.4, 8.6, -13.6], [-23.4, 9.4, -19.6], [-15.5, 10.0, -22.6], [-6.5, 9.0, -24.4], [1.5, 8.6, -25.0], [9.0, 8.8, -24.2], [11.0, 10.4, -21.6], [6.5, 12.6, -19.6], [-1.0, 14.6, -19.4], [-8.0, 13.0, -19.4], [-15.5, 11.4, -19.8], [-22.4, 10.0, -18.2], [-27.0, 9.0, -11.6], [-28.9, 8.2, -5.6]]) },
  /** round the kelp and through the jaw of the whale */
  lemon: { long: 11, wide: 1.5, tall: 1.0, lane: new Lane([[P.arch.x - 0.7, ay + 0.2, P.arch.z - 3.9], [P.arch.x, ay, P.arch.z - 0.4], [P.arch.x + 0.9, ay + 1.0, P.arch.z + 1.7], [15.6, 8.4, -18.9], [19.0, 9.2, -20.2], [20.4, 9.2, -22.4], [18.0, 8.6, -24.2], [14.6, ay + 1.0, -25.2], [12.4, ay + 0.4, -25.4]]) },
  /** along the front, where the water hangs out over the rim */
  neon: { long: 15, wide: 0.75, tall: 0.6, lane: new Lane([[-17.5, 2.4, 26.3], [-9.0, 1.5, 26.9], [0, 1.3, 27.1], [9.0, 1.5, 26.9], [17.5, 2.4, 26.3], [20.6, 3.3, 25.9], [21.6, 4.1, 25.6], [19.6, 4.0, 26.0], [12.0, 3.0, 26.9], [0, 2.7, 27.2], [-12.0, 3.0, 26.9], [-19.6, 4.0, 26.0], [-21.6, 4.1, 25.6], [-20.6, 3.3, 25.9]], 3) },
  /** the dragon's round: a lying eight, in and out between the three towers */
  koi: { long: 5.6, wide: 1.9, tall: 1.1, lane: new Lane([[-12.0, 8.6, -21.6], [-9.2, 9.0, -18.8], [-4.0, 10.2, -17.9], [0.6, 11.2, -18.2], [2.7, 11.4, -20.6], [3.6, 10.2, -23.4], [7.4, 9.2, -24.6], [11.8, 9.0, -23.0], [13.0, 9.2, -20.2], [9.4, 9.8, -18.2], [4.0, 10.8, -17.8], [-0.6, 11.4, -18.2], [-2.7, 11.4, -20.6], [-3.6, 10.2, -23.4], [-7.4, 9.0, -24.4], [-11.0, 8.6, -23.6]], 6) },
};

const TURN = Math.PI * 20;   // phases are kept small; every multiple used in the shader fits this many times into it
interface School { sh: Shoal; lane: Lane; n: number; /** place in the ribbon 0 head … 1 end, angle, distance from its middle, size */ d: Float32Array; long: number; wide: number; tall: number; speed: number; start: number; beat: number }

export interface Fish { group: THREE.Group; update(dt: number, t: number, night: number, scare: number): void; dispose(): void }
export function buildFish(engine: Engine, homes: THREE.Vector3[]): Fish {
  const group = new THREE.Group(); group.name = 'fish'; const glow = { value: 0 }, R = new Rng('aquarium-fish'), q = engine.quality.name, f = q === 'low' ? 0.6 : q === 'medium' ? 0.85 : 1;
  const mk = (b: Body, key: string, n0: number, size: number, o: { long: number; wide: number; tall: number; speed: number; start: number; beat: number }, lane: Lane): School => {
    const n = Math.round(n0 * f), sh = new Shoal(b, n, key, glow, { shadow: q !== 'low' && size > 1.5 }), d = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const l = (i + R.range(0.1, 0.9)) / n; d.set([l, i * 2.39996 + R.range(-0.4, 0.4), Math.sqrt(R.range(0.02, 1)) * Math.pow(Math.sin(Math.PI * Math.pow(l, 0.72)), 0.75), size * R.range(0.84, 1.16)], i * 4); } group.add(sh.mesh); return { sh, lane, n, d, ...o };
  };
  const school = (b: Body, key: keyof typeof LANES, n: number, size: number, speed: number, start: number, beat: number): School => { const { lane, long, wide, tall } = LANES[key]; return mk(b, key, n, size, { long, wide, tall, speed, start, beat }, lane); };
  const schools = [school(ANTHIAS, 'anthias', 64, 1.25, 2.5, 8, 9), school(LEMON, 'lemon', 24, 1.35, 1.9, 30, 7), school(NEON, 'neon', 64, 1.0, 2.5, 12, 11)];
  const clowns = new Shoal(CLOWN, Math.max(1, homes.length * 2), 'clown', glow); group.add(clowns.mesh);
  const koi = new Koi(LANES.koi.lane, 3.8, 58); group.add(koi.mesh);
  const HOME = homes.map((h) => ({ h, a: R.next() * 6, w: R.range(0.5, 0.62) * R.sign() }));

  const swimAll = (t: number, scare: number): void => {
    for (const S of schools) {
      const s0 = S.start + S.speed * (t + 1.5 * Math.sin(t * 0.21 + S.start)), pace = 1 + 0.315 * Math.cos(t * 0.21 + S.start), tw = t * 0.10 + S.start;
      for (let i = 0; i < S.n; i++) {
        const k = i * 4, lag = S.d[k], an = S.d[k + 1] + tw + lag * 3.4, r = S.d[k + 2], o = S.lane.at(s0 - lag * S.long + 0.35 * Math.sin(t * 0.47 + S.d[k + 1] * 3)), h = Math.hypot(o.dx, o.dz) || 1, a = Math.cos(an) * r * S.wide, b = Math.sin(an) * r * S.tall;
        let x = o.x + (o.dz / h) * a, z = o.z - (o.dx / h) * a; const y = o.y + b;
        if (scare > 0.002 && y < 11) { const dx = x - CURTAIN.x, dz = z - CURTAIN.z, d = Math.hypot(dx, dz) || 1, e = (d - CURTAIN.r) / 2.6, w = scare * 2.4 * e * Math.exp(-e * e); x += (dx / d) * w; z += (dz / d) * w; }   // the curtain parts them
        const j = i * 3; S.sh.sw[j] = (t * S.beat + S.d[k + 1] * 2) % TURN; S.sh.sw[j + 1] = 0.55 + 0.35 * pace; S.sh.sw[j + 2] = Math.max(-1, Math.min(1, o.bend * 3.2)); S.sh.put(i, x, y, z, o.dx, o.dy, o.dz, S.d[k + 3]);
      } S.sh.flush();
    }
    // at home: slow ovals round the anemone, two of a kind on opposite sides
    for (let i = 0; i < clowns.n && HOME.length; i++) { const H = HOME[i >> 1], o = i * 3, sg = Math.sign(H.w), an = t * H.w + H.a + (i & 1) * Math.PI, c = Math.cos(an), s = Math.sin(an), A = 1.0 + 0.12 * Math.sin(t * 0.23 + H.a), B = 0.66; const dx = -s * A * sg, dz = c * B * sg, dy = 0.10 * Math.cos(t * 0.8 + i), l = Math.hypot(dx, dy, dz); clowns.sw[o] = (t * 8 + i * 2) % TURN; clowns.sw[o + 1] = 0.75; clowns.sw[o + 2] = 0.42 * -sg; clowns.put(i, H.h.x + c * A, H.h.y + 1.15 + 0.16 * Math.sin(t * 0.8 + i) + (i & 1) * 0.25, H.h.z + s * B, dx / l, dy / l, dz / l, i & 1 ? 0.85 : 1.15); } if (HOME.length) clowns.flush();
  };
  swimAll(0, 0);
  return {
    group,
    update(dt, t, night, scare) { glow.value = 0.04 + 1.5 * night; koi.update(Math.min(dt, 1.2), t, night); swimAll(t, scare); },
    dispose() { for (const S of schools) S.sh.dispose(); clowns.dispose(); koi.dispose(); },
  };
}
