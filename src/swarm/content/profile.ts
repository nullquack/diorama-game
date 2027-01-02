/** What a player keeps between nights. Kept inside the save of the tower game (`SaveData.swarm`, src/ui/store.ts). Pure data and pure functions; `core` fills in the rules, the shapes below are what the interface builds on. */
import type { EnemyId, HeroId, PassiveId, RelicId, StageId, SwarmMode, SwarmState, WeaponId } from '../types';

export interface SwarmProfile {
  v: 1; gold: number; /** all gold ever carried home */ earned: number;
  /** steps of the sewing box, by id (content/meta.ts) */ meta: Record<string, number>;
  heroes: Partial<Record<HeroId, { xp: number; trait: number; dawns: number; best: number /* seconds */ }>>;
  /** highest night won, per arena */ nights: Partial<Record<StageId, number>>;
  best: Partial<Record<StageId, { time: number; score: number; level: number }>>;
  endless: Partial<Record<StageId, { time: number; score: number }>>; daily: Record<string, number>;
  /** errands: progress by id, and those done */ errands: Record<string, number>; done: string[];
  /** unlocked beyond what everybody has from the start */ weapons: WeaponId[]; passives: PassiveId[]; relics: RelicId[]; figures: HeroId[]; stages: StageId[];
  /** the album: what has been seen or done */ seenRelics: RelicId[]; evolved: WeaponId[]; kills: Partial<Record<EnemyId, number>>; secrets: StageId[];
  runs: number; dawns: number; time: number;
  last: { stage: StageId; night: number; hero: HeroId; vows: string[] };
  /** nights with friends that have paid already and may not be over, the newest last: whoever is thrown over to another host, or leaves and comes back, is paid only for what is new */ paid: PaidNight[];
}
/** What a night has paid so far, in all. */
export interface PaidNight { /** arena and seed */ run: string; hero: HeroId; gold: number; xp: number; won: boolean; time: number; kills: Partial<Record<EnemyId, number>>; /** errands that are added up over all nights */ errands: Record<string, number> }
export const emptySwarm = (): SwarmProfile => ({ v: 1, gold: 0, earned: 0, meta: {}, heroes: {}, nights: {}, best: {}, endless: {}, daily: {}, errands: {}, done: [], weapons: [], passives: [], relics: [], figures: [], stages: [], seenRelics: [], evolved: [], kills: {}, secrets: [], runs: 0, dawns: 0, time: 0, last: { stage: 'meadow', night: 1, hero: 'linnea', vows: [] }, paid: [] });

/** What one night gave: computed by `settle` (content/settle.ts, core) and shown by the report. */
export interface NightReport { stage: StageId; night: number; mode: SwarmMode; won: boolean; time: number; score: number; hero: HeroId; gold: number; mastery: { before: number; after: number; xp: number }; errands: string[] /* done now */; unlocked: { kind: 'weapon' | 'passive' | 'relic' | 'figure' | 'stage' | 'night' | 'trait'; id: string }[]; best: boolean }
export type Settle = (p: SwarmProfile, s: SwarmState, slot: number, date?: string) => { profile: SwarmProfile; report: NightReport };
/** What a figure carries into the night: the sewing box, practice, and everything that has been opened. */
export { kitOf } from './kit';
/** Whatever an old or a broken save holds, made whole: unknown names out, numbers that are numbers, nothing below zero, steps of the sewing box not beyond the last. Never throws. */
export { migrateSwarm } from './kit';
