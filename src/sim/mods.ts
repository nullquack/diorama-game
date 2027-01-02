/** Turns blessings, stars and mutators into plain numbers. Recomputed only when something is picked. What is more than a number is done in bless.ts. */
import { CHARMS, charmCount } from '@/content/charms';
import { DASH, HEROES, HERO_COMMON, STEADY } from '@/content/heroes';
import { PERKS } from '@/content/workbench';
import type { HeroId } from './types';

export interface HeroMods {
  speed: number; range: number; dmg: number; rate: number; crit: number; critMul: number; ap: number;
  first: number; collectPer: number; collectCap: number; lampRate: number; lampR: number; /** and further, by the Hearth */ lampFar: number;
  steadyT: number; steadyRate: number; steadyPierce: number; steadyDmg: number; restless: number; afterDash: number; afterDashT: number;
  split: number; splitMul: number; bounce: number; bounceMul: number; pierce: number; splash: number; splashR: number;
  /** × the speed of whoever is hit, and for how long */ chill: number; chillT: number; burn: number; burnT: number; freeze: number; freezeIcd: number; execute: number;
  volleyEvery: number; volleyN: number; volleyMul: number; fullDraw: number; fullDrawMul: number; crane: number; cranePeriod: number; craneMul: number; craneRange: number;
  socks: number; socksN: number; socksMul: number; pennies: number; penniesR: number;
  pickup: number; /** × the rest of a, b and c */ q: number; ult: number; dash: number; lavender: number; lavenderR: number; lavenderT: number;
  /** star wolf6: towers and soldiers nearby */ foreman: number; foremanR: number; /** 1 = the second ability frees towers */ key: number; keyR: number; keyT: number; echo: number; echoDelay: number;
  /** every third blow of those who do not aim standing still is so much harder (star bow4) */ chop: number; /** Saga: more than 0 when her third stroke goes all the way round: how much harder it hits then */ turn: number; /** Rune: how much more the ink splashes, and how much further */ ink: number; inkR: number;
  /** Tora: on the way back, and for each one met on the way out */ longway: number; longwayEach: number; /** Embla: how much wider, and every so many bites */ appetite: number; appetiteEvery: number; /** Ylva and her wolf on the same one */ packhunt: number; packhuntT: number; /** Ravn: × more from behind */ behind: number;
  /** charge of the great ability per drop of light */ oil: number;
  /** towers aim along: extra damage, and how near they have to be */ spotter: number; spotterR: number;
  /** further away or nearer than this: more with the weapon */ farPer: number; farFrom: number; farCap: number; close: number; closeR: number; /** against what flies, and how often it is brought down */ sky: number; skyIcd: number; skyT: number;
  /** star bow7 */ stubborn: number; stubbornCap: number; /** star bow5 */ ripe: number; /** star bow6: 1 = the weapon borrows */ borrow: number; /** star wolf5: seconds for each one dashed past, and how many */ shave: number; shaveN: number; /** star wolf4: seconds a tower that came loose is safe */ safe: number;
  /** star crown1: charge for a level; star crown5: × the rest of an ability that met nobody */ rising: number; miss: number;
  /** × the rest of a alone, extra charges on a, how full the great ability can be (1 or 2), extra points at the start, × the time between great moments of towers */ a: number; charges: number; rMax: number; points: number; act: number;
  /** how much faster than others this one shakes towers free */ free: number; startCharge: number; options: number; freeRerolls: number; luck: number; /** stars owl3, owl5, owl6: coins for no card */ keep: boolean; twice: boolean; pass: number;
  /** what the stars say about prices (Hero.buy): 1 hammer7, 2 hammer5, 4 hammer6; and the first tower is free (ship5) */ buy: number; freeFirst: boolean;
}
const v = (id: string): Record<string, number> => CHARMS[id].v;
const pv = (id: string): Record<string, number> => PERKS[id].v;
export function heroMods(hero: HeroId, charms: readonly string[], perks: readonly string[]): HeroMods {
  const d = HEROES[hero], n = (id: string): number => charmCount(charms, id), lit = (id: string, k: string): number => (perks.includes(id) ? pv(id)[k] : 0), has = (id: string): boolean => perks.includes(id);
  const stack = (id: string, k: string): number => n(id) * v(id)[k];
  const less = (id: string, k: string): number => Math.pow(1 - v(id)[k], n(id));   // each one takes from what is left
  const L = v('longshot'), P = v('pointblank'), S = v('skypiercer'), big = n('bigbuttons');
  return {
    speed: d.speed * (1 + stack('feltsoles', 'speed') + lit('wolf1', 'speed')), range: d.range * (1 + lit('bow2', 'range')),
    dmg: 1 + stack('brasstip', 'dmg') + lit('bow1', 'dmg'), rate: stack('waxstring', 'rate'), crit: d.crit + stack('sharpeye', 'crit') + stack('snowbead', 'crit') + lit('bow3', 'crit'), critMul: d.critMul, ap: d.ap,
    first: n('firstimpression') ? v('firstimpression').mul - 1 : 0, collectPer: v('collector').per / Math.max(1, n('collector')), collectCap: stack('collector', 'cap'),
    lampRate: stack('lampkeeper', 'rate'), lampR: v('lampkeeper').r, lampFar: stack('lampkeeper', 'far'),
    steadyT: d.steady && has('bow4') ? pv('bow4').t : STEADY.t, steadyRate: d.steady && !n('restless') ? STEADY.rate : 0, steadyPierce: hero === 'tora' ? 0 : stack('steadyhand', 'pierce'), steadyDmg: stack('steadyhand', 'dmg'),
    restless: stack('restless', 'rate'), afterDash: stack('afterdash', 'rate'), afterDashT: v('afterdash').dur,
    split: n('splitquill'), splitMul: v('splitquill').mul, bounce: d.bounce, bounceMul: d.bounceMul, pierce: d.pierce, splash: (d.splash ?? 0) + stack('bigbuttons', 'mul'), splashR: d.splashR ? d.splashR + (big ? 0.4 : 0) : v('bigbuttons').r,
    chill: n('coldthread') ? 1 - v('coldthread').slow : 1, chillT: v('coldthread').dur, burn: d.burn, burnT: d.burnT,
    freeze: n('snowbead') ? v('snowbead').dur : 0, freezeIcd: v('snowbead').icd, execute: n('pinningneedle') ? v('pinningneedle').hp : 0,
    volleyEvery: n('sparehands') ? v('sparehands').every - (n('sparehands') - 1) : 0, volleyN: v('sparehands').n, volleyMul: v('sparehands').mul, fullDraw: n('fulldraw') ? v('fulldraw').t : 0, fullDrawMul: v('fulldraw').mul,
    crane: n('papercrane'), cranePeriod: v('papercrane').period, craneMul: v('papercrane').mul, craneRange: v('papercrane').range,
    socks: n('woolsocks') ? v('woolsocks').dist / n('woolsocks') : 0, socksN: v('woolsocks').n, socksMul: v('woolsocks').mul, pennies: stack('hotpennies', 'mul'), penniesR: v('hotpennies').r,
    pickup: HERO_COMMON.pickup * (1 + lit('wolf3', 'pickup')), q: less('quickfingers', 'q'), ult: 1 + stack('pocketwatch', 'ult'),
    dash: DASH.cd * less('feltsoles', 'dash') * (1 - lit('wolf2', 'dash')), lavender: stack('lavendersachet', 'mul'), lavenderR: v('lavendersachet').r, lavenderT: v('lavendersachet').dur,
    foreman: lit('wolf6', 'rate'), foremanR: pv('wolf6').r, key: n('masterkey') ? 1 : 0, keyR: v('masterkey').r, keyT: v('masterkey').dur, echo: stack('echo', 'mul'), echoDelay: v('echo').delay,
    chop: d.steady ? 0 : lit('bow4', 'chop'), turn: stack('fullturn', 'dmg'), ink: stack('indelible', 'mul'), inkR: stack('indelible', 'r'),
    longway: stack('longway', 'dmg'), longwayEach: stack('longway', 'each'), appetite: stack('appetite', 'r'), appetiteEvery: n('appetite') ? v('appetite').every : 0, packhunt: stack('packhunt', 'dmg'), packhuntT: v('packhunt').t, behind: stack('frombehind', 'dmg'),
    oil: stack('oilcan', 'charge'), spotter: n('spotter') ? v('spotter').dmg : 0, spotterR: v('spotter').r,
    farPer: n('longshot') ? L.dmg : 0, farFrom: L.from, farCap: L.cap, close: n('pointblank') ? P.dmg : 0, closeR: P.r, sky: n('skypiercer') ? S.dmg : 0, skyIcd: S.icd, skyT: S.down,
    stubborn: lit('bow7', 'step'), stubbornCap: pv('bow7').cap, ripe: lit('bow5', 'react'), borrow: has('bow6') ? 1 : 0, shave: lit('wolf5', 's'), shaveN: pv('wolf5').n, safe: lit('wolf4', 'safe'),
    rising: lit('crown1', 'charge'), miss: has('crown5') ? pv('crown5').miss : 1, a: 1 - lit('crown3', 'a'), charges: lit('crown6', 'charges'), rMax: has('crown7') ? pv('crown7').max : 1, points: lit('crown2', 'points'), act: n('oldmagic') ? 1 - v('oldmagic').haste : 1,
    free: 1 + lit('wolf4', 'free') * 1.5, startCharge: 0, options: 3 + lit('owl4', 'n'), freeRerolls: lit('owl1', 'free'), luck: lit('owl2', 'luck'), keep: has('owl3'), twice: has('owl5'), pass: lit('owl6', 'gold'),
    buy: (has('hammer7') ? 1 : 0) | (has('hammer5') ? 2 : 0) | (has('hammer6') ? 4 : 0), freeFirst: has('ship5'),
  };
}
export interface TeamMods {
  build: number; upgrade: number; sell: number; barrier: number; /** barricades mend, share per second */ mend: number; lampHp: number; lampHeal: number; towerRate: number; gold: number; early: number;
  /** lucky large coins: odds and value; drops of light */ gild: number; gildValue: number; oilOdds: number; oilAlways: boolean;
  /** the Hearth's steps: price, health they add, reach, burn and dazzle of the light, extra damage monsters in it take */ lampCost: number; lampSteps: number; lampLight: number; lampBurn: number; lampDazzle: number; lampExpose: number;
  /** soldiers that hear a song: × more dealt, × less taken */ parade: number; paradeLess: number;
  /** how long towers stay jammed */ jam: number;
  /** what cards and stars change about the reactions */ react: ReactMods; /** on top of the multiplier for weak */ weak: number; /** faster, and harder, for everybody while the Hearth is low */ lasthope: number;
  /** star flame4: light from the beginning, its reach and how much it slows; star flame5: what whoever bites gets back; star flame6: it can be fed */ glow: number; glowSlow: number; wrath: number; wrathIcd: number; feed: boolean;
  /** star ship4: coins on top of what a thief carried; star ship6: share of the gold after a wave, and the most of it */ finders: number; interest: number; interestCap: number;
  /** a star comes down for every so many that fall: how many, × B, how wide; whose */ starN: number; starMul: number; starR: number;
  /** bargains: × the Hearth's full health, × what Wardens do, × how many come */ glass: number; glassDmg: number; crowd: number;
}
/** Steam: radius and share for the others. Blast: × radius and damage. Wildfire: more bodies, × time. Cracked armour: ×. Ice roots: longer, and so near the next is held too. Seeds: more of them, and do they mark. chain: links of the chain reaction. coins: for each reaction. */
export interface ReactMods { steamR: number; steamMul: number; blastR: number; blastDmg: number; fireN: number; fireT: number; crackMul: number; holdT: number; holdNext: number; seedN: number; seedMark: boolean; chain: number; coins: number }
export const NO_REACT: Readonly<ReactMods> = { steamR: 0, steamMul: 0, blastR: 1, blastDmg: 1, fireN: 0, fireT: 1, crackMul: 1, holdT: 0, holdNext: 0, seedN: 0, seedMark: false, chain: 0, coins: 0 };
/** How many links a chain reaction can have. */
const LINKS = 3;
/** Effects shared by the whole team: stars count once, blessings add up over players where the card says so, and those that are once per team count once. `gone`: what those carried who have left; a bargain holds. */
export function teamMods(heroes: readonly { charms: readonly string[]; perks: readonly string[] }[], gone: readonly string[] = []): TeamMods {
  const any = (id: string): boolean => heroes.some((h) => h.perks.includes(id)), lit = (id: string, k: string): number => (any(id) ? pv(id)[k] : 0), sum = (id: string): number => heroes.reduce((a, h) => a + charmCount(h.charms, id), 0), on = (id: string, k: string): number => (sum(id) ? v(id)[k] : 0), got = (id: string): boolean => sum(id) > 0;
  const cost = Math.pow(1 - v('thrift').cost, Math.min(4, sum('thrift'))), oak = Math.min(4, sum('sewingkit')), glass = got('glasshearth') || gone.includes('glasshearth'), crowd = got('comeandgetit') || gone.includes('comeandgetit');
  return {
    build: cost, upgrade: cost * (1 - lit('hammer2', 'cost')), sell: any('hammer1') ? 1 : 0.75, barrier: 1 + oak * v('sewingkit').hp + lit('hammer3', 'hp'), mend: oak * v('sewingkit').mend,
    lampHp: lit('flame1', 'hp'), lampHeal: lit('flame3', 'heal') + Math.min(2, sum('lampkeeper')) * v('lampkeeper').heal, towerRate: on('grandfatherclock', 'rate'), gold: lit('ship1', 'gold') + lit('ship2', 'gold'), early: 1 + lit('ship3', 'early'),
    gild: got('gilder') ? Math.min(3, sum('gilder')) / v('gilder').odds : 0, gildValue: v('gilder').value, oilOdds: got('oilcan') ? v('oilcan').odds : 1, oilAlways: got('oilcan'),
    lampCost: cost * (1 - lit('flame2', 'cost')), lampSteps: glass ? 1 - v('glasshearth').hp : 1, lampLight: 1, lampBurn: 1, lampDazzle: 1, lampExpose: 0,
    parade: on('parade', 'dmg'), paradeLess: on('parade', 'less'), jam: 1, weak: on('knowenemy', 'dmg'), lasthope: on('lasthope', 'rate'),
    react: {
      steamR: on('thermal', 'r'), steamMul: on('thermal', 'mul'), blastR: 1 + on('fuse', 'r'), blastDmg: 1 + on('fuse', 'dmg'), fireN: on('tinderwood', 'n'), fireT: 1 + on('tinderwood', 'dur'), crackMul: 1 + on('glassheart', 'dmg'),
      holdT: on('deeproots', 't'), holdNext: on('deeproots', 'r'), seedN: on('perfume', 'n'), seedMark: got('perfume'), chain: got('chainreaction') ? LINKS : 0, coins: got('alchemy') ? 1 : 0,
    },
    glow: lit('flame4', 'r'), glowSlow: lit('flame4', 'slow'), wrath: lit('flame5', 'dmg'), wrathIcd: pv('flame5').icd, feed: any('flame6'), finders: lit('ship4', 'gold'), interest: lit('ship6', 'share'), interestCap: pv('ship6').cap,
    starN: on('starfall', 'n'), starMul: v('starfall').mul, starR: v('starfall').r, glass: glass ? 1 - v('glasshearth').hp : 1, glassDmg: glass ? 1 + v('glasshearth').dmg : 1, crowd: crowd ? 1 + v('comeandgetit').more : 1,
  };
}
