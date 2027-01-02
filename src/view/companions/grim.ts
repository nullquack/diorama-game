/**
 * Grim — the wolf who has an agreement with Ylva. Charcoal above, white below, eyes that shine out of a dark mask, and a woven blanket in her colour, because now and then he carries her: his back is as high as her hip.
 *
 *   Wolf    one animal: bones, a gait that is laid down by the ground it covers, and what it can do (bite, hold on, howl, sit, lie, leap, be patted, carry). Knows nothing of meshes.
 *   Wolves  one instanced draw call with room for several. `new Wolves(1, { color })` is Grim; `new Wolves(4, { ice: true })` is the pack of Fimbulwinter, the same animal as flat blue light. He is GRIM_SIZE larger than drawn, the pack is not; `night(0..1)` once a frame makes his eyes burn in the dark.
 *
 * Everything inside is in figure units like the heroes (one unit = HERO_SCALE in the world), +Z forward, +X left. No material of its own: he wears the paint of the figures.
 */
import * as THREE from 'three';
import { clamp, clamp01, damp, lerp, smooth, wrapAngle, TAU } from '@/core/math';
import { LAYER, U } from '@/render/shared';
import { FigureBuilder, LOD, M, ball, geo, link, lock, rod, type P3, type PartOpts, type Skin } from '../figures/builder';
import { Chain, chainBones, type ChainDef } from '../figures/chain';
import { figUniforms, figureDepth, figureMaterial, type FigUniforms } from '../figures/material';
import { BoneTexture, Rig, Springy, type BoneDef, type FrameDelta } from '../figures/rig';
import { lodCount } from '../figures/shape';

const V3 = THREE.Vector3;
// ---- his body: sections of hide along a line through the middle ------------------------------------------------------
/** a cut through the animal: where its middle is, half width, how far up and down it goes; `s` = place on the row of bones it hangs from */
interface Cut { z: number; y: number; w: number; u: number; d: number; s?: number }
const cr = (a: number, b: number, c: number, d: number, t: number): number => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
type Uv = (s: number, t: number) => readonly [number, number, number?];
/** A surface around a row of cuts. u runs around: 0 = the back, .25 = his left side, .5 = the belly; v from the first cut to the last. */
class Hide {
  constructor(readonly c: readonly Cut[]) {}
  private k(key: 'z' | 'y' | 'w' | 'u' | 'd' | 's', v: number): number { const c = this.c, n = c.length - 1, q = Math.min(n - 1e-6, Math.max(0, v * n)), i = Math.floor(q), g = (j: number): number => c[j][key] ?? 0, b = g(i), e = g(i + 1); return cr(i ? g(i - 1) : 2 * b - e, b, e, i + 2 > n ? 2 * e - b : g(i + 2), q - i); }
  at(u: number, v: number, o: THREE.Vector3): THREE.Vector3 {
    const e = 2e-3, v0 = Math.max(0, v - e), v1 = Math.min(1, v + e), ty = this.k('y', v1) - this.k('y', v0), tz = this.k('z', v1) - this.k('z', v0), l = Math.hypot(ty, tz) || 1, a = u * TAU, c = Math.cos(a), h = c * Math.max(0, this.k(c > 0 ? 'u' : 'd', v));
    return o.set(Math.sin(a) * Math.max(0, this.k('w', v)), this.k('y', v) + (h * tz) / l, this.k('z', v) - (h * ty) / l);
  }
  normal(u: number, v: number, o: THREE.Vector3): THREE.Vector3 { const e = 2e-3; v = Math.min(1 - 2 * e, Math.max(2 * e, v)); this.at(u + e, v, A); this.at(u - e, v, o); A.sub(o); this.at(u, v + e, B); this.at(u, v - e, o); B.sub(o); return o.crossVectors(B, A).normalize(); }
  /** the way the coat lies: from the nose to the tail */
  grain(u: number, v: number, o: THREE.Vector3): THREE.Vector3 { const e = 4e-3; this.at(u, Math.max(0, v - e), A); this.at(u, Math.min(1, v + e), o); return o.subVectors(A, o).normalize(); }
  bone(v: number): number { return this.k('s', v); }
  /** v of the section at height z */
  find(z: number): number { let a = 0, b = 1; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (this.k('z', m) < z) a = m; else b = m; } return (a + b) / 2; }
  skin(nu: number, nv: number): THREE.BufferGeometry { return this.cloth((s, t) => [s, t], nu, nv); }
  /** Something lying on the hide: f(s, t) → u, v and how far above it, s and t in 0..1. Edges are as sharp as they are drawn. */
  cloth(f: Uv, nu: number, nv: number): THREE.BufferGeometry {
    nu = lodCount(nu, 3); nv = lodCount(nv, 3); const P: number[] = [], N: number[] = [], T: number[] = [], I: number[] = [], p = new V3(), n = new V3();
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const s = i / nu, t = j / nv, [u, v, h = 0] = f(s, t); this.normal(u, v, n); this.at(u, v, p); P.push(p.x + n.x * h, p.y + n.y * h, p.z + n.z * h); N.push(n.x, n.y, n.z); T.push(s, t); }
    const w = nu + 1, x = f(0.5, 0.5), y = f(0.6, 0.5), z = f(0.5, 0.6), flip = (y[0] - x[0]) * (z[1] - x[1]) - (y[1] - x[1]) * (z[0] - x[0]) > 0; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = j * w + i; if (flip) I.push(q, q + w, q + 1, q + 1, q + w, q + w + 1); else I.push(q, q + 1, q + w, q + 1, q + w + 1, q + w); } return geo(P, N, T, I);
  }
  /** One tuft of the coat: a three-sided blade with a ridge, broad at the root and pointed. It stands off by `out`, falls by `fall`, curls up at the tip by `curl`, and takes the light of the hide it grows from, so that the coat shades as one mass and only its edge is ragged. */
  tuft(u: number, v: number, len: number, w: number, o: { out?: number; fall?: number; side?: number; th?: number; calm?: number; curl?: number; steps?: number } = {}): THREE.BufferGeometry {
    const p = this.at(u, v, new V3()), n = this.normal(u, v, new V3()), g = this.grain(u, v, new V3()), out = o.out ?? 0.3; g.addScaledVector(new V3().crossVectors(g, n), o.side ?? 0); g.y -= o.fall ?? 0.2; g.normalize(); const pt = (k: number, h: number): P3 => { const q = p.clone().addScaledVector(g, k * len).addScaledVector(n, h * len); return [q.x, q.y, q.z]; }; return spike([pt(-0.14, -0.12), pt(0.25, out * 0.72), pt(0.62, out), pt(1, out * (0.55 + (o.curl ?? 0)))], w, { th: o.th ?? 0.5, up: n, calm: o.calm ?? 0.62, steps: o.steps ?? 3 });
  }
}
const A = new V3(), B = new V3(), UP = new V3(0, 1, 0);
/** a blade of fur along four points: three sides, sharp end. `calm`: how much of its light comes from `up` instead of its own shape */
export function spike(pts: P3[], w: number, o: { th?: number; up: THREE.Vector3; calm?: number; steps?: number; /** how wide it is where it grows, 0..1 of its width: small where the root can be seen */ root?: number }): THREE.BufferGeometry {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p)), false, 'centripetal'), P: number[] = [], N: number[] = [], T: number[] = [], I: number[] = [], C = new V3(), D = new V3(), S = new V3(), O = new V3(), n = new V3(), st = lodCount(o.steps ?? 4, 2), th = o.th ?? 0.5, k = o.calm ?? 0.5, rt = o.root ?? 0.74;
  for (let j = 0; j <= st; j++) { const t = j / st; c.getPoint(t, C); c.getTangent(t, D); O.copy(o.up).addScaledVector(D, -o.up.dot(D)).normalize(); S.crossVectors(D, O).normalize(); const r = w * (t < 0.3 ? rt + (1 - rt) * Math.sin((t / 0.3) * Math.PI * 0.5) : Math.pow(1 - (t - 0.3) / 0.7, 0.92)) + 1e-5;
    for (const [x, y, u] of [[-1, 0, 0], [0, th, 0.5], [1, 0, 1], [1, 0, 1], [0, -th * 0.35, 0.5], [-1, 0, 0]] as const) { const under = P.length / 3 - j * 6 > 2; P.push(C.x + (S.x * x + O.x * y) * r, C.y + (S.y * x + O.y * y) * r, C.z + (S.z * x + O.z * y) * r); n.copy(S).multiplyScalar(x * 0.8).addScaledVector(O, under ? -0.7 : 0.75).normalize(); if (!under) n.lerp(o.up, k).normalize(); N.push(n.x, n.y, n.z); T.push(u, t); } }
  for (let j = 0; j < st; j++) for (const i of [0, 1, 3, 4]) { const q = j * 6 + i; I.push(q, q + 1, q + 6); if (j < st - 1) I.push(q + 1, q + 7, q + 6); } return geo(P, N, T, I);
}

const ROW = ['pelvis', 'spine', 'chest', 'neck', 'head'] as const;
const BODY = new Hide([
  { z: -0.480, y: 0.640, w: 0, u: 0, d: 0, s: 0 }, { z: -0.445, y: 0.630, w: 0.070, u: 0.055, d: 0.085, s: 0 }, { z: -0.345, y: 0.612, w: 0.118, u: 0.090, d: 0.130, s: 0.05 }, { z: -0.200, y: 0.610, w: 0.104, u: 0.080, d: 0.098, s: 0.45 }, { z: -0.050, y: 0.610, w: 0.108, u: 0.084, d: 0.112, s: 1 },
  { z: 0.100, y: 0.606, w: 0.136, u: 0.104, d: 0.158, s: 1.6 }, { z: 0.250, y: 0.610, w: 0.150, u: 0.128, d: 0.182, s: 2 }, { z: 0.350, y: 0.672, w: 0.136, u: 0.120, d: 0.168, s: 2.35 }, { z: 0.420, y: 0.768, w: 0.116, u: 0.100, d: 0.128, s: 3 }, { z: 0.462, y: 0.860, w: 0.098, u: 0.080, d: 0.096, s: 3.5 }, { z: 0.480, y: 0.910, w: 0.06, u: 0.05, d: 0.06, s: 4 },
]);
const SKULL = new Hide([
  { z: 0.392, y: 0.905, w: 0, u: 0, d: 0 }, { z: 0.414, y: 0.905, w: 0.088, u: 0.078, d: 0.086 }, { z: 0.485, y: 0.910, w: 0.138, u: 0.108, d: 0.112 }, { z: 0.562, y: 0.900, w: 0.126, u: 0.100, d: 0.096 }, { z: 0.622, y: 0.880, w: 0.082, u: 0.070, d: 0.052 },
  { z: 0.700, y: 0.866, w: 0.060, u: 0.052, d: 0.034 }, { z: 0.782, y: 0.858, w: 0.050, u: 0.046, d: 0.030 }, { z: 0.818, y: 0.854, w: 0.034, u: 0.036, d: 0.022 }, { z: 0.830, y: 0.854, w: 0, u: 0, d: 0 },
]);
const TAIL: P3[] = [[0, 0.668, -0.440], [0, 0.620, -0.560], [0, 0.535, -0.665], [0, 0.435, -0.755], [0, 0.345, -0.865]];
const BRUSH = new Hide([{ z: -0.965, y: 0.290, w: 0, u: 0, d: 0 }, { z: -0.900, y: 0.325, w: 0.062, u: 0.056, d: 0.062 }, { z: -0.800, y: 0.395, w: 0.108, u: 0.092, d: 0.118 }, { z: -0.690, y: 0.510, w: 0.118, u: 0.098, d: 0.132 }, { z: -0.570, y: 0.612, w: 0.094, u: 0.076, d: 0.104 }, { z: -0.440, y: 0.668, w: 0.050, u: 0.046, d: 0.054 }]);

/** a leg: joint at the body, lengths of the three parts, where the paw stands */
interface Leg { n: string; x: number; y: number; z: number; l: [number, number, number]; fx: number; fz: number; mu: number; hind: boolean }
const PAW = 0.036, LEG = (n: string): Leg => { const s = n[1] === 'L' ? 1 : -1; return n[0] === 'H' ? { n, x: s * 0.088, y: 0.570, z: -0.318, l: [0.250, 0.252, 0.170], fx: s * 0.092, fz: -0.375, mu: 0.44, hind: true } : { n, x: s * 0.098, y: 0.548, z: 0.250, l: [0.236, 0.236, 0.078], fx: s * 0.096, fz: 0.272, mu: 0.24, hind: false }; };
const LEGS = ['HL', 'HR', 'FL', 'FR'].map(LEG);
const CHAINS: ChainDef[] = [{ name: 'tail', parent: 'rump', pts: TAIL, hz: 1.7, damp: 0.30, lag: 0.040, max: 0.85, hang: 0.12, wave: 0.030, soft: 0.92 }, { name: 'bead', parent: 'neck', pts: [[0, 0.765, 0.600], [0, 0.690, 0.640]], hz: 2.2, damp: 0.14, lag: 0.020, max: 1.2, hang: 0.9 }];
const DEFS: BoneDef[] = [
  { name: 'body', at: [0, 0.61, 0] }, { name: 'pelvis', parent: 'body', at: [0, 0.625, -0.150] }, { name: 'spine', parent: 'body', at: [0, 0.61, -0.04] }, { name: 'chest', parent: 'body', at: [0, 0.625, 0.060] }, { name: 'neck', parent: 'chest', at: [0, 0.655, 0.310] }, { name: 'head', parent: 'neck', at: [0, 0.855, 0.452] },
  { name: 'jaw', parent: 'head', at: [0, 0.852, 0.560] }, { name: 'lids', parent: 'head', at: [0, 0.912, 0.590] }, { name: 'earL', parent: 'head', at: [0.078, 0.985, 0.470] }, { name: 'earR', parent: 'head', at: [-0.078, 0.985, 0.470] }, { name: 'rump', parent: 'pelvis', at: [0, 0.655, -0.430] },
  ...LEGS.flatMap((l): BoneDef[] => { const t = l.hind ? 'pelvis' : 'chest', [a, b, c] = l.l; return [{ name: 'a' + l.n, parent: t, at: [l.x, l.y, l.z] }, { name: 'b' + l.n, parent: 'a' + l.n, at: [l.x, l.y - a, l.z] }, { name: 'c' + l.n, parent: 'b' + l.n, at: [l.x, l.y - a - b, l.z] }, { name: 'd' + l.n, parent: 'c' + l.n, at: [l.x, l.y - a - b - c, l.z] }]; }),
  ...chainBones(CHAINS),
];

// ---- paint -------------------------------------------------------------------------------------------------------------
export interface Coat { /** belly, chest, cheeks and legs */ fur: string; /** back, neck and tail */ back: string; /** where the two meet */ mid: string; /** mask and ears */ mask: string; /** the light in his eyes and in the bead */ eye: string; /** the stripe over his nose, the same as hers */ paint: string }
export const GRIM: Coat = { fur: '#eef3fa', back: '#394460', mid: '#74829d', mask: '#242b3e', eye: '#7fe6ff', paint: '#d8303a' }; /** the pack of Fimbulwinter is seen as light only: paler on top, so that it stays bright */ export const ICE: Coat = { ...GRIM, back: '#9db0c8', mid: '#c4d0e2', mask: '#3a4762', eye: '#9df0ff' };
/** how much larger than his drawing he is: a wolf for somebody who rides */ export const GRIM_SIZE = 1.22;
export const mix = (a: string, b: string, k: number): string => '#' + new THREE.Color(a).lerp(new THREE.Color(b), clamp01(k)).getHexString();

function sculpt(b: FigureBuilder, c: Coat): void {
  const /** the coarse copies: from 2 on as somebody else's small pet, from 2.5 on only as a shadow */ far = LOD.k > 2, shade = LOD.k > 2.5, F = M.felt, pale = c.mid, no = { ao: '' } as const, bodySkin = (_u: number, v: number): Skin => { const s = clamp(BODY.bone(v), 0, 3.999), i = Math.floor(s); return [ROW[i], ROW[i + 1], smooth(0, 1, s - i)]; }, at = (v: number): { bone: string; abs: true; skin: () => Skin } => { const k = bodySkin(0, v); return { bone: 'body', abs: true, skin: () => k }; };
  // ---- trunk and neck in one piece, white below
  b.add(BODY.skin(11, 12), { bone: 'body', abs: true, skin: bodySkin, mat: F, color: (_p, u) => { const k = Math.min(u, 1 - u); return far ? mix(c.back, c.fur, smooth(0.12, 0.34, k)) : mix(mix(c.back, c.mid, 0.45), c.fur, smooth(0.24, 0.35, k)); }, ao: 'wolf', aoMul: 0.5 });
  // the dark of the back, torn along its edge like the coat itself
  const saw = (t: number, n: number): number => Math.abs(((t * n) % 1) - 0.5) * 2, V = (z: number): number => BODY.find(z);
  { const v0 = V(-0.455), v1 = V(0.44), n = 20; b.add(BODY.cloth((s, t) => { const k = Math.min(1, Math.sin(Math.PI * clamp(t * 0.94 + 0.04, 0, 1)) * 1.7), j = Math.round(t * n) % 2; return [(s * 2 - 1) * k * (0.222 + 0.046 * j), lerp(v0, v1, t) - (j ? 0.012 : 0) * (Math.abs(s * 2 - 1)), 0.005]; }, 4, n), { bone: 'body', abs: true, skin: (_u, v) => bodySkin(0, lerp(v0, v1, v)), mat: F, color: c.back, ...no, ink: 0.35, fine: true }); }
  // ---- the ruff: two wreaths of thick locks, and what stands up along his spine
  let nt = 0; const T = (u: number, v: number, len: number, w: number, o: Parameters<Hide['tuft']>[4], col: PartOpts['color']): void => { b.add(BODY.tuft(u, v, len, w, o), { ...at(v), mat: F, color: col, ...no, ink: 0.7, fine: nt++ % 2 > 0 || (shade && nt % 4 > 1) }); }, tip = (root: string, end: string) => (_p: THREE.Vector3, _u: number, v: number): string => mix(root, end, smooth(0.1, 0.6, v));
  const dark = tip(c.back, mix(c.back, c.mid, 0.32)), light = tip(pale, c.fur), half = tip(c.back, mix(c.back, c.mid, 0.72)), coat = (k: number): PartOpts['color'] => (k < 0.24 ? dark : k < 0.36 ? half : light);
  for (let i = 0; i < 11; i++) { const u = (i + 0.5) / 11, k = Math.min(u, 1 - u); T(u, 0.735, (k < 0.15 ? 0.20 : 0.24) + 0.05 * smooth(0.25, 0.5, k), 0.072, { out: 0.30 + 0.06 * (i % 2), fall: 0.20 + 0.25 * smooth(0.2, 0.5, k), curl: 0.25 }, coat(k)); }
  for (let i = 0; i < 9; i++) { const u = i / 9, k = Math.min(u, 1 - u); T(u, 0.850, (k < 0.15 ? 0.18 : 0.215) + 0.03 * smooth(0.25, 0.5, k), 0.066, { out: 0.36 + 0.06 * (i % 2), fall: 0.14, curl: 0.25, steps: 2 }, coat(k)); }
  for (const [u, v, l, w, f] of [[0.44, 0.635, 0.20, 0.060, 0.55], [0.56, 0.635, 0.20, 0.060, 0.55], [0.5, 0.69, 0.23, 0.070, 0.75], [0.37, 0.66, 0.20, 0.058, 0.45], [0.63, 0.66, 0.20, 0.058, 0.45]] as const) T(u, v, l, w, { out: 0.26, fall: f, curl: 0.2 }, c.fur);
  for (const [z, l] of [[0.20, 0.19], [-0.24, 0.15], [-0.35, 0.17]] as const) T(0, V(z), l, 0.058, { out: 0.15, fall: 0, curl: 0.95, steps: 2 }, dark);
  for (const s of [1, -1]) { T(0.5 + s * 0.07, V(0.05), 0.16, 0.042, { out: 0.14, fall: 0.5, steps: 2 }, c.fur); T(0.5 + s * 0.10, V(-0.13), 0.14, 0.038, { out: 0.14, fall: 0.35, steps: 2 }, c.fur); }
  // ---- head
  const hd = { bone: 'head', abs: true, mat: F } as const, H = (z: number): number => SKULL.find(z);
  b.add(SKULL.skin(10, 9), { ...hd, color: (_p, u) => mix(c.back, c.fur, smooth(0.14, 0.30, Math.min(u, 1 - u))), ao: 'wolf', aoMul: 0.35 });
  // mask: down the bridge of the nose, round both eyes, up between the ears in three points
  { const a = H(0.806), z = H(0.426), W = [0.070, 0.085, 0.085, 0.110, 0.200, 0.238, 0.205, 0.150, 0.172, 0.060], n = W.length - 1, wd = (t: number): number => { const q = Math.min(n - 1e-6, t * n), i = Math.floor(q); return lerp(W[i], W[i + 1], q - i); }; b.add(SKULL.cloth((s, t) => [(s * 2 - 1) * wd(t), lerp(a, z, t), 0.010], 4, n * 2), { ...hd, color: c.mask, ...no, ink: 0.4, fine: shade }); }
  for (const s of [1, -1]) { // a brow that hoods the eye, a white mark over it, and the eye itself: a slit of light with a pale rim, or it would drown in the mask
    const slit = (m: number, h: number): THREE.BufferGeometry => SKULL.cloth((x, y) => { const q = y * 2 - 1, k = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(q), 1.7)), 0.8); return [s * (0.142 - 0.034 * q + ((x < 0.5 ? -0.025 : 0.047) * k + (x < 0.5 ? -m : m)) * (x === 0.5 ? 0 : 1)), H(0.604) + q * (0.050 + m * 1.1), h]; }, 2, 6); b.add(slit(0.0085, 0.0142), { bone: 'lids', abs: true, mat: F, color: '#dcebfa', ...no, ink: 0.8, fine: true });
    b.add(SKULL.cloth((x, y) => { const q = y * 2 - 1, w = 0.024 * Math.pow(Math.max(0, 1 - q * q), 0.6); return [s * (0.092 - 0.020 * q) + (x - 0.5) * 2 * w, H(0.566) + q * 0.024, 0.015]; }, 2, 4), { ...hd, color: c.fur, ...no, ink: 0.3, fine: true });
    b.add(slit(0, 0.0172), { bone: 'lids', abs: true, mat: M.glow, color: c.eye, glow: 1.0, ...no, fine: shade }); b.add(SKULL.cloth((x, y) => { const q = y * 2 - 1; return [s * (0.153 - 0.009 * q) + (x - 0.5) * (0.042 * (1 - q * q) + 0.001), H(0.612) + q * 0.010, 0.0200]; }, 2, 3), { bone: 'lids', abs: true, mat: F, color: '#173a5c', ...no, ink: 0, fine: true });
    b.add(spike([[s * 0.022, 0.948, 0.640], [s * 0.052, 0.966, 0.612], [s * 0.096, 0.972, 0.560], [s * 0.128, 0.990, 0.505]], 0.022, { th: 0.7, up: new V3(s * 0.35, 0.9, 0.3).normalize(), calm: 0.5 }), { ...hd, color: c.mask, ...no });
  }
  // whiskers of fur on the cheeks: what makes a dog's face a wolf's
  for (const s of [1, -1]) for (const [p, w] of [[[[0.100, 0.930, 0.530], [0.150, 0.935, 0.490], [0.200, 0.925, 0.445], [0.246, 0.932, 0.405]], 0.046], [[[0.104, 0.885, 0.545], [0.160, 0.868, 0.505], [0.205, 0.832, 0.470], [0.238, 0.800, 0.452]], 0.050], [[[0.080, 0.842, 0.555], [0.118, 0.806, 0.525], [0.138, 0.762, 0.505], [0.150, 0.716, 0.500]], 0.044]] as [P3[], number][]) b.add(spike(p.map(([x, y, z]) => [s * x, y, z] as P3), w, { th: 0.5, up: new V3(s * 0.55, 0.25, 0.80).normalize(), calm: 0.55 }), { ...hd, color: tip(pale, c.fur), ...no, ink: 0.7, fine: w < 0.045 });
  // the stripe she paints on both of them, right across the eyes
  b.add(SKULL.cloth((x, y) => { const k = x * 2 - 1; return [k * 0.262, H(0.606) + (y - 0.5) * 0.078 * (1 - 0.55 * k * k), 0.0125]; }, 8, 1), { ...hd, color: c.paint, ...no, ink: 0.4, fine: true });
  b.add(ball(0.030, 7, 0.78, 0.85), { ...hd, at: [0, 0.878, 0.816], mat: M.enamel, color: '#232a3a', ...no });
  // lower jaw, tongue and teeth
  const JAW = new Hide([{ z: 0.530, y: 0.832, w: 0.050, u: 0.008, d: 0.030 }, { z: 0.620, y: 0.826, w: 0.052, u: 0.008, d: 0.034 }, { z: 0.700, y: 0.826, w: 0.044, u: 0.007, d: 0.028 }, { z: 0.775, y: 0.830, w: 0.034, u: 0.006, d: 0.020 }, { z: 0.796, y: 0.832, w: 0, u: 0, d: 0 }]); b.add(JAW.skin(6, 5), { bone: 'jaw', abs: true, mat: F, color: (_p, u) => (Math.abs(u - 0.5) > 0.33 ? '#b5495a' : c.fur), ...no });
  for (const s of [1, -1]) for (const [bone, x, y, z, l, k] of [['head', 0.036, 0.842, 0.772, -0.050, 1], ['head', 0.046, 0.842, 0.712, -0.026, 0.8], ['jaw', 0.027, 0.832, 0.762, 0.038, 0.85]] as const) b.add(rod(0.0105 * k, 0.001, 0, Math.abs(l), 4, 0), { bone, abs: true, at: [s * x, y, z], rot: [l < 0 ? Math.PI - 0.10 : 0, 0, 0], mat: M.enamel, color: '#fffaf0', ...no, fine: true });
  // ears: a cupped blade, dark outside, and a smaller one lying in it
  for (const s of [1, -1]) { const e = s > 0 ? 'earL' : 'earR', P = (k: number, y: number, z: number): P3 => [s * k, y, z]; b.add(lock([P(0.072, 0.950, 0.462), P(0.088, 1.030, 0.462), P(0.104, 1.100, 0.470), P(0.112, 1.168, 0.484)], { w: 0.058, th: 0.42, root: 0.95, belly: 0.18, up: [s * 0.45, 0, -1], seg: 5, steps: 4 }), { bone: e, abs: true, mat: F, color: (_p, _u, v) => mix(mix(c.mask, c.back, 0.55), c.mask, smooth(0.25, 0.75, v)), ...no }); b.add(lock([P(0.072, 0.965, 0.486), P(0.085, 1.032, 0.490), P(0.097, 1.085, 0.497), P(0.105, 1.132, 0.504)], { w: 0.036, th: 0.16, root: 0.9, belly: 0.22, up: [s * 0.25, 0, 1], seg: 4, steps: 3 }), { bone: e, abs: true, mat: F, color: '#d9b9bd', ...no, ink: 0.4, fine: true }); }
  // ---- tail: a brush as thick as his neck
  const ts = (v: number): Skin => link('tail', 4, 1 - v), tc = (v: number): string => mix(c.mask, c.back, smooth(0.14, 0.34, v)); b.add(BRUSH.skin(8, 9), { bone: 'rump', abs: true, skin: (_u, v) => ts(v), mat: F, color: (_p, u, v) => mix(tc(v), c.fur, smooth(0.30, 0.46, Math.min(u, 1 - u)) * smooth(0.30, 0.55, v)), ...no });
  for (const [u, v, l] of [[0.25, 0.58, 0.24], [-0.25, 0.54, 0.24], [0.5, 0.60, 0.26], [0, 0.50, 0.22], [0.34, 0.36, 0.22], [-0.34, 0.33, 0.22], [0.5, 0.36, 0.22], [0.12, 0.30, 0.19]] as const) { const k = ts(v); b.add(BRUSH.tuft(u, v, l, 0.056, { out: 0.24, fall: 0.02, curl: 0.15 }), { bone: 'rump', abs: true, skin: () => k, mat: F, color: u === 0.5 ? (_p, _u, q) => mix(c.mid, c.fur, smooth(0.1, 0.7, q)) : (_p, _u, q) => mix(tc(v), mix(c.back, c.mid, 0.5), smooth(0.2, 0.9, q) * smooth(0.30, 0.45, v)), ...no, ink: 0.7, fine: shade && v < 0.4 }); }
  // ---- legs
  for (const l of LEGS) {
    const [la, lb, lc] = l.l, s = Math.sign(l.x), y1 = -la, y2 = -la - lb, y3 = y2 - lc, h = l.hind, bones = ['a', 'b', 'c'].map((k) => k + l.n);
    // rings from the joint down: [y, half width, forward, back]
    const R: [number, number, number, number, number?][] = h ? [[0.060, 0, 0, 0], [0.040, 0.050, 0.085, 0.080], [-0.060, 0.074, 0.118, 0.108], [-0.160, 0.066, 0.094, 0.092], [y1, 0.048, 0.056, 0.058], [y1 - 0.09, 0.042, 0.050, 0.062], [y2 + 0.03, 0.030, 0.034, 0.044], [y2 - 0.01, 0.031, 0.034, 0.040], [y3 + 0.05, 0.030, 0.034, 0.030], [y3, 0.036, 0.040, 0.034]] : [[0.090, 0, 0, 0], [0.060, 0.046, 0.080, 0.072], [-0.040, 0.066, 0.096, 0.100], [-0.140, 0.056, 0.070, 0.074], [y1, 0.044, 0.050, 0.060], [y1 - 0.10, 0.037, 0.042, 0.044], [y2 + 0.02, 0.034, 0.038, 0.036], [y2 - 0.03, 0.033, 0.038, 0.034], [y3, 0.037, 0.042, 0.034]];
    if (far) { R.splice(7, 1); R.splice(5, 1); R.splice(1, 1); } const n = R.length - 1, P: number[] = [], N: number[] = [], T: number[] = [], I: number[] = [], sg = lodCount(6, 4), sub = lodCount(1, 1), nv = n * sub, val = (k: 0 | 1 | 2 | 3, v: number): number => { const q = Math.min(n - 1e-6, Math.max(0, v * n)), i = Math.floor(q), g = (j: number): number => R[Math.min(n, Math.max(0, j))][k]!; return k ? Math.max(0, cr(g(i - 1), g(i), g(i + 1), g(i + 2), q - i)) : lerp(g(i), g(i + 1), q - i); }, f = (u: number, v: number, o: THREE.Vector3): THREE.Vector3 => { const a = u * TAU + Math.PI, cz = Math.cos(a); return o.set(Math.sin(a) * val(1, v), val(0, v), cz * val(cz > 0 ? 2 : 3, v)); }, p = new V3(), q = new V3(), r = new V3();
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= sg; i++) { const u = i / sg, v = j / nv, vv = clamp(v, 0.01, 0.99); f(u, v, p); P.push(p.x, p.y, p.z); f(u + 1e-3, vv, q).sub(f(u - 1e-3, vv, r)); f(u, vv - 4e-3, r).sub(f(u, vv + 4e-3, p)); q.cross(r).normalize(); N.push(q.x, q.y, q.z); T.push(u, v); } for (let j = 0; j < nv; j++) for (let i = 0; i < sg; i++) { const k = j * (sg + 1) + i, w = sg + 1; I.push(k, k + w, k + 1, k + 1, k + w, k + w + 1); }
    b.add(geo(P, N, T, I), { bone: bones[0], skin: (_u, _v, w) => { const y = w.y - l.y; return y > (y1 + y2) / 2 ? [bones[0], bones[1], smooth(y1 + 0.045, y1 - 0.045, y)] : [bones[1], bones[2], smooth(y2 + 0.030, y2 - 0.030, y)]; }, mat: F, color: (w) => mix(c.fur, h ? c.back : c.mid, smooth(h ? -0.135 : -0.02, h ? 0.02 : 0.06, w.y) * (w.x * s > 0 ? 1 : 0.2)), ...no });
    // feathering: back of the thigh and the elbow, a spur at the hock
    const tf = (bone: string, pts: P3[], w: number): void => { b.add(spike(pts, w, { th: 0.5, up: new V3(s * 0.8, 0.1, -0.5).normalize(), calm: 0.6, steps: 3 }), { bone, mat: F, color: c.fur, ...no, ink: 0.7, fine: true }); };
    if (h) { tf(bones[0], [[s * 0.018, -0.02, -0.055], [s * 0.030, -0.10, -0.115], [s * 0.026, -0.19, -0.150]], 0.050); tf(bones[0], [[s * 0.018, -0.10, -0.050], [s * 0.026, -0.18, -0.090], [s * 0.020, -0.255, -0.120]], 0.040); tf(bones[2], [[0, 0.030, -0.018], [0, -0.005, -0.060], [0, -0.055, -0.085]], 0.026); } else { tf(bones[0], [[s * 0.018, -0.05, -0.050], [s * 0.026, -0.14, -0.100], [s * 0.020, -0.225, -0.135]], 0.046); tf(bones[1], [[0, -0.02, -0.030], [0, -0.09, -0.065], [0, -0.155, -0.072]], 0.030); }
    // paw: broad, with dark claws
    const d = 'd' + l.n; b.add(ball(0.060, shade ? 4 : 6, 0.72, 1.20), { bone: d, at: [0, 0.003, 0.028], mat: F, color: c.fur, ...no, keep: (w) => w.y > -0.036 }); for (const x of [-1, 0, 1]) b.add(spike([[x * 0.026, 0.006, 0.078 - Math.abs(x) * 0.012], [x * 0.029, 0.002, 0.096 - Math.abs(x) * 0.012], [x * 0.031, -0.012, 0.110 - Math.abs(x) * 0.012], [x * 0.032, -0.030, 0.118 - Math.abs(x) * 0.012]], 0.014, { th: 1, up: UP, calm: 0.2, steps: 2 }), { bone: d, mat: M.enamel, color: '#333c50', ...no, fine: true });
  }
  // ---- what people have given him: a blanket with a woven border, a girth, a collar with a bead of ice
  { const v0 = V(-0.150), v1 = V(0.165), rim = (x: number): [number, number] => { const q = (x * 1.10 - 0.05); return [clamp01(q), q < 0 || q > 1 ? 0 : 1]; }; b.add(BODY.cloth((x, y) => { const [s, a] = rim(x), [t, e] = rim(y), k = s * 2 - 1; return [k * 0.262, lerp(v0, v1, t), a * e * (0.016 + 0.006 * Math.cos(k * 1.3))]; }, 9, 5), { bone: 'body', abs: true, skin: (_u, y) => bodySkin(0, lerp(v0, v1, y)), mat: M.cloth, tint: true, pat: 'zigzag', pal: 'cream', uv: (_p, x, y) => [y * 0.9, Math.min(x, 1 - x) * 1.55], ao: '' });
    b.add(BODY.cloth((x, y) => [x, V(0.008) + (y - 0.5) * 0.030, y > 0.1 && y < 0.9 ? 0.0125 : -0.004], 12, 3), { bone: 'body', abs: true, skin: () => bodySkin(0, V(0.008)), mat: M.leather, color: '#7a4f38', ...no, fine: true }); }
  { const k = bodySkin(0, 0.875), y = 0.875; b.add(BODY.cloth((x, t) => [x, y + (t - 0.5) * 0.046, t > 0.1 && t < 0.9 ? 0.050 : 0.01], 12, 3), { bone: 'body', abs: true, skin: () => k, mat: M.leather, tint: true, ...no, fine: true }); }
  b.add(ball(0.032, 6, 1.5, 0.8), { bone: 'bead0', abs: true, at: [0, 0.690, 0.640], mat: M.glow, color: c.eye, ...no, fine: shade });
}

// ---- how he moves -------------------------------------------------------------------------------------------------------
export type WolfAct = /** stands, walks, trots or runs, whatever the ground asks for */ 'follow' | /** one snap, .45 s */ 'bite' | /** has hold of something: braced, pulls and shakes his head; in the air he hangs on */ 'hold' | /** .9 s and as long as it is kept */ 'howl' | 'sit' | 'lie' | /** through the air, paws first */ 'leap' | /** stands still under a hand */ 'pet' | /** somebody is on his back */ 'ride';
/** one picture of the animal: body, pelvis, chest, neck, head, jaw, ears, tail, lids; then five numbers a leg (x, height, z, lean of the last part, paw). Pitch + = nose down */
const X = { x: 0, y: 1, z: 2, p: 3, r: 4, w: 5, pp: 6, pw: 7, cp: 8, cw: 9, np: 10, nw: 11, hp: 12, hw: 13, hr: 14, jaw: 15, ear: 16, fan: 17, tp: 18, tw: 19, lid: 20 } as const, L0 = 21, NQ = L0 + 20;
type Q = Float32Array; const blend = (a: Q, b: Q, w: number): void => { if (w > 0.001) for (let i = 0; i < NQ; i++) a[i] += (b[i] - a[i]) * w; };
const foot = (q: Q, k: number, x: number, y: number, z: number, mu: number, paw: number): void => { const o = L0 + k * 5; q[o] = x; q[o + 1] = y; q[o + 2] = z; q[o + 3] = mu; q[o + 4] = paw; };
/** when each paw meets the ground within one stride, and how long it stays: walk, trot, a gallop that goes round (hind, hind, all in the air, fore, fore, all gathered) */
const FALL = [[0, 0.5, 0.25, 0.75, 0.62], [0, 0.5, 0.5, 1.0, 0.45], [0.02, 0.13, 0.62, 0.50, 0.27]] as const;
const hop = (u: number): number => Math.max(0, Math.sin(clamp01(u) * Math.PI));
const E = new THREE.Euler(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), va = new V3(), vb = new V3(), vc = new V3(), pole = new V3(), SC = new V3(), ONE = new V3(1, 1, 1), inv = new THREE.Matrix4(), rot = new THREE.Matrix4(), down = new V3(), wind = new V3();
const qE = (o: THREE.Quaternion, p: number, y: number, r: number): THREE.Quaternion => o.setFromEuler(E.set(p, y, r, 'YXZ'));

export class Wolf {
  readonly rig = new Rig(DEFS); /** figure space → world */ readonly matrix = new THREE.Matrix4(); private chains = CHAINS.map((c) => new Chain(this.rig, c)); private ix = Object.fromEntries(DEFS.map((d, i) => [d.name, i])) as Record<string, number>;
  /** what he does, and for how long */ act: WolfAct = 'follow'; t = 0;
  /** where he looks relative to where he faces: to his left, up (radians) */ look = 0; lookUp = 0;
  /** height over the ground while he is thrown or leaps, world units */ air = 0; /** rate of climb, −1 … 1: nose up or down in the leap */ rise = 0;
  /** ground rise relative to where he stands, world units */ ground: ((x: number, z: number) => number) | null = null;
  /** a paw comes down: world position, the way he goes, 1 = at a gallop. For prints of rime */ onStep: ((x: number, z: number, dir: number, force: number) => void) | null = null;
  /** world positions: between his teeth · where somebody sits, and how the back tilts there (+ = nose down) */ readonly mouth = new V3(); readonly saddle = new V3(); tilt = 0; /** world: the top of his head, where a hand may lie */ readonly crown = new V3(); /** −1 … 1: how the stride lifts whoever sits on him */ beat = 0;
  /** units a second in figure size, smoothed; place in the stride 0..1; 0 walk, 1 trot, 2 gallop */ speed = 0; phase = 0.3; gait = 0;
  readonly sq = new Springy(1, 3.4, 0.40); private clock = 0; private yaw = 0; private pos = new V3(); private live = false; private seed = 0; private turn = 0; private pitch = new Springy(0, 2.0, 0.5); private roll = new Springy(0, 1.9, 0.45); private accel = 0; private slope = 0; private dt = 0.016;
  private q = new Float32Array(NQ); private r = new Float32Array(NQ); private w: Record<WolfAct, number> = { follow: 1, bite: 0, hold: 0, howl: 0, sit: 0, lie: 0, leap: 0, pet: 0, ride: 0 }; private mv = 0; private down = [true, true, true, true]; private feet = LEGS.map(() => ({ x: 0, z: 0, t: 1, fx: 0, fz: 0 })); private planted = false;
  private prev = new THREE.Matrix4(); private frame: FrameDelta = { m: new THREE.Matrix4(), q: new THREE.Quaternion(), teleport: true };
  constructor(readonly size = 1, seed = 0) { this.seed = seed * 7.3; this.clock = seed * 3.1; }
  play(a: WolfAct): void { if (a !== this.act || a === 'bite' || a === 'howl') { this.act = a; this.t = 0; } }

  /** x, y, z: where he stands (the ground under him); dir: the way he faces */
  update(dt: number, x: number, y: number, z: number, dir: number): void {
    dt = clamp(dt, 1e-5, 0.08); this.dt = dt; this.clock += dt; this.t += dt; const c = this.clock + this.seed, q = this.q, S = this.size, jump = !this.live || Math.hypot(x - this.pos.x, z - this.pos.z) > 3.5 * S;
    const dist = jump ? 0 : Math.hypot(x - this.pos.x, z - this.pos.z) / S, v = dist / dt, was = this.speed; this.speed = jump ? 0 : damp(this.speed, v, 14, dt); this.accel = damp(this.accel, clamp((this.speed - was) / dt, -40, 40), 12, dt);
    const dy = jump ? 0 : wrapAngle(dir - this.yaw); this.yaw = dir; this.turn = damp(this.turn, clamp(dy / dt, -7, 7), 9, dt); this.pos.set(x, y, z); this.live = true;
    const s = this.speed, want = s < 1.25 ? 0 : s < 2.9 ? 1 : 2; this.gait = damp(this.gait, want, want > this.gait ? 9 : 6, dt); this.mv = damp(this.mv, s > 0.12 ? 1 : 0, s > 0.12 ? 16 : 9, dt);
    for (const k in this.w) { const a = k as WolfAct; this.w[a] = a === 'bite' ? (this.act === a ? 1 : 0) : damp(this.w[a], this.act === a ? 1 : 0, a === 'leap' || a === 'hold' ? 20 : a === 'howl' ? 15 : a === 'lie' || a === 'sit' ? 5.5 : 9, dt); }
    // ---- layers: stand, run, and what he is up to
    this.stand(q, c); this.step(q, dt, this.mv < 0.5 && !jump); if (this.mv > 0.01) { this.run(this.r, dist, s, (s + was) / 2); blend(q, this.r, smooth(0.05, 0.6, this.mv)); }
    const w = this.w; if (w.pet > 0.01) { this.pat(q, c, w.pet); } if (w.sit > 0.01) { this.sit(this.r, c); blend(q, this.r, w.sit); } if (w.lie > 0.01) { this.lie(this.r, c); blend(q, this.r, w.lie); } if (w.hold > 0.01) { this.hold(this.r, c); blend(q, this.r, w.hold); } if (w.leap > 0.01) { this.leap(this.r, c); blend(q, this.r, w.leap); }
    if (w.howl > 0.01) this.howl(q, c, w.howl); if (this.act === 'bite') this.bite(q, this.t); if (w.ride > 0.01) { q[X.y] -= 0.018 * w.ride; q[X.np] += 0.06 * w.ride; }
    // ---- the head goes where he looks, ears play, the body leans into what it does
    const lk = (1 - w.hold) * (1 - w.leap) * (1 - w.howl); q[X.nw] += clamp(this.look, -1.5, 1.5) * 0.45 * lk; q[X.hw] += clamp(this.look, -1.5, 1.5) * 0.50 * lk; q[X.hp] -= this.lookUp * 0.7 * lk; q[X.np] -= this.lookUp * 0.3 * lk;
    const tr = clamp(this.turn, -5, 5), fast = smooth(1.5, 5, s); q[X.cw] += tr * 0.055; q[X.pw] -= tr * 0.045; q[X.nw] += tr * 0.06; q[X.tw] -= tr * 0.10; this.pitch.step(clamp(this.accel * 0.011, -0.22, 0.22), dt); this.roll.step(clamp(-tr * s * 0.014, -0.34, 0.34), dt); q[X.p] -= this.pitch.x; q[X.y] -= Math.abs(this.pitch.x) * 0.16; q[X.r] += this.roll.x * (0.5 + 0.5 * fast);
    const st = clamp(this.sq.step(1, dt), 0.78, 1.25); q0.setFromAxisAngle(va.set(0, 1, 0), dir); this.matrix.compose(va.set(x, y + this.air, z), q0, SC.set(S / Math.sqrt(st), S * st, S / Math.sqrt(st)));
    this.solve(q); // ---- tail and bead swing with the whole of him
    inv.copy(this.matrix).invert(); const f = this.frame; if (jump) f.teleport = true; else { f.m.multiplyMatrices(inv, this.prev); f.q.setFromRotationMatrix(rot.extractRotation(f.m)); f.teleport = false; } this.prev.copy(this.matrix);
    down.set(0, -1, 0).transformDirection(inv); const uw = U.uWind.value, g = uw.z * (1.2 + uw.w * Math.sin(c * 1.3) * Math.sin(c * 0.37 + 2)); wind.set(uw.x, 0.1, uw.y).transformDirection(inv).multiplyScalar(g * 1.3); for (const h of this.chains) h.update(this.rig, dt, f, down, wind, s);
    this.mouth.set(0, -0.012, 0.300).applyMatrix4(this.rig.world[this.ix.head]).applyMatrix4(this.matrix); this.saddle.set(0, 0.092, 0.050).applyMatrix4(this.rig.world[this.ix.spine]).applyMatrix4(this.matrix); this.crown.set(0, 0.165, 0.045).applyMatrix4(this.rig.world[this.ix.head]).applyMatrix4(this.matrix); this.tilt = q[X.p]; this.beat = Math.cos((this.phase - 0.02) * TAU) * this.mv * clamp01(this.gait);
  }

  // ---- pictures ------------------------------------------------------------------------------------------------------
  private stand(q: Q, c: number): void {
    const br = Math.sin(c * 2.3), sw = Math.sin(c * 0.53); q.fill(0); q[X.x] = sw * 0.012; q[X.y] = br * 0.004 - 0.004; q[X.r] = sw * 0.02; q[X.cp] = br * 0.014; q[X.pp] = -0.02; q[X.np] = -0.04 - br * 0.012; q[X.hp] = 0.10 + br * 0.01; q[X.lid] = 1;
    const a = Math.sin(c * 0.37) * Math.sin(c * 0.83 + 1.1); q[X.nw] = clamp(a * 1.3, -0.5, 0.5) * 0.5; q[X.hw] = clamp(a * 1.3, -0.5, 0.5) * 0.7; q[X.hr] = Math.sin(c * 0.61) * 0.05; q[X.fan] = Math.max(0, Math.sin(c * 1.9) - 0.93) * 6 * Math.sin(c * 40); q[X.tp] = -0.20 + br * 0.02; q[X.tw] = Math.sin(c * 1.1) * 0.16; const b = (c * 0.31) % 1; if (b < 0.035) q[X.lid] = 0.1;
    LEGS.forEach((l, k) => foot(q, k, l.fx, 0, l.fz + (k === 0 ? -0.035 : k === 1 ? 0.03 : k === 2 ? 0.018 : -0.012), l.mu, 0));
  }
  /** paws stay where they are until the body has turned or drifted too far from them; then they step, crosswise */
  private step(q: Q, dt: number, on: boolean): void {
    const sn = Math.sin(this.yaw), cs = Math.cos(this.yaw), S = this.size, ox = this.pos.x / S, oz = this.pos.z / S;
    for (let k = 0; k < 4; k++) {
      const f = this.feet[k], o = L0 + k * 5, lx = q[o], lz = q[o + 2], wx = ox + lx * cs + lz * sn, wz = oz - lx * sn + lz * cs; if (!on || !this.planted) { f.x = f.fx = wx; f.z = f.fz = wz; f.t = 1; continue; }
      const busy = this.feet.some((g, i) => i !== k && g.t < 0.7 && i + k !== 3); if (f.t >= 1 && !busy && Math.hypot(wx - f.x, wz - f.z) > 0.085) { f.t = 0; f.fx = f.x; f.fz = f.z; }
      if (f.t < 1) { f.t = Math.min(1, f.t + dt / 0.19); const u = f.t * f.t * (3 - 2 * f.t); f.x = lerp(f.fx, wx, u); f.z = lerp(f.fz, wz, u); q[o + 1] = hop(f.t) * 0.085; q[o + 3] += hop(f.t) * (LEGS[k].hind ? 0.7 : -0.9); q[o + 4] = hop(f.t) * 0.7; if (f.t >= 1) this.onStep?.(f.x * S, f.z * S, this.yaw, 0.2); }
      const dx = f.x - ox, dz = f.z - oz; q[o] = dx * cs - dz * sn; q[o + 2] = dx * sn + dz * cs;
    }
    this.planted = on;
  }
  /** Walk, trot and gallop are one movement with other numbers. The stride is measured out in ground, so no paw ever slides. */
  private run(q: Q, dist: number, s: number, mean: number): void {
    const L = clamp(0.74 + 0.29 * mean, 0.7, 3.9), g = clamp(this.gait, 0, 2), i = Math.min(1, Math.floor(g)), k = g - i, F = FALL[i], G = FALL[i + 1]; this.phase = (this.phase + dist / L) % 1; const ph = this.phase, gal = clamp01(g - 1), trot = 1 - Math.abs(g - 1), c = (x: number): number => Math.cos((ph - x) * TAU), duty = lerp(F[4], G[4], k) * (1 - 0.22 * gal * smooth(5.5, 11, s)), run = L * duty, big = smooth(4, 10, s);
    q.fill(0); q[X.lid] = 1;
    // two beats a stride on the walk and trot; at the gallop he is high when gathered (.94), a little less when stretched (.44)
    const two = Math.cos((ph - 0.20) * 2 * TAU); q[X.y] = lerp(two * (0.010 + 0.012 * trot), 0.030 * Math.cos((ph - 0.94) * 2 * TAU) + 0.022 * c(0.94) - 0.022, gal) * (1 + 0.5 * big); q[X.x] = (1 - gal) * 0.012 * Math.sin(ph * TAU);
    q[X.p] = lerp(0.015 * Math.sin(ph * 2 * TAU), -0.135 * c(0.13), gal); const arch = gal * (0.34 + 0.12 * big) * c(0.97); q[X.pp] = -arch * 1.05 - 0.10 * gal; q[X.cp] = arch * 0.62 - 0.05 * gal; q[X.z] = -arch * 0.05;
    q[X.pw] = (1 - gal) * 0.10 * c(0.02); q[X.cw] = -(1 - gal) * 0.09 * c(0.02) + gal * 0.05 * c(0.56); q[X.r] = (1 - gal) * 0.045 * Math.sin(ph * TAU) + gal * 0.05 * c(0.3);
    q[X.np] = lerp(0.14 + 0.04 * two, 0.46 + 0.17 * c(0.66), gal) - q[X.cp] * 0.5 + 0.10 * big; q[X.hp] = -q[X.np] * 0.80 - q[X.cp] * 0.6 - q[X.p] * 0.9 + 0.10 - 0.05 * c(0.80) * gal; q[X.nw] = -q[X.cw] * 0.8; q[X.jaw] = 0.30 * gal + 0.07 * gal * c(0.1) + 0.10 * trot; q[X.ear] = lerp(0.05, 0.62 + 0.20 * c(0.7), gal); q[X.fan] = 0.1 * gal; q[X.tp] = lerp(0.18, 0.52 + 0.22 * c(0.42), smooth(0.4, 2, g)); q[X.tw] = (1 - gal) * 0.18 * Math.sin(ph * TAU);
    for (let n = 0; n < 4; n++) {
      const l = LEGS[n], h = l.hind, f = (((ph - lerp(F[n], G[n], k)) % 1) + 1) % 1, mid = h ? lerp(0.02, 0.085, gal) : lerp(0, 0.02, gal), lift = h ? lerp(0.085, 0.165, gal) : lerp(0.090, 0.200, gal); let a: number, y = 0, mu: number, paw: number;
      if (f < duty) { // on the ground: the body travels over the paw, the heel comes up before it leaves
        const u = f / duty, e = smooth(0.55, 1, u); a = run * (0.5 - u); mu = h ? lerp(0.78, 0.10, smooth(0, 1, u)) : lerp(0.10, 0.52, smooth(0, 0.6, u)) - 0.75 * e; paw = lerp(-0.22 * (1 - smooth(0, 0.2, u)), 0.80, e); y = 0.030 * e;
        if (!this.down[n] && this.mv > 0.4) { const sn = Math.sin(this.yaw), cs = Math.cos(this.yaw), lz = l.fz + mid + a; this.onStep?.(this.pos.x + (l.fx * cs + lz * sn) * this.size, this.pos.z + (lz * cs - l.fx * sn) * this.size, this.yaw, 0.35 + 0.65 * gal); } this.down[n] = true;
      } else { // through the air: trails out behind, folds, reaches past where it will land and comes back to meet the ground
        const u = (f - duty) / (1 - duty), v = smooth(0.06, 0.86, u); this.down[n] = false; a = run * lerp(-0.5, 0.5, v) - 0.13 * gal * hop(u / 0.34) + (0.06 + 0.11 * gal) * hop((u - 0.62) / 0.38); y = 0.030 * (1 - smooth(0, 0.3, u)) + lift * Math.pow(hop(Math.pow(u, h ? 0.86 : 0.78)), 0.9);
        const fold = hop((u - 0.04) / 0.72); mu = h ? lerp(0.10, 0.78, smooth(0.1, 0.9, u)) + fold * 0.55 : lerp(-0.23, 0.10, smooth(0.5, 1, u)) - fold * (0.95 + 0.55 * gal); paw = lerp(0.80, -0.22, smooth(0.45, 0.95, u)) + fold * 0.75;
      }
      foot(q, n, l.fx * lerp(0.92, 0.72, gal), y, l.fz + mid + a, mu, paw);
    }
  }
  private sit(q: Q, c: number): void {
    const br = Math.sin(c * 2.1); this.stand(q, c); q[X.y] = -0.165 + br * 0.003; q[X.z] = -0.035; q[X.p] = -0.50; q[X.pp] = -0.34; q[X.cp] = -0.10 + br * 0.014; q[X.np] = 0.30; q[X.hp] = 0.34; q[X.tp] = -0.15; q[X.tw] = Math.sin(c * 1.7) * 0.30;
    for (let k = 0; k < 2; k++) foot(q, k, LEGS[k].fx * 1.28, 0, -0.185, 1.50, 0); for (let k = 2; k < 4; k++) foot(q, k, LEGS[k].fx * 0.86, 0, 0.200, 0.20, 0);
  }
  /** down like a stone lion, the head up; after a while the chin goes down on his paws and the eyes shut */
  private lie(q: Q, c: number): void {
    const br = Math.sin(c * 1.7), nap = smooth(4.5, 6, this.t) * (1 - smooth(12, 13, this.t % 14)); this.stand(q, c); q[X.y] = -0.400 + br * 0.006; q[X.p] = -0.05; q[X.pp] = -0.10; q[X.cp] = -0.02 + br * 0.012; q[X.r] = 0; q[X.np] = lerp(-0.05, 0.95, nap); q[X.hp] = lerp(0.14, -0.72, nap); q[X.nw] *= 1 - nap; q[X.hw] *= 1 - nap; q[X.jaw] = 0.22 * (1 - nap) * (0.6 + 0.4 * Math.sin(c * 9)); q[X.ear] = 0.15 + 0.25 * nap; q[X.tp] = 0.05; q[X.tw] = 0.75 + Math.sin(c * 2.2) * 0.18 * (1 - nap); if (nap > 0.5) q[X.lid] = 0.08;
    for (let k = 0; k < 2; k++) foot(q, k, LEGS[k].fx * 1.75, 0, -0.145, 1.50, 0); for (let k = 2; k < 4; k++) foot(q, k, LEGS[k].fx * 0.95, 0, 0.590 + (k === 2 ? 0.05 : 0), -1.45, 0);
  }
  private hold(q: Q, c: number): void {
    const up = smooth(0.25, 0.9, this.air / this.size), sh = Math.sin(c * 31), slow = Math.sin(c * 9.5); this.stand(q, c); q[X.lid] = 0.72; q[X.ear] = 0.95; q[X.jaw] = 0.34; q[X.hw] = sh * 0.42; q[X.nw] = sh * 0.26; q[X.hr] = Math.sin(c * 31 + 0.9) * 0.34; q[X.cw] = -sh * 0.10; q[X.pw] = Math.sin(c * 31 - 1.1) * 0.10; q[X.tw] = -sh * 0.25; q[X.tp] = 0.55;
    // on the ground: hind legs dug in, weight thrown back, the whole spine pulls
    q[X.y] = -0.125 + slow * 0.012; q[X.z] = -0.090 + slow * 0.030; q[X.p] = 0.10; q[X.pp] = -0.24; q[X.cp] = 0.20; q[X.np] = 0.42; q[X.hp] = -0.52; foot(q, 0, 0.150, 0, -0.300, 0.95, 0); foot(q, 1, -0.150, 0, -0.250, 0.95, 0); foot(q, 2, 0.150, 0, 0.400, 0.30, -0.1); foot(q, 3, -0.150, 0, 0.350, 0.30, -0.1);
    if (up > 0) { const r = this.up_; r.set(q); r[X.y] = 0; r[X.z] = -0.10; r[X.p] = -1.05 + slow * 0.10; r[X.pp] = 0.10 + slow * 0.12; r[X.cp] = -0.10; r[X.np] = 0.30; r[X.hp] = 0.40; r[X.tp] = -0.3 + slow * 0.2; const k = Math.sin(c * 12) * 0.07; foot(r, 0, 0.100, 0.02 + k, -0.420, -0.2, 1.2); foot(r, 1, -0.100, -0.02 - k, -0.380, -0.1, 1.2); foot(r, 2, 0.130, 0.62, 0.330, -0.5, 0.4); foot(r, 3, -0.130, 0.66, 0.330, -0.5, 0.4); blend(q, r, up); }
  }
  private up_ = new Float32Array(NQ);
  /** drawn out long with the paws ahead of him; gathers himself again on the way down */
  private leap(q: Q, c: number): void {
    const r = clamp(this.rise, -1, 1), g = smooth(0.1, -0.9, r); this.stand(q, c); q[X.p] = -0.42 * r; q[X.pp] = lerp(0.22, -0.30, g); q[X.cp] = lerp(-0.16, 0.14, g); q[X.np] = lerp(0.20, 0.34, g); q[X.hp] = lerp(-0.14, -0.10, g) + 0.2 * r; q[X.jaw] = 0.75; q[X.ear] = 0.95; q[X.tp] = 0.75; q[X.lid] = 0.9;
    for (let k = 0; k < 2; k++) foot(q, k, LEGS[k].fx, lerp(0.16, 0.14, g), lerp(-0.66, -0.20, g), lerp(-0.75, 0.9, g), 1.2 - g); for (let k = 2; k < 4; k++) foot(q, k, LEGS[k].fx * 0.85, lerp(0.42, 0.06, g) + (k === 3 ? 0.05 : 0), lerp(0.60, 0.46, g), lerp(-0.2, 0.25, g), lerp(0.3, -0.4, g));
  }
  /** one snap: a coil you can see, a lunge with the jaws wide, teeth together, a shake */
  private bite(q: Q, t: number): void {
    const co = smooth(0, 0.06, t) * (1 - smooth(0.07, 0.12, t)), go = smooth(0.06, 0.13, t) * (1 - smooth(0.24, 0.44, t)), sh = smooth(0.16, 0.19, t) * (1 - smooth(0.30, 0.40, t)) * Math.sin(t * 62); q[X.z] += -0.08 * co + 0.24 * go; q[X.y] += -0.06 * co - 0.03 * go; q[X.p] += -0.05 * co + 0.06 * go; q[X.pp] -= 0.16 * co - 0.10 * go; q[X.cp] += 0.10 * co; q[X.np] += -0.34 * co + 0.44 * go; q[X.hp] += 0.20 * co - 0.34 * go; q[X.hr] += 0.30 * go + 0.35 * sh; q[X.hw] += 0.35 * sh; q[X.ear] = Math.max(q[X.ear], co, go); q[X.jaw] = Math.max(q[X.jaw] * (1 - go), 1.0 * smooth(0.03, 0.10, t) * (1 - smooth(0.135, 0.155, t))); q[X.tp] += 0.35 * go;
    if (this.mv < 0.5) { q[L0 + 2 * 5 + 2] += 0.17 * go; q[L0 + 3 * 5 + 2] += 0.10 * go; } if (this.t - 0.145 < 0.03 && this.t > 0.145 && this.sq.v > -0.5) this.sq.v -= 1.3; if (t > 0.5) { this.act = 'follow'; }
  }
  /** everything from the tail up becomes one line that ends in his nose */
  private howl(q: Q, c: number, w: number): void {
    const t = this.t, a = smooth(0, 0.10, t) * (1 - smooth(0.10, 0.24, t)), k = w * smooth(0.08, 0.26, t), vib = Math.sin(c * 34) * 0.012 * k; q[X.p] += (0.10 * a - 0.26 * k); q[X.y] -= 0.07 * a + 0.045 * k; q[X.pp] -= 0.24 * k; q[X.cp] += 0.10 * a - 0.18 * k; q[X.np] = lerp(q[X.np], -0.42, k) + 0.34 * a + vib; q[X.hp] = lerp(q[X.hp], -0.62, k) + 0.25 * a + vib; q[X.nw] *= 1 - k; q[X.hw] *= 1 - k; q[X.hr] *= 1 - k; q[X.jaw] = lerp(q[X.jaw], 0.52 + vib * 3, k); q[X.ear] = lerp(q[X.ear], 1, k); q[X.tp] = lerp(q[X.tp], -0.25, k); q[X.lid] = lerp(q[X.lid], 0.12, k);
    if (this.mv < 0.5) { q[L0 + 2 * 5] += 0.035 * k; q[L0 + 3 * 5] -= 0.035 * k; q[L0 + 2 * 5 + 2] += 0.05 * k; }
  }
  /** a hand lies on his head: he leans into it, eyes shut, and the tail says what he would never say */
  private pat(q: Q, c: number, w: number): void { q[X.r] -= 0.05 * w; q[X.nw] = lerp(q[X.nw], -0.10, w); q[X.hw] = lerp(q[X.hw], -0.12 + Math.sin(c * 2.6) * 0.06, w); q[X.hr] = lerp(q[X.hr], -0.20 + Math.sin(c * 2.6) * 0.05, w); q[X.np] = lerp(q[X.np], 0.62, w); q[X.hp] = lerp(q[X.hp], -0.50, w); q[X.ear] = lerp(q[X.ear], 0.75, w); q[X.lid] = lerp(q[X.lid], 0.46, w); q[X.tw] = lerp(q[X.tw], Math.sin(c * 8.5) * 0.42, w); q[X.tp] = lerp(q[X.tp], -0.02, w); q[X.jaw] = lerp(q[X.jaw], 0.12, w); }

  // ---- bones -----------------------------------------------------------------------------------------------------------
  private solve(q: Q): void {
    const r = this.rig, B = this.ix, sl = this.ground ? this.hill() : 0; r.set(B.body, va.set(q[X.x], 0.61 + q[X.y], q[X.z]), qE(q0, q[X.p] - sl, q[X.w], q[X.r]));
    r.fk(B.pelvis, q[X.pp], q[X.pw], 0); r.fk(B.spine, 0, 0, 0); r.fk(B.chest, q[X.cp], q[X.cw], 0); r.fk(B.neck, q[X.np], q[X.nw], 0); r.fk(B.head, q[X.hp], q[X.hw], q[X.hr]); r.fk(B.jaw, q[X.jaw] * 0.85, 0, 0); r.anchor(B.lids, va); r.set(B.lids, va, r.quat[B.head], SC.set(1, clamp(q[X.lid], 0.08, 1.2), 1));
    const e = q[X.ear]; r.fk(B.earL, -0.95 * e, 0.35 * e, -0.50 * e - q[X.fan] * 0.1); r.fk(B.earR, -0.95 * e + q[X.fan] * 0.25, -0.35 * e, 0.50 * e); r.fk(B.rump, q[X.tp], q[X.tw], 0);
    const sn = Math.sin(this.yaw), cs = Math.cos(this.yaw), S = this.size;
    for (let k = 0; k < 4; k++) {
      const l = LEGS[k], o = L0 + k * 5, x = q[o], z = q[o + 2], mu = q[o + 3], [a, b, c] = l.l, ia = B['a' + l.n], ib = B['b' + l.n], ic = B['c' + l.n], id = B['d' + l.n]; let g = 0; if (this.ground && this.air < 0.05) g = clamp(this.ground(this.pos.x + (x * cs + z * sn) * S, this.pos.z + (z * cs - x * sn) * S) / S, -0.30, 0.30);
      const pw = q[o + 4]; va.set(x, PAW + q[o + 1] + g + Math.max(0, Math.sin(clamp(pw, 0, 1.5))) * 0.050, z); vb.set(va.x + (l.x - x) * 0.25, va.y + Math.cos(mu) * c, va.z - Math.sin(mu) * c); r.anchor(ia, vc);
      pole.set(x * (l.hind ? 1.6 : 0.5), l.hind ? 0.25 : -0.15, l.hind ? 1 : -1).applyQuaternion(r.quat[l.hind ? B.pelvis : B.chest]); r.limb(ia, ib, vc, vb, a, b, pole, l.hind ? 1 : -1, vb); pole.set(0, Math.sin(mu), Math.cos(mu)); if (pole.z < 0.1) pole.z = 0.1; va.sub(vb); const m = va.length(); va.multiplyScalar(c / (m || 1)).add(vb); r.aim(ic, vb, va, pole); r.set(id, va, qE(q0, pw, 0, 0), ONE);
    }
  }
  /** how the ground tilts under him from rump to chest */ private hill(): number { const G = this.ground!, sn = Math.sin(this.yaw) * 0.3 * this.size, cs = Math.cos(this.yaw) * 0.3 * this.size, x = this.pos.x, z = this.pos.z; this.slope = lerp(this.slope, clamp(Math.atan2(G(x + sn, z + cs) - G(x - sn, z - cs), 0.6 * this.size), -0.5, 0.5), 1 - Math.exp(-16 * this.dt)); return this.air > 0.05 ? 0 : this.slope * 0.85; }
}

// ---- the mesh -----------------------------------------------------------------------------------------------------------
const cache = new Map<string, THREE.BufferGeometry>();
/** the animal as geometry; coarse 1 = as on the shelf, the shadow uses 2.6 */
export function wolfGeometry(coat: Coat = GRIM, coarse = 1, ao = true): THREE.BufferGeometry { const key = JSON.stringify(coat) + coarse; let g = cache.get(key); if (!g) { LOD.k = coarse; try { const b = new FigureBuilder(new Rig(DEFS)); sculpt(b, coat); g = b.build({ ao }); } finally { LOD.k = 1; } cache.set(key, g); } return g; }

export interface WolvesOpts { /** the player's colour: collar and blanket */ color?: THREE.ColorRepresentation; /** flat blue light instead of fur: the pack of Fimbulwinter */ ice?: boolean; /** units in the world per figure unit, as HERO_SCALE */ scale?: number; /** how much larger than drawn: GRIM_SIZE, and 1 for the pack */ size?: number; coarse?: number; coat?: Coat }
/** every wolf of a run that is being shown, by his Warden (Hero.id): view/pets.ts puts them here, and the effects ask where he is */ export const GRIMS = new Map<number, Wolf>();
/** One draw call (and one for the shadows) for up to `rows` wolves in the same colour. `update` every wolf, then `sync()`. */
export class Wolves {
  readonly group = new THREE.Group(); readonly mesh: THREE.InstancedMesh; readonly low: THREE.InstancedMesh; readonly all: Wolf[]; readonly bones: BoneTexture; readonly uniforms: FigUniforms; /** 0 = not there; size of its entrance, 1 = whole */ readonly show: Float32Array; readonly tris: number;
  constructor(readonly rows = 1, o: WolvesOpts = {}) {
    const S = (o.scale ?? 1) * (o.size ?? (o.ice ? 1 : GRIM_SIZE)), coat = o.coat ?? (o.ice ? ICE : GRIM), g = wolfGeometry(coat, o.coarse ?? 1), lo = wolfGeometry(coat, 2.6, false); this.all = Array.from({ length: rows }, (_, i) => new Wolf(S, i * 0.37)); this.bones = new BoneTexture(DEFS.length, rows); this.uniforms = figUniforms(this.bones); this.uniforms.uSmear.value.set(0, 0, 0, 0); /* a fresh Vector4 has w = 1, and w draws him a whole unit nearer */ this.uniforms.uPlayer.value.set(o.color ?? '#c8452e'); this.uniforms.uBare.value = o.ice ? 1 : 0; this.show = new Float32Array(rows).fill(1); this.tris = g.index!.count / 3;
    const mat = figureMaterial(this.uniforms), depth = figureDepth(mat), mk = (q: THREE.BufferGeometry, name: string): THREE.InstancedMesh => { const m = new THREE.InstancedMesh(q, mat, rows); m.frustumCulled = false; m.customDepthMaterial = depth; m.name = name; this.group.add(m); return m; };
    this.mesh = mk(g, 'grim'); this.mesh.layers.set(LAYER.OPAQUE); this.mesh.receiveShadow = true; this.low = mk(lo, 'grim shadow'); this.low.layers.set(LAYER.SHADOW); this.low.castShadow = !o.ice; this.sync();
  }
  /** 0 by day … 1 by night: his eyes shine more when it is dark */ night(n: number): void { this.uniforms.uFx.value.z = 1 + 1.5 * clamp01(n); }
  setColor(c: THREE.ColorRepresentation): void { this.uniforms.uPlayer.value.set(c); }
  sync(): void { for (let i = 0; i < this.rows; i++) { const w = this.all[i], k = this.show[i]; this.bones.put(w.rig, i); MT.copy(w.matrix); if (k < 1) MT.scale(SC.setScalar(Math.max(k, 1e-4))); this.mesh.setMatrixAt(i, MT); this.low.setMatrixAt(i, MT); } this.mesh.instanceMatrix.needsUpdate = this.low.instanceMatrix.needsUpdate = true; }
  dispose(): void { this.group.removeFromParent(); (this.mesh.material as THREE.Material).dispose(); this.mesh.customDepthMaterial?.dispose(); this.mesh.dispose(); this.low.dispose(); this.bones.tex.dispose(); }
}
const MT = new THREE.Matrix4();
