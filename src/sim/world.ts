/** Internal world shared by the sim modules: mobs, damage, statuses, zones, shots, spatial queries. Plain-data mirror in `state`. */
import { ELITE, ENEMIES, type EnemyDef } from '@/content/enemies';
import { DIFFICULTIES, type DifficultyDef } from '@/content/difficulty';
import { mutatorMods, type MutatorMods } from '@/content/mutators';
import type { TowerStats } from '@/content/towers';
import { clamp } from '@/core/math';
import { Rng } from '@/core/rng';
import type { LevelDef } from '@/levels/types';
import { bare, pairs } from './bless';
import { elementMul, elementOf, elCode, mark, order, type Deal } from './elements';
import { sew } from './heroes';
import { weaponEl } from './heroes/core';
import type { HeroMods, TeamMods } from './mods';
import { doorMul, MONSTER_SIM } from './monsters';
import { navOf, type Nav } from './nav';
import { gateS, GATE_GRACE, Path } from './path';
import { taken } from './states';
import type { Signal } from './towers/pick';
import { EF, TICK, type EnemyAct, type EnemyId, type GameState, type Hero, type HitSrc, type MoveInput, type Pickup, type Projectile, type ProjectileKind, type RunSetup, type SimEvent, type Soldier, type Tower, type Zone, type ZoneKind } from './types';
import { born } from './xp';

export type { Deal, HitSrc };
/** Nothing special: the element is looked up from whoever deals it, no reaction is spoken for, nothing jumps on. */
export const NO_DEAL: Deal = Object.freeze({ el: -1, great: null, jump: null });
/** Who reads which of the lists that `query` hands out, so that no loop is pulled away under another one. */
export const Q = { shots: 0, heroes: 1, enemies: 2, zones: 3, cast: 4, towers: 5, elements: 6, yours: 7 } as const;
/** A list made from everybody's own file, by kind: `part` of each rule book in the tables, put together the first time it is asked for. Two that claim the same kind are a mistake, and it says so at once. */
export function registry<K extends string, T>(part: 'zones' | 'soldiers' | 'shots', tables: () => object[]): (kind: K) => T | undefined {
  let all: Partial<Record<K, T>> | null = null;
  return (kind) => { if (!all) { const made: Partial<Record<K, T>> = {}; for (const t of tables()) for (const s of Object.values(t) as { [P in typeof part]?: Partial<Record<K, T>> }[]) for (const k in s?.[part]) { if (made[k as K]) throw new Error(`two rules for ${part}: ${k}`); made[k as K] = s[part]![k as K]; } all = made; } return all[kind]; };
}
export const SEG = { n: 9, gap: 0.95 };
/** What is left of a push when a raised door has caught the blow. */
const PUSHED = 0.25;

export interface Mob {
  e: Enemy_; d: EnemyDef; r: number; h: number; y: number; vx: number; vz: number; dead: boolean;
  elite: boolean; boss: boolean; air: boolean; path: Path; /** road; raid: off the road after coins or a tower; flee: home with the loot; return: walking back to the road; lamp: there */ mode: 'road' | 'raid' | 'flee' | 'return' | 'lamp';
  /** in the dark behind the gate / outside, but nobody shoots yet */ inside: boolean; fresh: boolean; /** seconds a boss still waits in the dark */ hold: number; /** a boss at the Lamp: its jaws close at this moment (0 = not gaping), bites it has had, units it still walks back */ gnaw: number; fed: number; turn: number; prey: Pickup | null; seat: TowerX | null; hurry: number; dazzleT: number; /** chilled by a Snow Globe */ coldT: number; /** heroes (bits by slot) whose shots have hit it */ met: number; /** may not go off again before this (Volatile Perfume) */ perfT: number; /** caught fire in a Midsummer bonfire */ tinderT: number; tinderBy: number; tinder: number; /** share of the damage passed on along the thread */ stitchK: number; /** wet with ink until then, whose, and what its neighbours get when it falls */ inkT: number; inkBy: number; ink: number;
  armour: number; bounty: number; bite: number; lamp: number; base: number; cc: number; hpMul: number;
  // statuses (times are absolute sim times)
  aura: number; slow: number; slowT: number; stunT: number; freezeT: number; sleepT: number; confT: number; confImm: number; ccN: number; ccT: number;
  burn: number; burnN: number; burnT: number; burnBy: number; poison: number; poisonT: number; poisonBy: number; stitch: number; stitchT: number; brittle: number; brittleT: number; chillImm: number;
  push: number; kb: number; held: Soldier | null; /** how long it has been held, how often it has got away, and until when nobody can get hold of it */ grip: number; grips: number; slipT: number; atk: number; ab: number; ab2: number; timer: number; phase: number; burrow: number; roll: number; target: number; leash: number; stings: number;
  dot: number; dotT: number; dotSrc: HitSrc; dotBy: number; haste: number; laneT: number; tie: number; q: number; segs: Float32Array | null; /** links that are out of the gate */ segN: number; ang: number; bag: number; tx: number; tz: number; healT: number; first: boolean; expose: number; block: number;
  // elements (sim/elements.ts): since when it wears its mark and whose, the last one it had, its pause after a reaction, cracked armour, ripe for the next
  markT: number; markBy: number; last: number; reactT: number; crackT: number; ripe: number;
  // states (sim/states.ts): until when it is rooted, lifted, held down and may not be brought down again; lured and to where, deaf to lures; hunted by whom and how much; blinded; how far it has been moved lately
  rootT: number; liftT: number; downT: number; downImm: number; lureT: number; lx: number; lz: number; deafT: number; huntT: number; huntBy: number; huntK: number; blindT: number; movedT: number; moved: number;
  /** eight places it has been, path s x z, one each half second; only while a Rune is in the team */ past: Float32Array | null;
  // monsters (sim/monsters): what it is up to, veiled, on guard and low until then
  plan: { s: number; road: number; rs: number; x: number; z: number } | null; veilT: number; guardT: number; lowT: number;
  // towers: roads it has been sent back on (bit by plot), blown aside, a toad until then and not again before; when each ring of moons last touched it, by tower id
  arch: number; gustT: number; toadT: number; toadAgain: number; orb: number[];
  /** what the team learns from it (sim/xp.ts) */ xp: number;
}
type Enemy_ = import('./types').Enemy;
export interface Shot {
  p: Projectile; dmg: number; ap: number; src: HitSrc; ttl: number; lob: boolean; tt: number; tx: number; ty: number; tz: number; target: number;
  pierce: number; bounce: number; bounceMul: number; hits: number[]; w: number; splash: number; splashR: number; knock: number; hero: HeroX | null; stun: number; r: number; beads: number; beadDmg: number;
  airMul: number; poison: number; tower: TowerX | null; onLand: ((s: Shot) => void) | null; burn: number; g: number; fresh: boolean; airOnly: boolean; /** cracks shells: extra damage taken, and for how long */ crack: number; crackT: number; /** finds its own way: turns after its target, and looks for another when that one is gone */ seek: boolean; /** aimed by hand: hits whoever it passes, also far over its head */ flat: boolean; /** what held when it was made */ deal: Deal;
}
export interface HeroX {
  h: Hero; perks: string[]; talents: ReadonlySet<string>; m: HeroMods; input: MoveInput | undefined;
  // the weapon: seconds until the next attack, how many there have been, what the hand points at in this tick
  cd: number; attacks: number; bigReady: boolean; crane: number; seen: { focus: Mob | null; x: number; z: number; aimed: boolean };
  hasteT: number; haste: number; dashEnd: number; walked: number; charged: boolean; mechRate: number; aura: number; /** on everything this one deals */ mul: number;
  /** seconds of rest that must still pass whatever helps, a b c r (sim/cast.ts) */ least: [number, number, number, number]; /** how many casts of each, for abilities that take turns */ casts: [number, number, number, number];
  // elements: when this one's last reaction was, and how much shorter the pause is
  reactT: number; quick: number; /** how much faster than others this one shakes towers free */ free: number; /** seconds she still hangs in the air (Skyward Cut) */ up: number;
  latch: boolean; deniedT: number; pourEv: number;
}
export interface TowerX {
  t: Tower; st: TowerStats; cd: number; rate: number; mechRate: number; keyT: number; key: number; targets: number[]; ramps: number[]; sweep: number; drum: number; music: number; soldiers: SoldierX[]; respawn: number; /** soldiers still to march out after building or improving */ muster: number; rally: { x: number; z: number; path: number; s: number } | null; blocks: { path: number; s: number }[]; zone: Zone | null; high: boolean; /** soldiers keep step with a music box */ tuned: boolean; dust: number; range: number; tick: number; /** may not be knocked out of true again before this */ shakeT: number;
  // what its hits carry this tick, and what towers near it do for it: reach and damage as factors, shorter pause between reactions
  el: number; reach: number; hit: number; quick: number; reactT: number;
  /** seconds to the great moment */ actCd: number; /** souls, charges; travels as Tower.ramp */ store: number; /** nobody passes before this */ passT: number;
  // what Wardens do for it, each thing in one field
  /** On My Mark */ signal: Signal | null; /** more damage, until then. A new one counts only if it is larger or the old one is over */ hard: { k: number; t: number } | null;
  /** Temper: so many blows count `mul`. A new one replaces the old one */ temper: { n: number; t: number; mul: number; form: string; by: number } | null; /** Lifeline: ignores armour, reaches further, cannot be jammed */ line: { t: number; far: number } | null; /** cannot be jammed until then */ free: number;
}
export interface SoldierX { s: Soldier; hx: number; hz: number; target: Mob | null; dmg: number; cd: number; period: number; cleave: number; ap: number; src: TowerX | HeroX | null; by: number; idle: number; slot: number; /** caught in silk until then */ webT: number; /** goes off with a bang when it leaves: radius, damage */ keg: number; kegDmg: number; /** one that only runs: along this road from s, over whom, how wide */ run: { path: Path; s: number; hits: Set<number>; width: number; stun: number; /** seconds before it sets off */ wait: number; /** frost riders */ rime: boolean } | null; /** what held when it was made */ deal: Deal }
export interface ZoneX { z: Zone; dps: number; slow: number; by: number; src: HitSrc; tick: number; mul: number; follow: Tower | null; /** moves along with the pests under it at this speed */ chase: number; prey: Mob | null; /** towers near it are hurried along: radius, rate */ boostR: number; boost: number; /** what happens when its time is up */ onEnd: (() => void) | null; /** Rune's blot: where its middle is along each road and each flyway, -1 = too far off */ pull: { road: number[]; air: number[] } | null; /** what held when it was made */ deal: Deal }

/** Uniform grid over the diorama, rebuilt once per tick. */
const CELL = 3, HALF = 48, W = Math.ceil((2 * HALF) / CELL);
export class World {
  readonly state!: GameState; readonly paths: Path[]; readonly airPaths: Path[];
  rng: Rng; ev: SimEvent[] = []; nextId = 1; time = 0;
  mobs: Mob[] = []; byId = new Map<number, Mob>(); shots: Shot[] = []; heroes: HeroX[] = []; towers: TowerX[] = []; zones: ZoneX[] = []; soldiers: SoldierX[] = [];
  team!: TeamMods; mut: MutatorMods; diff: DifficultyDef; hpMul = 1; /** what ordinary pests pay this wave, 1 = as listed */ pay = 1; /** shells grow thicker as the evening goes on */ shell = 1; biteMul = 1; coinCarry = 0; lampX: number; lampZ: number;
  dimT = -1; /** damage done by the Lamp's own light */ lampDealt = 0; later: { t: number; f: () => void; deal: Deal }[] = [];
  /** what is being dealt, beside the number. Whoever makes a shot, a zone, a soldier or an after() passes it on by itself */ deal: Deal = NO_DEAL;
  /** where the blow comes from, when that is not where its owner stands; muted = from nowhere in particular: a door does not help */ origin = { x: 0, z: 0, on: false }; muted = false;
  /** experience per weight point of this wave */ per = 0; /** coins on the side that may still be handed out in this wave */ extraLeft = 0; /** what onKill should count beside the kill */ killer: 'keg' | '' = '';
  private head = new Int32Array(W * W).fill(-1); private next = new Int32Array(1024); private cellMob: Mob[] = []; private cx = new Float32Array(1024); private cz = new Float32Array(1024); private nCell = 0; private stamp = 1;
  readonly nav: Nav;
  private hGrid = new Float32Array(385 * 385).fill(NaN);
  constructor(readonly setup: RunSetup, readonly def: LevelDef) {
    this.rng = new Rng(setup.seed); this.paths = def.paths.map((p, i) => new Path(p.pts, p.width, i, false, gateS(p), p.gate?.w)); def.paths.forEach((p, i) => { this.paths[i].brisk = p.gate?.brisk ?? null; }); this.airPaths = (def.airPaths.length ? def.airPaths : def.paths).map((p, i) => new Path(p.pts, p.width, i, true, gateS(p), p.gate?.w));
    this.mut = mutatorMods(setup.mutators); this.diff = DIFFICULTIES[setup.difficulty]; this.lampX = def.lamp.x; this.lampZ = def.lamp.z; this.nav = navOf(def);
  }
  emit(e: SimEvent): void { this.ev.push(e); }
  /** Runs f with these parts of the deal changed, and puts the old one back. */
  with<T>(d: Partial<Deal>, f: () => T): T { const was = this.deal; this.deal = { ...was, ...d }; try { return f(); } finally { this.deal = was; } }
  /** Everything dealt in f comes from this place. */
  from<T>(x: number, z: number, f: () => T): T { const was = this.origin; this.origin = { x, z, on: true }; try { return f(); } finally { this.origin = was; } }
  /** Everything dealt in f comes from nowhere in particular. */
  mute<T>(f: () => T): T { const was = this.muted; this.muted = true; try { return f(); } finally { this.muted = was; } }
  /** One blow of a tower. Every tower wraps each of its blows in this: Temper is spent here. */
  blow(x: TowerX, f: (mul: number) => void): void { const T = x.temper; if (!T || T.n <= 0 || T.t <= this.time) { f(1); return; } T.n--; this.with({ jump: { by: T.by, left: 1 } }, () => f(T.mul)); }
  /** Ground height, cached on a quarter-unit grid. */
  ground(x: number, z: number): number {
    const i = Math.round((x + HALF) * 4), j = Math.round((z + HALF) * 4); if (!(i >= 0 && j >= 0 && i < 385 && j < 385)) return 0;
    const k = j * 385 + i; let v = this.hGrid[k]; if (v !== v) { v = this.def.height(i / 4 - HALF, j / 4 - HALF); if (!Number.isFinite(v)) v = 0; this.hGrid[k] = v; } return v;
  }

  // ---------- spatial hash ----------
  rebuild(): void {
    this.head.fill(-1); this.nCell = 0; this.cellMob.length = 0;
    for (const m of this.mobs) { if (m.dead || m.inside || m.fresh) continue; this.put(m, m.e.x, m.e.z); if (m.segs) for (let i = 0; i < m.segN * 2; i += 2) this.put(m, m.segs[i], m.segs[i + 1]); }
  }
  private put(m: Mob, x: number, z: number): void {
    if (this.nCell >= this.next.length) { const n = new Int32Array(this.next.length * 2); n.set(this.next); this.next = n; const a = new Float32Array(n.length); a.set(this.cx); this.cx = a; const b = new Float32Array(n.length); b.set(this.cz); this.cz = b; }
    const i = clamp(((x + HALF) / CELL) | 0, 0, W - 1), j = clamp(((z + HALF) / CELL) | 0, 0, W - 1), k = j * W + i, n = this.nCell++;
    this.cellMob[n] = m; this.cx[n] = x; this.cz[n] = z; this.next[n] = this.head[k]; this.head[k] = n;
  }
  /** Living, touchable mobs whose body overlaps the circle. The returned array is reused per `slot`. */
  query(x: number, z: number, r: number, slot = 0): Mob[] {
    const out = this.buf[slot]; out.length = 0; const R = r + 2; const st = ++this.stamp;
    const i0 = clamp(((x - R + HALF) / CELL) | 0, 0, W - 1), i1 = clamp(((x + R + HALF) / CELL) | 0, 0, W - 1), j0 = clamp(((z - R + HALF) / CELL) | 0, 0, W - 1), j1 = clamp(((z + R + HALF) / CELL) | 0, 0, W - 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (let n = this.head[j * W + i]; n >= 0; n = this.next[n]) {
      const m = this.cellMob[n]; if (m.q === st || m.dead || m.burrow > 0) continue; const dx = this.cx[n] - x, dz = this.cz[n] - z, rr = r + m.r; if (dx * dx + dz * dz <= rr * rr) { m.q = st; out.push(m); }
    }
    return out;
  }
  private buf: Mob[][] = [[], [], [], [], [], [], [], []];
  /** query() without those nobody can see. For choosing a target; query() stays for everything that hits an area, a line or a spot. */
  spot(x: number, z: number, r: number, slot = 0): Mob[] { const l = this.query(x, z, r, slot); let n = 0; for (let i = 0; i < l.length; i++) if (!(l[i].e.flags & EF.HIDDEN)) l[n++] = l[i]; l.length = n; return l; }
  /** Those in the earth. */
  under(x: number, z: number, r: number): Mob[] { return this.mobs.filter((m) => !m.dead && !this.safe(m) && m.burrow > 0 && (m.e.x - x) ** 2 + (m.e.z - z) ** 2 <= (r + m.r) ** 2); }
  /** Squared distance from a point to the closest part of a mob (long bodies count). */
  dist2(m: Mob, x: number, z: number): number {
    let b = (m.e.x - x) ** 2 + (m.e.z - z) ** 2; if (m.segs) for (let i = 0; i < m.segN * 2; i += 2) { const d = (m.segs[i] - x) ** 2 + (m.segs[i + 1] - z) ** 2; if (d < b) b = d; } return b;
  }
  remaining(m: Mob): number { return m.path.length - m.e.s; }
  /** Nothing in the game may touch a pest that is still in its gate or has only just stepped out. */
  safe(m: Mob): boolean { return m.inside || m.fresh; }

  // ---------- prediction ----------
  private ps = { x: 0, z: 0, tx: 0, tz: 0 };
  /** Where a mob will be in `t` seconds: along its road if it walks one. */
  predict(m: Mob, t: number): { x: number; z: number } {
    if (m.mode === 'road' && m.e.speed > 0.01) { const p = m.path.at(Math.min(m.path.length, m.e.s + (m.confT > this.time ? -1 : 1) * m.e.speed * t), m.e.lane, this.ps); return { x: p.x, z: p.z }; }
    return { x: m.e.x + m.vx * t, z: m.e.z + m.vz * t };
  }

  // ---------- damage & statuses ----------
  /** `by`: hero slot, 100+tower id, or -1. Returns the damage that got through. */
  damage(m: Mob, amt: number, src: HitSrc, by: number, ap = 0, crit = false, dot = false, shared = false): number {
    if (m.dead || m.inside || m.fresh || (m.burrow > 0 && src !== 'mech') || !(amt > 0)) return 0; const t = this.time, e = m.e, D = this.deal, el = dot && src === 'fire' ? 1 : dot && src === 'smoke' ? 4 : D.el >= 0 ? D.el : this.elOf(by);   // burning is fire and poison is wild, whoever lit it
    if (el > 0 && !dot && !shared && src !== 'react' && src !== 'mech' && src !== 'keg') mark(this, m, el, by, D.great);
    amt *= taken(this, m); if (m.sleepT > t) amt *= 1.4;
    amt = pairs(this, m, amt, src, by, crit); if (by >= 100 && bare(this, m, src)) ap = 99;
    let door = 1; if (!this.muted) { door = doorMul(this, m, by); amt *= door; }
    let shell = m.armour; if (m.crackT > t) shell *= m.boss ? 0.6 : 0.3; if (e.type === 'wyvern' && !this.isAir(m)) shell *= 0.5; shell = shell + (m.roll > 0 ? 8 : 0) + (e.act === 'curl' ? 25 : 0);
    const a = src === 'smoke' || e.act === 'pant' ? 0 : Math.max(0, shell - ap);
    if (dot) amt *= 1 - a / (a + 22); else amt = Math.max(amt * 0.25, amt - a);
    amt *= elementMul(this, m, el);
    const raw = amt;
    if (e.shield > 0) { const s = Math.min(e.shield, amt); e.shield -= s; amt -= s; if (e.shield <= 0) { e.shield = 0; this.emit({ e: 'shieldbreak', id: e.id, x: e.x, z: e.z }); } }
    const eff = Math.min(e.hp, amt) + (raw - amt); e.hp -= amt; this.credit(by, eff);
    if (dot) { if (m.dot === 0) { m.dotT = t; } m.dot += raw; m.dotSrc = src; m.dotBy = by; }
    else { e.hitT = t; const hit: Extract<SimEvent, { e: 'hit' }> = { e: 'hit', id: e.id, x: e.x, y: m.y, z: e.z, dmg: Math.round(raw * 10) / 10, crit, src }; if (door < 1) hit.g = 1; this.emit(hit); }
    if (!shared && m.stitchT > t) sew(this, m, eff, src, by, dot);   // along the thread: from no side
    if (e.hp <= 0 && !m.dead) this.kill(m, by); const J = D.jump; if (J && J.left > 0 && !dot && !shared) this.jump(m, raw * 0.5, J); return eff;
  }
  /** A tempered blow goes on to the nearest other within three steps, for half, as storm. It comes from the one that was hit, not from the tower. */
  private jump(m: Mob, dmg: number, J: { by: number; left: number }): void { J.left--; let b: Mob | null = null, bd = 1e9; for (const o of this.query(m.e.x, m.e.z, 3, Q.elements)) { if (o === m) continue; const d = (o.e.x - m.e.x) ** 2 + (o.e.z - m.e.z) ** 2; if (d < bd) { bd = d; b = o; } } if (b) { const o = b; this.with({ el: elCode('storm'), jump: null }, () => this.from(m.e.x, m.e.z, () => this.damage(o, dmg, 'spark', J.by))); } }
  /** What a blow of this one carries when nobody has said otherwise. */
  private elOf(by: number): number { if (by < 0) return 0; if (by < 100) { const h = this.heroes[by]; return h ? weaponEl(this, h) : 0; } const t = this.towerOf(by); return t ? t.el || elCode(elementOf(t.t)) : 0; }
  private credit(by: number, dmg: number): void { if (by < 0) return; if (by < 100) { const h = this.heroes[by]; if (h) h.h.damage += dmg; } else { const t = this.towerOf(by); if (t) t.t.damage += dmg; } }
  towerOf(by: number): TowerX | undefined { for (const t of this.towers) if (t.t.id === by - 100) return t; return undefined; }
  flushDot(m: Mob): void { if (m.dot > 0 && this.time - m.dotT >= 0.45) { const e = m.e; e.hitT = this.time; this.emit({ e: 'hit', id: e.id, x: e.x, y: m.y, z: e.z, dmg: Math.round(m.dot * 10) / 10, crit: false, src: m.dotSrc }); m.dot = 0; } }
  /** Set by the sim: loot, splitting, stats. */
  onKill: (m: Mob, by: number) => void = () => { /* wired in Sim */ };
  kill(m: Mob, by: number): void { if (m.dead) return; m.dead = true; m.e.hp = 0; this.onKill(m, by); }
  /** no spider throws silk at towers before this */ webT = -1;
  slow(m: Mob, mul: number, dur: number): void { if (mul >= 1) return; if (m.slowT < this.time || mul <= m.slow) { m.slow = mul; m.slowT = this.time + dur; } else if (mul < 1 && m.slow - mul > -0.05) m.slowT = Math.max(m.slowT, this.time + dur); }
  /** Hard crowd control with diminishing returns. */
  stun(m: Mob, dur: number, kind: 'stun' | 'freeze' | 'sleep'): number {
    if (m.dead || m.burrow > 0 || m.inside || m.fresh) return 0; const t = this.time; if (t > m.ccT) m.ccN = 0; dur *= m.cc * Math.pow(0.62, m.ccN); if (dur < 0.12) return 0;
    const u = t + dur; if (kind === 'stun') m.stunT = Math.max(m.stunT, u); else if (kind === 'freeze') m.freezeT = Math.max(m.freezeT, u); else m.sleepT = Math.max(m.sleepT, u);
    m.ccN++; m.ccT = u + 6; m.roll = 0; return dur;
  }
  confuse(m: Mob, dur: number): boolean { const t = this.time; if (m.boss || m.mode !== 'road' || t < m.confImm) return false; m.confT = t + dur * m.cc; m.confImm = t + dur + 6.5; return true; }
  burn(m: Mob, dps: number, dur: number, by: number): void { const t = this.time; if (m.burnT < t) { m.burnN = 0; m.burn = 0; } m.burn = Math.max(m.burn, dps); m.burnN = Math.min(3, m.burnN + 1); m.burnT = t + dur; m.burnBy = by; }
  poison(m: Mob, dps: number, dur: number, by: number): void { const t = this.time; if (m.poisonT < t || dps >= m.poison) { m.poison = dps; m.poisonBy = by; } m.poisonT = Math.max(m.poisonT, t + dur); }
  /** Is this blow stopped by a raised door? Asked with the same origin as damage(), so before or after it makes no difference. */
  caught(m: Mob, by: number): boolean { return !this.muted && doorMul(this, m, by) < 1; }
  /** `by`: whose blow throws it, if it is one: a door that has caught it holds most of the push as well. */
  knock(m: Mob, dist: number, by?: number): void { if (by !== undefined && this.caught(m, by)) dist *= PUSHED; m.kb = Math.min(8, m.kb + dist * (m.boss ? 0.12 : m.d.cost > 8 ? 0.4 : 1)); }
  isAir(m: Mob): boolean { return m.e.alt > 1.25; }
  /** Everything in a circle; damage falls to 60 % at the rim. It comes from the middle of the circle, whoever has thrown it. */
  blast(x: number, z: number, r: number, dmg: number, src: HitSrc, by: number, o: { ap?: number; stun?: number; knock?: number; ground?: boolean; airMul?: number; flat?: boolean; skip?: number } = {}): number {
    return this.from(x, z, () => { let n = 0; for (const m of order(this, [...this.query(x, z, r, Q.zones)], this.deal.el, by)) {
      const air = this.isAir(m); if (o.ground && air) continue; if (m.e.id === o.skip) continue; const f = o.flat ? 1 : 1 - 0.4 * clamp((Math.sqrt(this.dist2(m, x, z)) - m.r) / r, 0, 1);
      if (o.stun) this.stun(m, o.stun, 'stun'); if (o.knock) this.knock(m, o.knock, by); this.damage(m, dmg * f * (air ? o.airMul ?? 1 : 1), src, by, o.ap ?? 0); n++;
    } return n; });
  }
  addZone(kind: ZoneKind, x: number, z: number, r: number, dur: number, owner: number, o: Partial<ZoneX> = {}): ZoneX {
    const z2: Zone = { id: this.nextId++, kind, x, z, r, t: 0, dur, owner, dir: 0, len: 0, path: -1, v: 0, p: 0 }; this.state.zones.push(z2); const zx: ZoneX = { z: z2, dps: 0, slow: 1, by: owner, src: 'fire', tick: 0, mul: 1, follow: null, chase: 0, prey: null, boostR: 0, boost: 0, onEnd: null, pull: null, deal: this.deal, ...o }; this.zones.push(zx); return zx;
  }

  // ---------- pests ----------
  /** Born at s = 0 in the dark of a gate, or with `out` in the open next to its parent. */
  spawn(type: EnemyId, path: number, s: number, o: { hp?: number; elite?: boolean; lane?: number; alt?: number; bounty?: number; out?: boolean; /** it stood in the plan of the wave: the team learns from it */ planned?: boolean } = {}): Mob {
    const d = ENEMIES[type], air = d.alt > 0, P = air ? this.airPaths : this.paths, p = P[clamp(path, 0, P.length - 1)], el = !!o.elite; const r = this.rng;
    const scale = (el ? ELITE.scale : 1) * (d.boss ? 1 : r.range(0.93, 1.07)) * (d.boss ? 1 : this.mut.scale); const hp = Math.max(1, d.hp * (o.hp ?? this.hpMul) * (el ? (d.cost >= 8 ? ELITE.heavyHp : ELITE.hp) : 1)), sh = d.shield * (o.hp ?? this.hpMul) * (el ? (d.cost >= 8 ? ELITE.heavyHp : ELITE.hp) : 1);
    const lane = o.lane ?? r.range(-0.5, 0.5) * Math.max(0.2, p.width - d.radius * 2.2); if (o.out) s = Math.max(s, p.gate + d.radius * scale + 0.05); const inside = s <= p.gate + d.radius * scale, narrow = Math.max(0.05, p.gateW * 0.5 - d.radius * scale), lane0 = inside ? clamp(lane, -narrow, narrow) : lane; const q = p.at(s, lane0), dir = Math.atan2(q.tx, q.tz);
    const e: Enemy_ = { id: this.nextId++, type, x: q.x, z: q.z, px: q.x, pz: q.z, dir, pdir: dir, alt: o.alt ?? d.alt, hp, maxHp: hp, shield: sh, maxShield: sh, path: p.id, s, lane: lane0, speed: 0, walk: r.range(0, 3), flags: (el ? EF.ELITE : 0) | (inside ? EF.INSIDE : 0), scale, hitT: -9, bornT: this.time, act: '', actT: 0, actD: 0, mark: 0, held: 0 };
    const m: Mob = {
      e, d, r: d.radius * scale, h: d.height * scale, y: this.ground(q.x, q.z) + d.alt + d.height * scale * 0.5, vx: 0, vz: 0, dead: false, elite: el, boss: !!d.boss, air, path: p, mode: 'road', inside, fresh: !o.out && s <= p.gate + d.radius * scale + GATE_GRACE, hold: 0, gnaw: 0, fed: 0, turn: 0, prey: null, seat: null, hurry: 1, dazzleT: -1, coldT: -1, met: 0, perfT: 0, tinderT: -1, tinderBy: -1, tinder: 0, stitchK: 0.45, inkT: -1, inkBy: -1, ink: 0,
      armour: (d.armour + (el ? ELITE.armour : 0)) * this.shell + this.mut.armour, bounty: d.bounty * (o.bounty ?? (d.boss ? 1 : this.pay)) * (el ? (d.cost >= 8 ? ELITE.heavyBounty : ELITE.bounty) : 1), bite: d.bite * this.biteMul * (el ? ELITE.bite : 1), lamp: d.lamp * this.diff.lamp * (el ? ELITE.lamp : 1), base: d.speed * (air ? clamp(p.length / 62, 0.62, 1.05) : 1) * this.diff.speed * this.mut.speed * (el ? ELITE.speed : 1) * (d.boss ? 1 : r.range(0.94, 1.06)), cc: d.cc * (el ? ELITE.cc : 1), hpMul: o.hp ?? this.hpMul,
      aura: 1, slow: 1, slowT: -1, stunT: -1, freezeT: -1, sleepT: -1, confT: -1, confImm: -1, ccN: 0, ccT: -1, burn: 0, burnN: 0, burnT: -1, burnBy: -1, poison: 0, poisonT: -1, poisonBy: -1, stitch: 0, stitchT: -1, brittle: 0, brittleT: -1, chillImm: -1,
      push: 0, kb: 0, held: null, grip: 0, grips: 0, slipT: 0, atk: r.range(0, 0.6), ab: r.range(1.5, 5), ab2: 6, timer: 0, phase: 0, burrow: 0, roll: 0, target: -1, leash: 0, stings: 0, dot: 0, dotT: 0, dotSrc: 'fire', dotBy: -1, haste: 1, laneT: lane, tie: r.next(), q: 0, segs: type === 'centipede' ? new Float32Array(SEG.n * 2) : null, segN: 0, ang: r.range(0, 6.28), bag: 0, tx: 0, tz: 0, healT: -9, first: true, expose: 0, block: -1,
      markT: -1, markBy: -1, last: 0, reactT: -1, crackT: -1, ripe: 0, rootT: -1, liftT: -1, downT: -1, downImm: -1, lureT: -1, lx: 0, lz: 0, deafT: -1, huntT: -1, huntBy: -1, huntK: 0, blindT: -1, movedT: -1, moved: 0, past: null, plan: null, veilT: -1, guardT: -1, lowT: -1, arch: 0, gustT: -1, toadT: -1, toadAgain: -1, orb: [], xp: 0,
    };
    if (m.segs) for (let i = 0; i < SEG.n; i++) { m.segs[i * 2] = q.x; m.segs[i * 2 + 1] = q.z; }
    this.state.enemies.push(e); this.mobs.push(m); this.byId.set(e.id, m); if (!inside) this.appear(m);
    born(this, m, !!o.planned); MONSTER_SIM[type]?.born?.(this, m); return m;
  }
  /** It has stepped into the light. */
  appear(m: Mob): void { const e = m.e; m.inside = false; this.emit({ e: 'spawn', id: e.id, type: e.type, x: e.x, z: e.z }); if (m.boss) { this.emit({ e: 'boss', id: e.id, type: e.type }); if (!this.state.bossId) this.state.bossId = e.id; } }
  act(m: Mob, act: EnemyAct, dur: number): void { m.e.act = act; m.e.actT = this.time; m.e.actD = dur; if (act) this.emit({ e: 'act', id: m.e.id, act, x: m.e.x, z: m.e.z, dur }); }

  // ---------- coins ----------
  dropCoins(x: number, z: number, value: number, spread = 0.8): void {
    this.coinCarry += value; let n = Math.floor(this.coinCarry); if (n <= 0) return; this.coinCarry -= n; const s = this.state;
    if (s.pickups.length > 160) { for (const p of s.pickups) if (p.kind === 'bigcoin' && p.to < 0) { p.value += n; return; } }
    const q = this.nav.snap(x, z); x = q.x; z = q.z;   // never where nobody can fetch them
    if (n >= 8) { const k = Math.min(12, Math.ceil(n / 7)), each = Math.floor(n / k); for (let i = 0; i < k; i++) this.pickup('bigcoin', x, z, each, spread); n -= k * each; }
    while (n > 0) { const k = n > 5 ? 2 : 1; this.pickup('coin', x, z, k, spread); n -= k; }
  }
  pickup(kind: Pickup['kind'], x: number, z: number, value: number, spread: number): void {
    const r = this.rng, a = r.range(0, 6.283), d = Math.sqrt(r.next()) * spread; let px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d; if (!this.nav.walkable(px, pz)) { px = x; pz = z; }
    this.state.pickups.push({ id: this.nextId++, kind, x: px, z: pz, px, pz, value, bornT: this.time, to: -1 }); if (kind === 'coin' || kind === 'bigcoin' || kind === 'silver') this.emit({ e: 'coin', x: px, z: pz, value });
  }
  /** Coins on the side: silver on the ground, and only so many in a wave for the whole team. */
  extra(n: number, x: number, z: number): void { const k = Math.min(Math.floor(n), this.extraLeft); if (k <= 0) return; this.extraLeft -= k; const q = this.nav.snap(x, z); this.pickup('silver', q.x, q.z, k, 0.6); }

  // ---------- shots ----------
  /** Straight-ish shot that meets its target at speed `v`. Prediction uses the road, so arrows arrive where the pest will be. */
  fire(kind: ProjectileKind, owner: number, x: number, y: number, z: number, m: Mob | null, v: number, dmg: number, src: HitSrc, o: Partial<Shot> & { dir?: number; reach?: number; crit?: boolean; spread?: number; quiet?: boolean } = {}): Shot {
    let tx: number, ty: number, tz: number, tt: number; const g = 7;
    if (m) { tt = Math.sqrt((m.e.x - x) ** 2 + (m.e.z - z) ** 2) / v; for (let i = 0; i < 2; i++) { const p = this.predict(m, tt); tx = p.x; tz = p.z; tt = Math.sqrt((tx - x) ** 2 + (tz - z) ** 2) / v; } ty = this.ground(tx!, tz!) + m.e.alt + m.h * 0.5; if (o.spread) { const a = Math.atan2(tx! - x, tz! - z) + o.spread, d = Math.hypot(tx! - x, tz! - z); tx = x + Math.sin(a) * d; tz = z + Math.cos(a) * d; } }
    else { const d = o.reach ?? 10; tx = x + Math.sin(o.dir ?? 0) * d; tz = z + Math.cos(o.dir ?? 0) * d; tt = d / v; ty = this.ground(tx, tz) + 0.8; }
    tt = Math.max(tt, 0.03); const dx = tx! - x, dz = tz! - z, d = Math.sqrt(dx * dx + dz * dz) || 1e-3;
    const p: Projectile = { id: this.nextId++, kind, x, y, z, px: x, py: y, pz: z, vx: (dx / d) * v, vy: (ty - y) / tt + 0.5 * g * tt, vz: (dz / d) * v, owner, crit: !!o.crit };
    const s: Shot = { p, dmg, ap: 0, src, ttl: tt + 0.35, lob: false, tt, tx: tx!, ty, tz: tz!, target: m && !o.spread ? m.e.id : 0, pierce: 0, bounce: 0, bounceMul: 0.7, hits: [], w: 0.32, splash: 0, splashR: 0, knock: 0, hero: null, stun: 0, r: 0, beads: 0, beadDmg: 0, airMul: 1, poison: 0, tower: null, onLand: null, burn: 0, g, fresh: true, airOnly: false, crack: 0, crackT: 0, seek: false, flat: false, deal: this.deal };
    const { dir: _a, reach, crit: _c, spread: _s, quiet, ...rest } = o; Object.assign(s, rest); if (s.pierce > 0 || reach) s.ttl = Math.max(s.ttl, (reach ?? Math.max(d, 10) * 1.35) / v); this.state.projectiles.push(p); this.shots.push(s);
    if (!quiet) this.emit({ e: 'shot', owner, kind, x, y, z, dir: Math.atan2(dx, dz) }); return s;
  }
  /** Ballistic lob landing at (tx,tz) after `tt` seconds. */
  lob(kind: ProjectileKind, owner: number, x: number, y: number, z: number, tx: number, tz: number, tt: number, dmg: number, r: number, src: HitSrc, o: Partial<Shot> & { ty?: number; quiet?: boolean } = {}): Shot {
    const g = 16, ty = o.ty ?? this.ground(tx, tz) + 0.1; tt = Math.max(tt, 0.1);
    const p: Projectile = { id: this.nextId++, kind, x, y, z, px: x, py: y, pz: z, vx: (tx - x) / tt, vy: (ty - y) / tt + 0.5 * g * tt, vz: (tz - z) / tt, owner, crit: false };
    const s: Shot = { p, dmg, ap: 0, src, ttl: tt, lob: true, tt, tx, ty, tz, target: 0, pierce: 0, bounce: 0, bounceMul: 0, hits: [], w: 0, splash: 0, splashR: 0, knock: 0, hero: null, stun: 0, r, beads: 0, beadDmg: 0, airMul: 0, poison: 0, tower: null, onLand: null, burn: 0, g, fresh: true, airOnly: false, crack: 0, crackT: 0, seek: false, flat: false, deal: this.deal };
    const { quiet, ty: _t, ...rest } = o; Object.assign(s, rest); this.state.projectiles.push(p); this.shots.push(s); if (!quiet) this.emit({ e: 'shot', owner, kind, x, y, z, dir: Math.atan2(tx - x, tz - z) }); return s;
  }
  bank(value: number, x: number, z: number, kind: Pickup['kind'], by: number): void { if (value <= 0) return; this.state.gold += value; this.state.goldEarned += value; const h = this.heroes[by]; if (h) h.h.coins += value; this.emit({ e: 'pickup', kind, x, z, value, by }); }
  after(delay: number, f: () => void): void { this.later.push({ t: this.time + delay, f, deal: this.deal }); }
}
export { EF, TICK };
