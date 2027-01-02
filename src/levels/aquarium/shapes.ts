/** The forms the sea builds with, for everybody on the reef: spires wound like a screw shell, scallops, pearls, arches, star script cut in stone. All of them are painted by themselves: give the part the colour white. */
import * as THREE from 'three';
import { Batch, ball, lathe, sheet, tube } from '@/kit';
import { Geo, type V2, type V3 } from '@/kit/geo';
import { clamp01, lerp, smooth } from '@/core/math';
import { GLYPHS } from '@/view/hearth';
import { height } from './land';

export const TAU = Math.PI * 2;
/** a place on the sea floor */
export const g0 = (x: number, z: number, dy = 0): V3 => [x, height(x, z) + dy, z];
export const lin = (hex: string): V3 => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
export const mixV = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** colours along a line: [0..1, '#hex'] */
export const ramp = (...k: [number, string][]): ((t: number) => V3) => { const q = k.map(([t, c]) => [t, lin(c)] as const); return (t) => { let i = 0; while (i < q.length - 2 && t > q[i + 1][0]) i++; const [a, ca] = q[i], [b, cb] = q[Math.min(i + 1, q.length - 1)]; return mixV(ca, cb, clamp01((t - a) / Math.max(1e-5, b - a))); }; };
export const PEARL = '#fff4ea', ROSE = '#ff9fb0', CORAL = '#ff7f76', LILAC = '#b79cf2', AQUA = '#58d8d4', INDIGO = '#3a3f92', SUN = '#ffcb5c';

/** arched outline, foot at y 0 */
export const arch = (w: number, h: number, n = 9, point = 0): V2[] => { const r = w / 2, p: V2[] = [[-r, 0], [r, 0]]; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI; p.push([Math.cos(a) * r, h - r + Math.sin(a) * r * (1 + point * Math.sin(a) ** 3)]); } return p; };

/** A screw shell that stands on its mouth. r wide at the foot, h high, `turns` whorls that grow shorter toward the point; `bulge` how far each stands out. a = colour in the seam, b = on the belly of a whorl, c = toward the point. The rows of the mesh follow the thread, so the seam is one clean line. */
export function screw(r: number, h: number, o: { turns?: number; bulge?: number; a?: string; b?: string; c?: string; n?: number; pow?: number; ribs?: number; stripe?: string } = {}): Geo {
  const W = o.turns ?? 6, m = 5, nu = o.n ?? 30, bu = o.bulge ?? 0.20, A = lin(o.a ?? ROSE), B = lin(o.b ?? PEARL), C = lin(o.c ?? SUN), S = o.stripe ? lin(o.stripe) : null, pow = o.pow ?? 0.78, info: [number, number, number][] = [];
  // k = place on the thread, 0 at the mouth, W at the point; whorls shorten by a constant factor
  const q = 0.80, H = (k: number): number => (1 - Math.pow(q, Math.max(0, k))) / (1 - Math.pow(q, W));
  const g = sheet(nu, W * m + m, (u, v) => { const k = v * (W + 1), a = Math.PI + u * TAU, t0 = k - u, t = clamp01(H(Math.min(W, t0))), f = k - Math.floor(k + 1e-6), b = Math.pow(Math.max(0, Math.sin(Math.PI * clamp01(f))), 0.55), R = r * Math.pow(1 - t, pow) * (1 - bu + bu * 1.25 * b) * (o.ribs ? 1 + 0.035 * Math.cos(a * o.ribs) * b : 1); info.push([t, b, f]); return [Math.sin(a) * R, t * h, Math.cos(a) * R]; }, { map: 'tri' });
  return g.paint((_x, _y, _z, i) => { const [t, b, f] = info[i]; let c = mixV(A, B, smooth(0.35, 0.8, b)); if (S && f > 0.42 && f < 0.62) c = mixV(c, S, 0.85); return mixV(c, C, smooth(0.72, 1, t)); });
}
/** how far the wall of such a shell stands from its axis at height y, seen from angle a; `rot` = how the shell was turned */
export function girth(r: number, h: number, o: { turns?: number; bulge?: number; pow?: number }, y: number, a: number, rot = 0): number { const W = o.turns ?? 6, q = 0.80, bu = o.bulge ?? 0.20, t = clamp01(y / h), k = Math.log(1 - t * (1 - Math.pow(q, W))) / Math.log(q), u = (((a - rot - Math.PI) / TAU) % 1 + 2) % 1, f = (k + u) % 1; return r * Math.pow(1 - t, o.pow ?? 0.78) * (1 - bu + bu * 1.25 * Math.pow(Math.sin(Math.PI * f), 0.55)); }
/** A scallop, standing on its hinge at the origin, its hollow side toward +z. r = height of the fan; `open` half its angle; ribs; `cup` how hollow. in = colours from the hinge to the lip on the hollow side. */
export function scallop(r: number, o: { ribs?: number; open?: number; cup?: number; thick?: number; color?: (t: number) => V3; n?: number; wave?: number } = {}): Geo {
  const N = o.ribs ?? 9, A = o.open ?? 1.28, cup = o.cup ?? 0.28, col = o.color ?? ramp([0, '#ff8fb0'], [0.45, '#ffc8cc'], [0.8, '#fff1e6'], [1, '#ffffff']), nv = 9, nu = o.n ?? N * 6, T: number[] = [], W: number[] = [], wa = o.wave ?? 1;
  const g = sheet(nu, nv, (u, v) => { const a = (u * 2 - 1) * A, rib = Math.abs(Math.cos(u * N * Math.PI)), e = Math.pow(v, 0.85), lip = 1 - 0.10 * (1 - Math.pow(Math.abs(Math.cos(u * N * Math.PI)), 0.7)) * v * wa, R = (0.05 + 0.95 * e) * r * lip * (1 - 0.10 * (a / A) ** 2); T.push(e); W.push(rib); return [Math.sin(a) * R, Math.cos(a) * R + r * 0.02, cup * r * (e * e * 0.9 + 0.25 * (a / A) ** 2 * e) - cup * r * 0.55 * Math.sin(e * Math.PI) * 0.6 + 0.035 * r * rib * e * wa]; }, { thick: o.thick ?? 0.05 * r, map: 'tri' });
  const n0 = T.length; return g.paint((_x, _y, _z, i) => { const k = i < n0 * 2 ? i % n0 : 0, c = i < n0 * 2 ? col(T[k]) : col(1), s = i < n0 * 2 ? lerp(0.80, 1, W[k]) : 1; return [c[0] * s, c[1] * lerp(s, 1, 0.2), c[2] * lerp(s, 1, 0.35)]; });
}
/** a pearl in a cup of gold */
export function pearl(b: Batch, at: V3, r: number, o: { glow?: string; cup?: boolean } = {}): void { b.add(ball(r, 18), o.glow ? 'glow' : 'ceramic', { at, color: o.glow ?? '#fff6f2', jitter: 0 }); if (o.cup !== false) b.add(lathe([[0, -1.05 * r], [0.55 * r, -0.98 * r], [0.92 * r, -0.62 * r], [1.03 * r, -0.30 * r], [0.94 * r, -0.28 * r], [0, -0.9 * r]], 14, { bevel: 0 }), 'gold', { at }); }
/** one sign of the star script as strokes of round bar, in the xy plane. s = height, w = thickness */
export function glyph(n: number, s: number, w: number): Geo { const g = new Geo(); for (const l of GLYPHS[((n % GLYPHS.length) + GLYPHS.length) % GLYPHS.length]) g.merge(tube(l.map(([x, y]): V3 => [x * s, y * s, 0]), w, { around: 5, smooth: false })); return g; }
/** a stub of branching coral: three to five fat fingers, pale at the tips */
export function twigs(b: Batch, at: V3, s: number, color: string, tip: string, n = 5): void { const R = b.rng, A = lin(color), B = lin(tip), k = s > 1.15 ? 7 : 6; b.at(at, R.range(0, TAU), () => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + R.range(-0.4, 0.4), l = s * R.range(0.65, 1.1), o = i ? 0.55 : 0.1, x = Math.sin(a) * o * l, z = Math.cos(a) * o * l, w = s * 0.13; b.add(tube([[0, -0.05, 0], [x * 0.55, l * 0.45, z * 0.55], [x, l, z]], (t) => w * lerp(1.15, 0.78, t), { around: k, seg: 3 }).paint((_x, y) => mixV(A, B, smooth(0.45, 1, y / l))), 'coral', { color: '#ffffff', jitter: 0.03 }); b.add(ball(w * 0.8, k), 'coral', { at: [x, l, z], color: tip, jitter: 0 }); if (l > s * 0.8) { const m: V3 = [x * 0.6, l * 0.5, z * 0.6], e: V3 = [x * 0.6 + Math.cos(a) * l * 0.3, l * 0.86, z * 0.6 - Math.sin(a) * l * 0.3]; b.add(tube([m, [(m[0] + e[0]) / 2 + Math.cos(a) * 0.05, l * 0.64, (m[2] + e[2]) / 2], e], (t) => w * lerp(0.85, 0.66, t), { around: k - 1, seg: 2 }).paint((_x, y) => mixV(A, B, smooth(0.5, 0.9, y / l))), 'coral', { color: '#ffffff', jitter: 0.03 }); b.add(ball(w * 0.68, k - 1), 'coral', { at: e, color: tip, jitter: 0 }); } } }); }
