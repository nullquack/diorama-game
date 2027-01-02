/** What the weapons (sim/arms, by `arms`) may ask of the world (sim/world.ts, by `core`). Both sides build to this; grow it together. */
import type { Rng } from '@/core/rng';
import type { StageDef } from '../stages/types';
import type { Area, AreaKind, BuffId, DropKind, EnemyId, Foe, Helper, HelperKind, HurtSrc, OwnedWeapon, Shot, ShotKind, SwarmEvent, SwarmHero, SwarmState, WeaponId } from '../types';

/** A foe with everything the rules know and nobody else needs. */
export interface FoeX { f: Foe; r: number /* radius */; mass: number /* 1 = beetle; pushes are divided by it */; armour: number; elite: boolean; boss: boolean; flying: boolean; dead: boolean; /** seconds left */ slowT: number; slowK: number; freezeT: number; stunT: number; sleepT: number; inkT: number; burnT: number; burnDps: number; poisonT: number; poisonDps: number; by: number;
  type: EnemyId; /** how much of slows and stuns it feels */ cc: number; /** slot of whom it is after */ to: number; /** … but goes for a copy instead */ lured: boolean; /** a shade in the dark: nobody can choose it, but whatever is spread finds it all the same */ hid: boolean;
  /** the moment from which the first blow of a hand counts double on it again (those with a name) */ handT: number; /** until then somebody is hauling it */ haulT: number }
export interface HeroX { h: SwarmHero; slot: number; /** the weapon's reach and so on after everything: ask `stats(o)` */ stats(o: OwnedWeapon): ArmStats;
  /** boons of this night, by id: how many times */ boons: Record<string, number>; /** memory of relics, boons and traits (counters, clocks); starts empty */ mem: Record<string, number>; /** work the figure's numbers out again at the next step (a hook has changed what they depend on) */ dirty: boolean;
  /** Where the hand on the figure's own weapon points, null = nobody's hand is on it; how far away that is; whom it means (an id, 0 = nobody). */ readonly point: number | null; readonly far: number; readonly focus: number; /** nobody can touch it before this moment */ safe: number }
/** The numbers of one weapon in one pair of hands, right now: level steps, passives, relics and buffs worked in. */
export interface ArmStats { dmg: number; cd: number; area: number /* units: radius, reach … what the weapon calls area */; speed: number; dur: number; amount: number /* whole number */; pierce: number; bounce: number; knock: number; crit: number; critMul: number; evolved: boolean; level: number; v: Record<string, number> /* the weapon's own numbers */ }
export type Ailment = 'root' /* cannot walk; the great ones a fifth of the time */ | 'slow' | 'freeze' | 'stun' | 'sleep' | 'ink' | 'burn' | 'poison';
export interface HurtOpts { by: number; src: HurtSrc; crit?: number /* chance; default 0 */; critMul?: number; /** push away from this place */ from?: { x: number; z: number }; knock?: number; /** ignore armour */ pure?: boolean; /** a goblin's own powder: whoever lit it gets the credit, but it bites the same for everybody, carries no element and marks nothing */ keg?: boolean; quiet?: boolean /* no 'hit' event of its own */; /** comes along a line from `from`: a knight's door can be in the way. What falls, burns or spreads goes round it. */ way?: boolean }
export interface ShotSpec { kind: ShotKind; owner: number; src: HurtSrc; x: number; z: number; h?: number; dir: number; speed: number; r: number; life: number; dmg: number; pierce?: number; bounce?: number /* on to another foe */; wall?: boolean /* bounces off the edge of what the owner sees */; knock?: number; crit?: number; critMul?: number; evolved?: boolean; /** turns toward a foe, radians per second */ homing?: number; target?: number; /** comes back to its owner after this share of its life */ returns?: number; /** … so many times as fast, and this happens when it turns */ home?: number; onTurn?(s: Shot): void; /** seconds before the same foe can be hit again; default never */ again?: number; /** arcs over the ground and only lands at the end */ lob?: boolean; /** moves the shot itself instead of flying straight; places, not hits. Whatever has speed 0 lies there and hits nobody. */ step?(s: Shot, dt: number): void; onHit?(m: FoeX, s: Shot): void; onEnd?(x: number, z: number, s: Shot): void }
/** `beat` given = everybody inside is hit every beat; none = everybody once, when they first come inside. The world keeps the spec itself, not a copy: a weapon may change dmg, beat, knock on it while the area lives. An area is over when time - bornT >= dur; attached ones (`to`) also when their figure falls. */
export interface AreaSpec { kind: AreaKind; owner: number; src: HurtSrc; x: number; z: number; to?: number /* follows this figure */; r: number; dur: number; dir?: number; len?: number; v?: number; dmg?: number /* per beat */; beat?: number /* seconds */; knock?: number; crit?: number; critMul?: number; evolved?: boolean; /** every step, for growing, turning, pulling */ step?(a: Area, dt: number): void; onBeat?(m: FoeX, a: Area): void; onEnd?(a: Area): void }
export interface SwarmWorld {
  readonly state: SwarmState; readonly rng: Rng; readonly stage: StageDef; readonly heroes: HeroX[];
  /** foes that can be hit, within r of (x,z) (their own radius counted); the returned array is reused by the next call: copy it if you keep it */
  query(x: number, z: number, r: number): FoeX[];
  nearest(x: number, z: number, r: number, not?: (m: FoeX) => boolean): FoeX | null;
  /** in an arc in front, or along a lane of half width r */ arc(x: number, z: number, dir: number, r: number, opening: number): FoeX[]; lane(x: number, z: number, dir: number, len: number, r: number): FoeX[];
  byId(id: number): FoeX | null;
  /** true when it fell */ hurt(m: FoeX, dmg: number, o: HurtOpts): boolean;
  /** v: slow = speed left 0..1, burn/poison = damage per second, else unused. Bosses take a third of hard ones; repeated ones fade. */ ail(m: FoeX, what: Ailment, dur: number, v?: number, by?: number): void;
  push(m: FoeX, dx: number, dz: number): void;
  /** takes it to a place within so many seconds, through the air if `lift` > 0; nobody minds walls on the way. Bosses and crowned ones are too heavy: false. */ carry(m: FoeX, x: number, z: number, secs: number, lift?: number): boolean;
  /** brings down whoever flies, for so many seconds (bosses: one at most) */ bring(m: FoeX, secs: number): void;
  /** monsters near this one go for it instead of a figure; `share`: for whichever of it and its owner is nearer */ lure(h: Helper, share?: boolean): void;
  shoot(s: ShotSpec): Shot; area(s: AreaSpec): Area; helper(kind: HelperKind, owner: number, x: number, z: number, ttl: number, brain: (h: Helper, dt: number) => void): Helper;
  heal(slot: number, v: number): void; ground(x: number, z: number): number; /** pushes a place out of colliders and back over the rim */ free(x: number, z: number, r: number): { x: number; z: number };
  emit(e: SwarmEvent): void;
  /** later, in seconds of play */ after(seconds: number, f: () => void): void;
  /** breaks crates in reach (shots and areas do it by themselves) */ smash(x: number, z: number, r: number, by: number): void;
  drop(kind: DropKind, x: number, z: number, value?: number): void; buff(slot: number, id: BuffId, dur: number, v: number): void;
  /** n pests of the moment come in from all sides, for one relic */ visit(slot: number, n: number): void;
}
/** Half size of what the owner of a weapon sees, on the ground: marbles bounce there, the cuckoo is heard there. */
export const SEEN = { hx: 21, hz: 14 } as const;
/** One weapon's behaviour. `tick` runs every step for every owner who stands on their feet; count `o.cd` down by dt yourself (haste is already in `cd` of the stats) and set `o.cdMax` when it is used, for the interface. */
export interface Arm { tick(w: SwarmWorld, me: HeroX, o: OwnedWeapon, s: ArmStats, dt: number): void; /** lost, replaced, or the night is over */ drop?(w: SwarmWorld, me: HeroX, o: OwnedWeapon): void;
  /** like the hooks of the relics below, for every weapon the figure owns */ deal?(w: SwarmWorld, me: HeroX, o: OwnedWeapon, s: ArmStats, m: FoeX, dmg: number, h: HurtOpts): number; kill?(w: SwarmWorld, me: HeroX, o: OwnedWeapon, s: ArmStats, m: FoeX, h: HurtOpts): void; hurt?(w: SwarmWorld, me: HeroX, o: OwnedWeapon, s: ArmStats, dmg: number, from: FoeX | null): number; pickup?(w: SwarmWorld, me: HeroX, o: OwnedWeapon, s: ArmStats, kind: DropKind, value: number): void }
export type Arms = Record<WeaponId, Arm>;
/** What a relic, a boon or a trait does beyond plain numbers (`HOOKS` in sim/arms, by id). `n` = how many of it. All run in a fixed order: relics as owned, then boons by id. */
export interface Hooks {
  tick?(w: SwarmWorld, me: HeroX, dt: number, n: number): void;
  /** before the blow lands: returns the damage it shall do */ deal?(w: SwarmWorld, me: HeroX, m: FoeX, dmg: number, o: HurtOpts, n: number): number;
  hit?(w: SwarmWorld, me: HeroX, m: FoeX, dmg: number, o: HurtOpts, crit: boolean, n: number): void;
  kill?(w: SwarmWorld, me: HeroX, m: FoeX, o: HurtOpts, n: number): void;
  /** before a blow reaches the figure: returns the damage that is felt, 0 = none at all */ hurt?(w: SwarmWorld, me: HeroX, dmg: number, from: FoeX | null, n: number): number;
  heal?(w: SwarmWorld, me: HeroX, v: number, why: 'jam' | 'regen' | 'level' | 'other', n: number): number;
  dash?(w: SwarmWorld, me: HeroX, n: number): void; ult?(w: SwarmWorld, me: HeroX, n: number): void; level?(w: SwarmWorld, me: HeroX, n: number): void;
  /** returns the value it shall have */ pickup?(w: SwarmWorld, me: HeroX, kind: DropKind, value: number, n: number): number;
  /** falls to 0 health: true = it does not */ fall?(w: SwarmWorld, me: HeroX, n: number): boolean;
}
