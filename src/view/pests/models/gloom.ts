/**
 * The gloom: pieces of the night that fell through a crack in the clouds and did not find the way home.
 *
 *   silverfish Darkling    (crawlers.ts) a stoat made of night with a brush of smoke
 *   spiderling, spider     (spiders.ts)  the Queen in her veil and her many children
 *   shade      Shade       (here)        an empty hood, two long sleeves and a look
 *
 * One way of drawing for all of them: the body is ONE dark shape with almost nothing drawn inside it, its upper edge catches violet light, whatever ends ends in smoke, and only the eyes burn.
 * Smoke is always the same brush stroke, `wisp`: thick, bent, drawn out to a point, violet where it thins and pale at the very tip. It lags behind whatever it grows from (PAT.tuft in the shader).
 */
import { clamp01, lerp } from '@/core/math';
import { blow, ease, flinch, outBack } from '../anim';
import { curve, far, hex, mixc, PAT, prof, Sculpt, ss, type Col, type Pt, type Skin, type V3 } from '../sculpt';
import type { Rig } from '../rig';
import type { PestModel, PestView, PoseEnv } from '../types';
import { crown } from './parts';

/** night, its edge, and the one light */
export const GLOOM = { night: hex('#2f2960'), deep: hex('#171232'), edge: hex('#6b55c4'), lilac: hex('#9d86f0'), pale: hex('#d6c8ff'), mint: hex('#5ff5b4'), cold: hex('#c4ffe9'), silver: hex('#c9d4f2') } as const;
export const GLOOM_DUST = ['#6b55c4', '#2a2450'] as const;

const WISP = prof([[0, 0.45], [0.22, 1], [0.55, 0.70], [0.82, 0.30], [1, 0]]);
export interface WispOpts { /** thickness against width */ flat?: number; n?: number; m?: number; up?: V3; root?: Col; tip?: Col; /** where the pale tip begins */ from?: number; /** no lag, for what must stay in place */ stiff?: boolean }
/** One brush stroke of smoke through `pts`. */
export function wisp(s: Sculpt, pts: V3[], w: number, bone: Skin['bone'], o: WispOpts = {}): void {
  const a = o.root ?? GLOOM.night, f = o.from ?? 0.70, c = far(); s.loft({ path: curve(pts), sec: (t) => { const q = w * WISP(t); return [q, q * (o.flat ?? 0.62)]; }, n: o.n ?? (c ? -3 : 5), m: o.m ?? (c ? -3 : 5), ts: 'lin', up: o.up },
    { col: (p) => mixc(a, GLOOM.edge, ss(0.12, 0.62, p.v)), col2: o.tip ?? GLOOM.lilac, pat: o.stiff ? PAT.trim : PAT.tuft, a2: o.stiff ? f : 0, uv: o.stiff ? undefined : (p) => [p.v < f ? p.v / f * 0.58 : 0.58 + (p.v - f) / (1 - f) * 0.42, 0], bone });
}
/** the two tones of a body: a line of violet light along its back, night below. uv.x must run round it with 0.5 on top, as it does in every loft */
export const nightSkin = (seam = 0.16): Skin => ({ col: GLOOM.night, col2: GLOOM.edge, a2: seam, pat: PAT.hood });

/** Cloth that is torn into tongues at its end: `f(angle, t)` runs round and along, t 0 → 1. `cut(i)` = how much shorter than 1 tongue i is; between two of them it is open to about a third. */
export function rag(s: Sculpt, f: (a: number, t: number) => V3, o: { teeth: number; cut: (i: number) => number; n: number; m: number; deep?: number; turn?: number; /** seen from within */ lining?: boolean }, k: Skin): void {
  const T = o.teeth, n = -Math.abs(o.n) * T, end = (u: number): number => { const q = ((u * T) % T + T) % T, i = Math.floor(q), e = q - i, tri = 1 - Math.abs(2 * e - 1), c = 1 - o.cut(i % T), lo = 0.64 - (o.deep ?? 0); return lerp(lo, c, Math.pow(tri, 1.35)); };
  s.film((u, v) => f(u * 6.28318 + Math.PI + (o.turn ?? 0), (1 - Math.pow(1 - v, 1.15)) * end(u)), n, o.m, { ...k, uv: k.uv ?? ((p) => [p.u, p.v]) }, !o.lining);
}

// ------------------------------------------------------------------ the shade
const WAIST = 0.46, HEM_L = 6, HEM_R = 7, TRAIN = 8, TIP = 5;
/** the lower half hangs on three cloths: left, right and behind */
const hem = (p: Pt): [number, number, number] => {
  if (p.y > WAIST) return [1, 1, 0]; const r = Math.hypot(p.x, p.z + 0.02) || 1e-4, x = p.x / r, z = (p.z + 0.02) / r; if (z >= 0) return [HEM_L, HEM_R, ss(-0.6, 0.6, -x)]; return [x > 0 ? HEM_L : HEM_R, TRAIN, Math.max(ss(0.05, 0.85, -z), 0)];
};
/** A hooded drop, a head taller than a goblin and with nothing in it. It glides; the cloths of its hem and its sleeves come after. */
export function shade(): PestModel {
  const s = new Sculpt(), c = far(); // 1 body, 2 hood, 3 4 sleeves, 5 tip of the hood, 6 7 8 cloths of the hem
  // one cloak from the neck to the ground that burns away into smoke: tongues of very different length, short in front, a train behind, all of them blown the same way round
  const R = prof([[0, 0.010], [0.05, 0.112], [0.25, 0.185], [0.52, 0.262], [0.78, 0.335], [1, 0.465]]), Y = prof([[0, 0.740], [0.25, 0.560], [0.52, 0.330], [0.78, 0.130], [0.92, 0.055], [1, 0.050]]), T = 8;
  rag(s, (a, t) => { const b = 0.5 - 0.5 * Math.cos(a), r = R(t), k = 1 + 0.52 * b * t * t; return [Math.sin(a + 0.30 * t ** 5) * r, Y(t) + 0.05 * b * ss(0.8, 1, t), -0.02 + Math.cos(a + 0.30 * t ** 5) * r * k - 0.07 * t * t]; }, { teeth: T, cut: (i) => [0.42, 0.20, 0.34, 0.10, 0.30, 0.04, 0.36, 0.16][i % T], m: c ? -4 : 8, n: c ? -2 : 4 }, { col: (p) => mixc(GLOOM.night, GLOOM.edge, ss(0.50, 0.95, p.v)), bone: hem });
  s.film((u, v) => { const a = u * 6.28318 + Math.PI; return [Math.sin(a) * 0.235 * (1 - v), 0.27 + 0.06 * v, -0.03 + Math.cos(a) * 0.235 * (1 - v)]; }, c ? -6 : -10, -1, { col: GLOOM.deep, bone: 1 }, true); // dark underneath
  for (const [a, d, h, l, w, e] of [[2.72, 0.66, 0.13, 0.20, 0.066, 0.5], [-2.45, 0.74, 0.17, 0.25, 0.074, -0.4], [-2.95, 0.98, 0.25, 0.15, 0.048, 0.3], [-1.62, 0.56, 0.12, 0.15, 0.052, -0.6]] as const) { // shreds that have come loose already and blow along behind
    const x = Math.sin(a) * d, z = Math.cos(a) * d - 0.05, b = a + e, bx = Math.sin(b), bz = Math.cos(b), at = (q: number, u: number, t = 0): V3 => [x + bx * l * q + bz * t, h + u, z + bz * l * q - bx * t];
    wisp(s, [at(-0.5, -0.02), at(-0.10, 0.01, 0.03), at(0.30, 0.02, 0.01), at(0.62, 0.09, -0.05)], w, () => [TRAIN, a > 0 ? HEM_L : HEM_R, d > 0.8 || Math.abs(a) > 2.6 ? 0.25 : 0.6], { flat: 0.34, up: [0, 1, 0], root: GLOOM.edge, n: c ? -3 : 4, m: c ? -2 : 4, from: 0.55 });
  }
  // the hood: nobody is at home
  const H = curve([[0, 0.815, 0.235], [0, 0.825, 0.06], [0, 0.885, -0.12], [0, 1.02, -0.245], [0, 1.16, -0.315], [0, 1.19, -0.45]]), Q = prof([[0, 0.246], [0.16, 0.276], [0.38, 0.248], [0.62, 0.135], [0.84, 0.056], [1, 0.002]]), cowl = (a: number, t: number, k = 1): V3 => {
    const o = H(Math.max(0, t - 0.01)), q = H(Math.min(1, t + 0.01)), p = H(t), l = Math.hypot(q[1] - o[1], q[2] - o[2]), y = (o[2] - q[2]) / l, z = (q[1] - o[1]) / l, r = Q(t) * k * (1 + (t > 0.1 && t < 0.8 ? 0.05 * Math.sin(a * 3 + t * 9) : 0)), c = Math.cos(a) * r * 1.06, lip = (1 - ss(0, 0.16, t)) * (c > 0 ? 0.36 * c : 0.06 * c); return [p[0] + Math.sin(a) * r, p[1] + c * y, p[2] + c * z + lip];
  };
  s.film((u, v) => cowl(u * 6.28318 + Math.PI, v), 13, 11, { ...nightSkin(0.17), bone: (p) => [2, TIP, ss(0.48, 0.82, p.v)] });
  wisp(s, [[0, 1.165, -0.330], [0.01, 1.215, -0.430], [0.03, 1.215, -0.560], [0.01, 1.290, -0.640]], 0.055, TIP, { m: c ? -3 : 5, n: c ? -3 : 4, from: 0.62 }); // the point burns away as well
  const lip: V3[] = Array.from({ length: 13 }, (_, i) => cowl(i / 12 * 6.28318 + Math.PI, 0.012, 1.01)); s.loft({ path: lip, sec: () => [0.024, 0.024], n: -4, m: c ? -9 : 16, ts: 'lin', up: [0, 0, 1] }, { col: GLOOM.edge, bone: 2 });
  s.film((u, v) => { const p = cowl(u * 6.28318 + Math.PI, 0.02, 1 - v * 0.98), q = Math.sqrt(Math.max(0, 1 - (1 - v) ** 2)); return [p[0], p[1], p[2] - 0.20 * q]; }, c ? -8 : 13, c ? -2 : 3, { col: GLOOM.deep, shade: 0.55, bone: 2 }, true); // and nothing in it
  for (const d of [1, -1]) s.lens([0.100 * d, 0.820, 0.200], [0.088, 0.116, 0.022], 0.22 * d, 0.30, { col: GLOOM.cold, col2: GLOOM.deep, pat: PAT.lamp, gloss: 0.42 * d, bone: 2 }, 13, 1, -0.10 * d);
  // sleeves: long, wide, torn and empty, always a little behind
  for (const d of [1, -1]) {
    const b = d > 0 ? 3 : 4, P = curve([[0.12 * d, 0.655, 0.02], [0.265 * d, 0.600, 0.095], [0.375 * d, 0.440, 0.200], [0.415 * d, 0.230, 0.290]]), W = prof([[0, 0.060], [0.3, 0.088], [0.7, 0.125], [1, 0.175]]);
    const bell = (k: number) => (a: number, t: number): V3 => { const p = P(t), q = P(Math.min(1, t + 0.02)), o = P(Math.max(0, t - 0.02)), D: V3 = [q[0] - o[0], q[1] - o[1], q[2] - o[2]], l = Math.hypot(...D), x = D[0] / l, yy = D[1] / l, z = D[2] / l, h = Math.hypot(x, z) || 1e-4, X: V3 = [z / h, 0, -x / h], Yv: V3 = [-x * yy / h, h, -z * yy / h], r = W(t) * k, ca = Math.sin(a), sa = Math.cos(a) * 0.72; return [0, 1, 2].map((i) => p[i] + (X[i] * ca + Yv[i] * sa) * r) as V3; }, sleeve = { teeth: 4, cut: (i: number) => [0.30, 0.10, 0.26, 0.02][i] };
    rag(s, bell(1), { ...sleeve, m: c ? -3 : 7, n: c ? -2 : 4 }, { ...nightSkin(0.15), bone: b }); rag(s, bell(0.95), { ...sleeve, m: c ? -1 : 3, n: c ? -1 : 2, lining: true }, { col: GLOOM.deep, shade: 0.8, bone: b });
  }
  lantern(s, [0.40, 0.10, 0.335], 3); crown(s, [0, 1.13, -0.16], 0.16, 2);
  s.paint(0.05, 0.55, 0.72);
  return {
    type: 'shade', bones: 9, body: s.build(), top: 1.42, head: [2, 0, 1.02, 0.05], foot: [0.36, 0.36], dieDur: 0.24, dust: GLOOM_DUST[0], dust2: GLOOM_DUST[1], half: 0.35,
    pose(r, v, env) {
      if (v.veil > 0.02 || v.mem) tread(v, env);
      const t = v.clock, sd = v.seed * 9, run = v.run, still = 1 - run, b = blow(v) * v.attack, back = Math.max(0, -b), hit = Math.max(0, b), f = flinch(v), sl = v.sleep, st = v.stun, born = v.age < 0.36 ? 0.35 + 0.65 * outBack(v.age / 0.36) : 1, g = (v.walk / v.scale) * (6.28318 / 1.6), breath = Math.sin(t * 2.1 + sd);
      r.root(0, v.x, v.y, v.z, v.yaw, v.pitch, v.roll, v.scale * born); if (v.death >= 0) return drop(r, v);
      const float = 0.035 * breath * (1 - sl) + 0.028 * Math.sin(g * 2) * run, sway = Math.sin(g) * 0.09 * run + Math.sin(t * 1.3 + sd) * 0.05 * still, dizzy = Math.sin(t * 6 + sd) * 0.20 * st;
      let sy = 1 + 0.020 * breath + 0.20 * back - 0.10 * hit - 0.24 * f - 0.30 * sl; const sx = 1 + (1 - sy) * 0.55;
      r.joint(1, 0, 0, 0.14, 0, 0.20 * run + 0.40 * hit - 0.26 * back - 0.30 * f + 0.10 * sl, Math.sin(t * 3.1) * 0.7 * v.confuse + sway * 0.5, -sway + dizzy + 0.12 * f * v.deathDir - v.turn * 0.05, 0, 0.055 + float + 0.10 * back - 0.05 * hit - 0.05 * sl, 0.34 * hit - 0.10 * back - 0.10 * f, sx, sy, sx); sy = 1;
      r.joint(2, 1, 0, 0.70, 0, -0.16 * run - 0.06 * hit - 0.34 * back + 0.60 * sl - 0.30 * f + 0.05 * Math.sin(t * 1.7 + sd), (0.42 * Math.sin(t * 0.9 + sd) * still + 0.10 * Math.sin(g)) * (1 - sl) * (1 - v.attack) + v.turn * 0.10, 0.10 * Math.sin(t * 0.7 + sd * 2) * still - dizzy * 0.8 + sway * 0.5);
      r.joint(TIP, 2, 0, 0.99, -0.22, 0.34 * run + 0.16 * Math.sin(t * 2.4 + sd - 1) + 0.16 * Math.sin(g * 2 - 1.2) * run - 0.5 * hit + 0.4 * back - 0.6 * sl, 0, 0.24 * Math.sin(t * 1.9 + sd) + 0.22 * Math.sin(g - 1.1) * run);
      for (const d of [1, -1]) { // at rest they hang, on the way they stream behind, in the blow they come over your head
        const w = Math.sin(t * 1.9 + sd + d * 0.9), sw = Math.sin(g + d * 1.3), k = Math.max(back, hit); let rx = -0.10 * w * still + (0.62 + 0.16 * sw) * run + 0.25 * sl, ry = d * (0.10 * run), rz = d * (0.10 * w + 0.10 * run + 0.5 * Math.max(0, f) + 0.30 * st - 0.10 * sl);
        rx = lerp(rx, -2.05 * back - 1.22 * hit, k); ry = lerp(ry, 0.06 * d * hit, k); rz = lerp(rz, d * (0.55 * back + 0.10 * hit), k); const long = 1 + 0.32 * hit; if (st > 0) rx += Math.sin(t * 6 + d) * 0.35 * st; r.joint(d > 0 ? 3 : 4, 1, 0.15 * d, 0.62, 0.05, rx, ry, rz, 0, 0, 0, 1, long, long);
      }
      const trail = 0.20 * run + 0.30 * hit - 0.25 * back;
      for (const d of [1, -1]) r.joint(d > 0 ? HEM_L : HEM_R, 1, 0.10 * d, WAIST, 0, trail * 0.8 + 0.09 * Math.sin(t * 2.3 + sd + d) + 0.08 * Math.sin(g * 2 + d) * run, 0, d * (0.07 + 0.09 * Math.sin(t * 2.0 + sd * 1.3 + d) + 0.10 * Math.max(0, f) + 0.16 * sl) + 0.10 * Math.sin(g - 0.8) * run);
      r.joint(TRAIN, 1, 0, WAIST, -0.05, trail * 1.5 + 0.10 * Math.sin(t * 2.3 + sd - 1.4) + 0.11 * Math.sin(g * 2 - 1.5) * run + 0.12 * sl, 0, 0.16 * Math.sin(g - 1.5) * run + 0.08 * Math.sin(t * 1.6 + sd));
    },
  };
}
/** There was never anybody in it: the cloak falls in on itself, the hood drops straight down on top, its lights out, and the wind takes the lot. */
function drop(r: Rig, v: PestView): void {
  const t = v.death, k = clamp01(t / 0.11) ** 2, w = ease((t - 0.13) / 0.11), d = v.deathDir, flat = lerp(1, 0.20, k); v.blink = 1;
  r.joint(1, 0, 0, 0, 0, 0, 0.7 * w * d, 0.10 * k * d, 0, 0.03 + 0.16 * w, -0.35 * w, lerp(1, 1.22, k) * (1 - 0.3 * w), flat, lerp(1, 1.16, k) * (1 - 0.3 * w));
  r.joint(2, 0, 0, 0.70, 0, -0.35 * k - 1.5 * w, 0.5 * d * k + 0.9 * d * w, 0.45 * d * k, 0.05 * d * k, -0.40 * k + 0.34 * w, 0.06 * k - 0.62 * w, lerp(1, 1.12, k) * (1 - 0.35 * w), lerp(1, 0.74, k) * (1 - 0.35 * w), lerp(1, 1.06, k) * (1 - 0.35 * w)); r.joint(TIP, 2, 0, 0.99, -0.22, -0.5 * k + 0.6 * w, 0, 0.6 * d * k);
  for (const q of [1, -1]) { r.joint(q > 0 ? 3 : 4, 0, 0.15 * q, 0.62, 0.05, -0.25 * k + 1.1 * w, q * 0.3 * k, q * (0.85 * k + 0.5 * w), 0, -0.47 * k + 0.30 * w, -0.45 * w, 1 - 0.35 * w); r.joint(q > 0 ? HEM_L : HEM_R, 1, 0.10 * q, WAIST, 0, 0.3 * w, 0, q * 0.25 * k); } r.joint(TRAIN, 1, 0, WAIST, -0.05, 0.6 * w, 0, 0);
}
/** only the crowned carry it, at arm's length: a lantern somebody must have pressed on them */
function lantern(s: Sculpt, c: V3, bone: number): void {
  const k: Skin = { col: hex('#e9b64e'), col2: hex('#ffe6a0'), pat: PAT.crown, bone }; const q = (y: number, r: number): V3[] => [0, 1, 2, 3].map((i) => [c[0] + Math.cos(i * 1.5708 + 0.78) * r, c[1] + y, c[2] + Math.sin(i * 1.5708 + 0.78) * r]);
  const box = (a: V3[], b: V3[], skin: Skin): void => { for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; s.facets([a[i], a[j], b[j], b[i]], [[0, 3, 2, 1]], [0, 0, 0.5, 0.5], skin); } }; box(q(0.16, 0.020), q(0.21, 0.012), k); box(q(0.10, 0.085), q(0.16, 0.020), k); box(q(-0.06, 0.066), q(0.10, 0.072), { ...k, col: hex('#fff0b8') }); box(q(-0.09, 0.080), q(-0.06, 0.080), k); s.facets(q(-0.06, 0.080), [[0, 3, 2, 1]], [0, 0, 0, 0], k);
}

/** What it leaves while nobody sees it: a cold footprint every half second, left and right in turn, gone in 1.2 s. Kept in `v.mem`: x, y, z, yaw, age for each of four, then time to the next one and whose turn it is. */
export const PRINT = { every: 0.5, life: 1.2, rx: 0.11, rz: 0.17, n: 4 } as const;
function tread(v: PestView, env: PoseEnv): void {
  const M = (v.mem ??= new Float32Array(PRINT.n * 5 + 2).fill(9, 0, PRINT.n * 5)), T = PRINT.n * 5; if (v.fresh) { M.fill(9, 0, T); M[T] = 0; } for (let i = 0; i < T; i += 5) M[i + 4] += v.dt;
  if (v.veil < 0.5 || v.run < 0.2 || (M[T] -= v.dt) > 0) return; M[T] = PRINT.every; const q = (M[T + 1] = M[T + 1] > 0 ? -1 : 1), s = Math.sin(v.yaw), c = Math.cos(v.yaw), x = v.x + c * 0.14 * q, z = v.z - s * 0.14 * q; let k = 0; for (let i = 5; i < T; i += 5) if (M[i + 4] > M[k + 4]) k = i; M[k] = x; M[k + 1] = env.ground(x, z); M[k + 2] = z; M[k + 3] = v.yaw + 0.12 * q; M[k + 4] = 0;
}
/** the prints that are still cold: calls `put` with place, direction and strength 0..1 */
export function frostPrints(v: PestView, put: (x: number, y: number, z: number, yaw: number, a: number) => void): void { const M = v.mem; if (!M || v.type !== 'shade') return; for (let i = 0; i < PRINT.n * 5; i += 5) { const t = M[i + 4]; if (t < PRINT.life) put(M[i], M[i + 1], M[i + 2], M[i + 3], Math.min(1, t * 12) * (1 - ease((t - 0.45) / (PRINT.life - 0.45)))); } }
