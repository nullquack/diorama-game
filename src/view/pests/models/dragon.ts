/**
 * THE ASH DRAGON, the last boss. Her own fire went out. What is left is a cage of ribs round a cold hearth, torn wings, and horns like burnt branches.
 *
 * One idea carries the whole drawing: she has burnt from the ends inwards. Nose, horns, fingers, feet and the end of the tail are coal; the middle is chalk and ash. And there is ONE light, in the cage:
 *   dark = she flies · WHITE = she draws breath, get out of the way · ORANGE = she is out of breath, hit her now. It is always the same place, seen from above between the ribs.
 *
 * The movement is written as key drawings (KEY below): one row of numbers for each pose, mixed by the weight of the act. To change a pose, change its row.
 * `v.alt` says whether she stands on the ground (0.3 in the tower game, 0 at night) or flies; her feet are planted there and step when she turns.
 */
import { clamp01, damp, lerp } from '@/core/math';
import { cycle, ease, flinch, fract, pulse, stepFeet } from '../anim';
import { chain, plate } from '../chain';
import { backRow } from '../dragon';
import { blaze, flicker, type Tongue } from '../fire';
import { crystal, horn, paw } from '../kit';
import { Leg, type Rig } from '../rig';
import { DETAIL, far, hex, mixc, PAT, prof, Sculpt, ss, type BoneW, type Col, type Pt, type Skin, type V3 } from '../sculpt';
import type { PestModel, PestView } from '../types';
import { wing, type Wing } from '../wings';
import { crown } from './parts';
import { falling } from './stone';

const BODY = 1, CAGE = 2, HIPS = 3, NECK = 4, HEAD = 9, JAW = 10, TONGUE = 11, TAIL = 12, FORE = 18, HIND = 22, EMBER = 28, CHILL = 29, COLD = 30, PLUME = 31, SPARK = 34, FLAKE = 35, THROAT = 37, WING = 39, BONES = WING + 12;
/** height of the body when she stands on all fours */
const H = 1.30, TAU = 6.28318;
const C = {
  chalk: hex('#f6efe6'), ash: hex('#b3a7c6'), dusk: hex('#6f658c'), coal: hex('#2b2547'), soot: hex('#17132b'), rim: hex('#453a66'),
  skin: hex('#2b2336'), hem: hex('#8f8593'), ember: hex('#ff7a1a'), wine: hex('#5c1226'), cold: hex('#a5e2ff'), white: hex('#f2fbff'), steel: hex('#4f7fd0'), eye: hex('#d4f4ff'), tongue: hex('#a4627c'),
} as const;
/** chalk on top, ash in the shade; for anything lofted (u = 0.5 is the back) */
const pale = (p: Pt): Col => mixc(C.dusk, mixc(C.ash, C.chalk, ss(0.28, 0.44, Math.min(p.u, 1 - p.u))), ss(0.08, 0.26, Math.min(p.u, 1 - p.u)));

/** the same with soot in the folds: dark rings under throat, chest and tail that run out on the flanks */
const folded = (bands: number, width = 0.26): Omit<Skin, 'bone'> => ({ col: pale, col2: C.coal, pat: PAT.stripe, a2: (p) => width * ss(0.36, 0.10, Math.min(p.u, 1 - p.u)), uv: (p) => [0, p.v * bands + 0.9 * Math.min(p.u, 1 - p.u)] });

/** a burnt branch: crooked, blunt at the end, with pale ash on the tips */
function branch(s: Sculpt, pts: V3[], r0: number, r1: number, bone: number, o: { n?: number; m?: number; snapped?: boolean } = {}): void {
  s.loft({ path: pts, sec: (t) => { const q = lerp(r0, r1, Math.pow(t, 0.8)) * (1 + 0.10 * Math.sin(t * 17)); return [q, q * 0.9]; }, n: o.n ?? 6, m: o.m ?? 6, ts: 'lin' }, { col: (p) => (o.snapped ? (p.v > 0.99 ? C.chalk : mixc(C.soot, C.coal, p.v)) : mixc(mixc(C.soot, C.coal, ss(0, 0.5, p.v)), C.ash, ss(0.70, 1, p.v))), bone });
}
/** Her head: the one dragon skull (see ../dragon.ts), longer, hollow under the eyes, with a nose that hangs. Brows slope OUTWARDS: she is not angry, she is cold. Sculpted facing +z round its own joint, k = its length. */
function ashHead(s: Sculpt, at: V3, k: number): { hinge: V3; top: V3; mouth: V3 } {
  const v0 = s.count, hinge: V3 = [0, -0.040, 0.050], maw = hex('#2a0f26'), L0 = -0.14, L1 = 0.61, tz = (z: number): number => (z - L0) / (L1 - L0);
  const axis = prof([[0, 0.000], [0.22, 0.045], [0.44, 0.016], [0.72, -0.010], [0.90, -0.030], [1, -0.066]]), wide = prof([[0, 0.100], [0.20, 0.176], [0.36, 0.134], [0.54, 0.090], [0.80, 0.082], [0.94, 0.062], [1, 0.022]]), high = prof([[0, 0.085], [0.22, 0.126], [0.44, 0.084], [0.66, 0.058], [0.86, 0.062], [1, 0.020]]), low = prof([[0, 0.085], [0.25, 0.070], [0.5, 0.046], [0.86, 0.036], [1, 0.014]]);
  const bone = (p: Pt): Col => mixc(mixc(C.dusk, mixc(C.ash, C.chalk, ss(0.02, 0.07, p.y)), ss(-0.07, 0.00, p.y)), C.soot, ss(0.47, 0.56, p.z + 0.25 * Math.max(0, 0.03 - p.y)));
  s.loft({ path: (t) => [0, axis(t), lerp(L0, L1, t)], sec: (t) => [wide(t), high(t), low(t)], n: 12, m: 11, ts: 'lin', e: 2.5, up: [0, 1, 0] }, { col: bone, bone: HEAD });
  s.loft({ path: [[0, -0.044, 0.06], [0, -0.030, 0.32], [0, -0.058, 0.56]], sec: (t) => [prof([[0, 0.126], [0.5, 0.086], [1, 0.058]])(t), 0.010, 0.026], n: 6, m: 3, ts: 'lin', up: [0, 1, 0] }, { col: maw, bone: HEAD });
  // jaw, and a tongue of its own: it hangs out when she has no breath left
  const jl = (t: number): number => hinge[2] - 0.05 + 0.455 * t, jy = (t: number): number => -0.076 + 0.030 * t * t, jw = prof([[0, 0.136], [0.3, 0.126], [0.68, 0.078], [0.92, 0.056], [1, 0.020]]), jd = prof([[0, 0.060], [0.35, 0.056], [0.8, 0.038], [1, 0.014]]);
  s.loft({ path: (t) => [0, jy(t), jl(t)], sec: (t) => [jw(t), 0.016, jd(t)], n: 8, m: 7, ts: 'lin', up: [0, 1, 0] }, { col: (p) => mixc(mixc(C.dusk, C.ash, ss(-0.12, -0.085, p.y)), C.soot, ss(0.32, 0.42, p.z)), bone: JAW });
  s.loft({ path: (t) => [0, jy(t) + 0.016, jl(0.08 + t * 0.82)], sec: (t) => [jw(0.08 + t * 0.82) * 0.80, 0.010, 0.004], n: 6, m: 3, ts: 'lin', up: [0, 1, 0] }, { col: maw, bone: JAW });
  s.loft({ path: [[0, -0.050, 0.06], [0, -0.034, 0.20], [0, -0.030, 0.34]], sec: (t) => [prof([[0, 0.056], [0.6, 0.050], [1, 0.014]])(t), 0.016, 0.010], n: 6, m: 5, ts: 'lin', up: [0, 1, 0] }, { col: (p) => mixc(C.wine, C.tongue, ss(0.05, 0.25, p.z)), bone: TONGUE });
  // the cold light: in the mouth, and out through the windows in her cheeks, where it is seen from above
  s.ball([0, -0.060, 0.190], [0.098, 0.062, 0.190], { col: C.white, pat: PAT.glow, bone: COLD }, 8, 5);
  for (const d of [1, -1]) {
    const fold = (u: number, v: number): V3 => { const z = 0.045 + 0.225 * u * (1 - 0.25 * Math.sin(Math.PI * v)), x = wide(tz(z)) * (0.90 - 0.02 * v) - 0.030 * Math.sin(Math.PI * v) * (1 - u); return [x * d, -0.028 - 0.052 * v, z]; }, sk: Skin = { col: maw, col2: C.coal, pat: PAT.stripe, a2: 0.40, uv: (p) => [0, p.u * 2.4], bone: (p) => [HEAD, JAW, ss(0.1, 0.9, p.v)] }; s.film(fold, 3, 2, sk, d > 0); s.film(fold, 3, 2, { ...sk, shade: 0.7 }, d < 0);
    // a hole where an eye should be warm, open to the sky like in a skull, and deep in it a weary light: the lid falls outwards
    s.lens([0.116 * d, 0.088, 0.172], [0.100, 0.074, 0.016], 0.98 * d, 0.58, { col: C.soot, bone: HEAD }, 10, 1, -0.30 * d); s.lens([0.124 * d, 0.094, 0.179], [0.064, 0.050, 0.020], 0.98 * d, 0.58, { col: C.eye, col2: C.soot, pat: PAT.lamp, gloss: -0.62 * d, bone: HEAD }, 12, 2, -0.22 * d);
    s.lens([0.158 * d, -0.010, 0.095], [0.070, 0.026, 0.012], 1.35 * d, 0.05, { col: C.soot, bone: HEAD }, 8, 1); s.lens([0.160 * d, -0.010, 0.095], [0.062, 0.022, 0.018], 1.35 * d, 0.05, { col: C.cold, pat: PAT.glow, bone: COLD }, 8, 1);
    // the brow: a thin edge of bone, highest in the middle of the forehead, that hangs down past the cheek
    s.loft({ path: [[0.014 * d, 0.108, 0.275], [0.072 * d, 0.158, 0.190], [0.158 * d, 0.146, 0.116], [0.224 * d, 0.062, 0.070], [0.262 * d, -0.052, 0.030]], up: [0.25 * d, 0.9, 0.35], sec: (t) => { const k = prof([[0, 0.016], [0.3, 0.032], [0.7, 0.026], [1, 0.004]])(t); return [k, k * 0.8, k * 0.6]; }, n: 5, m: 8, ts: 'lin' }, { col: (p) => mixc(C.chalk, C.coal, ss(0.55, 0.95, p.v)), bone: HEAD });
    horn(s, [[0.135 * d, -0.070, 0.060], [0.205 * d, -0.120, -0.050], [0.225 * d, -0.205, -0.140], [0.200 * d, -0.300, -0.170]], 0.032, { col: (p) => mixc(C.ash, C.chalk, p.v) }, JAW, { n: 5, m: 5 });
    // burnt branches. The right one has lost its crown
    const X = (p: V3): V3 => [p[0] * d, p[1], p[2]], A: V3[] = [[0.085, 0.090, -0.010], [0.165, 0.205, -0.110], [0.285, 0.245, -0.275], [0.400, 0.350, -0.385], [0.480, 0.480, -0.560], [0.600, 0.580, -0.690]].map((p) => X(p as V3)), whole = d > 0;
    branch(s, whole ? A : A.slice(0, 5), 0.066, whole ? 0.014 : 0.034, HEAD, { n: 7, m: whole ? 9 : 7, snapped: !whole });
    branch(s, [A[2], X([0.335, 0.370, -0.205]), X([0.320, 0.520, -0.185])], 0.040, 0.010, HEAD, { n: 5, m: 4 }); branch(s, [A[3], X([0.560, 0.345, -0.350]), X(whole ? [0.720, 0.420, -0.430] : [0.660, 0.400, -0.360])], 0.042, 0.010, HEAD, { n: 5, m: 4 });
    if (whole) { branch(s, [A[4], X([0.430, 0.620, -0.680]), X([0.455, 0.760, -0.840])], 0.034, 0.010, HEAD, { n: 5, m: 4 }); if (!far()) branch(s, [X([0.555, 0.345, -0.348]), X([0.620, 0.290, -0.240]), X([0.640, 0.320, -0.140])], 0.022, 0.008, HEAD, { n: 4, m: 3 }); } else if (!far()) branch(s, [A[1], X([0.225, 0.180, 0.010]), X([0.215, 0.240, 0.090])], 0.030, 0.010, HEAD, { n: 4, m: 3 });
    // teeth: uneven, and too many of them show
    const T: [number, number, number][] = far() ? [[0.46, 0.075, 0.018], [0.32, 0.05, 0.015]] : [[0.475, 0.090, 0.019], [0.405, 0.045, 0.014], [0.345, 0.066, 0.016], [0.285, 0.036, 0.013], [0.225, 0.048, 0.014]]; for (const [z, l, r] of T) { const x = wide(tz(z)) * 0.84; horn(s, [[x * d, -0.030, z], [x * d * 1.03, -0.032 - l, z - 0.010]], r, { col: C.chalk }, HEAD, { n: -4, m: -2 }); } if (!far()) for (const [z, l] of [[0.395, 0.060], [0.320, 0.036], [0.250, 0.050]] as const) { const x = jw((z - hinge[2] + 0.05) / 0.455) * 0.84; horn(s, [[x * d, -0.055, z], [x * d * 1.05, -0.055 + l, z]], 0.014, { col: C.chalk }, JAW, { n: -4, m: -2 }); }
    s.ball([0.044 * d, 0.014, 0.560], [0.018, 0.012, 0.022], { col: C.dusk, bone: HEAD }, -5, -3);
  }
  horn(s, [[0, 0.060, 0.400], [0, 0.118, 0.395], [0, 0.160, 0.350]], 0.032, { col: C.chalk }, HEAD, { n: 5, m: 3 }); horn(s, [[0, -0.108, 0.300], [0, -0.175, 0.260], [0, -0.235, 0.180]], 0.026, { col: C.ash }, JAW, { n: 5, m: 3 });
  const on = (p: V3): V3 => [at[0] + p[0] * k, at[1] + p[1] * k, at[2] + p[2] * k]; for (let i = v0; i < s.count; i++) { const q = i * 3, p = on([s.pos[q], s.pos[q + 1], s.pos[q + 2]]); s.pos[q] = p[0]; s.pos[q + 1] = p[1]; s.pos[q + 2] = p[2]; }
  return { hinge: on(hinge), top: on([0, 0.190, 0.050]), mouth: on([0, -0.055, 0.34]) };
}
const rnd = (n: number): number => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
/** what is left between two fingers, from one to the other: one long tear · almost nothing, the bones stand bare · a rag and a slit · a rag at the front */
const TEAR = [[1, 0.95, 0.90, 0.52, 0.76, 0.94, 1], [1, 0.78, 0.58, 0.48, 0.56, 0.80, 1], [1, 0.94, 0.90, 0.84, 0.88, 0.48, 1], [1, 0.88, 0.94, 0.80, 0.46, 0.60, 1]] as const;
/** Wings that were fire once: the skin is torn from the hem inwards, with holes burnt through it, different on either side. Same bones as wingSkin in ../wings.ts. */
function rags(s: Sculpt, W: Wing): void {
  const d = W.d, N = d.tips.length, bow = 0.13, R = [0.195, 0.130, 0.100, 0.056, 0.026], skin: Skin = { col: C.skin, col2: C.hem, pat: PAT.membrane, a2: 0.5 };
  for (const q of [1, -1]) {
    const m = (p: V3): V3 => [p[0] * q, p[1], p[2]], root = m(d.root), elbow = m(d.elbow), wrist = m(d.wrist), A = W.arm(q), F = W.fore(q), mix = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
    const rib = (i: number, t: number): V3 => { if (i < N) { const e = m(d.tips[i]), p = mix(wrist, e, t), l = Math.hypot(e[0] - wrist[0], e[2] - wrist[2]), b = bow * l * 4 * t * (1 - t), f = i / (N - 1); return [p[0] + q * b * 0.55 * f, p[1] + b * 0.3, p[2] + b * (1 - 0.7 * f)]; } return i === N ? mix(elbow, m(d.heel), t) : mix(root, m(d.hip), t); };
    for (let i = 0; i <= N; i++) {
      const inner = i === N, nu = far() ? 3 : inner ? 5 : 6, nv = far() ? 2 : 4, L = Math.hypot(...([0, 1, 2].map((k) => rib(i, 1)[k] - rib(i, 0)[k]) as V3));
      /** how far the skin still reaches at each of nu + 1 places: long rags with deep cuts between them, never two alike */
      const cut = Array.from({ length: nu + 1 }, (_, k) => { const a = rnd(i * 13.7 + k * 3.1 + (q > 0 ? 0 : 57)); if (inner) return lerp(0.94, 0.12, k / nu) * (0.80 + 0.28 * a); return k === 0 || k === nu ? 0.97 : TEAR[q > 0 ? [2, 0, 1, 3][i] : [1, 3, 0, 2][i]][Math.round(k * 6 / nu)] + 0.06 * (a - 0.5); }), reach = (u: number): number => { const f = u * nu, k = Math.min(nu - 1, Math.floor(f)); return lerp(cut[k], cut[k + 1], f - k); };
      const hole = far() || inner ? null : q > 0 ? ([[3, 2], [1, 2], null, [2, 2]] as const)[i] : ([null, [2, 2], [5, 2], [3, 2]] as const)[i];
      const f = (u: number, v: number): V3 => { if (hole) { const a = u - hole[0] / nu, b = v - hole[1] / nv, n = Math.abs(a) < 1.01 / nu && Math.abs(b) < 1.01 / nv ? 0.86 : 1; u = hole[0] / nu + a * n; v = hole[1] / nv + b * n; } const t = v * reach(u), p = mix(rib(i, t), rib(i + 1, t), u); p[1] -= 0.085 * L * Math.sin(Math.PI * u) * Math.sin(Math.PI * Math.min(1, 0.15 + 0.8 * v)); return p; };
      const bone = (p: { u: number; v: number }): BoneW => { const near = p.u < 0.01 ? 1 : ss(0, 0.35, p.v); if (i < N - 1) return [W.finger(q, i), W.finger(q, i + 1), p.u]; if (i === N - 1) return [W.finger(q, i), F, lerp(1, p.u, near)]; return p.u < 0.5 ? [F, A, lerp(1, p.u * 2, near)] : [A, BODY, (p.u * 2 - 1) * ss(0, 0.3, p.v) * 0.5]; };
      for (const top of [true, false]) { const at = s.count, i0 = s.idx.length; s.film(f, -nu, -nv, { ...skin, shade: top ? 1 : 0.84, bone }, top ? q < 0 : q > 0); if (hole) { const c = at + hole[1] * (nu + 1) + hole[0], keep: number[] = []; for (let t = i0; t < s.idx.length; t += 3) if (s.idx[t] !== c && s.idx[t + 1] !== c && s.idx[t + 2] !== c) keep.push(s.idx[t], s.idx[t + 1], s.idx[t + 2]); s.idx.length = i0; for (const t of keep) s.idx.push(t); } }
    }
    const arm = (p: Pt): Col => mixc(C.chalk, C.ash, ss(0.35, 0.20, Math.min(p.u, 1 - p.u))), burnt = (p: Pt): Col => mixc(C.coal, C.soot, p.v); s.limb(root, elbow, R[0], R[1], { ...folded(6, 0.20), col: arm, bone: A }, { n: 7, m: 5, belly: 0.02 }); s.limb(elbow, wrist, R[1], R[2], { col: (p) => mixc(arm(p), C.coal, ss(0.25, 0.8, p.v)), bone: F }, { n: 7, m: 5 });
    for (let i = 0; i < N; i++) s.loft({ path: (t) => rib(i, t * 1.06), sec: (t) => { const k = lerp(R[3], R[4], t) * (1 + 0.12 * Math.sin(t * 15 + i)); return [k, k]; }, n: 5, m: far() ? 3 : 5, ts: 'lin' }, { col: burnt, bone: W.finger(q, i) });
    horn(s, [[wrist[0], wrist[1] + 0.03, wrist[2] + 0.03], [wrist[0] + q * 0.05, wrist[1] + 0.16, wrist[2] + 0.20], [wrist[0] + q * 0.18, wrist[1] + 0.20, wrist[2] + 0.42]], 0.070, { col: (p) => mixc(C.coal, C.chalk, ss(0.1, 0.7, p.v)) }, F, { n: 5, m: 4 });
  }
}

// ---------------------------------------------------------------- key drawings
/** pitch of the body and of the hips · height · five links of the neck · head against the horizon · jaw · tail: pitch at the root, at the end, swing · chest · wing: shoulder (pitch, back, up), elbow (fold, up), fan closed 0..1, fingers up, beat 0..1 · front feet forward and up, hind feet forward and up (only in the air) */
const F = { body: 0, hips: 1, y: 2, n: 3, head: 8, jaw: 9, tail: 10, tip: 11, swing: 12, chest: 13, ax: 14, ay: 15, az: 16, fy: 17, fz: 18, fan: 19, gz: 20, beat: 21, fz0: 22, fy0: 23, hz0: 24, hy0: 25, N: 26 } as const;
const K = (body: number, hips: number, y: number, n: [number, number, number, number, number], head: number, jaw: number, tail: [number, number, number], chest: number, w: [number, number, number, number, number, number, number, number], legs: [number, number, number, number] = [0, 0, 0, 0]): Float64Array => Float64Array.from([body, hips, y, ...n, head, jaw, ...tail, chest, ...w, ...legs]);
const KEY = {
  /** flying: the head hangs, the legs trail; only the wings still do their work */
  fly: K(-0.06, 0.06, 0, [-0.10, 0.02, 0.10, 0.14, 0.06], 0.16, 0.05, [0.02, 0.05, 1], 0, [0, -0.06, 0.10, 0.04, 0, 0, 0, 1], [-0.50, 0.42, -0.72, 0.42]),
  /** on the road: wings half shut like a torn cloak, the neck drawn in like a heron's, the head hanging from it */
  stand: K(-0.10, 0.12, 0, [-0.66, -0.40, 0.52, 0.66, 0.30], 0.30, 0.06, [-0.02, -0.05, 1.3], 0, [0.10, 0.62, 0.62, -1.30, -0.10, 0.62, -0.25, 0]),
  /** coming down: wings high, hind legs first */
  dive: K(-0.62, 0.30, 0.15, [-0.20, -0.22, 0.20, 0.34, 0.22], 0.30, 0.30, [0.20, 0.10, 0.6], 0.3, [-0.20, 0.10, 0.86, -0.10, 0.22, 0.06, 0.25, 0.15], [0.10, 0.10, 0.85, -0.05]),
  /** drawing breath: everything goes up and back */
  wind: K(-0.20, 0.18, 0.10, [-0.52, -0.34, 0.14, 0.44, 0.34], -0.16, 0.52, [0.06, -0.10, 0.5], 1, [0.26, -0.06, 0.34, -0.14, 0.04, 0, 0.04, 0]),
  /** and out with it: low and long */
  blow: K(0.16, -0.02, -0.16, [0.20, 0.06, -0.04, -0.06, -0.06], 0.10, 0.62, [-0.10, -0.12, 0.5], -0.35, [0.05, 0.38, 0.70, -0.80, 0.10, 0.20, 0.05, 0]),
  /** empty: everything lies on the ground, only the sides go */
  pant: K(0.04, -0.05, -0.52, [0.16, 0.32, 0.02, -0.14, -0.14], -0.08, 0.36, [-0.06, 0.04, 1.7], 0.2, [0.06, -0.12, -0.30, -0.10, 0.10, 0.10, -0.04, 0]),
  roar: K(-0.50, 0.28, 0.30, [-0.30, -0.14, 0.12, 0.30, 0.22], -0.26, 0.95, [0.10, 0.06, 0.8], 0.8, [0.56, -0.20, 0.16, 0.22, 0.00, -0.04, 0.08, 0.30], [0.25, 0.20, 0.30, 0.15]),
  eat: K(-0.44, 0.26, 0.10, [-0.06, 0.20, 0.40, 0.36, 0.16], 0.55, 0.30, [0.10, 0.10, 0.9], 0.2, [0, 0.06, 0.34, 0, 0, 0, 0, 0.9], [0.55, 0.10, 0.45, 0.05]),
  /** fallen: on her belly with her wings where they came down */
  dead: K(0.02, -0.03, -0.58, [0.16, 0.30, 0.04, -0.14, -0.14], 0.02, 0.08, [-0.05, 0.05, 2.2], -0.4, [0.05, 0.22, -0.15, -0.18, -0.04, 0.04, -0.01, 0]),
} as const;
const P = new Float64Array(F.N);
const mixIn = (k: Float64Array, w: number): void => { if (w > 0.001) for (let i = 0; i < F.N; i++) P[i] += (k[i] - P[i]) * w; };
// one beat: 0 = top of the stroke, down in half of the round with the wing wide, up with it folded (as in ../wings.ts)
const UP = cycle([[0.0, 1], [0.13, 0.80], [0.33, -0.25], [0.52, -1], [0.62, -0.82], [0.80, 0.25]]), FOLD = cycle([[0.0, 0.22], [0.16, 0.0], [0.44, 0.0], [0.60, 0.62], [0.76, 1], [0.90, 0.62]]), LIFT = cycle([[0.02, -1], [0.30, 0.15], [0.55, 1], [0.80, 0.1]]);

export function dragon(): PestModel {
  const s = new Sculpt();
  // ------------------------------------------------ the body: high shoulders, an open cage, no belly to speak of, hips
  const tz = (t: number): number => lerp(1.30, -1.80, t), ty = prof([[0, 0.02], [0.2, 0.14], [0.45, 0.12], [0.74, 0.06], [1, 0.04]]), tp = (t: number): V3 => [0, ty(t), tz(t)], tw = prof([[0, 0.26], [0.035, 0.46], [0.09, 0.64], [0.13, 0.70], [0.34, 0.82], [0.54, 0.70], [0.74, 0.40], [0.88, 0.47], [1, 0.27]]), tl = prof([[0, 1.0], [0.28, 1.16], [0.50, 1.02], [0.74, 0.74], [0.88, 0.90], [1, 0.95]]), ts = (t: number): V3 => { const q = tw(t); return [q, q * 0.90, q * tl(t)]; };
  const tb = (p: { z: number }): BoneW => [BODY, HIPS, ss(-0.45, -1.05, p.z)], inside = (k: number) => (t: number): V3 => { const q = ts(t); return [q[0] * k, q[1] * k, q[2] * k]; };
  const hull = (a: number, b: number, n: number, m: number, skin: Skin, sec = ts): void => { s.loft({ path: (t) => tp(lerp(a, b, t)), sec: (t) => sec(lerp(a, b, t)) as [number, number, number], n, m, ts: 'lin', up: [0, 1, 0] }, skin); };
  hull(0, 0.225, 12, 5, { ...folded(3.5), a2: (p) => 0.26 * ss(0.36, 0.10, Math.min(p.u, 1 - p.u)) * ss(0.16, 0.40, p.v), col: (p) => (p.v > 0.99 ? C.soot : pale(p)), bone: (p) => [BODY, CAGE, ss(0.2, 0.9, p.v)] }); hull(0.640, 1, 12, 6, { ...folded(5), col: (p) => (p.v < 0.01 ? C.soot : pale(p)), bone: (p) => [tb(p)[0], tb(p)[1], tb(p)[2]] });
  hull(0.13, 0.74, 12, 6, { col: (p) => mixc(C.soot, C.coal, 0.6 * Math.sin(Math.PI * p.v)), bone: BODY }, inside(0.80));
  // what is left of the fire: cold lumps, and under them two lights that come up through them (the bones grow, see pose)
  const bell = (v: number): number => Math.sin(Math.PI * clamp01(v)), glow = (bone: number, col: Col, col2: Col): void => hull(0.19, 0.70, 12, 7, { col, col2, pat: PAT.lit, a2: 0.36, uv: (p) => [0, bell(p.v) * (0.80 + 0.20 * Math.sin(p.u * TAU * 4 + p.v * 9))], bone }, (t) => inside(0.73 + 0.13 * bell((t - 0.19) / 0.51))(t) as V3);
  glow(EMBER, C.wine, C.ember); glow(CHILL, C.cold, C.white);
  for (let i = 0; i < (far() ? 6 : 12); i++) { const d = i % 2 ? 1 : -1, t = 0.27 + 0.068 * (i >> 1) + 0.01 * rnd(i), a = (0.75 + 0.55 * rnd(i + 9)) * d, q = ts(t), c = tp(t), p: V3 = [Math.sin(a) * q[0] * 0.80, c[1] + Math.cos(a) * q[1] * 0.80, c[2]]; crystal(s, [p[0] * 0.92, p[1] - 0.03, p[2]], [Math.sin(a), Math.cos(a), 0.4 * (rnd(i + 3) - 0.5)], 0.13 + 0.05 * rnd(i + 5), 0.085, { col: C.dusk, col2: C.coal }, BODY, { sides: 4, cut: 0.55, turn: i }); }
  // ribs: four pairs with air between them, thick at the back, running down and back to the keel
  for (let i = 0; i < 4; i++) for (const d of [1, -1]) { const t0 = [0.262, 0.372, 0.480, 0.580][i], w = [0.088, 0.086, 0.078, 0.064][i]; s.loft({ path: (v) => { const a = lerp(0.16, 2.62, v), t = t0 + 0.095 * v * v + 0.02 * v, q = ts(t), c = tp(t), k = 1.0 + 0.05 * Math.sin(Math.PI * v); return [Math.sin(a) * q[0] * k * d, c[1] + Math.cos(a) * (Math.cos(a) > 0 ? q[1] : q[2]) * k, c[2]]; }, up: [0, 0, 1], sec: (v) => { const k = w * (1 - 0.45 * v); return [k * 0.72, k]; }, n: 5, m: far() ? 5 : 8, ts: 'lin' }, { col: (p) => mixc(C.chalk, C.dusk, ss(0.35, 0.95, p.v)), bone: CAGE }); }
  s.loft({ path: (v) => { const t = lerp(0.17, 0.74, v), q = ts(t); return [0, ty(t) - q[2] * 0.98, tz(t)]; }, sec: (v) => { const k = 0.11 * (1 - 0.5 * v); return [k, k * 0.8]; }, n: 5, m: 5, ts: 'lin' }, { col: C.dusk, bone: CAGE });
  // ------------------------------------------------ neck and head
  const N = chain([[0, 0.20, 0.74], [0, 0.52, 1.44], [0, 0.72, 2.04], [0, 0.64, 2.58], [0, 0.40, 3.04]], NECK, 5, BODY), ns = (t: number): V3 => { const q = prof([[0, 0.50], [0.20, 0.45], [0.50, 0.295], [0.80, 0.225], [1, 0.230]])(t); return [q, q * 1.05, q * 1.12]; };
  s.loft({ path: N.path, sec: ns, n: 10, m: 13, ts: 'lin' }, { ...folded(13), bone: N.bone });
  // the cold on its way up: it shines through the skin of her throat, first low, then high (two bones, hidden under the skin until they grow)
  const TH: V3[] = [N.path(0.27), N.path(0.60)]; s.loft({ path: (t) => { const c = N.path(lerp(0.16, 0.76, t)); return [0, c[1] - 0.030, c[2] + 0.030]; }, sec: (t) => { const q = ns(lerp(0.16, 0.76, t)), k = 0.86 * prof([[0, 0.5], [0.15, 0.95], [0.5, 1], [0.85, 0.95], [1, 0.4]])(t); return [q[0] * k * 0.92, q[1] * k * 0.5, q[2] * k]; }, n: 9, m: 9, ts: 'lin' }, { col: C.cold, col2: C.white, pat: PAT.lit, a2: 0.30, uv: (p) => [0, 0.95 * Math.sin(Math.PI * p.v) * ss(0.42, 0.10, Math.min(p.u, 1 - p.u)) * (0.86 + 0.14 * Math.cos(p.v * TAU * 7))], bone: (p) => [THROAT, THROAT + 1, ss(0.3, 0.7, p.v)] });
  const Q: V3 = [0, 0.38, 3.01], K0 = 2.05, hd = ashHead(s, Q, K0);
  // ------------------------------------------------ tail: chalk, then coal, then thorns
  const T = chain([[0, 0.04, -1.62], [0, 0.05, -2.25], [0, -0.07, -2.94], [0, -0.13, -3.64], [0, -0.04, -4.34], [0, 0.12, -5.00]], TAIL, 6, HIPS), tsec = (t: number): V3 => { const q = prof([[0, 0.345], [0.3, 0.235], [0.6, 0.140], [0.9, 0.060], [1, 0.016]])(t); return [q, q * 1.05, q * 1.05]; };
  s.loft({ path: T.path, sec: tsec, n: 8, m: 15, ts: 'lin' }, { ...folded(20), col: (p) => mixc(pale(p), C.soot, ss(0.55, 0.85, p.v)), bone: T.bone });
  for (const [t, l, r] of [[0.99, 0.84, 0.060], [0.905, 0.70, 0.060], [0.820, 0.46, 0.050]] as const) for (const d of [1, -1]) { if (d < 0 && t < 0.85) continue; const e = T.path(t); branch(s, [[0, e[1], e[2]], [d * l * 0.42, e[1] + 0.10 * l, e[2] - 0.20 * l], [d * l * 0.80, e[1] + 0.30 * l, e[2] - 0.72 * l]], r, 0.010, T.at(t), { n: 5, m: 4 }); }
  // ------------------------------------------------ ONE row of plates from the skull to the coal, black in every fold
  const coat = { col: C.chalk, rim: C.rim, under: C.soot, flare: 0.17, lift: 0.024 };
  backRow(s, N.path, ns, [[0.975, 0.48, 0.185], [0.855, 0.42, 0.200], [0.735, 0.58, 0.240], [0.590, 0.46, 0.275], [0.450, 0.64, 0.350], [0.285, 0.50, 0.420], [0.130, 0.60, 0.540]], { ...coat, bone: N.bone as never, back: -1 });
  backRow(s, tp, ts, [[0.070, 0.66, 0.600], [0.215, 0.52, 0.270], [0.325, 0.44, 0.225], [0.430, 0.54, 0.235], [0.540, 0.42, 0.210], [0.640, 0.56, 0.300], [0.765, 0.50, 0.370], [0.880, 0.56, 0.310]], { ...coat, bone: (p) => tb(p) });
  backRow(s, T.path, tsec, [[0.035, 0.60, 0.285], [0.150, 0.48, 0.250], [0.255, 0.58, 0.220], [0.365, 0.44, 0.175], [0.460, 0.50, 0.145], [0.560, 0.38, 0.110]], { ...coat, bone: T.bone as never });
  // ------------------------------------------------ four thin legs in black stockings
  const legs: Leg[] = [];
  for (const d of [1, -1]) {
    const b = FORE + (d > 0 ? 0 : 2), hip: V3 = [0.58 * d, -0.14, 0.66], knee: V3 = [1.06 * d, -0.64, 0.26], foot: V3 = [0.98 * d, -H, 0.78], end: V3 = [foot[0], foot[1] + 0.12, foot[2] - 0.03];
    s.limb(hip, knee, 0.300, 0.150, { ...folded(5, 0.22), col: (p) => mixc(C.chalk, C.ash, ss(0.1, 0.9, p.v)), bone: b }, { n: 7, m: 5 }); s.limb(knee, end, 0.145, 0.110, { col: (p) => mixc(mixc(C.ash, C.coal, ss(0.15, 0.50, p.v)), C.soot, p.v), bone: b + 1 }, { n: 7, m: 5 }); horn(s, [[knee[0], knee[1] + 0.02, knee[2] - 0.04], [knee[0] + 0.04 * d, knee[1] + 0.05, knee[2] - 0.22], [knee[0] + 0.05 * d, knee[1] + 0.13, knee[2] - 0.36]], 0.065, { col: C.chalk }, b, { n: 4, m: 3 });
    paw(s, [foot[0], foot[1] + 0.10, foot[2]], [0.14 * d, -0.10, 1], 0.36, { col: C.soot }, { col: C.chalk }, b + 1, { curl: 0.28, spread: 0.52 }); legs.push(new Leg({ hip, knee, foot, bone: b, ph: d > 0 ? 0 : 0.5 }));
  }
  for (const d of [1, -1]) {
    const b = HIND + (d > 0 ? 0 : 3), hip: V3 = [0.36 * d, 0.02, -1.26], knee: V3 = [0.90 * d, -0.46, -0.76], ankle: V3 = [0.86 * d, -0.84, -1.46], foot: V3 = [0.86 * d, -H, -1.16];
    s.limb(hip, knee, 0.370, 0.175, { ...folded(5, 0.22), col: (p) => mixc(C.chalk, C.ash, ss(0.1, 0.9, p.v)), bone: b }, { n: 8, m: 5, belly: 0.03 }); s.limb(knee, ankle, 0.155, 0.092, { col: (p) => mixc(C.ash, C.coal, ss(0.1, 0.7, p.v)), bone: b + 1 }, { n: 7, m: 5 }); s.limb(ankle, [foot[0], foot[1] + 0.12, foot[2] - 0.04], 0.092, 0.108, { col: C.soot, bone: b + 2 }, { n: 6, m: 4 });
    paw(s, [foot[0], foot[1] + 0.10, foot[2]], [0.16 * d, -0.10, 1], 0.36, { col: C.soot }, { col: C.chalk }, b + 2, { curl: 0.28, spread: 0.52 }); legs.push(new Leg({ hip, knee, ankle, foot, bone: b, ph: d > 0 ? 0.5 : 0 }));
  }
  // ------------------------------------------------ wings
  const W = wing({ root: [0.52, 0.46, 0.66], elbow: [1.62, 0.74, 0.04], wrist: [2.86, 0.86, 1.00], tips: [[5.00, 0.62, 0.24], [4.66, 0.44, -1.40], [3.62, 0.30, -2.60], [2.36, 0.22, -2.90]], heel: [1.52, 0.18, -1.90], hip: [0.62, 0.20, -0.90] }, WING); rags(s, W);
  const tips = [W.d.tips[0], W.d.tips[1], W.d.tips[2], W.d.tips[3]].map((e) => Math.atan2(W.d.wrist[2] - e[2], e[0] - W.d.wrist[0]));
  // ------------------------------------------------ her breath: a white lance in the middle, and round it ash that rolls out with splinters of ice in it. Two bones of smoke take turns (see pose)
  const M0 = hd.mouth, out = (a: number, q: number, z: number): V3 => [M0[0] + Math.cos(a) * q, M0[1] + Math.sin(a) * q * 0.8 - 0.02 * z * z, M0[2] - 0.15 + z];
  for (let i = 0; i < 3; i++) { const L = [5.2, 4.1, 3.4][i], a = i * 2.1 + 0.4; s.loft({ path: (t) => out(a, 0.05 + 0.16 * i * t, L * t), up: [0, 1, 0], sec: (t) => { const k = (0.27 - 0.05 * i) * prof([[0, 0.4], [0.25, 1], [0.6, 0.7], [1, 0]])(t) * (1 + 0.16 * Math.sin(t * 21 + i)); return [k, k * 0.8]; }, n: 5, m: 7, ts: 'lin' }, { col: C.cold, col2: C.white, pat: PAT.lit, a2: 0.30, uv: (p) => [0, 1 - p.v * 0.95], bone: PLUME }); }
  for (let b = 0; b < 2; b++) { // rolling smoke: round heads packed into a cone, pale above and soot below
    const K = far() ? 5 : 7; for (let i = 0; i < K; i++) { const t = i / (K - 1), z = 0.75 + 3.9 * Math.pow(t, 0.9) + b * 0.28, a = i * 2.5 + b * 1.9, r = (0.20 + 0.140 * z) * (0.88 + 0.28 * rnd(i * 2 + b + 80)), c = out(a, 0.05 + 0.155 * z, z), lit = mixc(hex('#f3eef8'), hex('#b9afc9'), (i % 3) * 0.5); s.ball(c, [r, r * 0.92, r * 1.08], { col: (p) => mixc(mixc(C.coal, C.dusk, 0.55), lit, ss(-0.45, 0.50, (0.45 * (p.y - c[1]) + 0.75 * (p.z - c[2])) / r)), bone: PLUME + 1 + b }, 6, 4); }
    for (let i = 0; i < (far() ? 2 : 4); i++) { const z = 1.9 + 0.95 * i, a = i * 2.6 + b * 1.3 + 0.5; crystal(s, out(a, 0.10 + 0.26 * z, z), [Math.cos(a) * 0.34, Math.sin(a) * 0.28, 1], 0.70 + 0.35 * rnd(i + b * 9), 0.095, { col: C.cold, col2: C.white, a2: 0.5 }, PLUME + 1 + b, { sides: 3, cut: 0.4, turn: i }); }
  }
  // the true flame, for the very last moment: no larger than a candle
  const spark: Tongue[] = [{ at: [0, 0, 0], h: 0.60, w: 0.135, bone: SPARK }, { at: [0.07, 0, -0.03], h: 0.35, w: 0.090, bone: SPARK }, { at: [-0.06, 0, 0.03], h: 0.26, w: 0.078, bone: SPARK }]; blaze(s, spark, { sweep: [0.5, -0.5] });
  // flakes of ash that come off her and never quite stop
  for (let i = 0; i < 12; i++) { const c: V3 = [(rnd(i) - 0.5) * 5.6, 0.3 * rnd(i + 20), -0.4 - 1.8 * rnd(i + 40)], r = 0.045 + 0.045 * rnd(i + 60), a = i * 1.7, f = (u: number, v: number): V3 => { const x = (u - v) * r * 1.25, z = (u + v - 1) * r * 0.62; return [c[0] + Math.cos(a) * x - Math.sin(a) * z, c[1] + x * 0.5 - z * 0.3, c[2] + Math.sin(a) * x + Math.cos(a) * z]; }; for (const up of [false, true]) s.film(f, -1, -1, { col: i % 3 ? C.chalk : C.dusk, bone: FLAKE + (i % 2) }, up); }
  crown(s, hd.top, 0.30, HEAD);

  const DUST = [-0.3, -2.0, -3.4, -1.4, 0.5, 0]; /* along her, in the order the puffs come; the contact shadow lies at the first */
  const mem = (v: PestView): Float32Array => (v.mem ??= new Float32Array(50)); /* 0-39 feet · 40 was standing · 41 last act was "out of breath" · 42 this gust is her take-off · 43-49 weights of the poses */
  return {
    type: 'dragon', bones: BONES, body: s.build(), top: 2.3, head: [HEAD, Q[0], Q[1] + 0.5, Q[2] + 0.2], foot: [1.9, 2.1], dieDur: 3.9, dust: '#e9e3ee', dust2: '#7d7396', half: 2.3, flying: true,
    /* her dust rises behind and beside her: the head and the small flame stay in sight until the very end */ blobs: (v) => (v.death >= 0 ? falling(v, 1.9, (k) => { const o = DUST[Math.round(k * 5)] * v.scale; return [v.x + Math.sin(v.yaw) * o, v.y - v.alt, v.z + Math.cos(v.yaw) * o, v.yaw]; }, 1, 0.5) : null),
    pose(r, v, env) {
      const t = v.clock, sd = v.seed, M = mem(v), S = v.scale, p = v.actP, A = (n: string): number => (v.act === n ? v.actW : 0); if (v.fresh) M[40] = M[41] = M[42] = 0;
      // what she is doing. At night she breathes in one act (`spit`: draw, then sweep from left to right) and lies panting under the name of `curl`
      if (v.act === 'pant' || v.act === 'curl') { M[41] = 1; M[42] = 0; } else if (v.act === 'gust') { if (M[41]) { M[41] = 0; M[42] = 1; } } else if (v.act) M[41] = M[42] = 0;
      const dead = v.death, gone = dead >= 0, glide = (i: number, to: number, rate: number): number => (M[i] = v.fresh ? to : damp(M[i], to, rate, v.dt)), /* one act runs straight into the next: every pose has its own weight and its own haste */ tired = glide(43, gone ? 0 : Math.max(A('pant'), A('curl')), 6), spit = gone ? 0 : A('spit'), out = gone ? 0 : ease((p - 0.42) / 0.12), leave = glide(44, M[42] && !gone ? A('gust') : 0, 9), blow = glide(45, gone ? 0 : (M[42] ? 0 : A('gust')) + A('sweep') + spit * out, 17), wind = glide(46, gone ? 0 : A('windup') + spit * (1 - out), out > 0 || blow > 0.3 ? 16 : 7), dive = glide(47, gone ? 0 : Math.max(A('dive'), A('charge')), 8), roar = glide(48, gone ? 0 : A('roar') + A('summon') * 0.8, 8), eat = glide(49, gone ? 0 : Math.max(A('eat'), A('chew'), v.attack), 9), f = Math.max(0, flinch(v)), sl = v.sleep;
      const low = gone ? 0 : Math.max(1 - ss(0.45, 1.7, v.alt), 0.9 * tired) * (1 - leave * ease(p * 1.6)), air = 1 - low;
      // ---- the drawing of this moment
      P.set(KEY.fly); mixIn(KEY.stand, low); mixIn(KEY.dive, dive); mixIn(KEY.roar, roar); mixIn(KEY.eat, eat * air); mixIn(KEY.wind, wind); mixIn(KEY.blow, blow); mixIn(KEY.pant, tired); if (v.stun > 0) { P[F.n] += 0.16 * v.stun; P[F.n + 2] += 0.14 * v.stun; P[F.head] += 0.22 * v.stun; P[F.jaw] += 0.30 * v.stun; P[F.az] -= 0.18 * v.stun; }
      // she pushes herself up with one stroke that bends the grass: wings high first, then down with everything she has
      if (leave > 0) { P[F.beat] *= 1 - leave; P[F.az] += leave * (0.80 * ss(0, 0.34, p) * (1 - ss(0.36, 0.66, p)) - 0.42 * pulse((p - 0.48) / 0.52)); P[F.ay] -= 0.2 * leave; P[F.gz] += leave * 0.5 * pulse((p - 0.36) / 0.4); P[F.body] -= 0.34 * leave * pulse(p * 0.9); }
      // ---- her last scene: thrown back, down like a burning sheet, on her belly; then the head, and then something small and warm
      let fall = 0, lie = 0, look = 0; if (gone) { fall = clamp01(dead / 0.85); lie = ease((dead - 0.62) / 0.5); mixIn(KEY.roar, ease(dead / 0.16)); mixIn(KEY.dive, ease((dead - 0.18) / 0.4) * 0.7); mixIn(KEY.dead, lie); look = ease((dead - 1.75) / 0.45); const late = lie * (1 - ease((dead - 0.95) / 0.65)); P[F.n] -= 0.55 * late; P[F.n + 1] -= 0.30 * late; P[F.head] += 0.10 * look - 0.15 * late; P[F.jaw] += 0.45 * pulse((dead - 1.45) / 0.5); }
      const ph = t * (0.70 + 0.06 * v.run + 0.10 * roar) + sd, beat = P[F.beat] * (1 - 0.35 * sl), lift = LIFT(ph) * beat, heave = tired * (0.5 - 0.5 * Math.cos(t * TAU * 1.6)) + 0.35 * low * (1 - tired) * (0.5 + 0.5 * Math.sin(t * 1.9)), shake = roar * ss(0.15, 0.35, p) * (1 - ss(0.8, 1, p)) * Math.sin(t * 41) * 0.5 + blow * Math.sin(Math.floor(t * 12) * 2.3) * 0.25;
      const g0 = env.ground(v.x, v.z), fly = v.y + (0.22 * lift + 0.05 * Math.sin(t * 0.8 + sd * 9) + P[F.y] - 0.3 * sl) * S, on = g0 + (H + P[F.y] + 0.05 * heave) * S, y = gone ? lerp(v.y, g0 + (H + KEY.dead[F.y]) * S, fall * fall) + 0.25 * S * pulse(dead / 0.3) : lerp(fly, on, low);
      const pitch = P[F.body] - lift * 0.05 * air - 0.10 * f + 0.10 * v.run * air, roll = (v.roll - v.turn * 0.14 + Math.sin(t * 0.7 + sd * 5) * 0.04) * air + 0.10 * f * v.deathDir + Math.sin(t * 6) * 0.08 * v.stun + 0.16 * v.deathDir * (pulse(dead / 1.0) + 0.5 * lie), yaw = Math.sin(t * 0.5 + sd * 3) * 0.04 * air + Math.sin(t * 3) * 0.25 * v.confuse;
      // (a portrait stands her on a table, in the air and yet not flying: there she steps back, so that the whole of her fits round the middle)
      const back = !gone && v.alt < 0.01 && v.y - g0 > 0.5 ? 1.6 * S : 0, X0 = v.x - Math.sin(v.yaw) * back, Z0 = v.z - Math.cos(v.yaw) * back; r.root(0, X0, y, Z0, v.yaw, 0, 0, S * (0.5 + 0.5 * ease(clamp01(v.age / 0.7)))); r.joint(BODY, 0, 0, 0, 0, pitch, yaw, roll);
      const ch = 1 + 0.15 * P[F.chest] + 0.07 * heave; r.joint(CAGE, BODY, 0, 0.10, 0.20, 0, 0, 0, 0, 0, 0, ch, 1 + (ch - 1) * 0.7, 1 + Math.max(0, ch - 1) * 0.35); r.joint(HIPS, BODY, 0, 0.06, -0.75, P[F.hips] + lift * 0.06, -0.06 * v.turn * air, 0);
      // ---- neck and head: the head stays where it is while the body heaves. Everything further out comes later
      const sweepN = blow * (spit > 0.01 ? lerp(-0.62, 0.62, clamp01((p - 0.5) / 0.5)) : 0.34 * Math.sin(p * TAU * 0.9 + 0.4)), turnN = (Math.sin(t * 0.43 + sd * 7) * 0.20 + v.turn * 0.10 * air) * (1 - wind) * (1 - blow) * (1 - tired) * (gone ? 0 : 1) + 0.16 * tired * Math.sin(sd * 20) + 0.5 * v.deathDir * lie * (1 - 0.6 * look); let sum = pitch;
      let fix = 0; const flop = Math.max(tired, lie * ease((dead - 0.95) / 0.65)); for (let pass = flop > 0.01 ? 0 : 1; pass < 2; pass++) { sum = pitch; N.bend(r, (i, k) => { const q = P[F.n + i] + (i < 2 ? 0.07 : -0.06) * lift + Math.sin(t * 1.1 - k * 1.5 + sd * 5) * 0.03 * (1 - blow) - (i < 2 ? 0.14 : -0.10) * f + 0.10 * sl + 0.03 * heave * (i < 2 ? -1 : 0.6) + shake * 0.02 * (i % 2 ? 1 : -1) + (i < 2 ? fix * 0.5 : i > 2 ? -fix * 0.2 : 0); sum += q; return [q, (turnN + sweepN) * (0.14 + 0.10 * i) * 0.9 + Math.sin(t * 0.8 - k * 2 + sd) * 0.03 * air, 0]; }); if (!pass) { r.pt(N.last, Q[0], Q[1], Q[2]); fix = Math.max(-0.45, Math.min(0.45, ((r.py - env.ground(r.px, r.pz)) / S - 0.35) / 1.9)) * flop; } }
      const bite = eat * Math.sin(t * 7.5), jaw = clamp01(P[F.jaw] + 0.30 * Math.max(0, bite) * eat + 0.35 * f + 0.10 * heave * tired + shake * 0.06 + 0.02 * Math.sin(t * 1.3)) * (1 - 0.7 * sl);
      r.joint(HEAD, N.last, Q[0], Q[1], Q[2], P[F.head] - sum * 0.92 + 0.16 * sl + 0.10 * bite * eat + shake * 0.03 + 0.06 * Math.sin(t * 2.4) * v.stun, (turnN + sweepN) * 0.30, -roll * 0.5 + 0.12 * tired * Math.sin(sd * 20) + Math.sin(t * 0.43 + sd * 7 + 0.5) * 0.06 + 0.34 * v.deathDir * lie * (1 - look) + 0.12 * look * v.deathDir);
      r.joint(JAW, HEAD, hd.hinge[0], hd.hinge[1], hd.hinge[2], 0.80 * jaw, 0, 0); r.joint(TONGUE, JAW, 0, Q[1] - 0.05 * K0, Q[2] + 0.07 * K0, 0.34 * tired + 0.10 * heave - 0.25 * (blow + roar), 0.16 * tired * Math.sin(t * 2.0), 0, 0, 0, 0, 1, 1, 1 + 0.85 * tired + 0.25 * roar - 0.25 * blow);
      // ---- tail
      let rise = 0; for (let pass = low + lie > 0.3 ? 0 : 1; pass < 2; pass++) { T.bend(r, (i, k) => { const w = t * 0.95 - k * 1.8 + sd * TAU; return [lerp(P[F.tail], P[F.tip], k) - LIFT(ph - 0.12 - k * 0.24) * 0.075 * beat + 0.02 * Math.sin(w * 1.3) - (i < 2 ? pitch * 0.35 * air : 0) - (i < 2 && low + lie > 0 ? 0.10 * Math.max(low, lie) : 0) + (i === 1 || i === 2 ? rise * 0.5 : 0), Math.sin(w) * (0.05 + 0.08 * k) * (gone ? 1 - lie * 0.8 : 1) * (1 - 0.5 * tired) - v.turn * 0.06 + P[F.swing] * 0.09 * (sd > 0.5 ? 1 : -1) * Math.max(low, lie), 0]; }); if (!pass) for (const q of [0.66, 0.98]) { const e = T.path(q); r.pt(T.at(q), 0, e[1], e[2]); rise = Math.max(rise, (0.20 - (r.py - env.ground(r.px, r.pz)) / S) / (4.4 * q - 1.2)); } }
      // ---- wings: the beat and the drawing, mixed bone by bone
      const late = 0.085, u0 = UP(ph), u1 = UP(ph - late), u2 = UP(ph - late * 2.1), a = 0.56 * beat, fo = FOLD(ph) * 0.60 * beat, f2 = FOLD(ph - late) * 0.60 * beat, tw = (u0 - UP(ph - 0.12)) * 0.38 * beat, gasp = 0.05 * heave * tired;
      for (const q of [1, -1]) {
        const o = W.d, lean = 1 - q * v.turn * 0.05 * air, sag = gone ? 0.10 * lie * q * v.deathDir : tired * 0.05 * q * (sd > 0.5 ? 1 : -1), ay = P[F.ay] + 0.34 * fo, az = P[F.az] + a * lean * u0 * 0.72 + gasp + sag + 0.03 * Math.sin(t * 1.3 + q) * low - 0.10 * f, fy = P[F.fy] - 0.55 * fo, fz = P[F.fz] + a * 0.42 * u1 - 0.35 * fo;
        r.joint(W.arm(q), BODY, o.root[0] * q, o.root[1], o.root[2], tw + P[F.ax], q * ay, q * az); r.joint(W.fore(q), W.arm(q), o.elbow[0] * q, o.elbow[1], o.elbow[2], tw * 0.4, q * fy, q * fz);
        for (let i = 0; i < 4; i++) { const e = i / 3, shut = P[F.fan] * (1.72 - tips[i]); r.joint(W.finger(q, i), W.fore(q), o.wrist[0] * q, o.wrist[1], o.wrist[2], tw * 0.5, q * (lerp(1.15, 0.30, e) * f2 + shut), q * (a * 0.40 * u2 - 0.28 * f2 - (u2 - u1) * 0.5 * a + P[F.gz] + 0.04 * Math.sin(t * 1.7 - i * 0.7) * low)); }
      }
      // ---- legs: in the air they hang from her, on the ground they stand where they stand
      if (low > 0.02) { if (M[40] < 0.5) { for (let i = 0; i < 4; i++) { const Fo = legs[i].d.foot, k = i * 10; r.pt(0, Fo[0], 0, Fo[2]); M[k] = r.px; M[k + 1] = env.ground(r.px, r.pz); M[k + 2] = r.pz; M[k + 9] = -1; } M[40] = 1; } const fresh = v.fresh; v.fresh = false; if (M[9] !== 0) stepFeet(r, v, env, legs, M, { group: [0, 1, 1, 0], reach: 0.34, dur: 0.30, lift: 0.26, lead: 0.16 }); v.fresh = fresh; } else M[40] = 0;
      const flat = Math.max(tired, lie); for (let i = 0; i < 4; i++) {
        const l = legs[i], fore = i < 2, d = l.side, Fo = l.d.foot, b = fore ? BODY : HIPS, kick = Math.sin(t * 1.5 + i * 2.1 + sd * 9) * 0.05 + lift * 0.05; r.pt(b, Fo[0] * (0.82 + 0.12 * dive), Fo[1] + P[fore ? F.fy0 : F.hy0] + kick + 0.10 * bite * eat * (fore ? 1 : 0), Fo[2] + P[fore ? F.fz0 : F.hz0]); let x = r.px, yy = r.py, z = r.pz;
        if (low > 0.001) { const k = i * 10; r.pt(0, d * 0.40, 0, fore ? 0.38 : 0.10); const ox = (r.px - X0) * flat, oz = (r.pz - Z0) * flat; x = lerp(x, M[k] + ox, low); yy = lerp(yy, M[k + 1], low); z = lerp(z, M[k + 2] + oz, low); }
        if (lie > 0) { r.pt(0, Fo[0] + d * 0.42, 0, Fo[2] + (fore ? 0.40 : -0.30)); x = lerp(x, r.px, lie); z = lerp(z, r.pz, lie); yy = lerp(yy, env.ground(r.px, r.pz) + 0.03, lie); } r.leg(l, b, x, yy, z, S);
      }
      // ---- the one light. It lives in the cage: white before she breathes, orange when she has nothing left
      const flick = 0.5 + 0.5 * Math.sin(Math.floor(t * 12) * 1.9), spit0 = v.phase > 0.2 && rnd(Math.floor(t * 10) % 97) > 0.97 - 0.07 * v.phase ? 0.35 * (1 - wind) * (1 - blow) : 0, warm = clamp01(tired * (0.78 + 0.22 * heave) + (gone ? 0 : spit0) + 0.75 * look), q1 = spit > 0.01 ? clamp01(p / 0.42) : p, climb = (a0: number, b0: number): number => clamp01(wind * ss(a0, b0, q1) + blow * (1 - ss(0.75, 1, p))), cold = climb(0, 0.4);
      const grow = (b: number, k: number): void => { if (k < 0.02) r.hide(b); else { const q = lerp(0.90, 1.11, k); r.joint(b, BODY, 0, ty(0.4) - 0.06, tz(0.4), 0, 0, 0, 0, 0, 0, q * (1 + (ch - 1) * 0.8), q, lerp(0.7, 1.02, k)); } }; grow(EMBER, warm * (1 - cold)); grow(CHILL, cold);
      for (let i = 0; i < 2; i++) { const k = climb(0.25 + 0.25 * i, 0.55 + 0.25 * i), q = lerp(0.84, 1.32 - 0.10 * i + 0.03 * flick, k), c = TH[i]; if (k < 0.02) r.hide(THROAT + i); else r.joint(THROAT + i, NECK + 1 + i * 2, c[0], c[1], c[2], 0, 0, 0, 0, 0, 0, q, q, q); }
      const maw = climb(0.66, 0.96); if (maw > 0.02) r.joint(COLD, HEAD, 0, Q[1] - 0.05 * K0, Q[2] + 0.10 * K0, 0, 0, 0, 0, 0, 0, lerp(0.5, 1.06 + 0.05 * flick, maw)); else r.hide(COLD);
      const puffed = blow * ss(0, 0.10, spit > 0.01 ? (p - 0.5) * 2 : p) * (1 - ss(0.88, 1, p)), m0 = hd.mouth; if (puffed < 0.04) for (let i = 0; i < 3; i++) r.hide(PLUME + i); else {
        const w = Math.floor(t * 12), a1 = rnd(w % 31); r.joint(PLUME, HEAD, m0[0], m0[1], m0[2] - 0.15, 0, 0, a1 * TAU, 0, 0, 0, puffed * (0.8 + 0.4 * a1), puffed * (0.8 + 0.4 * a1), puffed * (0.86 + 0.24 * rnd((w % 29) + 40)));
        for (let i = 0; i < 2; i++) { const e = t * 2.1 + i * 0.5, c = e - Math.floor(e), n = Math.floor(e) % 23; const q = puffed * lerp(0.50, 1.12, ease(c)); r.joint(PLUME + 1 + i, HEAD, m0[0], m0[1], m0[2] - 0.15, 0, 0, (rnd(n + i * 7) - 0.5) * 0.7 + (i ? 0.25 : -0.25) * c, 0, 0, 0, q * lerp(0.7, 1.15, c), q * lerp(0.7, 1.15, c), q); }
      }
      // ---- and something true, at the end: she looks at it
      if (gone && look > 0.01) { r.pt(HEAD, hd.mouth[0], hd.mouth[1], hd.mouth[2]); const gx = Math.sin(v.yaw), gz = Math.cos(v.yaw), rise = ease((dead - 1.75) / 0.9); const X = r.px + gx * 1.05 * S - v.x, Z = r.pz + gz * 1.05 * S - v.z, Y = env.ground(r.px, r.pz) + (0.30 + 0.34 * rise) * S - y; flicker(r, v, spark, 0, { k: 1 }); const o = r.o + SPARK * 12, B = r.M, z0 = look * (1 + 0.5 * pulse((dead - 1.75) / 0.5)); for (let i = 0; i < 12; i++) if (i % 4 < 3) B[o + i] *= z0; B[o + 3] = v.x + X; B[o + 7] = y + Y; B[o + 11] = v.z + Z; } else r.hide(SPARK);
      for (let i = 0; i < 2; i++) { const c = fract(t * 0.36 + i * 0.5), k = Math.min(1, 6 * c) * (1 - ss(0.72, 1, c)) * (gone ? 1 - lie : 1); if (k < 0.03) r.hide(FLAKE + i); else r.joint(FLAKE + i, 0, 0, 0, 0, 0.25 * c, 0.3 * Math.sin(c * 4 + i), 0.12 * Math.sin(c * 7), 0.2 * Math.sin(c * 5 + i), (0.35 - 1.5 * c) * (low > 0.5 ? 0.6 : 1), -1.6 * c * (0.3 + v.run), 1, 1, 1); }
      // ---- the eyes: half shut for most of the time; wide open for the flame
      v.glow = Math.max(0.15, cold, 0.8 * warm); if (gone) { v.eyes = dead < 0.5 ? 1 : 0; v.angry = 0; v.blink = dead < 1.7 ? ease((dead - 0.7) / 0.6) : 1 - look; } else { v.blink = Math.max(v.blink, 0.22 * low, 0.45 * tired); }
    },
  };
}
export type { Rig };
