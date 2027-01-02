/** The gardens. West is hot, east is cool, lemon goes where it likes. Few kinds, big shapes, one colour to a bed; the kelp stands along the back, and at night all of it turns itself on. */
import * as THREE from 'three';
import type { ArtContext } from '../types';
import { Rng } from '@/core/rng';
import { patchMaterial, type Patch } from '@/render/patch';
import { along, scatter, type Terrain } from '@/kit/terrain';
import { PLANTS, definePlants, plant, type PlantOpts } from '@/kit/flora';
import { limb } from '@/kit/trees';
import { Batch, ball, sheet } from '@/kit';
import { rocks } from '@/kit/rocks';
import { buildGrass } from '@/kit/grass';
import { clamp01, lerp, noise2, smooth } from '@/core/math';
import { detail } from '@/core/detail';
import { MOUNDS, MOUTHS, PLACES as P, ROAD_W, height, plots, roads } from './land';
import { onDome, roofY } from './dome';
import { ISLE } from './isle';
import { LONE } from './props';
import { nightSand } from './hours';

type Spots = ReturnType<typeof scatter>; type V = [number, number, number];
const mul = (c: V, k: number): V => [c[0] * k, c[1] * k, c[2] * k], mixV = (a: V, b: V, t: number): V => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const TAU = Math.PI * 2, GA = 2.39996;

/** a round head of coral, folded out of five sides of a cube (nobody sees the sixth): no pole, so no star of creases on its crown, and fewer triangles than a ball of rings */
function knob(s: Parameters<(typeof PLANTS)[string]['build']>[0]['s'], c: V, r: number, flat: number, m: number, ph: number, tint: (n: V) => V, ao: (n: V) => number): void {
  const at = (x: number, y: number, z: number): V => { const l = Math.hypot(x, y, z), a = x / l, b = y / l, d = z / l, k = r * (1 + 0.055 * Math.sin(a * 5 + ph) * Math.cos(d * 4.4 - ph) + 0.045 * Math.sin(b * 4.6 + d * 3.1 + ph * 2)); return [a * k, b * k * flat, d * k]; };
  const side = (f: (u: number, v: number) => V): void => { const o = s.count, e = 0.04; for (let i = 0; i <= m; i++) for (let j = 0; j <= m; j++) { const g = (a: number, b: number): V => { const q = f(Math.tan((a * Math.PI) / 4) * 1, Math.tan((b * Math.PI) / 4)); return at(...q); }, u = (i / m) * 2 - 1, v = (j / m) * 2 - 1, p = g(u, v), A = g(u + e, v), B = g(u - e, v), C = g(u, v + e), D = g(u, v - e), x = [A[0] - B[0], A[1] - B[1], A[2] - B[2]], y = [C[0] - D[0], C[1] - D[1], C[2] - D[2]], n: V = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = Math.hypot(...n) || 1, N: V = [n[0] / l, n[1] / l, n[2] / l]; s.v(c[0] + p[0], c[1] + p[1], c[2] + p[2], N[0], N[1], N[2], i / m, j / m, ao(N) * s.ao, tint(N)); } for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) { const a = o + i * (m + 1) + j, b = a + m + 1; s.quad(a, b, b + 1, a + 1); } };
  side((u, v) => [v, 1, u]); side((u, v) => [u, v, 1]); side((u, v) => [-u, v, -1]); side((u, v) => [1, v, -u]); side((u, v) => [-1, v, u]);
}
definePlants({
  /** a sea fan drawn with a thick brush: a dozen boughs in one plane, set across the current, pale at the tips */
  aqFan: { variants: 3, h: 1.5, underwater: true, vary: 0.08, sink: 0.03, shade: [0.4, 0.4], build({ s, r, lod, col }) {
    const c = col('flower', '#e8265e') as V, t = col('flower2', '#ff9a6a') as V; s.swayTop = 1.6; s.swayAmt = 0.12; s.use(null); s.rough = 0.8; s.trans = 0; s.flutter = 0; s.branch = 0; const D = 4, sides = [6, 5, 4][lod], cup = r.range(-0.22, 0.22), Q = (x: number, y: number): V => [x, y - 0.05, x * x * cup];
    const go = (x: number, y: number, a: number, L: number, w: number, d: number): void => { const x2 = x + Math.cos(a) * L, y2 = y + Math.sin(a) * L, k0 = 1 - d / D, k1 = 1 - (d - 1) / D; s.tube([Q(x, y), Q((x + x2) / 2 + r.range(-0.02, 0.02), (y + y2) / 2), Q(x2, y2)], (u) => lerp(w, w * 0.82, u), { sides, cap: d === 1, tintFn: (u) => mixV(mul(c, 0.82), t, smooth(0.55, 1, lerp(k0, k1, u))), aoFn: (u) => lerp(0.6, 1, lerp(k0, k1, u)) }); if (d <= 1) return; const m = d === D ? 3 : 2; for (let i = 0; i < m; i++) go(x2, y2, a + (m === 3 ? (i - 1) * 0.62 : i ? 0.36 : -0.36) * r.range(0.85, 1.15), L * r.range(0.86, 1.0), w * 0.76, d - 1); };
    go(0, 0, Math.PI / 2, 0.40, 0.085, D); } },
  /** cauliflower coral: a stout trunk and round heads heaped like a summer cloud */
  aqCloud: { variants: 3, h: 1.1, underwater: true, vary: 0.08, sink: 0.04, shade: [0.6, 0.45], build({ s, r, lod, col }) {
    const c = col('flower', '#ff7f8f') as V, t = col('flower2', '#ffe0dc') as V; s.swayAmt = 0; s.use(null); s.rough = 0.85; s.trans = 0; s.flutter = 0; s.branch = 0; const n = [9, 8, 6][lod]; for (let i = 0; i < n; i++) { const q = Math.sqrt(i / n), a = i * GA, R0 = lerp(0.36, 0.24, q) * r.range(0.9, 1.12), p: V = [Math.cos(a) * q * 0.58, 0.86 - q * q * 0.42 - (i ? 0 : -0.04), Math.sin(a) * q * 0.58]; if (i < 6) s.tube(limb(r, [Math.cos(a) * 0.1 * q, -0.06, Math.sin(a) * 0.1 * q], add(p, [0, -0.08, 0]), 3, 0.05), (u) => lerp(0.13, 0.10, u), { sides: [7, 6, 5][lod], tintFn: () => mul(c, 0.72), aoFn: (u) => lerp(0.4, 0.7, u) });
      knob(s, p, R0, 0.86, [5, 4, detail.name === 'low' ? 2 : 3][lod], r.range(0, 6), (m) => mixV(c, t, smooth(0.35, 0.9, m[1])), (m) => lerp(0.55, 1, smooth(-0.6, 0.3, m[1]))); } } },
  /** plate coral: three thick round trays on one foot, scalloped, with a pale rim */
  aqPlate: { variants: 2, h: 1.15, underwater: true, vary: 0.06, sink: 0.04, shade: [0.8, 0.5], build({ s, r, lod, col }) {
    const c = col('flower', '#7a62d4') as V, t = col('flower2', '#d9c6ff') as V; s.swayAmt = 0; s.use(null); s.rough = 0.85; s.trans = 0; s.flutter = 0; s.branch = 0; const a0 = r.range(0, TAU);
    s.tube(limb(r, [0, -0.08, 0], [0, 0.98, 0], 4, 0.04), (u) => lerp(0.24, 0.13, u), { sides: [12, 9, 7][lod], tintFn: () => mul(c, 0.7), aoFn: (u) => lerp(0.5, 0.75, u) });
    for (let i = 0; i < 3; i++) { const a = a0 + i * 2.3, R0 = [0.78, 0.60, 0.40][i] * r.range(0.93, 1.07), q = [0.10, 0.17, 0.05][i]; s.blob([Math.cos(a) * q, [0.44, 0.76, 1.03][i], Math.sin(a) * q], [R0, 0.075, R0], { seg: [40, 28, 18][lod], rings: [8, 6, 5][lod], ribs: [9, 7, 6][i], ribAmt: 0.13, rng: r, tintFn: (m) => mixV(m[1] < -0.3 ? mul(c, 0.62) : c, t, smooth(0.93, 0.6, Math.abs(m[1]))), aoFn: (m) => (m[1] < -0.3 ? 0.6 : 1) }); } } },
  /** the big anemone: a fleshy striped foot that grips the floor, a frilled skirt, and a head of soft fingers with a drop at the end of each; the outermost hang over the edge */
  aqAnem: { variants: 2, h: 0.62, underwater: true, vary: 0.05, sink: 0.03, shade: [0.5, 0.45], build({ s, r, lod, col }) {
    const c = col('flower', '#6fc48c') as V, t = col('flower2', '#ff7cc0') as V, b = col('bark', '#c85c8c') as V, pale = mixV(b, [1, 0.80, 0.86], 0.38), n = [46, 30, 18][lod]; s.use(null); s.swayTop = 0.55; s.swayAmt = 0.10; s.rough = 0.5; s.trans = 0.2; s.flutter = 0; s.branch = 0;
    s.tube([-0.06, 0.0, 0.03, 0.07, 0.11, 0.15, 0.19].map((y): V => [0, y, 0]), (u) => (u < 0.5 ? lerp(0.44, 0.285, smooth(0, 0.5, u)) : lerp(0.285, 0.315, smooth(0.5, 1, u))), { sides: [26, 16, 10][lod], lump: 0.10, rng: r, tintFn: (_u, a) => mixV(b, pale, smooth(0.25, 0.55, Math.sin(a * 7))), aoFn: (u) => lerp(0.55, 0.85, u) });
    s.blob([0, 0.185, 0], [0.385, 0.085, 0.385], { seg: [40, 24, 14][lod], rings: [6, 5, 4][lod], ribs: 9, ribAmt: 0.16, rng: r, tintFn: (m) => mixV(pale, b, smooth(-0.1, 0.5, m[1])), aoFn: (m) => (m[1] < 0 ? 0.65 : 0.95) });
    for (let i = 0; i < n; i++) { const q = Math.sqrt((i + 0.5) / n), a = i * GA, d: V = [Math.cos(a), 0, Math.sin(a)], L = r.range(0.25, 0.36) * (1 + 0.25 * q), o = 0.06 + 0.95 * q * q, l = Math.hypot(o, 1), bow = r.range(-0.05, 0.05); s.phase = a; s.trans = 0.8; s.rough = 0.35; const at = (k: number): V => { const e = q * 0.31 + (L * k * o) / l + 0.05 * k * k * q, y = 0.22 + (L * k) / l - 0.20 * q * q * q * k * k; return [d[0] * e - d[2] * bow * k * k, y, d[2] * e + d[0] * bow * k * k]; }, w = [1.15, 1.35, 1.6][lod];
      s.tube([0, 0.3, 0.6, 0.76, 0.87, 0.97, 1.01].map(at), (u) => w * [0.034, 0.027, 0.021, 0.027, 0.036, 0.027, 0.006][Math.round(u * 6)], { sides: [6, 4, 3][lod], tintFn: (u) => mixV(mul(c, 0.72), u > 0.6 ? t : c, smooth(0, 0.62, u)), aoFn: (u) => lerp(0.4, 1, u), branchFn: (u) => 0.05 + u }); } } },
  /** giant kelp, drawn with the whole arm: a few long ribbons that grow lighter toward the sun */
  aqKelp: { variants: 3, h: 6.4, underwater: true, vary: 0.10, sink: 0.03, shade: [0.8, 0.45], build({ s, r, lod, col }) {
    const H = 6.4, c = col('leaf', '#2f8a58') as V, t = col('leaf2', '#d8e860') as V, n = [4, 4, 3][lod]; s.swayTop = H; s.swayAmt = 1.0; s.use(null); s.rough = 0.6; s.trans = 0.35; s.flutter = 0.03;
    const strip = (q: V[], w: (u: number) => number, turn: (u: number) => V, tint: (u: number) => V, ao: (u: number) => number): void => { const m = q.length - 1, F: number[][] = [], B: number[][] = []; for (let i = 0; i <= m; i++) { const a = q[Math.max(0, i - 1)], b = q[Math.min(m, i + 1)], side = turn(i / m), d: V = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], k: V = [d[1] * side[2] - d[2] * side[1], d[2] * side[0] - d[0] * side[2], d[0] * side[1] - d[1] * side[0]], l = Math.hypot(...k) || 1, N: V = [k[0] / l, k[1] / l, k[2] / l], u = i / m, f: number[] = [], g: number[] = []; for (const e of [-1, 0, 1]) { const o = e * w(u), P = add(add(q[i], side, o), N, e ? 0.10 * w(u) : 0), T = mul(tint(u), e ? 1 : 0.84), R0 = Math.hypot(q[i][0], q[i][2]) || 1, M = (k2: number): V => [N[0] * k2 + side[0] * e * 0.22 + (q[i][0] / R0) * 0.5, N[1] * k2 + 0.62, N[2] * k2 + side[2] * e * 0.22 + (q[i][2] / R0) * 0.5]; f.push(s.v(...P, ...M(0.34), o, u, ao(u), T)); g.push(s.v(...P, ...M(-0.34), o, u, ao(u) * 0.92, T)); } F.push(f); B.push(g); } for (let i = 0; i < m; i++) for (const e of [0, 1]) { s.quad(F[i][e + 1], F[i][e], F[i + 1][e], F[i + 1][e + 1]); s.quad(B[i][e], B[i][e + 1], B[i + 1][e + 1], B[i + 1][e]); } };
    // ribbons, wide as a sail at the waist, that turn once on their way up and trail over at the top; from each a few young ones
    for (let j = 0; j < n; j++) { const a0 = j * GA + r.range(-0.4, 0.4), h = H * (j ? r.range(0.55, 0.88) : 1), q0 = j ? 0.36 : 0.05, lean = r.range(0.5, 1.0), ph = r.next() * 6, tw = r.range(1.2, 2.2) * r.sign(), m = [13, 10, 7][lod], W = r.range(0.30, 0.42) * (j ? 0.85 : 1), at = (k: number): V => { const y = h * (k < 0.9 ? k : 0.9 + (k - 0.9) * 0.3), o = q0 + lean * k * k + (k > 0.86 ? (k - 0.86) * 2.6 : 0); return [Math.cos(a0) * o + Math.sin(k * 7 + ph) * 0.24 * k, y - 0.1, Math.sin(a0) * o + Math.cos(k * 6 + ph) * 0.24 * k]; };
      s.phase = j * 1.7 + ph; s.branch = 0.05; const q: V[] = []; for (let i = 0; i <= m; i++) q.push(at(i / m)); const turn = (u: number): V => { const y = a0 + Math.PI / 2 + tw * (u - 0.5); return [Math.cos(y), 0, Math.sin(y)]; }, wd = (u: number): number => W * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + 0.94 * Math.pow(u, 0.72))), 0.7) * (1 + 0.14 * Math.sin(u * 26 + ph)) + 0.012, dye = mul(mixV(c, t, r.range(0, 0.14)), r.range(0.9, 1.06));
      strip(q, wd, turn, (u) => mixV(dye, t, smooth(0.15, 1, u) * 0.85), (u) => lerp(0.42, 1, smooth(0, 0.6, u)));
      for (let i = 0; i < [5, 4, 3][lod]; i++) { const k = 0.14 + i * 0.15 + r.range(-0.03, 0.03), o = at(k), b = a0 + i * 2.4 + 0.8, L = r.range(1.1, 1.7) * (1 - 0.35 * k), g = [6, 5, 4][lod], l: V[] = []; for (let e = 0; e <= g; e++) { const u = e / g; l.push([o[0] + Math.cos(b) * L * 0.55 * Math.pow(u, 0.8) + 0.06 * Math.sin(u * 7 + i), o[1] + L * (0.95 * u - 0.22 * u * u), o[2] + Math.sin(b) * L * 0.55 * Math.pow(u, 0.8)]); } const y = b + Math.PI / 2; strip(l, (u) => 0.15 * L * Math.pow(Math.sin(Math.PI * Math.min(1, 0.08 + 0.92 * u)), 0.8) + 0.006, () => [Math.cos(y), 0, Math.sin(y)], (u) => mixV(mixV(dye, t, 0.2 + k * 0.4), t, u * 0.6), (u) => lerp(0.5, 1, k) * lerp(0.8, 1, u)); } } } },
  /** a vase as tall as a figure, thick lipped, empty */
  aqVase: { variants: 3, h: 1.7, underwater: true, vary: 0.06, sink: 0.04, shade: [0.5, 0.45], build({ s, r, lod, col }) {
    const c = col('flower', '#8f6ae0') as V, t = col('flower2', '#e9d8ff') as V; s.swayAmt = 0.02; s.swayTop = 1.7; s.use(null); s.rough = 0.85; s.trans = 0; s.flutter = 0; s.branch = 0; const S = [18, 14, 10][lod]; for (let i = 0; i < 3; i++) { const a = i * GA + r.next(), h = [1.7, 1.1, 0.72][i] * r.range(0.9, 1.1), w = [0.42, 0.3, 0.24][i], q = i ? 0.42 : 0, p: V = [Math.cos(a) * q, -0.06, Math.sin(a) * q], e: V = [p[0] * 1.5 + r.range(-0.08, 0.08), h, p[2] * 1.5]; const path = limb(r, p, e, 7, 0.03), d: V = [0, 1, 0]; s.tube([...path, add(e, d, 0.03), add(e, d, -0.01), add(e, d, -h * 0.4)], (u) => { const k = u * 10; return k <= 7 ? w * lerp(0.42, 1, Math.pow(k / 7, 0.8)) : k <= 8.01 ? w * 0.9 : k <= 9.01 ? w * 0.74 : w * 0.45; }, { sides: S, lobes: 8, lobeAmt: (u) => (u < 0.8 ? 0.06 : 0), tintFn: (u) => (u > 0.86 ? mul(c, 0.42) : mixV(mul(c, 0.86), t, smooth(0.62, 0.78, u))), aoFn: (u) => (u > 0.86 ? 0.35 : lerp(0.5, 1, u * 1.2)) }); } } },
});

/** light that comes out of the coral itself at night: strongest at the tips, travelling through a colony in slow waves */
const glow = (col: string, k: number): Patch => ({ key: 'biolum2', uniforms: { uBio: { value: new THREE.Color(col).multiplyScalar(k) } }, fragPars: 'uniform vec3 uBio;', fragEmissive: /* glsl */`float n_ = smoothstep(0.35, 0.95, uNight); if (n_ > 0.0) { float w_ = 0.75 + 0.25*sin(vWPos.x*0.6 + vWPos.z*0.8 - uTime*0.7), tip = smoothstep(0.80, 0.90, vFc.a); totalEmissiveRadiance += (uBio*(0.10 + 0.55*tip) + vFc.rgb*length(uBio)*0.30)*w_*n_; }` });
function alight(g: THREE.Object3D, p: Patch): void { const seen = new Map<THREE.Material, THREE.Material>(); g.traverse((o) => { const q = o as THREE.Mesh; if (!q.isMesh) return; const s = q.material as THREE.MeshStandardMaterial; let c = seen.get(s); if (!c) { const ud = s.userData; s.userData = {}; const n = s.clone(); s.userData = ud; n.userData = { ...s.userData }; patchMaterial(n, ...(s.userData.patches as Patch[]), p); n.onBeforeRender = s.onBeforeRender; seen.set(s, (c = n)); } q.material = c; }); }

type Kind = { name: string; o: PlantOpts; bio: [string, number]; r: number /* room at scale 1 */; s: [number, number] };
const KINDS = {
  stagHot: { name: 'staghorn', o: { flower: '#ff6a42', flower2: '#ffdcb8' }, bio: ['#ff5a2a', 1.3], r: 0.5, s: [2.1, 3.4] },
  stagBlue: { name: 'staghorn', o: { flower: '#3a86e0', flower2: '#c8f2ff', seed: 'b' }, bio: ['#28a8ff', 1.6], r: 0.5, s: [2.0, 3.2] },
  cloudRose: { name: 'aqCloud', o: { flower: '#ff7a84', flower2: '#ffd2cc' }, bio: ['#ff3a7a', 0.7], r: 0.72, s: [1.2, 2.2] },
  cloudGold: { name: 'aqCloud', o: { flower: '#ffa53e', flower2: '#ffeaa8', seed: 'g' }, bio: ['#ffb03a', 0.5], r: 0.72, s: [1.1, 2.0] },
  cloudPearl: { name: 'aqCloud', o: { flower: '#f3a9c4', flower2: '#fff1ec', seed: 'm' }, bio: ['#ff9ad0', 0.6], r: 0.72, s: [1.1, 2.0] },
  cloudAqua: { name: 'aqCloud', o: { flower: '#2fbfb2', flower2: '#d2fff0', seed: 'q' }, bio: ['#3affe0', 0.8], r: 0.72, s: [1.1, 2.0] },
  cloudVio: { name: 'aqCloud', o: { flower: '#b068e0', flower2: '#f0d8ff', seed: 'v' }, bio: ['#8a5aff', 0.9], r: 0.72, s: [1.1, 2.0] },
  finger: { name: 'fingerCoral', o: { flower: '#ff6f86', flower2: '#ffd8d0' }, bio: ['#ff4a8a', 0.9], r: 0.45, s: [1.8, 3.0] },
  table: { name: 'aqPlate', o: { flower: '#7a62d4', flower2: '#d9c6ff' }, bio: ['#8a5aff', 1.0], r: 0.95, s: [1.5, 2.6] },
  tablePink: { name: 'aqPlate', o: { flower: '#ee6f8e', flower2: '#ffd2cc', seed: 'p' }, bio: ['#ff5a8a', 0.8], r: 0.95, s: [1.4, 2.4] },
  tube: { name: 'tubeSponge', o: { flower: '#ffc61e', flower2: '#fff09a' }, bio: ['#ffe23a', 0.5], r: 0.42, s: [2.0, 3.4] },
  vase: { name: 'aqVase', o: { flower: '#a05ad0', flower2: '#f0c8ff' }, bio: ['#c04aff', 0.8], r: 0.6, s: [1.1, 1.9] },
  vaseRose: { name: 'aqVase', o: { flower: '#e65a94', flower2: '#ffdce6', seed: 't' }, bio: ['#ff5aa8', 0.8], r: 0.6, s: [1.1, 1.9] },
  fan: { name: 'aqFan', o: { flower: '#e02a5c', flower2: '#ff9466' }, bio: ['#ff2a7a', 0.9], r: 0.55, s: [1.7, 2.9] },
  fanVio: { name: 'aqFan', o: { flower: '#8a48d0', flower2: '#f29ae0', seed: 'v' }, bio: ['#c04aff', 0.9], r: 0.55, s: [1.7, 2.9] },
} satisfies Record<string, Kind>;
type K = keyof typeof KINDS;
/** crown, shoulder, foot, for each palette: every bed keeps to three or four of them, so it reads as one colour chord */
const PAL: [K[], K[], K[]][] = [
  [['stagHot', 'fan', 'tablePink'], ['cloudRose', 'tube', 'fan', 'stagHot'], ['finger', 'cloudGold', 'cloudRose']],
  [['table', 'stagBlue', 'vase'], ['cloudVio', 'vaseRose', 'fanVio', 'stagBlue'], ['cloudPearl', 'cloudAqua', 'finger']],
  [['tube', 'vase'], ['cloudGold', 'fanVio', 'cloudAqua'], ['cloudPearl', 'cloudGold', 'cloudAqua']],
];
/** meadows of eelgrass, cool green under the reefs */
const MEADOWS: [number, number, number][] = [[-26.4, 18.0, 3.0], [27, 11.5, 2.8], [-13, -21.8, 2.6], [8.0, -22.8, 2.6], [-24.5, 22.5, 2.6], [19.5, 23.0, 2.6], [6.2, 23.4, 2.2], [-4.5, 9.6, 2.4], [-19.2, 9.4, 2.4], [9.2, 2.2, 2.4], [19.6, 1.4, 2.6], [-14.6, -3.2, 2.6], [5.6, -7.4, 2.2], [-22.4, -12.2, 2.2], [12.6, 18.6, 2.2]];
const drift = (x: number, z: number, s: number): number => smooth(0.42, 0.62, noise2(x * 0.18 + s, z * 0.18 - s));

export function buildReef(ctx: ArtContext, land: Terrain): { group: THREE.Group; homes: THREE.Vector3[]; dispose(): void } {
  const { def, engine } = ctx, group = new THREE.Group(); group.name = 'reef'; const R = ctx.rng.fork('reef'), q = engine.quality.name, kQ = q === 'low' ? 0.6 : q === 'medium' ? 0.85 : 1; const bin: { dispose(): void }[] = [], homes: THREE.Vector3[] = [];
  const LET = [[4.6, 4.9, 3.4], [-7.6, 3.4, 3.1], [14.4, 1.9, 2.9], [10.4, -7.4, 3.2], [24.4, 20.0, 3.0], [-26.5, 20, 3.0]] as const;   // the big anemones, and who may not grow on top of them
  const f = land.field, clearOfGate = (x: number, z: number, r: number): boolean => MOUTHS.every((g) => { const dx = x - g.x, dz = z - g.z, d = dx * g.tx + dz * g.tz, l = Math.abs(dx * g.tz - dz * g.tx); return d < -5.6 || d > 5 || l > 3.6 + r; }) && Math.hypot(x - P.cowl.x, z - P.cowl.z) > 2.2 + r && Math.hypot(x - P.arch.x, z - P.arch.z) > 3.4 + r;
  // who stands alone must be seen from the front: nothing big right before them
  const SEEN = [[P.diver.x, P.diver.z, 1.5, 2.6], [P.chest.x, P.chest.z, 2.2, 2.6], [P.valve.x, P.valve.z, 1.5, 1.8], [P.sign.x, P.sign.z, 0.8, 1.2], ...Object.entries(LONE).flatMap(([k, v]): number[][] => (k === 'columns' ? (v as readonly (readonly number[])[]).map((c) => [c[0], c[1], 0.9, 1.2]) : [[(v as readonly number[])[0], (v as readonly number[])[1], k === 'horse' || k === 'pearls' ? 1.2 : 0.7, 1.6]]))] as const;
  const walk = (x: number, z: number, r: number): boolean => x > 4.4 - r && x < 13.4 + r && Math.abs(z - 23.1) < 1.1 + r * 0.8;   // the crab's own street
  const lonely = (x: number, z: number, r: number): boolean => !walk(x, z, r) && SEEN.every(([a, c, w, d]) => Math.hypot((x - a) / (w + r), Math.max(0, Math.abs(z - c - d / 2) - d / 2) / (w + r)) > 1);
  const room = (x: number, z: number, r: number): boolean => lonely(x, z, r * 0.8) && LET.every(([ax, az, s]) => Math.hypot(ax - x, az - z) > s * 0.36 + r) && f.road(x, z) > r && f.plot(x, z) > r && roofY(x, z) > height(x, z) + 2.2 && Math.abs(x) < 29.3 - r * 0.5 && Math.abs(z) < 25.3 - r * 0.5 && clearOfGate(x, z, r * 0.6);
  const beds = new Map<K, Spots>(), spot = (x: number, z: number, scale: number, y = height(x, z)): Spots[number] => { const e = 0.15, nx = -(height(x + e, z) - height(x - e, z)) / (2 * e), nz = -(height(x, z + e) - height(x, z - e)) / (2 * e), l = Math.hypot(nx, 1, nz); return { x, y, z, rot: R.range(0, TAU), scale, nx: nx / l, ny: 1 / l, nz: nz / l, r: R.next() }; };
  // nothing hides a building site from the player, who looks down from +z: whatever stands in front of one grows smaller until its picture is clear of the rim, or not at all
  const veils = (k: K, s: Spots[number], q: number): boolean => { const up = PLANTS[KINDS[k].name].h * q, wide = KINDS[k].r * q; return plots.some((p) => { if (p.kind === 'path' || s.z < p.z - 0.3) return false; const dz = s.z - p.z; return Math.hypot(p.x - s.x, dz - Math.min(Math.max(dz, 0), up * 0.95)) < 1.25 + wide * 0.85; }); };
  const all: [number, number, number][] = [];
  const put = (k: K, s: Spots[number]): void => { for (let i = 0; i < 6; i++) { const q = s.scale * (1 - i * 0.1); if (veils(k, s, q) || f.plot(s.x, s.z) < KINDS[k].r * q * 0.8 || f.road(s.x, s.z) < KINDS[k].r * q * 0.9 || !lonely(s.x, s.z, KINDS[k].r * q * 0.8) || s.y + PLANTS[KINDS[k].name].h * q > roofY(s.x, s.z) - 0.5) continue; all.push([s.x, s.z, KINDS[k].r * q]); let b = beds.get(k); if (!b) beds.set(k, (b = [])); b.push(q === s.scale ? s : { ...s, scale: q }); return; } };

  // ---- reef heads: a few big round rocks, one tall thing off centre, its shoulders, and a low skirt on the side toward the light
  const big: Spots = [];
  for (const [cx, cz, r, h, pal] of MOUNDS) {
    const [crown, shoulder, foot] = PAL[pal], near = cz > 8 ? 0.66 : 1;
    for (let i = 0; i < Math.round(2 + r); i++) { const a = i * 2.4 + R.range(-0.3, 0.3), d = r * (i ? R.range(0.45, 0.8) : 0.05), x = cx + Math.sin(a) * d, z = cz + Math.cos(a) * d; if (room(x, z, 0.4)) big.push({ ...spot(x, z, R.range(0.8, 1.05) * (0.5 + h * 0.55) * (i ? 0.75 : 1.3)), y: height(x, z) - 0.15 }); }
    const taken: [number, number, number][] = []; const grow = (list: K[], n: number, d0: number, d1: number, size: number, top: number): void => { let i = R.int(0, 9); for (let m = 0; m < n; m++) for (let t = 0; t < 14; t++) { const k = list[i % list.length], K0 = KINDS[k], s = lerp(K0.s[0], K0.s[1], R.next()) * size * near, a = R.range(0, TAU), d = r * Math.sqrt(R.range(d0 * d0, d1 * d1)), x = cx + Math.sin(a) * d, z = cz + Math.cos(a) * d, rr = K0.r * s; if (!room(x, z, 0.25 + rr * 0.4) || taken.some((q2) => Math.hypot(q2[0] - x, q2[1] - z) < (q2[2] + rr) * 0.74)) continue; taken.push([x, z, rr]); put(k, spot(x, z, s, height(x, z) + top * h * clamp01(1 - d / (r * 1.05)) - 0.05)); if (R.chance(0.45)) i++; break; } };
    grow(crown, Math.max(1, Math.round(r * 0.6)), 0, 0.4, 1.05 + 0.1 * r, 0.45); grow(shoulder, Math.round(r * 2.2 * kQ), 0.4, 1.05, 0.95, 0.36); grow(foot, Math.round(r * 2.6 * kQ), 0.95, 1.7, 0.72, 0);
    land.shade(cx, cz, r * 1.2, 0.35);
  }
  const rk = (s: Spots, tint: string, seed: string): void => { group.add(rocks(engine, 'boulder', s, { tex: 'coral', tint, terrain: land, wild: 0.2, wear: 0.3, seed, variants: 2, castShadow: true })); }; rk(big.filter((_, i) => i % 3), '#e6b0b6', 'a'); rk(big.filter((_, i) => i % 3 === 0), '#bfaee0', 'b');

  // ---- strays between the heads: a dozen families, thin on purpose
  const sow = (seed: string, count: number, radius: number, w: (x: number, z: number) => number, scale: [number, number], o: { road?: number; plot?: number; tall?: number; edge?: number; cluster?: number } = {}): Spots => scatter({ def, rng: new Rng(`sky reef ${seed}`), count: Math.round(count * kQ), radius, avoid: { road: o.road ?? 0.35, plot: o.plot ?? 0.3, collider: 0.2, edge: o.edge ?? 0.8 }, mask: (x: number, z: number) => (clearOfGate(x, z, 0.8) ? w(x, z) : 0), cluster: { freq: 0.12, amount: o.cluster ?? 0.9, seed: seed.length * 3.1 }, scale, tall: o.tall });
  const warm = (x: number): number => smooth(4, -8, x);
  for (const [k, n, hot] of [['finger', 14, 1], ['cloudRose', 8, 1], ['cloudGold', 6, 1], ['cloudVio', 8, 0], ['cloudPearl', 12, 0], ['stagBlue', 5, 0]] as [K, number, number][]) for (const s of sow(k, n, 1.7, (x, z) => (hot ? warm(x) : 1 - warm(x)) * drift(x, z, k.length + hot), [0.9, 1.7])) put(k, s);

  // ---- the rim: where the water touches the rock the reef has built itself a wall, one colour to a stretch, low in front, open where the threads of water leave and at the mouths
  { const L: V[] = []; for (let i = 0; i < 720; i++) { const a = (i / 720) * TAU, p = onDome(a, -0.373); L.push([p[0] * 0.968, 0, p[2] * 0.965]); } const falls = (ISLE.falls as { x: number; z: number; width: number }[]), stones: Spots = []; let acc = 0, seg = 0, want = 0.5; const CH: K[][] = [['fan', 'cloudRose', 'finger', 'tube'], ['cloudGold', 'stagHot', 'finger', 'tube'], ['cloudAqua', 'fanVio', 'cloudPearl', 'vase'], ['cloudVio', 'stagBlue', 'cloudPearl', 'fanVio'], ['cloudRose', 'vaseRose', 'tablePink', 'finger']];
    for (let i = 1; i < L.length; i++) { const step = Math.hypot(L[i][0] - L[i - 1][0], L[i][2] - L[i - 1][2]); acc += step; seg += step; if (acc < want) continue; acc = 0; const x = L[i][0] + R.range(-0.35, 0.35), z = L[i][2] + R.range(-0.35, 0.35), front = z > 8, tall = front ? R.range(0.75, 1.4) : lerp(1.3, 3.0, R.next() ** 1.4); want = (front ? 1.15 : 1.5) / kQ * R.range(0.8, 1.25); if (falls.some((w) => Math.hypot(w.x - x, w.z - z) < w.width * 0.5 + 1.5) || f.road(x, z) < 0.5 || f.plot(x, z) < 0.5 || !clearOfGate(x, z, 0.5)) continue;
      const c = CH[Math.floor(seg / 11) % CH.length], k = c[R.int(0, c.length - 1)], s = Math.min(KINDS[k].s[1] * 1.1, tall / PLANTS[KINDS[k].name].h); if (all.some((q2) => Math.hypot(q2[0] - x, q2[1] - z) < (q2[2] + KINDS[k].r * s) * 0.7)) continue; put(k, spot(x, z, s)); if (R.chance(0.45)) { const u = R.range(0.9, 1.5), m = L[(i + 6) % 720]; stones.push({ ...spot(m[0] * 1.012, m[2] * 1.012, front ? u * 0.5 : u * 0.75), y: height(m[0], m[2]) - 0.1 }); } }
    rk(stones, '#c9a6dc', 'c'); }
  // ---- behind the clam and behind the skull the road is cut through the rise, out to the very rim. Nobody walks there, and everybody sees the cut: the reef has filled it with what fell in, and grown over that
  { const wall: Spots = [], set = (k2: K, x: number, z: number, s: number, y: number): void => { const b = beds.get(k2), o = { ...spot(x, z, s, y), nx: 0, ny: 1, nz: 0 }; if (b) b.push(o); else beds.set(k2, [o]); };
    for (const [x, z, s, y] of [[-29.7, 2.3, 2.5, 0.6], [-28.5, 3.2, 2.7, 0.6], [-27.1, 3.8, 1.8, 0.7], [-29.8, 4.7, 2.9, 0.4], [-29.95, 6.9, 1.9, 0.6], [-28.9, 1.8, 1.4, 3.3], [-29.9, 8.0, 1.5, 2.2], [29.7, -20.4, 2.2, 1.7], [29.1, -19.5, 2.5, 1.7], [28.0, -18.6, 1.7, 3.6], [30.0, -18.6, 2.8, 1.5], [30.4, -16.1, 1.6, 1.7], [28.5, -20.3, 1.2, 4.0]]) wall.push({ ...spot(x, z, s, y), nx: 0, ny: 1, nz: 0 });
    rk(wall.filter((w) => w.x < 0), '#e0a6b4', 'd'); rk(wall.filter((w) => w.x > 0), '#b9a8de', 'e');
    for (const [k2, x, z, s, y] of [['fan', -28.6, 4.3, 1.6, 2.55], ['cloudRose', -27.5, 3.5, 1.5, 2.6], ['tube', -29.5, 3.2, 1.9, 2.6], ['tablePink', -29.9, 5.0, 1.7, 2.9], ['finger', -28.6, 5.9, 2.0, 1.6], ['stagHot', -29.9, 7.0, 2.0, 2.5], ['cloudGold', -28.4, 2.2, 1.3, 3.5], ['finger', -26.6, 4.6, 1.7, 2.0], ['cloudRose', -29.6, 9.0, 1.1, 2.0], ['cloudGold', -26.1, 5.2, 0.9, 1.3],
      ['table', 29.3, -19.5, 1.7, 3.6], ['stagBlue', 28.2, -18.8, 1.8, 3.2], ['cloudVio', 30.0, -18.0, 1.6, 3.5], ['fanVio', 27.3, -18.2, 1.6, 2.7], ['cloudPearl', 29.2, -20.9, 1.2, 4.2], ['vase', 29.8, -16.5, 1.3, 3.2], ['cloudAqua', 27.3, -19.0, 1.2, 3.6], ['finger', 29.9, -15.3, 1.5, 3.6]] as [K, number, number, number, number][]) set(k2, x, z, s, y); }
  for (const [k, s] of beds) { const d: Kind = KINDS[k], g = plant(engine, d.name, s, { terrain: land, vary: 0.06, variants: 2, castShadow: true, lod: engine.quality.name === 'medium' && d.name === 'aqCloud' ? 2 : 'auto', ...d.o }); alight(g, glow(d.bio[0], d.bio[1])); group.add(g); }

  // ---- kelp: a wood along the back, thinning down the sides
  const kelp = sow('kelp', 64, 1.35, (x, z) => { const back = smooth(-16, -21, z) * smooth(8.4, 11, Math.abs(x)) * (x < 0 && z > -21.6 ? 0 : 1), side = smooth(24.5, 28, Math.abs(x)) * smooth(-5, -12, z) * 0.55 * (x < 0 ? smooth(2, -3, z) : 1); return clamp01(back + side) * smooth(10.5, 13, roofY(x, z)); }, [1.2, 1.9], { road: 1.3, plot: 1.0, tall: 9, edge: 0.9, cluster: 0.6 }).map((s) => ({ ...s, scale: Math.min(s.scale, (roofY(s.x, s.z) - s.y - 1.4) / 7.0) })).filter((s) => s.scale > 0.7);
  const kg = plant(engine, 'aqKelp', kelp, { leaf: '#2f8f5c', leaf2: '#dcec6a', terrain: land, variants: 3 }); alight(kg, glow('#2fd0a0', 0.05)); kg.traverse((o) => { o.receiveShadow = false; }); group.add(kg);   // its own shade is painted in: shadows of leaf on leaf only made it ragged

  // ---- anemones: the big ones are let
  const let_: Spots = []; for (const [x, z, s] of LET) { let_.push(spot(x, z, s)); homes.push(new THREE.Vector3(x, height(x, z), z)); } const ng = plant(engine, 'aqAnem', let_, { flower: '#8fe6b4', flower2: '#ff74bc', bark: '#c2508c', lod: 0, variants: 2, castShadow: false, terrain: land }); alight(ng, glow('#5affc0', 0.6)); group.add(ng);
  const small = (n: string, s: Spots, o: PlantOpts): void => { group.add(plant(engine, n, s, { terrain: land, variants: 2, castShadow: false, ...o })); };
  small('starfish', sow('star', 13, 0.9, () => 0.6, [2.4, 3.8], { road: 0.3, cluster: 0 }), { flower: '#ff6a3a', flower2: '#ffd08a' }); small('shell', sow('shell', 12, 0.7, () => 0.6, [2.4, 3.8], { road: 0.3, cluster: 0 }), { flower: '#fff0e4', flower2: '#f0a898' });

  // round stones along the roads, the size of a fist, in twos and threes
  const kb = new Batch({ seed: 'kerb', ground: null, ao: 0, castShadow: false }), km = (x: number, z: number, k: number, y = 0.02): THREE.Matrix4 => new THREE.Matrix4().compose(new THREE.Vector3(x, height(x, z) + y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, R.range(0, 6), 0)), new THREE.Vector3(k, k * 0.8, k * R.range(0.78, 0.95))), seg = q === 'low' ? 8 : 12;
  const row = along(def, R.fork('kerb2'), { every: 2.1, off: [0.14, 0.3], jitter: 0.7, scale: [1.0, 1.7] }).filter((p) => MOUTHS.every((g) => (p.x - g.x) * g.tx + (p.z - g.z) * g.tz > 0.9 || Math.hypot(p.x - g.x, p.z - g.z) > 8));
  (['#f6a596', '#fbdcc2', '#efb6c0'] as const).forEach((c, i) => kb.instanced(row.filter((_, j) => (j * 7) % 3 === i).map((p) => km(p.x, p.z, p.scale)), (b) => { b.add(ball(0.27, seg, 0.72), 'stone', { color: c, jitter: 0.03 }); }));
  // everything that is pale sand and not ground: the rim of the road and what the rake has drawn on it. One mesh, one call, and the colour of the night falls on all of it alike
  const pp: number[] = [], pc: number[] = [], pi: number[] = [], C = new THREE.Color(); const lay = (nu: number, nv: number, f2: (u: number, v: number) => V, tint: (v: number) => string): void => { const o = pp.length / 3; for (let j = 0; j <= nv; j++) { C.set(tint(j / nv)); for (let i = 0; i <= nu; i++) { pp.push(...f2(i / nu, j / nv)); pc.push(C.r, C.g, C.b); } } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * (nu + 1) + i, b = a + nu + 1; pi.push(a, a + 1, b, b, a + 1, b + 1); } };
  // a raked rim runs along both sides: one low round bank of pale sand, open at the plots, the mouths and where roads meet; every few steps a scallop leans on it
  const lone = (x: number, z: number): boolean => f.road(x, z) > -0.04 && f.plot(x, z) > 0.12 && MOUTHS.every((g) => (x - g.x) * g.tx + (z - g.z) * g.tz > 0.9 || Math.hypot(x - g.x, z - g.z) > 8), shells: THREE.Matrix4[] = [];
  for (const r of roads) for (const side of [-1, 1]) {
    let run: V[] = []; const end = (): void => { const p = run, n = p.length - 1, nv = q === 'low' ? 2 : 4; run = []; if (n < 3) return; // a low swell without sides: an upright one leaves a hairline of shade along the road
      lay(n, nv, (u, v) => { const [x, z, a] = p[Math.round(u * n)], w = v * 2 - 1, t = Math.min(1, 0.25 + 6 * Math.min(u, 1 - u)), o = w * 0.2 * t, X = x + Math.cos(a) * o, Z = z + Math.sin(a) * o; return [X, height(X, Z) + 0.12 * t * (1 - w * w) - 0.015 * w * w, Z]; }, () => '#f6e3b8'); };
    const step = q === 'low' ? 0.8 : 0.5; let i = 0; for (let s = 3.6; s < r.length; s += step, i++) { const p = r.at(s), d = side * (ROAD_W / 2 + 0.02), x = p.x + p.tz * d, z = p.z - p.tx * d; if (!lone(x, z)) { end(); continue; } run.push([x, z, Math.atan2(-p.tx, p.tz)]);
      if (i % 9 === 4) { const o = side * (ROAD_W / 2 + 0.42), a = p.x + p.tz * o, c = p.z - p.tx * o; if (f.road(a, c) > 0.2 && f.plot(a, c) > 0.3) shells.push(new THREE.Matrix4().compose(new THREE.Vector3(a, height(a, c) + 0.03, c), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5, Math.atan2(p.tz * side, -p.tx * side) + R.range(-0.5, 0.5), 0, 'YXZ')), new THREE.Vector3().setScalar(R.range(0.85, 1.25)))); } } end();
  }
  // painted on the sand, not lying on it: the rake's ripples (three or four soft arcs across the road, then a stretch of nothing), and the drift that carries the road into the dark of the shell
  for (const r of roads) for (let s = 6; s < r.length - 1.5; s += R.range(2.0, 3.6)) { const n = R.int(2, 4), c0 = R.range(-0.35, 0.35), bow = R.range(0.18, 0.34) * R.sign(); for (let i = 0; i < n; i++, s += 0.62) { const half = R.range(0.55, 0.95), c = c0 + R.range(-0.15, 0.15), s0 = s; if (s0 > r.length - 1) break;
    lay(q === 'low' ? 6 : 10, 1, (u, v) => { const l = c + (u * 2 - 1) * half, w = 0.16 * Math.sin(Math.PI * u), p = r.at(s0 + bow * (u * 2 - 1) ** 2 + (0.5 - v) * w), x = p.x + p.tz * l, z = p.z - p.tx * l; return [x, height(x, z) + 0.05, z]; }, () => '#dcc08c'); } }
  lay(14, 10, (u, v) => { const p = roads[0].at(Math.max(0, 3.05 + 0.16 * Math.sin(u * 11) - v * 3.0)), l = (u * 2 - 1) * 1.46, x = p.x + p.tz * l, z = p.z - p.tx * l; return [x, height(x, z) + 0.05, z]; }, (v) => `#${new THREE.Color('#efdfb8').lerp(new THREE.Color('#1f4a58'), smooth(0.25, 0.95, v)).getHexString()}`);
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); pg.setAttribute('color', new THREE.Float32BufferAttribute(pc, 3)); pg.setIndex(pi); pg.computeVertexNormals();
  const pm = new THREE.MeshStandardMaterial({ name: 'road-paint', vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -8 }); pm.userData.ink = false; nightSand(pm); const paint = new THREE.Mesh(pg, pm); paint.name = 'road paint'; paint.receiveShadow = true; group.add(paint); bin.push(pg, pm);
  const scallop = sheet(q === 'low' ? 10 : 20, 4, (u, v) => { const a = (u - 0.5) * 2.5, w = 0.5 + 0.5 * Math.cos(u * Math.PI * 20), k = 0.06 + v * (0.46 - 0.05 * Math.abs(a) + 0.025 * w * v); return [Math.sin(a) * k, 0.17 * Math.sin(v * Math.PI * 0.62) * (1 - 0.35 * Math.abs(a)) + 0.022 * w * v, 0.2 - Math.cos(a) * k]; });
  (['#ff9d86', '#fff1dc'] as const).forEach((c, i) => kb.instanced(shells.filter((_, j) => j % 2 === i), (b) => { b.add(scallop.clone(), 'ceramic', { color: c, jitter: 0.02 }); }));
  const kbt = kb.build(); group.add(kbt.group); bin.push(kbt);
  const grass = buildGrass(engine, def, { kind: 'seagrass', on: [], mask: (x: number, z: number) => MEADOWS.reduce((v, [mx, mz, r]) => Math.max(v, smooth(r, r * 0.45, Math.hypot(x - mx, z - mz) + 1.2 * (noise2(x * 0.5, z * 0.5) - 0.5))), 0), density: 1.3, height: 0.95, root: '#2f7f68', tip: '#93d47c', dry: '#d8dc7a', dryness: 0.25, road: 0.6, plot: 0.5 }); group.add(grass.group); bin.push(grass);

  // ---- what the corals throw on the sand when they are on
  for (const [x, y, z, c, i, r] of [[-21.4, 2.4, -9.4, '#ff5a98', 20, 10], [-28.4, 3.0, 3.4, '#ff8f7a', 12, 8], [22.6, 2.4, -2.6, '#3a9cff', 26, 11], [13, 2.6, -8, '#a45aff', 24, 10], [3.6, 2.8, 4.4, '#46ffc0', 16, 8], [-6.4, 2.0, 3.4, '#ff6aa8', 11, 7], [21, 4, -20, '#30e0a8', 22, 11]] as const) engine.lights.add({ x, y: height(x, z) + y, z, color: c, intensity: i, radius: r, night: 1, priority: 2 });
  return { group, homes, dispose() { for (const x of bin) x.dispose(); } };
}
