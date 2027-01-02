/** The everyday foe: a goblin in a stolen hood, with a splinter of somebody's Hearth lashed to a stick. */
import { lerp } from '@/core/math';
import { blow } from '../anim';
import { B, feet, folk, grip, hood, legs, patch, stride, tunic } from '../folk';
import { crystal, fade, SKIN, SKY } from '../kit';
import { hex, PAT, prof, Sculpt, ss, type V3 } from '../sculpt';
import type { PestModel } from '../types';
import { boards, crowned, darkSeam, GFREE, GOB, gobArms, gobEars, gobHead, lamp, regalia, rope, sash, WOUND } from './goblins';
import { crown } from './parts';

const TAIL = GFREE, FLAP = GFREE + 1, STAR = GFREE + 2, CLUB = GFREE + 4, SEAM = GFREE + 5, SEAM2 = GFREE + 6, BONES = GFREE + 7;
export function beetle(): PestModel {
  const s = new Sculpt(), F = folk({ hip: [0.092, 0.295, 0], knee: [0.128, 0.180, 0.050], ankle: [0.128, 0.062, -0.01], shoulder: [0.160, 0.515, 0], elbow: [0.285, 0.410, -0.01], hand: [0.350, 0.290, 0.05], neck: [0, 0.545, 0.03] });
  const { green, red, wine, mustard, blue, cream } = GOB, tan = SKY.leather, limb = { col: green };
  gobHead(s);
  // the hood: too big, patched twice, and not his
  const h0 = s.count, j0 = s.idx.length; hood(s, { path: [[0, 0.755, 0.150], [0, 0.800, 0.010], [0, 0.865, -0.125], [0.01, 0.965, -0.255], [0.05, 1.000, -0.390], [0.11, 0.900, -0.490], [0.15, 0.760, -0.490]], w: prof([[0, 0.262], [0.12, 0.290], [0.30, 0.262], [0.48, 0.170], [0.66, 0.098], [0.84, 0.058], [1, 0.008]]), skin: { col: fade(wine, red, 0.50, 0.84), col2: hex('#ffb46a'), pat: PAT.hood, a2: 0.075, gloss: -1 }, hem: { col: SKY.gold, col2: SKY.goldDeep, pat: PAT.stripe, a2: 0.12, uv: (p) => [0, p.u * 9 + 0.5] }, hemR: 0.021, head: B.HEAD, tip: TAIL, flop: [0.42, 0.74], n: 11, m: 10 }); darkSeam(s, h0, j0, h0 + 12 * 11 + 40, hex('#8a1630'), (b) => (b === TAIL ? SEAM2 : SEAM));
  patch(s, [0.205, 0.955, -0.035], 0.092, 0.85, 0.95, blue, cream, B.HEAD); patch(s, [-0.185, 0.895, -0.190], 0.075, -2.35, 0.45, mustard, wine, B.HEAD, 0.5); s.ball([0.155, 0.735, -0.485], 0.040, { ...SKIN.gold(), bone: TAIL }, 6, 5);
  // collar in rags over a leather shirt, a rope round the middle
  tunic(s, { rings: [[0.375, 0.262, 0.215, -0.02], [0.490, 0.215, 0.180, -0.01], [0.600, 0.120, 0.110, 0.02]], teeth: 8, cut: 0.085, skin: { ...boards(fade(wine, red, 0.36, 0.55), B.CHEST, (p) => p.v * 1.4), gloss: -1 }, bone: B.CHEST });
  s.loft({ path: [[0, 0.245, 0], [0, 0.340, 0.012], [0, 0.460, 0.005], [0, 0.560, 0.01]], up: [0, 0, 1], sec: (t) => { const q = prof([[0, 0.120], [0.35, 0.162], [0.7, 0.140], [1, 0.080]])(t); return [q, q * 0.86]; }, n: 9, m: 5, ts: 'lin' }, { col: fade(SKY.leatherDeep, tan, 0.22, 0.46), bone: (p) => [B.HIPS, B.CHEST, ss(0.30, 0.42, p.y)] });
  tunic(s, { rings: [[0.150, 0.185, 0.160, 0], [0.235, 0.172, 0.148, 0.005], [0.320, 0.155, 0.135, 0.01]], teeth: 7, cut: 0.060, skin: { col: fade(SKY.leatherDeep, tan, 0.14, 0.32) }, bone: (p) => [B.HIPS, FLAP, p.z > 0 ? ss(0.27, 0.17, p.y) * 0.9 : ss(0.27, 0.17, p.y) * 0.5] });
  sash(s, [0, 0.318, 0.01], 0.162, 0.144, 0.028, rope((p) => p.u * 12 + p.v), B.HIPS);
  s.lens([0.02, 0.318, 0.168], [0.050, 0.046, 0.022], 0.1, 0, { ...SKIN.gold(), bone: B.HIPS }, 8, 1); s.ball([-0.155, 0.255, 0.060], [0.056, 0.066, 0.050], { col: mustard, col2: SKY.leather, pat: PAT.trim, uv: (p) => [0, (p.y - 0.19) / 0.13], a2: 0.72, bone: B.HIPS }, 7, 5);
  legs(s, F, { r: [0.068, 0.055, 0.046], skin: limb, n: 6 }); feet(s, F, { len: 0.155, w: 0.072, h: 0.105, skin: limb, nail: { col: cream } });
  gobArms(s, F, { r: [0.056, 0.050, 0.052], skin: limb, fore: WOUND, hand: limb, size: 0.078, n: 5 });
  // the club: a branch, some rope and the splinter
  const g = grip(F, 0.078), T = B.TOOL; s.loft({ path: [[g[0] + 0.01, g[1] + 0.012, g[2] - 0.17], [g[0], g[1], g[2] + 0.02], [g[0] - 0.012, g[1] + 0.015, g[2] + 0.22], [g[0] + 0.014, g[1] - 0.006, g[2] + 0.44]], sec: (t) => { const q = prof([[0, 0.030], [0.2, 0.024], [0.6, 0.032], [0.88, 0.052], [1, 0.030]])(t); return [q, q]; }, n: 6, m: 6, ts: 'lin' }, boards(SKY.wood, T, (p) => p.u * 3 + p.v * 2));
  lamp(s, STAR, [[[g[0] + 0.012, g[1] + 0.03, g[2] + 0.33], [0.04, 0.20, 1], 0.60, 0.126, { flat: 0.72, cut: 0.52, sides: 6 }], [[g[0] + 0.03, g[1] + 0.02, g[2] + 0.37], [0.45, 0.75, 0.55], 0.25, 0.060], [[g[0] - 0.01, g[1] - 0.02, g[2] + 0.36], [-0.5, -0.65, 0.6], 0.20, 0.052]]); // the mark of every goblin from any side: a lamp that burns
  s.ring([g[0] + 0.010, g[1] + 0.004, g[2] + 0.345], 0.054, 0.030, rope((p) => p.v * 3, T), 7, 4);
  { const u: V3 = [-g[0], g[1], g[2]]; s.tube([[u[0], u[1], u[2] - 0.15], [u[0], u[1] + 0.01, u[2] + 0.32]], [0.022, 0.036], { col: SKY.wood, bone: CLUB }, 5, 1); crystal(s, [u[0], u[1] + 0.02, u[2] + 0.28], [0, 0.20, 1], 0.42, 0.11, SKIN.rose(1), CLUB, { flat: 0.72, cut: 0.52, sides: 6 }); } // the crowned one has found a second
  crown(s, [0.050, 1.140, 0.02], 0.140, B.HEAD); s.paint(0.02, 0.42, 0.62);
  return {
    type: 'beetle', bones: BONES, body: s.build(), top: 1.10, head: [B.HEAD, 0, 0.98, 0.0], foot: [0.34, 0.34], dieDur: 0.24, dust: '#ffd9a0', dust2: '#e2342c', half: 0.42,
    pose(r, v) {
      const c = stride(r, v, F, { stride: 0.80, duty: 0.40, lean: 0.42, hunch: 0.14, bob: 0.060, lift: 0.130, kick: 1.3, swing: 0.95, bend: 1.15, twist: 0.34, sway: 0.11, tool: 'shoulder', wide: 1.12 }), w = c * 6.28318, t = v.clock, sd = v.seed * 9, s1 = blow(v) * v.attack;
      r.joint(B.TOOL, B.FORE_R, g[0], g[1], g[2], 0, -lerp(0.62, 0.30, v.run) * (1 - v.attack) - 0.22 * (1 - v.attack), 0); crowned(r, v, STAR, B.TOOL); regalia(r, v, CLUB, B.FORE_L);
      gobEars(r, v, w, s1);
      const cs = Math.cos(v.yaw), sn = Math.sin(v.yaw), wz = sn * v.swX + cs * v.swZ; r.joint(TAIL, B.HEAD, 0.0, 0.93, -0.22, -0.55 * v.run - 0.16 * Math.sin(2 * w + 0.2) * v.run - 0.35 * wz + 0.5 * Math.min(0, s1) + 0.10 * Math.sin(t * 1.6 + sd) * (1 - v.run), 0.30 * Math.sin(w - 0.5) * v.run + 0.14 * Math.sin(t * 1.2 + sd), 0);
      regalia(r, v, SEAM, B.HEAD); regalia(r, v, SEAM2, TAIL); r.joint(FLAP, B.HIPS, 0, 0.285, 0, -0.16 * v.run + 0.22 * Math.sin(2 * w - 0.4) * v.run + 0.05 * Math.sin(t * 2.1 + sd), 0, 0.10 * Math.sin(w) * v.run);
    },
  };
}
