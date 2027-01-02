/** What a tower is. One file per tower in this folder fills it in, index.ts lays them together. All numbers the sim uses, and the words on the plate. */
import type { L } from '@/core/i18n';
import { TOWER_IDS, type ElementId, type TowerId } from '@/sim/types';

export interface TowerStats {
  range: number;
  /** seconds between shots / pulses / puffs (0 = continuous or passive) */ period: number;
  /** per hit */ dmg: number;
  /** continuous: beams, smoke, cold; per second */ dps: number;
  /** blast / puff radius */ radius: number;
  /** pins, beams, jumps, beads, soldiers, sleepers */ count: number;
  /** speed left while slowed: 0.6 = walks at 60 % */ slow: number;
  /** seconds of stun / freeze / sleep / confusion */ stun: number;
  /** barricade or soldier health */ hp: number;
  /** attack speed bonus given to neighbours */ rate: number;
  /** attack speed bonus given to bows nearby */ bow: number;
  /** coins after each wave */ income: number;
  /** extra coins from pests in range (moneybox b), interest share (moneybox a), reach for neighbours (pylon) … */ bonus: number;
  /** extra damage taken by pests */ brittle: number;
  /** armour ignored */ ap: number;
  /** steps back along the road */ push: number;
  /** width in degrees, 360 = all round */ arc: number;
  /** the most it holds, has lying, or may take */ cap: number;
  /** 0..1 off the reaction clock of neighbours */ quick: number;
  /** extra damage of neighbours */ hit: number;
  /** how much faster jams run out */ free: number;
}
export interface TowerLevelDef extends Partial<TowerStats> { cost: number }
export interface BranchDef extends TowerLevelDef { name: L; desc: L; /** where this branch reaches another height than the tower it grew from */ air?: boolean; ground?: boolean }
/** The fifth level: the branch, woken. */
export interface Wake { name: L; /** {n} = every */ desc: L; cost: number; /** seconds of wave time between two great moments */ every: number;
  /** × on dmg, dps, hp and income of the branch; rate and bow get WAKE_PACE (the Moonwell its own `pace`) */ power: number; v: Readonly<Record<string, number>> }
/** One of two ways to build it. A key of `v` or `less` that is a field of TowerStats multiplies that field, with a + in front (`+count`) it is added to it; every other key is read by the tower's own rules. */
export interface Way { name: L; desc: L; v: Readonly<Record<string, number>>; /** what it costs; gone at step 5 */ less?: Readonly<Record<string, number>> }
export interface TowerDef {
  id: TowerId; name: L; desc: L;
  /** short role label */ role: L;
  /** can it hit things in the air / on the road? */ air: boolean; ground: boolean;
  element: ElementId | ''; branchElement?: { a?: ElementId | ''; b?: ElementId | '' };
  plot: 'std' | 'path' | 'both';
  /** uncovers shades inside its range while it works */ light?: true;
  /** what it can be told to aim at (Tower.mode); missing = it chooses itself */ modes?: readonly number[];
  levels: [TowerLevelDef, TowerLevelDef, TowerLevelDef];
  a: BranchDef; b: BranchDef;
  /** the same object where both branches have the same great moment */ wake: { a: Wake; b: Wake };
  ways: readonly [Way, Way];
  /** step 4 of mastery: one small thing more in the great moment */ sig: L; /** step 3: what it wears */ regalia: L;
  /** shelf in the Armoury, 0 = everybody has it */ tier: 0 | 1 | 2 | 3 | 4;
  /** not built yet: nobody is offered this one */ soon?: true;
}

// ---------- mastery: the steps a player has in a tower, as one number (Tower.craft) ----------
/** 24 signs in the order of TOWER_IDS, what nobody has done anything for: the Ballista has its first step from the start */
export const CRAFT0 = '1' + '0'.repeat(23);
/** 0..5, or 12 13 14 = steps 2 3 4 with the second way. The sign w (the first awakening is free) is no step. */
export const signOf = (craft: string, t: TowerId): number => { const c = craft[TOWER_IDS.indexOf(t)] ?? '0', i = 'cde'.indexOf(c); return i >= 0 ? 12 + i : c >= '0' && c <= '5' ? Number(c) : 0; };
export const stepsOf = (craft: number): number => craft % 10;
/** 3 = both, and without `less` */
export const wayOf = (craft: number): 0 | 1 | 2 | 3 => (stepsOf(craft) < 2 ? 0 : stepsOf(craft) === 5 ? 3 : craft >= 10 ? 2 : 1);
export const hasSig = (craft: number): boolean => stepsOf(craft) >= 4;
export const inGold = (craft: number): boolean => stepsOf(craft) >= 3;
