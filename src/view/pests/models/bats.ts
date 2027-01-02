/** BAT: a fist of fluff with two ears too many and a splinter of the moon on its back. Comes by the dozen. From above it is a W with two points in front; six bones, and few enough triangles for a whole sky of them. */
import { clamp01, lerp } from '@/core/math';
import { chomp, cycle, ease, flinch, fract, popping, pulse } from '../anim';
import { fade, SKY } from '../kit';
import { DETAIL, far, hex, mixc, PAT, prof, Sculpt, ss, vec, type BoneW, type Skin, type V3 } from '../sculpt';
import type { PestModel, PestView } from '../types';
import { crown, mouth, onHead } from './parts';

const BODY = 1, ARM_L = 2, FORE_L = 3, ARM_R = 4, FORE_R = 5;
/** the wing, left side, lying flat: shoulder, the corner of the W, three finger tips from the front inwards, and where the skin is sewn to the back */
const ROOT: V3 = [0.110, 0.030, 0.015], BEND: V3 = [0.335, 0.075, 0.190], TIPS: V3[] = [[0.755, 0.040, -0.135], [0.560, 0.020, -0.370], [0.290, 0.010, -0.395]], HIP: V3 = [0.045, -0.010, -0.170];
/** one beat: 0 = top of the stroke. The fore wing comes a third of the way behind and folds on the way up */
const UP = cycle([[0, 1], [0.16, 0.70], [0.36, -0.55], [0.52, -1], [0.66, -0.65], [0.84, 0.45]]), FOLD = cycle([[0, 0.15], [0.20, -0.10], [0.45, 0], [0.62, 0.75], [0.78, 1], [0.92, 0.55]]);
/** four beats, then it lets itself fall for a moment. Seconds per round, and the share of it that is beating */
export const BAT_ROUND = 0.9; const BEATING = 0.667;

export function bats(): PestModel {
  const s = new Sculpt(), plum = hex('#6a35c8'), deep = hex('#331a86'), lilac = hex('#a877f0'), rose = hex('#ff5f9e'), wine = hex('#8a1fa8'), moon = hex('#ffe27a'), ivory = SKY.bone, C: V3 = [0, 0.020, 0.010], R: V3 = [0.168, 0.158, 0.165], lo = far();
  s.ball(C, R, { col: fade(deep, plum, -0.10, 0.13), bone: BODY }, lo ? -7 : 12, lo ? -4 : 7, (_t, _a, p) => (p[1] < C[1] ? 0.014 * Math.abs(p[0]) / 0.16 : 0));
  // the moon on its back: what one sees of it from above
  { const axis = vec.norm([0, 0.80, -0.52]), X: V3 = [1, 0, 0], Y = vec.cross(axis, X); const f = (u: number, v: number): V3 => { const a = (u - 0.5) * 4.7 - 0.85, w = 0.36 * Math.cos((u - 0.5) * 3.05), q = 0.60 - v * w, k = Math.sin(q), c = Math.cos(q), x = -Math.cos(a) * k, y = Math.sin(a) * k, d: V3 = [0, 1, 2].map((i) => axis[i] * c + (X[i] * y + Y[i] * x)) as V3; return [C[0] + d[0] * (R[0] + 0.012), C[1] + d[1] * (R[1] + 0.012), C[2] + d[2] * (R[2] + 0.012)]; }; s.film(f, lo ? -4 : DETAIL.q > 1.3 ? -14 : -8, -1, { col: moon, pat: PAT.glow, bone: BODY }); }
  const near = DETAIL.q > 1.3, leaf = prof([[0, 0.060], [0.333, 0.098], [0.667, 0.066], [1, 0.004]]);
  for (const d of [1, -1]) {
    { const h = onHead(C, R, 0.47 * d, 0.16, 0.93); s.lens(h.p, [0.066, 0.070, 0.030], h.yaw, h.pitch + 0.10, { col: hex('#ffe640'), col2: deep, pat: PAT.slit, gloss: 0.66 * d, bone: BODY }, lo ? -7 : 11, lo ? 1 : 2); }
    // ears: half as long again as the whole animal, rosy inside, and never both the same way
    const A: V3 = [0.088 * d, 0.115, 0.000], M: V3 = [0.170 * d, 0.290, -0.010], E: V3 = [0.285 * d, 0.445, -0.060], ear: Skin = { col: fade(plum, deep, 0.15, 0.42), bone: BODY };
    s.loft({ path: [A, M, E], up: [0, 0, 1], sec: (t) => { const k = leaf(t); return [k, 0.012, 0.030]; }, n: lo ? -3 : near ? -8 : -4, m: lo ? -2 : near ? -9 : -3, ts: 'lin' }, ear);
    if (near) { const at = (t: number): V3 => [0, 1, 2].map((i) => A[i] + (4 * M[i] - 3 * A[i] - E[i]) * t + (2 * A[i] - 4 * M[i] + 2 * E[i]) * t * t) as V3; s.film((u, v) => { const t = 0.05 + 0.86 * v, c = at(t), w = (u - 0.5) * 1.5 * leaf(t); return [c[0] + w * 0.91 * d, c[1] - w * 0.40, c[2] + 0.036 - 0.05 * w * w - 0.012 * v]; }, -4, -8, { col: (p) => mixc(wine, rose, ss(0, 0.5, p.v)), bone: BODY }, d < 0); } else s.facets([[A[0] - 0.030 * d, A[1] + 0.015, 0.046], [A[0] + 0.050 * d, A[1] + 0.005, 0.044], [M[0] + 0.066 * d, M[1] - 0.030, 0.034], [E[0] - 0.012 * d, E[1] - 0.030, -0.030], [M[0] - 0.070 * d, M[1] + 0.020, 0.034]], d > 0 ? [[0, 1, 2, 3, 4]] : [[4, 3, 2, 1, 0]], [0, 0, 0.5, 1, 0.5], { col: (p) => fade(wine, rose, 0, 0.5)({ ...p, y: p.v }), bone: BODY });
    wing(s, d, { plum, deep, wine, rose, ivory });
  }
  mouth(s, C, R, { pitch: -0.42, r: [0.090, 0.066], skin: deep, fang: 1, bone: BODY, sink: 1.0 });
  // a bib of light fur, and a tuft between the ears that will not lie down
  if (!lo) for (const [x, y, z, l] of [[0, -0.088, 0.112, 0.125], [0.070, -0.070, 0.108, 0.100], [-0.070, -0.070, 0.108, 0.100]] as [number, number, number, number][]) s.tuft([x, y, z], [x * 3.4, -0.90, 0.30], l, 0.062, [x, -0.3, 1], { col: lilac, col2: hex('#e9d4ff'), bone: BODY }, { flat: 0.42, bend: [x * 2, 0, -0.35] });
  if (!lo) s.tuft([0.01, 0.160, 0.030], [0.25, 1, -0.45], 0.125, 0.034, [0, 1, 0.2], { col: plum, col2: lilac, bone: BODY }, { bend: [0.1, 0, -0.4] });
  crown(s, [0, 0.200, 0.00], 0.120, BODY);
  return {
    type: 'bats', bones: 6, body: s.build(), top: 0.44, head: [BODY, 0, 0.30, 0.04], foot: [0.42, 0.30], dieDur: 0.24, dust: '#ff9cc4', dust2: '#8a5cf0', half: 0.34, flying: true,
    pose(r, v) {
      const t = v.clock, sd = v.seed * 6.28318, p = fract(t / BAT_ROUND + v.seed), on = p < BEATING, q = on ? p / BEATING : (p - BEATING) / (1 - BEATING), ph = on ? q * 4 : 0, glide = on ? 0 : Math.sin(Math.PI * q), sl = v.sleep, s1 = chomp(v) * v.attack, f = Math.max(0, flinch(v)), dead = v.death >= 0, d = dead ? clamp01(v.death / 0.24) : 0, lift = on ? -UP(ph) : -1, born = ease(clamp01(v.age / 0.5));
      // it climbs in jerks while it beats, and drops while it rests
      const y = (on ? lerp(-0.085, 0.085, q) : lerp(0.085, -0.085, ease(q))) * (1 - sl) + lift * 0.030 * (1 - sl) + Math.sin(t * 2.3 + sd) * 0.045 - 0.30 * s1 * (s1 > 0 ? 1 : 0.45) - 0.10 * f + clear(v, 0.32), side = Math.sin(t * 3.491 + sd * 2) * 0.05, big = 1 + 0.26 * v.elite;
      const pitch = lerp(-0.04, 0.14, v.run) + 0.16 * (on ? 0 : Math.sin(q * 3.14159)) + (s1 > 0 ? 0.65 : 0.35) * s1 - 0.5 * f + Math.PI * ease(sl), roll = v.roll * 1.35 - side * 3.2 + Math.sin(t * 9) * 0.4 * v.stun + 0.5 * f * v.deathDir + 6.28318 * ease(d) * v.deathDir, yaw = Math.sin(t * 1.745 + sd) * 0.14 * (1 - sl) + Math.sin(t * 4) * 0.7 * v.confuse; let sx = 1, sy = 1, up = 0; if (dead) { const k = popping(v.death); sx = k.sx; sy = k.sy; up = k.y * 0.5; }
      r.root(0, v.x, v.y, v.z, v.yaw, 0, 0, v.scale * (0.4 + 0.6 * born)); r.joint(BODY, 0, 0, 0, 0, pitch, yaw, roll, side, y + up, 0.14 * s1, sx * big, sy * big, sx * big);
      const u = on ? UP(ph) : lerp(1, 0.34, pulse(q)), fo = on ? FOLD(ph) : lerp(0.15, -0.12, pulse(q)), u2 = on ? UP(ph - 0.13) : u, amp = (0.80 + 0.15 * v.attack) * (1 - 0.3 * v.stun), tw = on ? (u - UP(ph - 0.1)) * 0.45 : 0, k = 1 - sl;
      for (const g of [1, -1]) { const a = g > 0 ? ARM_L : ARM_R, e = 1 - g * v.turn * 0.04, shut = Math.max(sl, 0.55 * d, 0.35 * f); // asleep it hangs head down in the air, rolled up in its own wings
        r.joint(a, BODY, ROOT[0] * g, ROOT[1], ROOT[2], tw * k, g * (0.20 * fo * k - 0.25 * sl), g * ((0.16 + amp * u * e) * k - 1.05 * shut)); r.joint(a + 1, a, BEND[0] * g, BEND[1], BEND[2], tw * 0.5 * k, g * (0.70 * fo * k + 0.55 * shut), g * ((amp * 0.62 * u2 - 0.42 * Math.max(0, fo)) * k - 1.25 * shut)); }
      v.mouth = Math.max(v.mouth, sl > 0.5 || dead ? 0 : 0.25 + 0.55 * pulse(fract(t * 1.111 + v.seed * 5) * 2.2)); // it finds its way by shouting
    },
  };
}
/** Two joints and three fingers. Every rib hangs on one bone, so the skin never tears: the fore wing carries the fingers, the last one is shared with the arm. */
function wing(s: Sculpt, d: number, c: { plum: V3; deep: V3; wine: V3; rose: V3; ivory: V3 }): void {
  const lo = far(), A = d > 0 ? ARM_L : ARM_R, F = A + 1, m = (p: V3): V3 => [p[0] * d, p[1], p[2]], mix = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], root = m(ROOT), bend = m(BEND);
  const rib = (i: number, t: number): V3 => { if (i === 3) return mix(root, m(HIP), t); const p = mix(bend, m(TIPS[i]), t), b = [0.060, 0.034, 0.016][i] * 4 * t * (1 - t); return [p[0] + d * b * 0.55, p[1] + b * 0.20, p[2] + b]; }, B: BoneW[] = [[F, F, 0], [F, F, 0], [F, A, 0.45], [A, BODY, 0]];
  for (let i = 0; i < 3; i++) {
    const cut = [0.30, 0.26, 0.20][i], f = (u: number, v: number): V3 => { const t = v * (1 - cut * Math.sin(Math.PI * u)), p = mix(rib(i, t), rib(i + 1, t), u); p[1] -= 0.030 * Math.sin(Math.PI * u) * Math.sin(Math.PI * (0.2 + 0.7 * v)); return p; };
    const bone = (p: { u: number; v: number }): BoneW => (i < 1 ? B[0] : i === 1 ? [F, A, 0.45 * p.u * ss(0, 0.4, p.v)] : p.u < 0.5 ? [F, A, lerp(0.45 * ss(0, 0.4, p.v), 1, p.u * 2)] : [A, BODY, (p.u * 2 - 1) * ss(0, 0.5, p.v)]), skin: Skin = { col: c.wine, col2: c.rose, pat: PAT.membrane, a2: 0.9, bone }, nu = lo ? -2 : DETAIL.q > 1.3 ? -6 : -3, nv = lo ? -1 : DETAIL.q > 1.3 ? -5 : -2;
    s.film(f, nu, nv, skin, d < 0); s.film(f, nu, nv, { ...skin, shade: 0.82 }, d > 0);
  }
  const fine = DETAIL.q > 1.3, n = fine ? -6 : -3, bar = (a: V3[] | ((t: number) => V3), r0: number, r1: number, bone: number | BoneW, k: number): void => { s.loft({ path: a, sec: (t) => { const q = lerp(r0, r1, t); return [q, q]; }, n, m: fine ? -6 : lo ? -1 : -k, ts: 'lin', up: [0, 1, 0] }, { col: fade(c.plum, c.deep, 0.1, 0.5, 0), bone: typeof bone === 'number' ? bone : (p) => (p.v < 0.05 ? [F, F, 0] : bone) }); };
  bar([root, bend], 0.040, 0.030, A, 1); bar((t) => rib(0, t * 1.02), 0.030, 0.006, F, 3); bar((t) => rib(1, t * 1.02), 0.018, 0.005, F, 2); if (!lo) bar((t) => rib(2, t), 0.016, 0.005, [F, A, 0.45], 1);
  if (!lo) s.loft({ path: [[bend[0], bend[1] + 0.010, bend[2] + 0.010], [bend[0] + 0.022 * d, bend[1] + 0.052, bend[2] + 0.085]], sec: (t) => { const q = 0.022 * (1 - t) + 0.001; return [q, q]; }, n: fine ? -5 : -3, m: -1, ts: 'lin' }, { col: c.ivory, bone: F });
}

/** How far a flyer has to rise (in units of the model) so that what hangs under it, `hang` deep, stays out of the grass and the water when the game brings it down low. Pictures and baked clips have no height: nothing happens there. */
export const clear = (v: PestView, hang: number): number => (v.alt > 0.02 ? Math.max(0, hang - v.alt / v.scale) : 0);
