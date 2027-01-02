/** Shapes every gate is made of: openings, masses with a hole through them, rings of stones, and the painted dark inside. Local frame of a gate: origin on the threshold, +Z = the way out. */
import * as THREE from 'three';
import { Rng } from '@/core/rng';
import { noise2 } from '@/core/math';
import { Geo, hexa, type V2, type V3 } from '../geo';

export type Outline = V2[];
export type MouthKind = 'arch' | 'round' | 'square' | 'point' | 'mouse' | 'crack';
/** Edge of an opening as seen from outside: from the left foot over the top to the right foot. Always n + 1 points, so that outlines can be lofted. */
export function outline(kind: MouthKind, w: number, h: number, o: { n?: number; rag?: number; rng?: Rng; sink?: number } = {}): Outline {
  const n = o.n ?? 18, a = w / 2, p: Outline = []; const R = o.rng;
  for (let i = 0; i <= n; i++) {
    const t = i / n, an = Math.PI * (1 - t), c = Math.cos(an), s = Math.sin(an); let x: number, y: number;
    if (kind === 'round') { const s0 = o.sink ?? 0.22, a0 = -Math.asin(1 - 2 * s0) , q = Math.PI - a0 + (2 * a0 - Math.PI) * t; const r = h / 2 / (1 - s0); x = Math.cos(q) * a * 1.02; y = Math.max(0, r * (1 - 2 * s0) + Math.sin(q) * r); }
    else if (kind === 'square') { const L = h * 2 + w, d = t * L; if (d < h) { x = -a; y = d; } else if (d < h + w) { x = -a + (d - h); y = h; } else { x = a; y = L - d; } }
    else if (kind === 'point' || kind === 'crack') { const k = 1 - Math.abs(2 * t - 1); x = (t < 0.5 ? -1 : 1) * a * Math.cos((k * Math.PI) / 2) ** (kind === 'crack' ? 1.15 : 0.62); y = h * (kind === 'crack' ? k ** 0.92 : Math.sin((k * Math.PI) / 2) ** 0.9); }
    else { const hs = h * (kind === 'mouse' ? 0.52 : 0.42), foot = 0.24; if (t < foot) { x = -a; y = (t / foot) * hs; } else if (t > 1 - foot) { x = a; y = ((1 - t) / foot) * hs; } else { const q = Math.PI * (1 - (t - foot) / (1 - 2 * foot)); x = Math.cos(q) * a; y = hs + Math.sin(q) * (h - hs); } void c; void s; }
    if (R && o.rag && i > 0 && i < n) { x += R.range(-1, 1) * o.rag; y += R.range(-1, 1) * o.rag; } p.push([x, Math.max(0, y)]);
  } return p;
}
/** Skin over rings of equal length. Rings from the inside of the hole outward and then back over the outside give faces that look outward. `split`: every face may keep its own edges (crease in degrees). */
export function loft(rings: V3[][], o: { crease?: number; closed?: boolean; grain?: 'x' | 'y' | 'z' } = {}): Geo {
  const g = new Geo(), n = rings[0].length, m = o.closed ? n : n - 1; const put = (p: V3): number => g.v(p[0], p[1], p[2], 0, 1, 0, p[0], p[1], p[2]);
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < m; i++) { const k = (i + 1) % n, a = rings[j][i], b = rings[j][k], c = rings[j + 1][k], d = rings[j + 1][i]; const flat = (p: V3, q: V3): boolean => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) < 1e-5; if (flat(a, b) && flat(c, d)) continue; const A = put(a), B = put(b), C = put(c), D = put(d); if (!flat(a, b)) g.tri(A, B, C); if (!flat(c, d)) g.tri(A, C, D); }
  return g.smooth(o.crease ?? 180).remap(o.grain ?? 'x');
}
const FOOT = -1.4;
const footed = (p: V3[]): V3[] => { const a = p[0], b = p[p.length - 1]; return [[a[0], FOOT, a[2]], ...p, [b[0], FOOT, b[2]]]; };
export interface MassOpts {
  /** outer half width and height */ W: number; H: number;
  /** how far back it goes */ depth: number;
  /** thickness of the visible edge of the opening */ lip?: number;
  /** forward belly of the front, units */ belly?: number;
  /** outer shape: 2 = ellipse, 4 = nearly a box */ square?: number;
  /** size of the lumps, units; 0 = dressed stone */ rough?: number; /** lumps per unit */ freq?: number;
  crease?: number; seed?: number; /** where the front begins to lean back, 0..1 of the way out */ lean?: number; /** height at the back as a part of H */ back?: number; grain?: 'x' | 'y' | 'z';
}
/** A mass (rock, earth, masonry, clay) with the opening through it: lip, front, shoulders, back. Feet reach well below the threshold. */
export function mass(hole: Outline, o: MassOpts): Geo {
  const n = hole.length - 1, sq = 2 / (o.square ?? 2.4), lip = o.lip ?? 0.45, belly = o.belly ?? 0.15, rough = o.rough ?? 0.25, f = o.freq ?? 0.55, sd = (o.seed ?? 1) * 7.13, back = o.back ?? 0.9;
  const out: Outline = hole.map((_, i) => { const a = Math.PI * (1 - i / n), c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** sq * o.W, Math.abs(s) ** sq * o.H]; });
  const lump = (p: V3, k: number): V3 => { if (!rough || !k) return p; const a = noise2(p[0] * f + p[2] * f * 0.8 + sd, p[1] * f + sd) - 0.5, b = noise2(p[1] * f * 1.3 - p[2] * f + sd * 2, p[0] * f + 5) - 0.5, c = noise2(p[2] * f * 1.2 + p[0] * f * 0.4 + 9, p[1] * f * 1.1 + sd * 3) - 0.5; return [p[0] + a * 2 * rough * k, p[1] + b * 2 * rough * k, p[2] + c * 2 * rough * k]; };
  const mix = (k: number, z: number, wob = 1): V3[] => footed(hole.map((h, i): V3 => lump([h[0] + (out[i][0] - h[0]) * k, h[1] + (out[i][1] - h[1]) * k, z], wob * k)));
  const rings: V3[][] = [footed(hole.map(([x, y]): V3 => [x, y, -lip])), footed(hole.map(([x, y]): V3 => [x, y, -0.02])), mix(0.12, 0.04 + belly * 0.4), mix(0.42, belly), mix(0.74, belly * 0.7 - (o.lean ?? 0.15)), mix(1, -0.35 - (o.lean ?? 0.15) * 2)];
  const body = Math.max(1, Math.round(o.depth / 1.3)); for (let j = 1; j <= body; j++) { const t = j / body, k = 1 + (back - 1) * t * t; rings.push(footed(out.map(([x, y]): V3 => lump([x * (1 + 0.04 * Math.sin(t * 5 + sd)), y * k, -0.5 - (o.depth - 0.5) * t], 1)))); }
  const last = rings[rings.length - 1]; rings.push(last.map(([x, , z]): V3 => [x, FOOT, z])); return loft(rings, { crease: o.crease ?? 40, grain: o.grain });
}
/** tint from the foot to the crown: cool and deep below, warm and light above */
export const wash = (h: number, low: V3 = [0.72, 0.76, 0.92], high: V3 = [1.1, 1.06, 0.98]) => (_x: number, y: number): V3 => { const t = Math.max(0, Math.min(1, y / h)); return [low[0] + (high[0] - low[0]) * t, low[1] + (high[1] - low[1]) * t, low[2] + (high[2] - low[2]) * t]; };

/** Dressed stones standing round an opening like the rays of a sun. fn(i, n) may change one: scale outward, stand proud, drop it (return null). */
export function voussoirs(hole: Outline, n: number, o: { deep: number; out: number; z: number; gap?: number; rng: Rng; from?: number; to?: number; key?: number }): { g: Geo; i: number; mid: V3 }[] {
  const cum = [0]; for (let i = 1; i < hole.length; i++) cum.push(cum[i - 1] + Math.hypot(hole[i][0] - hole[i - 1][0], hole[i][1] - hole[i - 1][1])); const L = cum[cum.length - 1], from = (o.from ?? 0) * L, to = (o.to ?? 1) * L;
  const at = (d: number): { p: V2; nx: number; ny: number } => { let i = 0; while (i < cum.length - 2 && cum[i + 1] < d) i++; const a = hole[i], b = hole[i + 1], t = (d - cum[i]) / (cum[i + 1] - cum[i] || 1), i0 = Math.max(0, i - 1), i1 = Math.min(hole.length - 1, i + 2), dx = hole[i1][0] - hole[i0][0], dy = hole[i1][1] - hole[i0][1], l = Math.hypot(dx, dy) || 1; return { p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], nx: -dy / l, ny: dx / l }; };
  const res: { g: Geo; i: number; mid: V3 }[] = [], gap = o.gap ?? 0.03; for (let i = 0; i < n; i++) {
    const a = at(from + ((to - from) * i) / n + gap), b = at(from + ((to - from) * (i + 1)) / n - gap), key = o.key && i === (n - 1) / 2 ? o.key : 1, u = o.out * o.rng.range(0.86, 1.14) * key, z0 = o.z - o.deep, z1 = o.z + o.rng.range(-0.04, 0.05) * (key > 1 ? 3 : 1) + (key > 1 ? 0.1 : 0);
    const c = (q: typeof a, k: number, z: number): V3 => [q.p[0] + q.nx * k, q.p[1] + q.ny * k, z];
    res.push({ g: hexa([c(a, 0, z1), c(b, 0, z1), c(b, u, z1), c(a, u, z1), c(a, 0, z0), c(b, 0, z0), c(b, u, z0), c(a, u, z0)].map((p): V3 => [p[0], p[1], p[2]]), { bevel: 0.05 }), i, mid: c(a, u * 0.5, z1) });
  } return res;
}
/** Outward-facing hexahedron whichever way its corners were listed. */
export const solid = (g: Geo): Geo => { let v = 0; const { p, i } = g; for (let k = 0; k < i.length; k += 3) { const a = i[k] * 3, b = i[k + 1] * 3, c = i[k + 2] * 3; v += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]); } if (v < 0) { g.flip(); for (let k = 0; k < g.n.length; k++) g.n[k] = -g.n[k]; } return g; };

/** The inside of one gate as plain numbers, in the gate's frame: closed tube with a floor and an end, looked at from within. */
export interface DarkTube { hole: Outline; /** where the dark begins and ends */ z0: number; z1: number; /** width at the far end, 1 = as at the mouth */ taper?: number; /** the floor lies this much above the threshold */ floor?: number; /** … and climbs this much per unit of depth: a dormer, where the main roof runs up through it */ rise?: number; /** the far end of the tube is shifted sideways / up */ bend?: V2 }
/** appends position (x,y,z) + aDark (depth from the mouth, 0..1 round the axis distance, gate, kind) */
export function darkTube(t: DarkTube, gate: number, m: THREE.Matrix4, pos: number[], dat: number[], idx: number[]): void {
  const fl = t.floor ?? 0.03, loop: V2[] = [...t.hole.map(([x, y]): V2 => [x, Math.max(fl, y)]), [t.hole[t.hole.length - 1][0] * 0.4, fl], [t.hole[0][0] * 0.4, fl]], n = loop.length, top = Math.max(...loop.map((p) => p[1])), cy = fl + (top - fl) * 0.48, hw = Math.max(...loop.map((p) => p[0])), v = new THREE.Vector3(); const N = 6;
  const base = pos.length / 3; const put = (x: number, y0: number, z: number, r: number): number => { const y = t.rise ? Math.max(y0, fl + t.rise * Math.max(0, -z)) : y0; v.set(x, y, z).applyMatrix4(m); pos.push(v.x, v.y, v.z); dat.push(-z, r, gate, fl < 0 ? Math.max(0.02, (y - fl) / (top - fl)) : (y - fl) / Math.max(0.1, top - fl)); return pos.length / 3 - 1; };
  for (let j = 0; j <= N; j++) { const k = 1 - j / N, z = t.z0 + (t.z1 - t.z0) * k, s = 1 + ((t.taper ?? 0.85) - 1) * k; for (const [x, y] of loop) put(x * s + (t.bend?.[0] ?? 0) * k * k, y <= fl + 1e-4 ? fl + (t.bend?.[1] ?? 0) * k * k : cy + (y - cy) * s + (t.bend?.[1] ?? 0) * k * k, y <= fl + 1e-4 && j === N && fl >= 0 /* only where a road runs in: the lowest point of a hole in the air would hang out of it like a tongue */ ? z + 0.4 : z, Math.min(1, Math.hypot(x / hw, (y - cy) / ((top - fl) * 0.55)))); }
  for (let j = 0; j < N; j++) for (let i = 0; i < n; i++) { const k = (i + 1) % n, a = base + j * n + i, b = base + j * n + k; idx.push(a, b, b + n, a, b + n, a + n); }
  const c = put((t.bend?.[0] ?? 0), cy + (t.bend?.[1] ?? 0), t.z1, 0); for (let i = 0; i < n; i++) idx.push(c, base + ((i + 1) % n), base + i);
}
