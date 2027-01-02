/** What several weapons need: aiming, blasts, spots worth a shell, auras that stay alive as long as their weapon does, and thrift when the air is full. */
import { TAU, wrapAngle } from '@/core/math';
import { WEAPON_OF } from '../../content/figures';
import { toughness } from '../../content/nights';
import type { Area, HurtSrc, OwnedWeapon, Shot } from '../../types';
import type { ArmStats, AreaSpec, FoeX, HeroX, HurtOpts, SwarmWorld } from '../api';

export { TAU };
/** Private memory of a weapon. Not part of the state: after a change of host it begins again from nothing. */
export function memory<T extends object>(make: () => T): (o: OwnedWeapon) => T { const m = new WeakMap<OwnedWeapon, T>(); return (o) => { let x = m.get(o); if (!x) m.set(o, x = make()); return x; }; }
/** counts down; true when it may be used */
export const ready = (o: OwnedWeapon, dt: number): boolean => { if (o.cd > 0) o.cd -= dt; return o.cd <= 0; };
export const used = (o: OwnedWeapon, cd: number): void => { o.cd = o.cdMax = cd; };
export const toward = (x: number, z: number, tx: number, tz: number): number => Math.atan2(tx - x, tz - z);
/** The figure's own weapon moves its arms: when, where to, how long until the next. While a hand is on it the figure looks where the hand points, whoever it is that it hits. */
export function pose(w: SwarmWorld, me: HeroX, o: OwnedWeapon, dir: number, period: number): void { const h = me.h; if (WEAPON_OF(h.hero) !== o.id) return; const by = me.point !== null; h.shotT = w.state.time; if (!by) h.aim = dir; h.shotPeriod = by ? period / HAND.rate : period; h.combo++; }

const DEG = Math.PI / 180;
/** What it is worth to point one's own weapon oneself: so many times as fast, and the first blow on a crowned one or a boss counts double, once in `rest` seconds for each of them. It is taken back from everybody in the health of the night. `cone`: whom the hand means; `focus`, `far`: how far off the line, and beyond the reach, the one may be that the player's own screen has chosen. */
export const HAND = { rate: 1.25, first: 2, rest: 6, cone: 12 * DEG, focus: 34 * DEG, far: 2 };
/** how much faster the own weapon works right now */ export const quick = (me: HeroX): number => (me.point !== null ? HAND.rate : 1);
const meaning: { dir: number; m: FoeX | null } = { dir: 0, m: null };
/** Whom the hand means: the one chosen on the player's own screen if that is plausible, else the nearest by angle within 12 degrees and its own width, else nobody, and then it is the line itself. null: no hand on it, do as always. Only for the figure's own weapon; the object is used again by the next call. */
export function meant(w: SwarmWorld, me: HeroX, o: OwnedWeapon, reach: number): { dir: number; m: FoeX | null } | null {
  const p = me.point, h = me.h; if (p === null || WEAPON_OF(h.hero) !== o.id) return null; meaning.dir = p; meaning.m = null;
  if (me.focus > 0) { const m = w.byId(me.focus); if (m && !m.hid) { const dx = m.f.x - h.x, dz = m.f.z - h.z, d = Math.sqrt(dx * dx + dz * dz); if (d - m.r < reach + HAND.far && Math.abs(wrapAngle(Math.atan2(dx, dz) - p)) < HAND.focus) { meaning.m = m; meaning.dir = d > 0.05 ? Math.atan2(dx, dz) : p; return meaning; } } }
  let best = 1e9; for (const m of w.query(h.x, h.z, reach)) { if (m.hid) continue; const dx = m.f.x - h.x, dz = m.f.z - h.z, d = Math.sqrt(dx * dx + dz * dz), a = d > 0.05 ? Math.abs(wrapAngle(Math.atan2(dx, dz) - p)) : 0; if (a < best && a < HAND.cone + Math.atan(m.r / Math.max(0.3, d))) { best = a; meaning.m = m; meaning.dir = d > 0.05 ? Math.atan2(dx, dz) : p; } }
  return meaning;
}
/** The point under the hand, no nearer than `least` and no further than `most`; null = no hand on it. Used again by the next call. */
export function spotOf(me: HeroX, o: OwnedWeapon, least: number, most: number): { x: number; z: number; d: number } | null { const p = me.point, h = me.h; if (p === null || WEAPON_OF(h.hero) !== o.id) return null; const d = Math.max(least, Math.min(most, me.far)); under.x = h.x + Math.sin(p) * d; under.z = h.z + Math.cos(p) * d; under.d = d; return under; }
const under = { x: 0, z: 0, d: 0 };
export const fire = (w: SwarmWorld, me: HeroX, o: OwnedWeapon, dir: number, r = 0, arc = 0, step = 0, x = me.h.x, z = me.h.z): void => w.emit({ e: 'fire', by: me.slot, weapon: o.id, evolved: o.evolved, x, z, dir, r, arc, step });
export const blow = (me: HeroX, src: HurtSrc, s: { crit: number; critMul: number; knock: number }, from?: { x: number; z: number }, pure = false): HurtOpts => ({ by: me.slot, src, crit: s.crit, critMul: s.critMul, knock: s.knock, from, pure });

/** The air is full: fewer shots, each worth more, so that four grown figures together stay within what a step may cost. `times` is what each shot counts for. */
export const thin = { times: 1 };
export function few(w: SwarmWorld, n: number, least = 1): number { const l = w.state.shots.length; if (l < 150 || n <= least) { thin.times = 1; return n; } const k = Math.max(least, Math.round(n * Math.max(0.3, 1 - (l - 150) / 200))); thin.times = n / k; return k; }

/** Large things hide the pests, the glimmers and the danger: of each kind only so many are about at once, and none wider than `wide`. What is left out goes into the blows of the others (`worth`), so that one more, longer, wider and faster still count. */
export const room = { n: 0, r: 0, worth: 1 };
export function spare(w: SwarmWorld, live: Shot[], amount: number, most: number, s: { area: number; cd: number }, lasts: number, wide: number): typeof room {
  const now = w.state.time; let k = 0; for (const q of live) if (q.life > 0 && now - q.bornT < q.life) live[k++] = q; live.length = k;
  room.r = Math.min(wide, s.area); room.worth = Math.max(1, amount * lasts / Math.max(0.1, s.cd) / most) * (s.area / room.r); room.n = Math.max(0, Math.min(few(w, amount), most - k)); if (room.n > 0) room.worth *= thin.times; return room;
}
/** the same for places: the oldest goes out when a new one has no room */
export function makeRoom(w: SwarmWorld, live: Area[], most: number): void { const now = w.state.time; let k = 0; for (const a of live) if (a.dur > 0 && now - a.bornT < a.dur) live[k++] = a; live.length = k; while (live.length >= most) { const a = live.shift()!; a.dur = Math.min(a.dur, now - a.bornT + 0.25); } }
/** alone or in twos one may have more about than in a company of three or four */
export const solo = (w: SwarmWorld, alone: number, company: number): number => (w.heroes.length > 2 ? company : alone);

/** who can be chosen: a shade in the dark is nobody's aim. In the world's own list, which the next question uses again */
export function seen(w: SwarmWorld, x: number, z: number, r: number): FoeX[] { const l = w.query(x, z, r); let n = 0; for (const m of l) if (!m.hid) l[n++] = m; l.length = n; return l; }

const near: FoeX[] = [], dist: number[] = [];
/** the n nearest, nearest first, and if `half` is given only those so close to the line `dir`, without `not`; the list is used again by the next call */
export function closest(w: SwarmWorld, x: number, z: number, reach: number, n: number, dir = 0, half = 9, not: FoeX | null = null): readonly FoeX[] {
  near.length = dist.length = 0; if (n <= 0) return near; if (n <= 1 && half > 3.2 && !not) { const m = w.nearest(x, z, reach); if (m) near.push(m); return near; }
  for (const m of w.query(x, z, reach)) { if (m.hid || m === not) continue; const d = (m.f.x - x) ** 2 + (m.f.z - z) ** 2; let i = near.length; if (i >= n && d >= dist[i - 1] || half < 3.2 && d > 0.04 && Math.abs(wrapAngle(Math.atan2(m.f.x - x, m.f.z - z) - dir)) > half) continue; if (i < n) { near.push(m); dist.push(d); } else i--; while (i > 0 && dist[i - 1] > d) { near[i] = near[i - 1]; dist[i] = dist[i - 1]; i--; } near[i] = m; dist[i] = d; }
  return near;
}
export interface Spot { x: number; z: number; n: number }
const spots: Spot[] = [], taken: Spot[] = [], tx: number[] = [], tz: number[] = [], tn: number[] = [];
/** a keg among its friends is what one wants to hit */ const KEG = 3;
/** the n best places for something round of radius r, apart from each other; fewer if there are not that many */
export function thick(w: SwarmWorld, x: number, z: number, reach: number, r: number, n: number): readonly Spot[] {
  taken.length = 0; const l = seen(w, x, z, reach), c = l.length; if (!c) return taken; tx.length = tz.length = tn.length = 0; for (const m of l) { tx.push(m.f.x); tz.push(m.f.z); tn.push(m.type === 'sapper' ? KEG : 1); }
  const tries = Math.min(c, 10 + n * 4), step = c / tries, r2 = r * r; spots.length = 0;
  for (let i = 0; i < tries; i++) { const q = Math.floor((i + w.rng.next()) * step), m = l[Math.min(c - 1, q)], X = m.f.x, Z = m.f.z; let k = m.boss ? 5 : m.elite ? 2 : 0; for (let j = 0; j < c; j++) { const dx = tx[j] - X, dz = tz[j] - Z; if (dx * dx + dz * dz < r2) k += tn[j]; } spots.push({ x: X, z: Z, n: k }); }
  spots.sort((a, b) => b.n - a.n); const gap = (r * 1.3) ** 2;
  for (const s of spots) { if (taken.length >= n) break; if (taken.every((t) => (t.x - s.x) ** 2 + (t.z - s.z) ** 2 > gap)) taken.push(s); } return taken;
}

let boomTick = -1, booms = 0;
/** at most a dozen bangs a step are worth a picture */
export function boom(w: SwarmWorld, by: number, src: HurtSrc, x: number, z: number, r: number, evolved = false): void { if (w.state.tick !== boomTick) { boomTick = w.state.tick; booms = 0; } if (booms++ < 12) w.emit({ e: 'boom', by, src, evolved, x, z, r }); }
/** Everything in a circle is hit once. Returns how many fell. */
export function blast(w: SwarmWorld, x: number, z: number, r: number, dmg: number, o: HurtOpts, evolved = false, also?: (m: FoeX) => void, show = true): number {
  let n = 0; o.from = { x, z }; o.way = false; if (show) boom(w, o.by, o.src, x, z, r, evolved); w.smash(x, z, r, o.by); for (const m of w.query(x, z, r)) { if (w.hurt(m, dmg, o)) n++; else also?.(m); } return n;
}
/** Keeps something alive that belongs to a weapon: makes it anew when it is gone (the figure lay down, or the host changed). */
export function aura(w: SwarmWorld, had: Area | null, spec: () => AreaSpec): Area { return had && had.dur > 0 && w.state.time - had.bornT < had.dur ? had : w.area(spec()); }
/** what an ordinary beetle has of health at this hour: what relics and great abilities are measured by */
export const beetle = (w: SwarmWorld): number => 10 * toughness(w.state.time / 60);
/** down to this share of its pace, whoever it is: `ail` itself goes easy on the big ones */
export const slowTo = (w: SwarmWorld, m: FoeX, k: number, dur: number): void => w.ail(m, 'slow', dur, 1 - (1 - k) / Math.max(0.35, m.cc));
/** stands there and does nothing; the great ones a fifth of the time */
export const hold = (w: SwarmWorld, m: FoeX, dur: number): void => w.ail(m, 'stun', m.boss ? dur / 5 / m.cc : dur);
/** so many goblins' worth of damage from this figure's own strength: what abilities, great ones and reactions are measured in */
export const force = (w: SwarmWorld, me: HeroX, beetles: number): number => beetle(w) * beetles * (0.5 + 0.5 * me.h.stats.might);
export const standing = (me: HeroX): boolean => me.h.state === 'alive';
export type { ArmStats };
