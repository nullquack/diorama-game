/**
 * The lie of the land: coastline, ground height, decks and where everything stands. Pure maths, no three.js.
 * def.ts (gameplay) and art.ts (looks) both read from here, so what you see is what you walk on.
 */
import { clamp01, fbm2, noise2, ridge2, smax, smooth } from '@/core/math';
import { Path, type P2 } from '@/sim/path';
import { gridHeight, shapeGround } from '../helpers';
import type { Bounds, PathDef, PlotDef } from '../types';

export const BOUNDS: Bounds = { type: 'rect', hx: 30, hz: 26, r: 3 };
export const WATER_Y = 0;
export const LAMP = { x: 21.4, y: 9.01, z: -14.6 }; // the heart of the star: ROCK_Y + HEART of view/hearth/beacon.ts

/** Out of the old tunnel at the foot of the mountain, over the heather hill, round behind the harbour, along the crescent beach, up the causeway to the lighthouse door. */
export const ROAD: P2[] = [[-28.2, -21.4], [-26.7, -17.2], [-23.4, -13.9], [-17, -15.6], [-9.5, -15.4], [-6.6, -9.6], [-11.5, -5], [-18.2, -2.8], [-19.8, 2.4], [-14.5, 5.8], [-8, 8.2], [-2.6, 10.4], [1.7, 7.2], [3.4, 1], [7.4, -5], [13.4, -8.7], [19.2, -12.2]];
const MOUTH = 3;
export const paths: PathDef[] = [{ pts: ROAD, width: 3, gate: { s: MOUTH, style: 'tunnel', w: 2.9, h: 2.4, brisk: { to: 44, mul: 1.75 } } }];
export const roadPath = new Path(ROAD, 3);
/** everything along the road was laid out when it was 101.1 long and came in from the left; what lies beyond the hill moves with its length */
export const LATER = roadPath.length - 101.14;
/** road height by arc length: hill, down to the harbour, the low road (a little above its seaward shoulder, so it drains), up the causeway */
const PROFILE: P2[] = [[0, 2.55], [6, 2.55], [13, 2.8], ...([[21, 3.5], [30, 3.2], [40, 2.0], [50, 1.45], [60, 1.15], [68, 0.75], [74, 0.52], [88, 0.52], [94, 1.2], [99, 2.5], [104, 3.7]] as P2[]).map(([s, y]): P2 => [s + LATER, y])];
/** arc length of the stretch the spring tide washes over */
export const LOW_ROAD = { from: 71 + LATER, to: 91 + LATER };

/** Waterline of the mainland and the lighthouse rock, clockwise from the back edge. */
const COAST: P2[] = [
  [9.3, -31], [9.8, -23], [10.6, -18.6], [12.6, -14.6],                                           // the gully
  [14.6, -18.4], [17.2, -21.6], [21, -22.8], [25.4, -21.4], [27.4, -17], [27, -12], [25, -7.8], [21.6, -5.2], [17.4, -5.4],   // lighthouse rock
  [13.8, -4.6], [10.6, -2.0], [9.0, 1.6], [8.0, 6.0], [6.0, 9.6], [3.4, 12.6], [1.8, 15.6], [-1.2, 18.4], [-4.6, 19.2],     // crescent beach and the spit
  [-7.6, 17.6], [-9.2, 14.8], [-12.4, 13.4], [-17.2, 13.0], [-21.2, 10.6], [-23.6, 6.6], [-26.2, 4.6], [-27.6, 8], [-28.2, 15], [-28.6, 21], [-34, 24],   // harbour
  [-36, -31],
];
/** the sandy part of the coast: distance to this line decides beach or rock */
const SAND: P2[] = [[11.6, -3.4], [9.4, 0.4], [8.4, 4.6], [6.6, 8.6], [4.0, 11.8]];

const smoothLoop = (p: P2[]): P2[] => { const o: P2[] = [], n = p.length; for (let i = 0; i < n; i++) { const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n], d = p[(i + 2) % n]; for (let k = 0; k < 6; k++) { const t = k / 6, u = t * t, v = u * t; o.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * u + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * v)) as P2); } } return o; };
const COASTLINE = smoothLoop(COAST);
const segD = (x: number, z: number, a: P2, b: P2): number => { const bx = b[0] - a[0], bz = b[1] - a[1], t = clamp01(((x - a[0]) * bx + (z - a[1]) * bz) / (bx * bx + bz * bz || 1e-6)); return Math.hypot(x - a[0] - bx * t, z - a[1] - bz * t); };
const lineD = (x: number, z: number, l: P2[]): number => { let d = 1e9; for (let i = 0; i < l.length - 1; i++) d = Math.min(d, segD(x, z, l[i], l[i + 1])); return d; };
/** signed distance to the waterline, + inland */
export function inland(x: number, z: number): number { let d = 1e9, s = -1; const c = COASTLINE, n = c.length; for (let i = 0, j = n - 1; i < n; j = i++) { d = Math.min(d, segD(x, z, c[j], c[i])); if (c[i][1] > z !== c[j][1] > z && x < ((c[j][0] - c[i][0]) * (z - c[i][1])) / (c[j][1] - c[i][1]) + c[i][0]) s = -s; } return d * s; }
/** points along the waterline every `step` units with the outward (seaward) normal */
export function coastPoints(step: number): { x: number; z: number; nx: number; nz: number }[] { const o: { x: number; z: number; nx: number; nz: number }[] = [], c = COASTLINE; let acc = 0; for (let i = 0; i < c.length; i++) { const a = c[i], b = c[(i + 1) % c.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; for (; acc < l; acc += step) { const t = acc / l; o.push({ x: a[0] + dx * t, z: a[1] + dz * t, nx: dz / l, nz: -dx / l }); } acc -= l; } const s = inland(o[9].x + o[9].nx * 0.2, o[9].z + o[9].nz * 0.2) > 0 ? -1 : 1; if (s < 0) for (const q of o) { q.nx = -q.nx; q.nz = -q.nz; } return o; }
/** 0 rock … 1 sand */
export const sandy = (x: number, z: number): number => 1 - smooth(4.2, 7.5, lineD(x, z, SAND));

/** the flat-topped skerry in the surf: a plot with a view */
export const HOLM = { x: 8.5, z: 4.4 };
/** breakwater, from the spit to the harbour light */
export const MOLE: [P2, P2] = [[-3.6, 18.6], [-9.6, 23.2]];
export const plots: PlotDef[] = [
  // on the hill
  { x: -23, z: -8, kind: 'std' }, { x: -21.8, z: -18.8, kind: 'std', bonus: 'high' }, { x: -12.7, z: -10.9, kind: 'std' }, { x: -2.2, z: -12.6, kind: 'std' }, { x: -6.6, z: -3.4, kind: 'std' },
  // round the harbour
  { x: -14.9, z: 1.2, kind: 'std' }, { x: -8.8, z: 3.2, kind: 'std' }, { x: -24, z: 1.6, kind: 'std' }, { x: -17.2, z: 10, kind: 'std' }, { x: -9.9, z: 12.2, kind: 'std' },
  // above the beach
  { x: -1.9, z: 4.6, kind: 'std' }, { x: -0.4, z: -2.2, kind: 'std' }, { x: HOLM.x, z: HOLM.z, kind: 'std', bonus: 'high' },
  // under the lighthouse
  { x: 4.4, z: -9, kind: 'std' }, { x: 16.4, z: -14.6, kind: 'std' }, { x: 20.6, z: -7.7, kind: 'std', bonus: 'high' },
  ...[15.5, 44.5 + LATER, 80 + LATER].map((s): PlotDef => { const q = roadPath.at(s); return { x: q.x, z: q.z, rot: Math.atan2(q.tx, q.tz), kind: 'path' }; }),
];

/** Placement of the built things. Shared by colliders and models; rot = yaw, front (door/gable) along local +Z, hx/hz = half sizes. */
export interface Place { x: number; z: number; rot: number; hx: number; hz: number }
export const ROCK_Y = 3.85;
export const PLACES = {
  lighthouse: { x: LAMP.x, z: LAMP.z, r: 2.25, rot: -0.742 },
  keeper: { x: 24.9, z: -11.4, rot: -0.5, hx: 1.25, hz: 1.6 },
  rorbuer: [{ x: -25.95, z: 8.7, rot: Math.PI / 2 + 0.03, hx: 1.6, hz: 2.2 }, { x: -26.1, z: 14.3, rot: Math.PI / 2 - 0.05, hx: 1.6, hz: 2.2 }, { x: -25.9, z: 19.9, rot: Math.PI / 2 + 0.04, hx: 1.6, hz: 2.2 }],
  naust: { x: -5.4, z: 15.5, rot: -Math.PI / 2 + 0.25, hx: 1.6, hz: 2.2 },
  house: { x: 1.4, z: -20.2, rot: Math.PI / 2 - 0.12, hx: 1.75, hz: 2.6 },
  barn: { x: -4.9, z: -20.4, rot: Math.PI / 2 - 0.3, hx: 1.5, hz: 1.7 },
  racks: [{ x: 5.6, z: -14.6, rot: 0.25, hx: 2.5, hz: 0.85 }, { x: 0.5, z: 14.9, rot: 0.85, hx: 1.7, hz: 0.85 }],
};
/** the dormer on the middle cabin, where the moths live: middle of its opening in world space, and the way it faces (over the harbour, to the audience) */
const CABIN = PLACES.rorbuer[1], DS = Math.sin(CABIN.rot), DC = Math.cos(CABIN.rot); export const LOFT = { sx: -DC, sz: DS, x: CABIN.x - 1.15 * DC + 0.75 * DS, z: CABIN.z + 1.15 * DS + 0.75 * DC, y: 4.28, w: 1.3, h: 1.15 };
/** building sites are levelled to the height of their middle */
const PADS: { x: number; z: number; r: number; y?: number }[] = [
  { x: PLACES.lighthouse.x, z: PLACES.lighthouse.z, r: 2.7, y: ROCK_Y }, { x: PLACES.keeper.x, z: PLACES.keeper.z, r: 2.0, y: 3.3 },
  { x: PLACES.naust.x, z: PLACES.naust.z, r: 2.5, y: 0.75 }, { x: PLACES.house.x, z: PLACES.house.z, r: 3.1 }, { x: PLACES.barn.x, z: PLACES.barn.z, r: 2.3 }, ...PLACES.racks.map((r) => ({ x: r.x, z: r.z, r: 1.7 })),
];
const bump = (x: number, z: number, cx: number, cz: number, r: number): number => { const d = ((x - cx) ** 2 + (z - cz) ** 2) / (r * r); return Math.exp(-d * 1.6); };
/** the ground as geology made it, before people came with roads */
function terrain(x: number, z: number): number {
  const d = inland(x, z) + (noise2(x * 0.7, z * 0.7) - 0.5) * 1.1 * (1 - sandy(x, z)), s = sandy(x, z), n = fbm2(x * 0.11, z * 0.11, 4);
  // sand: long shallow slope, then a dune bank
  const sand = d > 0 ? 0.085 * d + 1.05 * smooth(4.4, 9, d) : -3.0 * (1 - Math.exp(d * 0.085)) + fbm2(x * 0.3, z * 0.3, 2) * 0.12 * smooth(0, -3, d);
  // rock: bites at the waterline, rolls inland
  const rock = d > 0 ? 1.25 * (1 - Math.exp(-d * 1.1)) + 0.06 * Math.min(d, 9) : -2.9 * (1 - Math.exp(d * 0.42)) - 0.02 * Math.min(12, -d);
  let h = rock + (sand - rock) * s;
  const land = smooth(0.2, 5, d);
  h += land * (n * 0.45 + 0.35);
  h += land * (2.5 * bump(x, z, -16, -15.5, 10) + 1.0 * bump(x, z, -21.9, -19.6, 3.6) + 1.1 * bump(x, z, 1, -18, 9));
  // Lofoten in the back row: one sharp peak, a shoulder, a long tail
  const back = smooth(-18.4, -25, z + noise2(x * 0.35, 4.2) * 2.2) * smooth(9, 3, x) * (1 - 0.55 * smooth(-6, 2, x));
  h += 1.6 * bump(x, z, -28.6, -22.8, 3.4);   // the shoulder the tunnel runs into
  const peak = 9.2 * Math.exp(-((Math.abs(x + 14) / 5.4) ** 1.5)) + 6.6 * Math.exp(-((Math.abs(x + 26.5) / 4.6) ** 1.5)) + 3.4 * Math.exp(-(((x + 5.5) / 3.6) ** 2));
  h += back * peak * (0.5 + 0.8 * ridge2(x * 0.17 + 3, z * 0.17, 4));
  // the lighthouse rock
  const isle = smooth(7.2, 3.2, Math.hypot(x - 21.4, (z + 14.4) * 1.05)) * smooth(-0.3, 1.9, d); h += Math.max(0, 3.85 + n * 0.3 - h) * isle;
  h += 0.9 * bump(x, z, 20.6, -7.7, 2.6) * smooth(0, 1.5, d);
  // the breakwater: a rubble mound that keeps the harbour quiet
  h = smax(h, 0.95 - 1.15 * Math.max(0, segD(x, z, MOLE[0], MOLE[1]) + (noise2(x * 1.7, z * 1.7) - 0.5) * 0.5 - 0.75), 0.2);
  // the holm: a table of rock in the swash zone
  const q = Math.hypot(x - HOLM.x, z - HOLM.z) + (noise2(x * 1.3 + 7, z * 1.3) - 0.5) * 0.7; h = smax(h, 1.15 - 4.2 * smooth(1.85, 3.2, q), 0.16);
  return h;
}
/** terrain plus levelled building sites */
const padY = PADS.map((p) => p.y ?? terrain(p.x, p.z));
const levelled = (x: number, z: number): number => { let h = terrain(x, z); PADS.forEach((p, i) => { const d = Math.hypot(x - p.x, z - p.z); if (d < p.r + 1.5) h += (padY[i] - h) * smooth(p.r + 1.5, p.r, d); }); return h; };
const roadHeight = (s: number): number => { let i = 0; while (i < PROFILE.length - 2 && PROFILE[i + 1][0] < s) i++; const [a, u] = PROFILE[i], [b, v] = PROFILE[i + 1]; return u + (v - u) * clamp01((s - a) / (b - a)); };
/** the ground without decks: what the terrain mesh and the sea bed show */
const FROM = MOUTH - 0.8, daylight: PathDef = { width: 3, pts: Array.from({ length: Math.ceil((roadPath.length - FROM) / 2) + 1 }, (_, i): P2 => { const q = roadPath.at(Math.min(roadPath.length, FROM + i * 2)); return [q.x, q.z]; }) };   // only the road one sees is cut into the hill
export const ground = gridHeight(shapeGround(levelled, [daylight], plots, { profile: (_p, s) => roadHeight(s + FROM), shoulder: 1.9 }), 34, 30);

/** Things to walk on that are not ground. rot in rad, half sizes hx (local x) and hz (local z). */
export interface Deck { id: string; x: number; z: number; hx: number; hz: number; rot: number; y: number }
export const DECKS: Deck[] = [
  { id: 'jetty', x: -14.2, z: 16.9, hx: 0.95, hz: 4.6, rot: 0, y: 0.95 },                 // long jetty straight out from the quay
  { id: 'head', x: -15.4, z: 21.9, hx: 2.15, hz: 1.0, rot: 0, y: 0.95 },                  // turned to the left, so the smack can lie alongside
  { id: 'walk', x: -23.4, z: 13.6, hx: 0.9, hz: 8.4, rot: 0, y: 0.95 },                   // boardwalk along the rorbuer
];
export const onDeck = (k: Deck, x: number, z: number, pad = 0): boolean => { const s = Math.sin(k.rot), c = Math.cos(k.rot), dx = x - k.x, dz = z - k.z; return Math.abs(dx * c - dz * s) <= k.hx + pad && Math.abs(dx * s + dz * c) <= k.hz + pad; };
/** inside the tunnel the floor stays level, whatever the mountain does above it */
const M0 = roadPath.at(MOUTH), inTunnel = (x: number, z: number): boolean => { const dx = x - M0.x, dz = z - M0.z, d = dx * M0.tx + dz * M0.tz; return d < 0 && d > -5 && Math.abs(dx * M0.tz - dz * M0.tx) < 1.7; };
export function height(x: number, z: number): number { if (z < -16 && x < -22 && inTunnel(x, z)) return roadHeight(MOUTH); let h = ground(x, z); for (const k of DECKS) if (onDeck(k, x, z)) h = Math.max(h, k.y); return h; }
/** deep water, cliffs and the mountain */
export function blocked(x: number, z: number): boolean {
  if (Math.abs(x) > 29.3 || Math.abs(z) > 25.3) return true;
  const h = height(x, z); if (h < WATER_Y - 0.6) return true; if (h < 2) return false;
  const e = 0.4; return Math.hypot(ground(x + e, z) - ground(x - e, z), ground(x, z + e) - ground(x, z - e)) / (2 * e) > 1.15;
}
