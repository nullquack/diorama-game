/** The Spider Queen and a few of her four thousand children. Gloom, both of them: one dark shape, mint eyes, silver where a leg bends (gloom.ts). */
import { clamp01, lerp } from '@/core/math';
import { bite, chomp, ease, flinch, fract, pulse, stand, stepFeet, walkPegs } from '../anim';
import { horn } from '../kit';
import { Leg, type Peg, type Rig } from '../rig';
import { far, hex, mixc, PAT, prof, Sculpt, ss, type Skin, type V3 } from '../sculpt';
import type { PestModel, PestView } from '../types';
import { GLOOM, GLOOM_DUST, nightSkin, wisp } from './gloom';
import { crown, mouth, onHead, pegPair } from './parts';

const IVORY = hex('#fff3dc'), silver = (): Skin => ({ col: GLOOM.silver, col2: hex('#5a5a9a'), pat: PAT.metal, gloss: 0.8 });

export function spiderling(): PestModel {
  const s = new Sculpt(), legs: Peg[] = [], c = far(); // 1 body, 2 abdomen, 3.. legs
  const C: V3 = [0, 0.270, 0.130], R: V3 = [0.195, 0.160, 0.170]; s.ball(C, R, { ...nightSkin(0), pat: PAT.plain, bone: 1 }, 11, 7);
  const A: V3 = [0, 0.350, -0.190], Q: V3 = [0.215, 0.205, 0.235]; s.ball(A, Q, { col: GLOOM.night, gloss: 1, bone: 2 }, 12, 8);
  // the hourglass: the one thing on it that is not night
  const glass = (u: number, v: number): V3 => { const w = 0.045 + 0.55 * Math.abs(v - 0.5) ** 0.9, x = (u - 0.5) * 2 * w, e = 0.35 + (v - 0.5) * 1.40, k = 1.035, sx = Math.sin(x), cx = Math.cos(x); return [A[0] + sx * Math.cos(e - 0.35) * Q[0] * k, A[1] + cx * Math.cos(e) * Q[1] * k, A[2] - cx * Math.sin(e) * Q[2] * k]; };
  s.film(glass, -2, c ? -6 : -8, { col: GLOOM.cold, pat: PAT.glow, bone: 2 });
  for (const d of [1, -1]) {
    s.lens([0.088 * d, 0.300, 0.268], [0.084, 0.088, 0.034], 0.40 * d, 0.34, { col: GLOOM.mint, col2: GLOOM.edge, pat: PAT.slit, gloss: 0.34 * d, bone: 1 }, 12, 2);
    for (const [ya, pi, q] of [[0.34, 0.92, 0.038], [0.98, 0.56, 0.036]] as const) { const h = onHead(C, R, ya * d, pi, 1.0); s.lens(h.p, [q, q, 0.018], h.yaw, h.pitch, { col: GLOOM.mint, col2: GLOOM.night, pat: PAT.slit, gloss: 0.02 * d, bone: 1 }, c ? -5 : 7, 1); }
    horn(s, [[0.042 * d, 0.178, 0.262], [0.050 * d, 0.140, 0.292], [0.034 * d, 0.100, 0.292]], 0.024, { col: IVORY }, 1, { n: -3, m: -2 });
    wisp(s, [[0.07 * d, 0.40, -0.35], [0.12 * d, 0.41, -0.46], [0.10 * d, 0.47, -0.56], [0.03 * d, 0.56, -0.60]], 0.045, 2, { n: c ? -3 : 4, m: c ? -2 : 4, up: [0, 1, 0] }); // spun from smoke
  }
  let b = 3; for (const [z, kx, kz, fx, fz, ph] of [[0.16, 0.29, 0.31, 0.34, 0.45, 0], [0.08, 0.40, 0.13, 0.48, 0.17, 0.5], [0.0, 0.39, -0.11, 0.47, -0.19, 0], [-0.06, 0.30, -0.33, 0.35, -0.50, 0.5]] as const) b = pegPair(s, legs, b, ph, { hip: [0.10, 0.25, z], knee: [kx, 0.52, z * 0.4 + kz], foot: [fx, 0, fz], r: [0.038, 0.034, 0.020], skin: { col: (p) => mixc(GLOOM.night, GLOOM.edge, ss(0.0, 0.5, p.v)), a2: 0.60 }, sock: GLOOM.silver, n: c ? -4 : 5, m: c ? -3 : 5 });
  crown(s, [0, 0.445, 0.10], 0.10, 1); s.paint(0.03, 0.30, 0.66);
  return {
    type: 'spiderling', bones: b, body: s.build(), top: 0.66, head: [1, 0, 0.44, 0.14], foot: [0.38, 0.42], dieDur: 0.24, dust: GLOOM_DUST[0], dust2: GLOOM_DUST[1], half: 0.28,
    pose(r, v) {
      stand(r, v, { h: 0.24, stride: 0.55, bob: 0.05, lunge: 0.20, waddle: 0.06 }); const k = v.death >= 0 ? ease(v.death / 0.15) : 0;
      r.joint(2, 1, 0, 0.29, -0.02, 0.07 * Math.sin(v.clock * 5 + v.seed * 9) - 0.10 * v.run - 0.35 * Math.max(0, chomp(v)) * v.attack + 0.5 * k, 0.18 * Math.sin((v.walk / v.scale) * 11.424), 0, 0, 0, 0, 1 + 0.03 * Math.sin(v.clock * 4)); walkPegs(r, v, legs, { stride: 0.55, duty: 0.52, lift: 0.15 });
      if (k > 0) for (const l of legs) { const F = l.d.foot; r.pt(1, lerp(F[0] * 1.1, F[0] * 0.18, k), lerp(0.06, 0.10, k), lerp(F[2], 0.02 + F[2] * 0.25, k)); r.peg(l, 1, r.px, r.py, r.pz, v.scale); } // curls up
    },
  };
}

// ------------------------------------------------------------------ the Queen
/** middle and half axes of the pearl she is proud of, and of her small head */
const PEARL: V3 = [0, 2.02, -0.98], PR: V3 = [0.90, 0.84, 1.02], HEAD: V3 = [0, 2.02, 1.06], HR: V3 = [0.44, 0.40, 0.42], BAG: V3 = [0, 1.20, -2.06];
/** the veil, from the crown to the train: where along her, middle, half width, half height, how far round */
const VEIL = { z: prof([[0, 0.98], [0.16, 0.66], [0.30, 0.20], [0.46, -0.36], [0.66, -1.02], [0.84, -1.66], [1, -2.22]]), y: prof([[0, 2.02], [0.16, 2.02], [0.30, 1.99], [0.46, 2.03], [0.84, 2.04], [1, 1.98]]), w: prof([[0, 0.475], [0.16, 0.500], [0.30, 0.50], [0.46, 0.80], [0.66, 0.965], [0.84, 0.78], [1, 0.66]]), h: prof([[0, 0.435], [0.16, 0.470], [0.30, 0.47], [0.46, 0.745], [0.66, 0.905], [0.84, 0.73], [1, 0.52]]), a: prof([[0, 1.32], [0.16, 1.26], [0.30, 1.05], [0.46, 0.72], [0.66, 0.60], [0.84, 0.66], [1, 0.72]]) };
export function spider(): PestModel {
  const s = new Sculpt(), legs: Leg[] = [], c = far();
  // 1 thorax, 2 abdomen, 3 the bag of eggs, 4/5 fangs, 6 7 / 8 9 arms, 10 head, 11 the front of the veil, 12.. legs (3 each)
  s.ball([0, 1.60, 0.36], [0.44, 0.40, 0.56], { ...nightSkin(0), pat: PAT.plain, bone: 1 }, 14, 9); s.tube([[0, 1.72, 0.55], [0, 1.88, 0.80], [0, 1.96, 0.95]], [0.26, 0.20, 0.22], { col: GLOOM.night, bone: (p) => [1, 10, ss(0.3, 0.9, p.v)] }, 9, 4); s.tube([[0, 1.66, 0.05], [0, 1.80, -0.20]], [0.20, 0.17], { col: GLOOM.night, bone: 1 }, 8, 2);
  s.ball(PEARL, PR, { col: hex('#4a3c96'), col2: hex('#1a1440'), pat: PAT.metal, gloss: 1, bone: 2 }, 24, 17);
  veil(s, c);
  eggs(s, c);
  // a ruff of smoke, where the veil leaves her neck free
  for (let i = 0; i < 8; i++) { const a = 1.35 + i / 7 * 3.58, x = Math.sin(a), y = Math.cos(a), l = 0.40 + 0.10 * (i % 2); wisp(s, [[x * 0.22, 1.86 + y * 0.18, 0.78], [x * (0.26 + l * 0.5), 1.86 + y * (0.20 + l * 0.45), 0.80], [x * (0.26 + l * 0.95), 1.86 + y * (0.20 + l * 0.8), 0.66], [x * (0.26 + l), 1.90 + y * (0.20 + l * 0.72), 0.46]], 0.125, 1, { flat: 0.4, up: [x, y, 0.4], m: 5 }); }
  // the face: a dark drop, eight lights
  s.loft({ path: [[0, 2.02, 0.62], [0, 2.05, 0.98], [0, 1.98, 1.34], [0, 1.86, 1.52]], sec: ((w) => (t: number): [number, number, number] => { const q = w(t); return [q, q * 0.92, q * 0.94]; })(prof([[0, 0.10], [0.16, 0.34], [0.40, 0.445], [0.68, 0.385], [0.90, 0.20], [1, 0.02]])), n: 17, m: 12, ts: 'lin' }, { ...nightSkin(0), pat: PAT.plain, bone: 10 });
  for (const d of [1, -1]) {
    s.lens([0.190 * d, 2.030, 1.500], [0.182, 0.206, 0.075], 0.42 * d, 0.30, { col: GLOOM.mint, col2: GLOOM.edge, pat: PAT.slit, gloss: 0.62 * d, bone: 10 }, 18, 2, -0.16 * d);
    for (const [ya, pi, q] of [[0.25, 0.78, 0.098], [0.74, 0.60, 0.086], [1.14, 0.30, 0.074]] as const) { const h = onHead([0, 2.03, 1.10], [0.46, 0.43, 0.46], ya * d, pi, 0.99); s.lens(h.p, [q, q * 1.06, q * 0.5], h.yaw, h.pitch, { col: GLOOM.mint, col2: GLOOM.edge, pat: PAT.slit, gloss: 0.30 * d, bone: 10 }, c ? -8 : 11, 1); } // six more that rise like the points of a crown
    horn(s, [[0.100 * d, 1.800, 1.420], [0.145 * d, 1.650, 1.500], [0.120 * d, 1.480, 1.500], [0.060 * d, 1.360, 1.430]], 0.066, { col: IVORY, gloss: 0.6 }, d > 0 ? 4 : 5, { n: 6, m: 6, pow: 0.7 });
    arm(s, d, c);
  }
  mouth(s, [0, 1.93, 1.28], [0.30, 0.24, 0.26], { pitch: -0.30, r: [0.120, 0.072], skin: GLOOM.night, fang: 0.2, bone: 10, sink: 0.98 });
  // a diadem of silver in front of the veil
  s.loft({ path: (t) => { const a = (t - 0.5) * 2.7; return [Math.sin(a) * 0.478, 2.02 + Math.cos(a) * 0.440, 0.985]; }, sec: () => [0.052, 0.028], n: 5, m: c ? 8 : 14, ts: 'lin', up: [0, 0, 1] }, { ...silver(), bone: 10 });
  for (const [a, l, q] of [[0, 0.60, 0.072], [0.50, 0.40, 0.056], [-0.50, 0.40, 0.056], [0.98, 0.27, 0.046], [-0.98, 0.27, 0.046]] as const) { const x = Math.sin(a), y = Math.cos(a); horn(s, [[x * 0.44, 2.02 + y * 0.40, 0.985], [x * (0.47 + l * 0.35), 2.02 + y * 0.43 + l * 0.50, 0.985 - l * 0.06], [x * (0.47 + l * 0.42), 2.02 + y * 0.43 + l, 0.985 - l * 0.28]], q, silver(), 10, { n: 5, m: 4, flat: 0.55, pow: 0.9 }); }
  let b = 12; const L: { hip: V3; knee: V3; ankle: V3; foot: V3; ph: number }[] = [
    { hip: [0.30, 1.56, 0.78], knee: [0.98, 3.06, 1.66], ankle: [1.34, 1.22, 2.44], foot: [1.50, 0, 2.84], ph: 0 }, { hip: [0.40, 1.54, 0.52], knee: [1.62, 3.20, 1.00], ankle: [2.34, 1.18, 1.28], foot: [2.66, 0, 1.42], ph: 0.5 },
    { hip: [0.40, 1.54, 0.22], knee: [1.66, 3.06, -0.06], ankle: [2.34, 1.12, -0.42], foot: [2.62, 0, -0.58], ph: 0 }, { hip: [0.30, 1.56, -0.02], knee: [1.26, 3.30, -1.02], ankle: [1.78, 1.24, -2.10], foot: [1.98, 0, -2.62], ph: 0.5 }];
  for (const o of L) for (const d of [1, -1]) {
    const m = (p: V3): V3 => [p[0] * d, p[1], p[2]], hip = m(o.hip), knee = m(o.knee), ankle = m(o.ankle), foot = m(o.foot), out = Math.hypot(knee[0], knee[2] - 0.3), ox = knee[0] / out, oz = (knee[2] - 0.3) / out;
    s.limb(hip, knee, 0.125, 0.070, { col: GLOOM.night, col2: GLOOM.silver, a2: 0.88, pat: PAT.trim, bone: b }, { n: 7, m: 7, belly: 0.03 }); s.limb(knee, ankle, 0.086, 0.046, { col: GLOOM.night, col2: GLOOM.silver, pat: PAT.stripe, a2: 0.15, uv: (p) => [0, p.v * 3 + 0.25], bone: b + 1 }, { n: 7, m: 7 });
    horn(s, [knee, [knee[0] + ox * 0.04, knee[1] + 0.20, knee[2] + oz * 0.04], [knee[0] + ox * 0.14, knee[1] + 0.40, knee[2] + oz * 0.14]], 0.080, silver(), b + 1, { n: 5, m: 3 }); // a thorn of silver at the bend
    s.tube([ankle, [(ankle[0] + foot[0]) / 2, (ankle[1] + foot[1]) / 2, (ankle[2] + foot[2]) / 2], [foot[0], 0.0, foot[2]]], [0.048, 0.036, 0.010], { col: GLOOM.night, col2: GLOOM.silver, a2: 0.66, pat: PAT.trim, bone: b + 2 }, 6, 4);
    legs.push(new Leg({ hip, knee, ankle, foot, bone: b, ph: o.ph + (d > 0 ? 0 : 0.5) })); b += 3;
  }
  crown(s, [0, 3.06, 0.86], 0.24, 10); s.paint(0.15, 1.3, 0.66); const mid = [0, 1, 1, 0, 0, 1, 1, 0], NF = 80;
  return {
    type: 'spider', bones: b, body: s.build(), top: 3.5, head: [10, 0, 2.6, 1.0], foot: [1.5, 1.7], dieDur: QUEEN_DIES, dust: GLOOM_DUST[0], dust2: GLOOM_DUST[1], half: 1.4,
    pose(r, v, env) {
      if (!v.mem) v.mem = new Float32Array(NF + 4); const dead = v.death >= 0; if (dead) return farewell(r, v, env, legs, mid);
      const w = v.actW, p0 = v.actP, t = v.clock, roar = v.act === 'roar' ? w : 0, brood = v.act === 'summon' ? w : 0, draw = v.act === 'spit' ? w * ease(p0 / 0.38) * (1 - ease((p0 - 0.40) / 0.08)) : v.act === 'windup' ? w : 0, spit = v.act === 'spit' ? pulse((p0 - 0.38) / 0.55) * w : 0, q = v.attack > 0.01 ? chomp(v) * v.attack : 0, back = Math.max(0, -q), hit = Math.max(0, q), rear = Math.max(roar, draw * 0.55, back * 0.35);
      r.root(0, v.x, v.y, v.z, v.yaw, v.pitch * 0.5, v.roll * 0.5, v.scale); const br = Math.sin(t * 1.6 + v.seed * 6), step = (v.walk / v.scale) * 1.9, f = flinch(v), shake = Math.sin(t * 15) * roar;
      // she walks like somebody crossing a wet lawn: the body hangs almost still between the legs, high up
      const y = 0.050 * br + 0.06 * Math.sin(step * 2) * v.run - 0.72 * v.sleep - 0.30 * brood + 0.30 * rear - 0.10 * f - 0.22 * spit - 0.20 * hit, pitch = -0.04 - 0.34 * rear + 0.20 * brood + 0.16 * spit + 0.24 * hit - 0.07 * f, roll = Math.sin(step) * 0.045 * v.run + Math.sin(t * 6) * 0.10 * v.stun, yaw = v.turn * 0.05 + Math.sin(step) * 0.04 * v.run + v.confuse * 0.4 * Math.sin(t * 3) + 0.03 * shake;
      r.joint(1, 0, 0, 1.56, 0.30, pitch, yaw, roll, 0, y, 0.55 * spit + 0.45 * hit - 0.20 * back - 0.06 * f);
      r.joint(2, 1, 0, 1.74, -0.06, 0.05 * br - 0.42 * brood + 0.30 * rear - 0.20 * spit + 0.05 * Math.sin(step * 2 + 1) * v.run - 0.10 * v.sleep, -yaw * 0.8 + 0.06 * Math.sin(t * 1.0), Math.sin(step + 0.8) * 0.07 * v.run, 0, 0, 0, 1 + 0.014 * br + 0.05 * brood * Math.sin(t * 11));
      const sw = 1 + 0.05 * Math.sin(t * 3.2) + 0.16 * brood * (0.6 + 0.4 * Math.sin(t * 13)); r.joint(3, 2, 0, 1.78, -1.90, 0.16 * Math.sin(t * 1.5) + 0.20 * Math.sin(step * 2 - 0.9) * v.run - pitch * 0.8 - 0.5 * brood, 0, 0.14 * Math.sin(t * 1.2 + 1) + 0.16 * Math.sin(step - 0.7) * v.run, 0, 0, 0, sw);
      r.joint(10, 1, 0, 1.86, 0.74, 0.05 * Math.sin(t * 1.2) - 0.18 * rear + 0.52 * v.sleep + 0.10 * spit + 0.16 * hit - 0.10 * brood, 0.24 * Math.sin(t * 0.7 + v.seed * 5) * (1 - rear) * (1 - v.sleep) * (1 - v.attack), 0.09 * Math.sin(t * 0.55) + 0.05 * Math.sin(step) * v.run + 0.05 * shake);
      r.joint(11, 10, 0, 2.42, 0.96, 0.025 * Math.sin(t * 2.1) + 0.03 * Math.sin(step * 2 - 1.1) * v.run + 0.10 * f + 0.10 * rear, 0, 0.02 * Math.sin(t * 1.4));
      const gape = Math.max(bite(v) * 0.7, rear, spit, brood * 0.5); for (const d of [1, -1]) {
        r.joint(d > 0 ? 4 : 5, 10, 0.10 * d, 1.80, 1.42, -0.55 * gape, 0, d * (0.02 + 0.34 * gape)); const a = d > 0 ? 6 : 8, spin = t * 5.2 + (d > 0 ? 0 : 2.6), busy = (1 - rear) * (1 - spit) * (1 - v.sleep) * (1 - brood); // the hands wind silk, always
        r.joint(a, 1, 0.26 * d, 1.62, 0.80, 0.10 * Math.sin(spin) * busy - 1.00 * rear - 0.45 * spit - 0.90 * brood, d * (0.30 * rear + 0.35 * brood + 0.05 * Math.cos(spin) * busy), 0); r.joint(a + 1, a, 0.48 * d, 1.42, 1.28, -0.14 * Math.cos(spin) * busy - 0.35 * rear - 0.50 * spit - 0.30 * brood, d * (0.06 * Math.sin(spin) * busy - 0.45 * brood), 0);
      }
      stepFeet(r, v, env, legs, v.mem, { group: mid, reach: 0.72, dur: 0.32, lift: 0.80, lead: 0.28 }); const M = v.mem;
      for (let i = 0; i < legs.length; i++) {
        const l = legs[i], d = l.side; let x = M[i * 10], fy = M[i * 10 + 1], z = M[i * 10 + 2];
        if (i < 2 && Math.max(rear, hit * 0.8) > 0.02) { const wv = Math.sin(t * 7 + i * 1.7) * 0.20 * roar; r.pt(1, d * lerp(1.55, 0.95, hit), lerp(3.55, 1.10, hit) + wv, lerp(2.35, 3.10, hit) - wv * 0.5); const e = ease(Math.min(1, Math.max(rear * 1.5, hit))); x = lerp(x, r.px, e); fy = lerp(fy, r.py, e); z = lerp(z, r.pz, e); } else if (v.act === 'sweep') fy += 0.6 * pulse(fract(p0 * 2 + i * 0.2)) * w; else if (v.stun > 0) fy += Math.max(0, Math.sin(t * 7 + i * 2.1)) * 0.25 * v.stun;
        r.leg(l, 1, x, fy, z, v.scale, 0);
      }
      if (!v.act && v.attack < 0.1) v.blink = Math.max(v.blink, 0.26 * (1 - v.phase)); // heavy lidded, until she is not
    },
  };
}
export const QUEEN_DIES = 3.2;
/** She draws her legs in, sits down in them, and the veil sinks over her face. Then there is only silk. */
function farewell(r: Rig, v: PestView, env: { ground(x: number, z: number): number }, legs: Leg[], mid: number[]): void {
  const t = v.death, M = v.mem!, a = pulse(clamp01(t / 0.7)), b = ease((t - 0.35) / 1.15), c = ease((t - 1.25) / 0.95), e = ease((t - 2.45) / 0.70), d = v.deathDir, tr = Math.sin(t * 24) * 0.035 * clamp01(1.5 - t); void env; void mid;
  r.root(0, v.x, v.y, v.z, v.yaw, v.pitch * 0.5, v.roll * 0.5, v.scale);
  r.joint(1, 0, 0, 1.56, 0.30, -0.42 * a + 0.16 * b, 0.10 * d * b + tr, (0.10 * b + tr) * d, 0, 0.35 * a - 1.12 * b, -0.25 * a); r.joint(2, 1, 0, 1.74, -0.06, 0.30 * a - 0.20 * b, 0.10 * d * b, 0.06 * d * b, 0, -0.10 * b, 0); r.joint(3, 2, 0, 1.78, -1.90, 0.35 * b + 0.3 * a, 0, 0.3 * d * b, 0, 0.05 * b, 0, lerp(1, 0.72, b));
  r.joint(10, 1, 0, 1.86, 0.74, -0.45 * a + 0.72 * b, 0.12 * d * b, 0.20 * d * b, 0, -0.10 * b, 0); r.joint(11, 10, 0, 2.42, 0.96, 0.10 * a + 0.62 * c, 0, 0, 0, 0.04 * c, 0.50 * c, lerp(1, 1.20, c), lerp(1, 1.10, c), lerp(1, 1.10, c));
  for (const q of [1, -1]) { r.joint(q > 0 ? 4 : 5, 10, 0.10 * q, 1.80, 1.42, -0.5 * a, 0, q * 0.3 * a); const k = q > 0 ? 6 : 8; r.joint(k, 1, 0.26 * q, 1.62, 0.80, -1.1 * a + 0.5 * b, q * (0.4 * a - 0.3 * b), 0); r.joint(k + 1, k, 0.48 * q, 1.42, 1.28, -0.4 * a + 0.3 * b, -q * 0.3 * b, 0); }
  const fresh = M[9] === 0; for (let i = 0; i < legs.length; i++) { const l = legs[i], F = l.d.foot, k = ease((t - 0.30 - (i >> 1) * 0.09) / 0.80); r.pt(0, F[0], 0, F[2]); const x0 = fresh ? r.px : M[i * 10], y0 = fresh ? r.py : M[i * 10 + 1], z0 = fresh ? r.pz : M[i * 10 + 2]; const g = lerp(0.62, 0.44, c); r.pt(0, F[0] * g, -lerp(0.62, 0.80, c), 0.15 + F[2] * g); r.leg(l, 1, lerp(x0, r.px, k), lerp(y0, r.py, k) + Math.sin(Math.PI * k) * 0.35, lerp(z0, r.pz, k), v.scale, 0); }
  if (e > 0) { const k = lerp(1, 0.10, e), y0 = v.y + 0.02; for (let i = 0, o = r.o + 4; i < 36; i++, o += 12) { for (let j = 0; j < 3; j++) r.M[o + j] *= k; r.M[o + 3] = y0 + (r.M[o + 3] - y0) * k; } } // nothing holds the silk up any more
  v.blink = Math.max(v.blink, c * 0.96);
}
/** Silk from the crown down her back: pleats, a seam of light along the hem, and five long points at the end. */
function veil(s: Sculpt, c: boolean): void {
  const T = 5, per = c ? 2 : 4, at = (u: number, v: number): V3 => { const q = u * T, i = Math.min(T - 1, Math.floor(q)), tri = 1 - Math.abs(2 * (q - i) - 1), end = lerp(0.84, [0.94, 0.98, 1, 0.98, 0.94][i], tri), t = v * end, a = (u - 0.5) * 2 * VEIL.a(t), pl = 1 + 0.045 * (tri - 0.5) * ss(0.02, 0.3, t), lift = 0.10 * ss(0.80, 1, t); return [Math.sin(a) * VEIL.w(t) * pl, VEIL.y(t) + Math.cos(a) * VEIL.h(t) * pl + lift, VEIL.z(t)]; };
  const k: Skin = { col: hex('#a99be8'), col2: hex('#f1ecff'), a2: 0.35, pat: PAT.membrane, uv: (p) => { const q = p.u * T, i = Math.min(T - 1, Math.floor(q + 1e-6)); return [1 - Math.abs(2 * (q - i) - 1), p.v]; }, bone: (p) => (p.v < 0.30 ? [11, 11, 0] : [11, 2, ss(0.30, 0.47, p.v)]) };
  s.film(at, -T * per, c ? -9 : 18, k);
}
const EGG = hex('#22a98c');
/** What she keeps behind her: ten lights in a net, the lower ones in the shade of the others. */
function eggs(s: Sculpt, c: boolean): void {
  const [, y, z] = BAG; for (const [x, h, q, R] of [[0, 0.02, 0.10, 0.27], [0.25, 0.16, 0.0, 0.21], [-0.25, 0.14, 0.02, 0.21], [0.22, -0.16, -0.06, 0.22], [-0.21, -0.18, -0.04, 0.21], [0.02, -0.06, -0.28, 0.24], [0.02, 0.30, -0.06, 0.20], [0.0, -0.34, -0.02, 0.19], [0.20, 0.06, -0.26, 0.17], [-0.21, 0.06, -0.26, 0.17]] as const) s.ball([x, y + h, z + q], R, { col: mixc(EGG, GLOOM.mint, ss(-0.36, 0.22, h - 0.25 * Math.abs(x))), pat: PAT.glow, bone: 3 }, c ? 7 : 9, c ? 5 : 6);
  const net: Skin = { col: hex('#e9e2ff'), bone: 3 }; for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.5, x = Math.sin(a), q = Math.cos(a); s.tube([[0, y + 0.62, z + 0.14], [x * 0.33, y + 0.34, z + q * 0.33], [x * 0.47, y - 0.04, z - 0.02 + q * 0.45], [x * 0.28, y - 0.44, z - 0.02 + q * 0.28], [0, y - 0.60, z - 0.02]], [0.030, 0.026, 0.026, 0.026, 0.030], net, c ? -3 : 4, c ? 6 : 10); }
  s.tube([[0, PEARL[1] - 0.24, PEARL[2] - 0.94], [0, y + 0.60, z + 0.14]], [0.10, 0.045], { ...net, col: (p) => mixc(GLOOM.night, hex('#e9e2ff'), ss(0.2, 0.7, p.v)) }, 6, 3);
}
/** A thin arm in two pieces. The left one holds the ball of silk both of them wind on. */
function arm(s: Sculpt, d: number, c: boolean): void {
  const a = d > 0 ? 6 : 8, E: V3 = [0.48 * d, 1.42, 1.28], H: V3 = [0.19 * d, 1.26, 1.66]; s.limb([0.26 * d, 1.62, 0.80], E, 0.085, 0.060, { col: GLOOM.night, bone: a }, { n: 6, m: 5 }); s.limb(E, H, 0.064, 0.044, { col: GLOOM.night, col2: GLOOM.silver, pat: PAT.trim, a2: 0.74, bone: a + 1 }, { n: 6, m: 5 });
  for (const q of [-0.5, 0.5]) horn(s, [[H[0], H[1], H[2] + 0.02], [H[0] - 0.05 * d, H[1] + q * 0.12, H[2] + 0.14], [H[0] - 0.13 * d, H[1] + q * 0.10, H[2] + 0.19]], 0.028, { col: GLOOM.night }, a + 1, { n: -4, m: -2 });
  if (d > 0) s.ball([0, 1.26, 1.80], 0.155, { col: hex('#f1ecff'), col2: hex('#c3b7f2'), pat: PAT.stripe, a2: 0.24, uv: (p) => [0, p.v < 0.52 ? (p.y * 0.8 + p.x * 0.6) * 21 : (p.y * 0.45 - p.x * 0.9) * 19], bone: a + 1 }, 12, 8); // wound this way, then that way
}
