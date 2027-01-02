/**
 * knight   Shield-Bearer   a goblin behind a castle door. He took the whole thing: planks, irons, knocker and the peephole he looks out of. Somebody painted a grin under it, so that the door has a face: the knocker is the nose.
 *
 * In front there is nothing to hit. From behind: bare back, straps, and the key he also took. Whatever takes his mind off the door (stun, sleep, frost, confusion, a flash in the eyes) makes it sink and tip aside, and there is his head.
 */
import { clamp01, lerp } from '@/core/math';
import { blow, ease, flinch, pulse } from '../anim';
import { B, feet, folk, legs, stride, tunic } from '../folk';
import { crystal, fade, SKIN, SKY } from '../kit';
import type { Rig } from '../rig';
import { DETAIL, far, hex, PAT, prof, Sculpt, ss, type Skin, type V3 } from '../sculpt';
import type { PestModel, PestView } from '../types';
import { armOf, crowned, GFREE, GOB, gobArms, gobEars, gobHead, plank, reach, royal, sash, WOUND, type GobHead } from './goblins';
import { crown } from './parts';

/** 1 = the door is between him and the world, 0 = it is not. The same signs the rules go by; when the view passes on EF.GUARD itself as `guard`, that decides. */
export const guardUp = (v: PestView & { guard?: number }): number => v.guard ?? 1 - clamp01(1.4 * Math.max(v.stun, v.sleep, v.frozen, v.confuse, v.dazzle));
export function knight(): PestModel {
  const DOOR = B.TOOL, RING = GFREE, KEY = GFREE + 1, STAR = GFREE + 2, BONES = GFREE + 4, s = new Sculpt(), { green, red, wine, cream, moss } = GOB;
  const F = folk({ hip: [0.115, 0.300, 0], knee: [0.155, 0.185, 0.045], ankle: [0.150, 0.064, -0.01], shoulder: [0.205, 0.540, 0], elbow: [0.330, 0.430, 0.02], hand: [0.340, 0.330, 0.14], neck: [0, 0.575, 0.03] }), L = armOf(F, 1), R = armOf(F, -1);
  const H: GobHead = { at: [0, 0.775, 0.020], k: [1.02, 1, 0.96], ear: [1.0, -0.6], nose: [0.55, 0.8], eye: [1, 0.85] }; gobHead(s, H);
  // a pot-bellied strong one: leather harness, red loincloth, a red band round the brow
  sash(s, [0, 0.868, 0.020], 0.219, 0.184, 0.030, { col: red, gloss: -1 }, B.HEAD, 11); s.loft({ path: [[0, 0.225, 0], [0, 0.330, 0.014], [0, 0.460, 0.006], [0, 0.600, 0.01]], up: [0, 0, 1], sec: (t) => { const q = prof([[0, 0.130], [0.35, 0.190], [0.72, 0.186], [1, 0.085]])(t); return [q, q * 0.86]; }, n: 10, m: 5, ts: 'lin' }, { col: fade(green, GOB.lime, 0.28, 0.60), bone: (p) => [B.HIPS, B.CHEST, ss(0.34, 0.46, p.y)] });
  tunic(s, { rings: [[0.150, 0.215, 0.180, 0], [0.245, 0.200, 0.172, 0.004], [0.345, 0.186, 0.160, 0.008]], teeth: 7, cut: 0.075, skin: { col: fade(wine, red, 0.15, 0.34), col2: GOB.seam, pat: PAT.cloth, a2: 0.10, gloss: -1, uv: (p) => [p.u * 18, p.v] }, bone: B.HIPS }); sash(s, [0, 0.355, 0.010], 0.194, 0.168, 0.030, { col: SKY.leatherDeep }, B.HIPS, 11);
  for (const q of [1, -1]) s.film((u, p) => { const a = lerp(-1.25, 1.25, u), y = lerp(0.370, 0.600, (Math.sin(a) + 1) / 2), x = q * (0.155 * Math.cos(a * 0.9) * 0.55 + 0.045) + (p - 0.5) * 0.050, k = lerp(0.166, 0.120, clamp01((y - 0.45) / 0.15)); return [x, y, -Math.sqrt(Math.max(0.002, k * k - x * x * 0.55)) - 0.016]; }, 5, 1, { col: SKY.leather, bone: (p) => [B.CHEST, B.HIPS, ss(0.46, 0.36, p.y)] }, q > 0); // straps over the back
  legs(s, F, { r: [0.080, 0.066, 0.054], skin: { col: fade(moss, green, 0.05, 0.25) }, n: 6 }); feet(s, F, { len: 0.170, w: 0.082, h: 0.110, skin: { col: green }, nail: { col: cream }, toes: DETAIL.q > 1.3 ? 3 : 2 }); gobArms(s, F, { r: [0.068, 0.060, 0.058], skin: { col: green }, fore: WOUND, hand: { col: green }, size: 0.088, n: 5 });

  // ---------------- the door: five planks under an arch
  const W = 0.475, Y0 = 0.110, YS = 0.800, Z = 0.440, D = 0.052, arch = (x: number): number => YS + 0.440 * Math.sqrt(Math.max(0, 1 - (x / W) ** 2)) ** 1.15; const N = 5, oak = [hex('#c9753f'), hex('#ae5f36'), hex('#d48449'), hex('#b8673a'), hex('#c46f3e')], iron = hex('#6a78ae'), ironDeep = hex('#3a4478'), light = hex('#a9b8e2');
  for (let i = 0; i < N; i++) { // every other plank stands a little proud, with its flanks, so that no daylight comes through
    const x0 = -W + (2 * W * i) / N, x1 = -W + (2 * W * (i + 1)) / N, proud = !(i % 2) && !far(), top = (x: number): number => arch(Math.max(-W * 0.965, Math.min(W * 0.965, x))), low = Y0 + 0.022 * ((i * 7) % 3), at = (x: number, q: number, z: number): V3 => [x, lerp(low, top(x), q), z];
    const wood = plank(fade(oak[i].map((c) => c * 0.62) as V3, oak[i], 0.10, 0.75), DOOR, { uv: (p) => [0.54 + 0.31 * Math.max(0, Math.min(1, (p.x - x0) / (x1 - x0))), p.v], gloss: 0.25 });
    if (proud) s.film((u, q) => { const k = Math.round(u * 4); return at([x0, x0, (x0 + x1) / 2, x1, x1][k], q, Z + D / 2 + (k % 4 ? 0.014 : -0.006)); }, -4, -3, wood); else s.film((u, q) => at(lerp(x0, x1, u), q, Z + D / 2), far() ? -1 : -2, far() ? -2 : -3, wood);
    s.film((u, q) => at(lerp(x0, x1, u), q, Z - D / 2), far() ? -1 : -2, -2, { ...wood, shade: 0.72 }, true);
  }
  // the edge: an iron rim right round, thick enough to draw its own line
  const A = far() ? 12 : 16, edge = (u: number): [number, number] => { if (u < 0.22) { const k = u / 0.22; return [W, lerp(Y0 + 0.02, YS, k)]; } if (u > 0.78) { const k = (u - 0.78) / 0.22; return [-W, lerp(YS, Y0 + 0.02, k)]; } const a = ((u - 0.22) / 0.56) * Math.PI, x = Math.cos(a) * W; return [x, YS + 0.440 * Math.sin(a) ** 1.15]; };
  s.film((u, q) => { const [x, y] = edge(u), m = Math.hypot(x / W, Math.max(0, y - YS) / 0.44) || 1, nx = x / W / m, ny = Math.max(0, y - YS) / 0.44 / m, k = [0.040, 0.046, -0.034, -0.046][Math.round(q * 3)], o = [-0.052, 0.026, 0.026, -0.052][Math.round(q * 3)]; return [x + nx * o, y + ny * o, Z + (q < 0.5 ? 1 : -1) * Math.abs(k)]; }, -A, -3, { col: iron, col2: light, pat: PAT.trim, uv: (p) => [0, 1 - p.v], a2: 0.34, gloss: 0.5, bone: DOOR });
  // two bands with spear ends, and nails
  for (const [y, l] of [[0.300, 0.94], [0.905, 0.83]] as const) s.film((u, q) => { const x = lerp(-W, W * l, u), p = u > 0.80 ? (1 - u) / 0.20 : 1, sw = u > 0.70 && u < 0.82 ? 1.5 : 1; return [x * (y > 0.8 ? 0.93 : 1), y + (q - 0.5) * 0.090 * Math.max(0.02, p) * sw, Z + D / 2 + 0.030 * (far() || (q > 0.1 && q < 0.9) ? 1 : 0.35)]; }, far() ? -4 : -6, far() ? -1 : -3, { col: iron, col2: light, gloss: 0.5, bone: DOOR });
  if (!far()) for (const [x, y] of [[-0.40, 0.300], [-0.20, 0.300], [0.20, 0.300], [-0.34, 0.905], [-0.17, 0.905], [0.17, 0.905]] as const) s.ball([x, y, Z + D / 2 + 0.030], [0.022, 0.022, 0.016], { col: light, bone: DOOR }, -4, 2);
  // the peephole: a hatch with his eyes in it, and what somebody painted round that
  const hz = Z + D / 2 + 0.014; s.film((u, q) => [lerp(-0.205, 0.205, u), lerp(0.665, 0.820, q), hz + 0.006], -2, -1, { col: hex('#1c1430'), bone: DOOR }); s.film((u, q) => { const a = u * 4, i = Math.floor(Math.min(3.999, a)), f = a - i, P = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]], x = lerp(P[i][0], P[i + 1][0], f), y = lerp(P[i][1], P[i + 1][1], f), o = [0.0, 0.0, 0.034, 0.040][Math.round(q * 3)], z = [0.004, 0.034, 0.034, 0][Math.round(q * 3)]; return [x * (0.196 + o), 0.742 + y * (0.072 + o), hz + z]; }, -4, -3, { col: light, col2: iron, gloss: 0.6, bone: DOOR }, true);
  for (const d of [1, -1]) s.lens([0.098 * d, 0.742, hz + 0.008], [0.074, 0.066, 0.022], 0, 0, { col: GOB.eye, col2: hex('#1c1430'), pat: PAT.slit, gloss: 0.9 * d, bone: DOOR }, 12, 2);
  { const y = 0.470, pts: V3[] = [], n = 7; for (let i = 0; i <= n; i++) { const u = i / n - 0.5, c = 0.085 * (2 * u) ** 2; pts.push([u * 0.66, y + c + 0.052 * (1 - Math.abs(u) * 1.3), hz + 0.012], [u * 0.66, y + c - 0.056 * (1 - Math.abs(u) * 1.3), hz + 0.012]); } for (let i = 0; i < n; i++) { const a = pts[i * 2], b = pts[i * 2 + 2], c = pts[i * 2 + 1], d = pts[i * 2 + 3], up = i % 2 === 0; s.facets(up ? [a, [(a[0] + b[0]) / 2, (c[1] + d[1]) / 2 - 0.018, a[2]], b] : [c, d, [(c[0] + d[0]) / 2, (a[1] + b[1]) / 2 + 0.018, c[2]]], [[0, 1, 2]], [0, 0, 0], { col: cream, bone: DOOR }); } // a grin, in chalk
    for (const d of [1, -1]) s.facets([[0.290 * d, 0.940, hz + 0.022], [0.060 * d, 0.865, hz + 0.022], [0.075 * d, 0.832, hz + 0.022], [0.300 * d, 0.870, hz + 0.022]], [d > 0 ? [0, 1, 2, 3] : [3, 2, 1, 0]], [0, 0, 0, 0], { col: red, gloss: -1, bone: DOOR }); }
  // the knocker is the nose
  s.ball([0, 0.640, hz + 0.026], [0.050, 0.046, 0.036], { col: SKY.gold, bone: DOOR }, 6, 3); s.ring([0, 0.560, hz + 0.040], 0.078, 0.019, { col: SKY.gold, gloss: 0.8, bone: RING }, 9, 3);
  // what lights his way: a star, hammered in at the top like a coat of arms
  crystal(s, [0, 1.180, Z - 0.005], [0, 1, 0.06], 0.360, 0.105, SKIN.star(1), STAR, { flat: 0.66, cut: 0.46, sides: 6 }); for (const d of [1, -1]) crystal(s, [0.060 * d, 1.185, Z], [0.9 * d, 0.75, 0.1], 0.170, 0.050, SKIN.star(0.9), STAR);
  crystal(s, [0, 1.180, Z - 0.005], [0, 1, 0.06], 0.230, 0.105, SKIN.rose(1), STAR + 1, { flat: 0.66, cut: 0.55, sides: 6 }); // short and rose under the crown sash(s, [0, 1.215, Z - 0.002], 0.096, 0.066, 0.036, { col: iron }, DOOR, 8);
  // one hinge is still on, with a bit of the wall
  s.loft({ path: [[-W - 0.02, 0.300, Z], [-W - 0.110, 0.300, Z - 0.01]], up: [0, 1, 0], sec: () => [0.040, 0.018], n: -4, m: -1, ts: 'lin' }, { col: ironDeep, bone: DOOR }); s.ball([-W - 0.135, 0.305, Z - 0.005], [0.066, 0.080, 0.062], { col: hex('#c9bfd8'), bone: DOOR }, 5, 3);
  // the handle bar he holds it by
  s.tube([[-0.30, 0.560, Z - 0.030], [-0.27, 0.560, Z - 0.085], [0.27, 0.560, Z - 0.085], [0.30, 0.560, Z - 0.030]], 0.022, { col: SKY.woodDeep, bone: DOOR }, 4, 5);
  // and the key
  { const K: V3 = [0.060, 0.420, -0.212], g: Skin = { col: SKY.gold, col2: SKY.goldDeep, gloss: 0.7, bone: KEY }; s.ring([K[0], K[1] + 0.060, K[2]], 0.054, 0.017, g, 8, 3); s.loft({ path: [[K[0], K[1] + 0.008, K[2]], [K[0], K[1] - 0.180, K[2]]], up: [0, 0, 1], sec: () => [0.016, 0.016], n: -5, m: -1, ts: 'lin' }, g); for (const y of [-0.108, -0.156]) s.loft({ path: [[K[0], K[1] + y, K[2]], [K[0] - 0.068, K[1] + y, K[2]]], up: [0, 1, 0], sec: () => [0.016, 0.011], n: -4, m: -1, ts: 'lin' }, g); }
  // the crowned one took the gate: a row of irons on top
  for (let i = 0; i < 4; i++) { const x = [-0.385, -0.225, 0.225, 0.385][i], y = arch(x) + 0.010; s.loft({ path: [[x, y, Z], [x, y + 0.075, Z], [x, y + 0.230, Z]], up: [0, 0, 1], sec: (t) => { const q = prof([[0, 0.026], [0.33, 0.048], [1, 0.002]])(t); return [q, q * 0.6]; }, n: -4, m: -2, ts: 'lin' }, { ...royal(light, SKY.gold), uv: (p) => [0, p.v], bone: DOOR }); }
  crown(s, [0, 1.410, Z], 0.165, DOOR, 0); s.paint(0.02, 0.46, 0.62);
  return {
    type: 'knight', bones: BONES, body: s.build(), top: 1.30, head: [B.HEAD, 0, 1.0, 0.02], foot: [0.48, 0.52], dieDur: 0.24, dust: '#b5673a', dust2: '#a9b8e2', half: 0.55,
    pose(r: Rig, v: PestView) {
      const g = guardUp(v), down = 1 - g, was = v.attack; v.attack *= 0.35; const c = stride(r, v, F, { stride: 0.70, duty: 0.58, lean: 0.16 * g, hunch: 0.10 * g - 0.04, bob: 0.032, lift: 0.095, kick: 0.5, swing: 0.2, bend: 1, twist: 0.10, sway: 0.08, wide: 1.1 }), w = c * 6.28318, t = v.clock, sd = v.seed * 9; v.attack = was;
      const s1 = blow(v) * v.attack, back = Math.max(0, -s1), hit = Math.max(0, s1), f = Math.max(0, flinch(v)), d = v.death >= 0 ? clamp01(v.death / 0.24) : 0; gobEars(r, v, w, s1 + 0.5 * f, H);
      // carried a hand above the ground, a beat behind his steps; driven forward when he rams
      const jolt = Math.max(f, v.knock >= 0 && v.knock < 0.3 ? pulse(v.knock / 0.3) : 0) * g, tip = 0.44 * down, side = v.seed > 0.5 ? 1 : -1;
      r.joint(DOOR, B.GROUND, 0, 0.16, Z, -0.055 * v.run * g - 0.24 * back + 0.30 * hit + 0.34 * down - 0.10 * jolt + 1.30 * ease(d), (0.10 * Math.sin(w) * v.run + 0.03 * Math.sin(t * 1.3 + sd)) * g + 0.16 * side * down, 0.055 * Math.sin(w - 0.6) * v.run + side * tip + 0.05 * Math.sin(t * 6) * v.stun + 0.10 * d * v.deathDir, 0.10 * side * down, 0.030 * Math.abs(Math.sin(w - 0.4)) * v.run * g + 0.030 * back + 0.060 * down - 0.05 * d, -0.140 * jolt - 0.070 * back + 0.270 * hit + 0.03 * down);
      const knock = (v.hurt > 0 ? Math.abs(Math.sin(v.hurt * 9)) * v.hurt : 0) * 0.9 * g; r.joint(RING, DOOR, 0, 0.632, hz + 0.040, -0.14 * Math.abs(Math.sin(w * 2 - 0.5)) * v.run - knock - 0.7 * back - 0.25 * hit, 0, 0.16 * Math.sin(w - 0.8) * v.run - side * tip);
      r.joint(KEY, B.HIPS, 0.060, 0.500, -0.205, 0.05 * v.run + 0.12 * Math.sin(2 * w - 0.8) * v.run, 0, 0.26 * Math.sin(w - 0.7) * v.run + 0.05 * Math.sin(t * 1.9 + sd));
      crowned(r, v, STAR, DOOR); if (d) return; for (const q of [1, -1]) { if (down > 0.5 && q === -side) continue; reach(r, v, q > 0 ? L : R, DOOR, 0.225 * q, 0.590, Z - 0.175 - 0.085 * hit); } // straight arms need more room for the fingers
    },
  };
}
