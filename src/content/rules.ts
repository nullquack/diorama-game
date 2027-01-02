/** Run-wide rules and economy constants, plus the small helpers the UI shares with the sim. */
import type { GameState } from '@/sim/types';

export const RULES = {
  /** seconds of calm before the first wave, and before every later one */ firstBuild: 20, build: 25,
  lampHp: 100,
  /** a wave called early pays this much gold per second saved */ earlyPerSec: 1.1,
  /** gold for clearing wave w: base + per·w; perfect waves add */ clearBase: 14, clearPer: 2.5, perfect: 10,
  /** refund share when selling */ sell: 0.75,
  /** blessings: after the first wave, then after every other one (draftAfter in growth.ts); what the big ones leave is a chest */ draftFirst: 1, draftEvery: 2, draftTime: 45, rerollCost: 20, rerollStep: 20, options: 3,
  /** share of the price one hero pours per second, and the floor in coins per second */ pourShare: 0.75, pourMin: 45,
  /** reach for plots and mechanisms */ plotReach: 2.7, mechReach: 2.2,
  /** share of a bounty that is banked at the kill; the rest falls as coins */ atOnce: 0.5,
  /** drops of lamp oil: health each, odds per unit of a pest's cost while the Lamp is hurt, seconds before it dries */ oil: 2, oilOdds: 0.008, oilT: 25,
  /** with this many pests on the board the gates wait until there is room again (drawing and network are made for 200; some split or breed) */ crowd: 150,
  /** a soldier holds a pest up for `hold` seconds, then it wriggles free and walks on for `free` before the next one can get a grip, which then lasts `tired` times as long; the others squeeze past at `pass` of their pace */
  grip: { hold: 4, free: 5, tired: 0.75, pass: 0.5 },
  star2: 0.6,
} as const;

/** What a team is met with, by the number of figures: `count` pests, `hp` health of each, `boss` health of bosses, `pay` what one pest is worth (there are more of them, and one purse),
 *  `split` a wave comes through two gates at once, `thieves` earwigs on top from the third wave on (once the cabinet has introduced them). More to do rather than tougher shells: work for everyone. */
export interface Company { count: number; hp: number; boss: number; pay: number; split: boolean; thieves: number }
const COMPANY: Company[] = [
  { count: 1, hp: 1, boss: 1, pay: 1, split: false, thieves: 0 },
  { count: 1.5, hp: 1.95, boss: 1.9, pay: 1, split: false, thieves: 0 },
  { count: 2.5, hp: 3.1, boss: 3.5, pay: 0.81, split: true, thieves: 1 },
  { count: 3.5, hp: 4.55, boss: 5, pay: 0.72, split: true, thieves: 3 },
];
export const company = (players: number): Company => COMPANY[Math.max(1, Math.min(COMPANY.length, players)) - 1];

/** Multiplier on list prices for this team. */
export const costMul = (s: GameState, upgrade: boolean): number => (upgrade ? s.prices.upgrade : s.prices.build);
export const sellShare = (s: GameState): number => s.prices.sell;
/** Gold you get for starting the wave now. */
export const earlyBonus = (s: GameState): number => (s.phase === 'build' && s.buildT > 0.5 && !s.draft ? Math.round(s.buildT * RULES.earlyPerSec * (s.prices.early ?? 1)) : 0);
export const starsFor = (lampHp: number, lampMaxHp: number): number => (lampHp <= 0 ? 0 : lampHp >= lampMaxHp - 0.5 ? 3 : lampHp >= lampMaxHp * RULES.star2 ? 2 : 1);
