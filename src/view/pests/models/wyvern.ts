/**
 * WYVERN: somebody put armour on it once and it has kept it. Heavy wings, long neck, a cold light in the throat.
 *
 *   windup   hangs in the air, neck drawn back in an S, wings wide, the throat lights up
 *   dive     wings in, legs first; and as soon as it is down (the same act, `alt` tells), it stands over its catch: wings spread like a tent, belly to everybody, and hisses
 *   death    the wings close over it and it comes down like an umbrella somebody has let go of
 */
import { clamp01, lerp } from '@/core/math';
import { belly, chain } from '../chain';
import { backRow, dragonHead, type DragonHead } from '../dragon';
import { cycle, ease, flinch, fract, pulse } from '../anim';
import { collar, crystal, horn, SKIN, SKY } from '../kit';
import type { Rig } from '../rig';
import { far, hex, mixc, PAT, prof, Sculpt, ss, vec, type BoneW, type Col, type Pt, type Skin, type V3 } from '../sculpt';
import type { PestModel } from '../types';
import { wing, wingSkin, type Flap, type Wing, type WingLook } from '../wings';
import { clear } from './bats';
import { royal } from './goblins';
import { crown } from './parts';

const BODY = 1, HIPS = 2, NECK = 3, HEAD = 7, JAW = 8, TAIL = 9, LEG = 14, WING = 18;
const REAR = cycle([[0.02, 0], [0.22, 0.75], [0.44, 1], [0.52, -1], [0.72, -0.9], [0.90, -0.1]]); // neck drawn back, strike, breath, recover
/** one deep beat and then a long glide: seconds per round, the same as its clip in the Night Horde */
export const WYVERN_ROUND = 1.36;
export function wyvern(): PestModel {
  const s = new Sculpt(), lo = far(), night = hex('#1a1f5c'), blue = hex('#2a4aa8'), pale = hex('#c9f2ff'), line = hex('#5fa6dc'), violet = hex('#3d2490'), rose = hex('#ff5a8c'), ivory = hex('#fff3dc'), gold = SKY.gold, under = hex('#5a4a94');
  const W = wing({ root: [0.25, 0.20, 0.20], elbow: [0.72, 0.30, -0.10], wrist: [1.30, 0.33, 0.30], tips: [[2.50, 0.22, -0.12], [2.10, 0.16, -0.98], [1.38, 0.10, -1.36]], heel: [0.70, 0.08, -1.16], hip: [0.13, 0.03, -0.66], bow: 0.12 }, WING);
  const hide = (y0: number, y1: number) => (p: Pt): V3 => mixc(night, blue, ss(y0, y1, p.y));
  // barrel of a chest, thin waist
  const tp = (t: number): V3 => [0, 0.03 + 0.03 * Math.sin(t * 3), lerp(0.56, -0.74, t)], ts = (t: number): [number, number, number] => { const q = prof([[0, 0.13], [0.10, 0.275], [0.30, 0.350], [0.58, 0.245], [0.80, 0.190], [1, 0.12]])(t); return [q, q * 0.92, q * prof([[0, 1.0], [0.3, 1.30], [0.65, 0.95], [1, 0.95]])(t)]; };
  const tb = (p: { z: number }): [number, number, number] => [BODY, HIPS, ss(-0.05, -0.45, p.z)];
  s.loft({ path: tp, sec: ts, n: lo ? -6 : 10, m: lo ? -5 : 8, ts: 'lin' }, { col: hide(-0.28, 0.16), bone: tb }); belly(s, tp, ts, { from: 0.06, to: 0.92, wide: 0.95, bands: 6, col: pale, line, bone: (p) => tb(p), nv: lo ? -4 : 7, nu: lo ? -2 : 4 });
  // neck: a swan that bites
  const N = chain([[0, 0.06, 0.32], [0, 0.22, 0.68], [0, 0.46, 0.84], [0, 0.66, 0.98], [0, 0.69, 1.24]], NECK, 4, BODY), ns = (t: number): [number, number, number] => { const q = prof([[0, 0.275], [0.20, 0.220], [0.50, 0.152], [0.82, 0.126], [1, 0.145]])(t); return [q, q * 1.05, q * 1.05]; };
  s.loft({ path: N.path, sec: ns, n: lo ? -5 : 8, m: lo ? -5 : 9, ts: 'lin' }, { col: hide(0.0, 0.9), bone: N.bone });
  if (!lo) collar(s, [0, 0.060, 0.405], [0, 0.30, 1], 0.292, 0.318, 0.022, SKIN.gold(), NECK, { n: 10, tall: 1.5 });
  belly(s, N.path, ns, { from: 0.06, to: 0.97, wide: 0.95, bands: 8, col: pale, line, bone: N.bone as never, nv: lo ? -5 : 10, nu: lo ? -2 : 4, skin: { pat: PAT.lit, col: pale, col2: SKY.ice, a2: 0.60, uv: (p) => [p.v * 8, (1 - Math.abs(p.u - 0.5) * 1.5) * ss(1, 0.86, p.v)] } }); // the windows go out before they reach the jaw
  const Q: V3 = [0, 0.69, 1.22], look: DragonHead = { at: Q, k: 1.52, head: HEAD, jaw: JAW, lo: night, hi: blue, pale, ivory, frill: violet, frill2: rose, eye: hex('#8ffaff'), light: SKY.ice, rim: gold, under }, H = lo ? farHead(s, look) : dragonHead(s, look);
  // tail, and then ONE row of armour from the neck to the end of it: every plate lies over the next
  const T = chain([[0, 0.055, -0.62], [0, 0.050, -1.00], [0, -0.060, -1.45], [0, -0.060, -1.95], [0, 0.090, -2.42]], TAIL, 5, HIPS), tsec = (t: number): [number, number, number] => { const q = prof([[0, 0.175], [0.3, 0.118], [0.65, 0.068], [0.92, 0.030], [1, 0.010]])(t); return [q, q * 1.05, q * 1.05]; };
  s.loft({ path: T.path, sec: tsec, n: lo ? -4 : 6, m: lo ? -6 : 10, ts: 'lin' }, { col: (p) => mixc(hide(-0.12, 0.12)(p), violet, ss(-1.2, -2.3, p.z)), bone: T.bone }); if (!lo) belly(s, T.path, tsec, { from: 0.02, to: 0.75, wide: 0.9, bands: 9, col: pale, line, bone: T.bone as never, nv: 7, nu: 2 });
  const coat = { col: ivory, rim: gold, under };
  if (lo) { ridge(s, N.path, ns, [[0.93, 0.34, 0.118], [0.70, 0.40, 0.145], [0.40, 0.44, 0.200]], -1, ivory, N.bone as never); ridge(s, tp, ts, [[0.18, 0.50, 0.290], [0.50, 0.50, 0.250]], 1, ivory, (p) => tb(p)); ridge(s, T.path, tsec, [[0.00, 0.50, 0.185], [0.22, 0.46, 0.140], [0.44, 0.42, 0.098], [0.64, 0.36, 0.064]], 1, ivory, T.bone as never); } else {
    backRow(s, N.path, ns, [[0.93, 0.34, 0.118], [0.73, 0.38, 0.140], [0.51, 0.44, 0.180], [0.27, 0.30, 0.240]], { ...coat, bone: N.bone as never, back: -1 });
  backRow(s, tp, ts, [[0.23, 0.48, 0.285], [0.45, 0.44, 0.260], [0.66, 0.42, 0.222]], { ...coat, bone: (p) => tb(p) }); backRow(s, T.path, tsec, [[0.02, 0.48, 0.180], [0.18, 0.46, 0.145], [0.35, 0.44, 0.112], [0.51, 0.40, 0.084], [0.66, 0.34, 0.062], [0.79, 0.26, 0.044]], { ...coat, bone: T.bone as never }); }
  // the light it carries: in the throat, and one blade at the end of the tail. Nowhere else
  const e = T.path(0.97); crystal(s, [e[0], e[1], e[2] + 0.06], [0, 0.30, -1], 0.50, 0.095, SKIN.ice(0.7), T.last, { flat: 0.38, cut: 0.45, sides: lo ? 4 : 6 }); if (!lo) for (const d of [1, -1]) crystal(s, [e[0], e[1], e[2] + 0.10], [0.75 * d, 0.25, -0.8], 0.28, 0.055, SKIN.ice(0.7), T.last, { flat: 0.5 });
  for (const d of [1, -1]) {
    const L = LEG + (d > 0 ? 0 : 2); s.limb([0.135 * d, -0.030, -0.42], [0.235 * d, -0.330, -0.24], 0.185, 0.085, { col: hide(-0.4, 0.05), bone: (p) => [HIPS, L, ss(0.0, 0.25, p.v)] }, { n: lo ? -5 : 7, m: lo ? -2 : 5, belly: 0.03 }); s.limb([0.235 * d, -0.330, -0.24], [0.225 * d, -0.480, -0.52], 0.070, 0.038, { col: blue, bone: L + 1 }, { n: lo ? -4 : 6, m: lo ? -1 : 4 }); s.limb([0.225 * d, -0.480, -0.52], [0.225 * d, -0.620, -0.45], 0.040, 0.044, { col: night, bone: L + 1 }, { n: lo ? -3 : 5, m: lo ? -1 : 3 });
    for (const [x, z, l] of lo ? [[0, 0.11, 0.13]] : [[-0.05, 0.10, 0.13], [0, 0.13, 0.15], [0.05, 0.10, 0.13], [0, -0.07, 0.10]]) horn(s, [[0.225 * d + x * 0.5, -0.610, -0.45 + z * 0.15], [0.225 * d + x * 1.2, -0.640, -0.45 + z * 0.8], [0.225 * d + x * 1.5, -0.640 - l * 0.75, -0.45 + z * 1.15]], lo ? 0.06 : 0.032, { col: ivory }, L + 1, { n: -3, m: -1, pow: 0.6 });
  }
  (lo ? lightWing : wingSkin)(s, W, { r: [0.125, 0.082, 0.068, 0.038, 0.011], bone: { col: (p) => mixc(blue, violet, ss(0.4, 1.9, Math.abs(p.x))) }, skin: { col: violet, col2: rose, pat: PAT.membrane, a2: 0.85 }, body: HIPS, scallop: 0.17, sag: 0.10, nu: 4, nv: 3, claw: { col: ivory }, n: 6 });
  // the crowned one: a collar with thorns that it has earned, and the marks of everybody who tried
  { const C: V3 = [0, 0.105, 0.470], A: V3 = [0, 0.42, 0.90], g = royal(hex('#f0a41c'), hex('#fff0b0')); collar(s, C, A, 0.285, 0.310, 0.045, g, NECK, { n: lo ? -6 : 10, tall: 1.9 }); if (!lo) for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.28318 + 0.63, x = Math.sin(a), y = Math.cos(a), c: V3 = [x * 0.31, C[1] + y * 0.31, C[2] - y * 0.13]; horn(s, [c, [c[0] + x * 0.17, c[1] + y * 0.17, c[2] - y * 0.06]], 0.050, g, NECK, { n: -4, m: -1, pow: 1 }); }
    const mark = royal(hex('#ffc9d2'), hex('#ffc9d2')), cut = (a: V3, b: V3, n: V3, w: number, bone: number): void => { const q = Math.hypot(...n), N = n.map((x) => (x / q) * 0.012) as V3, M: V3 = [(a[0] + b[0]) / 2 + N[0], (a[1] + b[1]) / 2 + N[1], (a[2] + b[2]) / 2 + N[2]], D = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], X = [D[1] * n[2] - D[2] * n[1], D[2] * n[0] - D[0] * n[2], D[0] * n[1] - D[1] * n[0]], l = Math.hypot(...X) || 1, o = X.map((x) => (x / l) * w); s.facets([a, [M[0] + o[0], M[1] + o[1], M[2] + o[2]], b, [M[0] - o[0], M[1] - o[1], M[2] - o[2]]].map((p, i) => (i % 2 ? p : [p[0] + N[0], p[1] + N[1], p[2] + N[2]])) as V3[], [[0, 1, 2], [0, 2, 3], [2, 1, 0], [3, 2, 0]], [0, 0.5, 1, 0.5], { ...mark, bone }); };
    for (const [x, z, k] of [[0.345, 0.20, 1], [0.352, 0.08, 1.25], [0.338, -0.04, 0.9]] as const) for (const d of lo ? [] : [1, -1]) cut([x * 0.86 * d, 0.20, z + 0.07], [x * d, 0.03 - 0.06 * k, z - 0.07 * k], [d, 0.35, 0], 0.022, BODY); }
  crown(s, [0, H.top[1] + 0.10, H.top[2] - 0.05], 0.20, HEAD); const jaw = H.hinge;
  return {
    type: 'wyvern' as never, bones: WING + W.bones, body: s.build(), top: 1.75, head: [HEAD, 0, 1.15, 1.45], foot: [1.5, 1.2], dieDur: 1.0, dust: '#bff4ff', dust2: '#7a5cff', half: 1.6, flying: true,
    pose(r, v) {
      const t = v.clock, sd = v.seed, TAU = 6.28318, run = v.run, born = ease(clamp01(v.age / 0.6)), f = Math.max(0, flinch(v)), sl = v.sleep, A = v.act, ew = v.actW, dead = v.death >= 0, D = dead ? v.death : 0;
      const wind = A === 'windup' || A === 'roar' ? ew * ease(v.actP * 2.6 + (A === 'roar' ? 1 : 0)) : 0, goes = A === 'dive' || A === 'charge' ? ew : 0, low = !dead && v.alt > 0.02 ? ss(1.15, 0.62, v.alt) : 0, down = Math.max(A === 'sit' as string ? ew : 0, low * (A === 'dive' ? ew : 1 - goes)), dive = goes * (1 - down);
      // beats: a deep one, and then it lies on the air for as long again. When it hangs in one place it has to work
      const c = fract(t / WYVERN_ROUND + sd), still = Math.max(1 - run, wind), one = c < 0.58 ? c / 0.58 : 0, glide = (c < 0.58 ? 0 : pulse((c - 0.58) / 0.42)) * (1 - still), two = fract(c * 2), ph = lerp(one, two, still > 0.5 ? 1 : 0), blend = Math.abs(still - 0.5) * 2, a = REAR(t * 0.55 + sd) * v.attack, back = Math.max(0, a, 0.9 * wind), hit = Math.max(0, -a), lift = W.lift(ph) * lerp(0.3, 1, blend) * (1 - glide) * (1 - dive) * (1 - down) * (dead ? 0 : 1), hiss = down * (0.5 + 0.5 * Math.sin(t * 7.4 + sd * 9)), shut = dead ? ease(D / 0.20) : 0, drop = dead ? clamp01((D - 0.10) / 0.62) : 0, thud = dead ? pulse((D - 0.72) / 0.22) : 0;
      // the wings carry it: every beat throws the body up, and it sinks between them
      let y = lift * 0.17 * (1 - 0.6 * sl) + Math.sin(t * 0.9 + sd * 9) * 0.05 * (1 - down) + 0.22 * back - 0.16 * hit - 0.06 * glide + clear(v, 0.72 + 0.22 * hit) * (1 - down); const pitch = lerp(lerp(-0.20, -0.05, run) - 0.22 * back + 0.10 * hit - lift * 0.05 - 0.18 * f - 0.42 * dive, -0.66 + 0.04 * hiss, down) + 1.28 * shut, roll = (v.roll - v.turn * 0.18 + Math.sin(t * 0.7 + sd * 5) * 0.05) * (1 - down) * (1 - shut) + 0.16 * f * v.deathDir + Math.sin(t * 6) * 0.10 * v.stun + 0.25 * v.deathDir * Math.sin(D * 9) * shut, yaw = Math.sin(t * 0.6 + sd * 3) * 0.06 + Math.sin(t * 3) * 0.3 * v.confuse + 0.22 * Math.sin(t * 1.9 + sd) * down + v.deathDir * 3.6 * drop * drop;
      if (dead) y += 0.18 * pulse(D / 0.3) - (v.y > -50 ? Math.max(0, v.alt / v.scale + clear(v, 0.72) - 0.15) : 1) * drop * drop;
      r.root(0, v.x, v.y, v.z, v.yaw, 0, 0, v.scale * (0.5 + 0.5 * born));
      const legs = (q: number): void => { r.joint(BODY, 0, 0, 0, 0, pitch, yaw, roll, 0, q, -0.14 * back + 0.20 * hit - 0.32 * (1 - run) * (1 - down) * (1 - hit), 1 + 0.22 * thud + 0.03 * hiss, 1 - 0.30 * thud, 1 + 0.22 * thud); r.joint(HIPS, BODY, 0, 0.03, -0.18, 0.12 + 0.20 * (1 - run) * (1 - down) + lift * 0.07 - 0.12 * back + 0.10 * down, -0.05 * v.turn, 0);
        for (const d of [1, -1]) { const L = LEG + (d > 0 ? 0 : 2), g = pulse((t * 0.31 + sd + d * 0.13) % 1) * 0.22 * (1 - down) * (1 - dive); r.joint(L, HIPS, 0.135 * d, -0.03, -0.42, lerp(0.10, 0.62, run * (1 - dive)) * (1 - down) - lift * 0.09 - 0.55 * hit - g - 0.50 * dive * ease(v.actP * 5) - 0.35 * wind + 0.44 * down + 0.5 * shut, 0, d * (0.05 + 0.2 * f + 0.22 * down)); r.joint(L + 1, L, 0.235 * d, -0.33, -0.24, lerp(-0.10, 0.45, run * (1 - dive)) * (1 - down) + lift * 0.10 - 0.3 * hit + g * 1.4 - 0.75 * dive * ease(v.actP * 5) + 0.10 * down + 0.6 * shut, 0, 0); } };
      legs(y); if (down > 0.01) { r.pt(LEG + 1, 0.235, -0.700, -0.40); const at = (r.py - v.y) / v.scale; y = lerp(y, y - at - v.alt / v.scale - 0.02, down); legs(y); } // it stands on what it stands on
      // the head stays where it is while the body heaves: the neck takes it up
      const look = Math.sin(t * 0.53 + sd * 7) * (1 - v.attack) * (1 - wind) * (1 - dive), nod = lift * 0.10, S = Math.max(back, 0.75 * down, (0.42 - 0.10 * run) * (1 - v.attack) * (1 - dive) * (1 - shut) * (1 - sl)); N.bend(r, (_i, k) => [(k < 0.4 ? -0.62 : 0.34) * S * (k < 0.4 ? 1 : 1.35) + 0.34 * hit * (1 - k * 0.5) + (k < 0.5 ? 1 : -1) * nod + 0.06 * run - 0.18 * dive * (1 - k) - (k < 0.5 ? 0.16 : -0.10) * f + 0.14 * sl + 0.55 * shut + 0.05 * hiss, (look * 0.13 + v.turn * 0.05 + Math.sin(t * 0.8 + k * 2 + sd) * 0.03) * (1 - shut) + 0.10 * Math.sin(t * 2.6 + k * 2) * down, 0]);
      const roar = Math.max(hit, 0.35 * back, 0.6 * f, down * (0.55 + 0.25 * hiss), 0.5 * dive, dead ? 0.8 * (1 - thud) : 0) + 0.03 * (1 + Math.sin(t * 1.3 + sd * 4)); r.joint(HEAD, N.last, 0, Q[1], Q[2], -pitch * (dead ? 0.1 : 0.9) + 0.42 * back - 0.62 * hit - nod * 0.3 - 0.30 * run * (1 - shut) * (1 - hit) + 0.25 * sl + 0.10 * down + 0.09 * Math.sin(t * 6) * v.stun, look * 0.16 + 0.25 * Math.sin(t * 1.9 + sd + 0.6) * down, -roll * 0.55 + look * 0.10 + 0.12 * Math.sin(t * 2.6) * down); r.joint(JAW, HEAD, jaw[0], jaw[1], jaw[2], 0.66 * roar + 0.02, 0, 0);
      T.bend(r, (_i, k) => { const q = t * 1.15 - k * 1.9 + sd * TAU; return [-(W.lift(ph - 0.10 - k * 0.22)) * 0.085 * (1 - down) * (1 - shut) * (1 - glide) + 0.05 * (1 - run) - 0.03 - 0.10 * back + (k < 0.5 ? 0.20 : 0.05) * down - 0.22 * dive * (1 - k) + 0.30 * shut, Math.sin(q) * (0.07 + 0.09 * k) * (1 + 0.6 * back + 1.4 * down) * (1 - shut) - v.turn * 0.07, 0]; });
      beat(r, W, BODY, ph, { amp: lerp((0.66 - 0.06 * run + 0.10 * v.attack) * lerp(0.35, 1, blend) * (1 - 0.35 * sl) * (1 - 0.80 * glide) * (1 - 0.30 * wind), 0.05, Math.max(down, dive, shut)), rise: lerp(0.13 + 0.06 * glide + 0.30 * back + 0.52 * dive, 0.50 + 0.05 * hiss, down) + 0.25 * wind, fold: 0.58 * (1 - glide) * (1 - down) * (1 - dive), twist: 0.35 * (1 - glide), lag: 0.085, tilt: -v.turn * 0.05, sweep: 0.15 * hit + 0.55 * dive - 0.30 * down - 0.25 * wind, shut: 0.22 * dive + shut }, -1.05 * wind + (0.16 + 0.06 * hiss) * down - 0.30 * dive, 0.50 * down);
      v.glow = Math.max(v.glow, wind, 0.6 * down); v.mouth = Math.max(v.mouth, roar);
    },
  };
}

const UP = cycle([[0.0, 1], [0.13, 0.80], [0.33, -0.25], [0.52, -1], [0.62, -0.82], [0.80, 0.25]]), FOLD = cycle([[0.0, 0.22], [0.16, 0.0], [0.44, 0.0], [0.60, 0.62], [0.76, 1], [0.90, 0.62]]);
/** `flap`, and two things more: `face` < 0 stands the wings up like a shield on a coat of arms (the skin turned to whoever is in front and below), `mantle` lets the fingers hang to the ground like a tent; and shut means shut: arm back, forearm forward, fingers along the tail, an umbrella */
function beat(r: Rig, W: Wing, parent: number, ph: number, o: Flap, face: number, mantle: number): void {
  const d = W.d, N = d.tips.length, lag = o.lag ?? 0.07, sh = o.shut ?? 0, k = 1 - sh, u0 = UP(ph), u1 = UP(ph - lag), u2 = UP(ph - lag * 2.1), fo = FOLD(ph) * (o.fold ?? 0.6) * k, f2 = FOLD(ph - lag) * (o.fold ?? 0.6) * k, tw = (u0 - UP(ph - 0.12)) * (o.twist ?? 0.5) * k, sw = (o.sweep ?? 0) * k;
  for (const q of [1, -1]) {
    const E = (p: V3): V3 => [p[0] * q, p[1], p[2]], R = E(d.root), L = E(d.elbow), H = E(d.wrist), a = o.amp * k * (1 + q * (o.tilt ?? 0));
    r.joint(W.arm(q), parent, R[0], R[1], R[2], tw - face * k, q * (0.34 * fo + 0.5 * sw + 0.70 * sh), q * ((o.rise ?? 0.15) * k + 0.10 * sh + a * u0 * 0.72)); r.joint(W.fore(q), W.arm(q), L[0], L[1], L[2], tw * 0.4, -q * (0.55 * fo - 0.35 * sw + 1.10 * sh), q * (a * 0.42 * u1 - 0.35 * fo - 0.10 * sh + 0.12 * Math.abs(face) * k));
    for (let i = 0; i < N; i++) { const e = i / Math.max(1, N - 1); r.joint(W.finger(q, i), W.fore(q), H[0], H[1], H[2], tw * 0.5 + 0.25 * mantle * e, q * (lerp(1.15, 0.30, e) * f2 + lerp(0.35, 0.1, e) * sw + lerp(1.60, 0.50, e) * sh), q * (a * 0.40 * u2 - 0.28 * f2 - (u2 - u1) * 0.5 * a - mantle * lerp(0.75, 0.25, e) * k)); }
  }
}
// ------------------------------------------------------------------ the same animal for the crowd: it is a finger high there, and there are two hundred of it
/** The wings of `wingSkin` at a sixth of the price: two films a panel, one thin bar a finger. Same bones, same outline. */
export function lightWing(s: Sculpt, W: Wing, o: WingLook): void {
  const d = W.d, N = d.tips.length, bow = d.bow ?? 0.10, mix = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  for (const q of [1, -1]) {
    const m = (p: V3): V3 => [p[0] * q, p[1], p[2]], root = m(d.root), elbow = m(d.elbow), wrist = m(d.wrist), A = W.arm(q), F = W.fore(q);
    const rib = (i: number, t: number): V3 => { if (i < N) { const e = m(d.tips[i]), p = mix(wrist, e, t), b = bow * Math.hypot(e[0] - wrist[0], e[2] - wrist[2]) * 4 * t * (1 - t), k = i / Math.max(1, N - 1); return [p[0] + q * b * 0.45 * k, p[1] + b * 0.25, p[2] + b * (1 - 0.6 * k)]; } return i === N ? mix(elbow, m(d.heel), t) : mix(root, m(d.hip), t); };
    for (let i = 0; i <= N; i++) {
      const sc = (o.scallop ?? 0.16) * (i === N ? 0.7 : 1), f = (u: number, v: number): V3 => mix(rib(i, v * (1 - sc * Math.sin(Math.PI * u))), rib(i + 1, v * (1 - sc * Math.sin(Math.PI * u))), u), bone = (p: { u: number; v: number }): BoneW => { const near = p.u < 0.01 ? 1 : ss(0, 0.35, p.v); if (i < N - 1) return [W.finger(q, i), W.finger(q, i + 1), p.u]; if (i === N - 1) return [W.finger(q, i), F, lerp(1, p.u, near)]; return p.u < 0.5 ? [F, A, lerp(1, p.u * 2, near)] : [A, o.body, (p.u * 2 - 1) * ss(0, 0.3, p.v)]; };
      const nv = i === N ? -1 : -2; s.film(f, -2, nv, { ...o.skin, bone }, q < 0); s.film(f, -2, nv, { shade: 0.86, ...(o.under ?? o.skin), bone }, q > 0);
    }
    const bar = (path: V3[], a: number, b: number, bone: number, n = -3): void => { s.loft({ path, sec: (t) => { const k = lerp(a, b, t); return [k, k]; }, n, m: path.length > 2 ? -2 : -1, ts: 'lin' }, { ...o.bone, bone }); }, R = o.r; bar([root, elbow], R[0], R[1], A, -4); bar([elbow, wrist], R[1], R[2], F, -4); for (let i = 0; i < N; i++) bar(i ? [rib(i, 0), rib(i, 1)] : [rib(0, 0), rib(0, 0.5), rib(0, 1.02)], R[3] * 1.6, R[4] * 1.5, W.finger(q, i));
  }
}
/** every plate of the armour as one folded leaf */
function ridge(s: Sculpt, path: (t: number) => V3, sec: (t: number) => [number, number, number], list: [number, number, number][], dir: number, col: Col, bone: Skin['bone']): void {
  let L = 0; for (let i = 0; i < 8; i++) { const a = path(i / 8), b = path((i + 1) / 8); L += Math.hypot(a[1] - b[1], a[2] - b[2]); }
  for (const [t0, l, w] of list) { const t1 = Math.min(1, Math.max(0, t0 + (dir * l) / L)), on = (t: number, a: number, up: number): V3 => { const p = path(t), g = path(Math.min(1, t + 0.02)), h = path(Math.max(0, t - 0.02)), D = vec.norm([0, g[1] - h[1], g[2] - h[2]]), q = D[2] < 0 ? -1 : 1, S = sec(t), r = S[1] + up, x = Math.sin(a) * (S[0] + up); return [x, p[1] + D[2] * q * Math.cos(a) * r, p[2] - D[1] * q * Math.cos(a) * r]; }, an = Math.min(1.2, w / sec(t0)[0]), tm = lerp(t0, t1, 0.45);
    s.facets([on(t0, 0, 0.03), on(tm, -an, 0.02), on(t1, 0, 0.09), on(tm, an, 0.02)], dir * (path(1)[2] - path(0)[2]) < 0 ? [[0, 2, 1], [0, 3, 2]] : [[0, 2, 1], [0, 3, 2]], [0, 0.5, 1, 0.5], { col, bone: (p) => (typeof bone === 'function' ? bone({ ...p, v: lerp(t0, t1, p.v) }) : bone) as BoneW }); }
}
/** a wedge, a jaw, two horns, two eyes */
function farHead(s: Sculpt, o: DragonHead): { hinge: V3; top: V3 } {
  const v0 = s.count, H = o.head, J = o.jaw; s.loft({ path: [[0, 0, -0.13], [0, 0.040, 0.03], [0, 0.005, 0.30], [0, -0.022, 0.56]], sec: (t) => [prof([[0, 0.10], [0.25, 0.185], [0.6, 0.108], [1, 0.050]])(t), prof([[0, 0.08], [0.25, 0.135], [0.6, 0.080], [1, 0.045]])(t), 0.055], n: -6, m: -3, ts: 'lin', up: [0, 1, 0] }, { col: (p) => mixc(o.lo, o.hi, ss(-0.05, 0.13, p.y)), bone: H }); s.loft({ path: [[0, -0.075, 0.01], [0, -0.055, 0.40]], sec: (t) => [lerp(0.130, 0.045, t), 0.030], n: -4, m: -1, ts: 'lin', up: [0, 1, 0] }, { col: o.frill2, bone: J });
  for (const d of [1, -1]) { horn(s, [[0.105 * d, 0.110, 0.020], [0.225 * d, 0.195, -0.220], [0.275 * d, 0.270, -0.470], [0.255 * d, 0.405, -0.620]], 0.070, { col: o.ivory }, H, { n: -3, m: -3, pow: 0.6 }); s.lens([0.150 * d, 0.063, 0.222], [0.080, 0.062, 0.028], 0.86 * d, 0.30, { col: o.eye, col2: o.lo, pat: PAT.slit, gloss: 0.95 * d, bone: H }, -6, 1); const fin = (u: number, v: number): V3 => { const a = -0.10 + 0.85 * u, R = 0.05 + v * 0.22; return [(0.135 + 0.55 * R) * d, 0.010 + Math.sin(a) * R * 1.05, 0.045 - Math.cos(a) * R]; }; for (const u of [true, false]) s.film(fin, -2, -1, { col: o.frill, col2: o.frill2, pat: PAT.membrane, a2: 0.7, bone: H }, (d < 0) === u); }
  s.facets([[0, 0.085, 0.53], [-0.070, 0.095, 0.28], [0, 0.175, -0.08], [0.070, 0.095, 0.28]], [[0, 2, 1], [0, 3, 2]], [0, 0.5, 1, 0.5], { col: o.ivory, bone: H });
  for (let i = v0; i < s.count; i++) for (let j = 0; j < 3; j++) s.pos[i * 3 + j] = o.at[j] + s.pos[i * 3 + j] * o.k; const on = (p: V3): V3 => [o.at[0] + p[0] * o.k, o.at[1] + p[1] * o.k, o.at[2] + p[2] * o.k]; return { hinge: on([0, -0.035, 0.05]), top: on([0, 0.20, 0.02]) };
}
