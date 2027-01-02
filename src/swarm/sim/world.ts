/** The world of a night as the weapons see it (api.ts): who is where, what flies, what burns, and what a blow does. Foes think in foes.ts and bosses.ts, figures walk in heroes.ts, the night is directed in director.ts. Pure and deterministic: numbers only from `rng`, everything in the order of the lists. */
import type { Rng } from '@/core/rng';
import { TAU, wrapAngle } from '@/core/math';
import type { StageDef } from '../stages/types';
import { AIMS, DOOR, FASTEST, FINE, PESTS, THIEF, type PestDef } from '../content/pests';
import { FF, SHF, type Area, type BuffId, type Crate, type DropKind, type EnemyId, type Foe, type Helper, type HelperKind, type HurtSrc, type Shot, type SwarmEvent, type SwarmState } from '../types';
import type { Ailment, AreaSpec, FoeX, HurtOpts, ShotSpec, SwarmWorld } from './api';
import { Grid } from './grid';
import type { Hand } from './hand';
import { bend, mark, type Reaction } from './marks';

/** A figure that is not one: what monsters go for when there is a copy. Looks like a Hand as far as they can see. */
export interface Lure { h: Helper; owner: number; share: boolean; ghost: Hand }
/** A monster with everything the rules know. */
export interface Mob extends FoeX {
  def: PestDef; type: EnemyId; /** what its touch costs */ dmg: number; xp: number; cc: number; /** its walking speed when nothing holds it back (`f.speed` = right now) */ pace: number; /** a push that dies away */ kx: number; kz: number;
  /** slot it is after */ to: number; think: number; gx: number; gz: number; /** its own clocks and memory */ t: number; cool: number; a: number; b: number; side: number; wob: number; phase: number; /** walks round something: (gx, gz) is the next corner */ way: boolean;
  /** weariness against stuns */ tired: number; beat: number; burnSrc: HurtSrc; poisonSrc: HurtSrc; poisonBy: number;
  /** marches with others: a direction to keep, seconds left */ fx: number; fz: number; form: number; /** came with an event, and is not sent after anybody again */ ev: boolean; rise: number;
  /** until when its element, or its rest from them, lasts */ markT: number; /** seconds it is held by the feet */ rootT: number; /** until when its armour is only worth half, and until when nothing at all */ softT: number; bareT: number; /** seconds it still has to stay on the ground, though it can fly; the same for one that has to finish its dive first */ downT: number; downNext: number;
  /** being carried: seconds left, from where, to where, how high */ carry: number; carryOf: number; cx0: number; cz0: number; cx: number; cz: number; lift: number; lure: Lure | null;
}
export interface ShotX { s: Shot; o: ShotSpec; pierce: number; bounce: number; ids: number[]; times: number[]; back: boolean; target: number; h0: number }
export interface AreaX { a: Area; o: AreaSpec; next: number; ids: Set<number> | null }
export interface DropX { v: number; t: number }
export interface SpawnOpts { elite?: boolean; boss?: boolean; thief?: boolean; rising?: boolean; /** multiplies */ hp?: number; speed?: number; dmg?: number; scale?: number; xp?: number; dir?: number; /** seconds it keeps its direction */ form?: number; ev?: boolean; to?: number }
/** pushes: how fast they die away (per second) */ const DRAG = 7; const HITS_PER_SRC = 7, MAX_SHOTS = 420; /** more glimmers than this on the ground are added to those that lie there */ export const GLIMS = 400;
/** foes wider than this stand in a list of their own, so that every look around can stay narrow */ const BIG = 1.05;
/** what an owner sees (half width and height): marbles bounce there */ const EX = 20, EZ = 12.5;

export class World implements SwarmWorld {
  readonly grid: Grid; heroes: Hand[] = []; mobs: Mob[] = []; private readonly bigs: Mob[] = []; readonly shotsX: ShotX[] = []; readonly areasX: AreaX[] = []; private readonly brains: { f: (h: Helper, dt: number) => void; src: HurtSrc }[] = []; /** copies that monsters fall for */ readonly lures: Lure[] = []; /** two elements have met: what comes of it waits here for its turn */ readonly reacts: Reaction[] = []; readonly dropsX: DropX[] = []; private readonly ids = new Map<number, Mob>(); private readonly later: { t: number; f: () => void; src: HurtSrc }[] = [];
  ev: SwarmEvent[] = []; nextId = 1; /** which weapon is at work, so that fire and poison know who lit them */ src: HurtSrc = 'event';
  private readonly bufs: FoeX[][] = Array.from({ length: 32 }, () => []); private depth = 0; private readonly turn = new Uint8Array(8); private readonly hitN = new Map<string, { n: number; e: Extract<SwarmEvent, { e: 'hit' }> | null }>();
  /** factors of the night and the hour, set by the director */ hpK = 1; dmgK = 1; speedK = 1; /** what a point of armour is worth at this hour */ armourK = 1; god = false;
  combo = 0; private comboT = 0;
  // filled in by the parts that know (heroes.ts, drops.ts, director.ts)
  /** A blow against a figure. False when it did not land (just hit, dashing, a relic took it). */ strike: (h: Hand, x: number, z: number, dmg: number, from: Mob | null) => boolean = () => false;
  healBy: (slot: number, v: number, why: 'jam' | 'regen' | 'level' | 'other') => void = () => {};
  buff: (slot: number, id: BuffId, dur: number, v?: number) => void = () => {};
  /** a keg went off in this step: so many have */ bangs = 0;
  onKill: (m: Mob, by: number, src: HurtSrc) => void = () => {}; onCrate: (c: Crate, by: number) => void = () => {}; visit: (slot: number, n: number) => void = () => {};
  constructor(readonly state: SwarmState, readonly stage: StageDef, readonly rng: Rng) { this.grid = new Grid(stage); }
  get now(): number { return this.state.time; }
  emit(e: SwarmEvent): void { this.ev.push(e); }
  /** Blows that are announced at each figure, so that they can be read and answered: until when each lasts, when the last one began, and until when the ordinary ones hold back because something bigger is being announced. */
  private readonly aims = [0, 1, 2, 3].map(() => ({ ends: [] as number[], last: -9, hush: -9 }));
  /** An ordinary pest asks for its turn to announce a blow at that figure; true = it has it, for so many seconds. The others go round and wait. */
  mayAim(slot: number, secs: number): boolean { const q = this.aims[slot], t = this.now; if (!q) return false; let n = 0; for (const e of q.ends) if (e > t) q.ends[n++] = e; q.ends.length = n; if (t < q.hush || t - q.last < AIMS.gap || n >= (t < AIMS.late ? AIMS.most : AIMS.most + 1)) return false; q.ends.push(t + secs); q.last = t; return true; }
  /** a boss or a stampede announces something: the ordinary ones hold back so long */
  hold(x: number, z: number, secs: number): void { for (const h of this.heroes) if ((h.h.x - x) ** 2 + (h.h.z - z) ** 2 < 26 * 26) { const q = this.aims[h.slot]; q.hush = Math.max(q.hush, this.now + secs); } }
  ground(x: number, z: number): number { return this.stage.land.height(x, z); }
  heal(slot: number, v: number): void { this.healBy(slot, v, 'other'); }
  after(seconds: number, f: () => void): void { this.later.push({ t: this.now + seconds, f, src: this.src }); }

  // -------------------------------------------------------------------------------------------- looking around
  /** Lists handed out are used again: several per level of nesting, so that a loop over one survives whatever its blows set off. */
  private list(): FoeX[] { const d = Math.min(this.depth, 7), l = this.bufs[d * 4 + (this.turn[d] = (this.turn[d] + 1) & 3)]; l.length = 0; return l; }
  rehash(): void { const g = this.grid, h = g.head, l = this.mobs; h.fill(-1); this.bigs.length = 0; for (let i = 0; i < l.length; i++) { const m = l[i], f = m.f; if (m.dead) continue; if (m.r > BIG) { this.bigs.push(m); continue; } const c = g.cell(f.x, f.z); g.next[i] = h[c]; h[c] = i; } }
  bigList(): readonly Mob[] { return this.bigs; }
  private hittable(m: Mob): boolean { return !m.dead && (m.f.flags & FF.RISING) === 0 && m.f.act !== 'burrow'; }
  query(x: number, z: number, r: number): FoeX[] {
    const out = this.list(), g = this.grid, l = this.mobs, R = r + BIG, i0 = g.ci(x - R), i1 = g.ci(x + R), j0 = g.cj(z - R), j1 = g.cj(z + R);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (let k = g.head[j * g.w + i]; k >= 0; k = g.next[k]) { const m = l[k], dx = m.f.x - x, dz = m.f.z - z, q = r + m.r; if (dx * dx + dz * dz <= q * q && this.hittable(m)) out.push(m); }
    for (const m of this.bigs) { const dx = m.f.x - x, dz = m.f.z - z, q = r + m.r; if (dx * dx + dz * dz <= q * q && this.hittable(m)) out.push(m); } return out;
  }
  /** the nearest one that can be chosen: who is out of sight is not */
  nearest(x: number, z: number, r: number, not?: (m: FoeX) => boolean): FoeX | null {
    const g = this.grid, l = this.mobs, ci = g.ci(x), cj = g.cj(z), n = Math.ceil(r / 2) + 1; let best: Mob | null = null, bd = r;
    for (const m of this.bigs) { const d = Math.hypot(m.f.x - x, m.f.z - z) - m.r; if (d < bd && !m.hid && this.hittable(m) && !not?.(m)) { bd = d; best = m; } }
    for (let k = 0; k <= n; k++) {
      if ((k - 1) * 2 - BIG > bd) break;
      for (let j = Math.max(0, cj - k); j <= Math.min(g.d - 1, cj + k); j++) { const edge = j === cj - k || j === cj + k || k === 0; for (let i = ci - k; i <= ci + k; i += edge ? 1 : 2 * k) { if (i < 0 || i >= g.w) continue; for (let q = g.head[j * g.w + i]; q >= 0; q = g.next[q]) { const m = l[q], dx = m.f.x - x, dz = m.f.z - z, d = Math.sqrt(dx * dx + dz * dz) - m.r; if (d < bd && !m.hid && this.hittable(m) && !not?.(m)) { bd = d; best = m; } } } }
    }
    return best;
  }
  /** how many stand within r, quick and without a list */
  count(x: number, z: number, r: number): number { const g = this.grid, ms = this.mobs, i0 = g.ci(x - r), i1 = g.ci(x + r), j0 = g.cj(z - r), j1 = g.cj(z + r); let n = 0; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (let k = g.head[j * g.w + i]; k >= 0; k = g.next[k]) { const f = ms[k].f, dx = f.x - x, dz = f.z - z; if (dx * dx + dz * dz < r * r) n++; } return n; }
  arc(x: number, z: number, dir: number, r: number, opening: number): FoeX[] { const l = this.query(x, z, r); if (opening >= TAU - 0.01) return l; let n = 0; const h = opening / 2; for (const m of l) { const dx = m.f.x - x, dz = m.f.z - z, d = Math.hypot(dx, dz); if (d < m.r + 0.3 || Math.abs(wrapAngle(Math.atan2(dx, dz) - dir)) <= h + Math.asin(Math.min(1, m.r / d))) l[n++] = m; } l.length = n; return l; }
  lane(x: number, z: number, dir: number, len: number, r: number): FoeX[] { const s = Math.sin(dir), c = Math.cos(dir), l = this.query(x + s * len / 2, z + c * len / 2, len / 2 + r); let n = 0; for (const m of l) { const dx = m.f.x - x, dz = m.f.z - z, along = dx * s + dz * c; if (along > -m.r && along < len + m.r && Math.abs(dx * c - dz * s) < r + m.r) l[n++] = m; } l.length = n; return l; }
  byId(id: number): Mob | null { const m = this.ids.get(id); return m && !m.dead ? m : null; }
  free(x: number, z: number, r: number): { x: number; z: number } { const p = { x, z }; for (let i = 0; i < 3; i++) { const a = this.grid.pushOut(p, r); this.grid.clampIn(p, r); if (!a) break; } return p; }
  /** the figure on its feet closest to a place, -1 = nobody */
  closest(x: number, z: number, cloaked = false): number { let b = -1, d = 1e9; for (const h of this.heroes) { const f = h.h; if (f.state !== 'alive' || (!cloaked && f.flags & SHF.CLOAKED)) continue; const q = (f.x - x) ** 2 + (f.z - z) ** 2; if (q < d) { d = q; b = h.slot; } } return b; }

  // -------------------------------------------------------------------------------------------- foes come and go
  spawn(type: EnemyId, x: number, z: number, o: SpawnOpts = {}): Mob {
    const d = PESTS[type], heavy = d.hp > 60, boss = !!o.boss, elite = !!o.elite && !boss, t = this.now, p = this.free(x, z, Math.min(0.9, d.r)); let hp = d.hp * this.hpK * (o.hp ?? 1), scale = o.scale ?? 1;
    if (elite) { hp *= heavy ? FINE.heavyHp : FINE.hp; scale *= heavy ? FINE.heavyScale : FINE.scale; } if (o.thief) { hp *= THIEF.hp; scale *= THIEF.scale; } else if (!elite && !boss) scale *= 0.92 + this.rng.next() * 0.16;
    const pace = (o.thief || boss ? d.speed * this.speedK : Math.min(FASTEST, d.speed * this.speedK * (elite ? FINE.speed : 1))) * (o.thief ? THIEF.speed : 1) * (o.speed ?? 1) * (boss ? 1 : 0.94 + this.rng.next() * 0.12);
    const f: Foe = { id: this.nextId++, type, x: p.x, z: p.z, px: p.x, pz: p.z, dir: o.dir ?? 0, pdir: o.dir ?? 0, alt: d.alt, hp, maxHp: hp, scale, flags: (elite ? FF.ELITE : 0) | (boss ? FF.BOSS : 0) | (o.thief ? FF.THIEF | FF.GOLDEN : 0) | (o.rising ? FF.RISING : 0) | (type === 'larva' ? FF.SHIELDED : 0), hitT: -9, bornT: t, walk: this.rng.next() * 6, speed: pace, act: '', actT: 0, actD: 0 }; if (elite || boss || o.thief) f.mark = 0;
    const m: Mob = { f, def: d, type, r: d.r * scale, mass: d.mass * (elite ? FINE.mass : 1), armour: d.armour, elite, boss, flying: d.alt > 0, dead: false, slowT: 0, slowK: 1, freezeT: 0, stunT: 0, sleepT: 0, inkT: 0, burnT: 0, burnDps: 0, poisonT: 0, poisonDps: 0, by: -1,
      dmg: d.dmg * this.dmgK * (elite ? FINE.dmg : 1) * (o.dmg ?? 1), xp: d.xp * (elite ? FINE.xp : 1) * (o.xp ?? 1), cc: elite ? Math.min(d.cc, FINE.cc) : d.cc, pace, kx: 0, kz: 0, to: o.to ?? this.closest(p.x, p.z), think: 0, gx: 0, gz: 0, t: 0, cool: 1 + this.rng.next() * 2, a: 0, b: 0, side: this.rng.next() < 0.5 ? -1 : 1, wob: this.rng.next() * TAU, phase: 0, way: false,
      tired: 0, beat: 0.5, burnSrc: 'burn', poisonSrc: 'poison', poisonBy: -1, fx: Math.sin(f.dir), fz: Math.cos(f.dir), form: o.form ?? 0, ev: !!o.ev, rise: o.rising ? 0.6 : 0,
      lured: false, hid: type === 'shade', handT: 0, haulT: 0, markT: 0, rootT: 0, softT: 0, bareT: 0, downT: 0, downNext: 0, carry: 0, carryOf: 1, cx0: 0, cz0: 0, cx: 0, cz: 0, lift: 0, lure: null };
    this.mobs.push(m); this.state.foes.push(f); this.ids.set(f.id, m); if (boss) this.state.bosses.push(f.id); return m;
  }
  /** marks, reactions, weak and tough: switched off by the tools to see what they are worth */ elements = true;
  /** to another place, under another number, so that no picture draws a line between the two */
  moveTo(m: Mob, x: number, z: number): void { const f = m.f, p = this.free(x, z, Math.min(0.9, m.r)), old = f.id; this.ids.delete(old); f.id = this.nextId++; this.ids.set(f.id, m); const b = this.state.bosses.indexOf(old); if (b >= 0) this.state.bosses[b] = f.id; f.x = f.px = p.x; f.z = f.pz = p.z; m.think = 0; m.kx = m.kz = 0; f.bornT = this.now; }
  /** takes it away without a word */ remove(m: Mob): void { m.dead = true; m.f.hp = 0; }
  hurt(m0: FoeX, dmg: number, o: HurtOpts): boolean {
    const m = m0 as Mob, f = m.f; if (m.dead || f.flags & FF.RISING || !(dmg > 0)) return false; const me = this.heroes[o.by]; this.depth++; let crit = false;
    if (me && !o.keg) { dmg = me.deal(this, m, dmg, o); if (o.crit && this.rng.next() < o.crit) { crit = true; dmg *= o.critMul ?? me.h.stats.critMul; } }
    const named = m.elite || m.boss || (f.flags & FF.THIEF) !== 0, el = named && me && !o.keg && this.elements ? bend(m, o.src, me.h.hero) : 0; if (el) dmg *= bend.times; if (o.way && o.from && m.type === 'knight' && this.door(m, o.from.x, o.from.z)) dmg *= DOOR.mul;
    const plate = m.armour > 0 && !o.pure && this.now >= m.bareT ? m.armour * (this.now < m.softT ? 0.5 : 1) : 0; if (plate > 0) dmg = Math.max(dmg * 0.3, dmg - plate * this.armourK); if (f.flags & FF.CURLED) dmg *= 0.25; if (f.flags & FF.ASLEEP) dmg *= 1.5;
    if (f.flags & FF.SHIELDED && m.type === 'larva') { m.a += dmg; if (m.a > f.maxHp * 0.6) { f.flags &= ~FF.SHIELDED; m.pace *= 2.1; } dmg *= 0.35; }
    const real = Math.min(dmg, f.hp); f.hp -= dmg; f.hitT = this.now; m.by = o.by; if (o.knock && o.from) { const dx = f.x - o.from.x, dz = f.z - o.from.z, l = Math.hypot(dx, dz) || 1; this.push(m, dx / l * o.knock, dz / l * o.knock); }
    if (me) { me.h.damage += real; const w = me.arm(this.credit(m, o.src)); if (w) w.damage += real; }
    if (!o.quiet) this.hitEvent(f, dmg, crit, o.src, o.by); if (me) me.hit(this, m, dmg, o, crit);
    const fell = f.hp <= 0 && !m.dead; if (fell) this.fell(m, o, me); else if (el) mark(this, m, el, o.by); this.depth--; return fell;
  }
  /** Is a knight's door between it and that place? It is down while its bearer cannot hold it. */
  door(m: Mob, x: number, z: number): boolean { const f = m.f; if (m.freezeT > 0 || m.stunT > 0 || m.sleepT > 0 || m.carry > 0) return false; const dx = x - f.x, dz = z - f.z, d = Math.sqrt(dx * dx + dz * dz); return d > 0.01 && (dx * Math.sin(f.dir) + dz * Math.cos(f.dir)) / d > DOOR.cos; }
  /** fire and poison are put down to whoever lit them */ private credit(m: Mob, src: HurtSrc): HurtSrc { return src === 'burn' ? m.burnSrc : src === 'poison' ? m.poisonSrc : src; }
  private hitEvent(f: Foe, dmg: number, crit: boolean, src: HurtSrc, by: number): void {
    const key = src + by; let h = this.hitN.get(key); if (!h) this.hitN.set(key, h = { n: 0, e: null }); if (h.n >= HITS_PER_SRC && !crit && h.e) { h.e.dmg += dmg; h.e.n++; return; }
    const e = { e: 'hit' as const, id: f.id, x: f.x, z: f.z, dmg, crit, src, n: 1 }; this.ev.push(e); h.n++; if (!crit || !h.e) h.e = e;
  }
  private fell(m: Mob, o: HurtOpts, me: Hand | undefined): void {
    const f = m.f, s = this.state; m.dead = true; f.hp = 0; s.kills++; s.stats.kills++; s.stats.byType[m.type] = (s.stats.byType[m.type] ?? 0) + 1; this.combo = this.comboT > 0 ? this.combo + 1 : 1; this.comboT = 1.6; if (this.combo > s.stats.maxCombo) s.stats.maxCombo = this.combo;
    this.ev.push({ e: 'die', id: f.id, type: m.type, x: f.x, z: f.z, dir: f.dir, scale: f.scale, flags: f.flags, by: o.by, src: o.src });
    if (me) { me.h.kills++; const w = me.arm(this.credit(m, o.src)); if (w) w.kills++; me.kill(this, m, o); } this.onKill(m, o.by, o.src);
  }
  ail(m0: FoeX, what: Ailment, dur: number, v = 0, by = -1): void {
    const m = m0 as Mob, f = m.f; if (m.dead || f.flags & FF.RISING) return;
    if (what === 'burn' || what === 'poison') { v *= this.heroes[by]?.h.stats.ails ?? 1; const b = what === 'burn', cur = b ? (m.burnT > 0 ? m.burnDps : 0) : m.poisonT > 0 ? m.poisonDps : 0; if (b) { m.burnT = Math.max(m.burnT, dur); if (v >= cur) { m.burnDps = v; m.burnSrc = this.src; m.by = by; } } else { m.poisonT = Math.max(m.poisonT, dur); if (v >= cur) { m.poisonDps = v; m.poisonSrc = this.src; m.poisonBy = by; } } f.flags |= b ? FF.BURNING : FF.POISONED; return; }
    if (what === 'ink') { m.inkT = Math.max(m.inkT, dur); f.flags |= FF.INKED; return; }
    if (what === 'root') { m.rootT = Math.max(m.rootT, m.boss ? dur / 5 : dur); f.flags |= FF.SLOWED; return; }
    if (what === 'slow') { const k = 1 - (1 - v) * Math.max(0.35, m.cc); if (m.slowT <= 0 || k <= m.slowK) m.slowK = k; m.slowT = Math.max(m.slowT, dur); f.flags |= FF.SLOWED; return; }
    const t = dur * m.cc / (1 + m.tired); if (t < 0.06) return; m.tired = Math.min(6, m.tired + (m.boss ? 1.2 : 0.35) * Math.min(1, dur));
    if (what === 'freeze') { m.freezeT = Math.max(m.freezeT, t); f.flags |= FF.FROZEN; } else if (what === 'stun') { m.stunT = Math.max(m.stunT, t); f.flags |= FF.STUNNED; } else { m.sleepT = Math.max(m.sleepT, t); f.flags |= FF.ASLEEP; }
    if (!m.boss && f.act && f.act !== 'burrow') { f.act = ''; f.flags &= ~(FF.WINDUP | FF.CHARGING); m.cool = Math.max(m.cool, 1.2); }
  }
  push(m0: FoeX, dx: number, dz: number): void { const m = m0 as Mob, had = Math.hypot(m.kx, m.kz) / DRAG, k = DRAG / m.mass / (1 + had * 1.4); if (m.f.act === 'burrow') return; m.kx += dx * k; m.kz += dz * k; const v = Math.hypot(m.kx, m.kz); if (v > 26) { m.kx *= 26 / v; m.kz *= 26 / v; } }
  carry(m0: FoeX, x: number, z: number, secs: number, lift = 0): boolean { const m = m0 as Mob; if (m.dead || m.boss || m.elite || m.f.act === 'burrow' || m.rise > 0) return false; const p = this.free(x, z, Math.min(0.9, m.r)); m.carry = m.carryOf = Math.max(0.05, secs); m.cx0 = m.f.x; m.cz0 = m.f.z; m.cx = p.x; m.cz = p.z; m.lift = lift; m.kx = m.kz = 0; m.f.flags &= ~(FF.WINDUP | FF.CHARGING); m.f.act = ''; if (m.form > 0) m.form = 0; return true; }
  /** Whoever dives finishes the dive first. Nobody who walks is meant, nor the one that is on its way down already for longer. */
  bring(m0: FoeX, secs: number): void { const m = m0 as Mob; if (m.dead || !(m.def.alt > 0)) return; if (m.f.flags & FF.CHARGING || m.f.act === 'dive') { if (!m.boss) m.downNext = Math.max(m.downNext, secs); return; } if (m.boss) secs = Math.min(1, secs); m.downT = Math.max(m.downT, secs); this.ail(m, 'stun', secs / Math.max(0.1, m.cc)); }
  lure(h: Helper, share = false): void { const g = { x: h.x, z: h.z, px: h.x, pz: h.z, state: 'alive', flags: 0, id: h.owner }; this.lures.push({ h, owner: h.owner, share, ghost: { h: g, slot: h.owner } as unknown as Hand }); for (const m of this.mobs) if ((m.f.x - h.x) ** 2 + (m.f.z - h.z) ** 2 < 64) m.think = 0; }
  static drag(m: Mob, dt: number): void { const k = 1 - DRAG * dt; m.kx *= k; m.kz *= k; if (m.kx * m.kx + m.kz * m.kz < 0.01) m.kx = m.kz = 0; }

  // -------------------------------------------------------------------------------------------- shots
  shoot(o: ShotSpec): Shot {
    const h = o.h ?? 0.9, s: Shot = { id: this.nextId++, kind: o.kind, owner: o.owner, x: o.x, z: o.z, px: o.x, pz: o.z, h, ph: h, dir: o.dir, speed: o.speed, r: o.r, bornT: this.now, life: o.life, evolved: !!o.evolved, crit: false };
    if (this.shotsX.length >= MAX_SHOTS && o.owner >= 0) { s.life = 0; return s; } this.shotsX.push({ s, o, pierce: o.pierce ?? 0, bounce: o.bounce ?? 0, ids: [], times: [], back: false, target: o.target ?? -1, h0: h }); this.state.shots.push(s); return s;
  }
  stepShots(dt: number): void {
    const l = this.shotsX, now = this.now, n0 = l.length; this.depth = 0;
    for (let i = 0; i < n0; i++) {
      const x = l[i], s = x.s, o = x.o; if (s.life <= 0) continue; this.src = o.src; const age = now - s.bornT; s.px = s.x; s.pz = s.z; s.ph = s.h;
      if (o.returns !== undefined && s.owner >= 0) { if (!x.back && age > s.life * o.returns) { x.back = true; x.ids.length = x.times.length = 0; if (o.home) s.speed *= o.home; o.onTurn?.(s); } if (x.back) { const h = this.heroes[s.owner]?.h; if (h) { const dx = h.x - s.x, dz = h.z - s.z; s.dir = Math.atan2(dx, dz); if (dx * dx + dz * dz < (s.speed * dt + (o.home ? 0.5 : 0.6)) ** 2) { this.endShot(x); continue; } if (age > s.life && age < s.life * 3) s.bornT += dt; } } }
      if (o.homing && !x.back) { let m = x.target >= 0 ? this.byId(x.target) : null; if (!m || !this.hittable(m)) { m = this.nearest(s.x, s.z, 9, (q) => x.ids.includes(q.f.id)) as Mob | null; x.target = m ? m.f.id : -1; } if (m) { const d = wrapAngle(Math.atan2(m.f.x - s.x, m.f.z - s.z) - s.dir), k = o.homing * dt; s.dir += d > k ? k : d < -k ? -k : d; } }
      if (o.step) { o.step(s, dt); if (s.life <= 0) continue; } else { s.x += Math.sin(s.dir) * s.speed * dt; s.z += Math.cos(s.dir) * s.speed * dt; }
      if (o.lob) { const p = Math.min(1, age / s.life); s.h = x.h0 * (1 - p) + Math.sin(p * Math.PI) * Math.min(5, 1 + s.speed * s.life * 0.22); }
      else if (o.wall && s.owner >= 0) this.wall(x); else if (!this.grid.inside(s.x, s.z, -3)) { s.life = 0; continue; }
      if (s.owner < 0) { if (!o.lob) for (const h of this.heroes) { const f = h.h; if (f.state !== 'alive') continue; const q = s.r + 0.42; if ((f.x - s.x) ** 2 + (f.z - s.z) ** 2 < q * q) { if (this.strike(h, s.x, s.z, o.dmg, null)) o.onEnd?.(s.x, s.z, s); s.life = 0; break; } } }
      else if (!o.lob && s.speed > 0) this.sweep(x, now, o.step ? 0 : s.speed * dt);
      if (s.life > 0 && now - s.bornT >= s.life) this.endShot(x);
    }
    let n = 0; const ss = this.state.shots; for (let i = 0; i < l.length; i++) if (l[i].s.life > 0) { l[n] = l[i]; ss[n] = l[i].s; n++; } l.length = n; ss.length = n;
  }
  /** marbles and the like: back from the edge of the picture and from the rim */
  private wall(x: ShotX): void {
    const s = x.s, h = this.heroes[s.owner]?.h; if (!h) return; let b = false; const dx = s.x - h.x, dz = s.z - h.z;
    if (Math.abs(dx) > EX) { if (dx > 0 === Math.sin(s.dir) > 0) { s.dir = -s.dir; b = true; } s.x = h.x + Math.sign(dx) * EX; } if (Math.abs(dz) > EZ) { if (dz > 0 === Math.cos(s.dir) > 0) { s.dir = Math.PI - s.dir; b = true; } s.z = h.z + Math.sign(dz) * EZ; }
    if (!this.grid.inside(s.x, s.z, 0.3)) { s.dir = Math.atan2(h.x - s.x, h.z - s.z) + this.rng.range(-0.7, 0.7); this.grid.clampIn(s, 0.4); b = true; } if (b && x.o.again === undefined) x.ids.length = x.times.length = 0;
  }
  private endShot(x: ShotX): void { const s = x.s; if (x.o.lob && s.owner >= 0) this.smash(s.x, s.z, Math.max(1, s.r), s.owner); s.life = 0; if (x.o.onEnd) { this.depth++; x.o.onEnd(s.x, s.z, s); this.depth--; } }
  /** fast ones are looked at along the way as well, so that none flies over a pest between two steps */
  private sweep(x: ShotX, now: number, far: number): void {
    const s = x.s, n = far > 0.8 ? Math.ceil(far / 0.8) : 1, X = s.x, Z = s.z, dir = s.dir; for (let k = 1; k <= n; k++) { if (n > 1) { s.x = s.px + (X - s.px) * k / n; s.z = s.pz + (Z - s.pz) * k / n; } this.smash(s.x, s.z, s.r, s.owner); this.shotHits(x, now); if (s.life <= 0 || s.dir !== dir) return; }
  }
  private shotHits(x: ShotX, now: number): void {
    const s = x.s, o = x.o, again = o.again; for (const m of this.query(s.x, s.z, s.r)) {
      const id = m.f.id, k = x.ids.indexOf(id); if (k >= 0 && (again === undefined || now - x.times[k] < again)) continue; if (k >= 0) x.times[k] = now; else { x.ids.push(id); x.times.push(now); if (x.ids.length > 40) { x.ids.shift(); x.times.shift(); } }
      const shut = (m as Mob).type === 'knight' && this.door(m as Mob, s.px, s.pz);
      this.hurt(m, o.dmg, { by: s.owner, src: o.src, crit: o.crit, critMul: o.critMul, from: { x: s.px, z: s.pz }, knock: o.knock, way: true }); if (o.onHit) { this.depth++; o.onHit(m, s); this.depth--; } if (s.life <= 0) return; if (o.homing) x.target = -1;
      // a door stops what flies, however much it goes through; what rolls turns round, what comes home turns early, and heavy things go on
      if (shut && !x.bounce && s.life > 0) { if (o.wall) { s.dir += Math.PI; return; } if (o.returns !== undefined && !o.home) { if (!x.back) { x.back = true; x.ids.length = x.times.length = 0; x.ids.push(id); x.times.push(now); } return; } if (x.pierce < 1e6) { this.endShot(x); return; } }
      if (x.bounce > 0) { x.bounce--; const t = this.nearest(s.x, s.z, 8, (q) => x.ids.includes(q.f.id)); if (t) { s.dir = Math.atan2(t.f.x - s.x, t.f.z - s.z); x.target = t.f.id; } else if (x.pierce-- <= 0) this.endShot(x); return; }
      if (x.pierce-- <= 0) { this.endShot(x); return; }
    }
  }
  /** breaks what stands about, within reach */
  smash(x: number, z: number, r: number, by: number): void { for (const c of this.state.crates) { if (c.hp <= 0) continue; const q = r + 0.6; if ((c.x - x) ** 2 + (c.z - z) ** 2 < q * q) { c.hp = 0; c.hitT = this.now; this.onCrate(c, by); } } }

  // -------------------------------------------------------------------------------------------- places where something goes on
  area(o: AreaSpec): Area {
    const dir = o.dir ?? 0, a: Area = { id: this.nextId++, kind: o.kind, owner: o.owner, to: o.to ?? -1, x: o.x, z: o.z, px: o.x, pz: o.z, r: o.r, dir, pdir: dir, len: o.len ?? 0, v: o.v ?? 0, bornT: this.now, dur: o.dur, evolved: !!o.evolved };
    this.areasX.push({ a, o, next: 0, ids: null }); this.state.areas.push(a); return a;
  }
  stepAreas(dt: number): void {
    const l = this.areasX, now = this.now, n0 = l.length;
    for (let i = 0; i < n0; i++) {
      const x = l[i], a = x.a, o = x.o; if (a.dur <= 0) continue; this.src = o.src; a.px = a.x; a.pz = a.z; a.pdir = a.dir; const h = a.to >= 0 ? this.heroes[a.to]?.h : null; if (h) { a.x = h.x; a.z = h.z; if (h.state !== 'alive') { a.dur = 0; continue; } }
      o.step?.(a, dt); if (a.owner < 0) this.hurtsFigures(x, dt); else if (o.dmg || o.onBeat) {
        const once = !o.beat; let on = once; if (!once) { x.next -= dt; if (x.next <= 0) { x.next += o.beat!; on = true; if (a.len <= 0) this.smash(a.x, a.z, a.r, a.owner); } }
        if (on) for (const m of a.len > 0 ? this.lane(a.x, a.z, a.dir, a.len, a.r) : this.query(a.x, a.z, a.r)) { if (once) { const ids = (x.ids ??= new Set()); if (ids.has(m.f.id)) continue; ids.add(m.f.id); } if (o.dmg) this.hurt(m, o.dmg, { by: a.owner, src: o.src, crit: o.crit, critMul: o.critMul, from: a, knock: o.knock }); if (!m.dead && o.onBeat) { this.depth++; o.onBeat(m, a); this.depth--; } }
      }
      if (now - a.bornT >= a.dur) { a.dur = 0; o.onEnd?.(a); }
    }
    let n = 0; const as = this.state.areas; for (let i = 0; i < l.length; i++) if (l[i].a.dur > 0) { l[n] = l[i]; as[n] = l[i].a; n++; } l.length = n; as.length = n;
  }
  /** webs slow, spores and fire hurt; 0 < `v` < 1 = how much speed is left inside */
  private hurtsFigures(x: AreaX, dt: number): void {
    const a = x.a, o = x.o; x.next -= dt; const beat = x.next <= 0; if (beat) x.next += o.beat || 0.5;
    for (const h of this.heroes) { const f = h.h; if (f.state !== 'alive') continue; let inside: boolean; if (a.len > 0) { const s = Math.sin(a.dir), c = Math.cos(a.dir), dx = f.x - a.x, dz = f.z - a.z, al = dx * s + dz * c; inside = al > -a.r && al < a.len + a.r && Math.abs(dx * c - dz * s) < a.r + 0.3; } else inside = (f.x - a.x) ** 2 + (f.z - a.z) ** 2 < (a.r + 0.2) ** 2; if (!inside) continue; if (a.v > 0 && a.v < 1) h.mire(a.v, 0.15); if (beat && o.dmg) this.strike(h, a.x, a.z, o.dmg, null); }
  }
  helper(kind: HelperKind, owner: number, x: number, z: number, ttl: number, brain: (h: Helper, dt: number) => void): Helper { const h: Helper = { id: this.nextId++, kind, owner, x, z, px: x, pz: z, dir: 0, pdir: 0, moving: 0, shotT: -9, bornT: this.now, ttl }; this.brains.push({ f: brain, src: this.src }); this.state.helpers.push(h); return h; }
  stepHelpers(dt: number): void { const l = this.brains, hs = this.state.helpers, n0 = l.length; for (let i = 0; i < n0; i++) { const h = hs[i]; h.px = h.x; h.pz = h.z; h.pdir = h.dir; this.src = l[i].src; l[i].f(h, dt); h.ttl -= dt; } let n = 0; for (let i = 0; i < l.length; i++) if (hs[i].ttl > 0) { l[n] = l[i]; hs[n] = hs[i]; n++; } l.length = n; hs.length = n; const q = this.lures; if (q.length) { let k = 0; for (const c of q) if (c.h.ttl > 0) q[k++] = c; q.length = k; } }

  // -------------------------------------------------------------------------------------------- what lies on the ground (picking up: drops.ts)
  drop(kind: DropKind, x: number, z: number, value = 1): void {
    const l = this.state.drops, glim = isGlim(kind);
    if (glim && l.length >= GLIMS) { let b = -1, bd = 1e9; for (let i = 0; i < l.length; i++) { const d = l[i]; if (d.to >= 0 || !isGlim(d.kind)) continue; const q = (d.x - x) ** 2 + (d.z - z) ** 2; if (q < bd) { bd = q; b = i; } } if (b >= 0) { l[b].value += value; l[b].kind = glimKind(l[b].value); return; } }
    const p = this.free(x, z, 0.4), d = { id: this.nextId++, kind: glim ? glimKind(value) : kind, x: p.x, z: p.z, px: p.x, pz: p.z, value, bornT: this.now, to: -1 }; l.push(d); this.dropsX.push({ v: 0, t: 0 }); if (!glim) this.emit({ e: 'drop', id: d.id, kind: d.kind, x: d.x, z: d.z });
  }

  // -------------------------------------------------------------------------------------------- beginning and end of a step
  begin(dt: number): void { this.rehash(); this.ev = []; this.hitN.clear(); this.depth = 0; this.bangs = 0; if (this.comboT > 0) this.comboT -= dt; for (let i = 0; i < this.later.length; i++) { const q = this.later[i]; if (q.t <= this.now) { this.later.splice(i--, 1); this.src = q.src; q.f(); } } }
  tidy(): void { const l = this.mobs, fs = this.state.foes; let n = 0; for (let i = 0; i < l.length; i++) { const m = l[i]; if (m.dead) { this.ids.delete(m.f.id); if (m.boss) { const k = this.state.bosses.indexOf(m.f.id); if (k >= 0) this.state.bosses.splice(k, 1); } continue; } l[n] = m; fs[n] = m.f; n++; } l.length = n; fs.length = n; }
  /** everything the foes have in the air or on the ground, gone (dawn) */
  forget(slot: number): void { for (const x of this.shotsX) if (x.s.owner === slot) x.s.life = 0; for (const x of this.areasX) if (x.a.owner === slot && x.a.dur < 9e4) x.a.dur = 0; for (const h of this.state.helpers) if (h.owner === slot) h.ttl = 0; }
  hush(): void { for (const x of this.shotsX) if (x.s.owner < 0) x.s.life = 0; else if (x.o.src === 'cast') { x.s.life = 0; x.o.onEnd = undefined; } for (const x of this.areasX) if (x.a.owner < 0 || x.o.src === 'cast') x.a.dur = 0; }
}
export const isGlim = (k: DropKind): boolean => k === 'glim1' || k === 'glim2' || k === 'glim3';
export const glimKind = (v: number): DropKind => (v < 5 ? 'glim1' : v < 25 ? 'glim2' : 'glim3');
