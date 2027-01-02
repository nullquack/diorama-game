/**
 * Knights' Hall (`toybox`): the only house among the towers. Everything else stands; this one sits, broad and low, under one steep blue roof, and it has the largest door on the island. From above it is that roof and the light that falls out of the door.
 * 1 a guardhouse with its gable to the road, a chimney, a shield over the door · 2 a long hall with a tall and a small tower, a rack of spears, a flag · 3 a great hall with a window of coloured glass, horses' heads on the ridge, the crest loose in the air
 * 4a Iron Champion: over the door sits a giant in full plate on a throne that the hall has become; while he is out on the road the helmet is dark · 4b War Drums: the roof has given way to two great drums that lie back and face the sky · 5 awakened: a bridge of light out of the door, the stone horses look up when the riders go.
 */
import * as THREE from 'three';
import type { Make, V2, V3 } from '../make';
import { metal, paint, type Surf } from '../paint';
import type { Build, Frame, Rig } from '../rig';
import { Q, R as RB, type TowerFx } from '../fx';
import { TAU, back, clamp01, droop, ease, kick } from './common';
import { COL, _a, _b, on } from './play';
import { AWAKE, BEAM, CLOTH, GOLD, IRON, IVORY, LIGHT, ROCK, ROOF, STEEL, TIMBER, archWindow, awakenAnim, branchOf, breathe, face, foot, gem, glaze, lit, goldRing, crystal, marks, mast, out, roof, shaft, skystones, streamer, tierOf, type Light, type Quarry } from './masonry';

const A = LIGHT.amber, R = ROCK.moon, BLUE = ROOF.royal, DEEP = '#1d1a78', SKY = '#8fb8ff', NIGHTBLUE = paint('#2a3796'), PLATE = metal('#bcc6e4', 0.7), PLATE2 = metal('#3d4674', 0.5), SKIN = paint('#fff1d6', 0.15), THRONE = paint('#2b3a8c'), WARM = lit('#ffb648', 0.5, 0.25), MANE = lit('#f0b858', 0.24, 0.6);

// ------------------------------------------------------------------ the great act, for all three halls (also used by musicbox.ts and moneybox.ts)
/** what the view tells a tower about its great act: `waking` runs 1 → 0 while it winds up (0 = it does not), `act` 0..1 = how near the next one is, `acted` = seconds since the last one went off (left out: remembered here) */
export interface Great { waking?: number; act?: number; acted?: number;
  /** toybox: where the road is, angle in radians from the front of the tower (+ = toward its +X); the bridge of light turns that way */ road?: number;
  /** toybox 4a/5a: 1 = the champion sits at home, 0 = he is out and his helmet is dark */ home?: number;
  /** musicbox: world positions of the towers that hear the bell; a line of light runs to each at the stroke */ links?: readonly { x: number; y: number; z: number }[] }
const G = { /** 0 → 1 during the wind-up, 0 otherwise */ up: 0, /** seconds since it went off, 99 = long ago */ since: 99, near: 0 };
export function great(r: Rig, f: Frame): typeof G { const g = f as Frame & Great, m = r.root.userData as { upT?: number; wentT?: number }, w = g.waking ?? 0; if (w > 0) { m.upT = f.t; m.wentT = undefined; } else if (m.upT !== undefined) { m.wentT = m.upT; m.upT = undefined; } G.up = w > 0 ? 1 - w : 0; G.since = g.acted ?? (m.wentT === undefined || f.t < m.wentT ? 99 : f.t - m.wentT); G.near = g.act ?? f.tower?.act ?? 0; return G; }

/** a glow in the dark without an edge: many thin discs, none of which one can see */
export function soft(fx: TowerFx, p: { x: number; y: number; z: number }, size: number, c: THREE.Color, a: number, lift = -0.4): void { if (a < 0.02) return; for (let i = 0; i < 7; i++) fx.sprite(Q.GLOW, p, size * (1 - i * 0.125), c, a / 7, 0, 0, lift + i * 0.01); }
/** the one light seen from afar at night, without steps */
export function glow(r: Rig, f: Frame, fx: TowerFx | null, anchor: string, c: Light, size: number, k = 1): void { if (!on(r, f, fx) || f.night < 0.05) return; r.at(anchor, _a); soft(fx, _a, size * (1 + 0.04 * Math.sin(f.t * 2.3 + f.seed)), c.c, 0.5 * k * f.night * (1 - f.dis)); }
/** the crown of these three: few points with air between them, and at most three stones that keep away from the face. Same joints as `awaken`, so `awakenAnim` moves it */
export function crown(b: Make, c: Light, R: Quarry, o: { x?: number; y: number; z?: number; r: number; n: number; stones?: number; sy?: number; tilt?: number; point: (i: number) => void }): void {
  b.at([o.x ?? 0, o.y, o.z ?? 0], () => { b.part('crown', [0, 0, 0], () => { goldRing(b, o.r, 0.04, 6, undefined, GOLD, 0.05); for (let i = 0; i < o.n; i++) { const a = (i / o.n) * TAU; out(b, [Math.sin(a) * o.r, 0, Math.cos(a) * o.r], a, o.tilt ?? 0.2, () => o.point(i)); } }); b.at([0, 0.4, 0], () => { b.part('star', [0, 0, 0], () => crystal(b, c, 0.84, 0.17, { float: true, glow: 0.42, idle: 0.9, n: 6 })); b.anchor('star', 0, 0, 0); }); });
  b.at([0, 0, 0], () => skystones(b, R, 'aw', o.stones ?? 3, 1.9, o.sy ?? 2.4, 0.24, c), [0, 0.65, 0]); b.light = { anchor: 'star', color: c.lamp, intensity: 6, radius: 8, night: 0.7 };
}
/** … and what it does to the air: half of what the others have, round motes instead of stars with points */
export function crownAnim(r: Rig, f: Frame, fx: TowerFx | null, c: Light): void {
  awakenAnim(r, f, null, c, 3); r.j('aw').ry = 0.16 * Math.sin(f.t * 0.23 + f.seed); if (!on(r, f, fx)) return; const o = r.root.position, a = 1 - f.dis; r.at('star', _a); soft(fx, _a, 1.9, c.c, (0.06 + 0.42 * f.night) * a, -1.2);
  for (let i = 0; i < 5; i++) { const q = f.t * 0.22 + i / 5 + f.seed, u = q % 1, g = i * 2.4 + Math.floor(q) * 1.7, e = 1.6 - u * 0.5; _b.set(o.x + Math.sin(g + u) * e, o.y + 0.3 + u * r.d.height * 0.75, o.z + Math.cos(g + u) * e); fx.sprite(Q.MOTE, _b, 0.055 * Math.sin(u * Math.PI), c.c, a, 0, 0, 0.2); }
  const u = (f.t * 0.42) % 1; _b.set(o.x, o.y + 0.06, o.z); fx.sprite(Q.RING, _b, 1.5 + u * 1.0, c.c, (1 - u) * 0.8 * a, 0, 0, 0.18 * (1 - u) + 0.04);
}

// ------------------------------------------------------------------ the house
/** walls of a house: battered a little, big stones at the corners, a dark course at the foot and a light one under the eaves. w along X, d along Z, standing on y */
function walls(b: Make, w: number, h: number, d: number, y: number, x = 0, z = 0, tp = 0.96): void {
  b.at([x, y, z], () => {
    glaze(b, { lo: R.glaze, hi: '#fff4dc', k: 0.62, kh: 0.14, pow: 0.62, strata: true }, () => { b.box(R.mid, w, h, d, 0, 0, 0, { b: 0.03, taper: tp }); b.box(R.lo, w + 0.14, 0.24, d + 0.14, 0, -0.02, 0, { b: 0.04, taper: 0.96 });
      const g = b.rng; for (const sx of [1, -1]) for (const sz of [1]) for (let j = 0, q = 0.24; q < h - 0.16; j++) { const l = 0.25 + 0.07 * (j % 2), wx = j % 2 ? 0.38 : 0.25, wz = j % 2 ? 0.25 : 0.38, k = 1 - (1 - tp) * ((q + l) / h); b.box(g.next() > 0.5 ? R.hi : R.lo, wx, l, wz, sx * (w / 2 - wx / 2 + 0.035) * k, q, sz * (d / 2 - wz / 2 + 0.035) * k, { b: 0.03 }); q += l + 0.03; } });
    b.box(R.hi, w * tp + 0.1, 0.1, d * tp + 0.1, 0, h - 0.08, 0, { b: 0.025 });
  });
}
/** a window on the front of such a wall, leaning with it */
const pane = (b: Make, x: number, y: number, y0: number, h: number, d: number, zc: number, tp: number, w: number, hw: number): void => { b.at([x, y0 + y, zc + (d / 2) * (1 - (1 - tp) * ((y + hw * 0.5) / h))], () => archWindow(b, w, hw, A, R.hi), [-Math.atan((d * (1 - tp)) / 2 / h), 0, 0]); };
interface Saddle { y: number; /** half length and half depth of the walls under it */ l: number; d: number; h: number; /** overhang at the eaves, and how far the ridge reaches past the gable */ over?: number; lean?: number; S?: Surf; /** wall in the gable: both ends, only the front (+X), none */ wall?: 2 | 1 | 0; /** only this end is ever seen */ end?: 1 | -1 }
/** steep saddle roof, ridge along X: three courses of slate with flared eaves, gables that lean out like the bow of a ship, a thin gold hem. Returns the height of the ridge */
function saddle(b: Make, o: Saddle): number {
  const { y, l, d, h } = o, ov = o.over ?? 0.2, ln = o.lean ?? 0.2, P: V2[] = [[d + ov, -ov * 0.55], [d * 0.84, h * 0.2], [d * 0.45, h * 0.58], [0.0, h]], S = o.S ?? BLUE, X = (t: number): number => l + 0.1 + ln * t * t;
  glaze(b, { lo: DEEP, hi: SKY, k: 0.5, kh: 0.42, pow: 0.9 }, () => { for (const a of [0, Math.PI]) b.at([0, y, 0], () => { for (let i = 0; i < 3; i++) { const [z0, y0] = P[i], [z1, y1] = P[i + 1], len = Math.hypot(z1 - z0, y1 - y0), x0 = X(Math.max(0, y0) / h), x1 = X(y1 / h); b.at([0, y0, z0], () => b.ext(S, [[-x0, -0.03], [x0, -0.03], [x1, len], [-x1, len]], 0.11, { b: 0.03 }), [-Math.atan2(z0 - z1, y1 - y0), 0, 0]); } }, [0, a, 0]); });
  for (const s of [1, -1]) { b.stick(GOLD, 0.05, [-X(0) - 0.01, y + P[0][1] - 0.02, s * (P[0][0] + 0.03)], [X(0) + 0.01, y + P[0][1] - 0.02, s * (P[0][0] + 0.03)], { edge: false }); for (const q of o.end ? [o.end] : [1, -1]) for (let i = 0; i < 3; i++) b.stick(R.hi, 0.1, [q * (X(Math.max(0, P[i][1]) / h) + 0.02), y + P[i][1] + 0.03, s * P[i][0]], [q * (X(P[i + 1][1] / h) + 0.02), y + P[i + 1][1] + 0.03, s * P[i + 1][0]], { d: 0.13 }); }
  for (const q of o.end ? [o.end] : o.wall === 0 ? [] : o.wall === 1 ? [1] : [1, -1]) b.at([q * (l - 0.08), y, 0], () => glaze(b, { lo: R.lo ? '#a892b0' : undefined, k: 0.4 }, () => b.ext(R.mid, [[-d, -0.06], [d, -0.06], [d * 0.84, h * 0.17], [d * 0.44, h * 0.55], [0, h * 0.97], [-d * 0.44, h * 0.55], [-d * 0.84, h * 0.17]], 0.14, { b: 0.02 })), [0, Math.PI / 2, 0]);
  return y + h;
}
/** ridge beam with a gentle sag, along X */
function ridge(b: Make, y: number, l: number, S: Surf = R.hi): void { const o: V2[] = []; for (let i = 0; i <= 6; i++) { const u = i / 3 - 1; o.push([u * l, 0.06 + 0.16 * u * u * u * u]); } for (let i = 6; i >= 0; i--) { const u = i / 3 - 1; o.push([u * l, -0.1 + 0.12 * u * u * u * u]); } b.at([0, y, 0], () => b.ext(S, o, 0.16, { b: 0.03 })); }
/** head of a horse, looking toward +X, neck standing on the origin, about 1.1 high at k 1. Carved in the round: a neck that tapers, cheek, brow, and a mane in swept locks (long and burning once awakened) */
function horse(b: Make, k: number, S: Surf = R.hi, mane: Surf = NIGHTBLUE, eye: Surf = BEAM): void {
  const m = (p: V3[]): V3[] => p.map(([x, y, z]) => [x * k, y * k, z * k] as V3), wild = mane !== NIGHTBLUE; glaze(b, { lo: R.glaze, k: 0.45 }, () => { b.tube(S, (t) => (0.29 - 0.12 * t) * k, m([[-0.1, -0.1, 0], [-0.16, 0.22, 0], [-0.06, 0.56, 0], [0.1, 0.84, 0]]), { raw: true, seg: 8 }); b.tube(S, (t) => (0.2 - 0.07 * t) * k, m([[-0.02, 0.86, 0], [0.22, 0.78, 0], [0.46, 0.56, 0], [0.6, 0.38, 0], [0.66, 0.28, 0]]), { raw: true, seg: 8 });
    for (const s of [1, -1]) { b.ball(S, [0.17 * k, 0.19 * k, 0.1 * k], 0.14 * k, 0.66 * k, s * 0.13 * k, { seg: 8 }); b.at([0.02 * k, 0.94 * k, s * 0.11 * k], () => b.facets(S, 4, [[0.085 * k, 0], [0.07 * k, 0.12 * k], [0.008, 0.34 * k]]), [0, 0, 0.18]); b.at([0.3 * k, 0.8 * k, s * 0.12 * k], () => b.box(S, 0.2 * k, 0.07 * k, 0.09 * k, 0, 0, 0, { b: 0.015 }), [0, 0, -0.55]); } });
  for (const s of [1, -1]) b.ball(eye, [0.05 * k, 0.05 * k, 0.035 * k], 0.33 * k, 0.72 * k, s * 0.165 * k, { seg: 6 });
  const lock = (x: number, y: number, l: number, a: number, w: number): void => { b.tube(mane, (t) => w * k * (0.5 + 1.3 * t * (1 - t) * 2 - 0.48 * t), m([[x, y, 0], [x - Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.55, 0], [x - Math.cos(a - 0.6) * l, y + Math.sin(a - 0.6) * l, 0]]), { raw: true, seg: 6 }); }; glaze(b, wild ? { lo: '#e88a2c', hi: '#ffe6a8', k: 0.5, kh: 0.5 } : { hi: '#6d86e8', kh: 0.4 }, () => { for (const [x, y, l, a, w] of (wild ? [[0.14, 0.94, 0.5, 1.5, 0.12], [0.0, 0.92, 0.7, 1.15, 0.15], [-0.12, 0.72, 0.74, 0.85, 0.16], [-0.24, 0.48, 0.66, 0.6, 0.15], [-0.32, 0.24, 0.5, 0.35, 0.13]] : [[0.16, 0.94, 0.26, 1.5, 0.11], [-0.02, 0.9, 0.36, 0.9, 0.13], [-0.14, 0.68, 0.36, 0.6, 0.13], [-0.26, 0.42, 0.34, 0.35, 0.13], [-0.34, 0.16, 0.26, 0.1, 0.12]]) as number[][]) lock(x, y, l, a, w); });
}
/** the shield of the hall, about 1 high at k 1, looking toward +Z: ivory and blue in quarters, a gold rim, a horse in the middle is left to the imagination: a star of iron */
function crest(b: Make, k: number, two = false): void {
  const H = (g: number): V2[] => [[-0.4 - g, 0.42 + g], [0, 0.5 + g], [0.4 + g, 0.42 + g], [0.4 + g, 0.0], [0.24 + g * 0.8, -0.36 - g * 0.4], [0, -0.58 - g], [-0.24 - g * 0.8, -0.36 - g * 0.4], [-0.4 - g, 0.0]], m = (p: V2[]): V2[] => p.map(([x, y]) => [x * k, y * k] as V2); b.ext(GOLD, m(H(0.055)), 0.1 * k, { b: 0.02 * k }); b.ext(SKIN, m(H(0)), 0.15 * k, { b: 0.02 * k });
  for (const s of two ? [1, -1] : [1]) b.at([0, 0, s * 0.085 * k], () => { b.ext(BLUE, m([[0, 0.48], [0.38, 0.4], [0.38, 0], [0, 0]]), 0.03 * k, { b: 0 }); b.ext(BLUE, m([[-0.38, 0], [0, 0], [0, -0.55], [-0.23, -0.34]]), 0.03 * k, { b: 0 }); }, s < 0 ? [0, Math.PI, 0] : undefined);
}
const arch = (w: number, h: number, g = 0): V2[] => { const a = w / 2 + g, t = h + g * 1.5, s = h - w * 0.62; return [[-a, -g * 1.1], [a, -g * 1.1], [a, s], [a * 0.78, s + (t - s) * 0.52], [0, t], [-a * 0.78, s + (t - s) * 0.52], [-a, s]]; };
/** the large door: two leaves of oak on joints `dl` and `dr`, warm light behind them, a stone arch round it. Stands on the origin of a wall and looks toward +Z. n = the level in lights over it */
function door(b: Make, n: number, w: number, h: number, d = 0.4): void {
  glaze(b, { lo: R.glaze, k: 0.5 }, () => { b.at([0, 0, d / 2 - 0.14], () => b.ext(R.mid, arch(w, h, 0.15), d, { b: 0.04, holes: [arch(w, h)] })); for (const s of [1, -1]) b.box(R.lo, 0.24, 0.24, d + 0.08, s * (w / 2 + 0.1), -0.08, d / 2 - 0.13, { b: 0.03 }); });
  b.at([0, 0, -0.01], () => { b.ext(lit('#f0942c', 0.26, 0.8), arch(w * 0.99, h * 0.99), 0.03, { b: 0 }); b.at([0, h * 0.2, 0.016], () => b.ext(lit('#b8682a', 0.18, 0.7), arch(w * 0.6, h * 0.66), 0.01, { b: 0 })); b.ext(lit('#ffe0a0', 0.36, 0.85), [[-w * 0.49, 0], [w * 0.49, 0], [w * 0.3, h * 0.2], [-w * 0.3, h * 0.2]], 0.06, { b: 0 }); for (const [x, l] of [[-0.12, 0.44], [-0.02, 0.5], [0.08, 0.42]]) b.box(NIGHTBLUE, 0.03, h * l, 0.01, x * w, h * 0.2, 0.032, { edge: false }); b.ext(NIGHTBLUE, [[w * 0.14, h * 0.5], [w * 0.28, h * 0.5], [w * 0.28, h * 0.36], [w * 0.21, h * 0.28], [w * 0.14, h * 0.36]], 0.07, { b: 0 }); });
  const o = arch(w, h); for (const s of [1, -1] as const) b.part(s > 0 ? 'dr' : 'dl', [s * w * 0.5, 0, 0.03], () => b.at([-s * w * 0.5, 0, 0], () => { const q: V2[] = [[0.02, 0.01], [w / 2 - 0.005, 0.01], [o[2][0] - 0.005, o[2][1]], [o[3][0], o[3][1]], [0.02, h * 0.98]]; b.ext(BEAM, q.map(([x, y]) => [x * s, y] as V2), 0.06, { b: 0.014 }); for (const y of [h * 0.16, h * 0.42, h * 0.66]) b.box(IRON, w * 0.4, 0.075, 0.035, s * w * 0.27, y, 0.04, { edge: false }); b.at([s * 0.1, h * 0.36, 0.07], () => b.at([0, 0, 0], () => b.torus(GOLD, 0.055, 0.018, 0, 0, 0, { seg: 8 }), [Math.PI / 2, 0, 0])); }));
  b.at([0, h + 0.32, d - 0.1], () => marks(b, R, A, n, n > 3 ? 0.066 : 0.078), [-0.12, 0, 0]); b.anchor('door', 0, h * 0.5, d); b.anchor('sill', 0, 0.02, d + 0.35);
}
/** spears and a round shield leaning in a rack, standing on the ground and looking toward +Z */
function rack(b: Make): void { for (const s of [1, -1]) b.stick(BEAM, 0.08, [s * 0.36, -0.1, 0.02], [s * 0.34, 0.72, -0.06]); for (const y of [0.3, 0.62]) b.stick(TIMBER, 0.07, [-0.42, y, 0], [0.42, y, 0], { edge: false }); for (const [x, l, q] of [[-0.24, 1.34, 0.06], [0.0, 1.5, 0], [0.24, 1.22, -0.07]]) { b.rod(TIMBER, 0.03, [x, 0, 0.1], [x + q, l, -0.02], { seg: 5 }); b.at([x + q, l, -0.02], () => b.facets(STEEL, 4, [[0.02, -0.04], [0.085, 0.08], [0.008, 0.34]])); } b.at([0.1, 0.34, 0.15], () => b.at([0, 0, 0], () => { b.lathe(BLUE, [[0, 0], [0.26, 0], [0.24, 0.05], [0, 0.09]], 0, 0, 0, { seg: 10 }); b.torus(GOLD, 0.255, 0.022, 0, 0.02, 0, { seg: 12 }); b.ball(STEEL, [0.07, 0.05, 0.07], 0, 0.09, 0, { seg: 7 }); }, [Math.PI / 2 - 0.25, 0, 0])); }

// ------------------------------------------------------------------ movement
/** the door swings open when somebody goes out (`f.event`, or a shot) and shuts again slowly; light falls over the steps, dust under the boots */
function swing(r: Rig, f: Frame, fx: TowerFx | null, k = 1, wide = 0): number {
  const t = Math.min(f.event, f.shot), o = t < 2.4 ? back(t / 0.28, 1.6) * (1 - ease((t - 1.3) / 0.9)) : 0, w = Math.max(o, f.ant * 0.35, wide) * (1 - f.dis), q = 0.16 * (1 - f.dis) + w * 2.1 + 0.02 * Math.sin(f.t * 1.3); r.j('dr').ry = q; const dl = r.j('dl'); dl.ry = -q - (0.95 + 0.05 * Math.sin(f.t * 21) * Math.max(0, Math.sin(f.t * 1.7))) * f.dis; dl.rz = -0.2 * f.dis; // jammed: one leaf has sunk on its hinge and rattles
  r.data.heat = Math.max(r.data.heat, w);
  if (on(r, f, fx)) { r.at('sill', _a); if (w > 0.05) soft(fx, _a, 1.1 * k * w, A.c, (0.25 + 0.4 * f.night) * w, 0.1); if (t < 0.9) for (let i = 0; i < 3; i++) { const u = clamp01((t - 0.18 - i * 0.16) / 0.5); if (u > 0 && u < 1) { _b.set(_a.x + Math.sin(i * 2.4 + f.seed) * 0.3 * k, _a.y + 0.1 + u * 0.3, _a.z + 0.12 * i); fx.sprite(Q.PUFF, _b, (0.14 + 0.2 * u) * k, COL.dust, 1 - u, i * 0.3, i, 0.2); } } }
  return w;
}
const fly = (r: Rig, f: Frame, n = 2): void => { for (let i = 0; i < n; i++) { const p = r.j('pen' + i); p.ry = 0.14 + 0.2 * Math.sin(f.t * 1.1 + i * 1.7); p.rz = -0.1 - droop(f) * 0.9 + 0.05 * Math.sin(f.t * 1.7 + i); } };
const flag = (b: Make, i: number, l: number, w: number): void => { b.part('pen' + i, [0, 0, 0], () => streamer(b, CLOTH.royal, l, w), [0, 0.5, 0]); };

/** window of coloured glass in the gable: blue, ivory and amber panes between stone ribs. Standing on the origin, looking toward +Z */
function stained(b: Make, w: number, h: number): void {
  b.at([0, 0, 0.02], () => b.ext(R.hi, arch(w, h, 0.08), 0.18, { b: 0.03, holes: [arch(w, h)] })); const o = arch(w * 1.02, h * 1.01), P = [A.mid, '#5f8cff', '#fff2c8', A.mid, '#ff8a3a', '#5f8cff']; b.at([0, 0, 0.0], () => b.ext(lit('#ffd27a', 0.2, 0.8), o, 0.05, { b: 0 }));
  for (let j = 0; j < 3; j++) for (const s of [1, -1]) { const y0 = h * (0.05 + j * 0.29), y1 = h * (0.3 + j * 0.29), x1 = w * 0.44 * (j > 1 ? 0.72 : 1); b.at([0, 0, 0.04], () => b.ext(lit(P[(j * 2 + (s > 0 ? 0 : 1)) % 6], 0.2, 0.8), [[s * w * 0.05, y0], [s * w * 0.44, y0], [s * x1, y1], [s * w * 0.05, y1 + (j > 1 ? h * 0.06 : 0)]], 0.03, { b: 0 })); }
  b.box(R.hi, w + 0.26, 0.09, 0.22, 0, -0.13, 0.07, { b: 0.025 });
}
/** the corner tower of the hall: a round shaft with a window, a lip of stone and a tall blue cap */
function spire(b: Make, y: number, h: number, r: number, cap: number, win: number[], tip: (q: number) => void): void {
  shaft(b, R, { y, h, r0: r * 1.14, r1: r * 0.92, skip: win }); b.facets(R.hi, 8, [[r * 0.93, 0, 0.5], [r * 1.08, 0.05, 0.5], [r * 1.08, 0.15, 0.5], [r * 0.96, 0.17, 0.5]], 0, y + h - 0.14, 0); for (const i of win) face(b, r * 0.97, i, y + h - 0.82, () => archWindow(b, r * 0.5, 0.44, A, R.hi)); tip(roof(b, BLUE, { y: y + h, r: r * 1.06, h: cap, lo: DEEP, hi: SKY, tip: null }));
}
/** a brand in an iron basket on a wall: three flat tongues, white-yellow at the root */
function torch(b: Make): void { b.stick(IRON, 0.06, [0, -0.3, 0.02], [0, 0, 0.2], { edge: false }); b.at([0, -0.04, 0.2], () => { b.facets(IRON, 6, [[0.05, 0], [0.12, 0.12], [0.09, 0.13]]); for (const [x, h, a] of [[0, 0.44, 0], [0.05, 0.3, 0.9], [-0.05, 0.34, -0.8]]) b.at([x, 0.1, 0], () => glaze(b, { lo: A.tip, hi: '#f0481e', k: 0.9, kh: 0.9 }, () => b.ext(lit('#ffb03a', 0.4, 0.85), [[-0.07, 0], [0.07, 0], [0.11, h * 0.4], [0.02, h], [-0.09, h * 0.45]], 0.05, { b: 0 })), [0, a, 0]); }); }

// ------------------------------------------------------------------ the Iron Champion
const limbRod = (b: Make, S: Surf, a: V3, e: V3, r0: number, r1: number): void => { b.span(a, e, (l) => { b.facets(S, 6, [[r0, 0, 0.5], [r0 * 1.06, l * 0.25, 0.5], [r1, l, 0.5]]); }); };
/** a giant in full plate, seated: soles on y 0, back toward -Z, about 2.4 to the top of the helmet. Sword upright in the one hand, shield by the other knee. Joints helm, arm (sword and the hand that holds it) */
function champion(b: Make): void {
  glaze(b, { lo: '#7480b0', hi: '#f2f5ff', k: 0.45, kh: 0.3 }, () => {
    for (const s of [1, -1]) { limbRod(b, PLATE2, [s * 0.24, 0.66, 0.02], [s * 0.38, 0.74, 0.8], 0.24, 0.19); limbRod(b, PLATE, [s * 0.38, 0.14, 0.84], [s * 0.38, 0.74, 0.82], 0.15, 0.2); b.at([s * 0.38, 0.72, 0.86], () => b.facets(PLATE, 6, [[0.25, -0.1, 0.5], [0.24, 0.06, 0.5], [0.13, 0.2, 0.5], [0.01, 0.23, 0.5]]), [0.55, 0, 0]); b.at([s * 0.4, 0, 0.98], () => b.box(PLATE, 0.3, 0.2, 0.56, 0, 0, 0, { b: 0.05, taper: 0.8 }), [0, s * 0.14, 0]); }
    b.at([0, 0, 0], () => { b.facets(PLATE2, 8, [[0.5, 0.56, 0.5], [0.52, 0.74, 0.5], [0.4, 0.98, 0.5]]); b.facets(PLATE, 8, [[0.4, 0.94, 0.5], [0.58, 1.26, 0.5], [0.6, 1.5, 0.5], [0.42, 1.72, 0.5], [0.22, 1.78, 0.5]]); }, undefined, [1, 1, 0.78]);
    for (const s of [1, -1]) for (const [x, l] of [[0.14, 0.34], [0.38, 0.3]]) b.at([s * x, 0.86, 0.4], () => b.ext(PLATE, [[-0.13, 0], [0.13, 0], [0.11, -l], [-0.11, -l]], 0.07, { b: 0.025 }), [-0.75, s * 0.3, 0]);
  });
  b.facets(GOLD, 8, [[0.35, 0, 0.5], [0.375, 0.02, 0.5], [0.34, 0.06, 0.5]], 0, 0.955, 0.0); for (const s of [1, -1]) b.stick(GOLD, 0.045, [s * 0.05, 1.62, 0.42], [s * 0.3, 1.4, 0.48], { edge: false }); gemStar(b);
  // shield arm, shield
  const sh = (s: number): void => { b.at([s * 0.64, 1.52, 0], () => { for (const [q, y] of [[0.44, 0], [0.37, -0.17]]) glaze(b, { lo: '#7480b0', hi: '#ffffff', k: 0.4, kh: 0.4 }, () => b.facets(PLATE, 6, [[q * 0.94, -0.16, 0.5], [q, 0.0, 0.5], [q * 0.72, 0.2, 0.5], [0.02, 0.3, 0.5]], 0, y, 0)); b.facets(WARM, 6, [[0.42, -0.025, 0.5], [0.46, 0.0, 0.5], [0.425, 0.045, 0.5]], 0, -0.14, 0); }, [0, 0, -s * 0.34]); };
  sh(1); limbRod(b, PLATE2, [0.7, 1.4, 0.02], [0.8, 0.96, 0.32], 0.16, 0.15); limbRod(b, PLATE, [0.8, 0.96, 0.3], [0.74, 0.92, 0.84], 0.17, 0.13); b.box(PLATE2, 0.22, 0.2, 0.24, 0.72, 0.84, 0.94, { b: 0.05 }); b.at([0.86, 0.5, 0.98], () => crest(b, 0.98), [-0.14, 0.34, 0]);
  // sword arm: the whole of it is one joint at the shoulder
  sh(-1); b.part('arm', [-0.7, 1.4, 0.02], () => { limbRod(b, PLATE2, [0, 0, 0], [-0.34, -0.42, 0.22], 0.16, 0.15); limbRod(b, PLATE, [-0.34, -0.42, 0.2], [-0.62, -0.26, 0.6], 0.17, 0.13); b.box(PLATE2, 0.24, 0.24, 0.24, -0.68, -0.34, 0.7, { b: 0.05 });
    b.at([-0.68, -0.26, 0.72], () => { b.rod(BEAM, 0.06, [0, -0.44, 0], [0, 0.3, 0], { seg: 6 }); b.facets(GOLD, 6, [[0.01, -0.06], [0.1, 0], [0.01, 0.1]], 0, -0.5, 0); b.at([0, 0.28, 0], () => b.ext(IRON, [[-0.46, 0.1], [-0.36, 0], [0.36, 0], [0.46, 0.1], [0.36, 0.13], [-0.36, 0.13]], 0.14, { b: 0.03 })); glaze(b, { lo: '#7c86c8', hi: '#ffffff', k: 0.5, kh: 0.7 }, () => b.ext(STEEL, [[-0.19, 0.38], [0.19, 0.38], [0.22, 1.74], [0, 2.2], [-0.22, 1.74]], 0.11, { b: 0.05 })); b.at([0, 0.5, 0], () => b.ext(lit(A.mid, 0.24, 0.5), [[-0.03, 0], [0.03, 0], [0.03, 1.0], [0, 1.1], [-0.03, 1.0]], 0.13, { b: 0 })); b.anchor('guard', 0.19, 0.4, 0.06); b.anchor('point', 0.0, 2.16, 0.06); }, [-0.16, 0, 0.44]); });
  b.part('helm', [0, 1.8, 0.04], () => { glaze(b, { lo: '#7480b0', hi: '#ffffff', k: 0.4, kh: 0.5 }, () => { b.facets(PLATE, 8, [[0.24, -0.04, 0.5], [0.36, 0.06, 0.5], [0.37, 0.42, 0.5], [0.29, 0.6, 0.5], [0.12, 0.72, 0.5], [0.01, 0.74, 0.5]]); b.at([0, 0, 0.3], () => b.ext(PLATE2, [[-0.2, 0.02], [0.2, 0.02], [0.24, 0.26], [0, 0.3], [-0.24, 0.26]], 0.14, { b: 0.04 })); });
    const slit: V2[] = [[-0.22, 0.05], [0, 0.0], [0.22, 0.05], [0.22, -0.04], [0, -0.09], [-0.22, -0.04]]; b.at([0, 0.35, 0.325], () => b.ext(NIGHTBLUE, slit, 0.05, { b: 0 })); b.part('visor', [0, 0.35, 0.335], () => b.ext(lit('#ffc24a', 0.5, 0.35), slit, 0.05, { b: 0 })); b.stick(WARM, 0.05, [0, 0.4, 0.38], [0, 0.72, 0.16], { edge: false }); b.anchor('eyes', 0, 0.35, 0.5);
    glaze(b, { lo: '#2c3cb4', hi: '#a9c6ff', k: 0.45, kh: 0.55 }, () => b.tube(CLOTH.royal, (t) => 0.07 + 0.34 * Math.sin(Math.min(1, t * 0.86 + 0.14) * Math.PI) * (0.35 + 0.15 * t), [[-0.06, 0.6, -0.06], [-0.04, 0.88, -0.1], [0.2, 1.08, -0.12], [0.5, 1.04, -0.12], [0.74, 0.8, -0.1], [0.82, 0.48, -0.06]], { n: 9, seg: 8, flat: 0.8 })); b.facets(GOLD, 7, [[0.08, -0.03], [0.11, 0.02], [0.07, 0.06]], -0.06, 0.66, -0.06); });
}
const gemStar = (b: Make): void => { b.at([0, 1.42, 0.49], () => b.at([0, 0, 0], () => gem(b, A, 0.11, IRON), [-0.16, 0, 0])); };
/** what the hall becomes for him: seat, arms and a tall back of stone with a gold line in it */
function throne(b: Make): void {
  const B0: V2[] = [[-0.5, 0], [0.5, 0], [0.5, 1.5], [0.34, 1.78], [0, 1.94], [-0.34, 1.78], [-0.5, 1.5]];
  b.at([0, 0, -0.56], () => { b.ext(IVORY, B0.map(([x, y]) => [x * 1.1, y + (y > 1 ? 0.05 : 0)] as V2), 0.2, { b: 0.03 }); b.at([0, 0, 0.06], () => glaze(b, { lo: DEEP, k: 0.5 }, () => b.ext(THRONE, B0, 0.2, { b: 0.01 }))); });
  b.part('seat', [0, 0, 0], () => { glaze(b, { lo: '#e0761e', hi: A.tip, k: 0.4, kh: 0.5 }, () => b.box(lit('#ffb048', 0.3, 0.8), 0.96, 0.17, 0.74, 0, 0.53, -0.06, { b: 0.06 })); b.at([0.16, 1.14, -0.24], () => crest(b, 0.84), [-0.3, 0, -0.2]); });
  glaze(b, { lo: R.glaze, k: 0.5 }, () => { b.box(R.lo, 1.4, 0.54, 0.86, 0, 0, -0.1, { b: 0.04 }); for (const s of [1, -1]) { b.box(R.mid, 0.3, 1.0, 0.94, s * 0.78, 0, -0.06, { b: 0.05, taper: 0.96 }); b.box(R.hi, 0.38, 0.12, 1.02, s * 0.78, 0.98, -0.04, { b: 0.035 }); } });
}

// ------------------------------------------------------------------ the War Drums
/** a great drum standing on the origin with its skin up, radius r, depth h. Joint `skin`+n is the skin; the beaters `mal`+n+a/b turn on arms of wood that stand on the rim, so it is a machine and not a ghost. The large one wears the shield of the hall, the small one a plain ring */
function drum(b: Make, n: number, r: number, h: number): void {
  glaze(b, { lo: DEEP, hi: '#7c9cff', k: 0.5, kh: 0.35 }, () => b.facets(BLUE, 12, [[r * 0.86, 0], [r * 1.0, h * 0.3], [r * 1.03, h * 0.55], [r * 0.96, h * 0.94]])); for (const [y, q] of [[0.05, 0.9], [0.86, 1.0]]) b.facets(IVORY, 12, [[r * q, -0.05], [r * q + 0.05, -0.02], [r * q + 0.05, 0.05], [r * q, 0.08]], 0, h * y, 0); b.facets(WARM, 12, [[r * 0.99, -0.02], [r * 1.02, 0], [r * 0.98, 0.035]], 0, h * 0.97, 0);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, z = ((i + 0.5) / 12) * TAU, P = (q: number, y: number, k: number): V3 => [Math.sin(q) * r * k, h * y, Math.cos(q) * r * k]; b.stick(IVORY, 0.035, P(a, 0.84, 1.05), P(z, 0.12, 0.97), { edge: false }); b.stick(IVORY, 0.035, P(z, 0.12, 0.97), P(a + TAU / 12, 0.84, 1.05), { edge: false }); }
  b.part('skin' + n, [0, h, 0], () => { glaze(b, { lo: '#d9b48a', hi: '#fff8e6', k: 0.3, kh: 0.3, dir: [0, 0.6, -0.8] }, () => b.lathe(SKIN, [[0, 0], [r * 0.95, 0], [r * 0.93, 0.05], [0, 0.06]], 0, -0.02, 0, { seg: 16, edge: false })); const w = n ? 0.16 : 0.07, q = n ? 0.66 : 0.86; b.facets(BLUE, 16, [[r * q, 0], [r * (q - 0.01), 0.03], [r * (q - w), 0.03], [r * (q - w - 0.01), 0]], 0, 0.035, 0); b.anchor('skin' + n, 0, 0.1, 0);
    if (!n) b.at([0, 0.045, 0.02], () => b.at([0, 0, 0], () => { const k = 1.12 * (r / 0.86), m = (p: V2[]): V2[] => p.map(([x, y]) => [x * k, y * k + 0.03] as V2); b.ext(NIGHTBLUE, m([[-0.44, 0.46], [0, 0.54], [0.44, 0.46], [0.44, 0], [0.26, -0.4], [0, -0.62], [-0.26, -0.4], [-0.44, 0]]), 0.03, { b: 0 }); b.ext(SKIN, m([[-0.38, 0.41], [0, 0.48], [0.38, 0.41], [0.38, 0], [0.22, -0.36], [0, -0.55], [-0.22, -0.36], [-0.38, 0]]), 0.045, { b: 0 }); b.ext(BLUE, m([[0, 0.48], [0.38, 0.41], [0.38, 0], [0, 0]]), 0.06, { b: 0 }); b.ext(BLUE, m([[-0.38, 0], [0, 0], [0, -0.55], [-0.22, -0.36]]), 0.06, { b: 0 }); }, [-Math.PI / 2, 0, 0])); });
  for (const [q, a] of (n ? [['a', 1.75]] : [['a', 1.95], ['b', -1.95]]) as [string, number][]) b.at([0, 0, 0], () => { for (const s of [1, -1]) b.stick(BEAM, 0.08, [s * 0.09, h * 0.5, r * 1.1], [s * 0.07, h + 0.34, r * 1.2], { edge: false }); b.part('mal' + n + q, [0, h + 0.3, r * 1.2], () => { b.stick(TIMBER, 0.085, [0, 0, 0.22], [0, 0, -r * 0.74]); b.at([0, -0.06, -r * 0.76], () => b.facets(CLOTH.crimson, 7, [[0.02, -0.17], [0.13, -0.13], [0.15, 0], [0.13, 0.13], [0.02, 0.17]])); }); }, [0, a, 0]);
}
/** beaters and skins of drum n; `q` = beats so far, `hit` = how hard. They rest high over the rim, fall in the last tenth of the beat and touch the skin for a moment only */
function beat(r: Rig, f: Frame, n: number, q: number, hit: number): number {
  const u = q % 1, k = Math.floor(q) % 2, d = droop(f), h = kick(u * 0.7, 0.02, 0.12); r.j('skin' + n).y = -0.09 * h * hit * (1 - f.dis); for (const [s, i] of [['a', 0], ['b', 1]] as const) { if (n && i) continue; const m = r.j('mal' + n + s), on1 = n > 0 || i === k, next = n > 0 || i !== k, up = Math.min(on1 ? back((u - 0.06) / 0.3, 1.4) : 1, next ? 1 - ease((u - 0.86) / 0.14) : 1); m.rx = (-0.06 + (1.0 + 0.25 * hit) * up + 0.03 * Math.sin(f.t * 1.6 + i * 2)) * (1 - f.dis) - 0.1 * d; } return h;
}

// ------------------------------------------------------------------ awakened
/** the bridge: a band of light from the sill out to the road, laid plank by plank. Only light: at rest there is nothing, not in the grass and not in the black shape. `road` turns it toward the road */
const PLANKS = 9, CORE = new THREE.Color('#fff0c4'), EDGE = new THREE.Color('#ffb648');
function bridgeAnim(r: Rig, f: Frame, fx: TowerFx | null, g: ReturnType<typeof great>, road: number): void {
  const act = (g.up > 0 ? clamp01(g.up * 1.3) : g.since < 1.8 ? 1 - ease((g.since - 1.1) / 0.7) : 0) * (1 - f.dis); if (!on(r, f, fx) || act < 0.02) return; const o = r.root.position, c = Math.cos(r.root.rotation.y), s = Math.sin(r.root.rotation.y), far = 5.4;
  const at = (u: number, v: THREE.Vector3, off = 0): THREE.Vector3 => { const z = 1.45 + u * (far - 1.45), a = road * ease(u * 1.15), X = Math.sin(a) * z + Math.cos(a) * off, Z = Math.cos(a) * z - Math.sin(a) * off; return v.set(o.x + X * c + Z * s, o.y + 0.12 + 0.5 * (1 - u) + 0.3 * Math.sin(u * Math.PI), o.z - X * s + Z * c); };
  for (let i = 0; i < PLANKS; i++) { const k = back(clamp01(act * (PLANKS + 2) - i), 1.5), run = g.since < 0.9 ? kick(g.since * 8 - i * 0.7, 0.3, 0.6) : 0, a = (0.85 - 0.6 * (i / (PLANKS - 1))) * Math.min(1, act * 1.6); if (k < 0.03) continue; at(i / PLANKS, _a); at((i + 1.04) / PLANKS, _b); _a.y += 0.5 * (1 - k) - 0.1 * run; _b.y += 0.5 * (1 - k) - 0.1 * run; fx.ribbon(RB.THREAD, _a, _b, null, 0.74 * k, 0.74 * k, EDGE, a, 0); _a.y += 0.03; _b.y += 0.03; fx.ribbon(RB.THREAD, _a, _b, null, (0.5 + 0.12 * run) * k, (0.5 + 0.12 * run) * k, CORE, Math.min(1, a * 1.1), 0); }
  at(0.3, _a); soft(fx, _a, 1.7, A.c, (0.1 + 0.3 * f.night) * act, -0.1); for (let i = 0; i < 4; i++) { const q = ((g.since < 1.8 ? g.since * 1.6 : f.t * 1.4) + i / 4) % 1; at(q, _a, i % 2 ? 0.5 : -0.5); _a.y += 0.25; fx.sprite(Q.MOTE, _a, 0.07 * Math.sin(q * Math.PI) * act, EDGE, 1, 0, 0, 0.3); }
}
/** a sword standing on its guard: a point of the crown */
const blade = (b: Make) => (i: number): void => { const k = i % 2 ? 0.95 : 1.25; b.ext(IRON, [[-0.14 * k, 0.02], [0.14 * k, 0.02], [0.14 * k, 0.09], [-0.14 * k, 0.09]], 0.08, { b: 0 }); glaze(b, { lo: A.mid, hi: '#ffffff', k: 0.7, kh: 0.6 }, () => b.ext(STEEL, [[-0.085 * k, 0.07], [0.085 * k, 0.07], [0.105 * k, 0.54 * k], [0, 0.82 * k], [-0.105 * k, 0.54 * k]], 0.06, { b: 0.015 })); };

export const toybox: Build = (b, v) => {
  const t = tierOf(v), br = branchOf(v);
  if (t === 1) {
    const y0 = foot(b, v, R, A, { k: 1.06, steps: true, rock: 2.0 }), H = 1.02, w = 1.5, d = 1.44; let top = 0;
    b.drop(1, () => { walls(b, w, H, d, y0, 0, -0.06, 0.92); b.at([0, y0, d / 2 - 0.06], () => door(b, t, 0.84, 1.24)); });
    b.drop(2, () => { b.box(R.lo, 0.5, 1.5, 0.42, -w / 2 - 0.1, y0 - 0.1, -0.2, { b: 0.04, taper: 0.8 }); b.box(R.mid, 0.34, 0.9, 0.3, -w / 2 - 0.1, y0 + 1.38, -0.2, { b: 0.035, taper: 0.92 }); b.box(R.hi, 0.44, 0.1, 0.4, -w / 2 - 0.1, y0 + 2.24, -0.2, { b: 0.03 }); b.anchor('chim', -w / 2 - 0.1, y0 + 2.36, -0.2); });
    b.drop(3, () => b.at([0, 0, -0.06], () => { top = saddle(b, { y: y0 + H, l: d / 2, d: w / 2, h: 1.36, over: 0.32 }); ridge(b, top, d / 2 + 0.36); }, [0, -Math.PI / 2, 0]));
    b.drop(4, () => b.at([0, y0 + H + 0.82, d / 2 + 0.28], () => crest(b, 0.58), [-0.1, 0, 0]));
    b.light = { anchor: 'sill', color: A.lamp, intensity: 2.5, radius: 4, night: 1 };
    return (r, f, fx) => { breathe(r, f); swing(r, f, fx); hearth(r, f, fx, 0.7); glow(r, f, fx, 'door', A, 1.1); };
  }
  if (t === 2) {
    const y0 = foot(b, v, R, A, { k: 1.14, steps: true }), H = 1.06, w = 2.1, d = 1.26, zc = -0.2; let top = 0;
    b.drop(1, () => { walls(b, w, H, d, y0, 0, zc, 0.88); walls(b, 1.16, H + 0.1, 0.54, y0, 0.06, d / 2 + zc); b.at([0.0, y0, d / 2 + zc + 0.3], () => door(b, t, 0.88, 1.26)); pane(b, 0.84, 0.42, y0, H, d, zc, 0.88, 0.24, 0.42); });
    b.drop(3, () => { b.at([0.1, 0, zc], () => { top = saddle(b, { y: y0 + H, l: w / 2 - 0.1, d: d / 2, h: 1.34, over: 0.32, lean: 0.3 }); ridge(b, top, w / 2 + 0.24); }); b.at([0, 0, 0.34], () => saddle(b, { y: y0 + H + 0.2, l: 0.42, d: 0.56, h: 1.02, over: 0.14, lean: 0.14, wall: 1 }), [0, -Math.PI / 2, 0]); b.at([0, y0 + H + 0.92, 0.94], () => crest(b, 0.58), [-0.1, 0, 0]); });
    b.drop(2, () => b.at([-1.04, 0, 0.26], () => spire(b, y0 - 0.1, 2.06, 0.43, 1.2, [0, 7], (q) => b.at([0, q - 0.14, 0], () => mast(b, 0.5, 0.035, () => flag(b, 0, 0.95, 0.3)))))); b.drop(2, () => b.at([1.1, 0, -0.66], () => spire(b, y0 - 0.1, 2.0, 0.31, 0.86, [], () => undefined)));
    b.drop(4, () => b.at([1.34, 0, 0.78], () => rack(b), [0, 0.55, 0])); b.light = { anchor: 'sill', color: A.lamp, intensity: 3.5, radius: 5, night: 1 };
    return (r, f, fx) => { breathe(r, f); swing(r, f, fx); fly(r, f, 1); glow(r, f, fx, 'door', A, 1.4); };
  }
  if (t === 3) {
    const y0 = foot(b, v, R, A, { k: 1.14, steps: true }), H = 1.3, w = 2.14, d = 1.3, zc = -0.18; let top = 0;
    b.drop(1, () => { walls(b, w, H, d, y0, 0, zc, 0.84); walls(b, 1.3, H + 0.5, 0.56, y0, 0, d / 2 + zc); b.at([0, y0, d / 2 + zc + 0.3], () => door(b, t, 0.94, 1.3)); for (const s of [1, -1]) pane(b, s * 0.82, 0.44, y0, H, d, zc, 0.84, 0.25, 0.48); });
    b.drop(2, () => b.at([-0.7, 0, -0.74], () => spire(b, y0 - 0.1, 3.02, 0.48, 1.34, [0], (q) => b.at([0, q - 0.14, 0], () => mast(b, 0.55, 0.035, () => flag(b, 0, 1.15, 0.34))))));
    b.drop(3, () => { b.at([0, 0, zc], () => { top = saddle(b, { y: y0 + H, l: 1.16, d: d / 2, h: 1.5, over: 0.34, lean: 0.34 }); ridge(b, top, 1.62); for (const s of [1, -1]) b.at([s * 1.46, top + (s > 0 ? 0.06 : 0.1), 0], () => b.at([0, 0, 0], () => horse(b, s > 0 ? 0.92 : 0.8), [0, 0, s > 0 ? -0.2 : 0.06]), [0, s > 0 ? -0.5 : Math.PI + 0.5, 0]); }); b.at([0, 0, 0.3], () => saddle(b, { y: y0 + H + 0.56, l: 0.52, d: 0.66, h: 1.24, over: 0.16, lean: 0.16, wall: 1 }), [0, -Math.PI / 2, 0]); b.at([0, y0 + H + 0.66, 0.8], () => stained(b, 0.4, 0.66)); });
    b.drop(4, () => { for (const s of [1, -1]) b.at([s * 0.6, y0 + 1.36, d / 2 + zc + 0.28], () => torch(b)); b.at([0, y0 + H + 2.16, 0.9], () => b.part('crest', [0, 0, 0], () => crest(b, 0.72, true))); }); b.light = { anchor: 'sill', color: A.lamp, intensity: 5, radius: 6, night: 0.9 };
    return (r, f, fx) => { breathe(r, f); swing(r, f, fx); fly(r, f, 1); turnCrest(r, f); glow(r, f, fx, 'door', A, 1.6); };
  }
  const K = t === 5 ? AWAKE : 1, head = (x: number, y: number, z: number, k: number, turn: number, i = 0): void => { b.at([x, y, z], () => b.part('hh' + i, [0, 0, 0], () => horse(b, k, R.hi, MANE, lit(A.tip, 0.5, 0.8))), [0, turn, 0]); };
  if (br === 1) { // ---- Iron Champion
    const y0 = foot(b, v, R, A, { k: 1.14, steps: true }), H = 0.98, w = 2.16, d = 1.3, zc = -0.2, T = y0 + 1.72, tp = 0.86;
    b.at([0, 0, 0], () => {
      b.drop(1, () => { walls(b, w, H, d, y0, 0, zc, tp); walls(b, 1.56, T - y0, 1.1, y0, 0, 0.16, 0.9); b.at([0, y0, 0.7], () => door(b, t, 0.96, 1.3)); for (const s of [1, -1]) pane(b, s * 0.93, 0.32, y0, H, d, zc, tp, 0.23, 0.42); if (t === 5) for (const s of [1, -1]) b.at([s * 0.68, y0 + 0.26, 0.72], () => crack(b, s), [-0.05, 0, 0]); });
      b.drop(2, () => { for (const s of [1, -1] as const) b.at([s * 0.98, 0, zc], () => { const q = saddle(b, { y: y0 + H, l: 0.3, d: d / 2, h: 1.0, over: 0.34, lean: 0.34, end: s }); ridge(b, q, 0.6); }); if (t === 5) head(1.5, y0 + H + 0.92, zc, 0.86, -0.5); });
      b.drop(3, () => { slab4(b, 1.84, 1.56, 0.14, T, 0.12); b.at([0, T + 0.1, 0.0], () => throne(b)); b.at([0, T - 0.1, zc - d / 2 - 0.16], () => { b.at([0, 0, 0], () => { b.stick(BEAM, 0.07, [-0.46, 0.02, 0.02], [0.46, 0.02, 0.02]); b.sheet(CLOTH.royal, 2, 4, (u, q) => [(u - 0.5) * 0.74, -q * (1.12 - 0.16 * Math.abs(u - 0.5)), 0.05 + 0.04 * Math.sin(q * 4)], { fl: (_u, q) => q * 0.4, len: [0.7, 1.1], two: false }); b.at([0, -0.5, 0.11], () => crest(b, 0.56)); }, [0, Math.PI, 0]); }); });
      b.drop(4, () => b.at([0, T + 0.12, -0.08], () => b.part('man', [0, 0, 0], () => champion(b))));
    }, undefined, K);
    b.anchor('lamp', 0, (T + 1.2) * K, -0.7); if (t === 5) crown(b, A, R, { x: 0.05, y: (T + 3.74) * K, r: 0.56, n: 5, sy: 2.6, point: blade(b) }); else b.light = { anchor: 'sill', color: A.lamp, intensity: 5, radius: 6, night: 0.9 };
    return (r, f, fx) => {
      const g = great(r, f); breathe(r, f); swing(r, f, fx, K, g.up > 0 ? ease(g.up * 2) : g.since < 1.6 ? 1 : 0); const go = Math.min(f.event, f.shot), up = Math.max(go < 1.4 ? kick(go, 0.16, 0.5) : 0, g.up > 0 ? ease(g.up) : g.since < 1.2 ? 1 - ease(g.since / 0.8) : 0), d = f.dis, hm = r.j('helm'), am = r.j('arm'), man = r.j('man'), home = f.home > 0.5, mem = r.root.userData as { out?: boolean; backT?: number };
      // out on the road: the seat is empty, his cushion warm and his shield against the back of it. Home again: he lands on it, and it gives
      if (!home) { mem.out = true; mem.backT = undefined; } else if (mem.out) { mem.out = false; mem.backT = f.t; } const u = mem.backT === undefined || f.t < mem.backT ? 9 : f.t - mem.backT; man.s = home ? 1 : 0.001; r.j('seat').s = home ? 0.001 : 1; if (u < 1) { man.y = 1.5 * (1 - ease(u / 0.16)); man.sy = u < 0.16 ? 1.12 : 1 - 0.24 * Math.exp(-(u - 0.16) * 9) * Math.cos((u - 0.16) * 20); }
      hm.ry = 0.34 * Math.sin(f.t * 0.37 + f.seed) * (1 - up) * (1 - d); hm.rx = d * 0.5 - up * 0.14 + 0.03 * Math.sin(f.t * 0.9); am.rx = -up * 0.62 + d * 0.1 + 0.012 * Math.sin(f.t * 0.9); am.y = 0.015 * Math.sin(f.t * 0.9); am.rz = (0.1 * (1 - up) - 0.3 * f.ant) * (1 - d) - 0.5 * d; r.data.heat = Math.max(r.data.heat, up);
      if (on(r, f, fx) && home) { r.at('eyes', _a); soft(fx, _a, 0.5 * K * (1 + 0.5 * up), A.c, (0.12 + 0.5 * f.night + 0.2 * up) * (1 - d), 0.3); const q = go < 0.5 ? (go - 0.1) / 0.15 : g.since < 0.5 ? g.since / 0.15 : -1; if (q > 0 && q < 1.4 && d < 0.5) { r.at('guard', _a); r.at('point', _b); _w.copy(_a).lerp(_b, clamp01(q)); _a.lerp(_b, clamp01(q - 0.4)); fx.ribbon(RB.BEAM, _a, _w, null, 0.02, 0.08, EDGE, 1, f.seed); } } // light runs up the edge of the blade
      glow(r, f, fx, 'lamp', A, 1.7, 0.8); if (t === 5) { lookUp(r, f, g); bridgeAnim(r, f, fx, g, f.road); crownAnim(r, f, fx, A); }
    };
  }
  // ---- War Drums
  const y0 = foot(b, v, R, A, { k: 1.14, steps: true }), H = 1.16, w = 2.12, d = 1.34, zc = -0.18, D = y0 + H + 0.58;
  b.at([0, 0, 0], () => {
    b.drop(1, () => { walls(b, w, H, d, y0, 0, zc, 0.84); walls(b, 1.3, H + 0.26, 0.56, y0, 0, d / 2 + zc); b.at([0, y0, d / 2 + zc + 0.3], () => door(b, t, 0.94, 1.3)); for (const s of [1, -1]) pane(b, s * 0.83, 0.42, y0, H, d, zc, 0.84, 0.25, 0.44); });
    b.drop(2, () => { skirt(b, y0 + H, 1.16, d / 2, 0.62, zc); b.box(BEAM, 2.0, 0.12, 1.16, 0, D - 0.02, zc, { b: 0.03 }); b.box(TIMBER, 1.9, 0.07, 1.06, 0, D + 0.08, zc, { b: 0.02 }); b.at([0, 0, 0.16], () => saddle(b, { y: y0 + H + 0.3, l: 0.62, d: 0.62, h: 0.86, over: 0.14, lean: 0.12, wall: 1 }), [0, -Math.PI / 2, 0]); });
    const F = D + 0.13; b.drop(3, () => b.at([-0.5, F, zc - 0.12], () => { for (const s of [1, -1]) { b.stick(BEAM, 0.15, [s * 0.7, 0, 0.3], [s * 0.78, 0.9, -0.1]); b.stick(BEAM, 0.15, [s * 0.7, 0, -0.45], [s * 0.78, 0.95, -0.02]); } b.at([0, 0.62, -0.18], () => drum(b, 0, 0.86, 0.78), [0.72, -0.14, 0.1]); }));
    b.drop(4, () => b.at([0.92, F, zc + 0.24], () => { b.cyl(BEAM, 0.42, 0.34, 0.34, 0, 0, 0, { seg: 8 }); b.at([0, 0.34, -0.08], () => drum(b, 1, 0.5, 0.56), [0.5, 0.35, 0]); })); b.drop(5, () => { for (const [x, h, i] of [[-1.16, 2.5, 0], [1.16, 1.9, 1]] as const) b.at([x, F - 0.1, zc - 0.5], () => mast(b, h, 0.045, () => flag(b, i, i ? 0.9 : 1.2, i ? 0.3 : 0.38)), [-0.08, 0, x * -0.06]); });
  }, undefined, K);
  b.anchor('boom', 0, (D + 0.9) * K, 0.6); if (t === 5) crown(b, A, R, { x: 0.1, y: 6.15, r: 0.56, n: 5, sy: 2.4, point: blade(b) }); else b.light = { anchor: 'sill', color: A.lamp, intensity: 5, radius: 6, night: 0.9 };
  return (r, f, fx) => {
    const g = great(r, f); breathe(r, f); swing(r, f, fx, K, g.up > 0 ? ease(g.up * 2) : g.since < 1.6 ? 1 : 0); fly(r, f); const roll = Math.max(f.event < 1.2 ? 1 - f.event / 1.2 : 0, g.up), q = f.spin * 1.15, h = beat(r, f, 0, q + (roll > 0 ? f.t * 3 * +(g.up > 0) : 0), 0.7 + 0.3 * roll), h2 = beat(r, f, 1, q * 2 + 0.5, 0.55 + 0.45 * roll);
    if (on(r, f, fx) && f.dis < 0.5) { const o = r.root.position, u = (q % 1) / 0.75; _a.set(o.x, o.y + 0.07, o.z); if (u < 1) fx.sprite(Q.RING, _a, (1.5 + u * 1.7) * K, A.c, (1 - u) * (0.5 + 0.5 * roll), 0, 0, 0.13 * (1 - u) + 0.03); for (const [n, k, e] of [[0, 1.0, h], [1, 0.6, h2]] as const) { r.at('skin' + n, _a); soft(fx, _a, k * 1.15 * K, INSIDE, f.night * (0.4 + 0.5 * e) + 0.12 * e * roll, 0.25); } } if (t === 5) { bridgeAnim(r, f, fx, g, f.road); crownAnim(r, f, fx, A); } // the drums are lit from inside
  };
};
const INSIDE = new THREE.Color('#ffc878'), _w = new THREE.Vector3();
/** a floor slab, w by d, with a thin gold line under its rim */
function slab4(b: Make, w: number, d: number, h: number, y: number, z: number): void { b.box(R.hi, w, h, d, 0, y, z, { b: 0.04 }); b.box(GOLD, w + 0.02, 0.04, d + 0.02, 0, y - 0.03, z, { edge: false }); }
/** the lower half of a roof all round a house: what the drums have left of it */
function skirt(b: Make, y: number, l: number, d: number, h: number, z: number): void {
  const ov = 0.36, P = (k: number): [number, number, number] => (k === 0 ? [l + ov, d + ov, -0.12] : k === 1 ? [l + 0.02, d - 0.02, h * 0.34] : [l * 0.82, d * 0.72, h]); glaze(b, { lo: DEEP, hi: '#7c9cff', k: 0.5, kh: 0.3 }, () => { for (let k = 0; k < 2; k++) { const [x0, z0, y0] = P(k), [x1, z1, y1] = P(k + 1); for (const s of [1, -1]) { { const e = Math.hypot(z0 - z1, y1 - y0); b.at([0, 0, z], () => b.at([0, y + y0, z0], () => b.ext(BLUE, [[-x0, 0], [x0, 0], [x1, e], [-x1, e]], 0.1, { b: 0.03 }), [-Math.atan2(z0 - z1, y1 - y0), 0, 0]), [0, s > 0 ? 0 : Math.PI, 0]); } { const e = Math.hypot(x0 - x1, y1 - y0); b.at([0, 0, z], () => b.at([0, y + y0, x0], () => b.ext(BLUE, [[-z0, 0], [z0, 0], [z1, e], [-z1, e]], 0.1, { b: 0.03 }), [-Math.atan2(x0 - x1, y1 - y0), 0, 0]), [0, s * Math.PI * 0.5, 0]); } } } });
  const [x0, z0, y0] = P(0); for (const s of [1, -1]) { b.stick(GOLD, 0.05, [-x0, y + y0, z + s * z0], [x0, y + y0, z + s * z0], { edge: false }); b.stick(GOLD, 0.05, [s * x0, y + y0, z - z0], [s * x0, y + y0, z + z0], { edge: false }); for (const q of [1, -1]) b.stick(R.hi, 0.11, [s * x0, y + y0 + 0.03, z + q * z0], [s * P(2)[0], y + h + 0.03, z + q * P(2)[1]]); }
}
/** light in the joints of a flat wall: it follows the courses, a step to the side and a step up, and runs out into short dead ends of unequal length */
function crack(b: Make, s: number): void { const S = lit(A.tip, 0.42, 0.55), l = (x0: number, y0: number, x1: number, y1: number): void => { b.stick(S, 0.03, [s * x0, y0, 0], [s * x1, y1, 0], { d: 0.05, edge: false }); }; l(0, 0, 0, 0.3); l(0, 0.3, 0.13, 0.31); l(0.13, 0.31, 0.13, 0.62); l(0.13, 0.62, -0.05, 0.63); l(-0.05, 0.63, -0.05, 1.0); l(0, 0.3, -0.12, 0.3); l(0.13, 0.46, 0.2, 0.46); l(-0.05, 0.84, 0.1, 0.85); }
function turnCrest(r: Rig, f: Frame): void { const c = r.j('crest'), d = droop(f), k = kick(Math.min(f.event, f.shot), 0.06, 0.4); c.ry = 0.95 * Math.sin(f.spin * 0.45 + f.seed) + TAU * ease(Math.min(f.event, f.shot) / 1.1); c.y = 0.07 * Math.sin(f.t * 1.5) - d * 0.45 + 0.4 * k; c.rz = d * 0.4; c.s = 1 + 0.12 * k; }
/** the horses of stone hear it first */
function lookUp(r: Rig, f: Frame, g: ReturnType<typeof great>): void { const k = g.up > 0 ? back(g.up * 2.2, 2) : g.since < 1.6 ? 1 - ease((g.since - 0.9) / 0.7) : 0, h = r.j('hh0'); h.rz = 0.42 * k + 0.03 * Math.sin(f.t * 0.8) - f.dis * 0.3; h.s = 1 + 0.12 * k; }
/** a thread of smoke from the chimney: somebody is at home */
function hearth(r: Rig, f: Frame, fx: TowerFx | null, k: number): void { if (!on(r, f, fx)) return; r.at('chim', _a); _b.set(_a.x + 0.35 + 0.1 * Math.sin(f.t * 0.7), _a.y + 1.1 * k, _a.z - 0.1); fx.ribbon(RB.SMOKE, _a, _b, null, 0.06 * k, 0.26 * k, COL.smoke, 1 - f.dis, f.seed * 0.3, 0.2); }
