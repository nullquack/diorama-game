/**
 * Rune stones (`runes`): a circle of old stones that can write. Nothing here was built: black menhirs that stand, lean and, from level 3, hang; the letters in them are the only light. A rope of straw with written strips of cloth says that they are not to be touched.
 * 1 a tall stone and a small one with a flat one before them like a desk · 2 three stones, moss on their heads, a rope round the tallest, small ones in a ring · 3 the middle one has let go of the ground, letters run up it, a chisel of light writes in the air
 * 4a Thunder Runes: five thin stones in a ring, one very tall, one broken off, lightning from tip to tip, a letter of light in the middle of them · 4b The Great Rune: one slab as wide as a house door is high, with one single letter on it · 5 a book of stone turns its own pages: upright between the stones of a, open like a bird high over b.
 * In the animation: `f.shot` = seconds since a rune was written (it is drawn in the air, stroke by stroke, and sent off along `f.aim`). The great act: `waking` 1 → 0 while it draws breath, `woke` = seconds since it was read aloud.
 */
import * as THREE from 'three';
import type { Make, V2, V3 } from '../make';
import { paint, wood, type Surf } from '../paint';
import { Q, R as RB, type TowerFx } from '../fx';
import type { Build, Frame, Rig } from '../rig';
import { TAU, back, boing, clamp01, droop, ease, kick } from './common';
import { _a, _b, on } from './play';
import { AWAKE, CLOTH, GOLD, LIGHT, awaken, awakenAnim, beacon, branchOf, breathe, crystal, foot, glaze, lit, probe, skystones, skystonesAnim, slab, tierOf, type Light, type Quarry } from './masonry';

/** what the view may tell about the great act, see docs/round4/contracts.md (`Frame`) */
export interface Act { waking?: number; woke?: number; acted?: number; act?: number }
const went = new WeakMap<Rig, { up: number; t: number }>();
/** w = `waking` as it comes (1 → 0) · g = how far it has gathered (0 → 1, then 0 again) · s = seconds since the act came: `woke` or `acted` if the view says so, else counted from the moment `waking` ran out */
export function actOf(f: Frame, r: Rig): { w: number; g: number; s: number } { const a = f as Frame & Act, w = clamp01(a.waking ?? 0); let m = went.get(r); if (!m) went.set(r, (m = { up: 0, t: -99 })); if (w > 0) m.up = 1; else if (m.up) { m.up = 0; m.t = f.t; } return { w, g: w > 0 ? 1 - w : 0, s: w > 0 ? 99 : a.woke ?? a.acted ?? Math.max(0, f.t - m.t) }; }

const S = LIGHT.storm;
/** night slate with violet in it, darker than any other stone, so that a letter in it burns. Nobody else has it */
const R: Quarry = { hi: paint('#a99fd6'), mid: paint('#6f5fa2'), lo: paint('#594a8e'), dark: paint('#2f2354'), foot: paint('#6a5c94'), foot2: paint('#5a4e84'), glaze: '#2a1858' };
const MOSS = [paint('#4f7a5c'), paint('#3c6352')], STRAW = wood('#d8c08a'), STRAW2 = wood('#9c8260'), INK = paint('#231c4c'), GLOW = lit(S.tip, 0.42, 0.82), DIM = lit('#9c92f4', 0.26, 0.8), RIM = lit(S.mid, 0.2, 0.7);

// ------------------------------------------------------------------ letters
/** An alphabet of its own, made up for this tower: gate, key, hourglass, double roof, sapling with a root on one side, sail, crook that ends in a box, goblet. Strokes in a box of 2 by 2, in the order they are written. None of them is a letter that somebody else has used for anything */
const STROKES: readonly (readonly [number, number, number, number])[][] = [
  [[-0.5, -1, -0.5, 0.35], [-0.5, 0.35, 0, 1], [0, 1, 0.5, 0.35], [0.5, 0.35, 0.5, -1]], [[0, -1, 0, 0], [0, 0, -0.5, 0.5], [-0.5, 0.5, 0, 1], [0, 1, 0.5, 0.5], [0.5, 0.5, 0, 0], [0, -0.72, 0.45, -0.72]],
  [[-0.55, 0.95, 0.55, 0.95], [0.55, 0.95, -0.55, -0.95], [-0.55, -0.95, 0.55, -0.95], [0.55, -0.95, -0.55, 0.95]], [[-0.55, 0.3, 0, 1], [0, 1, 0.55, 0.3], [-0.55, -0.55, 0, 0.15], [0, 0.15, 0.55, -0.55], [-0.14, -0.9, 0.14, -0.9]],
  [[0.14, -1, 0.14, 0.02], [0.14, 0.02, -0.52, 1], [0.14, 0.02, 0.56, 0.56], [0.14, -0.58, -0.42, -0.58], [-0.42, -0.58, -0.42, -0.24]], [[0.38, -1, 0.38, 1], [0.38, 1, -0.52, 0.42], [-0.52, 0.42, 0.38, -0.12], [-0.48, -0.72, -0.2, -0.72]],
  [[0.48, 1, -0.48, 0.5], [-0.48, 0.5, 0.48, -0.1], [0.48, -0.1, 0.48, -1], [0.48, -1, -0.34, -1], [-0.34, -1, -0.34, -0.52], [-0.34, -0.52, 0.48, -0.52]], [[-0.5, 1, -0.5, 0.25], [-0.5, 0.25, 0, -0.3], [0.5, 1, 0.5, 0.25], [0.5, 0.25, 0, -0.3], [0, -0.3, 0, -1]],
];
export const rune = (b: Make, Sf: Surf, i: number, s: number, w = 0.3, d = 0.05): void => { for (const [x0, y0, x1, y1] of STROKES[((i % STROKES.length) + STROKES.length) % STROKES.length]) b.stick(Sf, s * w, [x0 * s * 0.9, y0 * s, 0], [x1 * s * 0.9, y1 * s, 0], { d, edge: false }); };
// ------------------------------------------------------------------ tools
/** bend what `f` makes: `w` moves every corner, in the frame of the caller, and the normals follow. edges = which painted edges are left: 2 all, 1 only the upright ones, 0 none */
export function warp(b: Make, w: (x: number, y: number, z: number) => V3, f: () => void, edges: 0 | 1 | 2 = 2): void {
  const O = probe(b, 0, 0, 0), M = new THREE.Matrix4().makeBasis(probe(b, 1, 0, 0).sub(O), probe(b, 0, 1, 0).sub(O), probe(b, 0, 0, 1).sub(O)).setPosition(O), I = M.clone().invert(), s = b.solid, n0 = s.count, i0 = s.idx.length; f(); if (s.count <= n0) return;
  const A = s.v.a, st = s.v.n / s.count, p = new THREE.Vector3(), N = new Float32Array((s.count - n0) * 3), at = (i: number, o: THREE.Vector3): THREE.Vector3 => o.set(A[i * st], A[i * st + 1], A[i * st + 2]), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = n0; i < s.count; i++) { at(i, p).applyMatrix4(I); const q = w(p.x, p.y, p.z); p.set(q[0], q[1], q[2]).applyMatrix4(M); A[i * st] = p.x; A[i * st + 1] = p.y; A[i * st + 2] = p.z; }
  for (let t = i0; t < s.idx.length; t += 3) { const [i, j, k] = [s.idx[t], s.idx[t + 1], s.idx[t + 2]]; at(i, p); at(j, e1).sub(p); at(k, e2).sub(p); c.crossVectors(e1, e2); for (const v of [i, j, k]) { const o = (v - n0) * 3; N[o] += c.x; N[o + 1] += c.y; N[o + 2] += c.z; } }
  for (let i = n0; i < s.count; i++) { const o = (i - n0) * 3, l = Math.hypot(N[o], N[o + 1], N[o + 2]); if (l > 1e-9) for (let j = 0; j < 3; j++) A[i * st + 3 + j] = N[o + j] / l; if (edges < 2) A[i * st + 17] = 7; if (edges < 1) A[i * st + 16] = 7; }
}
/** one course of a standing stone: height, half width, half depth, how far it has slipped to the side, how much higher its right edge is than its left */
export type Row = [y: number, w: number, d: number, x?: number, slope?: number];
/** A standing stone: a rectangle with broken corners in every course, a broad flat face toward +Z. The last course is its head: make it small and it comes to a slanting point */
export function menhir(b: Make, Sf: Surf, rows: Row[], rough = 0.05, edges: 0 | 1 = 1): void {
  const end = rows[rows.length - 1]; if (end[1] > 0.05) rows = [...rows, [end[0] + 0.004, 0.012, 0.012, end[3], end[4]]];   // a lid
  const hash = (a: number, c: number): number => { const h = Math.sin(a * 127.1 + c * 311.7 + rows.length * 17.3 + rows[0][1] * 91) * 43758.5; return (h - Math.floor(h)) * 2 - 1; };
  warp(b, (x, y, z) => { const r = rows.reduce((p, q) => (Math.abs(q[0] - y) < Math.abs(p[0] - y) ? q : p)), i = rows.indexOf(r), l = Math.hypot(x, z) || 1, ux = x / l, uz = z / l, cx = Math.abs(ux) > 0.6 ? Math.sign(ux) : Math.sign(ux) * 0.76, cz = Math.abs(uz) > 0.6 ? Math.sign(uz) : Math.sign(uz) * 0.46, k = Math.round(Math.atan2(ux, uz) * 8), X = cx * r[1] * (1 + rough * hash(k, i)), Z = cz * r[2] * (1 + (cz > 0.9 ? 0 : rough * hash(k + 9, i))); return [X + (r[3] ?? 0), y + X * (r[4] ?? 0) + rough * 0.6 * hash(k + 31, i) * (i ? 1 : 0), Z]; }, () => b.facets(Sf, 8, rows.map(([y, w]) => [Math.max(0.02, w), y, 0.5])), edges);
}
/** dark below, a cold light on its head */
const aged = (b: Make, f: () => void): void => glaze(b, { lo: R.glaze, hi: '#b9b6ea', k: 0.62, kh: 0.34, pow: 0.8, strata: false }, f);
/** rows for a stone of height h, half width w, half depth d: broad shoulders, a slanting head. `s` = which shoulder is the higher one, `t` = how thin it gets */
const stone = (h: number, w: number, d: number, s = 1, t = 0.72): Row[] => [[-0.2, w * 1.02, d * 1.16], [h * 0.3, w * 1.1, d * 1.06, 0.02 * s], [h * 0.74, w * 0.98, d * (0.5 + 0.5 * t), 0.03 * s], [h * 0.9, w * 0.72, d * t * 0.86, 0.07 * s, 0.34 * s], [h, w * 0.26, d * 0.3, 0.16 * s * (w / 0.4), 0.5 * s]];
/** where the face of a stone lies at height y, and how far it leans back */
function front(rows: Row[], y: number): { x: number; z: number; tilt: number } { let i = 0; while (i < rows.length - 2 && rows[i + 1][0] <= y) i++; const a = rows[i], c = rows[i + 1], t = (y - a[0]) / (c[0] - a[0]); return { x: (a[3] ?? 0) + ((c[3] ?? 0) - (a[3] ?? 0)) * t, z: a[2] + (c[2] - a[2]) * t, tilt: -Math.atan2(a[2] - c[2], c[0] - a[0]) }; }
/** moss on ONE side of the head of a stone: a ragged patch that hangs down in tongues and leaves the tip and the other side bare. side = where it grows, 1 right, -1 left */
function moss(b: Make, rows: Row[], from: number, seed = 0, side = seed % 2 ? -1 : 1): void {
  const top = rows[rows.length - 1][0], to = from + (top - from) * 0.66, f = (y: number, e: number): Row => { let i = 0; while (i < rows.length - 2 && rows[i + 1][0] <= y) i++; const a = rows[i], c = rows[i + 1], t = (y - a[0]) / (c[0] - a[0]), m = (j: 1 | 2 | 3 | 4): number => (a[j] ?? 0) + ((c[j] ?? 0) - (a[j] ?? 0)) * t; return [y, m(1) + e, m(2) + e, m(3), m(4)]; };
  const R2: Row[] = [f(from, 0.05)]; for (const r of rows) if (r[0] > from + 0.05 && r[0] < to - 0.05) R2.push([r[0], r[1] + 0.055, r[2] + 0.055, r[3], r[4]]); R2.push(f(to, 0.05));
  glaze(b, { lo: '#2f5350', hi: '#7fa878', k: 0.5, kh: 0.3 }, () => warp(b, (x, y, z) => { const a = Math.atan2(x, z), on = Math.sin(a) * side + 0.2 * Math.cos(a * 2), low = clamp01(1 - (y - from) / 0.1); if (on < 0.25) return [x * 0.72, y, z * 0.72]; return [x, y - low * (0.06 + 0.3 * Math.abs(Math.sin(a * 2.5 + seed))) + (1 - low) * 0.1 * Math.sin(a * 3 + seed), z]; }, () => menhir(b, MOSS[seed % 2], R2, 0.02, 0)));
}
/** a letter cut into the face of a stone: a dark groove, a cold trace, and the light in it on a joint of its own, so that letters can burn by turns. `s` = half its height */
function letter(b: Make, name: string, i: number, x: number, y: number, z: number, s: number, tilt = 0, ry = 0, rx = 0, rim = false, trace = true): void { b.at([x, y, z], () => b.at([0, 0, 0], () => { rune(b, INK, i, s * 1.1, 0.5, 0.05); if (trace) b.at([0, 0, 0.012], () => rune(b, DIM, i, s, 0.2, 0.05)); b.part(name, [0, 0, 0.02], () => { if (rim) rune(b, RIM, i, s * 1.03, 0.4, 0.05); rune(b, GLOW, i, s, rim ? 0.24 : 0.28, 0.075); }); }, [tilt + rx, 0, 0]), [0, ry, 0]); }
/** the same for strokes of one's own: a part of a letter that is broken in two */
function part(b: Make, name: string, L: readonly (readonly [number, number, number, number])[], x: number, y: number, z: number, s: number): void { const put = (Sf: Surf, w: number, d: number, k = 1): void => { for (const [x0, y0, x1, y1] of L) b.stick(Sf, s * w, [x0 * s * 0.9 * k, y0 * s * k, 0], [x1 * s * 0.9 * k, y1 * s * k, 0], { d, edge: false }); }; b.at([x, y, z], () => { put(DIM, 0.16, 0.05); b.part(name, [0, 0, 0.02], () => { put(RIM, 0.27, 0.05); put(GLOW, 0.155, 0.1); }); }); }
/** what of a polygon lies below (or above) the line y = c + m x */
function cut(P: V2[], c: number, m: number, below: boolean): V2[] { const o: V2[] = [], h = (p: V2): number => (c + m * p[0] - p[1]) * (below ? 1 : -1); P.forEach((p, i) => { const q = P[(i + 1) % P.length], a = h(p), d = h(q); if (a >= 0) o.push(p); if ((a > 0 && d < 0) || (a < 0 && d > 0)) { const t = a / (a - d); o.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } }); return o; }
/** old letters on the back of a stone, without light */
function rear(b: Make, rows: Row[], L: readonly (readonly [number, number, number])[]): void { for (const [i, y, s] of L) { const q = front(rows, y); b.at([0, 0, 0], () => b.at([-q.x, y, q.z - 0.005], () => b.at([0, 0, 0], () => { rune(b, INK, i, s * 1.1, 0.5, 0.05); b.at([0, 0, 0.012], () => rune(b, DIM, i, s, 0.2, 0.05)); }, [q.tilt, 0, 0])), [0, Math.PI, 0]); } }
/** rope of twisted straw through the points, with written strips hanging from it. `n` strips */
function rope(b: Make, P: V3[], r: number, closed: boolean, tags: readonly (readonly [number, number])[], tw = 0.19, tl = 0.56): void {
  const C = new THREE.CatmullRomCurve3(P.map((p) => new THREE.Vector3(...p)), closed, 'centripetal'), L = C.getLength(), n = Math.max(6, Math.round(L / 0.2)), pts: V3[] = []; for (let i = 0; i < n + +!closed; i++) { const v = C.getPointAt(i / n); pts.push([v.x, v.y, v.z]); } if (closed) pts.push(pts[0], pts[1]); b.tube(STRAW, r, pts, { raw: true, seg: 6 });
  const m = Math.round(L / (r * 3.9)), T = new THREE.Vector3(); for (let i = 0; i < m; i++) { const u = (i + 0.5) / m, v = C.getPointAt(u); C.getTangentAt(u, T); const a = Math.atan2(T.x, T.z); b.at([v.x, v.y, v.z], () => b.at([0, 0, 0], () => b.torus(STRAW2, r * 0.98, r * 0.22, 0, 0, 0, { seg: 6 }), [Math.PI / 2 - T.y + 0.5, 0, 0]), [0, a, 0]); }
  for (const [u, k] of tags) { const v = C.getPointAt(u); C.getTangentAt(u, T); const a = Math.atan2(-T.z, T.x); b.at([v.x, v.y - r * 0.7, v.z], () => { const zig = (q: number): number => (Math.floor(q * 2.99) % 2 ? 1 : -1) * tw * 0.3; b.sheet(CLOTH.cream, 1, 6, (p, q) => [(p - 0.5) * tw + zig(Math.min(0.999, q + 0.01)), -q * tl * k, 0.03 + 0.05 * q], { fl: (_p, q) => q * 0.5, len: [tw, tl] }); b.box(INK, tw * 0.5, 0.05, 0.02, -tw * 0.3, -tl * k * 0.2, 0.05, { edge: false }); }, [0, a, 0]); }
}
/** rope round a stone at height y */
const girdle = (b: Make, rows: Row[], y: number, r: number, tags: readonly (readonly [number, number])[], tw?: number, tl?: number): void => { let i = 0; while (i < rows.length - 2 && rows[i + 1][0] <= y) i++; const a = rows[i], c = rows[i + 1], t = (y - a[0]) / (c[0] - a[0]), w = a[1] + (c[1] - a[1]) * t + r * 0.6, d = a[2] + (c[2] - a[2]) * t + r * 0.6, x = (a[3] ?? 0) + ((c[3] ?? 0) - (a[3] ?? 0)) * t; rope(b, [[x, y - 0.05, d], [x + w * 0.76, y, d * 0.98], [x + w, y + 0.02, d * 0.3], [x + w, y + 0.03, -d * 0.3], [x + w * 0.7, y + 0.04, -d], [x - w * 0.7, y + 0.04, -d], [x - w, y + 0.03, -d * 0.3], [x - w, y + 0.02, d * 0.3], [x - w * 0.76, y, d * 0.98]], r, true, tags, tw, tl); };
/** the flat stone in front: a thick slab on two feet, tipped toward the reader, a letter on it */
function desk(b: Make, name: string, i: number, y: number, z: number, k = 1): void { b.at([0, y, z], () => { for (const s of [1, -1]) b.box(R.lo, 0.2 * k, 0.34 * k, 0.3 * k, s * 0.27 * k, -0.04, -0.04, { b: 0.03, taper: 0.9 }); b.at([0, 0.3 * k, 0], () => { aged(b, () => b.at([0, 0, 0], () => menhir(b, R.hi, [[-0.07 * k, 0.48 * k, 0.28 * k], [0.05 * k, 0.5 * k, 0.3 * k], [0.09 * k, 0.45 * k, 0.26 * k], [0.092 * k, 0.02, 0.02]], 0.07))); b.at([0, 0.1 * k, 0], () => b.at([0, 0, 0], () => letter(b, name, i, 0, 0, 0, 0.19 * k), [-Math.PI / 2, 0, 0])); }, [0.34, 0, 0]); }); }
/** a stone with everything on it: on a joint `s<n>` at p, turned by ry, leaning by rz (outward), with letters up its face */
function stand(b: Make, n: number, p: V3, rows: Row[], o: { ry?: number; rz?: number; rx?: number; l?: readonly (readonly [number, number, number])[]; g?: number; moss?: number; rope?: () => void; S?: Surf; /** nothing on its back */ bare?: boolean } = {}): number {
  let g = o.g ?? 0; b.at(p, () => b.part('s' + n, [0, 0, 0], () => { aged(b, () => menhir(b, o.S ?? R.mid, rows)); if (o.moss) moss(b, rows, o.moss, n); for (const [i, y, s] of o.l ?? []) { const q = front(rows, y); letter(b, 'g' + g++, i, q.x, y, q.z - 0.005, s, q.tilt, 0, 0, s > 0.25); } if (o.l?.[0] && !o.bare) rear(b, rows, [[o.l[0][0] + 2, o.l[0][1] * 1.1, o.l[0][2] * 1.15]]); o.rope?.(); }, [o.rx ?? 0, o.ry ?? 0, o.rz ?? 0])); return g;
}
/** the chisel: a bar of light with a slanting edge, a thin gold collar, point down at the origin */
function chisel(b: Make, k = 1): void { b.at([0, 0, 0], () => { crystal(b, S, 0.1, 0.01); glaze(b, { lo: S.tip, hi: S.deep, k: 0.7, kh: 0.6 }, () => b.facets(lit(S.mid, 0.3, 0.8), 4, [[0.012 * k, 0, 0.5], [0.1 * k, 0.22 * k, 0.5], [0.075 * k, 0.52 * k, 0.5]])); b.facets(GOLD, 4, [[0.1 * k, 0, 0.5], [0.11 * k, 0.03 * k, 0.5], [0.1 * k, 0.07 * k, 0.5]], 0, 0.5 * k, 0); b.facets(R.hi, 4, [[0.085 * k, 0, 0.5], [0.1 * k, 0.26 * k, 0.5], [0.07 * k, 0.32 * k, 0.5], [0.01, 0.33 * k, 0.5]], 0, 0.57 * k, 0); }); }
/** a book of stone, `open` = how steeply its halves rise, seen from above and in front: two covers, blocks of leaves, and leaves that turn by themselves (joints pg0..3). The spine runs along z */
function book(b: Make, k: number, pages: number, g: number, open = 0.3): number {
  const w = 1.06 * k, l = 1.42 * k, leaf = (s: 1 | -1, th: number, Sf: Surf, m = 0): void => { b.at([s * (w / 2 + 0.03), 0, 0], () => b.box(Sf, w - m, th, l - m, 0, 0, 0, { b: 0.03 })); };
  for (const s of [1, -1] as const) b.at([0, 0, 0], () => { aged(b, () => leaf(s, 0.12 * k, R.mid)); b.at([0, -0.012, 0], () => leaf(s, 0.05 * k, GOLD, -0.05)); b.at([0, 0.12 * k, 0], () => { glaze(b, { lo: '#8d86c4', k: 0.3 }, () => leaf(s, 0.15 * k, R.hi, 0.12)); b.at([s * w * 0.53, 0.155 * k, 0], () => b.at([0, 0, 0], () => { for (const [y, i] of [[0.34, s > 0 ? 3 : 2], [-0.34, s > 0 ? 0 : 5]] as const) letter(b, 'g' + g++, i, 0, y * k, 0, 0.29 * k, 0, 0, 0, false, true); }, [-Math.PI / 2, 0, 0])); }); }, [0, 0, s * open]);
  b.at([0, -0.02, 0], () => b.at([0, 0, 0], () => b.cyl(R.lo, 0.1 * k, 0.1 * k, l * 1.02, 0, -l * 0.51, 0, { seg: 7 }), [Math.PI / 2, 0, 0]));
  for (let i = 0; i < pages; i++) b.part('pg' + i, [0, 0.16 * k, 0], () => { b.at([w * 0.48, 0, 0], () => { b.box(R.hi, w * 0.92, 0.05, l * 0.9, 0, -0.025, 0, { b: 0.015 }); for (const q of [1, -1]) b.at([0, q * 0.03, 0], () => b.at([0, 0, 0], () => { for (const y of [0.3, -0.3]) rune(b, GLOW, y > 0 ? i + 1 : i + 2, 0.27 * k, 0.26, 0.03); }, [-q * Math.PI / 2, 0, 0])); }); }); return g;
}

// ------------------------------------------------------------------ what moves
const _s = new THREE.Vector3(), _u = new THREE.Vector3();
/** splinters of chalk or sparks that fly from a point: short straight strokes, never a star. n of them, `size` how long */
export function chips(fx: TowerFx, p: THREE.Vector3, n: number, size: number, col: THREE.Color, t: number, I = 1): void { for (let i = 0; i < n; i++) { const a = i * 2.4 + Math.floor(t * 14) * 1.7, e = 0.5 + 0.5 * Math.sin(i * 3.3 + Math.floor(t * 14)), x = Math.sin(a), y = Math.cos(a) * 0.8 - 0.2, z = 0.4 * Math.sin(a * 1.7); _s.set(p.x + x * size * (0.3 + e), p.y + y * size * (0.3 + e), p.z + z * size); _u.set(_s.x + x * size * 0.8, _s.y + y * size * 0.8, _s.z + z * size * 0.5); fx.ribbon(RB.ARC, _s, _u, null, size * 0.22, size * 0.12, col, I, i * 0.3); } }
/** small round lights that rise, in place of sparks with points */
export function motes(r: Rig, f: Frame, fx: TowerFx | null, c: Light, n: number, y: number, rad: number, h = 1.4, size = 0.09): void { if (!on(r, f, fx)) return; const o = r.root.position; for (let i = 0; i < n; i++) { const q = f.t * 0.3 + i / n + f.seed * 0.31, u = q % 1, a = i * 2.4 + Math.floor(q) * 2.1; _s.set(o.x + Math.sin(a + u * 0.7) * rad * (1 - u * 0.3), o.y + y + u * h, o.z + Math.cos(a + u * 0.7) * rad * (1 - u * 0.3)); fx.sprite(Q.MOTE, _s, size * Math.sin(u * Math.PI), c.c, 1 - f.dis, 0, 0, 0.2); } }
const WRITE = 0.26, FLY = 0.42, _c = new THREE.Vector3(), _d = new THREE.Vector3();
/** the letter that is being written: drawn stroke by stroke at the anchor `pen`, then sent off toward the road. Returns where the point of the chisel is (0..1 along the strokes), -1 = not writing */
function script(r: Rig, f: Frame, fx: TowerFx | null, k: number, which: number): void {
  if (!on(r, f, fx) || f.shot > WRITE + FLY + 0.3) return; const L = STROKES[((which % STROKES.length) + STROKES.length) % STROKES.length], u = f.shot / WRITE, q = clamp01((f.shot - WRITE) / FLY), e = q * q * (2.2 - 1.2 * q), yaw = r.root.rotation.y, A = f.aim + yaw; r.at('pen', _c); const o = r.root.position, D = 3.4; if (q >= 1) { const z = clamp01((f.shot - WRITE - FLY) / 0.3); _d.set(o.x + Math.sin(A) * D, o.y + 0.1, o.z + Math.cos(A) * D); fx.sprite(Q.RING, _d, (0.4 + 0.5 * z) * k, S.c, 1 - z, 0, 0, 0.3 * (1 - z)); return; }
  const cx = _c.x + (o.x + Math.sin(A) * D - _c.x) * e, cy = _c.y + (o.y + 0.25 - _c.y) * e + Math.sin(q * Math.PI) * 0.7, cz = _c.z + (o.z + Math.cos(A) * D - _c.z) * e, s = 0.62 * k * (1 + 0.16 * kick(f.shot - WRITE, 0.04, 0.1)) * (1 - 0.6 * e), fl = q * Math.PI * 0.42, C = Math.cos(yaw + f.aim * q), N = Math.sin(yaw + f.aim * q);
  const P = (x: number, y: number, v: THREE.Vector3): THREE.Vector3 => { const Y = y * s * Math.cos(fl), Z = -y * s * Math.sin(fl), X = x * s; return v.set(cx + X * C + Z * N, cy + Y, cz - X * N + Z * C); };
  L.forEach(([x0, y0, x1, y1], i) => { const g = clamp01(u * L.length - i); if (g <= 0) return; P(x0, y0, _a); P(x0 + (x1 - x0) * g, y0 + (y1 - y0) * g, _b); fx.ribbon(RB.ARC, _a, _b, null, 0.1 * k * (1 - 0.4 * e), 0.085 * k * (1 - 0.4 * e), S.c, 1, i * 0.3); if (g < 1) chips(fx, _b, 4, 0.16, S.c, f.t); });
  if (q > 0) for (let i = 0; i < 4; i++) { const w = Math.max(0, e - 0.07 * (i + 1)); _d.set(_c.x + (cx - _c.x) * (w / (e || 1)), cy + 0.1 * i, _c.z + (cz - _c.z) * (w / (e || 1))); fx.sprite(Q.MOTE, _d, 0.2 * (1 - i * 0.18) * clamp01(e * 5 - i * 0.3), i % 2 ? S.pale : S.c, 1 - q * 0.5, 0, 0, 0.3); }
}
/** light in the letters: they burn by turns, one after the other from the ground up when something is written, all at once in the great act. `n` letters */
function burn(r: Rig, f: Frame, n: number, w = 0, woke = 99): void {
  const s = f.shot, idle = f.t * 1.15 + f.seed, P = n * 0.72 + 1.2, W = 1.9 + f.night * Math.max(0, P - 2.7); // by day one letter after the other lights up; by night all burn and one after the other goes out for a moment
  for (let i = 0; i < n; i++) { const a = ((idle - i * 0.9) % P + P) % P, turn = a < W ? Math.min(1, a * 5) * Math.min(1, (W - a) * 3.2) : 0, up = clamp01(f.ant * (n + 1) - i) + (s < 1.1 ? clamp01((1.1 - s) * 2.6) : 0), act = Math.max(clamp01(w * (n + 2) - i), woke < 2.4 ? clamp01((2.4 - woke) * 2) : 0), k = clamp01(Math.max(turn, up, act)) * (1 - f.dis); const g = r.j('g' + i); g.s = k < 0.02 ? 0.001 : 0.86 + 0.14 * k + 0.16 * (s < 0.5 ? kick(s - i * 0.02, 0.03, 0.12) : 0); g.z = k < 0.02 ? -0.05 : 0; }
}
/** what is written in the air is the stone's own letter: the stone stands with an empty groove until the letter has landed, and then it fills again */
const lent = (f: Frame): number => f.shot < WRITE + FLY ? 1 - clamp01(f.shot * 14) : clamp01((f.shot - WRITE - FLY) * 3);
function lend(r: Rig, f: Frame, ...g: number[]): void { const k = lent(f); if (k < 1) for (const i of g) { const q = r.j('g' + i); q.s *= Math.max(0.001, k); if (k < 0.02) q.z = -0.05; } }
/** stones give way a little when a letter leaves them, and settle with a grunt */
function rock(r: Rig, f: Frame, n: number): void { for (let i = 0; i < n; i++) { const q = r.j('s' + i), k = f.shot < 1.2 ? boing(f.shot - 0.04 - i * 0.03, 5, 2.6) : 0; q.rx += -0.045 * k; q.rz += 0.02 * k * (i % 2 ? 1 : -1) + f.dis * (i % 2 ? -0.05 : 0.05); } }
/** the ring of five as the fingers of a hand: d > 0 closes it over the sign, d < 0 throws it open. The ropes between them go along */
const AN = [-0.62, -1.75, 2.9, 1.72, 0.62];
function closeIn(r: Rig, d: number): void { AN.forEach((a, i) => { const q = r.j('s' + i); q.rx -= Math.cos(a) * d * 0.9; q.rz += Math.sin(a) * d; }); r.j('ropes').s = 1 - d * 1.9; }
function pen(r: Rig, f: Frame, k: number, which: number): void {
  const c = r.j('pen'), d = droop(f), L = STROKES[((which % STROKES.length) + STROKES.length) % STROKES.length], u = f.shot / WRITE, h = 0.07 * Math.sin(f.t * 1.5 + f.seed); let x = 0.55 + 0.12 * Math.sin(f.t * 0.7), y = 0.3 + h, z = 0.1, tip = 0.5, w = 0;
  if (u < 1) { const i = Math.min(L.length - 1, Math.floor(u * L.length)), g = u * L.length - i, [x0, y0, x1, y1] = L[i]; x = (x0 + (x1 - x0) * g) * 0.62 * k; y = (y0 + (y1 - y0) * g) * 0.62 * k; z = 0.05; tip = 0.35; } else { w = f.shot < WRITE + 0.5 ? 1 - back((f.shot - WRITE) / 0.5, 1.6) : 0; x += w * -0.3; y += w * -0.5; }
  c.x = x; c.y = y + f.ant * 0.4 - d * 1.1; c.z = z - f.ant * 0.15; c.rz = -tip - f.ant * 0.5 + d * 1.2; c.rx = 0.25; c.ry = 0.2 * Math.sin(f.t * 0.9); c.s = 1 + 0.15 * f.ant;
}
function pages(r: Rig, f: Frame, n: number, w: number, woke: number, open = 0.3): void {
  const B = r.j('book'), d = droop(f), k = Math.max(w, woke < 2.2 ? clamp01((2.2 - woke) * 1.4) : 0); B.y = 0.1 * Math.sin(f.t * 1.05) - d * 0.8 + k * 0.28 + 0.12 * kick(f.shot, 0.06, 0.3); B.rx = 0.03 * Math.sin(f.t * 0.8) + 0.25 * d; B.rz = 0.04 * Math.sin(f.t * 0.63) + d * 0.12; B.s = 1 + 0.1 * k + 0.12 * kick(woke, 0.05, 0.3);
  const p = f.spin * 0.22 + (woke < 2.2 ? ease(woke / 2.2) * 3 : 0) + w * 1.0; for (let i = 0; i < n; i++) { const u = (p + i / n) % 1, a = u < 0.55 ? ease(u / 0.55) : 1, q = r.j('pg' + i); q.rz = open + 0.04 + a * (Math.PI - 2 * open - 0.08) + 0.05 * Math.sin(f.t * 3 + i) * Math.sin(a * Math.PI); q.s = u > 0.94 ? Math.max(0.001, (1 - u) / 0.06) : u < 0.06 ? Math.max(0.001, u / 0.06) : 1; }
}
/** the line that the book reads: it runs as light from the page down to the road and along it, letter after letter */
function sentence(r: Rig, f: Frame, fx: TowerFx | null, woke: number, w: number): void {
  if (!on(r, f, fx)) return; r.at('book', _c); const o = r.root.position, A = f.aim + r.root.rotation.y; if (w > 0) for (let i = 0; i < 8; i++) { const u = (f.t * 1.1 + i / 8) % 1, a = i * 2.4 + f.t, q = (1 - u) * 2.1; _d.set(_c.x + Math.sin(a) * q, _c.y - 0.5 + u * 0.5 + 0.6 * Math.sin(i * 2), _c.z + Math.cos(a) * q); fx.sprite(Q.MOTE, _d, 0.11 * u, S.c, w, 0, 0, 0.3); }
  if (woke > 2) return; const run = clamp01(woke / 0.5), fade = clamp01((2 - woke) * 1.2), X = Math.sin(A), Z = Math.cos(A), G = (q: number, v: THREE.Vector3): THREE.Vector3 => v.set(o.x + X * (1.7 + q * 4.2) + Z * Math.sin(q * 5) * 0.5, o.y + 0.12, o.z + Z * (1.7 + q * 4.2) - X * Math.sin(q * 5) * 0.5);
  G(0, _b); _d.set(_b.x, _c.y + 0.3, _b.z); _a.copy(_c); fx.ribbon(RB.BEAM, _a, _b, _d, 0.16 * fade, 0.1 * fade, S.c, fade, 0.3); for (let i = 0; i < 6; i++) { const q = i / 5; if (q > run * 1.2) break; G(q, _a); G(q + 0.14, _b); if (i < 5) fx.ribbon(RB.ARC, _a, _b, null, 0.05, 0.05, S.c, fade, i * 0.21); const t = woke - q * 0.42, up = kick(t, 0.05, 0.25), L = STROKES[(i * 3) % STROKES.length], s = 0.42; for (const [x0, y0, x1, y1] of L) { _d.set(_a.x + (x0 * Z + y0 * X * 0) * s - 0 * X, _a.y + 0.3 + (y0 + 1) * s * 0.9, _a.z - x0 * X * s); _b.set(_a.x + x1 * Z * s, _a.y + 0.3 + (y1 + 1) * s * 0.9, _a.z - x1 * X * s); fx.ribbon(RB.ARC, _d, _b, null, 0.065, 0.065, S.c, fade, i * 0.17); } fx.sprite(Q.RING, _a, 0.3 + 0.7 * (1 - up), S.c, up, 0, 0, 0.2); }
}
/** small sparks that jump from tip to tip */
function crackle(r: Rig, f: Frame, fx: TowerFx | null, n: number): void {
  if (!on(r, f, fx)) return; const hit = kick(f.shot, 0.02, 0.22), w = 1 - f.dis; for (let i = 0; i < n; i++) { const tk = Math.floor(f.t * 6 + i * 1.7), h = Math.abs(Math.sin(tk * 127.1 + i * 31.7) * 43758.5) % 1; if (h > 0.42 + 0.58 * Math.max(hit, f.ant)) continue; r.at('n' + i, _a); r.at('n' + ((i + 1) % n), _b); _c.set((_a.x + _b.x) / 2, (_a.y + _b.y) / 2 + 0.25, (_a.z + _b.z) / 2); fx.ribbon(RB.ARC, _a, _b, _c, 0.045 + 0.05 * hit, 0.035, i % 2 ? S.c : S.pale, w, i * 0.27 + f.seed, 0.16); chips(fx, _a, 2, 0.1, S.c, f.t + i, w); if (hit > 0.15 || f.ant > 0.5) { r.at('pen', _d); fx.ribbon(RB.ARC, _a, _d, null, 0.05 * Math.max(hit, f.ant), 0.06, S.c, w, i * 0.4, 0.2); } }
}
/** light in a crack: a thin lit plate, rx by rz */
const slabOf = (b: Make, x: number, z: number): void => { b.box(lit(S.mid, 0.3, 0.75), x * 2, 0.05, z * 2, 0, 0, 0, { b: 0 }); };

export const runes: Build = (b, v) => {
  const t = tierOf(v), br = branchOf(v);
  if (t === 1) {
    const y0 = foot(b, v, R, S, { marks: true, rock: 2.2 }); let g = 0; const A = stone(2.52, 0.47, 0.3, 1), B = stone(1.5, 0.36, 0.26, -1);
    b.drop(1, () => { g = stand(b, 0, [-0.32, y0, -0.26], A, { ry: 0.2, rz: 0.07, l: [[4, 1.24, 0.56]], g }); }); b.drop(2, () => { g = stand(b, 1, [0.52, y0, -0.12], B, { ry: -0.34, rz: -0.15, l: [[2, 0.82, 0.38]], g }); }); b.drop(3, () => desk(b, 'g' + g++, 5, y0, 0.56, 0.9));
    b.anchor('pen', 0.1, y0 + 1.5, 0.75); b.anchor('lamp', -0.1, y0 + 1.1, 0.5); b.anchor('aura', -0.1, y0 + 1.3, -0.7); const n = g; return (r, f, fx) => { breathe(r, f); burn(r, f, n); lend(r, f, 0); rock(r, f, 2); script(r, f, fx, 0.8, 4); beacon(r, f, fx, 'aura', S, 1.5); };
  }
  if (t === 2) {
    const y0 = foot(b, v, R, S, { marks: true }); let g = 0; const A = stone(3.3, 0.52, 0.33, 1), B = stone(2.15, 0.36, 0.27, -1), C = stone(1.5, 0.34, 0.25, 1);
    b.drop(1, () => { g = stand(b, 0, [0.02, y0, -0.42], A, { rz: 0.03, l: [[7, 1.14, 0.57]], g, moss: 2.8, rope: () => girdle(b, A, 2.46, 0.06, [[0.1, 1], [0.19, 0.8], [0.86, 0.9]]) }); });
    b.drop(2, () => { g = stand(b, 1, [-0.76, y0, 0.0], B, { ry: 0.42, rz: 0.13, l: [[0, 1.12, 0.4]], g, moss: 1.86 }); }); b.drop(3, () => { g = stand(b, 2, [0.78, y0, -0.02], C, { ry: -0.46, rz: -0.16, l: [[6, 0.8, 0.37]], g }); }); b.drop(3, () => desk(b, 'g' + g++, 3, y0, 0.6, 0.96));
    b.drop(4, () => { for (const [a, h] of [[0.72, 0.5], [1.25, 0.36], [-0.72, 0.42], [-1.3, 0.56], [2.2, 0.5], [-2.3, 0.4]] as const) b.at([Math.sin(a) * 1.08, 0, Math.cos(a) * 1.08], () => aged(b, () => menhir(b, R.hi, stone(h, 0.13, 0.11, a > 0 ? 1 : -1))), [0, a, 0]); });
    b.anchor('pen', 0, y0 + 1.9, 0.9); b.anchor('lamp', 0, y0 + 1.5, 0.3); b.anchor('aura', 0, y0 + 1.9, -1.0); b.light = { anchor: 'lamp', color: S.lamp, intensity: 4, radius: 5, night: 1 }; const n = g; return (r, f, fx) => { breathe(r, f); burn(r, f, n); lend(r, f, 0); rock(r, f, 3); script(r, f, fx, 0.95, 7); beacon(r, f, fx, 'aura', S, 2.0); };
  }
  if (t === 3) {
    const y0 = foot(b, v, R, S, { marks: true }); let g = 0; const A: Row[] = [[0, 0.03, 0.03, 0.1], [0.32, 0.34, 0.22, 0.04, -0.3], [0.85, 0.5, 0.31], [2.2, 0.53, 0.29], [2.8, 0.4, 0.22, 0.06, 0.34], [3.14, 0.14, 0.1, 0.18, 0.5]], B = stone(2.45, 0.35, 0.27, -1), C = stone(1.6, 0.35, 0.26, 1);
    b.drop(1, () => { g = stand(b, 0, [-1.02, y0, -0.24], B, { ry: 0.45, rz: 0.15, l: [[3, 1.26, 0.41]], g, moss: 1.9 }); }); b.drop(2, () => { g = stand(b, 1, [1.02, y0, -0.16], C, { ry: -0.45, rz: -0.18, l: [[2, 0.84, 0.36]], g }); });
    b.drop(3, () => { slab(b, lit(S.mid, 0.2, 0.7), 8, 0.42, 0.04, y0 + 0.005); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.5; b.at([Math.sin(a) * 0.52, y0 - 0.02, Math.cos(a) * 0.52], () => b.box(R.hi, 0.34, 0.16, 0.17, 0, 0, 0, { b: 0.03 }), [0, a, 0]); } });
    b.drop(4, () => b.at([0, y0 + 1.4, -0.14], () => b.part('mid', [0, 0, 0], () => { aged(b, () => menhir(b, R.mid, A)); moss(b, A, 2.3, 1, 1); for (const s of [0, 1]) b.at([0, 0, 0], () => { for (const [i, y] of [[1, 1.3]]) { const q = front(A, y); letter(b, 'g' + g++, i + s * 3, 0, y, q.z - 0.005, 0.56, q.tilt, 0, 0, true); } }, [0, s * Math.PI, 0]); girdle(b, A, 2.46, 0.062, [[0.1, 1], [0.19, 0.8], [0.4, 0.9], [0.6, 1], [0.79, 0.8], [0.88, 0.95]]); })));
    b.drop(5, () => b.at([0.15, y0 + 2.75, 0.9], () => b.part('pen', [0, 0, 0], () => chisel(b, 1.15)))); b.drop(5, () => skystones(b, R, 'sk', 4, 1.28, y0 + 1.0, 0.16, S)); b.anchor('pen', 0, y0 + 2.75, 0.9); b.anchor('lamp', 0, y0 + 2.5, 0.3); b.anchor('aura', 0, y0 + 2.7, -0.8); b.light = { anchor: 'lamp', color: S.lamp, intensity: 6, radius: 6, night: 0.8 }; const n = g;
    return (r, f, fx) => { breathe(r, f); burn(r, f, n); lend(r, f, 2, 3); rock(r, f, 2); hang(r, f); pen(r, f, 1.0, 1); skystonesAnim(r, f, 'sk', 4, 0.16); script(r, f, fx, 1.0, 1); beacon(r, f, fx, 'aura', S, 2.3); };
  }
  const K = t === 5 ? (br === 1 ? AWAKE * 0.94 : 0.98) : 1; let g = 0;
  if (br === 1) { // ---- Thunder Runes
    const y0 = foot(b, v, R, S, { marks: true }), H = [2.0, 3.05, 4.7, 4.0, 1.25], tips: V3[] = []; b.at([0, 0, 0], () => {
      AN.forEach((a, i) => { const h = H[i], rows: Row[] = i === 4 ? [[-0.2, 0.31, 0.25], [h * 0.4, 0.31, 0.23], [h * 0.7, 0.3, 0.21], [h * 0.9, 0.29, 0.19, 0, 0.55], [h, 0.2, 0.13, 0.03, 0.75]] : stone(h, 0.24 + 0.022 * h, 0.17 + 0.016 * h, i % 2 ? 1 : -1, 0.66), q = 0.86, p: V3 = [Math.sin(a) * q, y0, Math.cos(a) * q * 0.94], face = Math.atan2(-p[0] * 0.35, 1) ; b.drop(1 + (i % 3), () => { const lean = 0.13; g = stand(b, i, p, rows, { ry: face, rz: -Math.sin(a) * lean, rx: Math.cos(a) * lean * 0.8, l: t === 5 || i === 4 || i === 0 ? [[[3, 7, 6, 2, 4][i], h * 0.5, 0.25]] : [[i + 2, h * 0.42, 0.2], [[7, 4, 0, 3, 5][i], h * 0.42 + 0.56, 0.2]], g, moss: i % 2 ? h * 0.76 : 0, S: i % 2 ? R.mid : R.lo, bare: t === 5, rope: () => { b.anchor('n' + i, rows[4][3]!, h + 0.05, 0); b.anchor('m' + i, 0, h * 0.72, 0); } }); tips.push([p[0] + Math.sin(a) * lean * h * 0.72, y0 + h * 0.72, p[2] + Math.cos(a) * lean * h * 0.6]); }); });
      b.drop(4, () => b.part('ropes', [0, y0 + 2.6, 0], () => { const on = (p: V3): V3 => [p[0], p[1] - y0 - 2.6, p[2]]; for (const [i, j] of [[0, 1], [1, 2], [2, 3]]) { const A = on(tips[i]), B = on(tips[j]), m: V3 = [(A[0] + B[0]) / 2 * 1.02, (A[1] + B[1]) / 2 - 0.34, (A[2] + B[2]) / 2 * 1.02]; rope(b, [A, [(A[0] + m[0]) / 2, (A[1] + m[1]) / 2 - 0.09, (A[2] + m[2]) / 2], m, [(B[0] + m[0]) / 2, (B[1] + m[1]) / 2 - 0.09, (B[2] + m[2]) / 2], B], 0.05, false, [[0.3, 0.9], [0.62, 1]], 0.17, 0.5); } }));
      b.drop(4, () => { aged(b, () => menhir(b, R.hi, [[y0 - 0.1, 0.5, 0.46], [y0 + 0.24, 0.44, 0.4], [y0 + 0.34, 0.36, 0.33], [y0 + 0.345, 0.02, 0.02]], 0.06)); slab(b, lit(S.mid, 0.24, 0.75), 8, 0.27, 0.03, y0 + 0.345); });
      b.drop(5, () => b.at([0, y0 + 1.72, 0.1], () => b.part('sign', [0, 0, 0], () => { rune(b, lit(S.deep, 0.2, 0.7), 1, 0.9, 0.3, 0.1); b.at([0, 0, 0.02], () => rune(b, GLOW, 1, 0.88, 0.17, 0.14)); b.at([0, 0, -0.02], () => rune(b, GLOW, 1, 0.88, 0.17, 0.14)); })));
      b.drop(3, () => b.at([1.04, y0 - 0.1, 0.6], () => aged(b, () => b.at([0, 0, 0], () => menhir(b, R.mid, [[-0.5, 0.2, 0.15, 0, 0.5], [0.1, 0.29, 0.2], [0.44, 0.16, 0.12], [0.6, 0.05, 0.05]]), [1.35, 0, 0])), [0, 0.5, 0]));
      for (const [a, h] of [[-1.2, 0.5], [2.3, 0.44], [-2.35, 0.36], [3.3, 0.5]] as const) b.at([Math.sin(a) * 1.12, 0, Math.cos(a) * 1.12], () => aged(b, () => menhir(b, R.hi, stone(h, 0.13, 0.11, a > 0 ? 1 : -1))), [0, a, 0]);
      b.anchor('pen', 0, y0 + 1.75, 0.4);
    }, undefined, K); const top = y0 + 4.5;
    if (t === 5) { b.at([-0.2, (y0 + 3.8) * K, 0.35], () => b.at([0, 0, 0], () => b.part('book', [0, 0, 0], () => { g = book(b, 1.0, 3, g, 0.36); }, [1.12, 0, 0]), [0, 0.5, 0])); b.anchor('book', 0, (y0 + 3.9) * K, 0.5); awaken(b, S, R, { y: top * K + 1.35, r: 0.62, waist: 0, wr: 1.9, stones: 3, crown: tablet(b) }); } else b.light = { anchor: 'pen', color: S.lamp, intensity: 7, radius: 7, night: 0.7 }; const n = g;
    return (r, f, fx) => {
      const { g: w, s } = actOf(f, r); breathe(r, f, 0.5); burn(r, f, n, w, s); rock(r, f, 5); closeIn(r, 0.15 * ease(w) - 0.02 * f.ant - (s < 2 ? 0.1 * kick(s, 0.06, 0.5) : 0)); const q = r.j('sign'), d = droop(f), k = kick(f.shot, 0.04, 0.3); q.y = 0.08 * Math.sin(f.t * 1.3) - d * 0.75 + f.ant * 0.14; q.ry = 0.5 * Math.sin(f.t * 0.6) + (f.shot < 0.8 ? ease(f.shot / 0.8) * TAU : 0); q.s = (1 + 0.16 * f.ant - 0.3 * k) * (1 - 0.25 * d); q.rz = d * 0.5; { const k = Math.max(ease(w), 1.2 * kick(s, 0.04, 0.4)); q.y += 0.55 * k; q.s *= (1 + 0.4 * k) * (0.3 + 0.7 * lent(f)); q.ry += w * w * 9; } script(r, f, fx, 1.1, 1); crackle(r, f, fx, 5); beacon(r, f, fx, 'pen', S, 2.0); if (t === 5) { pages(r, f, 3, w, s, 0.36); sentence(r, f, fx, s, w); awakenAnim(r, f, fx, S, 3); }
    };
  }
  // ---- The Great Rune
  const y0 = foot(b, v, R, S, { marks: true }), H = 4.45; b.at([0, 0, 0], () => {
    // one slab as tall as a house, cracked across; the upper half hangs a hand's breadth over the lower one, and the letter goes through both
    const M = -0.52, C = 2.28, E = 0.02, A: Row[] = [[-0.2, 1.1, 0.48], [H * 0.3, 1.18, 0.42, 0.02], [C - 0.35, 1.15, 0.375, 0.01, M * 0.3], [C, 1.1, 0.37, 0, M], [C + 0.03, E, E, 0, M]], B2: Row[] = [[-0.03, E, E, 0, M], [0, 1.1, 0.37, 0, M], [0.5, 1.07, 0.35, 0, M * 0.2], [1.0, 0.96, 0.33, 0, 0.05], [1.2, 0.7, 0.3, 0.24, 0.1], [1.62, 0.56, 0.25, 0.25, 0.25], [1.98, 0.2, 0.13, 0.42, 0.42]], lean = -Math.atan2(0.1, 2.5);
    const O: V2[] = [[-0.84, 0.06], [0.84, 0.06], [0.93, 1.2], [0.86, 2.8], [0.7, 3.42], [-0.44, 3.24], [-0.86, 2.8], [-0.93, 1.2]], sh = (k: number, h: number): V2[] => O.map(([x, y]) => [x * k, 1.7 + (y - 1.7) * h] as V2), face = (low: boolean, dy: number): void => { const c = low ? C - 0.07 : C + 0.07, P = (k: number, h: number, e: number): V2[] => cut(sh(k, h), c + (low ? -e : e), M, low).map(([x, y]) => [x, y - dy] as V2); aged(b, () => b.ext(R.hi, P(1, 1, 0), 0.1, { b: 0.02 })); b.ext(GOLD, P(0.835, 0.9, 0), 0.12, { b: 0 }); b.ext(INK, P(0.8, 0.875, 0), 0.14, { b: 0 }); };
    b.drop(1, () => b.at([0, y0, -0.3], () => b.part('s0', [0, 0, 0], () => {
      aged(b, () => menhir(b, R.mid, A, 0.03)); b.at([0, C + 0.03, 0], () => b.at([0, 0, 0], () => slabOf(b, 0.94, 0.27), [0, 0, Math.atan(M)])); b.at([0, 0, 0.45], () => b.at([0, 0, 0], () => { face(true, 0); part(b, 'g' + g++, [[-0.58, -1, -0.58, 0.56], [0.58, -1, 0.58, 0.0], [0, 0.16, 0.27, -0.24], [0.27, -0.24, 0, -0.64], [0, -0.64, -0.27, -0.24], [-0.27, -0.24, 0, 0.16]], 0, 1.85, 0.07, 1.16); }, [lean, 0, 0])); rear(b, A, [[6, 1.2, 0.74]]);
    }, [-0.035, 0, 0.02])));
    b.drop(2, () => b.at([0.42, y0 + C + 0.46, -0.34], () => b.part('cap', [0, 0, 0], () => {
      aged(b, () => menhir(b, R.mid, B2, 0.03)); b.at([0, -0.03, 0], () => b.at([0, 0, 0], () => slabOf(b, 0.9, 0.26), [0, 0, Math.atan(M)])); moss(b, B2, 1.12, 1, -1); b.at([0, 0, 0.37], () => b.at([0, 0, 0], () => { face(false, C); part(b, 'g' + g++, [[-0.58, 0.74, 0.04, 1.03], [0.04, 1.03, 0.58, 0.55], [0.58, 0.55, 0.58, 0.2]], 0, 1.85 - C, 0.07, 1.16); }, [lean * 0.7, 0, 0])); girdle(b, B2, 1.32, 0.08, [[0.1, 1], [0.17, 0.85], [0.8, 0.9], [0.87, 1.05]], 0.22, 0.6);
    }, [-0.03, 0, -0.2])));
    b.drop(2, () => { g = stand(b, 1, [-1.02, y0 - 0.16, 0.14], stone(1.75, 0.3, 0.24, -1), { ry: 0.5, rz: 0.14, l: [[3, 0.95, 0.22]], g, S: R.lo }); }); b.drop(3, () => { aged(b, () => b.at([0.96, y0 - 0.1, 0.12], () => menhir(b, R.hi, [[-0.1, 0.34, 0.28], [0.5, 0.32, 0.26], [0.66, 0.24, 0.2, 0.02, -0.3], [0.69, 0.02, 0.02]]), [0, -0.5, 0])); });
    // a corner has broken off and has not noticed
    b.drop(4, () => b.at([-1.02, y0 + 4.05, -0.2], () => b.part('bit', [0, 0, 0], () => { aged(b, () => menhir(b, R.mid, [[-0.42, 0.03, 0.03, -0.1], [-0.1, 0.27, 0.2], [0.2, 0.3, 0.2, 0.02, -0.3], [0.34, 0.14, 0.12, -0.04, -0.4]])); letter(b, 'g' + g++, 2, 0, 0.03, 0.2, 0.13); }, [0, 0, -0.2]))); b.anchor('pen', 0, y0 + 1.9, 0.9); b.anchor('side', 0, y0 + 1.7, 0.6); b.anchor('aura', 0, y0 + 2.5, -0.9);
  }, undefined, K); const top = y0 + 4.7;
  if (t === 5) { b.at([0.2, top * K + 0.62, 0.1], () => b.part('book', [0, 0, 0], () => { g = book(b, 1.0, 3, g, 0.66); }, [0.5, 0, 0])); b.anchor('book', 0.2, top * K + 0.8, 0.2); awaken(b, S, R, { y: top * K + 2.25, r: 0.62, waist: 0, wr: 1.95, stones: 3, crown: tablet(b) }); } else b.light = { anchor: 'pen', color: S.lamp, intensity: 7, radius: 7, night: 0.7 }; const n = g;
  return (r, f, fx) => {
    const { g: w, s } = actOf(f, r), d = droop(f), k = f.shot < 1.4 ? boing(f.shot - WRITE, 4, 2) : 0; breathe(r, f, 0.6); burn(r, f, n, w, s); lend(r, f, 0, 1); if (f.dis < 0.5 && f.shot > 1.1) for (const e of ['g0', 'g1']) { const q = r.j(e); q.s = 1; q.z = 0; }
    // the upper half rises while it takes aim, slams down at the stroke so that the two halves and the letter are whole for a moment, and drifts off again
    { const q = r.j('cap'), e = f.shot, hit = e < WRITE ? ease(e / WRITE * 1.6) : e < 1.5 ? 1 - ease((e - WRITE - 0.12) / 1.0) : 0, up = Math.max(f.ant, w, s < 2 ? clamp01(2 - s) : 0); q.y = 0.05 * Math.sin(f.t * 1.05) * (1 - hit) + 0.34 * up * (1 - hit) - 0.4 * hit - 0.4 * d + 0.06 * k; q.x = -0.42 * hit * K - 0.1 * d; q.rz = 0.025 * Math.sin(f.t * 0.8) * (1 - hit) - 0.03 * up * (1 - hit) + 0.2 * hit + 0.04 * d; q.ry = 0.03 * Math.sin(f.t * 0.6) * (1 - hit); } r.j('s0').rx += -0.05 * k - 0.03 * f.ant; r.j('s0').rz += d * 0.05; r.j('s1').rz += 0.03 * k + d * 0.06; const q = r.j('bit'); q.y = 0.08 * Math.sin(f.t * 1.1) - d * 0.5 + 0.2 * kick(f.shot - WRITE, 0.05, 0.3); q.rz = 0.1 * Math.sin(f.t * 0.7) - d * 0.3; q.ry = 0.2 * Math.sin(f.t * 0.5);
    script(r, f, fx, 1.7, 0); beacon(r, f, fx, 'aura', S, 2.8); if (on(r, f, fx) && f.shot < 0.5) { r.at('side', _a); _b.set(r.root.position.x, r.root.position.y + 0.1, r.root.position.z); fx.sprite(Q.RING, _b, 1.2 + f.shot * 4, S.c, 1 - f.shot * 2, 0, 0, 0.24 * (1 - f.shot * 2)); } if (t === 5) { pages(r, f, 3, w, s, 0.66); sentence(r, f, fx, s, w); awakenAnim(r, f, fx, S, 3); }
  };
};
/** the crown of an awakened one is made of small written tablets */
const tablet = (b: Make) => (i: number, big: boolean): void => { const h = big ? 0.62 : 0.4; aged(b, () => menhir(b, R.hi, [[-0.12, 0.05, 0.03], [h * 0.3, h * 0.24, 0.05], [h * 0.8, h * 0.22, 0.045], [h, h * 0.08, 0.03, 0.02, 0.3]], 0.03)); if (big) b.at([0, h * 0.52, 0.045], () => rune(b, GLOW, i, h * 0.24, 0.36, 0.04)); };
/** the stone that has let go of the ground */
function hang(r: Rig, f: Frame): void { const q = r.j('mid'), d = droop(f), k = kick(f.shot, 0.05, 0.3), e = f.shot < 1.1 ? ease(f.shot / 1.1) : 1; q.y = 0.09 * Math.sin(f.t * 1.1 + f.seed) - d * 1.3 - 0.12 * f.ant + 0.16 * k; q.ry = 0.42 * Math.sin(f.t * 0.42) + (f.shot < 1.1 ? e * TAU : 0); q.rz = 0.03 * Math.sin(f.t * 0.8) + d * 0.14; }
