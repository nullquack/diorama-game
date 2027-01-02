/**
 * Wind shrine (`wind`): a light gate with sails and nothing in the middle. What it guards is the air between its posts. Pale stone, cream sails with a sea-green hem, violet storm gems in the foot; no other tower carries sails.
 * 1 two thin posts and a swung beam, three strips of cloth, a ball of moving air between them · 2 a round platform, four vanes that turn under a small cap · 3 the cap and its vanes have gone up and turn by themselves; between the posts hangs a piece of another sky
 * 4a The Funnel: a slow whirl of wind and leaves stands in the gate between two tall sails; it leaves, and a new one gathers · 4b The Weight: a heavy disc hangs face down between three leaning masts, and the grass lies flat all round · 5 awakened: a door of stone stands free in the air, shut, with white light round its edges. In the great act it opens.
 *
 * Moving air is drawn as bands: strips bent round an axis, widest in the middle and sharp at both ends, in two flat colours. See `band`, `ball`, `whirl`.
 */
import type { Make, V2, V3 } from '../make';
import { paint, type Surf } from '../paint';
import { Q, R as RB } from '../fx';
import type { Build, Frame, Rig } from '../rig';
import { hex, mixc, ss } from '../../pests/sculpt';
import { TAU, back, boing, clamp01, droop, ease, kick } from './common';
import { colours, deed, gilded } from './falcon';
import { COL, _a, _b, on } from './play';
import { AWAKE, CLOTH, GOLD, IRON, LIGHT, ROCK, ROOF, awaken, awakenAnim, beacon, branchOf, breathe, crystal, foot, gem, glaze, lit, out, sculpt, shaft, slab, tierOf, vein } from './masonry';

type Fx = Parameters<ReturnType<Build>>[2];
interface P3 { x: number; y: number; z: number }
const R = ROCK.moon, A = LIGHT.aether, S = LIGHT.storm, SAIL = CLOTH.cream, HEM = CLOTH.teal, AIR = lit('#effffa', 0.1, 0.95), AIR2 = lit('#6fe6da', 0.12, 0.9), AIR3 = lit('#2fb9c0', 0.1, 0.85), /** dark and heavy: what hangs over 4b */ WEIGHT = paint('#6f6a9c');

// ------------------------------------------------------------------ air
/** a stroke of wind lying round the Y axis: radius r, from angle a over `span`, `w` high in the middle, sharp at both ends. `flare` = how much wider the top edge runs than the bottom */
const band = (b: Make, C: Surf, r: number, a: number, span: number, w: number, flare = 0.4, rise = 0): void => { b.sheet(C, Math.max(6, Math.round(span * 2.6)), 1, (u, v) => { const k = Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.94 + 0.03)), 0.7), q = r + (v - 0.5) * w * k * flare, g = a + u * span; return [Math.sin(g) * q, (v - 0.5) * w * k + u * rise, Math.cos(g) * q]; }, { len: [span * r, w] }); };
/** a ball of moving air: three pairs of strokes round three axes. Joints n, n0…n2 */
function ball(b: Make, n: string, r: number): void { b.part(n, [0, 0, 0], () => ([[0.2, 0, 0.3, 1], [1.25, 0.4, 0, 0.86], [0.7, 1.9, 1.1, 0.7]] as const).forEach(([rx, ry, rz, k], i) => b.part(n + i, [0, 0, 0], () => { band(b, i === 1 ? AIR2 : AIR, r * k, 0, 3.7, r * 0.5, 0.2, r * 0.12); band(b, i === 0 ? AIR3 : AIR2, r * k * 0.92, 3.9, 2.1, r * 0.34, 0.2); }, [rx, ry, rz]))); }
function ballAnim(r: Rig, f: Frame, n: string, R0: number, reach = 2.4): void {
  const J = r.j(n), s = f.shot, d = droop(f), go = s < 0.3 ? s / 0.3 : 1, grow = s < 0.3 ? 0 : back((s - 0.45) / Math.max(0.5, Math.min(1.1, f.period * 0.4)), 1.4), e = 1 - (1 - go) * (1 - go); J.y = 0.07 * Math.sin(f.t * 1.5) - d * 0.35;
  if (s < 0.3) { J.x = Math.sin(f.aim) * reach * e; J.z = Math.cos(f.aim) * reach * e; J.s = (1 + 1.1 * e) * (go < 0.7 ? 1 : 1 - (go - 0.7) / 0.3) + 0.001; J.sy = 1 - 0.2 * e; } else J.s = Math.max(0.001, grow * (1 - 0.34 * f.ant + 0.05 * Math.sin(f.t * 2.3)) * (1 - 0.45 * d));
  for (let i = 0; i < 3; i++) r.j(n + i).ry = f.spin * (2.1 + i * 0.5) * (i % 2 ? -1 : 1) + f.ant * f.ant * 5 + (s < 0.3 ? e * 7 : 0); void R0;
}
/** a whirl standing on the origin: n rings of two strokes, h high, r wide at the top; leaves ride on it. Joints w, w0…, wl */
function whirl(b: Make, n: number, h: number, r: number): void {
  b.part('w', [0, 0, 0], () => { for (let i = 0; i < n; i++) { const t = (i + 0.35) / n, q = 0.13 + (r - 0.13) * Math.pow(t, 1.25), w = (h / n) * (0.72 + 0.3 * t); b.part('w' + i, [0, t * h, 0], () => { band(b, i % 3 === 1 ? AIR2 : AIR, q, i * 1.3, 4.3, w, 0.7, w * 0.34); band(b, i % 3 === 1 ? AIR : i % 3 ? AIR3 : AIR2, q * 0.9, i * 1.3 + 3.6, 3.1, w * 0.78, 0.7, w * 0.3); }, [0.07 * (i % 2 ? 1 : -1), 0, 0.06]); }
    b.part('wl', [0, 0, 0], () => { for (let i = 0; i < 9; i++) { const t = (i + 0.5) / 9, q = 0.3 + (r - 0.1) * Math.pow(t, 1.2), g = i * 2.4; b.at([Math.sin(g) * q, t * h, Math.cos(g) * q], () => b.ext(i % 3 === 0 ? paint('#ffb43c') : i % 3 === 1 ? paint('#7fce5a') : paint('#3f9a5c'), [[0, -0.13], [0.065, -0.03], [0.05, 0.06], [0, 0.14], [-0.055, 0.05], [-0.06, -0.04]], 0.025, { b: 0 }), [0.9 * Math.sin(i * 2), g, i * 1.1]); } }); });
}
function whirlAnim(r: Rig, f: Frame, n: number, k: number, reach: number): void {
  const s = f.shot, d = droop(f), W = r.j('w'), go = clamp01(s / 0.42), e = go * go * (1.6 - 0.6 * go); if (s < 0.42) { W.x = Math.sin(f.aim) * reach * e; W.z = Math.cos(f.aim) * reach * e; W.s = 1 - 0.75 * clamp01((go - 0.72) / 0.28); W.rx = 0.34 * Math.cos(f.aim) * Math.sin(go * Math.PI); W.rz = -0.34 * Math.sin(f.aim) * Math.sin(go * Math.PI); } else { W.s = 1; }
  W.sy = 1 + 0.14 * f.ant - 0.3 * d; for (let i = 0; i < n; i++) { const u = s < 0.42 ? 1 : back((s - 0.55 - i * 0.11) / 0.45, 1.5), J = r.j('w' + i), sw = 0.05 * k * (0.4 + i / n); J.s = Math.max(0.001, u * (1 - 0.14 * f.ant)); J.ry = f.spin * (4.2 - 2.2 * (i / n)) + f.ant * f.ant * 4; J.x = sw * Math.sin(f.t * 1.7 - i * 0.55); J.z = sw * Math.cos(f.t * 1.4 - i * 0.55); J.y = s >= 0.42 ? -(1 - clamp01(u)) * 0.3 : 0; }
  const L = r.j('wl'); L.ry = f.spin * 2.6 + f.ant * 2; L.s = s < 0.42 ? 1 : Math.max(0.001, back((s - 0.9) / 0.6, 1.2)); L.y = 0.06 * Math.sin(f.t * 2.1);
}
/** a stroke of moving air from a to b round c: widest in the middle, drawn out to nothing at both ends (two ribbons, tail to tail) */
function stroke(fx: NonNullable<Fx>, a: P3, b: P3, c: P3, w: number, col: typeof COL.white, I: number, seed: number): void {
  const p = { x: (a.x + 2 * c.x + b.x) / 4, y: (a.y + 2 * c.y + b.y) / 4, z: (a.z + 2 * c.z + b.z) / 4 }; for (const e of [a, b]) fx.ribbon(RB.THREAD, e, p, { x: (e.x + c.x) / 2, y: (e.y + c.y) / 2, z: (e.z + c.z) / 2 }, 0.003, w, col, I, seed);
}
/** streaks that leave the gate toward the aim, one after the other, each with its own bend */
function gust(r: Rig, f: Frame, fx: Fx, at: string, n: number, k: number, all = false): void {
  if (!on(r, f, fx)) return; r.at(at, _a); const ax = _a.x, ay = _a.y, az = _a.z; if (f.shot < 0.55) for (let i = 0; i < n; i++) { const u = clamp01((f.shot - (i % 4) * 0.03) / 0.4); if (u <= 0 || u >= 1) continue; const g = all ? (i / n) * TAU + f.seed : f.aim + ((i + 0.5) / n - 0.5) * 1.0, X = Math.sin(g), Z = Math.cos(g), h0 = ((i * 0.618) % 1 - 0.5) * 0.9 * k, d1 = (0.3 + 5.2 * ease(u)) * k, d0 = Math.max(0.2, d1 - 2.3 * Math.sin(u * Math.PI) * k), q = (i % 2 ? 1 : -1) * 0.35 * k; _a.set(ax + X * d0, ay + h0 - 0.1 * d0 * k, az + Z * d0); _b.set(ax + X * d1, Math.max(r.root.position.y + 0.35, ay + h0 - 0.16 * d1 * k), az + Z * d1); const m = { x: (_a.x + _b.x) / 2 + Z * q, y: (_a.y + _b.y) / 2 + 0.2, z: (_a.z + _b.z) / 2 - X * q }; stroke(fx, _a, _b, m, (i % 3 ? 0.055 : 0.13) * k, i % 3 ? COL.white : A.c, 1 - u * 0.5, i * 0.31); if (i === 1) fx.sprite(Q.SWIRL, _b, (0.3 + 0.35 * u) * k, COL.white, 0.8 * (1 - u), 0, g + u * 6, 0.2); }
}
/** a breath that always goes through the gate */
function draught(r: Rig, f: Frame, fx: Fx, at: string, k: number, n = 3): void { if (!on(r, f, fx)) return; r.at(at, _a); const ax = _a.x, ay = _a.y, az = _a.z, X = Math.sin(0.5), Z = Math.cos(0.5); for (let i = 0; i < n; i++) { const u = (f.t * 0.34 + i / n + f.seed * 0.1) % 1, e = u * 4.2 - 2.1, l = 0.9 * Math.sin(u * Math.PI), h = ((i * 0.618) % 1 - 0.4) * 1.1 * k; if (l < 0.1) continue; _a.set(ax + X * (e - l) * k, ay + h, az + Z * (e - l) * k); _b.set(ax + X * (e + l) * k, ay + h + 0.1, az + Z * (e + l) * k); fx.ribbon(RB.THREAD, _a, _b, { x: ax + X * e * k, y: ay + h + 0.3 * k * (i % 2 ? 1 : -1), z: az + Z * e * k }, 0.004, 0.03 * k * Math.sin(u * Math.PI), COL.white, 0.75 * (1 - f.dis), i * 0.4); } }

// ------------------------------------------------------------------ stone and sail
/** a slender post from a to e, six sides, a foot and a head of its own */
function post(b: Make, a: V3, e: V3, r0: number, r1: number): void { glaze(b, { lo: R.glaze, k: 0.55, pow: 0.8 }, () => b.span(a, e, (l) => { b.facets(R.mid, 6, [[r0 * 1.45, 0], [r0 * 1.35, 0.12], [r0, 0.2], [r1, l - 0.12]]); b.facets(R.hi, 6, [[r1, l - 0.14], [r1 * 1.55, l - 0.08], [r1 * 1.5, l]]); })); }
/** a bent post through the points, thinner toward the top */
const bent = (b: Make, pts: V3[], r0: number, r1: number, n = 7): void => { glaze(b, { lo: R.glaze, hi: '#fffaf0', k: 0.55, kh: 0.3, pow: 0.8 }, () => b.tube(R.mid, (t) => r0 + (r1 - r0) * t, pts, { n, seg: 6 })); };
/** the swung beam of a shrine, w to each side, ends turned up */
const beam = (b: Make, w: number, d: number, th = 0.17, up = 0.3): void => { const L: V2[] = [], U: V2[] = []; for (let i = 0; i <= 8; i++) { const x = (i / 4 - 1) * w, q = Math.pow(Math.abs(i / 4 - 1), 2.6) * up; L.push([x, q - (1 - Math.abs(i / 4 - 1)) * 0.02]); U.unshift([x * 1.03, q + th * (1 - 0.35 * Math.abs(i / 4 - 1))]); } glaze(b, { lo: R.glaze, k: 0.3 }, () => b.ext(R.hi, [...L, ...U], d, { b: 0.04, grain: 'x' })); };
/** a hanging strip: cream, a green hem at the end. The joint swings it */
function strip(b: Make, n: string, w: number, l: number): void { b.part(n, [0, 0, 0], () => { const P = (u: number, v: number): V3 => [(u - 0.5) * w * (1 - 0.15 * v), -v * l, 0.05 * Math.sin(v * 5 + u)]; b.sheet(SAIL, 2, 5, (u, v) => P(u, v * 0.8), { fl: (_u, v) => v * 0.5, len: [w, l] }); b.sheet(HEM, 2, 1, (u, v) => P(u, 0.8 + v * (0.2 - 0.1 * Math.abs(u * 2 - 1))), { fl: (_u, v) => 0.4 + v * 0.1, len: [w, l * 0.2] }); }); }
/** swings a strip: hangs and stirs, is sucked toward the gate before the blow and thrown out along the aim with it */
function swing(r: Rig, f: Frame, n: string, i: number, k = 1): void { const J = r.j(n), q = kick(f.shot, 0.06, 0.45) * 1.25 * k - f.ant * 0.35, w = 1 - f.dis * 0.9; J.rx = -Math.cos(f.aim) * q - (0.13 + 0.07 * Math.sin(f.t * 1.7 + i)) * w - 0.08 * q * Math.sin(f.t * 21 + i); J.rz = Math.sin(f.aim) * q + 0.1 * Math.sin(f.t * 1.3 + i * 1.7) * w; }
/** one vane of a wheel: a spar along +X and a sail that hangs back from it, belly down */
function vane(b: Make, l: number, w: number, r0 = 0.2): void {
  b.rod(R.lo, 0.045, [0, 0, 0], [l * 1.04, 0.03, 0], { seg: 5, r2: 0.026 }); const P = (u: number, v: number): V3 => { const x = r0 + (l - r0) * u; return [x - v * 0.22 * l * u, 0.02 - 0.3 * w * v - 0.16 * w * Math.sin(v * Math.PI) * (0.4 + u), -v * w * (0.42 + 0.58 * Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.62))]; };
  b.sheet(SAIL, 4, 2, (u, v) => P(u, v * 0.82), { fl: (u, v) => v * 0.16 * u, len: [l, w] }); b.sheet(HEM, 4, 1, (u, v) => P(u, 0.82 + v * 0.18), { fl: (u) => 0.16 * u, len: [l, w * 0.2] });
}
/** the wheel of four vanes and the cap over it */
function wheel(b: Make, n: string, l: number, w: number, cap: number, h: number): void {
  b.part(n, [0, 0, 0], () => { for (let i = 0; i < 4; i++) b.at([0, 0, 0], () => vane(b, l, w, cap * 0.5), [0, (i * TAU) / 4 + 0.35, 0]); b.facets(R.lo, 8, [[0.1, -0.2], [cap * 0.55, -0.02], [cap * 0.55, 0.06]]);
    glaze(b, { lo: '#1a3f9c', hi: '#aaf7e8', k: 0.55, kh: 0.5 }, () => b.facets(ROOF.teal, 8, [[cap, 0.04], [cap * 0.56, h * 0.36], [cap * 0.24, h * 0.72], [0.02, h]])); b.facets(R.hi, 8, [[cap * 0.97, 0.0], [cap * 1.05, 0.03], [cap * 0.96, 0.09]]); b.at([0, h - 0.06, 0], () => crystal(b, A, 0.36, 0.085, { n: 4, glow: 0.24 })); });
}
/** storm gems set in the foot */
const gems = (b: Make, y: number, r: number, at: number[], s = 0.1): void => { for (const a of at) out(b, [Math.sin(a) * r, y, Math.cos(a) * r], a, -0.12, () => gem(b, S, s)); };
/** a piece of another sky, standing in the XY plane: deep blue above, sea light below, a bank of cloud, two stars. Its edge is white */
function otherSky(b: Make, rx: number, ry: number): void {
  const lo = hex('#8ff6e6'), mid = hex('#2f86e0'), hi = hex('#2a1f8c'), cl = hex('#ffffff'); for (const s of [1, -1]) sculpt(b, (q) => q.lens([0, 0, 0.01 * s], [rx, ry, 0.05], s > 0 ? 0 : Math.PI, 0, { col: (p) => { const y = p.y / ry, x = p.x / rx, c = y + 0.34 - 0.13 * Math.sin(x * 5 + 1) - 0.08 * Math.sin(x * 11); return c > -0.12 && c < 0.1 ? cl : mixc(mixc(lo, mid, ss(-0.9, -0.05, y)), hi, ss(-0.05, 0.8, y)); } }, 20, 5), 1, lit('#ffffff', 0.13, 0.95));
  const ring: V3[] = []; for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU, w = 1 + 0.02 * Math.sin(a * 5); ring.push([Math.cos(a) * rx * 1.03 * w, Math.sin(a) * ry * 1.03 * w, 0]); } b.tube(AIR, 0.04, ring, { closed: true, n: 22, seg: 4 }); for (const [x, y, s] of [[-0.3, 0.5, 0.06], [0.24, 0.32, 0.045], [0.1, 0.7, 0.04]]) b.facets(lit('#ffffff', 0.3, 0.95), 4, [[s, 0], [0.005, s * 0.4]].map(([a, c]) => [a, c] as [number, number]), x * rx, y * ry, 0.06);
}
/** the door of the north wind: two leaves of stone that meet in a point, light behind them, standing on the origin. w = half width, h high. Joints door, dl, dr */
function door(b: Make, w: number, h: number): void {
  const leaf = (g: number, x0 = 0.012): V2[] => [[x0 - g, -g], [w + g, -g], [w + g, h * 0.6], [w * 0.86 + g, h * 0.77 + g * 0.5], [w * 0.52 + g * 0.5, h * 0.91 + g], [x0 - g * 0.3, h + g * 1.3]], m = (p: V2[], s: number): V2[] => p.map(([x, y]) => [x * s, y]);
  b.part('door', [0, 0, 0], () => {
    for (const s of [1, -1]) { b.at([0, 0, -0.1], () => b.ext(lit('#ffffff', 0.34, 0.95), m(leaf(0.055, 0), s), 0.05, { b: 0 })); b.at([0, 0, -0.06], () => glaze(b, { lo: '#7ff0e6', hi: '#ffffff', k: 0.8, kh: 0.8 }, () => b.ext(lit('#dffcff', 0.3, 0.95), m(leaf(-0.02, 0), s), 0.03, { b: 0 }))); }
    b.anchor('door', 0, h * 0.5, 0.1);
    for (const s of [1, -1]) b.part(s > 0 ? 'dr' : 'dl', [s * w, 0, 0.02], () => b.at([-s * w, 0, 0], () => {
      glaze(b, { lo: '#5f8fd0', hi: '#ffffff', k: 0.62, kh: 0.7 }, () => { b.ext(R.hi, m(leaf(0), s), 0.16, { b: 0.035 }); b.at([0, 0, 0.1], () => b.ext(R.hi, m(leaf(0), s), 0.07, { b: 0.02, holes: [m([[0.075, 0.1], [w - 0.09, 0.1], [w - 0.09, h * 0.57], [w * 0.78, h * 0.72], [w * 0.46, h * 0.83], [0.075, h * 0.89]], s)] })); });
      // half of the sign of the wind on each leaf: three strokes that curl
      for (const [y, l, c] of [[0.24, 0.62, 0.13], [0.42, 0.78, 0.16], [0.6, 0.56, 0.12]]) { const p: V3[] = []; for (let i = 0; i <= 9; i++) { const t = i / 9; if (t < 0.5) p.push([(0.05 + (w * l - 0.05) * (t / 0.5)) * s, h * y + 0.02 * Math.sin(t * 9), 0.115]); else { const a = ((t - 0.5) / 0.5) * 4.0, q = c * (1 - 0.13 * a); p.push([(w * l + Math.sin(a) * q * 0.9) * s, h * y + c * 0.9 - Math.cos(a) * q * 0.9, 0.115]); } } b.tube(lit('#35c9c4', 0.24, 0.8), (t) => 0.042 * (1 - 0.45 * t), p, { raw: true, seg: 4 }); }
      for (const y of [0.2, 0.5]) b.box(IRON, w * 0.5, 0.075, 0.05, s * w * 0.76, h * y, 0.13, { edge: false }); b.at([s * 0.13, h * 0.33, 0.15], () => b.at([0, 0, 0], () => b.torus(GOLD, 0.085, 0.02, 0, 0, 0, { seg: 8 }), [Math.PI / 2, 0, 0]));
    }));
  });
}
/** what the crown of an awakened one is made of: strokes of wind that curl over at the tip */
const curl = (b: Make) => (_i: number, big: boolean): void => { const h = big ? 0.66 : 0.4; glaze(b, { lo: A.mid, hi: '#ffffff', k: 0.8, kh: 0.6 }, () => b.tube(R.hi, (t) => (big ? 0.07 : 0.055) * Math.pow(Math.max(0, 1 - t), 0.6) + 0.01, [[0, -0.05, 0], [0, h * 0.4, -0.05], [0, h * 0.82, 0.02], [0, h, 0.16], [0, h * 0.86, 0.26]], { n: 6, seg: 5, flat: 1.5 })); };

/** The North Wind. 0 … 1.2 the light in the cracks grows and the leaves shake; then they fly open, the wind goes out, and they fall shut */
function doorAnim(r: Rig, f: Frame, fx: Fx, k: number): void {
  const W = 1.1, a = deed(r, f, W), D = r.j('door'), d = droop(f), w = a >= 0 && a < W ? a / W : 0, o = a >= W && a < 9 ? back((a - W) / 0.32, 1.5) * (1 - ease((a - W - 1.5) / 0.7)) : 0, shut = a > W + 2.2 && a < 9 ? kick(a - W - 2.2, 0.03, 0.12) : 0, shake = w * w * 0.05 * Math.sin(f.t * 47); D.y = (0.09 * Math.sin(f.t * 0.9) + 0.12 * w - d * 0.5) * k; D.rx = 0.03 * Math.sin(f.t * 0.7) - 0.08 * w + 0.1 * shut; D.rz = 0.02 * Math.sin(f.t * 0.6) + d * 0.1 + shake * 0.3; D.ry = 0.12 * Math.sin(f.t * 0.35);
  const gap = 0.05 * (0.5 + 0.5 * Math.sin(f.t * 1.9)) + 0.05 * kick(f.shot, 0.04, 0.3) + 0.2 * w * w + Math.abs(shake); r.j('dr').ry = -(gap + o * 1.95); r.j('dl').ry = gap + o * 1.95;
  if (!on(r, f, fx)) return; r.at('door', _a); const I = clamp01(0.16 + 0.4 * w + 0.3 * o + 0.4 * f.night) * (1 - f.dis); for (let i = 0; i < 4; i++) fx.sprite(Q.GLOW, _a, (2.4 - i * 0.5 + o * 0.5) * k, i > 1 ? COL.white : A.c, 0.13 * I, 0, 0, -0.7 + i * 0.05);
  if (o > 0.1) { const ax = _a.x, ay = _a.y, az = _a.z; for (let i = 0; i < 18; i++) { const u = (a * 1.3 + i * 0.618) % 1, g = f.aim + ((i * 0.382) % 1 - 0.5) * 1.1, X = Math.sin(g), Z = Math.cos(g), h = ((i * 0.71) % 1 - 0.5) * 1.6 * k, d1 = (0.6 + 8.6 * Math.pow(u, 0.8)) * k, d0 = Math.max(0.1, d1 - 5.2 * Math.sin(u * Math.PI)); _a.set(ax + X * d0, ay + h - d0 * 0.3, az + Z * d0); _b.set(ax + X * d1, Math.max(r.root.position.y + 0.4, ay + h - d1 * 0.34), az + Z * d1); stroke(fx, _a, _b, { x: (_a.x + _b.x) / 2 + Z * 0.5 * (i % 2 ? 1 : -1), y: (_a.y + _b.y) / 2 + 0.55, z: (_a.z + _b.z) / 2 - X * 0.5 * (i % 2 ? 1 : -1) }, (i % 3 ? 0.07 : 0.22) * k, i % 3 ? COL.white : A.c, o * (1 - u * u * 0.6), i * 0.37); } }
}
/** chimes of gold under a beam */
const chime = (b: Make, n: string, l: number): void => { b.part(n, [0, 0, 0], () => { b.rod(IRON, 0.012, [0, 0, 0], [0, -l * 0.5, 0], { seg: 4 }); b.facets(GOLD, 6, [[0.085, -l], [0.06, -l * 0.66], [0.02, -l * 0.5]]); b.facets(A.tip ? lit(A.tip, 0.2) : GOLD, 4, [[0.012, -l * 1.28], [0.035, -l * 1.14], [0.012, -l * 0.98]]); }); };

/** a gold edge round the floor and a long streamer in the owner's colour for whoever has mastered it */
export const wind: Build = (b, v) => {
  const A = tower(b, v), k = v > 5 ? AWAKE : 1, [q, y, x, h, z] = ([[0.76, 0.5, 1.3, 2.66, 0], [0.9, 1.1, 0.05, 4.12, 0], [0.92, 0.94, 0.05, 5.26, -0.3], [0.96, 1.0, 0.97, 5.1, -0.1], [0.96, 1.0, 1.48, 4.66, 0.49]] as const)[v > 5 ? v - 3 : v - 1];
  b.at([0, 0, 0], () => { b.part('gold', [0, 0, 0], () => b.facets(GOLD, 8, [[q + 0.004, 0, 0.5], [q + 0.034, 0.02, 0.5], [q + 0.034, 0.07, 0.5], [q + 0.004, 0.09, 0.5]], 0, y, 0)); b.anchor('pen', x, h, z); }, undefined, k);
  return (r, f, fx) => { A(r, f, fx); gilded(r, f, ['gold']); colours(r, f, fx, 'pen', 2.1, 0.1); };
};
const tower: Build = (b, v) => {
  const t = tierOf(v), br = branchOf(v);
  if (t === 1) {
    const y0 = foot(b, v, R, S, { marks: true, rock: -2.2, k: 0.84 }), top = 2.36; b.drop(1, () => { slab(b, R.hi, 8, 0.76, 0.09, y0 - 0.02, 0.03); b.at([0, y0 + 0.08, 0], () => { for (let i = 0; i < 2; i++) band(b, lit(A.mid, 0.3, 0.8), 0.42 - i * 0.16, i * 3, 4.4, 0.05, 1); }); for (const s of [1, -1]) { post(b, [s * 0.72, y0 - 0.02, 0], [s * 0.9, top, 0], 0.125, 0.085); out(b, [s * 0.745, y0 + 0.13, 0.16], 0, 0, () => gem(b, S, 0.075)); } });
    b.drop(3, () => { b.at([0, top - 0.02, 0], () => beam(b, 1.34, 0.26, 0.17, 0.32)); b.at([0, top - 0.3, 0], () => b.box(R.lo, 1.72, 0.085, 0.12, 0, 0, 0, { b: 0.02 })); b.at([0, top - 0.19, 0.1], () => b.box(HEM, 0.3, 0.17, 0.05, 0, 0, 0, { b: 0.01 })); });
    b.drop(4, () => { b.at([-1.18, top + 0.2, 0.02], () => strip(b, 's0', 0.27, 1.28)); b.at([1.18, top + 0.2, 0.02], () => strip(b, 's1', 0.27, 1.02)); b.at([0.55, top - 0.02, -0.14], () => strip(b, 's2', 0.25, 0.86)); b.at([-0.46, top - 0.3, 0], () => chime(b, 'c0', 0.26)); }); b.at([0, 1.34, 0], () => b.drop(5, () => ball(b, 'air', 0.58))); b.anchor('m', 0, 1.34, 0);
    return (r, f, fx) => { breathe(r, f); ballAnim(r, f, 'air', 0.54); for (let i = 0; i < 3; i++) swing(r, f, 's' + i, i); r.j('c0').rz = 0.25 * Math.sin(f.t * 2.3) + kick(f.shot, 0.05, 0.5) * 0.8 * Math.cos(f.shot * 14); gust(r, f, fx, 'm', 7, 0.9); draught(r, f, fx, 'm', 0.8, 2); };
  }
  if (t === 2) {
    const y0 = foot(b, v, R, S, { steps: true, k: 0.94 }), H = 0.5, fl = y0 + H, top = 2.72; b.drop(1, () => { shaft(b, R, { y: y0, h: H, r0: 0.78, r1: 0.74, skip: [0] }); gems(b, y0 + 0.26, 0.76, [-0.8, 0.8], 0.09); b.at([0, y0 + 0.24, 0.75], () => gem(b, S, 0.11)); }); b.drop(1, () => { glaze(b, { lo: R.glaze, k: 0.4 }, () => b.facets(R.lo, 8, [[0.74, 0, 0.5], [0.98, 0.16, 0.5]], 0, fl - 0.04, 0)); slab(b, R.lo, 8, 0.9, 0.11, fl + 0.1, 0.035); });
    const y1 = fl + 0.2; b.drop(2, () => { for (const s of [1, -1]) post(b, [s * 0.66, y1, 0], [s * 0.74, top - 0.14, 0], 0.13, 0.085); b.at([0, top - 0.18, 0], () => beam(b, 1.08, 0.24, 0.15, 0.16)); b.facets(R.mid, 6, [[0.16, 0], [0.085, 0.16], [0.07, 0.46]], 0, top - 0.06, 0); });
    b.at([0, top + 0.5, 0], () => b.drop(4, () => wheel(b, 'mill', 1.42, 0.7, 0.42, 0.7))); b.drop(3, () => { b.at([-0.98, top - 0.06, 0.03], () => strip(b, 's0', 0.24, 0.96)); b.at([0.98, top - 0.06, 0.03], () => strip(b, 's1', 0.24, 0.8)); }); b.at([0, y1 + 0.68, 0], () => b.drop(5, () => ball(b, 'air', 0.55))); b.anchor('m', 0, y1 + 0.68, 0); b.light = { anchor: 'm', color: A.lamp, intensity: 3, radius: 5, night: 1 };
    return (r, f, fx) => { breathe(r, f); ballAnim(r, f, 'air', 0.5); for (let i = 0; i < 2; i++) swing(r, f, 's' + i, i); const M = r.j('mill'); M.ry = f.spin * 0.9 + f.whirl * 2.6; M.y = -0.06 * f.ant + 0.09 * kick(f.shot, 0.05, 0.25); M.rz = 0.02 * Math.sin(f.t) + droop(f) * 0.12; gust(r, f, fx, 'm', 8, 1); draught(r, f, fx, 'm', 0.9); beacon(r, f, fx, 'm', A, 1.5); };
  }
  if (t === 3) {
    const y0 = foot(b, v, R, S, { steps: true }), H = 0.24, fl = y0 + H, y1 = fl + 0.2, cy = y1 + 1.55, top = 3.3; b.drop(1, () => { shaft(b, R, { y: y0, h: H, r0: 0.82, r1: 0.74, skip: [0] }); gems(b, y0 + 0.12, 0.82, [-0.8, 0.8, 2.3, -2.3], 0.11); b.at([0, y0 + 0.12, 0.82], () => gem(b, S, 0.12)); glaze(b, { lo: R.glaze, k: 0.4 }, () => b.facets(R.lo, 8, [[0.74, 0, 0.5], [1.02, 0.18, 0.5]], 0, fl - 0.05, 0)); slab(b, R.mid, 8, 0.92, 0.11, fl + 0.1, 0.035); });
    b.drop(2, () => { for (const s of [1, -1]) { bent(b, [[s * 0.7, y1 - 0.02, 0], [s * 1.24, y1 + 0.7, 0], [s * 1.38, y1 + 1.5, 0], [s * 1.3, top - 0.22, 0], [s * 1.5, top + 0.1, 0]], 0.16, 0.08); b.facets(R.hi, 6, [[0.22, 0], [0.2, 0.14]], s * 0.64, y1 - 0.02, 0); b.at([s * 1.52, top + 0.12, 0], () => crystal(b, A, 0.34, 0.085, { n: 4, glow: 0.24 })); b.at([s * 1.36, y1 + 1.0, 0.13], () => gem(b, S, 0.09)); } });
    b.at([0, cy, 0], () => b.drop(3, () => b.part('sky', [0, 0, 0], () => { b.at([0, 0, 0], () => otherSky(b, 0.72, 0.98), [-0.42, 0, 0]); b.part('rim', [0, 0, 0], () => { for (let i = 0; i < 3; i++) b.at([0, 0, 0], () => band(b, i ? AIR2 : AIR, 0.86, i * 2.1, 1.9, 0.26, 0.1), [Math.PI / 2, 0, 0], [0.92, 1, 1.2]); }); })));
    b.at([0, top + 1.15, -0.3], () => b.drop(5, () => wheel(b, 'mill', 1.5, 0.62, 0.34, 0.6))); b.drop(4, () => { b.at([-1.44, y1 + 1.9, 0.1], () => strip(b, 's0', 0.24, 1.1)); b.at([1.44, y1 + 1.9, 0.1], () => strip(b, 's1', 0.24, 0.86)); }); b.anchor('m', 0, cy, 0.1); b.light = { anchor: 'm', color: A.lamp, intensity: 5, radius: 6, night: 0.8 };
    return (r, f, fx) => { breathe(r, f); const k = kick(f.shot, 0.05, 0.3), d = droop(f); for (let i = 0; i < 2; i++) swing(r, f, 's' + i, i); const M = r.j('mill'); M.ry = f.spin * 1.1 + f.whirl * 3.2; M.y = 0.07 * Math.sin(f.t * 1.3) - 0.1 * f.ant + 0.2 * k - d * 0.34; M.rz = 0.03 * Math.sin(f.t * 0.9) + d * 0.14; M.rx = 0.03 * Math.cos(f.t * 0.8); const Y = r.j('sky'); Y.y = 0.04 * Math.sin(f.t * 1.1) - d * 0.1; Y.s = 1 - 0.14 * f.ant + 0.12 * k; Y.sy = 1 + 0.05 * (f.shot < 1 ? boing(f.shot, 5, 3) : 0); Y.ry = 0.14 * Math.sin(f.t * 0.6); const M2 = r.j('rim'), s = f.shot, go = clamp01(s / 0.34), e = 1 - (1 - go) * (1 - go); M2.rz = -f.spin * 1.5 - f.ant * f.ant * 3 - (s < 0.34 ? e * 5 : 0); if (s < 0.34) { M2.x = Math.sin(f.aim) * 2.8 * e; M2.z = Math.cos(f.aim) * 2.8 * e; M2.y = -0.5 * e; M2.ry = f.aim * e; M2.s = (1 + 0.7 * e) * (1 - clamp01((go - 0.75) / 0.25)) + 0.001; } else M2.s = Math.max(0.001, back((s - 0.5) / 0.7, 1.3)); gust(r, f, fx, 'm', 10, 1.1); draught(r, f, fx, 'm', 1); beacon(r, f, fx, 'm', A, 1.8); };
  }
  const K = t === 5 ? AWAKE : 1;
  const y0 = foot(b, v, R, S, { steps: true }), H = 0.3, fl = y0 + H, y1 = fl + 0.21, plinth = (): void => { b.drop(1, () => { shaft(b, R, { y: y0, h: H, r0: 0.86, r1: 0.78, skip: t === 5 ? [0, 2, 6] : [0], gold: true }); gems(b, y0 + 0.15, 0.84, [-0.8, 0.8, 2.3, -2.3], 0.11); b.at([0, y0 + 0.15, 0.84], () => gem(b, S, 0.12)); if (t === 5) for (const i of [2, 6]) vein(b, S, 0.86, 0.78, i, y0 + 0.06, H * 0.9, i); glaze(b, { lo: R.glaze, k: 0.4 }, () => b.facets(R.lo, 8, [[0.78, 0, 0.5], [1.08, 0.18, 0.5]], 0, fl - 0.05, 0)); slab(b, R.mid, 8, 0.96, 0.12, fl + 0.1, 0.04); }); };
  if (br === 1) { // ---- The Funnel
    const n = t === 5 ? 4 : 6, h = t === 5 ? 0.5 : 3.0, rw = t === 5 ? 0.5 : 0.86; b.at([0, 0, 0], () => {
      plinth(); for (const s of [1, -1]) b.drop(2, () => { bent(b, [[s * 0.84, y1 - 0.02, -0.12], [s * 1.06, y1 + 0.9, -0.16], [s * 1.12, y1 + 2.1, -0.16], [s * 0.98, 4.74, -0.1]], 0.14, 0.06); b.facets(R.hi, 6, [[0.22, 0], [0.19, 0.15]], s * 0.84, y1 - 0.02, -0.12); b.at([s * 0.97, 4.72, -0.1], () => crystal(b, S, 0.42, 0.1, { n: 5, glow: 0.22 })); });
      // two sails on each mast: a tall one that swells to the side and a short one behind it. From above they stand round the whirl like petals
      const jib = (s: number, w: number, hh: number, ang: number, nm: string): void => { b.part(nm, [s * 1.02, y1 + 0.34, -0.14], () => b.at([0, 0, 0], () => { const yd: V3 = [s * w, 0.2, 0]; b.rod(R.lo, 0.045, [0, 0.06, 0], [yd[0] * 1.06, yd[1], yd[2]], { seg: 5, r2: 0.03 }); const P = (u: number, q: number): V3 => { const x = u * (1 - q), y = 0.1 + yd[1] * x + hh * q; return [s * 0.03 + s * (w - 0.03) * x + s * 0.2 * Math.sin(q * Math.PI) * u + s * (0.1 * Math.sin(q * Math.PI) - 0.05 * q), y, 0.46 * Math.sin(Math.min(1, x * 1.15 + 0.06 * u) * Math.PI) * (1 - q * 0.5)]; }; b.sheet(SAIL, 4, 6, (u, q) => P(u * 0.84, q), { fl: (u, q) => u * (1 - q) * 0.3, len: [w, hh] }); b.sheet(HEM, 1, 6, (u, q) => P(0.84 + u * 0.16, q), { fl: (_u, q) => (1 - q) * 0.3, len: [0.2, hh] }); for (const q of [0.3, 0.56]) b.tube(R.lo, 0.026, [P(0, q), P(0.5, q - 0.02), P(1, q - 0.05)].map(([x, y, z]) => [x, y, z + 0.03] as V3), { n: 4, seg: 4 }); }, [0, s * ang, 0])); };
      for (const s of [1, -1]) b.drop(3, () => { jib(s, 0.9, 2.86, -0.12, s > 0 ? 'sr' : 'sl'); jib(s, 0.78, 2.1, 1.12, s > 0 ? 'tr' : 'tl'); });
      b.at([0, y1 + 0.02, 0], () => b.drop(4, () => whirl(b, n, h, rw))); b.anchor('m', 0, y1 + 1.3, 0); b.anchor('sea', 0, y1 + 0.5, 0.4); if (t === 5) b.at([0, y1 + 1.62, 0.02], () => b.drop(5, () => door(b, 0.76, 2.36)));
    }, undefined, K);
    if (t === 5) awaken(b, A, R, { y: 6.6, r: 0.6, waist: 1.9, wr: 1.9, crown: curl(b) }); else b.light = { anchor: 'm', color: A.lamp, intensity: 5, radius: 7, night: 0.7 };
    return (r, f, fx) => { breathe(r, f); whirlAnim(r, f, n, K, 3.4 * K); const k = kick(f.shot, 0.08, 0.5), d = droop(f); for (const s of [1, -1]) { const J = r.j(s > 0 ? 'sr' : 'sl'); J.ry = s * (-0.12 + 0.07 * Math.sin(f.t * 1.1 + s) + 0.3 * f.ant - 0.42 * k + d * 0.25); J.ly = 1 - 0.1 * d; const B = r.j(s > 0 ? 'tr' : 'tl'); B.ry = s * (0.06 * Math.sin(f.t * 0.9 + s + 1) - 0.2 * f.ant + 0.36 * k); }
      gust(r, f, fx, 'm', 6, 1.1 * K); draught(r, f, fx, 'm', 1.1 * K, 2); if (on(r, f, fx)) { const o = r.root.position; for (let i = 0; i < 5; i++) { const u = (f.t * 0.5 + i / 5) % 1, g = i * 2.4 + f.t * 2.6, q = (1.5 - u * 0.9) * K; _b.set(o.x + Math.sin(g) * q, o.y + 0.16 + u * 1.2, o.z + Math.cos(g) * q); fx.sprite(i % 2 ? Q.PETAL : Q.MOTE, _b, (i % 2 ? 0.15 : 0.06) * Math.sin(u * Math.PI), i % 2 ? COL.green : COL.white, 1 - f.dis, 0, g, 0.1); } } if (t < 5) beacon(r, f, fx, 'm', A, 1.9); else { doorAnim(r, f, fx, K); awakenAnim(r, f, fx, A); } };
  }
  // ---- The Weight
  const hang = 3.3, arm = 4.35; b.at([0, 0, 0], () => {
    plinth(); b.drop(2, () => { for (let i = 0; i < 4; i++) { if (i === 3) continue; const a = [1.25, 3.14, 5.03][i], X = Math.sin(a), Z = Math.cos(a); bent(b, [[X * 0.8, y1 - 0.02, Z * 0.8], [X * 1.05, y1 + 1.0, Z * 1.05], [X * 1.3, y1 + 2.0, Z * 1.3], [X * 1.56, arm, Z * 1.56]], 0.13, 0.08, 6); b.at([X * 1.49, arm - 0.02, Z * 1.49], () => crystal(b, S, 0.38, 0.1, { n: 5, glow: 0.22 })); } });
    // the disc: thick, eight sided, with three openings that curl like the sign of the wind
    b.at([0, hang, 0], () => b.drop(4, () => b.part('disc', [0, 0, 0], () => {
      const O: V2[] = [], holes: V2[][] = []; for (let i = 0; i < 16; i++) { const a = ((i + 0.5) / 16) * TAU; O.push([Math.sin(a) * 1.14, Math.cos(a) * 1.14]); } for (let i = 0; i < 3; i++) { const q: V2[] = [], e: V2[] = []; for (let j = 0; j <= 5; j++) { const u = j / 5, a = (i / 3) * TAU + u * 1.75, r0 = 0.4 + 0.44 * u, w = 0.15 * Math.sin(Math.PI * (0.12 + u * 0.86)) + 0.01; q.push([Math.sin(a) * (r0 - w), Math.cos(a) * (r0 - w)]); e.unshift([Math.sin(a) * (r0 + w), Math.cos(a) * (r0 + w)]); } holes.push([...q, ...e]); }
      b.at([0, 0, 0], () => { b.ext(WEIGHT, O, 0.27, { b: 0.055, holes }); b.ext(lit(A.mid, 0.3, 0.8), O.map(([x, y]) => [x * 0.9, y * 0.9] as V2), 0.1, { b: 0 }); b.ext(GOLD, O.map(([x, y]) => [x * 1.03, y * 1.03] as V2), 0.05, { b: 0, holes: [O.map(([x, y]) => [x * 0.97, y * 0.97] as V2)] }); }, [Math.PI / 2, 0, 0]);
      b.facets(R.hi, 8, [[0.34, 0.1], [0.3, 0.26], [0.12, 0.36]]);  b.facets(R.lo, 8, [[0.02, -0.34], [0.26, -0.2], [0.3, -0.1]]); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + Math.PI / 4; b.at([Math.sin(a) * 1.02, 0.15, Math.cos(a) * 1.02], () => b.torus(IRON, 0.07, 0.022, 0, 0, 0, { seg: 7 }), [0, a, Math.PI / 2]); b.anchor('d' + i, Math.sin(a) * 1.02, 0.2, Math.cos(a) * 1.02); } b.anchor('face', 0, -0.2, 0);
    }))); for (let i = 0; i < 4; i++) { const a = [1.25, 3.14, 5.03, 5.03][i], X = Math.sin(a), Z = Math.cos(a), P: V3 = [X * 1.49, arm - 0.14, Z * 1.49]; b.at(P, () => b.part('ch' + i, [0, 0, 0], () => { for (let q = 0; q < 5; q++) b.at([0, -(q + 0.5) * 0.2, 0], () => b.at([0, 0, 0], () => b.torus(IRON, 0.075, 0.022, 0, 0, 0, { seg: 6, ry: 0.022 }), [Math.PI / 2, 0, 0], [0.7, 1, 1.5]), [0, q % 2 ? Math.PI / 2 : 0, 0]); })); }
    // the grass lies flat, away from the tower
    for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU + 0.11 * (i % 3), q = 1.08 + 0.08 * (i % 2), l = 0.42 + 0.17 * ((i * 0.618) % 1); if (Math.abs(a) < 0.5 || Math.abs(a - TAU) < 0.5) continue; b.at([Math.sin(a) * q, 0.03, Math.cos(a) * q], () => b.sheet(i % 3 ? paint('#6fb956') : paint('#a6d96a'), 1, 3, (u, w) => [(u - 0.5) * 0.15 * (1 - w * 0.94), 0.09 * Math.sin(w * 2.6), w * l], { fl: (_u, w) => w * 0.08, len: [0.15, l] }), [0, a + 0.2, 0]); }
    b.at([0, y1 + 0.5, 0], () => b.drop(5, () => { for (let i = 0; i < 3; i++) b.part('p' + i, [0, i * 0.5, 0], () => { band(b, i % 2 ? AIR2 : AIR, 0.62 + i * 0.1, i * 2, 3.4, 0.2, 0.3); band(b, i % 2 ? AIR : AIR2, 0.6 + i * 0.1, i * 2 + 3.6, 2, 0.13, 0.3); }); })); if (t === 5) b.at([0, hang + 0.72, -0.72], () => b.drop(5, () => door(b, 0.84, 2.3))); b.anchor('m', 0, 0.3, 0);
  }, undefined, K);
  if (t === 5) awaken(b, A, R, { y: hang * K - 0.02, r: 1.4, waist: 1.55, wr: 1.9, crown: (i, big) => b.at([0, 0, 0], () => curl(b)(i, big), [0.85, 0, 0], 1.5) }); else b.light = { anchor: 'face', color: A.lamp, intensity: 6, radius: 7, night: 0.8 };
  return (r, f, fx) => {
    breathe(r, f); const s = f.shot, d = droop(f), D = r.j('disc'), fall = s < 0.07 ? s / 0.07 : 1 - ease((s - 0.3) / Math.min(1.5, f.period * 0.45)), slam = s < 3 ? clamp01(fall) : 0, y = 0.42 * ease(f.ant) * (s < 0.1 ? 0 : 1) - 1.55 * slam + (s > 0.07 && s < 0.7 ? 0.12 * boing(s - 0.07, 7, 5) : 0) + 0.05 * Math.sin(f.t * 0.9) - 0.5 * d; D.y = y * K; D.rx = 0.03 * Math.sin(f.t * 0.7) + d * 0.1; D.rz = 0.03 * Math.cos(f.t * 0.6) + d * 0.12; D.ry = f.spin * 0.16; D.sy = 1 - 0.1 * kick(s - 0.06, 0.02, 0.1);
    // chains reach from the masts to the rim wherever it is
    for (let i = 0; i < 4; i++) { const C = r.j('ch' + i), dx = 0.47, dy = Math.max(0.1, arm - 0.14 - (hang + y + 0.16)), l = Math.hypot(dx, dy), a = [1.25, 3.14, 5.03, 5.03][i], g = Math.atan2(dx, dy); C.ly = l / 1.0; C.rx = Math.cos(a) * g; C.rz = -Math.sin(a) * g; }
    for (let i = 0; i < 3; i++) { const P = r.j('p' + i), u = s < 0.5 ? s / 0.5 : 1; P.ry = f.spin * (1.3 + i * 0.4) * (i % 2 ? -1 : 1); P.y = 0.05 * Math.sin(f.t * 1.4 + i) + (s < 0.5 ? -(i * 0.5 + 0.3) * Math.min(1, u * 5) : -(1 - ease((s - 0.5) * 1.2)) * i * 0.4) * K; P.s = s < 0.5 ? 1 + 1.7 * ease(u) * (1 - u * 0.4) : Math.max(0.001, ease((s - 0.6) * 1.4)); }
    if (on(r, f, fx)) { const o = r.root.position; if (s > 0.05 && s < 0.75) { const u = (s - 0.05) / 0.7, e = 1 - (1 - u) ** 3; _a.set(o.x, o.y + 0.14, o.z); fx.sprite(Q.RING, _a, (1.2 + e * 4.2) * K, A.c, 1 - u, 0, 0, 0.3 * (1 - u) + 0.03); for (let i = 0; i < 9; i++) { const g = i * 2.4, q = (1.2 + e * 2.6 * (0.7 + 0.3 * (i % 3))) * K; _b.set(o.x + Math.sin(g) * q, o.y + 0.25 + Math.sin(u * Math.PI) * 0.5 * (i % 3), o.z + Math.cos(g) * q); fx.sprite(Q.PETAL, _b, 0.19 * (1 - u * 0.6) * K, i % 3 ? COL.green : COL.dust, (1 - u) * 0.9, i * 0.17, g + u * 3, 0.1); } } gust(r, { ...f, shot: f.shot - 0.05 } as Frame, fx, 'm', 14, 1.05 * K, true); }
    if (t < 5) beacon(r, f, fx, 'face', A, 1.7); else { doorAnim(r, f, fx, K); awakenAnim(r, f, fx, A); const C = r.j('crown'), G = r.j('star'); C.y = D.y; C.rx = D.rx; C.rz = D.rz; C.s = 1; G.y = D.y; G.s = 0.8; }
  };
};
