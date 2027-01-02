/**
 * Falcon loft (`falcon`): it throws no stone, it lets go of a bird. Timber on a foot of pale stone, always thinner below than above: a mast, and a small house or a wide perch on top. The roof of the house is a gable with crossed horns, which no other tower has; everything else is the birds.
 * 1 a mast with one arm, a basket, one brown falcon · 2 a loft with an open front and a teal hat, a ladder, and a large one on the ridge with its wings out · 3 an open loft round a light, three perches, the hat has come loose and floats; feathers sink
 * 4a The White Pair: one broad perch like an altar between two wings of stone, two gyrfalcons as large as a child · 4b Four Eyes: four thin masts, each with a glass eye that turns to whatever flies, each with its own bird · 5 awakened: the Sky Queen herself has come down to sit here, and her mate beside her: on a she wears her wings like a cloak under a crown, on b she stands on the crown itself, wings high.
 *
 * Birds are made of joints of the tower's own mesh (no draw call more): see `bird` and `sit`. Wings are modelled spread in the plane of the back, so a raised wing is a turn in that plane, a beat is a turn out of it; folded wings are a second, sculpted pair that takes their place.
 */
import * as THREE from 'three';
import type { Make, V2, V3 } from '../make';
import { metal, paint, type Surf } from '../paint';
import { Q, R as RB, type TowerFx } from '../fx';
import type { Build, Frame, Rig } from '../rig';
import { hex, mixc, prof, ss, type Col, type Pt } from '../../pests/sculpt';
import { horn } from '../../pests/kit';
import { TAU, back, clamp01, droop, ease, kick, wob } from './common';
import { COL, _a, _b, on } from './play';
import { AWAKE, BEAM, CLOTH, GOLD, IRON, LIGHT, ROCK, ROOF, TIMBER, archWindow, awaken, awakenAnim, banner, beacon, branchOf, breathe, crystal, face, foot, glaze, lit, out, prism, rune, sculpt, shaft, sigil, slab, streamer, tierOf, vein } from './masonry';

const R = ROCK.moon, A = LIGHT.aether, TEAL = ROOF.teal, LEATHER = CLOTH.cream, WOODLO = '#4a1f4e';

// ------------------------------------------------------------------ the birds
/** feathers from the back outward (`back` nearest the shoulder, `tip` the long ones), belly, cap, the stripe under the eye, beak */
export interface Coat { back: string; wing: string; tip: string; belly: string; cap: string; stripe: string; eye: string; beak: string; foot: string; /** the long feathers end in this */ rim?: Surf }
export const BROWN: Coat = { back: '#8c4f34', wing: '#c07c4a', tip: '#54304a', belly: '#fff0d4', cap: '#7c432f', stripe: '#4a2638', eye: '#ffc23a', beak: '#ffb43c', foot: '#ffb43c' };
export const WHITE: Coat = { back: '#f4f2ee', wing: '#ffffff', tip: '#5fb6bc', belly: '#ffffff', cap: '#eef2f6', stripe: '#8fc4cc', eye: '#ffb52e', beak: '#ffb43c', foot: '#ffb43c' };
const SLATE: Coat = { back: '#4a6a9c', wing: '#7fa4cc', tip: '#2b3a68', belly: '#f4f6ff', cap: '#3c5584', stripe: '#2b3a68', eye: '#ffc23a', beak: '#ffb43c', foot: '#ffb43c' };
export const QUEEN: Coat = { back: '#fbf3e4', wing: '#ffffff', tip: '#dff4f2', belly: '#ffffff', cap: '#fff8ea', stripe: '#e9b64e', eye: '#2fd6c8', beak: '#ffb43c', foot: '#ffb43c', rim: metal('#e9b64e', 0.8) };
/** one half of a spread wing, the arm and the hand: x outward from the joint, y toward the front edge. Every feather is a point and a notch */
const ARM: V2[] = [[0, 0.1], [0.18, 0.17], [0.4, 0.18], [0.56, 0.11], [0.54, -0.28], [0.47, -0.37], [0.41, -0.29], [0.33, -0.4], [0.28, -0.31], [0.2, -0.41], [0.15, -0.31], [0.07, -0.38], [0, -0.22]];
const HAND: V2[] = [[-0.06, 0.1], [0.22, 0.15], [0.5, 0.06], [0.73, -0.1], [0.92, -0.36], [0.72, -0.28], [0.69, -0.43], [0.55, -0.3], [0.5, -0.46], [0.39, -0.32], [0.32, -0.46], [0.23, -0.33], [0.14, -0.44], [0.07, -0.33], [-0.06, -0.37]];
/** both in one piece, for a small one */
const WHOLE: V2[] = [[0, 0.1], [0.4, 0.18], [0.75, 0.15], [1.05, 0.04], [1.43, -0.36], [1.2, -0.28], [1.1, -0.44], [0.95, -0.3], [0.8, -0.45], [0.66, -0.31], [0.5, -0.42], [0.4, -0.3], [0.24, -0.4], [0.14, -0.3], [0, -0.3]];
/** the same wing with shorter feathers: what lies over the long ones */
const shorter = (p: V2[], kx: number, ky: number): V2[] => p.map(([x, y]) => [x * kx, y > 0 ? y * 0.94 : y * ky]);
const sideOf = (p: V2[], s: number): V2[] => p.map(([x, y]) => [x * s, y]);
/** a bird called `n` in the current frame: it stands on the origin, looks toward +Z and is k high. Joints n, nb body, nh head, nt tail, nf folded wings, nl nr arms, nL nR hands. `q`: 1 = one you look at (about 1700 triangles), .7 = one of three (1250), .5 = one of four (850) */
export function bird(b: Make, n: string, k: number, C: Coat, q = 1): void {
  const J = (name: string, p: V3, f: () => void): void => { b.part(name, p, () => b.at([-p[0], -p[1], -p[2]], f)); }, lo = q < 0.6, far = q < 0.45;
  const bk = hex(C.back), wg = hex(C.wing), tp = hex(C.tip), be = hex(C.belly), cp = hex(C.cap), st = hex(C.stripe), bl = hex(C.beak), dk = hex('#2a1836'), O: V3 = [0, 0, 0], B: V3 = [0, 0.24, -0.04], shade = mixc(be, hex('#8f6fb0'), 0.3), Nn = (hi: number, l: number): number => Math.round(l + (hi - l) * clamp01((q - 0.5) * 2)) - (q < 0.45 ? 1 : 0);
  b.at([0, 0, 0], () => b.part(n, O, () => {
    sculpt(b, (s) => { for (const d of [1, -1]) { s.limb([0.095 * d, 0.27, -0.04], [0.09 * d, 0.1, 0.0], 0.075, 0.045, { col: be }, { n: Nn(6, 5), m: 3 }); for (const a of lo ? [0.1] : [-0.45, 0.05, 0.55]) horn(s, [[0.09 * d, 0.07, 0.0], [(0.09 + 0.07 * Math.sin(a * d)) * d, 0.055, 0.075 * Math.cos(a)], [(0.09 + 0.11 * Math.sin(a * d)) * d, 0.0, 0.125 * Math.cos(a)]], lo ? 0.06 : 0.032, { col: (p) => mixc(hex(C.foot), dk, ss(0.085, 0.125, Math.hypot(p.x - 0.09 * d, p.z))) }, 0, { n: -4, m: -2 }); } });
    J(n + 'b', B, () => {
      const path: [number, number, number][] = [[0, 0.14, -0.19], [0, 0.28, -0.13], [0, 0.48, -0.03], [0, 0.66, 0.03], [0, 0.8, 0.05]], mid = prof([[0.14, -0.19], [0.28, -0.13], [0.48, -0.03], [0.66, 0.03], [0.84, 0.05]]), fat = prof([[0, 0.055], [0.25, 0.155], [0.55, 0.215], [0.8, 0.18], [1, 0.12]]);
      const plum = (p: Pt): Col => { const f = p.z - mid(p.y) - 0.012 + 0.05 * Math.cos(p.x * 9); return f > 0 ? mixc(shade, be, ss(0.16, 0.42, p.y)) : mixc(tp, bk, ss(0.16, 0.34, p.y)); };
      sculpt(b, (s) => { s.loft({ path, sec: (t) => [fat(t), fat(t) * 0.96], n: Nn(14, 9), m: Nn(8, 5), ts: 'lin', up: [0, 0, 1] }, { col: plum }); });
      J(n + 'h', [0, 0.76, 0.04], () => { b.part(n + 'g', [0, 0.9, 0.05], () => b.at([0, 0, 0], () => b.facets(GOLD, lo ? 5 : 6, lo ? [[0.165, 0.03, 0.5], [0.02, 0.17, 0.5]] : [[0.168, 0.02, 0.5], [0.125, 0.1, 0.5], [0.02, 0.17, 0.5]]), [-0.3, 0, 0])); sculpt(b, (s) => {
        const c: V3 = [0, 0.895, 0.07], top = (p: Pt): Col => { const y = p.y - c[1], z = p.z - c[2], x = Math.abs(p.x); if (y > 0.03 - z * 0.1 || (z < -0.05 && y > -0.08)) return cp; if (x > 0.06 && x < 0.145 && z > 0.01 && z < 0.13 && y < 0.02) return st; return be; };
        s.ball(c, [0.17, 0.158, 0.178], { col: top }, Nn(18, 10), Nn(11, 7));
        for (const d of [1, -1]) {
          if (!lo) s.lens([0.126 * d, 0.912, 0.163], [0.056, 0.058, 0.02], 0.88 * d, 0.08, { col: dk }, 9, 1); s.lens([0.13 * d, 0.912, 0.168], [0.045, 0.047, 0.022], 0.88 * d, 0.08, { col: hex(C.eye) }, lo ? 6 : 9, 1); s.lens([0.133 * d, 0.91, 0.173], [0.028, 0.034, 0.026], 0.84 * d, 0.08, { col: dk }, lo ? 5 : 7, 1); if (q > 0.8) s.lens([0.137 * d, 0.93, 0.194], [0.012, 0.013, 0.012], 0.7 * d, 0.2, { col: hex('#ffffff') }, 5, 1);
          if (!far) s.limb([0.04 * d, 0.957, 0.222], [0.165 * d, 0.962, 0.1], 0.018, 0.026, { col: mixc(cp, dk, 0.25) }, { n: -4, m: 2 }); // the brow that makes a falcon look like one
        }
        horn(s, [[0, 0.885, 0.2], [0, 0.895, 0.285], [0, 0.86, 0.335], [0, 0.795, 0.33]], 0.058, { col: (p) => mixc(bl, dk, ss(0.845, 0.805, p.y)) }, 0, { n: Nn(7, 5), m: Nn(6, 4), pow: 0.7 }); if (!lo) s.limb([0, 0.845, 0.2], [0, 0.832, 0.275], 0.032, 0.018, { col: bl }, { n: 5, m: 2 });
      }); });
      J(n + 't', [0, 0.24, -0.16], () => b.at([0, 0.26, -0.15], () => { const T = (l: number, w: number): V2[] => [[-0.06, 0], [-w, -l * 0.8], [-w * 0.86, -l * 0.95], [0, -l], [w * 0.86, -l * 0.95], [w, -l * 0.8], [0.06, 0]]; b.ext(C.rim ?? paint(C.tip), T(0.56, 0.15), 0.028, { b: 0 }); b.ext(paint(C.wing), T(0.46, 0.14), 0.05, { b: 0 }); if (q > 0.8) b.ext(paint(C.tip), T(0.34, 0.125), 0.06, { b: 0 }); b.ext(paint(C.back), T(0.25, 0.115), 0.076, { b: 0 }); }, [0.64, 0, 0]));
      // folded: a blade that wraps the back, the long feathers crossed over the tail
      J(n + 'f', [0, 0.62, 0], () => sculpt(b, (s) => { for (const d of [1, -1]) { const wid = prof([[0, 0.07], [0.16, 0.145], [0.45, 0.15], [0.7, 0.1], [0.9, 0.05], [1, 0.012]]), thick = prof([[0, 0.05], [0.2, 0.075], [0.6, 0.045], [1, 0.012]]);
        s.loft({ path: [[0.155 * d, 0.74, 0.03], [0.215 * d, 0.58, -0.035], [0.195 * d, 0.36, -0.13], [0.11 * d, 0.13, -0.27], [0.015 * d, -0.06, -0.37]], up: [-0.2 * d, 0.3, 1], sec: (t) => [thick(t), wid(t)], n: Nn(8, 6), m: Nn(11, 7), ts: 'lin' }, { col: (p) => (p.v < 0.34 ? bk : p.v < 0.66 ? wg : C.rim && p.v > 0.86 ? hex('#e9b64e') : tp) }); } }));
      for (const d of [1, -1]) {
        const a = d > 0 ? 'l' : 'r', S: V3 = [0.13 * d, 0.64, -0.04], W: V3 = [S[0] + 0.51 * d, S[1], S[2]], plate = (P: V2[], hand: boolean): void => {
          b.ext(C.rim ?? paint(C.tip), sideOf(P, d), 0.022, { b: 0 }); if (C.rim) b.ext(paint(C.tip), sideOf(shorter(P, 0.95, 0.9), d), 0.032, { b: 0 }); if (q > 0.8) b.ext(paint(C.wing), sideOf(shorter(P, hand ? 0.82 : 1, 0.7), d), 0.044, { b: 0 }); b.ext(paint(C.back), sideOf(hand ? [[-0.06, 0.1], [0.2, 0.14], [0.42, 0.06], [0.5, -0.04], [0.3, -0.13], [-0.06, -0.15]] : [[0, 0.1], [0.18, 0.165], [0.4, 0.17], [0.56, 0.1], [0.56, -0.13], [0, -0.14]], d), 0.07, { b: q < 0.9 ? 0 : 0.014 });
        };
        if (lo) { J(n + a, S, () => b.at(S, () => { b.ext(paint(C.tip), sideOf(WHOLE, d), 0.024, { b: 0 }); b.ext(paint(C.back), sideOf([[0, 0.1], [0.4, 0.17], [0.72, 0.15], [1.0, 0.04], [0.8, -0.13], [0, -0.16]], d), 0.06, { b: 0 }); })); continue; }
        J(n + a, S, () => { b.at(S, () => { plate(ARM, false); }); J(n + a.toUpperCase(), W, () => b.at(W, () => plate(HAND, true))); });
      }
    });
  }), undefined, k);
}
export interface Sit { x?: number; y?: number; z?: number; yaw?: number; /** 0 sits, 1 flies level */ fly?: number; bank?: number; /** nose up, radians */ rear?: number; /** 0 folded, 1 wide */ open?: number; /** raised above the shoulder, radians */ lift?: number; /** where in the beat, in turns; used in the air and while landing */ beat?: number; /** strength of the beat */ flap?: number; crouch?: number; look?: number; nod?: number; tilt?: number; sleep?: number; /** 0 = not here */ size?: number; /** the hands hang down from raised arms, as on a coat of arms */ droop?: number }
/** where a bird is and what it does. Everything in units of the tower; k = its size */
export function sit(r: Rig, f: Frame, n: string, k: number, o: Sit, seed = 0): void {
  const fly = o.fly ?? 0, op = clamp01(o.open ?? 0), cr = o.crouch ?? 0, sl = o.sleep ?? 0, br = Math.sin(f.t * 2.1 + seed), J = r.j(n), B = r.j(n + 'b'), H = r.j(n + 'h'), T = r.j(n + 't'), lean = fly * 1.32 - (o.rear ?? 0); J.x = o.x ?? 0; J.y = o.y ?? 0; J.z = o.z ?? 0; J.ry = o.yaw ?? 0; J.rz = o.bank ?? 0; J.s = Math.max(0.001, o.size ?? 1);
  B.rx = lean + cr * 0.5 + sl * 0.16; B.y = (-0.09 * cr - 0.03 * sl) * k; B.sy = 1 - 0.14 * cr + 0.012 * br + sl * -0.07; H.rx = -lean * 0.92 + (o.nod ?? 0) - cr * 0.42 + sl * 0.95; H.ry = (o.look ?? 0) + sl * 0.5; H.rz = o.tilt ?? 0; H.y = -sl * 0.05 * k; T.rx = -cr * 0.35 + (o.rear ?? 0) * 0.5; T.s = 1 + 0.25 * op * clamp01(fly + (o.rear ?? 0));
  r.j(n + 'g').s = f.gold ? 1 : 0.001; const wide = op > 0.06; r.j(n + 'f').s = wide ? 0.001 : 1; const b = (o.flap ?? 0) * Math.cos((o.beat ?? 0) * TAU), b2 = (o.flap ?? 0) * Math.cos((o.beat ?? 0) * TAU - 1.1);
  for (const d of [1, -1]) { const a = r.j(n + (d > 0 ? 'l' : 'r')), h = r.j(n + (d > 0 ? 'L' : 'R')); a.s = wide ? 0.55 + 0.45 * op : 0.001; a.rz = d * ((o.lift ?? 0.1) - 1.15 * (1 - op)); a.ry = d * (0.16 + 0.35 * (1 - op) + b); h.rz = -d * ((o.droop ?? 0) + 0.9 * (1 - op)); h.ry = d * (0.1 + b2 * 0.7); }
}
/** looks here, looks there: a bird's head moves in jerks */
const glance = (t: number, s: number, every = 1.1): number => { const q = t / every + s * 1.7, i = Math.floor(q), h = (n: number): number => { const x = Math.sin(n * 127.1 + s * 31.7) * 43758.5; return (x - Math.floor(x)) * 2 - 1; }; return h(i - 1) + (h(i) - h(i - 1)) * ease((q - i) * 9); };

// ------------------------------------------------------------------ who is out
interface Crew { cur: number; prev: number; left: number[] }
const crews = new WeakMap<Rig, Crew>();
/** seconds since each of the N birds left. They go in turn, one for a shot */
function crew(r: Rig, f: Frame, N: number): number[] { let c = crews.get(r); if (!c || c.left.length !== N) { c = { cur: 0, prev: 1e9, left: Array.from({ length: N }, () => -1e3) }; crews.set(r, c); } if (f.shot < c.prev - 0.02 && c.prev < 1e8) c.cur = (c.cur + 1) % N; c.prev = f.shot; c.left[c.cur] = f.t - f.shot; return c.left.map((t) => f.t - t); }
/** one bird of the tower: at rest, gathering itself, off, away, and back with its wings wide. `yaw` = where it looks when nothing is the matter. fling = how far it is seen leaving */
function hunter(r: Rig, f: Frame, fx: Parameters<ReturnType<Build>>[2], n: string, k: number, since: number, next: boolean, o: { yaw: number; seed: number; away?: number; open?: number; lift?: number; droop?: number; home?: V3 }): void {
  const s = o.seed, away = o.away ?? 1.15, back0 = away - 0.42, aim = f.aim - 0, turn = ((aim - o.yaw + Math.PI * 3) % TAU) - Math.PI;
  if (f.dis > 0.5) { sit(r, f, n, k, { yaw: o.yaw, sleep: f.dis, tilt: 0.06 * Math.sin(f.t + s) }, s); return; }
  if (since < 0.17) { const u = since / 0.17, d = 0.2 + 2.6 * u * u * 0.9; sit(r, f, n, k, { yaw: aim, x: Math.sin(aim) * d, z: Math.cos(aim) * d, y: 0.24 * k + 0.5 * Math.sin(u * 2.2) * k, fly: ease(u * 1.5), open: 1, lift: 0.1, flap: 0.95, beat: 0.5 * u, size: u < 0.9 ? 1 : 0.4 }, s); return; }
  if (since < back0) { sit(r, f, n, k, { size: 0 }); return; }
  if (since < away) { // home: low and fast, then up with everything spread against the air
    const u = (since - back0) / 0.42, e = 1 - (1 - u) * (1 - u), w = 1 - e, a = aim + 0.9 * w * (s % 2 < 1 ? 1 : -1), x = Math.sin(a) * 3.4 * w, z = Math.cos(a) * 3.4 * w; sit(r, f, n, k, { yaw: aim + Math.PI + 0.5 * w + (o.yaw - aim - Math.PI) * ease((u - 0.72) / 0.28), x, z, y: (0.1 + 1.0 * Math.sin(w * 2.0) * w + 0.34 * Math.sin(u * Math.PI)) * k, fly: 1 - ease((u - 0.45) / 0.4), rear: 0.42 * Math.sin(clamp01((u - 0.4) / 0.6) * Math.PI), open: 1, lift: 0.3 * u, flap: 0.35 + 0.4 * ease((u - 0.4) * 3), beat: since * 4.5, size: clamp01(u * 7) }, s); return; }
  const land = since - away, sq = kick(land, 0.05, 0.13), fold = ease((land - 0.16) / 0.2), ant = next ? ease(f.ant) : 0, op0 = o.open ?? 0, ruffle = op0 > 0 || ant > 0 ? 0 : Math.pow(Math.max(0, Math.sin(f.t * 0.37 + s * 2.3)), 24);
  const op = Math.max(op0, ant * 0.96, land < 0.4 ? 1 - fold : 0, ruffle * 0.9), L = glance(f.t, s), yaw = o.yaw + turn * ant * 0.9;
  sit(r, f, n, k, { yaw, open: op, lift: (o.lift ?? 0.25) + 0.55 * ant + 0.5 * ruffle, droop: (o.droop ?? 0.5) * (1 - ant), flap: ruffle * 0.3 + (op0 ? 0.03 : 0), beat: ruffle ? f.t * 3.2 : f.t * 0.3, crouch: Math.max(sq * 0.9, ant * 0.95), look: L * 0.95 * (1 - ant) + (next ? 0 : clamp01(1 - f.shot * 2.5)) * turn * 0.4, tilt: 0.2 * glance(f.t, s + 4, 1.9) * (1 - ant), nod: 0.14 * glance(f.t, s + 7, 1.6) - 0.1 * ant }, s);
  void fx;
}
/** down that hangs in the air where a bird has just left, and a gust along its way */
function leave(r: Rig, f: Frame, fx: Parameters<ReturnType<Build>>[2], at: string, k: number, cols = [COL.white, COL.dust]): void {
  if (!on(r, f, fx) || f.shot > 0.95) return; r.at(at, _a); const u = f.shot / 0.95, X = Math.sin(f.aim), Z = Math.cos(f.aim); for (let i = 0; i < 7; i++) { const g = i * 2.4 + f.seed, d = (1 - Math.exp(-f.shot * 5)) * (0.5 + 0.25 * (i % 3)) * k; _b.set(_a.x + Math.sin(g) * d + X * d * 0.9, _a.y + 0.5 * k + Math.cos(g * 1.7) * d * 0.5 - u * u * 0.9 * k, _a.z + Math.cos(g) * d + Z * d * 0.9); fx.sprite(Q.PETAL, _b, (0.17 + 0.05 * (i % 2)) * k * Math.min(1, (1 - u) * 3), cols[i % 2], 1, 0, g + u * 4 * (i % 2 ? 1 : -1), 0.2); }
  if (f.shot < 0.22) for (let i = 0; i < 3; i++) { const s = (i - 1) * 0.28 * k, q = f.shot * 15; _b.set(_a.x + X * (q * 0.35) + Z * s, _a.y + (0.5 + 0.12 * i) * k, _a.z + Z * (q * 0.35) - X * s); _a.set(_b.x + X * q * 0.5, _b.y, _b.z + Z * q * 0.5); fx.ribbon(0, _b, _a, null, 0.012, 0.05 * k, COL.ice, 1 - f.shot / 0.22, i * 0.3); r.at(at, _a); }
}

// ------------------------------------------------------------------ timber
/** half of the gable's outline, from the ridge to the eaves: steep above, swung out below */
const swing = (w: number, h: number): V2[] => [[0.02, h], [w * 0.4, h * 0.47], [w * 0.76, h * 0.13], [w * 1.04, -0.04]];
/** the hat: eaves at the origin, ridge along Z. Three courses of slate a side, boards at both ends whose points cross over the ridge like wings */
function hat(b: Make, w: number, h: number, d: number, S: Surf = TEAL, lo = '#183a9c', hi = '#9ff8e4', fine = true): void {
  const P = swing(w, h); for (const s of [1, -1]) {
    glaze(b, { lo, hi, k: 0.62, kh: 0.42, from: -0.05, to: h }, () => { for (let i = 0; i < 3; i++) { const [x0, y0] = P[i], [x1, y1] = P[i + 1], l = Math.hypot(x1 - x0, y1 - y0); b.at([((x0 + x1) / 2) * s, (y0 + y1) / 2 + (2 - i) * 0.018, 0], () => b.box(S, l + 0.09, 0.09, d + i * 0.1, 0, -0.045, 0, { b: fine ? 0.025 : 0, grain: 'z' }), [0, 0, Math.atan2(y1 - y0, x1 - x0) * s]); } });
    b.box(GOLD, 0.045, 0.05, d + 0.24, w * 1.05 * s, -0.075, 0, { edge: false });
    for (const e of [1, -1]) b.at([0, 0, e * (d / 2 + 0.05)], () => b.ext(BEAM, ([[w * 1.12, -0.13], [w * 0.78, h * 0.13 + 0.05], [w * 0.42, h * 0.47 + 0.06], [0.05, h + 0.09], [-0.1, h + 0.27], [-0.24, h + 0.36], [-0.17, h + 0.15], [-0.07, h - 0.05], [w * 0.34, h * 0.42 - 0.07], [w * 0.74, h * 0.07 - 0.05], [w * 1.06, -0.2]] as V2[]).map(([x, y]) => [x * s, y] as V2), 0.085, { b: 0 }));
  }
  b.box(BEAM, 0.13, 0.1, d + 0.06, 0, h - 0.02, 0, { b: 0.025 });
}
/** a round bar wound with pale leather where the claws go */
function perch(b: Make, a: V3, e: V3, rr = 0.055, wrap: [number, number] = [0.3, 0.95], rings = true): void { b.rod(BEAM, rr, a, e, { seg: 6 }); const m = (t: number): V3 => [a[0] + (e[0] - a[0]) * t, a[1] + (e[1] - a[1]) * t, a[2] + (e[2] - a[2]) * t]; b.rod(LEATHER, rr * 1.35, m(wrap[0]), m(wrap[1]), { seg: 6 }); if (rings) for (const w of wrap) { const p = m(w), q = m(w + 0.04); b.rod(TEAL, rr * 1.55, p, q, { seg: 6, edge: false }); } }
/** square mast from y0 to y1 with braces that spread into the foot */
function pole(b: Make, y0: number, y1: number, w: number, o: { lean?: V3; feet?: number; reach?: number } = {}): void { const L = o.lean ?? [0, 0, 0]; glaze(b, { lo: WOODLO, k: 0.5 }, () => { b.stick(TIMBER, w, [0, y0, 0], [L[0], y1, L[2]], { b: 0.03 }); for (let i = 0; i < (o.feet ?? 4); i++) { const a = (i / (o.feet ?? 4)) * TAU + Math.PI / 4, q = o.reach ?? 0.42; b.stick(BEAM, w * 0.55, [Math.sin(a) * q, y0 - 0.02, Math.cos(a) * q], [Math.sin(a) * w * 0.35, y0 + q * 1.5, Math.cos(a) * w * 0.35]); } }); }
/** a woven basket with a teal lining, hung by its handle from the origin */
function basket(b: Make, k: number): void { b.at([0, 0, 0], () => b.torus(BEAM, 0.16 * k, 0.018 * k, 0, 0, 0, { seg: 9, a0: -Math.PI / 2, a1: Math.PI / 2 }), [-Math.PI / 2, 0, 0]); glaze(b, { lo: WOODLO, k: 0.4 }, () => b.lathe(CLOTH.gold, [[0, -0.3 * k], [0.12 * k, -0.3 * k], [0.185 * k, -0.1 * k], [0.2 * k, -0.02 * k], [0.16 * k, -0.02 * k]], 0, 0, 0, { seg: 9 })); b.facets(CLOTH.teal, 7, [[0.17 * k, -0.03 * k], [0.1 * k, 0.03 * k], [0.01, 0.05 * k]]); }
function ladder(b: Make, a: V3, e: V3, w: number, n: number): void { for (const s of [1, -1]) b.stick(BEAM, 0.05, [a[0] + s * w, a[1], a[2]], [e[0] + s * w, e[1], e[2]], { edge: false }); for (let i = 1; i < n; i++) { const t = i / n, p: V3 = [a[0] + (e[0] - a[0]) * t, a[1] + (e[1] - a[1]) * t, a[2] + (e[2] - a[2]) * t]; b.box(TIMBER, w * 2, 0.045, 0.045, p[0], p[1], p[2], { edge: false }); } }
/** a loose feather, a joint of its own */
const feather = (b: Make, n: string, S: Surf, l: number): void => { b.part(n, [0, 0, 0], () => b.sheet(S, 2, 4, (u, v) => { const w = 0.17 * l * Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.1)) * (u - 0.5) * 2; return [w, 0.1 * l * Math.sin(v * 3), (v - 0.5) * l]; }, { len: [0.2, l] })); };
function sink(r: Rig, f: Frame, n: number, y0: number, y1: number, rad: number): void { for (let i = 0; i < n; i++) { const q = f.t * 0.11 + i / n, u = q % 1, c = Math.floor(q), a = c * 2.4 + i * 2.2 + Math.sin(u * 9) * 0.3, w = Math.sin(u * TAU * 2.5), J = r.j('q' + i); J.x = Math.sin(a) * rad * (1 + 0.14 * w); J.z = Math.cos(a) * rad * (1 + 0.14 * w); J.y = y1 + (y0 - y1) * u; J.rz = 0.7 * w; J.ry = a + w * 0.6; J.rx = 0.3 * Math.cos(u * TAU * 2.5); J.s = Math.max(0.001, Math.min(1, u * 8) * Math.min(1, (1 - u) * 6)); } }

// ------------------------------------------------------------------ stone wings, glass eyes
/** one wing of stone standing up from the origin, side d, h high: blades in a fan that sweep up and lean out at the tips, the tallest outside, and a shield of short ones over their roots */
function stoneWing(b: Make, d: number, h: number): void {
  const blade = (L: number, w: number, bend: number, g = 0): V2[] => { const W = [0.5, 0.86, 1, 0.94, 0.62], at = (t: number, s: number, k: number): V2 => [(bend * t * t * L + s * (w * k + g)) * d, t * L]; return [at(-0.02, -1, W[0]), at(-0.02, 1, W[0]), at(0.25, 1, W[1]), at(0.5, 1, W[2]), at(0.74, 1, W[3]), at(0.92, 1, W[4]), [(bend * L + g) * d, L + g * 1.5], at(0.86, -1, W[4]), at(0.64, -1, W[3]), at(0.4, -1, W[2]), at(0.2, -1, W[1])]; };
  ([[-0.02, 1, 0.24, 0.3], [0.2, 0.86, 0.25, 0.24], [0.44, 0.68, 0.24, 0.16], [0.72, 0.5, 0.22, 0.08]] as [number, number, number, number][]).forEach(([a, l, w, bend], i) => b.at([-0.05 * i * d, 0, 0.05 * i], () => { const L = h * l, P = blade(L, w, bend); if (i === 0) b.at([0, 0, -0.03], () => b.ext(GOLD, blade(L, w, bend, 0.032), 0.05, { b: 0 })); glaze(b, { lo: '#1a6f9c', hi: '#fffaf0', k: 0.86, kh: 0.35, pow: 0.9 }, () => b.ext(i % 2 ? R.lo : R.mid, P, 0.14, { b: i < 2 ? 0.04 : 0 })); if (i < 2) b.at([bend * 0.38 * L * d, L * 0.62, 0.08], () => rune(b, lit(A.tip, 0.3, 0.5), i * 3 + 2, 0.13 - i * 0.02, 0.34, 0.04)); }, [0, 0, a * d]));
  for (const [x, y, s, a] of [[0.05, 0.3, 0.3, -0.1], [-0.16, 0.16, 0.26, 0.35], [0.14, 0.02, 0.26, -0.35]]) b.at([x * d, y, 0.26], () => glaze(b, { lo: '#1a6f9c', k: 0.5 }, () => b.ext(R.mid, sideOf([[-s * 0.55, -0.1], [s * 0.55, -0.1], [s * 0.7, s * 0.8], [s * 0.35, s * 1.5], [0, s * 1.75], [-s * 0.4, s * 1.4], [-s * 0.7, s * 0.7]], d), 0.12, { b: 0.035 })), [0, 0, a * d]);
}
/** a glass eye in a fork, looking toward +Z */
function eye(b: Make, n: string, s: number): void {
  b.part(n, [0, 0, 0], () => { glaze(b, { lo: A.deep, hi: '#f2fffb', k: 0.8, kh: 0.6 }, () => b.ball(lit(A.mid, 0.14, 0.7), s, 0, 0, 0, { seg: 8 })); b.at([0, 0, s * 0.66], () => b.at([0, 0, 0], () => { b.facets(paint('#eafff6'), 9, [[s * 0.84, 0], [0.01, s * 0.3]]); b.facets(lit('#17b8b4', 0.2, 0.7), 9, [[s * 0.58, s * 0.13], [0.01, s * 0.34]]); b.facets(paint('#1d1440', 0.4), 8, [[s * 0.33, s * 0.24], [0.01, s * 0.4]]); b.facets(paint('#ffffff'), 4, [[s * 0.13, 0], [0.01, s * 0.1]], s * 0.17, s * 0.33, -s * 0.2); }, [Math.PI / 2, 0, 0])); });
  for (const d of [1, -1]) b.ext(GOLD, sideOf([[0, -s * 1.5], [s * 0.5, -s * 1.28], [s * 1.12, -s * 0.5], [s * 1.28, s * 0.3], [s * 1.05, s * 1.02], [s * 1.0, s * 0.1], [s * 0.72, -s * 0.66], [0, -s * 1.15]], d), s * 0.3, { b: 0 });
}
/** what the crown of an awakened one is made of: long feathers of pale stone with a light vein */
const plume = (b: Make) => (_i: number, big: boolean): void => { const l = big ? 0.72 : 0.46, w = big ? 0.1 : 0.075; glaze(b, { lo: A.mid, hi: '#ffffff', k: 0.75, kh: 0.5 }, () => b.ext(R.hi, [[-w * 0.3, 0], [w * 0.3, 0], [w, l * 0.42], [w * 0.7, l * 0.78], [0, l], [-w * 0.85, l * 0.66], [-w, l * 0.36]], 0.06, { b: 0.015 })); };

const OWN = new THREE.Color();
/** for whoever has mastered this kind (`Frame.gold`): a strip of cloth in their own colour, tied at `at`, `l` long and `w` wide, and the wind has it */
export function colours(r: Rig, f: Frame, fx: TowerFx | null, at: string, l: number, w: number, i = 0, /** 0 it flies, 1 it hangs like cloth */ hang = 0): void {
  if (!f.gold || !on(r, f, fx)) return; r.at(at, _a); OWN.setHex(f.color); const s = Math.sin(f.t * (2.1 - 0.7 * hang) + i * 1.7), q = f.dis, k = (1 - q) * (1 - 0.72 * hang), X = (0.82 + 0.16 * s * hang) * k, Z = 0.34 * k + 0.12 * s * (1 - 0.5 * hang); _b.set(_a.x + X * l, _a.y - l * (0.34 + 0.6 * hang + 0.6 * q * (1 - hang)) + 0.1 * l * s * (1 - hang), _a.z + Z * l);
  fx.ribbon(RB.THREAD, _a, _b, { x: _a.x + X * l * (0.5 + 0.35 * hang), y: _a.y - l * (0.02 + 0.4 * hang) - 0.12 * l * s * (1 - hang), z: _a.z + Z * l * 0.5 + 0.1 * hang }, w, hang ? w * 0.85 : w * 0.25, OWN, 1, i * 0.37, 0.05 * l);
}
/** and gold that is there only for them: joints `names` */
export const gilded = (r: Rig, f: Frame, names: string[]): void => { for (const n of names) r.j(n).s = f.gold ? 1 : 0.001; };
/** Where the great act is, in seconds since it began to gather, W = how long it winds up: below W it gathers, from there on the blow has landed; 99 = not now.
 * The laboratory, which has no tower, can set it with `&chew=`: nothing but a road wall needs that */
export const deed = (_r: Rig, f: Frame, W: number): number => (f.waking > 0 ? W * (1 - f.waking) : f.acted < 20 ? W + f.acted : f.tower ? 99 : f.chew);
/** the first beat of her wings: broad strokes of air thrown down and out to both sides, and white down in them. s = seconds since */
function downbeat(r: Rig, f: Frame, fx: Parameters<ReturnType<Build>>[2], at: string, k: number, s: number): void {
  if (!on(r, f, fx) || s < 0 || s > 0.8) return; const u = s / 0.8, e = 1 - (1 - u) ** 3; r.at(at, _a); const x = _a.x, y = _a.y + 0.4 * k, z = _a.z, g0 = r.root.position.y + 0.25;
  for (let i = 0; i < 10; i++) { const d = i % 2 ? 1 : -1, g = d * (1.05 + ((i * 0.382) % 1 - 0.5) * 1.7), X = Math.sin(g), Z = Math.cos(g), d1 = (0.7 + (2.2 + 0.5 * (i % 3)) * e) * k, d0 = Math.max(0.5 * k, d1 - 1.9 * k * Math.sin(Math.min(1, u * 1.15 + 0.12) * Math.PI)), Y = (q: number): number => Math.max(g0, y - 0.75 * q); _a.set(x + X * d0, Y(d0), z + Z * d0); _b.set(x + X * d1, Y(d1) + 0.5 * u, z + Z * d1); const cx = (_a.x + _b.x) / 2 - Z * 0.35 * d, cy = Math.min(_a.y, _b.y) - 0.18, cz = (_a.z + _b.z) / 2 + X * 0.35 * d, P = { x: (_a.x + 2 * cx + _b.x) / 4, y: (_a.y + 2 * cy + _b.y) / 4, z: (_a.z + 2 * cz + _b.z) / 4 }; for (const q of [_a, _b]) fx.ribbon(RB.THREAD, q, P, { x: (q.x + cx) / 2, y: (q.y + cy) / 2, z: (q.z + cz) / 2 }, 0.003, (i % 3 ? 0.07 : 0.2) * k * (1 - u), i % 3 ? COL.white : COL.ice, 1, i * 0.3, 0); }
  for (let i = 0; i < 10; i++) { const g = i * 2.4, q = (0.5 + 1.5 * e * (0.6 + 0.4 * (i % 3) / 2)) * k; _b.set(x + Math.sin(g) * q, y + 0.3 * Math.cos(g * 1.7) - u * u * 1.6, z + Math.cos(g) * q); fx.sprite(Q.PETAL, _b, 0.13 * k * Math.min(1, (1 - u) * 3), COL.white, 1, 0, g + u * 4, 0.2); }
}
/** the Queen. She sits half open, lifts her head when something flies; in the act she gathers herself, throws the wings wide, is gone for two seconds and comes down again */
function queen(r: Rig, f: Frame, fx: Parameters<ReturnType<Build>>[2], n: string, k: number, at: string, /** wings held high, not like a cloak */ proud = 0): void {
  const W = 1.0, a = deed(r, f, W), H = 2.9, near = f.ant > 0.02 || f.shot < 0.9 ? 1 : 0, breath = Math.sin(f.t * 1.3); if (f.dis > 0.5) { sit(r, f, n, k, { sleep: f.dis, open: 0 }, 3); return; }
  if (a >= 0 && a < W) { const u = a / W, g = ease(u * 2.2), s = ease((u - 0.5) / 0.35), up = ease((u - 0.84) / 0.16); sit(r, f, n, k, { open: 1, lift: 0.3 - 0.35 * g * (1 - s) + 1.05 * s - 1.1 * up, droop: 0.95 * (1 - s), crouch: g * (1 - s * 0.7) * (1 - up), nod: 0.3 * g - 0.75 * s, flap: 0.5 * up, beat: u * 2, y: up * 0.5 * k, rear: 0.16 * s }, 3); downbeat(r, f, fx, at, k, u > 0.84 ? a - 0.84 * W : 9); return; }
  if (a >= W && a < W + 0.9) downbeat(r, f, fx, at, k, a - 0.84 * W);
  if (a >= W && a < W + 0.28) { const u = (a - W) / 0.28; sit(r, f, n, k, { open: 1, lift: 0.35, flap: 0.9, beat: 0.5 + u, y: (0.5 + 5.5 * u * u) * k, z: 1.5 * u * k, fly: ease(u), size: 1 - 0.3 * u }, 3); return; }
  if (a >= W && a < H - 0.6) { sit(r, f, n, k, { size: 0 }, 3); return; }
  if (a >= W && a < H) { const u = (a - H + 0.6) / 0.6, w = (1 - u) * (1 - u); sit(r, f, n, k, { open: 1, lift: 0.5, flap: 0.5, beat: a * 3.4, y: 3.2 * w * k, z: -2.4 * w * k, fly: 1 - ease(u * 1.6), rear: 0.4 * Math.sin(u * Math.PI), droop: 0.5 * u, size: clamp01(u * 6) }, 3); return; }
  const sq = a < 9 ? kick(a - H, 0.06, 0.2) : 0, h = near * ease(f.ant > 0.02 ? f.ant : 1 - (f.shot - 0.6) * 3);
  sit(r, f, n, k, { open: 1, lift: 0.5 + 0.5 * proud + 0.05 * breath + 0.22 * h, droop: 1.12 - 0.72 * proud - 0.3 * h + 0.03 * breath, flap: 0.035, beat: f.t * 0.3, crouch: sq, look: 0.55 * glance(f.t, 3, 2.3) * (1 - h) + clamp01(h) * Math.max(-0.9, Math.min(0.9, f.aim)) * 0.8, nod: -0.34 * h + 0.06 * breath, tilt: 0.12 * glance(f.t, 8, 2.9) * (1 - h) }, 3);
}

/** small hoods of gold and jesses in the owner's colour for whoever has mastered it */
export const falcon: Build = (b, v) => { const A = tower(b, v), at = v < 2 ? ['m'] : v === 2 ? ['a', 'c'] : v === 3 ? ['a', 'c', 'e'] : v === 4 || v === 6 ? ['a', 'c'] : ['a', 'c', 'e', 'g']; return (r, f, fx) => { A(r, f, fx); if (f.gold) at.forEach((n, i) => colours(r, f, fx, n, 0.62, 0.04, i)); }; };
const tower: Build = (b, v) => {
  const t = tierOf(v), br = branchOf(v);
  if (t === 1) {
    const y0 = foot(b, v, R, A, { marks: true, rock: 2.1, k: 0.8 }), top = 1.84, kb = 1.12; b.drop(1, () => { b.facets(R.lo, 8, [[0.5, 0, 0.5], [0.4, 0.2, 0.5]], 0, y0 - 0.03, 0); slab(b, R.hi, 8, 0.41, 0.08, y0 + 0.15, 0.02); pole(b, y0 + 0.14, top + 0.14, 0.19, { reach: 0.3 }); b.box(IRON, 0.25, 0.08, 0.25, 0, top - 0.34, 0); });
    b.drop(2, () => { glaze(b, { lo: WOODLO, k: 0.35 }, () => b.ext(BEAM, [[-0.98, top + 0.02], [-0.5, top - 0.1], [0, top - 0.13], [0.6, top - 0.1], [0.86, top + 0.02], [0.84, top + 0.09], [0.6, top + 0.02], [0, top], [-0.5, top + 0.02], [-0.96, top + 0.16], [-1.08, top + 0.14]], 0.15, { b: 0.03, grain: 'x' })); for (const s of [1, -1]) b.stick(BEAM, 0.08, [s * 0.1, top - 0.56, 0], [s * 0.5, top - 0.1, 0], { b: 0.015 }); b.rod(LEATHER, 0.085, [0.1, top - 0.02, 0], [0.64, top - 0.01, 0], { seg: 8 }); });
    b.drop(3, () => { b.at([-0.92, top + 0.06, 0], () => b.part('bas', [0, 0, 0], () => { b.rod(LEATHER, 0.02, [0, 0, 0], [0, -0.16, 0], { seg: 4 }); b.at([0, -0.32, 0], () => basket(b, 1.15)); })); b.at([0.0, top - 0.42, 0.11], () => b.part('ban', [0, 0, 0], () => banner(b, CLOTH.teal, 0.42, 0.66, { sign: 'wing', lo: '#1a3a98', trim: CLOTH.cream, lift: 0.05 }))); });
    b.drop(4, () => b.at([0.36, top + 0.05, 0.0], () => bird(b, 'a', kb, BROWN))); b.anchor('m', 0.36, top + 0.5, 0); b.anchor('lamp', 0, y0 + 0.3, 0.9);
    return (r, f, fx) => { breathe(r, f); const s = crew(r, f, 1)[0], k = kick(f.shot, 0.04, 0.2) + kick(s - 1.15, 0.04, 0.2); hunter(r, f, fx, 'a', kb, s, true, { yaw: 0.25, seed: f.seed * 0.7 + 0.3, away: Math.min(1.15, f.period * 0.82) }); const B = r.j('bas'); B.rz = 0.07 * Math.sin(f.t * 1.5) + k * 0.4 * Math.cos(f.shot * 11) + droop(f) * 0.3; B.rx = 0.05 * Math.sin(f.t * 1.1 + 1); r.j('ban').rx = -0.03 - 0.06 * Math.sin(f.t * 1.4) - k * 0.25; leave(r, f, fx, 'm', 1); };
  }
  if (t === 2) {
    const y0 = foot(b, v, R, A, { marks: true, k: 0.86 }), fl = 1.35, w = 0.52, h = 0.8, d = 1.0, kb = 0.88, rg = fl + h + 0.06 + 0.86; b.drop(1, () => { b.facets(R.mid, 8, [[0.56, 0, 0.5], [0.44, 0.34, 0.5]], 0, y0 - 0.03, 0); slab(b, R.hi, 8, 0.46, 0.08, y0 + 0.29, 0.02); pole(b, y0 + 0.28, fl, 0.24, { reach: 0.34 }); b.box(IRON, 0.31, 0.08, 0.31, 0, 0.98, 0); });
    b.drop(2, () => { glaze(b, { lo: WOODLO, k: 0.45 }, () => { for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + Math.PI / 4; b.stick(BEAM, 0.11, [Math.sin(a) * 0.1, fl - 0.68, Math.cos(a) * 0.1], [Math.sin(a) * 0.62, fl, Math.cos(a) * 0.62]); } b.box(BEAM, w * 2.3, 0.13, d + 0.42, 0, fl - 0.05, 0.1, { b: 0.03 }); });
      glaze(b, { lo: WOODLO, k: 0.35 }, () => { for (const s of [1, -1]) { b.box(TIMBER, 0.08, h, d - 0.1, s * (w - 0.06), fl + 0.06, -0.02, { b: 0.015 }); for (const z of [0.46, -0.48]) b.box(BEAM, 0.12, h + 0.06, 0.12, s * (w - 0.04), fl + 0.06, z); } b.box(TIMBER, w * 1.9, h, 0.08, 0, fl + 0.06, -d / 2 + 0.02, { b: 0.015 }); b.ext(TIMBER, [[-w, fl + h], [w, fl + h], [w * 0.4, fl + h + 0.4], [0, fl + h + 0.68], [-w * 0.4, fl + h + 0.4]], d - 0.16, { b: 0 }); });
      b.box(lit(A.deep, 0.08, 0.5), w * 1.6, h * 0.9, 0.03, 0, fl + 0.1, -d / 2 + 0.09, { edge: false }); b.at([0, fl + h + 0.18, d / 2 - 0.05], () => sigil(b, LEATHER, 'wing', 0.2, 0.05)); perch(b, [-w * 1.1, fl + 0.13, d / 2 + 0.2], [w * 1.1, fl + 0.13, d / 2 + 0.2], 0.05, [0.12, 0.84]); });
    b.drop(4, () => b.at([0, fl + h + 0.06, 0], () => b.part('hat', [0, 0, 0], () => { hat(b, 0.8, 0.62, d + 0.06); b.rod(LEATHER, 0.085, [0, 0.87, -0.2], [0, 0.87, 0.34], { seg: 6 });  })));
    b.drop(3, () => { ladder(b, [-1.0, 0.1, 0.62], [-0.52, fl + 0.02, 0.5], 0.15, 9); perch(b, [0.5, fl + 0.02, -0.1], [1.36, fl + 0.14, 0.06], 0.055, [0.55, 0.95]); b.stick(BEAM, 0.07, [0.1, fl - 0.62, 0], [0.92, fl + 0.06, 0], { b: 0.015 }); b.at([1.14, fl + 0.04, 0.03], () => b.part('bas', [0, 0, 0], () => { b.rod(LEATHER, 0.02, [0, 0, 0], [0, -0.16, 0], { seg: 4 }); b.at([0, -0.3, 0], () => basket(b, 1)); })); });
    b.drop(5, () => { b.at([0, fl + 0.2, d / 2 + 0.2], () => bird(b, 'a', kb, BROWN, 0.75)); b.at([0, rg + 0.06, 0.1], () => bird(b, 'c', 1.4, BROWN, 0.75)); }); b.anchor('a', 0, fl + 0.5, 0.7); b.anchor('c', 0, rg + 0.4, 0.1); b.anchor('lamp', 0, fl + 0.5, 0.3); b.light = { anchor: 'lamp', color: A.lamp, intensity: 3, radius: 5, night: 1 };
    return (r, f, fx) => { breathe(r, f); const s = crew(r, f, 2), c = crews.get(r)!.cur, n = (c + 1) % 2, away = Math.min(1.2, f.period * 1.4); hunter(r, f, fx, 'a', kb, s[0], n === 0, { yaw: 0, seed: f.seed * 0.7, away }); hunter(r, f, fx, 'c', 1.4, s[1], n === 1, { open: 0.62, lift: 0.35, yaw: 0.35, seed: f.seed * 0.7 + 1.3, away }); leave(r, f, fx, c ? 'c' : 'a', 0.9); r.j('bas').rz = 0.07 * Math.sin(f.t * 1.5) + 0.3 * kick(f.shot, 0.04, 0.3) * Math.cos(f.shot * 11) + droop(f) * 0.3; const H = r.j('hat'); H.rz = droop(f) * 0.12; H.y = 0.05 * kick(f.shot, 0.04, 0.15) - droop(f) * 0.05; beacon(r, f, fx, 'lamp', A, 1.2); };
  }
  if (t === 3) {
    const y0 = foot(b, v, R, A, { marks: true }), H = 0.76, mid = y0 + H, fl = mid + 0.6, ry = fl + 1.04, kb = 0.88, ang = [1.22, -1.3]; b.drop(1, () => { shaft(b, R, { y: y0, h: H, r0: 0.66, r1: 0.48, bands: 1 }); face(b, 0.6, 0, y0 + 0.42, () => archWindow(b, 0.24, 0.5, A, R.hi), 0.13); });
    b.drop(2, () => { glaze(b, { lo: WOODLO, k: 0.5 }, () => { pole(b, mid - 0.05, fl, 0.3, { feet: 0 }); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.2; b.stick(BEAM, 0.11, [Math.sin(a) * 0.3, mid + 0.02, Math.cos(a) * 0.3], [Math.sin(a) * 0.8, fl + 0.02, Math.cos(a) * 0.8]); } }); slab(b, BEAM, 8, 0.92, 0.09, fl - 0.05, 0.02); slab(b, TIMBER, 8, 0.86, 0.06, fl + 0.03, 0.015); });
    b.drop(3, () => { for (const [x, z] of [[0.5, 0.5], [-0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]]) { glaze(b, { lo: WOODLO, k: 0.35 }, () => b.stick(BEAM, 0.13, [x * 1.08, fl + 0.06, z * 1.08], [x, ry - 0.14, z])); b.box(R.hi, 0.2, 0.09, 0.2, x, ry - 0.16, z); } b.at([0, fl + 0.62, 0], () => b.part('lamp', [0, 0, 0], () => crystal(b, A, 0.86, 0.19, { float: true, glow: 0.3, idle: 0.8 })));
      for (const a of ang) out(b, [0, fl, 0], a, 0, () => { perch(b, [0, 0.05, 0.6], [0, 0.16, 1.44], 0.06, [0.5, 0.94]); b.stick(BEAM, 0.07, [0, -0.44, 0.48], [0, 0.06, 1.06]); }); });
    b.drop(5, () => b.at([0, ry + 0.16, 0], () => b.part('hat', [0, 0, 0], () => { hat(b, 0.86, 0.74, 1.06); b.at([0, 0.02, 0], () => crystal(b, A, 0.3, 0.1, { n: 4, glow: 0.3 })); b.rod(LEATHER, 0.085, [0, 0.76, -0.3], [0, 0.76, 0.42], { seg: 6 });  b.anchor('a', 0, 1.34, 0.1); b.at([0, 0.83, 0.1], () => bird(b, 'a', 1.55, BROWN, 0.66)); })));
    b.drop(4, () => { ang.forEach((a, i) => b.at([Math.sin(a) * 1.3, fl + 0.21, Math.cos(a) * 1.3], () => bird(b, 'ce'[i], 1.1, BROWN, 0.66))); }); for (let i = 0; i < 3; i++) feather(b, 'q' + i, i % 2 ? CLOTH.cream : paint(BROWN.wing), 0.34); ang.forEach((a, i) => b.anchor('ce'[i], Math.sin(a) * 1.3, fl + 0.5, Math.cos(a) * 1.3)); b.anchor('glow', 0, fl + 0.62, 0); b.light = { anchor: 'glow', color: A.lamp, intensity: 6, radius: 6, night: 0.8 };
    return (r, f, fx) => { breathe(r, f); const s = crew(r, f, 3), c = crews.get(r)!.cur, n = (c + 1) % 3, d = droop(f), away = Math.min(1.25, f.period * 2); hunter(r, f, fx, 'a', 1.55, s[0], n === 0, { open: 0.8, lift: 0.42, yaw: -0.2, seed: f.seed * 0.7, away }); ang.forEach((a, i) => hunter(r, f, fx, 'ce'[i], 1.1, s[i + 1], n === i + 1, { yaw: a + (i ? 0.7 : -0.7), seed: f.seed * 0.7 + (i + 1) * 1.3, away })); leave(r, f, fx, 'ace'[c], 0.9); const H = r.j('hat'), k = kick(f.shot, 0.04, 0.3); H.y = 0.05 * Math.sin(f.t * 1.2) + k * 0.16 - d * 0.2; H.ry = 0.05 * Math.sin(f.t * 0.5); H.rz = 0.025 * Math.sin(f.t * 0.9) + d * 0.1; H.rx = 0.02 * Math.cos(f.t * 0.8); const L = r.j('lamp'); L.ry = f.spin * 0.6; L.y = 0.05 * Math.sin(f.t * 1.6) - d * 0.3; sink(r, f, 3, 0.3, fl + 0.2, 1.5); beacon(r, f, fx, 'glow', A, 1.9); };
  }
  const K = t === 5 ? AWAKE : 1;
  if (br === 1) { // ---- The White Pair
    const y0 = foot(b, v, R, A, { marks: true }), H = 1.42, mid = y0 + H, al = mid + 0.62, kb = 1.3, kq = 1.62; b.at([0, 0, 0], () => {
      b.drop(1, () => { shaft(b, R, { y: y0, h: H, r0: 0.76, r1: 0.52, bands: 1, gold: true }); face(b, 0.72, 1, y0 + 0.5, () => archWindow(b, 0.24, 0.5, A, R.hi), 0.16); if (t === 5) for (const i of [2, 6, 7]) vein(b, A, 0.76, 0.52, i, y0 + 0.2, H * 0.8, i); });
      b.drop(2, () => { glaze(b, { lo: R.glaze, k: 0.5 }, () => { b.facets(R.lo, 8, [[0.52, 0, 0.5], [0.8, 0.3, 0.5]], 0, mid - 0.04, 0); b.box(R.mid, 2.2, 0.2, 0.74, 0, mid + 0.24, -0.06, { b: 0.05 }); }); glaze(b, { lo: WOODLO, k: 0.35 }, () => { b.box(TIMBER, 1.98, 0.2, 0.4, 0, mid + 0.43, 0.02, { b: 0.04, grain: 'x' }); }); for (const s of [1, -1]) b.box(GOLD, 0.05, 0.215, 0.415, s * 0.9, mid + 0.425, 0.02, { edge: false }); face(b, 0.66, 0, mid + 0.34, () => b.at([0, 0, 0.0], () => b.part('ban', [0, 0, 0], () => banner(b, CLOTH.teal, 0.62, 1.02, { sign: 'wing', lo: '#1a3a98', trim: CLOTH.cream, bar: false, lift: 0.06 })))); });
      for (const d of [1, -1]) b.drop(3, () => b.at([d * 0.84, mid + 0.3, -0.36], () => b.part(d > 0 ? 'wr' : 'wl', [0, 0, 0], () => stoneWing(b, d, 2.62)), [-0.1, -d * 0.3, 0]));
      if (t < 5) b.drop(5, () => { for (const d of [1, -1]) b.at([d * 0.45, al, 0.06], () => bird(b, d > 0 ? 'c' : 'a', kb, WHITE, 0.84)); });
      else { b.drop(5, () => b.at([0, al, 0.02], () => bird(b, 'Q', kq, QUEEN, 1))); b.drop(5, () => { b.at([-1.02, mid - 0.2, 0.5], () => { perch(b, [0.62, -0.1, -0.5], [-0.12, 0.02, 0.1], 0.06, [0.5, 0.92]); b.at([0, 0.08, 0], () => bird(b, 'a', 0.92, SLATE, 0.7)); }); }); b.anchor('q', 0, al + 0.1, 0); }
      for (let i = 0; i < 2; i++) feather(b, 'q' + i, CLOTH.cream, 0.36); b.anchor('a', -0.46, al + 0.6, 0.1); b.anchor('c', 0.46, al + 0.6, 0.1); b.anchor('glow', 0, al + 0.9, -0.3);
    }, undefined, K);
    if (t === 5) awaken(b, A, R, { y: 6.5, r: 0.66, waist: 1.8, wr: 1.85, crown: plume(b) }); else b.light = { anchor: 'glow', color: A.lamp, intensity: 5, radius: 7, night: 0.7 };
    return (r, f, fx) => {
      breathe(r, f); const s = crew(r, f, t === 5 ? 1 : 2), c = crews.get(r)!.cur, n = (c + 1) % 2, k = kick(f.shot, 0.04, 0.3), d = droop(f), a = deed(r, f, 1.0); for (const q of [1, -1]) { const W = r.j(q > 0 ? 'wr' : 'wl'); W.rz = q * (-0.05 * k - 0.016 * Math.sin(f.t * 0.9) + d * -0.1 - (a < 1.2 ? 0.14 * Math.sin(clamp01(a / 1.2) * Math.PI) : 0)); } r.j('ban').rx = -0.03 - 0.05 * Math.sin(f.t * 1.3) - 0.16 * k;
      if (t < 5) { const away = Math.min(1.3, f.period * 1.5); hunter(r, f, fx, 'a', kb, s[0], n === 0, { yaw: -0.34, seed: f.seed * 0.7, away }); hunter(r, f, fx, 'c', kb, s[1], n === 1, { yaw: 0.34, seed: f.seed * 0.7 + 1.3, away }); leave(r, f, fx, c ? 'c' : 'a', 1.2, [COL.white, COL.ice]); beacon(r, f, fx, 'glow', A, 1.9); }
      else { queen(r, f, fx, 'Q', kq * K, 'q'); const m = a < 9 ? a - 1.0 : 99, late = a < 9 ? (m < 0 ? 99 : m < 1 ? 99 : m - 1) : s[0]; hunter(r, f, fx, 'a', 0.92 * K, late, a > 9, { yaw: -0.4, seed: f.seed * 0.7, away: a < 9 ? 1.3 : Math.min(1.2, f.period * 0.8) }); leave(r, f, fx, 'a', 1, [COL.white, COL.ice]); awakenAnim(r, f, fx, A); }
      sink(r, f, 2, 0.3, al * K, 1.5 * K);
    };
  }
  // ---- Four Eyes
  const y0 = foot(b, v, R, A, { marks: true }), M: [number, number, number, number, number][] = [[-0.5, -0.44, t === 5 ? -1.3 : -1.06, -0.82, 4.62], [0.5, -0.44, t === 5 ? 1.34 : 1.1, -0.7, t === 5 ? 4.3 : 4.0], [-0.5, 0.42, -1.16, 0.66, 3.3], [0.48, 0.46, 1.0, 0.86, 2.72]], kb = 0.74, kq = 1.42, hub = t === 5 ? 3.85 : 1.3; b.at([0, 0, 0], () => {
    b.drop(1, () => { shaft(b, R, { y: y0, h: 0.86, r0: 0.72, r1: 0.6, bands: 0 }); slab(b, R.hi, 8, 0.68, 0.1, y0 + 0.86, 0.03); if (t === 5) for (const i of [3, 6]) vein(b, A, 0.72, 0.6, i, y0 + 0.1, 0.66, i); else face(b, 0.68, 0, y0 + 0.2, () => archWindow(b, 0.24, 0.5, A, R.hi), 0.12); });
    b.drop(2, () => { if (t < 5) { b.box(TIMBER, 0.66, 0.3, 0.66, 0, y0 + 0.94, 0, { b: 0.03 }); b.at([0, y0 + 1.22, 0], () => hat(b, 0.62, 0.58, 0.72, TEAL, undefined, undefined, false)); } else { b.box(TIMBER, 0.66, 0.3, 0.66, 0, y0 + 0.94, 0, { b: 0.03 }); b.at([0, y0 + 1.22, 0], () => hat(b, 0.62, 0.58, 0.72, TEAL, undefined, undefined, false)); b.at([0, hub, 0], () => b.part('nest', [0, 0, 0], () => { b.facets(R.lo, 8, [[0.02, -0.62, 0.5], [0.3, -0.36, 0.5], [0.58, -0.12, 0.5], [0.5, 0, 0.5], [0.01, 0, 0.5]]); })); } });
    M.forEach(([x0, z0, x1, z1, h], i) => b.drop(3 + (i >> 1), () => { glaze(b, { lo: WOODLO, k: 0.55 }, () => b.stick(TIMBER, 0.15, [x0, y0 - 0.06, z0], [x1, h - 0.38, z1], { b: 0.025, taper: 0.72 })); const at = (y: number): V3 => { const t2 = (y - y0) / (h - 0.38 - y0); return [x0 + (x1 - x0) * t2, y, z0 + (z1 - z0) * t2]; }, p = at(h - 1.16), s = Math.sign(x1); b.box(IRON, 0.19, 0.07, 0.19, ...at(y0 + 0.9)); perch(b, [p[0] - s * 0.16, p[1], p[2]], [p[0] + s * 0.56, p[1] + 0.05, p[2] + 0.04], 0.05, [0.4, 0.94], false); b.at([p[0] + s * 0.36, p[1] + 0.1, p[2] + 0.03], () => bird(b, 'aceg'[i], kb, BROWN, t === 5 ? 0.4 : 0.5)); b.anchor('aceg'[i], p[0] + s * 0.36, p[1] + 0.4, p[2]); b.at([x1, h - 0.05, z1], () => { eye(b, 'e' + i, 0.27); b.anchor('E' + i, 0, 0, 0.26); }); }));
    // rigging from the tallest mast to the others, hung with pennants: from above it reads like a ship
    b.drop(5, () => { for (const [i, j] of t === 5 ? [[0, 2], [1, 3]] : [[0, 1], [0, 2], [1, 3]]) { const P = (q: number): V3 => { const a = M[i], c = M[j]; return [a[2] + (c[2] - a[2]) * q, a[4] - 0.5 + (c[4] - a[4]) * q - 0.22 * Math.sin(q * Math.PI), a[3] + (c[3] - a[3]) * q]; }; b.tube(LEATHER, 0.02, [0, 1, 2, 3, 4, 5, 6].map((q) => P(q / 6)), { raw: true, seg: 4 }); for (const q of [0.28, 0.5, 0.72]) { const a = P(q - 0.085), c = P(q + 0.085); b.sheet(q === 0.5 ? CLOTH.cream : CLOTH.teal, 1, 2, (u, w) => [a[0] + (c[0] - a[0]) * (0.5 + (u - 0.5) * (1 - w)), a[1] + (c[1] - a[1]) * u - w * 0.36, a[2] + (c[2] - a[2]) * (0.5 + (u - 0.5) * (1 - w))], { fl: (_u, w) => w * 0.4, len: [0.3, 0.3] }); } } });
    if (t === 5) { b.drop(5, () => b.at([0, hub, 0.02], () => bird(b, 'Q', kq, QUEEN, 0.62))); b.anchor('q', 0, hub, 0); } b.anchor('glow', 0, 3.2, 0);
  }, undefined, K);
  if (t === 5) awaken(b, A, R, { y: hub * K - 0.06, r: 0.72, waist: 1.6, wr: 1.9, stones: 2, crown: (i, big) => b.at([0, 0, 0], () => plume(b)(i, big), [0.6, 0, 0], 1.35) }); else b.light = { anchor: 'glow', color: A.lamp, intensity: 5, radius: 7, night: 0.8 };
  return (r, f, fx) => {
    breathe(r, f); const s = crew(r, f, 4), c = crews.get(r)!.cur, n = (c + 1) % 4, away = Math.min(1.3, f.period * 3), d = droop(f), busy = f.shot < f.period + 0.6 ? 1 : 0; M.forEach((m, i) => { const h = f.seed * 0.7 + i * 1.3, sd = Math.sign(m[2]); hunter(r, f, fx, 'aceg'[i], kb * K, s[i], n === i, { yaw: sd * 0.5, seed: h, away }); const E = r.j('e' + i), w = glance(f.t, i + 2, 1.7); E.ry = busy ? f.aim + 0.05 * w : w * 1.1; E.rx = (busy ? -0.2 : 0.12) + 0.1 * glance(f.t, i + 9, 2.3) + d * 0.7; E.s = 1 + 0.12 * kick(f.shot, 0.03, 0.14); });
    leave(r, f, fx, 'aceg'[c], 0.85); if (on(r, f, fx)) for (let i = 0; i < 4; i++) { r.at('E' + i, _a); if (f.night > 0.05) for (let q = 0; q < 3; q++) fx.sprite(Q.GLOW, _a, 0.95 - q * 0.25, A.c, 0.05 * f.night * (1 - f.dis), 0, 0, 0.1); if (i === c && f.shot < 0.16) fx.sprite(Q.MOTE, _a, 0.3, A.pale, 1, 0, 0, 0.4); }
    if (t === 5) { queen(r, f, fx, 'Q', kq * K, 'q', 1); awakenAnim(r, f, fx, A); const C = r.j('crown'); C.rz = 0; C.s = 1; r.j('nest').y = C.y; r.j('Q').y += C.y; r.j('star').s = 0.001; }
  };
};
