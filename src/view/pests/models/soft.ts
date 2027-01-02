/**
 * Two of the stone folk that are mostly alive.
 *
 *   pillbug   Boulderback   an armadillo under seven overlapping slabs with light in the seams; rolled up it is a boulder with a spiral of light
 *   woodworm  Stone Mole    a wedge of plum fur, two enormous spade hands, a star for a nose and a candle stub on a helmet of rock
 */
import { Euler } from 'three';
import { lerp } from '@/core/math';
import { chomp, ease, flinch, fract, outBack, popping, pulse, stand, walkPegs } from '../anim';
import { blaze, flicker, type Tongue } from '../fire';
import { fade, horn, paw, SKY } from '../kit';
import { Peg } from '../rig';
import { far, hex, mixc, PAT, prof, Sculpt, ss, vec, type Skin, type V3 } from '../sculpt';
import type { PestModel } from '../types';
import { royal } from './goblins';
import { crown, mouth, onHead, pegPair, spine } from './parts';
import { crack, glowing, ribbon, rock, slab, STONE } from './stone';

const TAU = 6.28318;
/** the living skin of this family: sun-warm, so that it stands off from blue slate */
const HIDE = { lo: hex('#c25f4a'), hi: hex('#ffb184'), pink: hex('#ff8d86'), dark: hex('#5e2a3c'), claw: hex('#fff3dc'), clawLo: hex('#c99a72'), eye: hex('#ffd21e') } as const;
const claw: Skin = { col: HIDE.claw, col2: HIDE.clawLo, pat: PAT.trim, a2: 2 };

// ------------------------------------------------------------------ Boulderback
export function pillbug(): PestModel {
  const N = 9, D = 0.145, z0 = 0.455, M = 4, y0 = 0.10, s = new Sculpt(), legs: Peg[] = [], HEAD = 10, EAR = 11, LEG = 13, BALL = 17; // 1 collar and body, 2…8 the slabs, 9 tail
  const wide = prof([[0, 0.330], [0.2, 0.445], [0.45, 0.500], [0.75, 0.440], [1, 0.250]]), tall = prof([[0, 0.330], [0.25, 0.455], [0.5, 0.500], [0.8, 0.400], [1, 0.210]]), at = (i: number): number => i / (N - 1);
  /* the light between the slabs: two wide seams, a thin one at the tail. All alike would be a striped ball */ const seam = [0, 0, 0.030, 0, 0, 0.046, 0, 0, 0.022], keel = [0, 0.02, 0.05, 0.03, 0.065, 0.03, 0.055, 0.02, 0.02];
  for (let i = 0; i < N; i++) slab(s, { z: z0 - i * D, y: y0, w: wide(at(i)), h: tall(at(i)), f: D * (i ? 0.62 : 0.40), b: D * (i === 8 ? 1.25 : 0.98), step: i === 8 ? -0.35 : 0.060, thick: 0.070, span: 1.50, k: 5, peak: 0.030, keel: keel[i], from: i ? 0.36 : 0, glow: seam[i], bone: 1 + i, seed: i + 1, green: i === 3 || i === 5 ? 0.90 : i === 4 ? 0.62 : undefined, narrow: i ? 0.02 : 0.10, lip: i > 0 && i < 5, sill: mixc(STONE.lo, STONE.mid, 0.42) });
  // the moss is alive: blades stand up along its rear edge, so that it is not green paint
  if (!far()) for (const [i, a, l] of [[3, -0.62, 0.15], [3, 0.50, 0.17], [3, -0.34, 0.11], [4, 0.36, 0.15], [4, -0.42, 0.13], [5, 0.62, 0.14], [5, -0.58, 0.17], [5, 0.33, 0.12]] as const) s.tuft([Math.sin(a) * wide(at(i)) * 1.02, y0 + Math.cos(a) * tall(at(i)) * 1.04, z0 - i * D - D * 0.72], [Math.sin(a) * 0.9, 0.9, -0.75], l, 0.055, [0, 0.5, 1], { col: STONE.mossMid, col2: STONE.moss, bone: 1 + i }, { bend: [0, -0.3, 0] });
  s.loft({ path: (t) => [0, 0.17, z0 - 0.02 - (N - 1) * D * t], sec: (t) => { const q = Math.sqrt(Math.min(1, Math.min(t, 1 - t) * 8 + 0.1)); return [wide(t) * 0.86 * q, 0.13 * q, 0.08 * q]; }, n: 7, m: N, ts: 'lin' }, { col: fade(HIDE.lo, HIDE.hi, 0.08, 0.28), bone: spine(Array.from({ length: N }, (_, i) => z0 - i * D), 1, 0.5) });
  s.ball([0, 0.235, z0 + 0.02], [0.275, 0.215, 0.115], { col: HIDE.dark, bone: 1 }, 9, 4); // the neck, or one would look through under the collar
  // head: a broad brow of stone over a short snout
  const C: V3 = [0, 0.285, 0.620], R: V3 = [0.205, 0.175, 0.190], hide: Skin = { col: fade(HIDE.lo, HIDE.hi, 0.16, 0.38), bone: HEAD }; s.ball(C, R, hide, 10, 6);
  s.loft({ path: [[0, 0.270, 0.690], [0, 0.245, 0.820], [0, 0.215, 0.925], [0, 0.205, 0.955]], sec: (t) => { const q = prof([[0, 0.135], [0.5, 0.105], [0.85, 0.074], [1, 0.012]])(t); return [q, q * 0.86]; }, n: 8, m: 5, ts: 'lin' }, hide); s.ball([0, 0.240, 0.955], [0.058, 0.044, 0.040], { col: HIDE.dark, gloss: 0.8, bone: HEAD }, 6, 4);
  rock(s, [0, 0.408, 0.535], [0.205, 0.085, 0.165], { seed: 5, n: 11, bone: HEAD, rot: [0.20, 0, 0], rough: 0.35, rim: 0.016 });
  for (const d of [1, -1]) {
    const h = onHead(C, R, 0.62 * d, 0.40, 0.99); s.lens(h.p, [0.092, 0.090, 0.036], 0.50 * d, 0.46, { col: HIDE.eye, col2: STONE.deep, pat: PAT.slit, gloss: 0.62 * d, bone: HEAD }, 12, 2);
    s.tube([[0.030 * d, 0.380, 0.790], [0.110 * d, 0.448, 0.715], [0.225 * d, 0.438, 0.610]], [0.020, 0.032, 0.012], { col: STONE.lo, bone: HEAD }, 4, 3); // the brow, slanting to the nose
    { const e: V3 = [0.150 * d, 0.420, 0.530], tip: V3 = [0.330 * d, 0.660, 0.470], X = vec.norm(vec.sub(tip, e)), L = Math.hypot(...vec.sub(tip, e)), ear = (k: number, off: number): ((u: number, v: number) => V3) => (u, v) => { const w = 0.108 * k * Math.sqrt(Math.max(0, 1 - (1.9 * v - 0.95) ** 2)) + 0.012, q = (u - 0.5) * 2; return [e[0] + X[0] * L * v * k + X[1] * q * w * d, e[1] + X[1] * L * v * k - X[0] * q * w * d, e[2] + X[2] * L * v + off - 0.050 * q * q]; }; s.film(ear(1, 0), 4, 5, { col: fade(HIDE.lo, HIDE.hi, 0.44, 0.66), bone: d > 0 ? EAR : EAR + 1 }, d < 0); s.film(ear(1, 0), 4, 5, { col: HIDE.lo, bone: d > 0 ? EAR : EAR + 1 }, d > 0); s.film(ear(0.74, 0.016), 2, 4, { col: HIDE.pink, bone: d > 0 ? EAR : EAR + 1 }, d < 0); }
  }
  mouth(s, [0, 0.262, 0.800], [0.110, 0.095, 0.130], { pitch: -0.35, r: [0.088, 0.048], skin: HIDE.lo, fang: 1, bone: HEAD, sink: 1.0 });
  // tail: a blunt thorn of stone
  s.facets([[-0.10, 0.20, -0.84], [0.10, 0.20, -0.84], [0.075, 0.07, -0.84], [-0.075, 0.07, -0.84], [0, 0.17, -1.04]], [[1, 0, 4], [2, 1, 4], [3, 2, 4], [0, 3, 4]], [0, 0, 0, 0, 1], { col: STONE.mid, col2: STONE.edge, pat: PAT.trim, a2: 0.78, bone: 9 });
  // four short legs with digging claws
  let b = LEG; for (const [z, ph] of [[0.300, 0], [-0.420, 0.5]] as const) { b = pegPair(s, legs, b, ph, { hip: [0.225, 0.17, z], knee: [0.350, 0.13, z + 0.01], foot: [0.345, 0, z + 0.03], r: [0.082, 0.072, 0.060], skin: { col: fade(HIDE.lo, HIDE.hi, 0, 0.2) }, n: 6, m: 4 }); for (const d of [1, -1]) paw(s, [0.350 * d, 0.050, z + 0.050], [0.22 * d, -0.06, 1], 0.095, { col: HIDE.lo }, claw, b - (d > 0 ? 2 : 1), { curl: 0.30, spread: 0.5 }); }
  // what it becomes: the same slabs closed round an axle, a spiral of light on either side
  const BR = 0.53, K = 8, W = 5, arch = [-0.46, -0.30, -0.11, 0.11, 0.30, 0.46], bulge = (x: number): number => Math.sqrt(Math.max(0.05, 1 - (x / 0.56) ** 2)), P = (x: number, a: number, r: number): V3 => [x, BR + Math.cos(a) * r * bulge(x), Math.sin(a) * r * bulge(x)];
  for (let i = 0; i < K; i++) for (let j = 0; j < W; j++) {
    const a0 = (i / K) * TAU, a1 = ((i + 1) / K) * TAU, wg = i % 3 === 1 ? 0.24 : i % 3 === 2 ? 0.10 : 0.16, am = lerp(a0, a1, wg), x0 = arch[j], x1 = arch[j + 1], r0 = 0.492, r1 = 0.548, mid = j === 2, green = (i === 2 || i === 3) && (j === 2 || j === 1 || (i === 2 && j === 3)), col = green ? mixc(STONE.mossMid, STONE.moss, j === 2 ? 1 : 0.4) : mixc(STONE.mid, STONE.hi, mid ? 0.9 : j === 0 || j === 4 ? 0.1 : 0.55);
    s.facets([P(x0, a0, r0), P(x1, a0, r0), P(x1, am, lerp(r0, r1, 0.15)), P(x0, am, lerp(r0, r1, 0.15))], [[3, 2, 1, 0]], [1, 1, 0, 0], { col: STONE.deep, col2: STONE.crack, pat: PAT.lit, a2: 0.24, bone: BALL });
    const q = [P(x0, am, lerp(r0, r1, 0.15)), P(x1, am, lerp(r0, r1, 0.15)), P(x1, a1, r1), P(x0, a1, r1)]; s.facets(far() ? q : [...q, [0, 1, 2].map((z) => (q[0][z] + q[1][z] + q[2][z] + q[3][z]) / 4) as V3], far() ? [[1, 0, 3, 2]] : [[1, 0, 4], [2, 1, 4], [3, 2, 4], [0, 3, 4]], far() ? [0, 0, 1, 1] : [0, 0, 1, 1, 0.5], { col, col2: green ? STONE.moss : STONE.edge, pat: PAT.trim, a2: 0.86, bone: BALL }); s.facets([P(x0, a1, r1), P(x1, a1, r1), P(x1, a1, r0), P(x0, a1, r0)], [[3, 2, 1, 0]], [0, 0, 1, 1], { col: STONE.lo, bone: BALL });
  }
  for (const d of [1, -1]) { const x = 0.465 * d, rim = (i: number): V3 => [x, BR + Math.cos((i / K) * TAU * d) * 0.325, Math.sin((i / K) * TAU * d) * 0.325]; s.facets([...Array.from({ length: K }, (_, i) => rim(i)), [x + 0.045 * d, BR, 0]], Array.from({ length: K }, (_, i) => [i, (i + 1) % K, K]), [...Array(K).fill(1), 0], { col: STONE.lo, col2: STONE.mid, pat: PAT.trim, a2: 0.86, bone: BALL }); const m = far() ? 9 : 16, S: V3[] = [], U: V3[] = []; for (let i = 0; i <= m; i++) { const t = i / m, a = t * 10.2 * d, r = 0.045 + 0.265 * t; S.push([x + (0.060 - 0.045 * t) * d, BR + Math.cos(a) * r, Math.sin(a) * r]); U.push([d, 0, 0]); } ribbon(s, S, U, (t) => 0.018 + 0.030 * t, { ...glowing(0.20), bone: BALL }); }
  // crystals along the back of the crowned
  for (const [i, x, l, r] of [[3, 0.10, 0.30, 0.060], [4, -0.07, 0.44, 0.080], [5, 0.08, 0.27, 0.058], [6, -0.06, 0.34, 0.062]] as const) { const z = z0 - i * D - 0.06, y = y0 + tall(at(i)) * 1.02, n = far() ? 3 : 5, p = (k: number, u: number, q: number): V3 => [x + Math.cos(u) * r * q + x * 0.9 * k, y + l * k, z + Math.sin(u) * r * q - l * k * 0.42]; for (let e = 0; e < n; e++) { const a = (e / n) * TAU, c = ((e + 1) / n) * TAU; s.facets([p(-0.1, c, 0.7), p(-0.1, a, 0.7), p(0.62, a, 1), p(0.62, c, 1), p(1, 0, 0.02)], [[0, 1, 2, 3], [3, 2, 4]], [0, 0, 0.5, 0.5, 1], { ...royal(hex('#ffb228'), hex('#fff0b0')), bone: 1 + i }); } }
  crown(s, [0, 0.480, 0.600], 0.135, HEAD); s.paint(0.03, 0.34, 0.62);
  return {
    type: 'pillbug', bones: BALL + 1, body: s.build(), top: 0.84, head: [HEAD, 0, 0.47, 0.60], foot: [0.48, 0.80], dieDur: 0.24, dust: '#b6b2a6', dust2: '#ffb648', half: 0.5,
    pose(r, v) {
      const curl = v.death >= 0 ? 0 : ease(v.curl), shut = ease((curl - 0.72) / 0.16), open = Math.max(0.001, 1 - shut), w = (v.walk / (v.scale * 0.63)) * TAU, dead = v.death >= 0 ? ease(v.death / 0.22) : 0, s1 = chomp(v) * v.attack; stand(r, v, { h: 0.2, bob: 0.030 * (1 - curl), stride: 0.63, lunge: 0.20, waddle: 0.06 * (1 - curl) });
      // the hinge line bends into a circle; slabs slide apart over the longer outer rim, so the ball closes without gaps
      const kap = Math.max(1e-3, (curl * Math.PI * 2 * 0.985) / (N * D)), rho = 1 / kap, rb = BR, roll = (v.death < 0 ? (v.walk / v.scale / rb) % TAU : 0) * ease((v.curl - 0.6) / 0.4), cyc = lerp(y0 - rho, rb, curl > 0.001 ? curl : 0), tuck = ease((curl - 0.6) / 0.4), hub = lerp(rho, 0.06, tuck);
      for (let i = N - 1; i >= 0; i--) { // the collar shares bone 1 with the body frame, so it is written last
        const z = z0 - i * D, sq = (M - i) * D, f = kap * sq + roll, wob = (1 - curl) * v.run, th = tall(at(i)); let ty = y0, tz = z; if (curl > 0.001) { ty = cyc + hub * Math.cos(f); tz = lerp(z0 - M * D, 0, curl) + hub * Math.sin(f); }
        const side = i % 2 ? 1 : -1, burst = i ? dead : 0, slump = -0.05 * v.sleep * Math.abs(i - M) / M;
        r.joint(1 + i, v.death >= 0 && i !== 0 ? 1 : i === 0 ? 1 : 0, 0, y0, z, f * (curl > 0.001 ? 1 : 0) + 0.045 * Math.sin(w * 2 - i * 0.9) * wob + burst * side * 0.9 - 0.06 * Math.max(0, flinch(v)) * (i - M), v.turn * -0.05 * (i - M) * (1 - curl), burst * side * 0.8, 0.03 * v.turn * (1 - curl) * Math.pow((i - M) / M, 2) + burst * side * 0.26, ty - y0 + 0.014 * Math.sin(w * 2 - i * 0.9) * wob + burst * (0.22 + 0.05 * ((i * 5) % 3)) + slump, tz - z - burst * (i - M) * 0.05, lerp(1, 0.46 / wide(at(i)), curl) * open, lerp(1, lerp(0.36, 0.335 + rho - hub, tuck) / th, curl) * open, (i === 0 ? 1 : Math.max(1, kap * lerp(rho + th, 0.55, tuck) * 0.86)) * open);
      }
      if (shut > 0.01) r.joint(BALL, 0, 0, BR, 0, roll, 0, 0, 0, rb - BR, 0, 0.6 + 0.4 * outBack(shut)); else r.hide(BALL);
      // the head nods with every step, goes in first when it curls, and butts
      const bit = Math.max(0, s1), back = Math.max(0, -s1), tuckin = ease(curl * 2.2), look = Math.sin(v.clock * 1.3 + v.seed * 7) * 0.22 * (1 - v.run) * (1 - v.sleep); r.joint(HEAD, 1, 0, 0.27, 0.470, 0.05 * Math.sin(w * 2 + 0.6) * v.run + 0.30 * v.sleep + 1.1 * tuckin - 0.30 * back + 0.34 * bit - 0.25 * Math.max(0, flinch(v)), look + 0.20 * v.turn, 0.05 * Math.sin(w) * v.run, 0, 0.02 * Math.sin(w * 2) * v.run - 0.06 * v.sleep - 0.10 * tuckin, 0.06 * bit - 0.05 * back - 0.14 * tuckin, open);
      for (const d of [1, -1]) { const tw = pulse(fract(v.clock * 0.41 + v.seed + d * 0.19) * 7) * 0.4 * (1 - v.run); r.joint(d > 0 ? EAR : EAR + 1, HEAD, 0.150 * d, 0.420, 0.530, -0.30 * v.run - 0.5 * bit + 0.10 * Math.sin(w * 2 + 1.2) * v.run - 0.9 * tuckin, 0, d * (0.10 * Math.sin(w * 2 + 0.4) * v.run - 0.7 * v.sleep + tw + 0.35 * Math.max(0, flinch(v))), 0, 0, 0, open * (1 - 0.7 * tuckin)); }
      walkPegs(r, v, legs, { stride: 0.63, duty: 0.58, lift: 0.09 }); if (curl > 0.35) for (const l of legs) r.hide(l.d.bone);
    },
  };
}

// ------------------------------------------------------------------ Stone Mole
const FUR = { lo: hex('#4b2350'), mid: hex('#7d3f7c'), hi: hex('#c272ae') } as const;
export function woodworm(): PestModel {
  const s = new Sculpt(), zs = [0.20, -0.04, -0.26, -0.48], NOSE = 5, HEAP = 6, ARM = 7, LEG = 9, HELM = 11, FIRE = 12, legs: Peg[] = [], bw = spine(zs, 1, 0.5); // 1…4 body front → back
  // the wedge: as wide as it gets at the shoulders, a point in front, nothing that could be called a neck
  s.loft({ path: [[0, 0.215, 0.760], [0, 0.245, 0.600], [0, 0.300, 0.340], [0, 0.315, 0.050], [0, 0.285, -0.300], [0, 0.220, -0.600], [0, 0.185, -0.700]], sec: (t) => { const q = prof([[0, 0.055], [0.06, 0.095], [0.18, 0.165], [0.33, 0.285], [0.48, 0.375], [0.60, 0.385], [0.80, 0.310], [0.94, 0.160], [1, 0.015]])(t); return [q, q * 0.84, q * 0.66]; }, n: 11, m: 11, ts: 'lin' }, { col: (p) => { const k = p.y; return mixc(mixc(FUR.lo, FUR.mid, ss(0.10, 0.34, k)), FUR.hi, ss(0.40, 0.62, k)); }, bone: bw });
  // tufts of fur lie back along the spine and stick out at the rump: the outline may not be an egg
  for (const [x, y, z, l, w] of [[0.24, 0.500, -0.02, 0.26, 0.095], [-0.26, 0.480, -0.08, 0.22, 0.085], [0.20, 0.400, -0.46, 0.25, 0.095], [-0.04, 0.440, -0.54, 0.31, 0.115], [-0.22, 0.380, -0.44, 0.22, 0.090]] as const) s.tuft([x, y, z], [x * 1.5, 0.75, -1], l, w, [x, 1, 0.2], { col: FUR.mid, col2: FUR.hi, bone: bw }, { bend: [0, -0.35, 0] });
  // one of your paving stones, roped to its back
  { const c: V3 = [0.02, 0.650, -0.200], U = new Euler(-0.10, 0.28, 0.06); rock(s, c, [0.215, 0.066, 0.245], { seed: 21, n: 0, bone: 3, rot: [U.x, U.y, U.z], rough: 0, cut: [[[1, 0, 0], 1], [[-1, 0, 0], 1], [[0, 0, 1], 1], [[0, 0, -1], 1], [[0, 1, 0], 1], [[0, -1, 0], 1], [[1, 0, 1], 1.20], [[-1, 0, 1], 1.30], [[-1, 0, -1], 1.16], [[1, 0, -1], 1.34], [[0, 1, 1], 1.30], [[1, 1, 0], 1.30]], rim: 0.016, hi: hex('#c4b6e4'), mid: hex('#8f7fc4'), lo: hex('#4a3d86') }); const rp: Skin = { col: SKY.rope, bone: 3 }; s.tube([[-0.24, 0.440, -0.16], [-0.20, 0.735, -0.185], [0.24, 0.725, -0.215], [0.28, 0.430, -0.24]], 0.021, rp, 4, 6); s.tube([[0.03, 0.560, 0.06], [0.03, 0.735, 0.030], [-0.01, 0.730, -0.430], [-0.01, 0.480, -0.50]], 0.021, rp, 4, 6); }
  // tail: short, pink, pointing up
  s.tube([[0, 0.20, -0.64], [0, 0.26, -0.80], [0.03, 0.42, -0.90], [0.05, 0.54, -0.88]], [0.062, 0.050, 0.038, 0.010], { col: HIDE.pink, col2: HIDE.lo, pat: PAT.stripe, a2: 0.28, uv: (p) => [0, p.v * 4], bone: 4 }, 5, 5);
  // the star it smells with
  { const nz: V3 = [0, 0.215, 0.775]; s.ball(nz, [0.066, 0.060, 0.050], { col: HIDE.pink, gloss: 0.5, bone: NOSE }, 7, 4); const n = far() ? 7 : 9; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + 0.35, l = i % 2 ? 0.135 : 0.175, p = (k: number, f: number): V3 => [nz[0] + Math.sin(a) * k, nz[1] + Math.cos(a) * k, nz[2] + f]; horn(s, [p(0.030, 0.015), p(l * 0.6, 0.045), p(l, 0.020)], 0.040, { col: HIDE.pink, col2: hex('#ffd0c0'), pat: PAT.trim, a2: 0.62, uv: (q) => [0, q.v] }, NOSE, { n: -4, m: -2, pow: 0.45 }); } }
  // small eyes that screw up against the light, heavy brows
  for (const d of [1, -1]) { s.lens([0.160 * d, 0.408, 0.492], [0.098, 0.094, 0.036], 0.50 * d, 0.60, { col: HIDE.eye, col2: FUR.lo, pat: PAT.slit, gloss: 0.80 * d, bone: 1 }, 12, 2); s.tube([[0.038 * d, 0.428, 0.560], [0.140 * d, 0.512, 0.448], [0.262 * d, 0.496, 0.350]], [0.020, 0.036, 0.012], { col: FUR.lo, bone: 1 }, 4, 3); }
  s.lens([0, 0.150, 0.600], [0.120, 0.050, 0.020], 0, -0.62, { col: FUR.mid, a2: 1, pat: PAT.mouth, bone: 1 }, 10, 1); for (const d of [1, -1]) for (const e of [0, 1]) if (!far()) s.tube([[0.075 * d, 0.225 + 0.03 * e, 0.690], [0.170 * d, 0.250 + 0.09 * e, 0.720], [0.255 * d, 0.235 + 0.15 * e, 0.700]], [0.007, 0.002], { col: HIDE.claw, bone: NOSE }, 3, 2);
  // helmet: half a boulder with a strap, and the stub of a candle that has dripped all over it
  const H = rock(s, [0, 0.530, 0.235], [0.245, 0.170, 0.225], { seed: 11, n: 15, bone: HELM, rot: [0.22, 0, 0], rough: 0.5, cut: [[[0, -1, 0], 0.42]], rim: 0.018 }); crack(s, H, [[-0.75, 0.25, 0.6], [-0.45, 0.6, 0.55], [-0.5, 0.9, 0.1]], 0.030, { bone: HELM });
  for (const d of [1, -1]) s.tube([[0.225 * d, 0.480, 0.250], [0.300 * d, 0.330, 0.270], [0.200 * d, 0.130, 0.300]], 0.018, { col: SKY.leather, bone: 1 }, 4, 3);
  const wax: Skin = { col: hex('#fff3dc'), col2: hex('#ffd9a0'), pat: PAT.trim, a2: 0.90, bone: HELM }, tip: V3 = [0.030, 0.930, 0.215]; s.loft({ path: [[0.02, 0.640, 0.220], [0.03, 0.780, 0.215], [0.03, 0.900, 0.215], [0.03, 0.905, 0.215]], sec: (t) => { const q = prof([[0, 0.092], [0.35, 0.076], [0.9, 0.074], [1, 0.03]])(t); return [q, q]; }, n: 8, m: 4, ts: 'lin' }, { ...wax, uv: (p) => [0, p.v] });
  for (const [a, l, w] of [[0.5, 0.95, 0.042], [1.9, 0.62, 0.034], [3.4, 1.05, 0.046], [4.9, 0.72, 0.034]] as const) { if (far() && w < 0.04) continue; const q = (k: number): V3 => H.at([Math.sin(a) * k, 1 - k * 0.45, Math.cos(a) * k], 0.008); s.tube([[tip[0] + Math.sin(a) * 0.05, 0.735, tip[2] + Math.cos(a) * 0.05], q(0.45 * l), q(0.95 * l)], [w * 0.7, w * 0.8, w], wax, 4, 3); }
  const T: Tongue[] = [{ at: tip, h: 0.315, w: 0.085, bone: FIRE, blow: 0.30, n: 6, m: 6 }]; blaze(s, T, { sweep: [0.3, -1] });
  // the spade hands: a palm like a shovel, five claws in a fan
  for (const d of [1, -1]) {
    const bone = d > 0 ? ARM : ARM + 1, hip: V3 = [0.265 * d, 0.240, 0.200], palm: V3 = [0.560 * d, 0.105, 0.330]; s.limb(hip, [0.470 * d, 0.165, 0.290], 0.135, 0.085, { col: fade(FUR.lo, FUR.mid, 0.08, 0.32), bone }, { n: 7, m: 4, belly: 0.1 });
    s.ball(palm, [0.185, 0.062, 0.175], { col: fade(HIDE.lo, HIDE.pink, 0.04, 0.16), bone }, 9, 5, undefined, new Euler(0.15, 0.5 * d, -0.22 * d));
    for (let i = 0; i < 5; i++) { if (far() && i % 2) continue; const a = (-0.62 + i * 0.40) * d + 0.50 * d, l = [0.200, 0.255, 0.280, 0.250, 0.190][i], X = Math.sin(a), Z = Math.cos(a), p = (k: number, y: number): V3 => [palm[0] + X * k, palm[1] + y, palm[2] + Z * k]; horn(s, [p(0.105, 0.020), p(0.12 + l * 0.55, 0.030), p(0.12 + l, -0.045)], far() ? 0.072 : 0.052, claw, bone, far() ? { n: -3, m: -2, pow: 0.55, flat: 0.7 } : { n: -4, m: -3, pow: 0.55, flat: 0.7 }); }
    legs.push(new Peg({ hip, knee: [0.42 * d, 0.34, 0.26], foot: [palm[0], 0.0, palm[2]], bone, ph: d > 0 ? 0 : 0.06 }));
  }
  const hind: Peg[] = []; pegPair(s, hind, LEG, 0.2, { hip: [0.200, 0.17, -0.38], knee: [0.330, 0.14, -0.36], foot: [0.325, 0, -0.34], r: [0.100, 0.082, 0.066], skin: { col: fade(HIDE.lo, FUR.mid, 0.06, 0.12) }, n: 6, m: 4 }); for (const d of [1, -1]) paw(s, [0.330 * d, 0.050, -0.320], [0.25 * d, -0.06, 1], 0.095, { col: HIDE.pink }, claw, d > 0 ? LEG : LEG + 1, { curl: 0.3 });
  // the earth it throws up
  { const e: Skin = { col: (p) => mixc(STONE.earthLo, STONE.earth, ss(0.02, 0.26, p.y)), bone: HEAP }; s.loft({ path: (t) => [0.05 * Math.sin(t * 7), 0, 0.66 - 1.75 * t], sec: (t) => { const q = prof([[0, 0.05], [0.14, 0.38], [0.36, 0.46], [0.7, 0.28], [1, 0.03]])(t); return [q, q * (0.62 + 0.10 * Math.sin(t * 26)), 0.03]; }, n: 7, m: 6, ts: 'lin' }, e); const E = { hi: hex('#c98a52'), mid: STONE.earth, lo: STONE.earthLo, edge: hex('#f0bd7c'), bone: HEAP, rim: 0.014 }; for (const [x, y, z, q, sd] of [[0.20, 0.19, 0.38, 0.120, 1], [-0.24, 0.16, 0.20, 0.140, 2], [0.06, 0.25, 0.02, 0.105, 3], [-0.10, 0.19, -0.34, 0.110, 4]] as const) rock(s, [x, y, z], [q, q * 0.8, q], { seed: sd, n: 8, ...E, rough: 0.7 }); for (const [x, z] of [[0.30, 0.10], [-0.30, 0.42], [-0.28, -0.20], [0.16, -0.50]] as const) if (!far()) s.tuft([x, 0.10, z], [x, 0.7, -0.3], 0.20, 0.060, [0, 0, 1], { col: STONE.mossMid, col2: STONE.moss, bone: HEAP }); }
  // a lantern on a bent stick for the crowned
  { const g = (c: V3[], k: number, y = 0): void => { s.tube(c, k, { ...royal(SKY.wood, SKY.gold), uv: () => [0, y], bone: 2 }, 4, 4); }; g([[-0.16, 0.44, -0.02], [-0.24, 0.86, -0.12], [-0.34, 1.12, 0.02], [-0.36, 1.08, 0.16]], 0.022); const L: V3 = [-0.36, 0.93, 0.16]; s.loft({ path: [[L[0], L[1] - 0.12, L[2]], [L[0], L[1] - 0.10, L[2]], [L[0], L[1] + 0.06, L[2]], [L[0], L[1] + 0.07, L[2]], [L[0], L[1] + 0.14, L[2]]], up: [0, 0, 1], sec: (t) => { const q = prof([[0, 0.085], [0.14, 0.062], [0.60, 0.072], [0.68, 0.105], [1, 0.012]])(t); return [q, q]; }, n: -6, m: -6, ts: 'lin' }, { ...royal(hex('#ffcf50'), hex('#fff0b0')), uv: (p) => [0, p.v > 0.2 && p.v < 0.66 ? 1 : 0], bone: 2 }); }
  crown(s, [0.03, 1.130, 0.215], 0.125, HELM); s.paint(0.03, 0.34, 0.60);
  return {
    type: 'woodworm', bones: FIRE + 1, body: s.build(), top: 1.24, head: [HELM, 0, 0.66, 0.22], foot: [0.56, 0.72], dieDur: 0.24, dust: '#b6b2a6', dust2: '#ffb648', half: 0.55,
    pose(r, v) {
      const c = v.walk / (v.scale * 0.66), w = c * TAU, u = ease(v.burrow), dive = pulse(v.burrow), s1 = chomp(v) * v.attack, dead = v.death >= 0, run = v.run; stand(r, v, { h: 0.26, bob: 0.0, stride: 0.66, steps: 1, lunge: 0.10, waddle: 0 });
      // it swims: both hands reach out, dig in, and the body is hauled over them
      if (!dead) { const surge = Math.sin(w - 0.9) * run, f = Math.max(0, flinch(v)); r.joint(1, 0, 0, 0.26, -0.10, 0.10 * surge + 1.10 * dive + 0.20 * u + 0.16 * s1 - 0.20 * f, 0.10 * v.turn + Math.sin(v.clock * 3.1) * 0.4 * v.confuse, 0.05 * Math.sin(v.clock * 2) * (1 - run) * (1 - v.sleep) + Math.sin(v.clock * 6 + v.seed * 5) * 0.14 * v.stun, 0, 0.055 * Math.max(0, Math.sin(w + 0.4)) * run - 1.10 * u + 0.16 * dive - 0.03 * v.sleep, 0.05 * Math.sin(w + 0.2) * run + 0.12 * dive + 0.06 * s1 - 0.10 * f, 1 + 0.03 * surge + 0.10 * f, 1 - 0.04 * surge - 0.16 * f + 0.02 * Math.sin(v.clock * 2.3 + v.seed * 9) * (1 - run), 1); }
      else { const p = popping(v.death), k = ease(v.death / 0.15); r.joint(1, 0, 0, 0.26, 0, -0.1, 0, 2.5 * k * (v.deathDir || 1), 0, p.y + 0.10 * k, 0, p.sx, p.sy, p.sx); }
      for (let i = 1; i < 4; i++) r.joint(1 + i, i, 0, 0.28, zs[i] + 0.11, Math.sin(w - 0.9 - i * 0.9) * 0.09 * run - 0.30 * dive + 0.06 * Math.max(0, flinch(v)), Math.sin(v.clock * 1.8 + i + v.seed * 6) * 0.05 * (1 - run) - v.turn * 0.06, 0);
      { const sn = pulse(fract(v.clock * 0.9 + v.seed) * 2.2) * (1 - v.sleep); r.joint(NOSE, 1, 0, 0.23, 0.680, 0.16 * Math.sin(v.clock * 13) * sn - 0.15 * s1, 0.20 * Math.sin(v.clock * 2.1 + v.seed * 8) * (1 - v.sleep), 0.12 * Math.sin(v.clock * 9) * sn, 0, 0, 0, 1 + 0.14 * Math.sin(v.clock * 17) * sn); }
      if (u > 0.02) { const j = 1 + 0.03 * Math.sin(v.clock * 19); r.root(HEAP, v.x, v.y - 0.02, v.z, v.yaw + Math.sin(w * 0.5) * 0.06, v.pitch, v.roll, v.scale * ease(u * 1.5) * j, v.scale * ease(u * 1.2) * (1 + 0.08 * Math.sin(v.clock * 15))); } else r.hide(HEAP);
      // only the candle looks out of the ridge while it digs
      if (u > 0.85) r.joint(HELM, 0, 0, 0.530, 0.235, 0.10 * Math.sin(v.clock * 9), 0, 0.14 * Math.sin(w * 0.5 + 0.7), 0, -0.455, 0.05); else r.joint(HELM, 1, 0, 0.480, 0.215, -0.07 * Math.sin(w + 0.5) * run + 0.16 * v.sleep - 0.18 * Math.max(0, flinch(v)) - 0.10 * s1, 0, 0.05 * Math.sin(w * 0.5) * run, 0, 0.030 * Math.max(0, Math.sin(w + 1.2)) * run + 0.05 * Math.max(0, flinch(v)), 0);
      flicker(r, v, T, HELM, { fan: 0.38 * run, side: 0.1 * v.turn, k: (1 - 0.45 * v.sleep) * (dead ? 1 - ease((v.death - 0.16) / 0.08) * 0.98 : 1) });
      // hands: planted in the ground frame, so they do not slide
      for (let i = 0; i < 2; i++) { const l = legs[i], F = l.d.foot, d = i ? -1 : 1, f = fract(c + l.d.ph); let z: number, y = 0, x = 0; if (f < 0.55) z = (0.275 - f) * 0.66; else { const q = (f - 0.55) / 0.45; z = lerp(-0.275, 0.275, ease(q)) * 0.66; y = Math.sin(Math.PI * q) * 0.20 * run; x = Math.sin(Math.PI * q) * 0.05; } const dig = v.attack * (i ? Math.sin(v.clock * 11.9 + v.seed * TAU) : -Math.sin(v.clock * 11.9 + v.seed * TAU)); y += Math.max(0, dig) * 0.28; z = z * (0.25 + 0.75 * run) + 0.24 * dig + 0.05 * v.attack; if (v.stun > 0) y += Math.max(0, Math.sin(v.clock * 9 + i * 2.1)) * 0.10 * v.stun;
        if (dead || dive > 0.02 || u > 0.02) { const k = dead ? 1 : Math.max(dive, u), g = dead ? 0 : k; r.pt(1, lerp(F[0], 0.20 * d, g), lerp(F[1] + (dead ? 0.10 : 0), 0.16, g), lerp(F[2] + z, 0.78, g)); } else r.pt(0, F[0] * (1 + 0.08 * v.sleep) + x * d, F[1] + y, F[2] + z); r.peg(l, 1, r.px, r.py, r.pz, v.scale); }
      walkPegs(r, v, hind, { stride: 0.66, duty: 0.55, lift: 0.09 }); if (u > 0.55) { for (const l of hind) r.hide(l.d.bone); } if (u > 0.9) { for (const l of legs) r.hide(l.d.bone); for (const q of [1, 2, 3, 4, NOSE]) r.hide(q); }
    },
  };
}
