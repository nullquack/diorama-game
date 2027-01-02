/** What a night is made of: who comes when on each island, how many, how tough, what happens in between; the ten nights and their twists. Read by sim/director.ts. */
import type { L } from '@/core/i18n';
import { l } from '@/content/text';
import type { EnemyId, StageId, SwarmEventId, SwarmSetup } from '../types';
import type { SwarmProfile } from './profile';
import { VOWS_BY } from './vows';

// ------------------------------------------------------------------------------------------------ the course of a night
/** heads to keep up and how many a second may come, by minute (alone, night 1) */
export const HEADS = [18, 30, 46, 64, 82, 98, 126, 166, 208, 236, 252, 265, 275, 285, 295, 300];
export const RATE = [1.5, 2.1, 2.7, 3.6, 4.6, 5.5, 7.5, 10.5, 14.5, 17, 18.5, 19.5, 20.5, 21, 22, 23];
/** how tough at this minute: a goblin's health times this. Gentle until the first evolutions, then it follows them up. */ const TOUGH = [1, 1.4, 1.95, 2.8, 4.3, 6.9, 11.2, 17.8, 26.5, 37.5, 49, 60, 71, 80, 89, 97.4];
export const toughness = (min: number): number => (min <= 15 ? curve(TOUGH, min) : 97.4 * 1.17 ** (min - 15));
/** how hard they hit */ export const bite = (min: number): number => Math.min(1, 0.5 + min * 0.1) + Math.min(1.5, min * 0.1) + Math.min(0.42, Math.max(0, min - 8) * 0.07) + Math.max(0, min - 15) * 0.09;
/** something to do between the first boss and the seventh minute, whatever else happens: one that has not been there yet tonight. In seconds; `last` = even if the great one still stands. */
export const ERRAND: { from: number; last: number; of: SwarmEventId[] } = { from: 332, last: 385, of: ['siege', 'hunt', 'thief'] };
export const curve = (t: readonly number[], min: number): number => { const i = Math.min(t.length - 1, Math.floor(min)), j = Math.min(t.length - 1, i + 1); return t[i] + (t[j] - t[i]) * Math.min(1, min - i); };
/** glimmers from level n to n + 1, alone */
export const xpNeed = (n: number): number => (n < 2 ? 6 : n <= 10 ? 2 + (n - 1) * 17 : n <= 17 ? 155 + (n - 10) * 35 : 400 + (n - 17) * 32);
/** a weapon turns into something else from this second on, and so long after the one before it (each Warden for himself) */ export const EVOLVE = { from: 450, gap: 95 };
export const BOSS_AT = [300, 600, 840]; export const DAWN = 900; /** bosses who are still about so long after dawn stand in daylight, and that wears at them: seconds, share of their health a second. A night that has been lived through gets its morning. */ export const DAYLIGHT = { after: 40, share: 0.012 };
export const ELITE_FROM = 90, ELITE_EVERY = 54; /** seconds between two things that happen */ export const EVENT_EVERY: [number, number] = [70, 100]; export const EVENT_FROM = 75;

export type Shape = 'wall' | 'circle' | 'wedge' | 'column' | 'shield';
interface Cast { /** who comes in this minute, with weights */ mix: Partial<Record<EnemyId, number>>[]; /** formations: from minute, shape, who leads, who follows */ shapes: [number, Shape, EnemyId, EnemyId][]; bosses: [EnemyId, EnemyId, EnemyId]; /** who wears the crown, by third of the night */ fine: EnemyId[][]; /** what is likelier here */ events: Partial<Record<SwarmEventId, number>>; /** how much harder than Bonfire Meadow */ hp: number; dmg: number; rush: EnemyId; cloud: EnemyId }
const M = (s: string): Partial<Record<EnemyId, number>> => Object.fromEntries(s.split(' ').map((q) => { const [k, v] = q.split(':'); return [k, Number(v ?? 1)]; }));
export const CASTS: Record<StageId, Cast> = {
  meadow: { hp: 1, dmg: 1, bosses: ['spider', 'centipede', 'mouse'], rush: 'silverfish', cloud: 'bats', events: { rush: 1.2, rain: 1.2 },
    mix: ['beetle:4 ant:1', 'beetle:3 ant:2 silverfish:2', 'beetle:3 ant:3 dustbunny:1.4', 'beetle:2 moth:2.4 dustbunny:1.5 ant:2', 'larva:2 beetle:2 moth:1.5 silverfish:2', 'spiderling:3 bats:2.5 beetle:2 larva:1', 'earwig:1.4 ant:4 beetle:3', 'pillbug:1.4 sapper:1 beetle:3 silverfish:2', 'weevil:0.8 knight:0.9 beetle:3 ant:3', 'hornet:0.9 bats:3 larva:2 beetle:3', 'ant:4 knight:1 earwig:1.4 moth:2', 'stag:0.32 beetle:4 weevil:0.8 dustbunny:2', 'mold:0.5 balloon:0.35 ant:4 beetle:3 larva:2', 'woodworm:1.4 stag:0.3 silverfish:4 bats:3 beetle:3', 'beetle:4 knight:1.2 sapper:1.3 wyvern:0.3 ant:4'].map(M),
    shapes: [[1.5, 'column', 'ant', 'ant'], [3.2, 'wall', 'beetle', 'beetle'], [6, 'wedge', 'pillbug', 'beetle'], [8, 'shield', 'knight', 'weevil'], [9, 'circle', 'ant', 'ant'], [11, 'wedge', 'stag', 'beetle'], [12, 'wall', 'larva', 'beetle']], fine: [['beetle', 'dustbunny', 'ant'], ['larva', 'earwig', 'pillbug'], ['stag', 'weevil', 'hornet', 'mold', 'knight']] },
  pines: { hp: 1.05, dmg: 1.02, bosses: ['mouse', 'hawkmoth', 'spider'], rush: 'spiderling', cloud: 'bats', events: { cloud: 1.4, eclipse: 1.3 },
    mix: ['ant:4 beetle:1', 'ant:3 spiderling:2 beetle:1', 'spiderling:3 moth:1.5 beetle:2', 'woodworm:0.8 ant:3 beetle:2 bats:2', 'dustbunny:2 spiderling:3 woodworm:0.8', 'moth:2 bats:3 beetle:3 ant:2', 'woodworm:1.2 weevil:0.7 spiderling:3 beetle:2', 'mold:0.5 ant:5 shade:1.2 beetle:2', 'pillbug:1.5 spiderling:4 woodworm:1.2', 'bats:4 hornet:0.7 shade:1.2 beetle:3', 'mold:0.7 woodworm:1.6 spiderling:3 ant:3', 'stag:0.4 ant:5 shade:1.5 weevil:0.8', 'hornet:1.2 spiderling:4 beetle:3 mold:0.5', 'woodworm:2 stag:0.4 bats:4 shade:1.5 ant:3', 'spiderling:5 knight:1.4 mold:0.6 wyvern:0.35'].map(M),
    shapes: [[1, 'column', 'ant', 'ant'], [2.5, 'circle', 'spiderling', 'spiderling'], [4, 'wall', 'ant', 'ant'], [7, 'shield', 'mold', 'beetle'], [9, 'circle', 'beetle', 'ant'], [11, 'wedge', 'stag', 'spiderling'], [12, 'wall', 'pillbug', 'ant']], fine: [['ant', 'spiderling', 'beetle'], ['woodworm', 'dustbunny', 'mold'], ['stag', 'hornet', 'woodworm', 'pillbug', 'shade']] },
  fells: { hp: 1.12, dmg: 1.04, bosses: ['centipede', 'spider', 'hawkmoth'], rush: 'dustbunny', cloud: 'bats', events: { hunt: 1.3, eclipse: 1.4 },
    mix: ['silverfish:4 beetle:1', 'dustbunny:2 silverfish:3', 'larva:2 silverfish:3 beetle:2', 'larva:2 dustbunny:2 bats:2.5', 'pillbug:1.4 silverfish:4 beetle:2', 'hornet:0.7 dustbunny:3 beetle:2 bats:2', 'larva:3 earwig:1.4 silverfish:3', 'stag:0.3 dustbunny:3 beetle:3', 'hornet:1 moth:2.4 knight:1.2 larva:1.5', 'pillbug:2.2 silverfish:5 balloon:0.3', 'stag:0.4 earwig:2 beetle:3 dustbunny:2', 'mold:0.7 larva:3 silverfish:4', 'wyvern:0.45 pillbug:2 dustbunny:3', 'stag:0.6 weevil:1 silverfish:5 beetle:2', 'larva:3 wyvern:0.5 earwig:2 dustbunny:3'].map(M),
    shapes: [[1.5, 'wall', 'silverfish', 'silverfish'], [3.5, 'wedge', 'larva', 'dustbunny'], [5.5, 'shield', 'larva', 'beetle'], [7, 'wedge', 'stag', 'dustbunny'], [8.5, 'wall', 'pillbug', 'pillbug'], [10, 'circle', 'dustbunny', 'larva'], [12, 'shield', 'pillbug', 'weevil'], [13, 'wedge', 'wyvern', 'bats']], fine: [['dustbunny', 'larva', 'silverfish'], ['pillbug', 'hornet', 'earwig'], ['stag', 'mold', 'hornet', 'larva', 'wyvern']] },
  dunes: { hp: 1.16, dmg: 1.06, bosses: ['hawkmoth', 'mouse', 'centipede'], rush: 'earwig', cloud: 'silverfish', events: { rush: 1.4, thief: 1.4 },
    mix: ['ant:5', 'ant:4 earwig:0.7', 'silverfish:3 ant:3 earwig:0.8', 'woodworm:1 ant:4 beetle:1', 'weevil:0.8 ant:4 sapper:1', 'earwig:2 beetle:3 ant:2', 'woodworm:2 silverfish:4', 'weevil:1.2 pillbug:1.4 ant:4 balloon:0.25', 'hornet:1 earwig:2 ant:4 sapper:1.2', 'woodworm:2.2 beetle:3 spiderling:3', 'stag:0.5 ant:6 weevil:0.8', 'knight:1.6 earwig:2.4 silverfish:4', 'balloon:0.6 woodworm:2 ant:4', 'weevil:1.4 stag:0.6 spiderling:4 ant:3', 'earwig:3 woodworm:2 wyvern:0.45 ant:4'].map(M),
    shapes: [[0.8, 'column', 'ant', 'ant'], [2.5, 'wall', 'ant', 'ant'], [4, 'circle', 'ant', 'ant'], [6, 'column', 'pillbug', 'ant'], [7.5, 'shield', 'knight', 'weevil'], [10, 'wedge', 'stag', 'earwig'], [12, 'circle', 'earwig', 'ant']], fine: [['ant', 'earwig'], ['woodworm', 'weevil', 'earwig'], ['stag', 'woodworm', 'hornet', 'pillbug']] },
  cinders: { hp: 1.13, dmg: 1.03, bosses: ['spider', 'mouse', 'dragon'], rush: 'pillbug', cloud: 'hornet', events: { ring: 1.4, hunt: 1.3 },
    mix: ['beetle:4 dustling:1', 'beetle:4 dustling:3', 'pillbug:0.5 beetle:3 dustling:3', 'hornet:0.5 beetle:4 sapper:0.9', 'pillbug:1.1 beetle:4 dustling:2', 'bats:4 pillbug:1.6 beetle:3', 'weevil:1.2 beetle:4 dustbunny:2', 'hornet:1.4 sapper:1.5 dustling:4', 'stag:0.5 beetle:5 larva:2', 'mold:0.7 knight:1.5 beetle:4', 'hornet:1.8 stag:0.4 moth:3 dustbunny:2', 'pillbug:3 sapper:1.6 beetle:4', 'stag:0.8 wyvern:0.5 dustbunny:3', 'weevil:1.6 mold:0.8 beetle:5 pillbug:2', 'stag:0.9 pillbug:3 balloon:0.5 beetle:4'].map(M),
    shapes: [[1.5, 'wall', 'beetle', 'beetle'], [4, 'wedge', 'pillbug', 'beetle'], [6, 'shield', 'knight', 'weevil'], [7, 'circle', 'beetle', 'pillbug'], [8.5, 'wedge', 'stag', 'beetle'], [10.5, 'wall', 'pillbug', 'pillbug'], [12.5, 'shield', 'stag', 'mold']], fine: [['beetle', 'dustbunny'], ['pillbug', 'hornet', 'larva'], ['stag', 'mold', 'hornet', 'weevil', 'wyvern']] },
  attic: { hp: 1.2, dmg: 1.05, bosses: ['mouse', 'spider', 'dragon'], rush: 'silverfish', cloud: 'bats', events: { cloud: 1.4, thief: 1.3, ring: 1.2 },
    mix: ['dustling:4 moth:1', 'dustbunny:2 moth:2 dustling:2', 'silverfish:4 larva:1.6 bats:2', 'spiderling:4 shade:1 moth:1', 'woodworm:1.4 larva:2 silverfish:3', 'bats:4 dustbunny:3 earwig:1', 'spiderling:5 weevil:1 larva:2', 'mold:0.8 dustbunny:3 shade:2', 'woodworm:2.4 silverfish:5 earwig:1.6', 'hornet:1.4 bats:5 spiderling:3', 'mold:0.9 larva:3 dustbunny:3 weevil:1', 'stag:0.6 shade:2.4 silverfish:5', 'wyvern:0.5 spiderling:5 knight:1.4', 'mold:1 stag:0.6 bats:5 larva:3', 'dustbunny:4 woodworm:2.4 wyvern:0.6 sapper:1.4'].map(M),
    shapes: [[1, 'circle', 'dustling', 'dustling'], [2.5, 'wall', 'silverfish', 'silverfish'], [4.5, 'wedge', 'larva', 'dustbunny'], [6.5, 'circle', 'spiderling', 'spiderling'], [8, 'shield', 'larva', 'weevil'], [9, 'circle', 'shade', 'shade'], [10, 'wedge', 'stag', 'dustbunny'], [12, 'circle', 'larva', 'moth']], fine: [['dustbunny', 'moth', 'silverfish'], ['larva', 'woodworm', 'spiderling'], ['mold', 'stag', 'hornet', 'woodworm', 'shade']] },
};
/** what may happen, how often and from which minute */
export const EVENTS: Record<SwarmEventId, { weight: number; from: number; dur: number; name: L; hint: L }> = {
  rush: { weight: 1.2, from: 1, dur: 11, name: l('Stampede', 'Stormløp'), hint: l('Straight through. Do not stand in the way.', 'Tvers gjennom. Ikke stå i veien.') },
  ring: { weight: 1, from: 2.5, dur: 14, name: l('The Ring Closes', 'Ringen lukker seg'), hint: l('There are two gaps. There always are.', 'Det er to åpninger. Det er det alltid.') },
  thief: { weight: 0.9, from: 2, dur: 22, name: l('Thief', 'Tyv'), hint: l('The golden one has a bag. It is not his.', 'Den gylne har en pose. Den er ikke hans.') },
  cloud: { weight: 1, from: 3, dur: 16, name: l('A Cloud of Wings', 'En sky av vinger'), hint: l('They have seen your light. Look up.', 'De har sett lyset ditt. Se opp.') },
  eclipse: { weight: 0.8, from: 4, dur: 20, name: l('No Stars', 'Uten stjerner'), hint: l('Only your own light. Glimmers count double.', 'Bare ditt eget lys. Glimt teller dobbelt.') },
  hunt: { weight: 0.8, from: 5.5, dur: 45, name: l('The Hunt', 'Jakta'), hint: l('Three crowned ones. For once it is they who hunt.', 'Tre kronede. For en gangs skyld er det de som jakter.') },
  rain: { weight: 0.7, from: 2, dur: 12, name: l('It Rains Light', 'Det regner lys'), hint: l('No catch. Honestly.', 'Ingen hake ved det. Helt sant.') },
  siege: { weight: 0.9, from: 4, dur: 36, name: l('Hold the Spot', 'Hold plassen'), hint: l('Stay in the circle. Something good comes of it.', 'Bli i ringen. Det kommer noe godt ut av det.') },
  calm: { weight: 0.8, from: 3.5, dur: 28, name: l('A Lull', 'En pust i bakken'), hint: l('Nobody comes. The magpie does.', 'Ingen kommer. Bortsett fra skjæra.') },
};

// ------------------------------------------------------------------------------------------------ ten nights, one twist each
/** What nights and vows change; everything multiplies or adds up. */
export interface NightRules { heads: number; rate: number; hp: number; /** how much tougher they get by the minute after the sixth, on top: the far islands begin like the near ones and grow a longer shadow */ grow: number; dmg: number; speed: number; elites: number; bossHp: number; /** two at a time from the second on */ pairs: boolean; /** minutes the later cast comes earlier */ early: number; jam: number; heal: number; dark: boolean; events: number; cards: number; slots: number; dash: number; lives: boolean; pay: number; health: number; bossSoon: number; rerolls: boolean }
const plainRules = (): NightRules => ({ heads: 1, rate: 1, hp: 1.3, grow: 0, dmg: 1, speed: 1, elites: 1, bossHp: 1, pairs: false, early: 0, jam: 1, heal: 1, dark: false, events: 1, cards: 3, slots: 6, dash: 1, lives: true, pay: 1, health: 1, bossSoon: 0, rerolls: true });
export interface NightDef { n: number; name: L; desc: L; /** gold, times */ pay: number; twist?(r: NightRules): void }
/** toughness and bite of night n before twists */ const HARDER = [1, 1.15, 1.46, 1.85, 2.3, 2.7, 3.2, 3.7, 4.2, 4.85], SHARPER = [1, 1.07, 1.14, 1.21, 1.28, 1.34, 1.4, 1.46, 1.52, 1.58];
const N = (n: number, pay: number, name: L, desc: L, twist?: NightDef['twist']): NightDef => ({ n, name, desc, pay, twist });
export const NIGHTS: NightDef[] = [
  N(1, 1, l('A Quiet Night', 'En stille natt'), l('As quiet as they get here.', 'Så stille som det blir her.')),
  N(2, 1.1, l('Full House', 'Fullt hus'), l('A sixth more of them, and they come faster.', 'En seksdel flere, og de kommer tettere.'), (r) => { r.heads *= 1.16; r.rate *= 1.2; }),
  N(3, 1.2, l('Crown Night', 'Kronenatt'), l('Crowned ones turn up half as often again. So do their chests.', 'Kronede dukker opp halvannen gang så ofte. Det gjør kistene også.'), (r) => { r.elites *= 1.5; }),
  N(4, 1.3, l('Early Risers', 'Tidlig oppe'), l('Those who usually come late, come two minutes earlier.', 'De som pleier å komme sent, kommer to minutter før.'), (r) => { r.early += 2; }),
  N(5, 1.42, l('A Poor Year for Berries', 'Dårlig bærår'), l('Half as many cloudberries.', 'Halvparten så mange multer.'), (r) => { r.jam *= 0.5; }),
  N(6, 1.55, l('Bad Temper', 'Dårlig humør'), l('Everybody walks 8 % faster. You excepted.', 'Alle går 8 % raskere. Bortsett fra deg.'), (r) => { r.speed *= 1.08; }),
  N(7, 1.7, l('Never a Dull Moment', 'Aldri kjedelig'), l('Things happen a third more often.', 'Ting skjer en tredel oftere.'), (r) => { r.events *= 1.35; }),
  N(8, 1.85, l('Two by Two', 'To og to'), l('From the second boss on, they bring company.', 'Fra den andre sjefen av har de med seg selskap.'), (r) => { r.pairs = true; }),
  N(9, 2, l('Cold Hands', 'Kalde hender'), l('All mending is worth a third less.', 'All lapping er verdt en tredel mindre.'), (r) => { r.heal *= 0.67; }),
  N(10, 2.2, l('The Longest Night', 'Den lengste natta'), l('Everything above, and the bosses have eaten well.', 'Alt det over, og sjefene har spist godt.'), (r) => { r.bossHp *= 1.35; r.heads *= 1.08; }),
];
export const twist = (night: number): NightDef => NIGHTS[Math.max(0, Math.min(9, night - 1))];
/** all twists up to this night, and the vows */
export function rulesOf(s: Pick<SwarmSetup, 'stage' | 'night' | 'vows'>): NightRules {
  const r = plainRules(), n = Math.max(1, Math.min(10, s.night)), c = CASTS[s.stage]; r.hp *= c.hp * HARDER[n - 1]; r.grow = (c.hp - 1) * 0.36; r.dmg = c.dmg * SHARPER[n - 1]; for (let i = 0; i < n; i++) NIGHTS[i].twist?.(r); r.pay = NIGHTS[n - 1].pay * (1 + (Object.keys(CASTS).indexOf(s.stage)) * 0.05); let more = 0; for (const v of s.vows) { const d = VOWS_BY[v]; if (d) { d.rule(r); more += d.pay; } } r.pay *= 1 + more; return r;
}
/** the highest night that may be chosen */ export const nightOpen = (p: SwarmProfile, stage: StageId): number => Math.min(10, (p.nights[stage] ?? 0) + 1);
