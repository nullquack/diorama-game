/** The Darkling, first and fastest of the gloom, and the shells of little walkers that others borrow. */
import { clamp01, lerp } from '@/core/math';
import { chomp, ease, flinch, fract, pulse, stand, walkPegs } from '../anim';
import type { Peg, Rig } from '../rig';
import { curve, far, mixc, PAT, prof, ss, Sculpt, type Col, type Skin, type V3 } from '../sculpt';
import type { PestModel, PestView } from '../types';
import { GLOOM, GLOOM_DUST, nightSkin, wisp } from './gloom';
import { crown, pegPair, spine } from './parts';

/** One wing case, a quarter of an ellipsoid: u 0 seam → 1 rim, v 0 front → 1 tail. */
export function wingCase(s: Sculpt, d: number, c: V3, R: V3, skin: Skin, o: { nu?: number; nv?: number; front?: number; down?: number } = {}): void {
  const f0 = o.front ?? 0.10; s.film((u, v) => { const t = f0 + (1 - f0) * v, a = u * Math.PI * 0.5 * (o.down ?? 1.16), r = Math.pow(Math.max(0, Math.sin(Math.PI * t)), 0.72); return [c[0] + d * (0.004 + R[0] * r * Math.sin(a)), c[1] + R[1] * Math.pow(r, 0.9) * Math.cos(a), c[2] + R[2] * Math.cos(Math.PI * t)]; }, o.nu ?? 6, o.nv ?? 10, skin, d < 0);
}
/** A cap: u once round (0 = behind), v 0 rim → 1 crown; `tip` lifts the rim over the face. */
export function dome(s: Sculpt, c: V3, R: V3, skin: Skin, o: { n?: number; m?: number; cut?: number; tip?: number } = {}): void {
  const cut = o.cut ?? 0, tip = o.tip ?? 0; s.film((u, v) => { const a = u * Math.PI * 2 + Math.PI, lo = cut + tip * (0.5 + 0.5 * Math.cos(a)), e = lerp(lo, Math.PI / 2, v); return [c[0] + Math.sin(a) * Math.cos(e) * R[0], c[1] + Math.sin(e) * R[1], c[2] + Math.cos(a) * Math.cos(e) * R[2]]; }, o.n ?? 14, o.m ?? 5, skin);
}

const SKULL: V3 = [0, 0.350, 0.200], BIG = 1.24, big = (x: number, y: number, z: number): V3 => [SKULL[0] + (x - SKULL[0]) * BIG, SKULL[1] + (y - SKULL[1]) * BIG, SKULL[2] + (z - SKULL[2]) * BIG], EARS = [big(0.09, 0.50, 0.33), big(-0.09, 0.50, 0.33)] as const, EYE0 = big(0, 0.44, 0.42), TOP = big(0, 0.545, 0.33);
/** The Darkling: a stoat made of night. All of it is one long line, and the line ends in smoke. */
export function silverfish(): PestModel {
  const s = new Sculpt(), legs: Peg[] = [], c = far(); // 1 chest 2 waist 3 hips, 4 head, 5 eyes, 6 7 ears, 8 9 10 the brush, 11..14 legs, 15 16 the brushes of a crowned one
  const back = curve([[0, 0.330, 0.300], [0, 0.300, 0.150], [0, 0.315, -0.060], [0, 0.290, -0.270], [0, 0.285, -0.470]]), w = prof([[0, 0.100], [0.22, 0.150], [0.50, 0.118], [0.74, 0.142], [1, 0.050]]);
  s.loft({ path: back, sec: (t) => { const q = w(t); return [q, q * 1.02, q * 1.05]; }, n: 9, m: c ? 6 : 9, ts: 'lin' }, { ...nightSkin(0.20), bone: spine([0.17, -0.05, -0.27], 1, 0.6) });
  // head: a wide skull, a narrow muzzle, cheeks that blow back. Drawn large afterwards: it is the face that has to read from far above
  const h0 = s.count;
  const hw = prof([[0, 0.090], [0.22, 0.178], [0.42, 0.196], [0.64, 0.128], [0.86, 0.062], [1, 0.018]]); s.loft({ path: [[0, 0.400, 0.180], [0, 0.418, 0.330], [0, 0.378, 0.500], [0, 0.330, 0.640]], sec: (t) => { const q = hw(t); return [q, q * 0.80, q * 0.66]; }, n: 11, m: c ? 6 : 9, ts: 'lin' }, { ...nightSkin(0.13), bone: 4 });
  s.ball([0, 0.352, 0.648], [0.030, 0.024, 0.022], { col: GLOOM.deep, gloss: 1, bone: 4 }, -5, -3);
  for (const d of [1, -1]) {
    s.lens([0.100 * d, 0.470, 0.432], [0.100, 0.092, 0.040], 0.46 * d, 0.80, { col: GLOOM.mint, col2: GLOOM.night, pat: PAT.slit, gloss: 0.86 * d, bone: 5 }, 13, 2, -0.20 * d);
    if (!c) s.lens([0.114 * d, 0.506, 0.408], [0.098, 0.040, 0.050], 0.60 * d, 0.86, { col: GLOOM.night, bone: 4 }, 9, 1, 0.34 * d); // a heavy brow, low towards the nose: it is up to something
    for (const [y, l, q] of [[0.385, 0.25, 0.062], [0.320, 0.19, 0.050]] as const) wisp(s, [[0.135 * d, y, 0.400], [0.205 * d, y - 0.015, 0.330], [(0.165 + l * 0.55) * d, y + 0.005, 0.330 - l * 0.55], [(0.165 + l * 0.72) * d, y + 0.050, 0.330 - l]], q, 4, { flat: 0.55, up: [0, 1, 0], n: c ? -3 : 4, m: c ? -2 : 4 });
    wisp(s, [[0.085 * d, 0.500, 0.340], [0.150 * d, 0.620, 0.220], [0.220 * d, 0.680, 0.050], [0.285 * d, 0.655, -0.140]], 0.104, d > 0 ? 6 : 7, { flat: 0.30, up: [d * 0.5, 0.8, 0.3], m: c ? -4 : 7, from: 0.80 }); // ears laid back for speed
  }
  for (let i = h0; i < s.count; i++) for (let j = 0; j < 3; j++) s.pos[i * 3 + j] = SKULL[j] + (s.pos[i * 3 + j] - SKULL[j]) * BIG;
  brush(s, 8, { ...nightSkin(0.0), pat: PAT.tuft }); for (const d of [1, -1]) brush(s, d > 0 ? 15 : 16, { col: GLOOM.edge, col2: GLOOM.pale, pat: PAT.crown }, d);
  let b = 11; for (const [z, y, kz, fz, ph] of [[0.190, 0.235, 0.05, 0.03, 0.0], [-0.265, 0.235, 0.10, -0.02, 0.5]] as const) { const at = legs.length; b = pegPair(s, legs, b, ph, { hip: [0.095, y, z], knee: [0.150, 0.130, z + kz], foot: [0.120, 0, z + fz], r: [0.056, 0.036, 0.034], skin: { col: GLOOM.night }, m: c ? 3 : 4, n: 5 }); legs[at + 1].d.ph = ph + 0.11; } // a gallop: both in front, both behind, one a little late
  crown(s, TOP, 0.12, 4); s.paint(0.02, 0.26, 0.60);
  const STRIDE = 3.1 / 3, TAU = 6.28318;
  return {
    type: 'silverfish', bones: 17, body: s.build(), top: 0.92, head: [4, 0, 0.56, 0.42], foot: [0.26, 0.60], dieDur: 0.24, dust: GLOOM_DUST[0], dust2: GLOOM_DUST[1], half: 0.45,
    pose(r, v) {
      const t = v.clock, sd = v.seed * 9, run = v.run, q = v.walk / v.scale / STRIDE, a = q * TAU, on = Math.floor(t * 12 + 1e-4) / 12, still = (1 - run) * (1 - v.sleep), s1 = chomp(v) * v.attack, back = Math.max(0, -s1), hit = Math.max(0, s1); stand(r, v, { h: 0.16, bob: 0, stride: STRIDE, steps: 2, waddle: 0.03, lunge: 0.20 });
      if (v.death >= 0) return dissolve(r, v, legs);
      // the line: chest and hips go up and down half a round apart, the waist folds as the hind feet catch up
      const up = (k: number): number => -Math.cos(a - k * TAU) * run, fold = Math.cos(a - 0.44 * TAU) * run, sn = Math.sin(a / 3 + sd) * run, yc = up(0.17) * 0.060, yh = up(0.68) * 0.060, rise = (yc - yh) * 1.7;
      r.joint(1, 1, 0, 0.27, 0.15, -rise * 0.9 + 0.12 * fold - 0.30 * back + 0.22 * hit - 0.10 * still, 0.30 * sn - v.turn * 0.03, 0.05 * sn, 0, yc + 0.030 * run - 0.05 * v.sleep, 0.04 * fold);
      r.joint(2, 1, 0, 0.300, 0.050, rise * 0.8 - 0.42 * fold + 0.25 * back + 0.05 * Math.sin(t * 2.0 + sd) * still, -0.34 * sn + 0.12 * Math.sin(t * 1.3 + sd) * still + 0.3 * v.sleep, 0, 0, 0.035 * fold + 0.03 * back, 0);
      r.joint(3, 2, 0, 0.300, -0.170, rise * 0.5 + 0.66 * fold - 0.15 * back, -0.36 * sn - v.turn * 0.05 + 0.10 * Math.sin(t * 1.3 + sd - 0.8) * still + 0.4 * v.sleep, 0, 0, -0.01 * fold, 0);
      r.joint(4, 1, 0, 0.370, 0.230, rise * 0.75 - 0.05 * fold + 0.22 * back - 0.38 * hit + 0.42 * v.sleep - 0.04 * still, -0.24 * sn + (0.40 * Math.sin(t * 1.1 + sd) + 0.18 * Math.sin(t * 2.7 + sd * 2)) * still + v.turn * 0.07, 0.10 * Math.sin(t * 0.9 + sd) * still - 0.10 * sn, 0, 0, 0.05 * hit); r.copy(5, 4);
      const f = Math.max(0, flinch(v)); for (const d of [1, -1]) { const tw = pulse(fract(t * 0.41 + v.seed + d * 0.19) * 9) * still; { const E = EARS[d > 0 ? 0 : 1]; r.joint(d > 0 ? 6 : 7, 4, E[0], E[1], E[2], 0.16 * Math.sin(a * 1 + 0.8) * run - 0.12 * run + 0.22 * still - 0.55 * f - 0.3 * hit + 0.1 * tw - 0.45 * v.sleep, d * (0.10 * Math.sin(t * 2.3 + d + sd) * still + 0.25 * f), d * (-0.16 * still - 0.30 * f + 0.20 * tw + 0.12 * back)); } }
      const wave = (k: number): number => Math.sin(a - k) * run, slow = (k: number): number => Math.sin(on * 2.6 + sd - k); // the brush is smoke: twelve drawings a second and each joint later than the last
      const lie = (v.seed > 0.5 ? 1 : -1) * still; for (const [b0, d] of [[8, 0], [15, 1], [16, -1]] as const) { const side = d * 0.55; r.joint(b0, 3, 0, 0.285, -0.440, -rise * 1.2 - 0.30 * fold - 0.17 * run + 0.14 * wave(1.2) + (0.10 * slow(0) - 0.44) * (1 - run) + 0.25 * v.sleep - 0.25 * back, side + 0.28 * lie - 0.30 * Math.sin(a / 3 + sd - 1.2) * run + 0.20 * slow(0.6) * (1 - 0.5 * run) + 0.9 * v.sleep, side * 0.5); if (b0 > 8) continue;
        r.joint(9, 8, 0, 0.330, along(-0.680), 0.26 * wave(2.3) + 0.12 * slow(1.1), -0.34 * Math.sin(a / 3 + sd - 2.0) * run + 0.26 * slow(1.5) + 0.5 * v.sleep + 0.42 * lie, 0); r.joint(10, 9, 0, 0.450, along(-0.920), -0.14 * run + 0.30 * wave(3.3) + 0.20 * slow(2.0) - 0.10 * still, 0.36 * slow(2.6) + 0.55 * lie, 0.14 * slow(1.0), 0, 0, 0, 1 + 0.08 * slow(3.1)); }
      walkPegs(r, v, legs, { stride: STRIDE, duty: 0.34, lift: 0.13 });
      for (const i of [2, 3]) rehip(r, legs[i], v.scale);
    },
  };
}
/** the hind legs hang on the hips, not on the chest: the foot stays where it was planted, the thigh is drawn again from its own hip */
function rehip(r: Rig, l: Peg, scale: number): void { const F = l.d.foot; r.pt(l.d.bone, F[0], F[1], F[2]); r.peg(l, 3, r.px, r.py, r.pz, scale); }
const ROOT = -0.440, SHORT = 0.84, along = (z: number): number => ROOT + (z - ROOT) * SHORT;
/** The brush: three pieces of one cloud, each thicker than it has any right to be, and what has come loose behind it. */
function brush(s: Sculpt, b: number, k: Skin, side = 0): void {
  const v0 = s.count, c = far(), one = side !== 0, path = curve([[0, 0.285, -0.430], [0, 0.300, -0.600], [0, 0.370, -0.790], [0, 0.500, -0.940], [0.01, 0.610, -1.040], [0.03, 0.650, -1.220]]), w = prof([[0, 0.045], [0.16, 0.098], [0.40, 0.150], [0.58, 0.138], [0.78, 0.078], [1, 0.0]]), K = one ? 0.80 : 1, bone = (z: number, y: number): [number, number, number] => { if (one) return [b, b, 0]; const t = -z + y * 0.35; return t < 0.84 ? [8, 9, ss(0.64, 0.84, t)] : [9, 10, ss(0.92, 1.14, t)]; };
  const tone = (q: number): Col => mixc(GLOOM.night, GLOOM.edge, ss(0.18, 0.72, q)); s.loft({ path, sec: (t) => { const q = w(t) * K; return [q, q * 0.92]; }, n: c ? -5 : 8, m: one ? (c ? -4 : 7) : c ? -6 : 11, ts: 'lin' }, { ...k, col: one ? (p) => tone(p.v * 1.15) : (p) => tone(p.v), col2: one ? k.col2 : GLOOM.lilac, uv: (p) => (one ? [p.u, p.v] : [p.v * 0.68, 0]), bone: (p) => bone(p.z, p.y) });
  const near = (): void => { for (let i = v0; i < s.count; i++) s.pos[i * 3 + 2] = ROOT + (s.pos[i * 3 + 2] - ROOT) * SHORT; }; if (one) { if (!c) for (const [x, y, z, dx, l] of [[0.05 * side, 0.45, -0.84, 0.75, 0.26], [-0.04 * side, 0.52, -0.94, -0.60, 0.22]] as const) s.loft({ path: curve([[x, y, z], [x + dx * l * 0.4 * side, y + 0.02, z - l * 0.45], [x + dx * l * 0.8 * side, y + 0.11, z - l * 0.75]]), sec: (t) => { const q = 0.055 * (1 - t) * (0.6 + t); return [q, q * 0.6]; }, n: 4, m: 3, ts: 'lin' }, { ...k, col: GLOOM.edge, bone: b }); return near(); }
  for (const [x, y, z, dx, dy, dz, l, q] of [[0.09, 0.36, -0.72, 0.75, 0.10, -0.70, 0.30, 0.070], [-0.10, 0.34, -0.70, -0.80, 0.05, -0.65, 0.26, 0.066], [0.02, 0.44, -0.78, 0.10, 0.95, -0.35, 0.24, 0.062], [0.07, 0.53, -0.97, 0.60, 0.20, -0.95, 0.30, 0.060], [-0.06, 0.58, -0.99, -0.35, 0.95, -0.55, 0.24, 0.054]] as const) // tongues
    wisp(s, [[x * 0.4, y, z], [x + dx * l * 0.4, y + dy * l * 0.35, z + dz * l * 0.4], [x + dx * l * 0.8, y + dy * l * 0.8 + 0.02, z + dz * l * 0.8], [x + dx * l * 0.85, y + dy * l + 0.09, z + dz * l]], q, () => bone(z, y), { root: tone(0.55), n: c ? -3 : 4, m: c ? -2 : 4 });
  for (const [x, y, z, q] of [[0.07, 0.74, -1.30, 0.040], [-0.05, 0.85, -1.18, 0.028]] as const) s.ball([x, y, z], [q, q, q * 1.3], { col: GLOOM.lilac, bone: 10 }, -4, -3);
  near();
}
/** It comes apart like smoke that somebody walked through. The eyes stay a moment longer, surprised. */
function dissolve(r: Rig, v: PestView, legs: Peg[]): void {
  const t = clamp01(v.death / 0.24), k = ease(t * 1.3), d = v.deathDir; v.eyes = 0; v.blink = 0; v.angry = 0; v.pupil = 0.7; r.joint(1, 0, 0, 0.20, 0.10, -0.3 * k, 0.5 * k * d, 0.3 * k * d, 0, 0.10 * k, -0.10 * k, lerp(1, 0.55, k), lerp(1, 0.30, k), lerp(1, 0.62, k)); r.joint(2, 1, 0, 0.30, 0.05, 0, 0.5 * k * d, 0); r.joint(3, 2, 0, 0.30, -0.17, 0, -0.8 * k * d, 0);
  r.joint(4, 0, 0, 0.37, 0.30, -0.25 * k, 0, 0.2 * k * d, 0, 0.10 * k, 0, lerp(1, 0.30, k), lerp(1, 0.25, k), lerp(1, 0.40, k)); const e = 1 + 0.25 * Math.sin(Math.PI * Math.min(1, t * 1.4)); r.joint(5, 0, 0, EYE0[1], EYE0[2], -0.15, 0, 0.12 * d * k, 0, 0.16 * k, 0.02, e, e * (1 - 0.85 * ease((t - 0.75) / 0.25)), e);
  for (const q of [1, -1]) { const E = EARS[q > 0 ? 0 : 1]; r.joint(q > 0 ? 6 : 7, 0, E[0], E[1], E[2], 0.9 * k, q * 0.6 * k, -q * 0.7 * k, q * 0.06 * k, 0.16 * k, -0.05 * k, 1 + 0.2 * k); r.joint(q > 0 ? 15 : 16, 0, 0, 0.285, -0.44, 0.5 * k, q * (0.5 + 0.8 * k), 0, 0, 0.16 * k, 0, 1 + 0.25 * k); }
  r.joint(8, 0, 0, 0.285, -0.44, 0.35 * k, -0.5 * k * d, 0, 0, 0.14 * k, 0.08 * k, 1 + 0.30 * k); r.joint(9, 8, 0, 0.33, along(-0.68), 0.4 * k, 0.9 * k * d, 0, 0, 0.05 * k, 0, 1 + 0.15 * k); r.joint(10, 9, 0, 0.45, along(-0.92), 0.6 * k, 1.1 * k * d, 0, 0, 0.08 * k, 0, 1 + 0.10 * k);
  for (const l of legs) { const F = l.d.foot; r.pt(0, F[0] * (1 + 0.5 * k), F[1] + 0.16 * k, F[2] * (1 + 0.2 * k)); r.peg(l, l.d.hip[2] > 0 ? 1 : 3, r.px, r.py, r.pz, v.scale * (1 - 0.7 * k)); }
}
