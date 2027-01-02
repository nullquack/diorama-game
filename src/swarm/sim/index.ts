/** The rules of a night (docs/SWARM.md): one step of 1/30 s after another, the same for the same input. This page puts the parts together and says in which order they work; what they do stands in their own files.
 *  world.ts things and blows · grid.ts where they are · foes.ts, bosses.ts pests · heroes.ts, hand.ts, stats.ts, move.ts, traits.ts figures · drops.ts · draft.ts cards, chests, stall · places.ts · director.ts who comes when · tricks.ts the arena's own · arms/ weapons, relics, great abilities */
import { Rng } from '@/core/rng';
import { FIGURES } from '../content/figures';
import { checkKit } from '../content/kit';
import { DAWN, EVENTS, EVOLVE, rulesOf, xpNeed, type NightRules } from '../content/nights';
import { PESTS } from '../content/pests';
import { BOONS } from '../content/boons';
import { RELICS } from '../content/relics';
import type { StageDef } from '../stages/types';
import { FF, PASSIVE_IDS, TICK, WEAPON_IDS, type EnemyId, type MoveInput, type PassiveId, type SwarmCommand, type SwarmEvent, type SwarmEventId, type SwarmHero, type SwarmPlayer, type SwarmSetup, type SwarmState, type SwarmStats, type WeaponId } from '../types';
import { castA, castsOver } from './casts';
import { Director, XP_BY } from './director';
import { DRAFT, Table } from './draft';
import { Drops } from './drops';
import { stepFoes, lastWords } from './foes';
import { Hand } from './hand';
import { Heroes } from './heroes';
import { DASH } from './move';
import { Places } from './places';
import { plainStats } from './stats';
import { Tricks } from './tricks';
import { World } from './world';

export { plainStats };
export interface SlotCommand { slot: number; c: SwarmCommand }
/** A night in a small box: enough to go on elsewhere with an empty field and a breath. Plain JSON. */
export interface SwarmSave { v: 1; setup: SwarmSetup; state: SwarmState; hands: { boons: Record<string, number>; mem: Record<string, number>; owed: number; given: number }[]; banned: string[][]; seq: number; pending: number; clocks: number[]; rng: number; nextId: number; bosses: { type: EnemyId; share: number; great: boolean; first?: boolean }[] }
export function newSwarmHero(id: number, p: SwarmPlayer, x: number, z: number): SwarmHero {
  return { id, playerId: p.playerId, name: p.name, hero: p.hero, color: p.color, x, z, px: x, pz: z, dir: 0, pdir: 0, aim: 0, moving: 0, state: 'alive', hp: 100, maxHp: 100, shield: 0, hurtT: -9, reviveP: 0, downT: 0, lives: 0,
    dashT: 0, dashCd: 0, dashCdMax: DASH.cd, dashDir: 0, dashV: 0, speed: 6, stillT: 0, ult: 0, ultT: 0, aAt: 0, aMax: 0, againAt: 0, shotT: -9, shotPeriod: 1, combo: 0, weapons: [], passives: [], relics: [], buffs: [], stats: plainStats(), flags: 0, kills: 0, damage: 0, taken: 0, healed: 0, gold: 0, revived: 0, rerolls: 0, banishes: 0, skips: 0, evoFrom: EVOLVE.from, near: -1 };
}
const noStats = (): SwarmStats => ({ time: 0, kills: 0, byType: {}, elites: 0, bosses: 0, gold: 0, chests: 0, crates: 0, shrines: 0, evolved: [], level: 1, downs: 0, revives: 0, events: 0, maxCombo: 0 });
const places = (n: number, i: number): [number, number] => (n < 2 ? [0, 0] : [(i % 2 ? 1.6 : -1.6), i > 1 ? 2 : 0]);
export function newSwarmState(setup: SwarmSetup, stage: StageDef): SwarmState {
  return { tick: 0, time: 0, stage: setup.stage, night: setup.night, mode: setup.mode, seed: setup.seed, vows: setup.vows, phase: 'play', dawn: DAWN, day: 0, level: 1, xp: 0, xpNext: xpNeed(1), speed: 1,
    heroes: setup.players.map((p, i) => { const [x, z] = places(setup.players.length, i); return newSwarmHero(i, p, stage.spawn.x + x, stage.spawn.z + z); }), foes: [], shots: [], areas: [], helpers: [], drops: [], crates: [], shrines: stage.shrines.map((s, i) => ({ id: i, kind: s.kind, x: s.x, z: s.z, r: s.kind === 'secret' ? 2.2 : 3.4, state: 'idle', p: 0, t: 0, by: -1 })),
    draft: null, chest: null, shop: null, event: '', eventT: 0, spot: null, bosses: [], kills: 0, score: 0, stats: noStats() };
}
/** jars standing about at the same time, and seconds until another one is put out */ const JARS = 20, JAR_AGAIN = 14; /** after dawn, for those who stay out: seconds from one sunrise to the next */ const LAP = 600;

export class SwarmSim {
  readonly state: SwarmState; readonly world: World; readonly rules: NightRules; readonly heroes: Heroes; readonly table: Table; readonly drops: Drops; readonly places: Places; readonly director: Director; readonly tricks: Tricks; private jarT = JAR_AGAIN; private still = false; private readonly input: MoveInput[] = [];
  constructor(readonly setup: SwarmSetup, readonly stage: StageDef, state?: SwarmState) {
    const s = this.state = state ?? newSwarmState(setup, stage), w = this.world = new World(s, stage, new Rng((setup.seed ^ 0x5a17e) >>> 0)); this.rules = rulesOf(setup); this.heroes = new Heroes(w); this.table = new Table(w, this.rules); this.drops = new Drops(w, this.heroes); this.director = new Director(w, this.rules, this.heroes); this.places = new Places(w, this.heroes, this.table); this.tricks = new Tricks(w);
    this.places.rouse = (slot, n) => this.director.rouse(slot, n); this.places.fine = () => this.director.fine(); this.drops.light = (v) => this.light(v); this.drops.jam = this.rules.jam; this.drops.chest = (slot, x, z, big) => this.table.chest(slot, x, z, big); this.drops.trophy = () => this.table.ask('boss'); this.table.onGold = (v) => this.drops.gold(v); this.table.onSkip = () => this.light(s.xpNext * 0.12);
    w.onKill = (m, by, src) => {
      const k = m.boss ? 900 : m.elite ? 120 : m.xp * 4; s.score += Math.round(k * (1 + (s.night - 1) * 0.25)); lastWords(w, m, by, src); this.drops.fell(m, by); if (m.elite) s.stats.elites++;
      if (m.boss) { s.stats.bosses++; w.emit({ e: 'bossdown', id: m.f.id, type: m.type, x: m.f.x, z: m.f.z }); if (s.bosses.filter((id) => id !== m.f.id && w.byId(id)).length === 0) this.heroes.comeBack(); }
    };
    if (!state) { s.heroes.forEach((h, i) => this.sit(h, setup.players[i], true)); this.sun(); for (let i = 0; i < JARS; i++) this.jar(true); this.director.tune(); this.director.open(); this.table.ask('start'); }
  }
  /** a figure takes its place at the table */
  private sit(h: SwarmHero, p: SwarmPlayer, first: boolean): Hand {
    const kit = checkKit(p.kit, p.hero), me = new Hand(h, kit), w = this.world, r = this.rules; w.heroes[h.id] = me; me.night = { health: r.health, dash: r.dash, heal: r.heal }; me.noLives = !r.lives; if (!first) return me;
    h.weapons.push({ id: FIGURES[p.hero].weapon, level: 1, evolved: false, cd: 0, cdMax: 1, damage: 0, kills: 0, a: 0, b: 0 }); h.rerolls = r.rerolls ? 1 + (kit.meta.again ?? 0) + Math.floor(kit.mastery / 5) + (p.hero === 'rune' && kit.trait === 1 ? 2 : 0) : 0; h.banishes = 1 + (kit.meta.strike ?? 0) + (p.hero === 'rune' && kit.trait === 1 ? 1 : 0); h.skips = 1 + (kit.meta.skip ?? 0); h.lives = r.lives ? kit.meta.button ?? 0 : 0; me.refresh(this.state.level); h.hp = h.maxHp; return me;
  }
  private get party(): number { return this.director.party; }
  private jar(start = false): void { const s = this.state, w = this.world, l = this.stage.crates.spots; for (let i = 0; i < 6; i++) { const [x, z] = w.rng.pick(l); if (s.crates.some((c) => c.x === x && c.z === z)) continue; if (!start && w.heroes.some((h) => Math.hypot(h.h.x - x, h.h.z - z) < 24)) continue; if (Math.hypot(x - this.stage.spawn.x, z - this.stage.spawn.z) < 3 && start) continue; s.crates.push({ id: w.nextId++, kind: this.stage.crates.kind, x, z, hp: 1, hitT: -9 }); return; } }
  private light(v: number): void { const s = this.state; s.xp += v; this.heroes.charge(v / s.xpNext); }
  private sun(): void { const s = this.state; s.xpNext = Math.round(xpNeed(s.level) * XP_BY[this.party - 1]); }
  /** another level for the whole party; `deal` = cards for it */
  levelUp(deal = true): void { const s = this.state, w = this.world; s.level++; s.stats.level = s.level; this.sun(); w.emit({ e: 'level', level: s.level }); for (const h of w.heroes) if (h.here) { h.dirty = true; h.tell(w, 'level'); } if (deal) this.table.ask('level'); else for (const h of w.heroes) if (h.here) this.auto(h); }
  private auto(h: Hand): void { h.refresh(this.state.level); const l = this.table.cards(h); this.table.give(h, l[Table.best(h.h, l)], true); }

  /** one step of 1/30 s: `input[slot]` is where each figure wants to go (length <= 1) */
  step(input: readonly MoveInput[], commands: readonly SlotCommand[]): SwarmEvent[] {
    const s = this.state, w = this.world, dt = TICK; s.tick++; w.begin(dt); for (const q of commands) this.command(q.slot, q.c, input);
    if (s.phase === 'draft' || s.phase === 'chest') { this.freeze(); this.table.step(dt); return w.ev; } if (s.phase === 'defeat') { this.freeze(); return w.ev; } this.still = false;
    if (s.phase === 'victory') { this.heroes.step(input, dt); this.drops.step(dt); w.stepShots(dt); w.stepAreas(dt); w.stepHelpers(dt); w.tidy(); return w.ev; }
    s.time += dt; s.stats.time = s.time; s.day = s.mode === 'endless' && s.time > s.dawn ? ((s.time - s.dawn) / LAP) % 1 : Math.min(this.director.greatDown ? 1 : 0.94, s.time / s.dawn);
    this.director.tune(); this.heroes.step(input, dt); stepFoes(w, dt, this.director.ahead); this.heroes.work(dt); w.stepShots(dt); w.stepAreas(dt); w.stepHelpers(dt); this.drops.step(dt); this.places.step(dt); this.director.step(dt, true); this.tricks.step(dt, s.event !== 'calm');
    if (this.stage.creek && s.tick % 10 === 0) this.creek(); if ((this.jarT -= dt) <= 0) { this.jarT = JAR_AGAIN; if (s.crates.length < JARS) this.jar(); } for (let i = 0; i < s.crates.length; i++) if (s.crates[i].hp <= 0 && s.time - s.crates[i].hitT > 0.05) s.crates.splice(i--, 1);
    while (s.xp >= s.xpNext) { s.xp -= s.xpNext; this.levelUp(); } w.tidy();
    if (this.heroes.lost) this.end('defeat'); else if (s.mode !== 'endless' && s.time >= s.dawn && this.director.greatDown) this.end('victory'); else this.table.next(); return w.ev;
  }
  /** nothing moves: the place before is the place now, or pictures would tremble between the two */
  private freeze(): void { if (this.still) return; this.still = true; const s = this.state; for (const l of [s.heroes, s.foes, s.helpers, s.areas]) for (const q of l) { q.px = q.x; q.pz = q.z; q.pdir = q.dir; } for (const q of s.shots) { q.px = q.x; q.pz = q.z; q.ph = q.h; } for (const q of s.drops) { q.px = q.x; q.pz = q.z; } }
  private creek(): void { const c = this.stage.creek!, w = this.world; w.src = 'arena'; for (const m of w.mobs) if (!m.flying && !m.dead && m.f.act !== 'burrow' && c.at(m.f.x, m.f.z) > 0) { w.ail(m, 'slow', 0.5, c.slow); if (!m.boss) w.ail(m, 'burn', 1.2, c.dps * (1 + w.hpK * 0.25)); } }
  private end(p: 'victory' | 'defeat'): void {
    const s = this.state, w = this.world; if (s.event) this.director.end(false); if (p === 'victory') { w.hush(); /* time stands still from here on: what waits for a second press would wait for ever */ for (const h of s.heroes) castsOver(h, s.time); s.day = 1; s.score += 1500 * s.night; for (const m of w.mobs) if (!m.dead) { m.dead = true; w.emit({ e: 'die', id: m.f.id, type: m.type, x: m.f.x, z: m.f.z, dir: m.f.dir, scale: m.f.scale, flags: m.f.flags, by: -1, src: 'event' }); } w.tidy(); for (const h of w.heroes) if (h.h.state === 'down') this.heroes.rise(h, 0.5, -1); for (const h of w.heroes) if (h.h.state === 'alive') { this.drops.fetch(h.slot); break; } }
    s.stats.hurtBy = w.heroes.map((h) => h.lastBy); s.score += s.level * 40 + Math.floor(s.time) * 2; s.phase = p; w.emit({ e: 'phase', phase: p });
  }
  /** stay out: no end any more, only a best */
  private stay(): void { const s = this.state; if (s.phase !== 'victory') return; s.mode = 'endless'; s.phase = 'play'; for (const h of this.world.heroes) if (h.h.state === 'alive') { h.safe = this.world.now + 3; this.world.healBy(h.slot, h.h.maxHp, 'other'); } this.world.emit({ e: 'phase', phase: 'play' }); }

  private command(slot: number, c: SwarmCommand, input: readonly MoveInput[]): void {
    const s = this.state, w = this.world, me = w.heroes[slot]; if (!me?.here && c.t !== 'cheat') return;
    switch (c.t) {
      case 'pick': case 'reroll': case 'banish': case 'skip': case 'buy': case 'close': this.table.command(slot, c); return;
      case 'dash': if (s.phase === 'play' || s.phase === 'victory') this.heroes.dash(me, input[slot]); return; case 'ult': if (s.phase === 'play') this.heroes.ult(me); return;
      case 'cast': { if (s.phase !== 'play') return; const at = Number.isFinite(c.x) && Number.isFinite(c.z) ? { x: c.x!, z: c.z! } : null; if (c.slot === 'r') this.heroes.ult(me, at); else castA(w, me, at, c.id ?? 0); return; } case 'use': if (s.phase === 'play') this.places.use(slot); return;
      case 'stay': this.stay(); return; case 'speed': s.speed = c.v === 2 ? 2 : c.v === 0 ? 0 : 1; return;
      case 'ping': if (Number.isFinite(c.x) && Number.isFinite(c.z)) w.emit({ e: 'ping', by: slot, x: c.x, z: c.z, kind: Math.max(0, Math.min(9, Math.floor(c.kind) || 0)) }); return; case 'cheat': this.cheat(slot, c.what, c.v, c.id); return;
    }
  }
  /** development only: the glue lets these through when the page was opened with them */
  cheat(slot: number, what: string, v?: number, id?: string): void {
    const s = this.state, w = this.world, me = w.heroes[slot] ?? w.heroes[0], h = me.h, n = v === undefined || !Number.isFinite(v) ? undefined : v;
    switch (what) {
      case 'give': if (!id) return; if (WEAPON_IDS.includes(id as WeaponId)) { const o = h.weapons.find((q) => q.id === id), l = Math.max(1, Math.min(DRAFT.weapon, n ?? 1)); if (o) o.level = l; else h.weapons.push({ id: id as WeaponId, level: l, evolved: false, cd: 0, cdMax: 1, damage: 0, kills: 0, a: 0, b: 0 }); } else if (PASSIVE_IDS.includes(id as PassiveId)) { const o = h.passives.find((q) => q.id === id), l = Math.max(1, Math.min(DRAFT.passive, n ?? 1)); if (o) o.level = l; else h.passives.push({ id: id as PassiveId, level: l }); } else if (RELICS[id]) { if (!h.relics.includes(id)) h.relics.push(id); } else if (BOONS[id]) me.boons[id] = n ?? 1; me.refresh(s.level); return;
      case 'evolve': { const o = h.weapons.find((q) => q.id === id); if (o) { o.level = DRAFT.weapon; o.evolved = true; } else if (id && WEAPON_IDS.includes(id as WeaponId)) h.weapons.push({ id: id as WeaponId, level: DRAFT.weapon, evolved: true, cd: 0, cdMax: 1, damage: 0, kills: 0, a: 0, b: 0 }); me.refresh(s.level); return; }
      case 'level': { const to = n === undefined ? s.level + 1 : n; while (s.level < Math.min(120, to)) this.levelUp(false); return; } case 'up': s.xp = s.xpNext; return;
      case 'time': s.time = Math.max(0, n ?? s.time + 60); while (this.director.bossN < 3 && [300, 600, 840][this.director.bossN] <= s.time) this.director.bossN++; return; case 'god': w.god = n !== 0; return; case 'gold': this.drops.gold(n ?? 100); return; case 'ult': h.ult = 1; return; case 'heal': h.hp = h.maxHp; return; case 'hurt': this.heroes.strike(me, h.x, h.z + 1, n ?? 20, null); return;
      case 'kill': for (const m of w.mobs) if (!m.boss || n) w.hurt(m, 1e9, { by: slot, src: 'event', pure: true }); return; case 'spawn': { const t = (id && id in PESTS ? id : this.director.any()) as EnemyId; for (let i = 0; i < Math.min(300, n ?? 20); i++) this.director.come(t); return; } case 'elite': this.director.elite(id && id in PESTS ? id as EnemyId : undefined); return;
      case 'boss': if (id && PESTS[id as EnemyId]?.mind === 'boss') this.director.boss(n ?? 1, id as EnemyId); else this.director.boss(Math.max(0, Math.min(3, n ?? 0))); return; case 'event': { const l = Object.keys(EVENTS) as SwarmEventId[]; this.director.start(id && id in EVENTS ? id as SwarmEventId : l[Math.max(0, Math.min(l.length - 1, n ?? 0))]); return; }
      case 'trick': this.tricks.force(); return; case 'chest': this.drops.chest(slot, h.x, h.z, !!n); return; case 'lamp': case 'cursed': case 'scales': this.table.ask(what); return; case 'stall': this.table.stall(slot); return; case 'drop': if (id) w.drop(id as never, h.x + 2, h.z, n ?? 1); return; case 'dawn': s.time = Math.max(s.time, s.dawn); this.director.bossN = 3; for (const m of w.mobs) if (m.boss) w.remove(m); return; case 'down': this.heroes.strike(me, h.x, h.z, 1e6, null); return;
      default: if (what in EVENTS) this.director.start(what as SwarmEventId); else if (what in PESTS) { if (PESTS[what as EnemyId].mind === 'boss') this.director.boss(1, what as EnemyId); else for (let i = 0; i < Math.min(300, n ?? 10); i++) this.director.come(what as EnemyId); }
    }
  }

  // -------------------------------------------------------------------------------------------- people come and go, nights move house
  /** beside a friend who stands */
  private beside(h: SwarmHero): void { const n = this.world.closest(h.x, h.z, true), o = n >= 0 && n !== h.id ? this.world.heroes[n].h : null, p = this.world.free((o ?? { x: this.stage.spawn.x }).x + 1.6, (o ?? { z: this.stage.spawn.z }).z + 1, 0.5); h.x = h.px = p.x; h.z = h.pz = p.z; }
  /** missed hands: the rules choose sensibly for all but the last four, those are dealt */
  private catchUp(me: Hand, levels: number): void { for (let i = 0; i < levels - 4; i++) this.auto(me); for (let i = 0; i < Math.min(4, levels); i++) this.table.ask('level', [me.slot], DRAFT.late / 4); }
  /** `at`: the place of somebody who has left for good, when all four have been given away */
  addPlayer(p: SwarmPlayer, at = -1): number | null {
    const s = this.state, known = s.heroes.find((h) => h.playerId === p.playerId); if (known) { this.restorePlayer(known.id); return known.id; } let id = s.heroes.length; if (id > 3) { const g = at >= 0 ? s.heroes[at] : s.heroes.find((h) => h.state === 'gone'); if (!g) return null; id = g.id; }
    const h = newSwarmHero(id, p, this.stage.spawn.x, this.stage.spawn.z); s.heroes[id] = h; this.beside(h); const me = this.sit(h, p, true); if (s.draft) { s.draft.options[id] = []; s.draft.picked[id] = -1; } me.safe = this.world.now + 4; me.missed = s.level; h.gold = Math.round(Math.min(...s.heroes.filter((q) => q.id !== id && q.state !== 'gone').map((q) => q.gold), 200) * 0.5) || 0; this.sun(); this.catchUp(me, s.level - 1); return id;
  }
  removePlayer(slot: number): void { const s = this.state, me = this.world.heroes[slot]; if (!me || me.h.state === 'gone') return; me.h.state = 'gone'; me.h.buffs.length = 0; me.h.ultT = 0; castsOver(me.h, s.time); me.missed = s.level; this.sun(); this.world.forget(slot); for (const m of this.world.mobs) if (m.to === slot) m.think = 0; }
  restorePlayer(slot: number): void { const me = this.world.heroes[slot]; if (!me || me.h.state !== 'gone') return; const h = me.h; h.state = 'alive'; h.hp = Math.max(h.hp, h.maxHp * 0.5); me.dirty = true; me.safe = this.world.now + 3; this.beside(h); this.sun(); this.catchUp(me, this.state.level - me.missed); me.missed = this.state.level; }
  /** Plain JSON without the crowd: what is in the air stays behind. */
  save(): SwarmSave {
    const s = this.state, w = this.world, bosses = w.mobs.filter((m) => m.boss && !m.dead).map((m) => ({ type: m.type, share: m.f.hp / m.f.maxHp, great: m.phase === 9, first: m.phase === 8 })); const state = JSON.parse(JSON.stringify({ ...s, foes: [], shots: [], areas: [], helpers: [], drops: s.drops.filter((d) => d.kind === 'chest' || d.kind === 'goldchest').map((d) => ({ ...d, to: -1 })), bosses: [], draft: null, chest: null, shop: null, event: '', eventT: 0, spot: null, phase: s.phase === 'draft' || s.phase === 'chest' ? 'play' : s.phase })) as SwarmState;
    state.shrines = state.shrines.filter((q) => q.id < 100); for (const q of state.shrines) if (q.kind === 'cursed' && q.state === 'busy') { q.state = 'idle'; q.t = 0; q.p = 0; } const open = s.draft && s.draft.why === 'level' ? 1 : 0;
    return { v: 1, setup: JSON.parse(JSON.stringify({ ...this.setup, players: s.heroes.map((h, i) => ({ playerId: h.playerId, name: h.name, hero: h.hero, color: h.color, kit: w.heroes[i].kit })) })) as SwarmSetup, state, hands: w.heroes.map((h) => ({ boons: { ...h.boons }, mem: { ...h.mem }, owed: h.owed, given: h.given })), banned: this.table.banned.map((b) => [...b]), seq: this.table.seq, pending: this.table.pending + open, clocks: this.director.clocks(), rng: w.rng.state, nextId: w.nextId, bosses };
  }
  static load(save: SwarmSave, stage: StageDef): SwarmSim {
    const q = JSON.parse(JSON.stringify(save)) as SwarmSave, sim = new SwarmSim(q.setup, stage, q.state), w = sim.world, s = sim.state; w.rng.state = q.rng; w.nextId = q.nextId + 1000; for (const d of s.drops) { void d; w.dropsX.push({ v: 0, t: 0 }); }
    s.heroes.forEach((h, i) => { const me = sim.sit(h, q.setup.players[i], false), k = q.hands[i]; me.boons = k.boons; me.mem = k.mem; me.owed = k.owed; me.given = k.given; me.missed = s.level; h.buffs = []; h.ultT = 0; castsOver(h, s.time); me.refresh(s.level); me.safe = s.time + 3; }); q.banned.forEach((b, i) => b.forEach((id) => sim.table.banned[i].add(id))); sim.table.seq = q.seq + 10; for (let i = 0; i < q.pending; i++) sim.table.ask('level'); sim.director.wind(q.clocks); sim.director.tune();
    for (const h of s.shrines) if (h.kind === 'lamp' && h.state === 'done') w.area({ kind: 'light', owner: Math.max(0, h.by), src: 'event', x: h.x, z: h.z, r: h.r, dur: 1e5 }); for (const b of q.bosses) { sim.director.boss(b.great ? 2 : b.first ? 0 : 1, b.type); const m = w.mobs[w.mobs.length - 1]; m.f.hp = m.f.maxHp * Math.max(0.05, b.share); } return sim;
  }
}
export { FF };
