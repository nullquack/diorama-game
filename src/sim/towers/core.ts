/**
 * What all towers have in common: being built and torn down, getting stuck and being shaken free, how fast they work and how hard they hit right now. What one of them does is in its own file.
 *
 * HOW TO WRITE A TOWER. Copy watch.ts; the numbers and the words are in content/towers/<tower>.ts, the rules here in sim/towers/<tower>.ts, and nothing about it anywhere else.
 *  1. `step(w, x, b)` runs every step while it is not stuck. x.cd has gone down already, as fast as the tower works right now: when it is 0 or less, strike and add st.period. What does not go by x.cd (a beam, a ring) multiplies with x.rate itself. Never ask for range, cards, height or jams: that is all in `b` (Bench).
 *  2. Choosing: b.list() is who is in range and seen; pick() says whom (signal, follower card, mode, then your own score). That list is this tower's own until its next step: nothing anybody asks in between changes it, but who has fallen meanwhile is still in it. Hitting an area, a line, a spot: w.query(), where the unseen are hit too; that hands out a list that is used again, so copy it (`[...list]`) before you hurt anybody in a loop, and give w.query(…, Q.towers) in a step, Q.yours in something that comes later.
 *  3. Every blow (one shot, one throw, one pulse, one swing of somebody it has sent) is wrapped: w.blow(x, (k) => …). Its damage is st.dmg × b.on(target) × k, or st.dmg × b.D × k when it is for nobody in particular. Armour it ignores: b.ap, not st.ap.
 *  4. Elements need nothing: whatever hurts in the name of b.by marks by itself. Only what hurts as `dot` or does not hurt at all has to say so, once a beat: touch(w, m, b.by) from ../elements. Another element than the tower's own: w.with({ el }, …).
 *  5. A door is no help against thorns, runes, smoke, cold, fire on the road, falling stars, a titan, moons and seeds: w.mute(() => …). What is thrown lands where it lands: w.from(x, z, () => …). Whatever jumps from one to the next comes from the one before: chain() sees to it.
 *  6. The ways are bits: b.way & 1, b.way & 2 (3 = both). A key of Way.v or Way.less that is a field of TowerStats is in `st` already; every other key is yours to read, and when b.way is 3 you must not read `less`.
 *  7. What only you have to remember goes into `const mem = memory(() => ({ … }))`, mem(x).field; `fresh` is where it starts anew. What must live through a change of host is x.store (travels as Tower.ramp) and the clock of the act, nothing else.
 *  8. What it gives to others goes into `aid`, which runs before everybody's step: o.music, o.drum, o.quick = the larger of the two, o.reach *= , o.hit *= , o.t.lent = . All of these are set back every step, so a tower that is stuck or gone gives nothing.
 *  9. The act: ready() says at whom, or null as long as the sheet says it waits. go() is called after the wind-up, with the purse of twelve reactions open and muted. What you put off in there with w.after() keeps the purse by itself, but not the muting: wrap it again. sig() comes right after go(), only for those who have the signature.
 * 10. No Math.random, no dates, w.rng only where the sheet says so, nothing made anew in a loop over monsters. Take `soon` out of the content file when all of it is there.
 */
import { elementOf, HIGH_BONUS, muzzle, towerStats, wayOf } from '@/content/towers';
import * as bless from '../bless';
import { tickElements } from '../elements';
import { catches, steel } from '../heroes';
import { memory } from '../memory';
import { elCode, HF, TOP_LEVEL, type JamKind, type Tower, type TowerId, type TowerLevel } from '../types';
import { Q, TICK, type Mob, type TowerX, type World } from '../world';
import { TOWER_SIM } from './index';
import { called, edge } from './pick';
import { wakeStep } from './wake';

/** What a tower gets handed for one step. */
export interface Bench {
  range: number; /** height of the muzzle */ y: number; /** and how far out it is along aim */ out: number;
  /** everything on damage: rules of the day × what neighbours and Wardens add */ D: number; /** the same on this one: a Warden may have pointed it out to pick() */ on(m: Mob): number;
  /** in whose name: 100 + id */ by: number; /** armour it ignores right now: st.ap, or all of it */ ap: number;
  /** wayOf(craft): test with way & 1, way & 2. What the ways cost is in towerStats already */ way: 0 | 1 | 2 | 3;
  /** those it may choose among: in range and seen. Made once a step, and this tower's own: no query takes it away */ list(): Mob[];
}
/** How close a hero has to stand to shake a jammed tower free. */
const FREE_REACH = 3.2;
/** Nothing that stands makes a tower work faster than this; nothing makes it reach further than that. */
const FASTEST = 2.6, FURTHEST = 1.5;
/** A jam lasts so much of its time on a tower that is awake. */
const AWAKE_JAM = 0.5;
/** Somebody has lifted the roof over its pace, until then. */
const roof = memory(() => ({ at: FASTEST, until: -1 }));
/** The Great Bell: this tower may work so fast for so long (towers.md 7.3). The larger roof counts. */
export function liftRoof(w: World, x: TowerX, at: number, dur: number): void { const R = roof(x); R.at = R.until > w.time ? Math.max(R.at, at) : at; R.until = Math.max(R.until, w.time + dur); }
/** On everything a tower does. */
export const tdmg = (w: World): number => w.mut.towerDmg;

// ---------- built and gone ----------
export function makeTower(w: World, plot: number, type: TowerId, invested: number, by = -1, craft = 0, level: TowerLevel = 1): TowerX {
  const p = w.def.plots[plot], s = w.state; let aim = p.rot ?? 0; const blocks: { path: number; s: number }[] = []; let rally: TowerX['rally'] = null, bd = 1e9;
  w.paths.forEach((q, i) => { const n = q.nearest(p.x, p.z); if (p.kind === 'path' && n.d < q.width * 0.5 + 0.8) blocks.push({ path: i, s: n.s }); if (n.d < bd) { bd = n.d; const c = q.at(n.s); rally = { x: c.x, z: c.z, path: i, s: n.s }; if (p.kind !== 'path') aim = Math.atan2(c.x - p.x, c.z - p.z); } });
  const t: Tower = { id: w.nextId++, plot, type, level, branch: '', x: p.x, z: p.z, hp: 100, maxHp: 100, aim, pitch: 0, targetId: 0, shotT: -9, period: 1, ramp: 0, disabledT: 0, jam: '', boost: 1, range: 10, builtT: s.time, invested, kills: 0, damage: 0, beams: [], by, craft, mode: 0, act: 0, lent: 0 };
  const x: TowerX = {
    t, st: towerStats(type, level, '', craft), cd: 0.3, rate: 1, mechRate: 1, keyT: -1, key: 0, targets: [], ramps: [], sweep: 0, drum: 0, music: 0, soldiers: [], respawn: 0, muster: 0, rally, blocks, zone: null, high: p.bonus === 'high', tuned: false, dust: 1, range: 0, tick: 0, shakeT: -1,
    el: 0, reach: 1, hit: 1, quick: 0, reactT: -1, actCd: 0, store: 0, passT: -1, signal: null, hard: null, temper: null, line: null, free: -1,
  };
  s.towers.push(t); w.towers.push(x); refresh(w, x, true); return x;
}
/** Its numbers anew, after a level, a card or a star. heal: and good as new. */
export function restat(w: World, x: TowerX, heal = false): void {
  const t = x.t, st = (x.st = towerStats(t.type, t.level, t.branch, t.craft)); x.range = t.range = st.range * (x.high ? 1 + HIGH_BONUS : 1); t.period = st.period || 1;
  // only what stands across a road and is bitten has health of its own
  if (t.type === 'pins') { const mh = Math.round(st.hp * w.team.barrier); const f = heal ? 1 : t.hp / t.maxHp; t.maxHp = mh; t.hp = mh * f; } else t.hp = t.maxHp = 100;
}
/** Everything of its own starts anew: what it has sent out, what it has warmed up, what lies round it. */
export function fresh(w: World, x: TowerX): void { TOWER_SIM[x.t.type].fresh?.(w, x); if (x.zone) { x.zone.dur = 0; x.zone = null; } x.targets.length = 0; x.ramps.length = 0; x.t.beams = []; }
export function refresh(w: World, x: TowerX, heal = false): void { restat(w, x, heal); fresh(w, x); }
export function removeTower(w: World, x: TowerX): void {
  TOWER_SIM[x.t.type].gone?.(w, x); if (x.zone) x.zone.dur = 0; for (const s of w.soldiers) if (s.src === x) s.s.hp = 0; for (const m of w.mobs) if (m.block === x.t.id) m.block = -1; w.towers = w.towers.filter((q) => q !== x); w.state.towers = w.state.towers.filter((q) => q !== x.t);
}

// ---------- stuck and free ----------
export function jamTower(w: World, x: TowerX, dur: number, kind: JamKind): void {
  if (!w.towers.includes(x) || catches(w, x) || x.free > w.time || (x.line && x.line.t > w.time)) return; dur *= w.team.jam * (x.t.level >= TOP_LEVEL ? AWAKE_JAM : 1); if (dur > x.t.disabledT) { x.t.disabledT = dur; x.t.jam = kind; } w.emit({ e: 'jam', tower: x.t.id, dur, kind });
}
/** Works again. A hero standing next to it gets the credit. */
export function releaseTower(w: World, x: TowerX): void { const t = x.t; if (!t.jam) return; t.jam = ''; t.disabledT = 0; let by = -1; for (const h of w.heroes) if (h.h.state === 'alive' && (h.h.x - t.x) ** 2 + (h.h.z - t.z) ** 2 < FREE_REACH ** 2) by = h.h.id; if (by >= 0) { w.heroes[by].h.freed++; w.state.stats.freed++; } w.emit({ e: 'free', tower: t.id, by }); }
/** So much armour the thorns of a wall go through by themselves. */
const THORN = 4;
/** Somebody bites what stands in the road, and gets pricked. That is a blow like any other: what Wardens and neighbours do for a tower counts here too, and no door helps against it. */
export function damageBarricade(w: World, x: TowerX, dmg: number, by: Mob): void {
  const t = x.t; if (t.hp <= 0 || !w.towers.includes(x)) return; t.hp -= dmg; t.shotT = w.time;
  if (!by.dead) { const b = benchOf(w, x); w.blow(x, (k) => w.mute(() => w.damage(by, x.st.dmg * b.on(by) * k * (by.boss ? 0.5 : 1), 'thorn', b.by, Math.max(THORN, b.ap)))); }
  if (t.hp <= 0) { t.hp = 0; const v = Math.round(t.invested * 0.4); w.emit({ e: 'broke', plot: t.plot }); removeTower(w, x); w.dropCoins(t.x, t.z, v, 1.6); }
}

// ---------- what others may ask ----------
/** The towers within r of this one, itself not counted. */
export const near = (w: World, x: TowerX, r: number): TowerX[] => w.towers.filter((o) => o !== x && (o.t.x - x.t.x) ** 2 + (o.t.z - x.t.z) ** 2 < r * r);
/** How many units of road lie within r of it. */
export function coverOf(w: World, x: TowerX, r: number): number { let n = 0; for (const p of w.paths) for (let s = p.gate; s < p.length; s += 0.5) { const q = p.at(s); if ((q.x - x.t.x) ** 2 + (q.z - x.t.z) ** 2 < r * r) n += 0.5; } return n; }
/** It has beaten, pulsed, sung: a ring for the eye. */
export function pulse(w: World, x: TowerX, r: number): void { x.t.shotT = w.time; w.emit({ e: 'pulse', tower: x.t.id, type: x.t.type, x: x.t.x, z: x.t.z, r }); }
/** Everybody a straight line of this width each side meets, in the air too; long bodies count wherever they are touched. A list of its own, in the order they stand along it. */
export function along(w: World, x1: number, z1: number, x2: number, z2: number, r: number): Mob[] {
  const dx = x2 - x1, dz = z2 - z1, l = Math.hypot(dx, dz) || 1e-3, ux = dx / l, uz = dz / l, at = (m: Mob): number => (m.e.x - x1) * ux + (m.e.z - z1) * uz;
  const hit = (x: number, z: number, R: number): boolean => { const a = Math.max(0, Math.min(l, (x - x1) * ux + (z - z1) * uz)); return (x - x1 - ux * a) ** 2 + (z - z1 - uz * a) ** 2 < R * R; };
  return w.query(x1 + dx / 2, z1 + dz / 2, l / 2 + r, Q.yours).filter((m) => { if (hit(m.e.x, m.e.z, r + m.r)) return true; if (m.segs) for (let i = 0; i < m.segN * 2; i += 2) if (hit(m.segs[i], m.segs[i + 1], r + m.r)) return true; return false; }).sort((a, b) => at(a) - at(b) || a.e.id - b.e.id);
}
/** How far it is from here to the edge of the island, this way. */
export function toEdge(w: World, x: number, z: number, dir: number): number {
  const s = Math.sin(dir), c = Math.cos(dir), B = w.def.bounds; if (B.type === 'rect') return Math.max(0, Math.min(Math.abs(s) > 1e-6 ? ((s > 0 ? B.hx : -B.hx) - x) / s : 1e9, Math.abs(c) > 1e-6 ? ((c > 0 ? B.hz : -B.hz) - z) / c : 1e9));
  const q = x * s + z * c, k = q * q - (x * x + z * z - B.r * B.r); return k > 0 ? Math.max(0, -q + Math.sqrt(k)) : 0;
}
/** Lightning from `from` through up to `n` pests, each within `reach` of the one before. Every jump comes from the one it has just left, so whoever holds a door towards the tower is hit in the back by a neighbour behind it. `tower`: its id, 0 when a hero has let it loose. `seen`: whom it leaves out, and everybody it meets is put in: two bolts with one list never strike the same one twice. */
export function chain(w: World, by: number, tower: number, from: [number, number, number], m: Mob, n: number, dmg: number, reach: number, ap = 3, seen: Mob[] = []): void {
  const pts: [number, number, number][] = [from]; let cur: Mob | null = m, d = dmg, px = from[0], pz = from[2]; while (cur && pts.length <= n) {
    const hit: Mob = cur, k = d, cx: number = hit.e.x, cz: number = hit.e.z; if (!seen.includes(hit)) seen.push(hit); pts.push([cx, hit.y, cz]); w.from(px, pz, () => w.damage(hit, k, 'spark', by, ap)); px = cx; pz = cz; d *= 0.93; let b: Mob | null = null, bd = 1e9; const l: Mob[] = w.query(cx, cz, reach, Q.heroes); for (const o of l) { if (seen.includes(o)) continue; const q = (o.e.x - cx) ** 2 + (o.e.z - cz) ** 2; if (q < bd) { bd = q; b = o; } } cur = b;
  } w.emit({ e: 'chain', pts, tower });
}

// ---------- at work ----------
/** Whom a tower sees in this step. A list of its own for each, used again and again. */
const sees = memory(() => [] as Mob[]);
export function benchOf(w: World, x: TowerX): Bench {
  const t = x.t, [my, out] = muzzle(t.type, t.level, t.branch), range = (t.range = x.range * x.reach * (1 - 0.35 * w.state.dim)), D = tdmg(w) * x.hit * (x.hard && x.hard.t > w.time ? 1 + x.hard.k : 1); let list: Mob[] | null = null;
  return { range, y: w.ground(t.x, t.z) + my, out, D, on: (m) => D * edge(x, m), by: 100 + t.id, ap: x.line && x.line.t > w.time ? 99 : x.st.ap, way: wayOf(t.craft), list: () => { if (list) return list; list = sees(x); list.length = 0; for (const m of w.spot(t.x, t.z, range, Q.towers)) list.push(m); return list; } };
}
export function updateTowers(w: World): void {
  const t0 = w.time; tickElements(w);
  // what they give each other comes first, and is given anew every step
  for (const x of w.towers) { x.rate = 1 + w.team.towerRate; x.reach = 1; x.hit = 1; x.quick = 0; x.t.lent = 0; }
  for (const h of w.heroes) { h.aura = 0; h.quick = 0; h.free = h.m.free; }
  for (const x of w.towers) if (x.t.disabledT <= 0) TOWER_SIM[x.t.type].aid?.(w, x);
  bless.bands(w);
  for (const x of [...w.towers]) {
    const t = x.t, st = x.st, S = TOWER_SIM[t.type], call = called(w, x); x.rate += x.drum + x.music + (x.keyT > t0 ? x.key : 0); x.tuned = x.music > 0; x.drum = 0; x.music = 0; const R = roof(x); x.rate = Math.min(R.until > t0 ? R.at : FASTEST, x.rate) * (call ? call.rate : 1) * x.mechRate * x.dust; x.mechRate = 1; x.dust = 1; t.boost = x.rate; x.tick++; x.el = elCode(elementOf(t)) || steel(w, x); x.reach = Math.min(FURTHEST, x.reach * (x.line && x.line.t > t0 ? 1 + x.line.far : 1) * (1 + (call?.far ?? 0)));
    if (t.disabledT > 0) {
      let k = 1; for (const h of w.heroes) if (h.h.state === 'alive' && (h.h.x - t.x) ** 2 + (h.h.z - t.z) ** 2 < FREE_REACH ** 2) { k += 2 * h.free; h.h.flags |= HF.FREEING; } t.disabledT = Math.max(0, t.disabledT - TICK * k); if (t.disabledT === 0) releaseTower(w, x);
      // needles prick whether anything turns in them or not
      if (t.type !== 'pins') { S.stuck?.(w, x); t.beams = []; t.targetId = 0; t.ramp *= 0.96; continue; }
    }
    if (x.cd > 0) x.cd -= TICK * x.rate; t.period = st.period > 0 ? st.period / x.rate : 1; const b = benchOf(w, x); S.step(w, x, b); if (t.level >= TOP_LEVEL && t.disabledT <= 0) wakeStep(w, x, b);
  }
}
