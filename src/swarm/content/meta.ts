/** The Knapsack: permanent improvements paid in gold, one step at a time, returned for free whenever one likes. */
import type { L } from '@/core/i18n';
import { l } from '@/content/text';
import type { HeroStats } from '../types';
import type { SwarmProfile } from './profile';

export interface MetaDef { id: string; drawer: 1 | 2; name: L; /** with the number per step */ desc: L; max: number; /** price of step 1 … max */ cost: number[]; stats?(st: HeroStats, n: number): void; /** more health per step */ hp?: number }
/** prices climb: first, factor */ const climb = (first: number, k: number, max: number): number[] => Array.from({ length: max }, (_, i) => Math.round(first * k ** i / 10) * 10);
const M = (id: string, drawer: 1 | 2, max: number, first: number, k: number, name: L, desc: L, stats?: MetaDef['stats'], hp?: number): MetaDef => ({ id, drawer, name, desc, max, cost: climb(first, k, max), stats, hp });
export const META: MetaDef[] = [
  M('might', 1, 8, 25, 2.7, l('Sharper Edges', 'Skarpere egg'), l('7 % more damage per step.', '7 % mer skade per trinn.'), (s, n) => { s.might += 0.07 * n; }),
  M('stuffing', 1, 8, 25, 2.6, l('Thicker Skin', 'Tykkere hud'), l('12 more health per step.', '12 mer helse per trinn.'), undefined, 12),
  M('lining', 1, 3, 80, 4.5, l('Padded Coat', 'Vattert frakk'), l('1 armour per step: every blow takes that much less.', '1 rustning per trinn: Hvert slag tar så mye mindre.'), (s, n) => { s.armour += n; }),
  M('button', 1, 2, 150, 15, l('Flint and Steel', 'Fyrstål'), l('One second chance per step and night. Your spark is lit again, with half your health.', 'Én ny sjanse per trinn og natt. Gnisten din blir tent igjen, med halv helse.')),
  M('soles', 1, 5, 35, 3, l('New Soles', 'Nye såler'), l('Walk 3 % faster per step.', 'Går 3 % raskere per trinn.'), (s, n) => { s.speed += 0.03 * n; }),
  M('hinges', 1, 6, 40, 3.1, l('Oiled Strings', 'Smurte strenger'), l('Weapons work 3 % more often per step.', 'Våpen jobber 3 % oftere per trinn.'), (s, n) => { s.haste += 0.03 * n; }),
  M('seams', 1, 5, 40, 3, l('Longer Arms', 'Lengre armer'), l('Everything reaches 4 % wider per step.', 'Alt rekker 4 % videre per trinn.'), (s, n) => { s.area += 0.04 * n; }),
  M('nurse', 1, 5, 40, 3, l('Herb Pouch', 'Urtepose'), l('Mends 0.15 health a second per step.', 'Lapper 0,15 helse i sekundet per trinn.'), (s, n) => { s.regen += 0.15 * n; }),
  M('filings', 1, 5, 40, 2.5, l('Lodestone', 'Magnetstein'), l('Glimmers come from 15 % further away per step.', 'Glimt kommer fra 15 % lenger unna per trinn.'), (s, n) => { s.magnet *= 1 + 0.15 * n; }),
  M('glasses', 1, 6, 40, 3.1, l('Star Chart', 'Stjernekart'), l('Glimmers count for 3 % more per step.', 'Glimt teller 3 % mer per trinn.'), (s, n) => { s.growth += 0.03 * n; }),
  M('pockets', 1, 6, 60, 2.8, l('Deeper Pockets', 'Dypere lommer'), l('8 % more gold per step.', '8 % mer gull per trinn.'), (s, n) => { s.greed += 0.08 * n; }),
  M('bookmark', 1, 5, 70, 2.9, l('Lucky Foot', 'Harepote'), l('6 % more luck per step: rarer cards, fuller chests.', '6 % mer flaks per trinn: sjeldnere kort, fullere kister.'), (s, n) => { s.luck += 0.06 * n; }),
  M('eyes', 1, 5, 80, 2.9, l('Night Eyes', 'Nattøyne'), l('2 % more telling hits per step.', '2 % flere kritiske treff per trinn.'), (s, n) => { s.crit += 0.02 * n; }),
  M('rubber', 1, 4, 60, 2.9, l('Hawk Feathers', 'Haukefjær'), l('What flies, flies 6 % faster per step.', 'Det som flyr, flyr 6 % raskere per trinn.'), (s, n) => { s.reach += 0.06 * n; }),
  M('wick', 1, 4, 60, 2.9, l('Slow Resin', 'Seig kvae'), l('What stays, stays 6 % longer per step.', 'Det som blir liggende, blir liggende 6 % lenger per trinn.'), (s, n) => { s.lasting += 0.06 * n; }),
  M('bearings', 1, 4, 70, 2.9, l('Light Boots', 'Lette støvler'), l('Dash again 6 % sooner per step.', 'Kan bykse igjen 6 % raskere per trinn.'), (s, n) => { s.dash *= 1 - 0.06 * n; }),
  M('rehearsal', 1, 5, 80, 2.9, l('Battle Song', 'Kampsang'), l('The great ability is ready 6 % sooner per step.', 'Den store evnen er klar 6 % raskere per trinn.'), (s, n) => { s.ult += 0.06 * n; }),
  M('again', 2, 5, 200, 2.6, l('Second Opinion', 'Ny vurdering'), l('One more chance per step to have the cards dealt again.', 'Én mulighet til per trinn til å få kortene delt ut på nytt.')),
  M('strike', 2, 4, 250, 2.6, l('Stick of Charcoal', 'Kullstift'), l('One more card per step that may be struck out for the night.', 'Ett kort til per trinn som kan strykes for natta.')),
  M('skip', 2, 3, 150, 2.4, l('No, Thank You', 'Nei takk'), l('One more hand per step that may be passed over, for a little light instead.', 'Én hånd til per trinn som kan stå over, mot litt lys i stedet.')),
  M('packed', 2, 3, 400, 2.8, l('Packed Early', 'Pakket i god tid'), l('Begin with a talisman of your choice: out of two, three, then four.', 'Begynn med en talisman etter eget valg: av to, tre, så fire.')),
  M('haggle', 2, 4, 180, 2.6, l('Friend of the Magpie', 'Skjæras venn'), l('The stall is 10 % cheaper per step.', 'Boden er 10 % billigere per trinn.')),
  M('window', 2, 5, 220, 2.6, l('Open Flame', 'Åpen flamme'), l('6 % more monsters per step, and glimmers and gold count for 6 % more.', '6 % flere monstre per trinn, og glimt og gull teller 6 % mer.'), (s, n) => { s.curse += 0.06 * n; s.growth += 0.06 * n; s.greed += 0.06 * n; }),
  M('fourth', 2, 1, 20000, 1, l('Wider Sleeve', 'Videre erme'), l('Four cards in every hand.', 'Fire kort i hver hånd.')),
  M('extra', 2, 1, 50000, 1, l('One for Luck', 'Én for sikkerhets skyld'), l('One more of everything that is thrown, shot or sent.', 'Én til av alt som kastes, skytes eller sendes.'), (s) => { s.amount += 1; }),
];
export const META_BY: Record<string, MetaDef> = Object.fromEntries(META.map((m) => [m.id, m]));
/** the second drawer opens when the third arena does */
export const drawerOpen = (p: SwarmProfile, drawer: 1 | 2): boolean => drawer === 1 || (p.nights.pines ?? 0) > 0 || (p.stages ?? []).includes('fells');
/** the next step, or null: too dear, or all there is */
export function buyMeta(p: SwarmProfile, id: string): SwarmProfile | null { const m = META_BY[id], n = p.meta[id] ?? 0; if (!m || n >= m.max || !drawerOpen(p, m.drawer) || p.gold < m.cost[n]) return null; return { ...p, gold: p.gold - m.cost[n], meta: { ...p.meta, [id]: n + 1 } }; }
/** everything back, down to the last coin; one kind, or all of them */
export function refundMeta(p: SwarmProfile, id?: string): SwarmProfile { const meta = { ...p.meta }; let gold = p.gold; for (const k of id ? [id] : Object.keys(meta)) { const m = META_BY[k]; if (m) for (let i = 0; i < Math.min(meta[k] ?? 0, m.max); i++) gold += m.cost[i]; delete meta[k]; } return { ...p, gold, meta }; }
/** what is in the box, in gold */ export const spentMeta = (p: SwarmProfile): number => refundMeta({ ...p, gold: 0 }).gold;
