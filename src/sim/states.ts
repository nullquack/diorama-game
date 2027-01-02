/**
 * What can be done to a monster beside hurting it: held, lifted, brought down, lured, turned, blinded, put back, hunted. Everybody goes through here; nobody sets slowT or kb to get the same effect.
 * The rules that hold for all of them are heroes.md 2.2: one falling series, bosses only slowed, and no ability ever brings a monster nearer the Hearth than it would have come by itself.
 */
import { clamp, lerpAngle, wrapAngle } from '@/core/math';
import { letGo, SABOTEUR } from './enemies';
import { memory } from './memory';
import { inBounds, slide } from './move';
import { releaseTower } from './towers';
import { EF, TICK, type Mob, type TowerX, type World } from './world';
import type { HitSrc } from './types';

/** heroes.md 2.2, one place for the numbers. `slow`: the pace a boss keeps where others are held, lured or turned. */
export const STATE = {
  /** the falling series, and for how long after the last one it counts */ falls: 0.62, lasts: 6, least: 0.12,
  slow: { root: 0.6, lure: 0.8, turn: 0.7 },
  /** how high a throw goes; how high a flyer hangs that has been brought down, and how long after a throw */ top: 2.4, low: 0.3, hauled: 1.2,
  /** a boss is thrown: stunned so long, and so much more of the blow */ bossStun: 0.25, bossBlow: 1.5,
  /** a boss in the dust: so long at most, and then not again before */ bossDown: 2, bossRest: 12,
  lure: 0.7, deaf: 8, bossTricks: 1.5,
  /** put back further than this by one cast: only this share for so long */ far: 4, share: 0.35, tired: 6, boss: 0.25,
  /** everything that makes it take more: half of every one but the largest, and never over */ others: 0.5, cap: 0.8, bossCap: 0.5,
} as const;

/** What a throw does when it ends. */
export interface Throw { by?: number; src?: HitSrc; ap?: number; /** stuns those who stand where it lands */ stun?: number; /** instead of hurting whoever stands where it lands */ onLand?: (m: Mob) => void }
interface More { of: string; k: number; t: number }
const mem = memory(() => ({
  // lifted: since when, how long, from how high, whether it is still to land, and what then
  up: false, t0: 0, dur: 0, from: 0, dmg: 0, r: 0, how: {} as Throw, deal: null as World['deal'] | null,
  // down: how fast it goes on, where on its road it was, and since when
  pace: 0.4, ds: 0, d0: 0,
  // lured: on its way there or back, where it left and what it was doing, how long it has not got any further
  away: false, back: false, s: 0, lane: 0, mode: 'road' as Mob['mode'], stuck: 0,
  // put back: what is still to go, the cast that did it, and whether that one still goes the whole way
  left: 0, cast: null as object | null, castT: -9, whole: true,
  // and if it is off its road: straight to this place, and if `ts` is not -1, on from there along its road
  to: false, tx: 0, tz: 0, ts: -1,
  blindOf: null as object | null, blindAt: -9, halt: 1, more: [] as More[],
}));

/** Nobody can touch these. */
const closed = (w: World, m: Mob): boolean => m.dead || w.safe(m) || m.burrow > 0;
/** Held, lifted, down, turned, lured: each new one within six seconds lasts ×.62, and it shares that with stunned, frozen and asleep. Seconds that are left of `dur`, 0 = refused. */
function series(w: World, m: Mob, dur: number): number { const t = w.time; if (t > m.ccT) m.ccN = 0; const d = dur * m.cc * STATE.falls ** m.ccN; if (d < STATE.least) return 0; m.ccN++; m.ccT = t + d + STATE.lasts; return d; }
/** A boss at exactly this pace: w.slow weakens what it is given by the monster's own toughness, so that is undone first. */
function pace(w: World, m: Mob, mul: number, dur: number): void { w.slow(m, Math.max(0, 1 - (1 - mul) / (0.25 + 0.75 * m.cc)), dur); }

/** Seconds it will hold, 0 = refused. It can still bite, throw and heal. `boss`: what a boss gets in place of it, a pace and for how long. */
export function root(w: World, m: Mob, dur: number, boss?: { mul: number; dur: number }): number {
  if (closed(w, m)) return 0; if (m.boss) { pace(w, m, boss?.mul ?? STATE.slow.root, boss?.dur ?? dur); return 0; }
  const d = series(w, m, dur); if (!d) return 0; m.rootT = Math.max(m.rootT, w.time + d); m.roll = 0; if (!m.e.held) m.e.held = 1; return d;
}
/** Thrown up in an arc; lands with damage, and so do those within r of the place. Whoever is up already gets this blow on top and stays up longer, by less each time. A boss stays where it is: false. */
export function lift(w: World, m: Mob, dur: number, dmg: number, r: number, how: Throw = {}): boolean {
  if (closed(w, m)) return false; const t = w.time, e = m.e, q = mem(m);
  if (m.boss) { w.stun(m, STATE.bossStun, 'stun'); if (dmg > 0) w.damage(m, dmg * STATE.bossBlow, how.src ?? 'blade', how.by ?? -1, how.ap ?? 0); return false; }
  if (q.up) {   // once more, from where it hangs: over the top again if it was coming down. The time it gets for it falls like every other
    q.dmg += dmg; q.r = Math.max(q.r, r); q.how = { ...q.how, ...how }; const more = series(w, m, dur); if (!more) return true; const left = m.liftT - t + more, k = 0.5 - 0.5 * Math.sqrt(Math.max(0, 1 - clamp((e.alt - Math.min(q.from, STATE.low)) / STATE.top, 0, 1)));
    q.dur = left / (1 - k); q.t0 = t - k * q.dur; q.from = Math.min(q.from, STATE.low); m.liftT = t + left; m.ccT = Math.max(m.ccT, m.liftT + STATE.lasts); return true;
  }
  const d = series(w, m, dur); if (!d) return false; if (m.air || m.mode === 'raid') letGo(w, m); m.held = null; m.block = -1; m.roll = 0; if (e.act) { e.act = ''; if (m.phase) { m.phase = 0; m.ab = Math.max(m.ab, 3); } }
  q.up = true; q.t0 = t; q.dur = d; q.from = e.alt; q.dmg = dmg; q.r = r; q.how = how; q.deal = w.deal; m.liftT = t + d; m.downT = -1; e.held = 2; e.flags |= EF.LOW; w.emit({ e: 'burst', kind: 'liftoff', x: e.x, z: e.z, r: m.r, dir: e.dir, by: how.by ?? -1 }); return true;
}
/** It comes down. A flyer stays there for a moment. */
function land(w: World, m: Mob): void {
  const q = mem(m), e = m.e, { by = -1, src = 'blade', ap = 0, stun = 0, onLand } = q.how; q.up = false; e.held = 0; e.alt = m.air ? STATE.low : 0; if (m.air) { m.downT = w.time + STATE.hauled; q.pace = 0.4; q.ds = e.s; q.d0 = w.time; if (m.mode === 'road') m.mode = 'return'; }
  w.emit({ e: 'burst', kind: 'landing', x: e.x, z: e.z, r: Math.max(m.r, q.r), dir: e.dir, by });
  w.with(q.deal ?? w.deal, () => {
    if (q.r > 0) for (const o of [...w.query(e.x, e.z, q.r, 3)]) { if (o === m || o.e.held === 2 || w.isAir(o)) continue; if (onLand) { onLand(o); continue; } if (stun) w.stun(o, stun, 'stun'); if (q.dmg > 0) w.damage(o, q.dmg, src, by, ap); }
    if (q.dmg > 0) w.damage(m, q.dmg, src, by, ap);
  }); q.deal = null; q.how = {};
}
/** A flyer close to the ground, where everybody reaches it. It goes straight on toward the Hearth at this share of its speed and lets go of whatever it sits on. `most`: how long a boss can be kept there. */
export function bringDown(w: World, m: Mob, dur: number, go = 0.4, most: number = STATE.bossDown): boolean {
  const t = w.time; if (closed(w, m) || !m.air || t < m.downImm) return false; const d = m.boss ? Math.min(most, dur) : series(w, m, dur); if (!d) return false; const q = mem(m); letGo(w, m); if (m.e.act === 'dive') m.e.act = '';
  if (m.downT <= t) { q.ds = m.e.s; q.d0 = t; q.pace = go; } else q.pace = Math.min(q.pace, go); m.downT = Math.max(m.downT, t + d); if (m.boss) m.downImm = m.downT + STATE.bossRest; if (m.mode === 'road') m.mode = 'return'; if (!m.e.held) m.e.held = 3; return true;
}
/** Leaves the road for this point, stands there, and walks back afterwards to where it left. A boss is only slowed by it: false. */
export function lure(w: World, m: Mob, x: number, z: number, dur: number): boolean {
  const t = w.time; if (closed(w, m) || t < m.deafT || m.turn > 0) return false; if (m.boss) { pace(w, m, STATE.slow.lure, dur); m.deafT = t + dur + STATE.deaf; return false; }
  const d = series(w, m, dur); if (!d) return false; const q = mem(m), e = m.e; if (m.mode === 'raid' || m.seat) letGo(w, m);
  if (!q.away) { q.away = true; q.s = m.mode === 'return' ? Math.min(e.s, m.path.nearest(e.x, e.z).s) : e.s; q.lane = e.lane; q.mode = m.mode === 'return' ? 'road' : m.mode; } q.back = q.to = false; q.left = 0; q.stuck = 0; m.mode = 'return'; m.held = null; m.block = -1; m.roll = 0; if (e.act === 'chew') e.act = '';
  m.lx = x; m.lz = z; m.lureT = t + d; m.deafT = m.lureT + STATE.deaf; if (!e.held) e.held = 4; return true;
}
/** Walks back the way it came. A boss is only slowed: false. */
export function turn(w: World, m: Mob, dur: number): boolean {
  const t = w.time; if (closed(w, m)) return false; if (m.boss) { pace(w, m, STATE.slow.turn, dur); return false; } if (m.mode !== 'road' || t < m.confImm) return false;
  const d = series(w, m, dur); if (!d) return false; m.confT = t + d; m.confImm = t + d + 6.5; return true;
}
/** Cannot throw, jam, steal, heal, shield, call or dig. A boss only has to wait a little longer before its next trick, once for each cast. */
export function blind(w: World, m: Mob, dur: number): void {
  if (closed(w, m)) return; const t = w.time; if (m.boss) { const q = mem(m), of = w.deal.great; if (of ? q.blindOf === of : t - q.blindAt < STATE.bossTricks) return; q.blindOf = of; q.blindAt = t; m.ab += STATE.bossTricks; m.ab2 += STATE.bossTricks; return; }
  m.blindT = Math.max(m.blindT, t + dur); m.e.flags |= EF.BLINDED; if (m.mode === 'raid') drop(w, m);
}
/** Lets go of everything but what it has in its bag. */
function drop(w: World, m: Mob): void { const bag = m.bag; m.bag = 0; letGo(w, m); m.bag = bag; }
/** Where one stood at some moment: on the ground, and how far along its road. */
export interface Stood { x: number; z: number; s: number }
/**
 * Back along its road, never further than the mouth of its gate. Returns how far it is really moved. share: of the distance, for bosses and for heavy ones. Whoever runs home with the loot is not helped along.
 * was: only for one that is off its road (after coins, on its way to a tower, brought down). The place it stood at: it goes straight there and not a step past it. 'road': it lets go of everything and is on its road again, `dist` further out than where it had left it. Without it, it is pushed the way it has come from, to the edge of the island at most.
 */
export function putBack(w: World, m: Mob, dist: number, share?: { boss?: number; heavy?: number }, was?: Stood | 'road'): number {
  if (m.dead || w.safe(m) || !(dist > 0) || m.mode === 'flee' || m.turn > 0) return 0; const q = mem(m), t = w.time, of = w.deal.great;
  if (of ? q.cast !== of : q.cast || t - q.castT > 0.5) { q.cast = of; m.moved = 0; q.whole = t >= m.movedT; } q.castT = t;
  let d = dist * (m.boss ? share?.boss ?? STATE.boss : m.d.cost > 8 ? share?.heavy ?? 1 : 1) * (q.whole ? 1 : STATE.share);
  if (q.away) { const s = q.mode === 'flee' ? q.s : Math.max(m.path.gate + m.r, q.s - d); d = q.s - s; q.s = s; }   // it comes back to the road further out
  else if (was && (m.mode === 'raid' || m.mode === 'return' || m.downT > t)) d = aside(w, m, d, was);
  else if (m.downT > t && !q.up) { const s = Math.max(m.path.gate + m.r, q.ds - d); d = q.ds - s; q.ds = s; q.left += d; }
  else { d = Math.min(d, Math.max(0, m.e.s - q.left - (m.path.gate + m.r + 0.05))); q.left += d; m.held = null; m.block = -1; }
  m.moved += d; if (m.moved > STATE.far && q.whole) m.movedT = t + STATE.tired; return Math.max(0, d);
}
/** Off its road, and put back: says where to, and returns how far that is. */
function aside(w: World, m: Mob, d: number, was: Stood | 'road'): number {
  const e = m.e, q = mem(m), down = m.downT > w.time; if (q.to && q.ts >= 0 && was !== 'road') return 0; /* it is starting over already */ if (was === 'road') {
    const from = down ? q.ds : e.s, s = Math.max(m.path.gate + m.r + 0.05, from - d); if (s >= from) return 0; const p = m.path.at(s, clamp(e.lane, -0.8, 0.8), ps); drop(w, m); q.ts = s; q.tx = p.x; q.tz = p.z; d = from - s;
  } else {
    const dx = was.x - e.x, dz = was.z - e.z, l = Math.hypot(dx, dz); if (l < 0.01) return 0; if (d >= l) { d = l; e.s = Math.min(e.s, was.s); } q.ts = -1; q.tx = e.x + (dx * d) / l; q.tz = e.z + (dz * d) / l; if (down) q.ds = Math.max(m.path.gate + m.r, q.ds - d);
    if (m.seat && e.act === 'jam' && (m.seat.t.x - q.tx) ** 2 + (m.seat.t.z - q.tz) ** 2 > SEATED ** 2) { e.act = ''; releaseTower(w, m.seat); }   // it has to get there once more
  }
  if (m.mode === 'lamp') m.mode = 'return'; q.to = true; q.left = Math.hypot(q.tx - e.x, q.tz - e.z); return d;
}
/** whoever sits on a tower is no further from its middle than this */ const SEATED = 1.2;
/** Takes more from everybody, by k, in the name of `by`, and is always seen. Of two hunters the stronger counts. */
export function hunt(w: World, m: Mob, by: number, k: number, dur: number): void { const t = w.time; if (closed(w, m) || (m.huntT > t && m.huntBy !== by && m.huntK > k)) return; m.huntT = t + dur; m.huntBy = by; m.huntK = k; m.e.flags |= EF.HUNTED; }
/** The hunter has found somebody else. */
export function forget(w: World, m: Mob, by: number): void { if (m.huntBy === by && m.huntT > w.time) m.huntT = w.time; }
/** Takes more from everybody, by k, for a reason that has no field of its own: the thread, the dark, up in the air, a curse. One of each name. */
export function weaken(w: World, m: Mob, of: string, k: number, dur: number): void { const L = mem(m).more, t = w.time + dur; for (const q of L) if (q.of === of) { if (q.t <= w.time || k >= q.k) { q.k = k; q.t = t; } return; } L.push({ of, k, t }); }
/** Its armour turns brittle: it takes more, by k, from everybody. The larger counts as long as it lasts. */
export function brittle(w: World, m: Mob, k: number, dur: number): void { const t = w.time; m.brittle = Math.max(m.brittleT > t ? m.brittle : 0, k); m.brittleT = t + dur; }
/** One number for everything that makes a monster take more: the largest in full, half of each of the others, and never over ×1.8, on a boss ×1.5. Nobody else multiplies damage for a state of the monster. */
export function taken(w: World, m: Mob): number {
  const t = w.time; let top = 0, sum = 0; if (m.brittleT > t) { sum += m.brittle; top = m.brittle; } if (m.huntT > t) { sum += m.huntK; if (m.huntK > top) top = m.huntK; }
  const q = mem(m); for (const o of q.more) if (o.t > t) { sum += o.k; if (o.k > top) top = o.k; } if (!sum) return 1; const roof = m.boss ? STATE.bossCap : STATE.cap;
  return 1 + Math.min(roof, top + (sum - top) * STATE.others);
}
/** At most this share of its speed in the next tick: a line on the ground, a wall. Called again every tick for as long as it holds. */
export function halt(m: Mob, mul: number): void { const q = mem(m); if (mul < q.halt) q.halt = mul; }

/** How high it hangs: in an arc while it is thrown, and a flyer that was brought down is pulled to the ground faster than it could dive. updateMobs leaves the first alone and holds the second there. */
function hang(w: World, m: Mob): void {
  const q = mem(m), e = m.e; if (!q.up) { e.alt = Math.max(STATE.low, e.alt - 9 * TICK); return; }
  const k = clamp((w.time - q.t0) / q.dur, 0, 1), end = m.air ? STATE.low : 0; e.alt = q.from + (end - q.from) * k + STATE.top * 4 * k * (1 - k);
}
const ps = { x: 0, z: 0, tx: 0, tz: 0 };
/** One step toward the place it is put back to, across everything: it has been there before. */
function haul(w: World, m: Mob): void {
  const q = mem(m), e = m.e, d = shove(q), dx = q.tx - e.x, dz = q.tz - e.z, l = Math.hypot(dx, dz); if (q.left > 0 && l > d) { e.x += (dx * d) / l; e.z += (dz * d) / l; return; } q.to = false; q.left = 0; e.x = q.tx; e.z = q.tz; m.stings = 0;
  if (q.ts >= 0) { m.mode = 'road'; e.s = q.ts; e.lane = m.laneT = clamp(e.lane, -0.8, 0.8); m.block = -1; if (m.downT > w.time) { q.ds = q.ts; q.d0 = w.time; } }
}
function face(m: Mob, dx: number, dz: number): void { m.e.dir = wrapAngle(lerpAngle(m.e.dir, Math.atan2(dx, dz), Math.min(1, TICK * 9))); }
/** One step of what is still to be put back, fast at first; units. */
function shove(q: { left: number }): number { const d = Math.min(q.left, Math.max(6, q.left * 8) * TICK); q.left = q.left - d < 1e-4 ? 0 : q.left - d; return d; }

/** Nothing can settle on this tower now: a Warden sees to it. */
const shut = (w: World, x: TowerX): boolean => x.free > w.time || (x.line !== null && x.line.t > w.time);
/** Off the tower it sits on, and it does not look for another for a while. */
function shakeOff(w: World, m: Mob): void { letGo(w, m); m.leash = SABOTEUR.rest; }
/** Works again, whatever it was: whoever sits on it has to get off first, or it would be stuck again in the next tick. For every ability that says it shakes towers loose. */
export function shakeLoose(w: World, x: TowerX): void { for (const m of w.mobs) if (!m.dead && m.seat === x && m.e.act === 'jam') shakeOff(w, m); if (x.t.jam) releaseTower(w, x); x.t.disabledT = 0; }

/** Called by enemies.ts before its own steps: the speed to walk at, or null when the state moves it itself (lifted, lured, down). */
export function stepStates(w: World, m: Mob, speed: number): number | null {
  const t = w.time, e = m.e, q = mem(m), cap = q.halt; q.halt = 1; if (m.seat && e.act === 'jam' && shut(w, m.seat)) shakeOff(w, m); if (cap < 1) speed = Math.min(speed, m.base * cap);
  if (q.up) { if (m.liftT > t) { e.held = 2; m.held = null; hang(w, m); if (q.to) haul(w, m); else if (q.left > 0 && !(m.air && m.mode === 'lamp')) { e.s -= shove(q); if (m.mode === 'road' || m.mode === 'lamp') { m.mode = 'road'; const p = m.path.at(e.s, e.lane, ps); e.x = p.x; e.z = p.z; } } return null; } land(w, m); if (m.dead) return null; }
  const rooted = m.rootT > t; if (rooted) { speed = 0; if (m.d.id === 'woodworm' || m.d.id === 'pillbug') m.ab = Math.max(m.ab, 0.1); }   // neither digs nor rolls
  if (q.away) { e.held = rooted ? 1 : m.lureT > t ? 4 : 0; return stray(w, m, speed), null; }
  if (q.to) { if (m.downT > t) { e.held = rooted ? 1 : 3; hang(w, m); } else e.held = rooted ? 1 : 0; haul(w, m); return null; }
  if (m.downT > t) return sink(w, m, speed, rooted);
  if (rooted) e.held = 1; else if (e.held && e.held < 5) e.held = 0;
  if (q.left > 0) { if (m.mode === 'flee') q.left = 0; else if (m.mode === 'road' || m.mode === 'lamp') { m.held = null; m.push += shove(q) / TICK; return 0; } else { if (!inBounds(w.def, e.x, e.z, 0)) q.left = 0; m.push += shove(q) / TICK / 0.6; return 0; } }
  return speed;
}
/** Down in the dust: straight toward the Hearth, but never further along its flyway than it would have come up there. */
function sink(w: World, m: Mob, speed: number, rooted: boolean): number | null {
  const e = m.e, q = mem(m), dx = w.lampX - e.x, dz = w.lampZ - e.z, d = Math.hypot(dx, dz) || 1e-3; e.held = rooted ? 1 : 3; hang(w, m);
  if (q.left > 0) { const s = shove(q); if (!inBounds(w.def, e.x, e.z, 0)) { q.left = 0; return null; } e.x -= (dx / d) * s; e.z -= (dz / d) * s; e.s = m.path.nearest(e.x, e.z).s; return null; }
  if (m.mode === 'lamp') return speed * q.pace; if (m.mode === 'return' && m.path.length - e.s < 3 && d < 4) { m.mode = 'road'; return speed * q.pace; } if (m.mode === 'road') return speed * q.pace;
  if ((w.state.tick + e.id) % 6 === 0) e.s = m.path.nearest(e.x, e.z).s; if (e.s > q.ds + m.base * (w.time - q.d0) + 0.5) return null;
  const v = Math.min(d, speed * q.pace * TICK); e.x += (dx / d) * v; e.z += (dz / d) * v; if (v > 0) face(m, dx, dz); return null;
}
/** Off after a light, and back to the very place where it left. On foot along walls; whoever gets stuck on the way home is let through. */
function stray(w: World, m: Mob, speed: number): void {
  const e = m.e, q = mem(m), go = m.lureT > w.time; if (!go) q.back = true; let x = m.lx, z = m.lz, v = speed * STATE.lure * TICK;
  if (!go) { const p = m.path.at(q.s, q.lane, ps); x = p.x; z = p.z; v = speed * TICK; } else if (m.air) { const a = m.ang + w.time * 1.6; x += Math.sin(a) * 1.3; z += Math.cos(a) * 1.3; }
  const dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz);
  if (!go && d < Math.max(0.25, v)) { q.away = q.back = false; e.x = x; e.z = z; e.s = q.s; e.lane = m.laneT = q.lane; m.mode = q.mode; return; }
  if (v <= 0 || d < (go ? 0.3 : 0.01)) return; const k = Math.min(v, d) / d; if (m.air || q.stuck > 0.6) { e.x += dx * k; e.z += dz * k; } else { const got = slide(w.def, e, dx * k, dz * k, m.r * 0.7); q.stuck = got < v * 0.25 ? q.stuck + (go ? 0 : TICK) : Math.max(0, q.stuck - TICK); } face(m, dx, dz);
}
/** May it throw, jam, steal, heal, dig, call, hold a door? By what updateMobs has written about it in this tick or the last. */
export function isFree(m: Mob): boolean { return !(m.e.flags & (EF.BLINDED | EF.TOAD)) && m.e.held !== 2; }
/** In the air by nature or by a throw: whoever hunts only the air may take it. */
export function inAir(w: World, m: Mob): boolean { return m.e.held === 2 || w.isAir(m); }
