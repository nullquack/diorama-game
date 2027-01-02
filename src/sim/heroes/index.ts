/** The Wardens' own rules, one file each. Nobody edits this list; it is read while playing, never while the modules load, for the files know each other in circles. */
import type { LevelDef } from '@/levels/types';
import type { Cast } from '../cast';
import type { ShotSim } from '../shots';
import type { SoldierSim } from '../soldiers';
import type { AbilitySlot, GameState, Hero, HeroId, ProjectileKind, SoldierKind, ZoneKind } from '../types';
import type { HeroX, Mob, Shot, World } from '../world';
import type { ZoneSim } from '../zones';
import type { Attack } from './basic';
import { sim as embla } from './embla';
import { sim as flint } from './flint';
import { sim as linnea } from './linnea';
import { sim as naal } from './naal';
import { sim as ravn } from './ravn';
import { sim as rune } from './rune';
import { sim as saga } from './saga';
import { sim as tinn } from './tinn';
import { sim as tora } from './tora';
import { sim as ylva } from './ylva';

// What the rest of the simulation asks a single Warden. Always from here, never from the file itself: whoever loads a Warden's file first leaves a hole in HERO_SIM.
export { notYet, sew } from './naal';
export { noted } from './rune';
export { catches } from './saga';
export { steel } from './tora';

export interface HeroSim {
  /** the ordinary attack. Missing: the straight or seeking shot of basic.ts */ basic?(w: World, x: HeroX, a: Attack): void;
  /** on top of basic.ts, per hit of the weapon. Returns the damage */ hit?(w: World, x: HeroX, m: Mob, dmg: number, s: Shot | null): number;
  /** 'later' = the file calls startCd itself */ cast: Partial<Record<AbilitySlot, (w: World, x: HeroX, c: Cast) => void | 'later'>>;
  /** the second press */ again?(w: World, x: HeroX, c: Cast): void;
  /** every tick while the run is on, also in the calm */ tick?(w: World, x: HeroX): void;
  /** somebody has fallen, whoever did it (by: hero slot, 100 + tower id, -1) */ kill?(w: World, x: HeroX, m: Mob, by: number): void;
  dash?(w: World, x: HeroX, at: 'go' | 'end'): void;
  /** the Warden leaves the table */ off?(w: World, x: HeroX): void;
  zones?: Partial<Record<ZoneKind, ZoneSim>>; soldiers?: Partial<Record<SoldierKind, SoldierSim>>; shots?: Partial<Record<ProjectileKind, ShotSim>>;
  /** the condition of a slot for a bot, where it has its own. Missing: the value of autoAim */ bot?: Partial<Record<AbilitySlot, (s: GameState, h: Hero, at: { x: number; z: number; id: number; value: number }, def: LevelDef) => boolean>>;
}
export const HERO_SIM: Record<HeroId, HeroSim> = { linnea, saga, rune, tinn, flint, naal, tora, embla, ylva, ravn };
