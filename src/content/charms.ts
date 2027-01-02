/** Blessings: what a Warden picks between the waves, one out of three. `v` holds the numbers used by both the simulation (sim/mods.ts, sim/bless.ts) and the description. Sixty-four of them; the reasons are in docs/round4/growth.md 3. */
import type { L } from '@/core/i18n';
import { elCode, TOWER_IDS, type ElementId, type GameState, type Hero, type HeroId, type TowerId } from '@/sim/types';
import { enemiesBuilt, isFlyer } from './enemies';
import { countBits, teamElements } from './growth';
import { abilityOf, HEROES } from './heroes';
import { CAMPAIGN } from './rosters';
import { fill, l, nth, num } from './text';
import { elementOf, towerName } from './towers';

/** 0 bronze, 1 silver, 2 gold */
export type Rarity = 0 | 1 | 2;
export type CharmTag = 'bow' | 'body' | 'tower' | 'coin' | 'ability' | 'fire' | 'frost' | 'storm' | 'wild' | 'react' | 'dash' | 'steady' | 'lamp' | 'spark' | 'smoke';
/** What kind of choice it is, for the light on the card. The last two are only for the forms further down, which are no cards any more. */
export type CharmKind = 'plain' | 'style' | 'ability' | 'element' | 'reaction' | 'tower' | 'coin' | 'hearth' | 'own' | 'pact' | 'partner' | 'evolution';
/** What has to be true for a card to do anything, see `charmFits`. */
export type Need = 'soldiers' | 'element' | 'reaction' | 'flyers' | 'wake' | 'early' | 'three' | 'hurt' | 'whole';
export interface CharmDef {
  id: string; name: L; desc: L; rarity: Rarity; kind: CharmKind;
  /** how much stronger it makes a Warden, in percent; what the bots go by */ worth: number;
  /** how many times one Warden can take it */ max: number; /** and the whole team */ most?: number;
  tags: CharmTag[];
  /** only offered to these Wardens */ heroes?: HeroId[];
  /** only to those who aim better standing still */ steady?: true;
  /** only to those who reach far; only to those who do not fight hand to hand */ reach?: 'far' | 'shot';
  /** offered less or more often to these Wardens */ bias?: Partial<Record<HeroId, number>>;
  /** both towers have to be there: one stands, and the other stands or is in somebody's hand */ towers?: TowerId[];
  /** a weapon mark: one of these to a Warden, and never that of the weapon itself */ mark?: ElementId | 'all';
  /** the reaction of these two: the team has to have both */ both?: [ElementId, ElementId];
  /** never together with these */ not?: string[];
  /** once per team: a second one would do nothing */ team?: true;
  needs?: Need;
  /** a form of an ability from before the forms were the abilities' own */ evo?: 'q' | 'r';
  /** pictogram */ icon: string;
  v: Record<string, number>;
}
export const RARITY_NAME: Record<Rarity, L> = { 0: l('Bronze', 'Bronse'), 1: l('Silver', 'Sølv'), 2: l('Gold', 'Gull') };
/** `own` is about somebody: `kindName` says whom. */
export const KIND_NAME: Record<CharmKind, L> = {
  plain: l('Improvement', 'Forbedring'), style: l('Way of fighting', 'Kampstil'), ability: l('Abilities', 'Evner'), element: l('Element', 'Element'), reaction: l('Reaction', 'Reaksjon'), tower: l('Towers', 'Tårn'), coin: l('Gold', 'Gull'), hearth: l('The Hearth', 'Stjerneilden'), own: l('Only for {hero}', 'Bare for {hero}'), pact: l('A bargain', 'En handel'),
  partner: l('Towers', 'Tårn'), evolution: l('Abilities', 'Evner'),
};
/** The light on the card: the kind, and for an element that one's own colour. */
export const KIND_COLOUR: Record<CharmKind, string> = { plain: '#e8ecf8', style: '#ff8a5c', ability: '#8fb4ff', element: '#ffffff', reaction: '#ff7ad0', tower: '#7fe0b0', coin: '#ffc93c', hearth: '#9fe4ff', own: '#ffffff', pact: '#e0364c', partner: '#7fe0b0', evolution: '#8fb4ff' };
/** Placeholders: `{x}` prints v.x, `{x%}` prints it as a percentage, `{x#}` as 3rd / 3. */
const C = (id: string, kind: CharmKind, rarity: Rarity, worth: number, max: number, icon: string, tags: CharmTag[], name: L, desc: L, v: Record<string, number>, extra: Partial<CharmDef> = {}): CharmDef => {
  const vars: Record<string, L> = {}; for (const k in v) vars[k] = num(v[k]);
  const p = (s: string, g: 'en' | 'no'): string => s.replace(/\{(\w+)%\}/g, (_, k: string) => `${Math.round(Math.abs(v[k]) * 100)} %`).replace(/\{(\w+)#\}/g, (_, k: string) => nth(v[k])[g]);
  return { id, name, kind, rarity, worth, max, tags, icon, v, desc: fill({ en: p(desc.en, 'en'), no: p(desc.no, 'no') }, vars), ...extra };
};
/** what the two cards about one particular ability say when nobody in particular is asking; `descOf` names it */
const SOME: Record<string, L> = { b: l('Your second ability', 'Den andre evnen din'), echo: l('One of your abilities', 'En av evnene dine') };
const LIST: CharmDef[] = [
  // ---- bronze ----
  C('brasstip', 'plain', 0, 4, 4, 'blade', ['bow'], l('Keen Edge', 'Skarp egg'), l('Your weapon does {dmg%} more damage.', 'Våpenet ditt gjør {dmg%} mer skade.'), { dmg: 0.16 }),
  C('waxstring', 'plain', 0, 4.5, 4, 'swift', ['bow'], l('Nimble Fingers', 'Kvikke fingre'), l('Attack {rate%} faster.', 'Du angriper {rate%} raskere.'), { rate: 0.34 }),
  C('sharpeye', 'plain', 0, 4, 3, 'eye', ['bow'], l('Sharp Eye', 'Skarpt øye'), l('{crit%} better odds of a critical hit, which counts double.', '{crit%} større sjanse for et kritisk treff, som teller dobbelt.'), { crit: 0.24 }, { bias: { flint: 0.4, embla: 0.6 } }),
  C('feltsoles', 'plain', 0, 3, 2, 'feet', ['body', 'dash'], l('Road Legs', 'Veivante bein'), l('Walk {speed%} faster and dash again {dash%} sooner.', 'Du går {speed%} raskere og kan bykse igjen {dash%} tidligere.'), { speed: 0.12, dash: 0.2 }),
  C('quickfingers', 'ability', 0, 4.5, 2, 'mind', ['ability'], l('Quick Mind', 'Rask i hodet'), l('Your three quick abilities are ready {q%} sooner.', 'De tre raske evnene dine er klare {q%} tidligere.'), { q: 0.14 }),
  C('pocketwatch', 'ability', 0, 4, 2, 'risingstar', ['ability'], l('Rising Star', 'Stigende stjerne'), l('Your great ability charges {ult%} faster.', 'Den store evnen din lades {ult%} raskere.'), { ult: 0.45 }),
  C('thrift', 'coin', 0, 4.5, 2, 'scales', ['coin', 'tower'], l('Fair Prices', 'Gode priser'), l('Towers and the Hearth cost the whole team {cost%} less.', 'Tårnene og Stjerneilden koster hele laget {cost%} mindre.'), { cost: 0.06 }, { most: 4 }),
  C('sewingkit', 'tower', 0, 4, 2, 'shield', ['tower'], l('Oak and Iron', 'Eik og jern'), l('Barricades and soldiers have {hp%} more health. Barricades mend by {mend%} a second.', 'Sperringer og soldater har {hp%} mer helse. Sperringer reparerer seg med {mend%} i sekundet.'), { hp: 0.35, mend: 0.02 }, { needs: 'soldiers', most: 4 }),
  C('oilcan', 'hearth', 0, 3.5, 1, 'drop', ['lamp', 'ability'], l('Stardrops', 'Stjernedrypp'), l('Drops of light fall twice as often, also when the Hearth is whole. Each one charges your great ability by {charge%}.', 'Lysdråper faller dobbelt så ofte, også når Stjerneilden er hel. Hver dråpe lader den store evnen din med {charge%}.'), { odds: 2, charge: 0.06 }, { team: true }),
  C('sulphurtip', 'element', 0, 5, 1, 'fire', ['bow', 'fire'], l('Kindled', 'Antent'), l('Every {every#} attack leaves the mark of fire, and a burn of {burn} damage a second.', 'Hvert {every#} angrep setter ildmerket, og gir en brann på {burn} skade i sekundet.'), { every: 3, burn: 5.4, dur: 3 }, { mark: 'fire' }),
  C('coldthread', 'element', 0, 5, 1, 'frost', ['bow', 'frost'], l('Rimed', 'Rimlagt'), l('Every {every#} attack leaves the mark of frost. All your hits slow monsters by {slow%} for {dur} seconds.', 'Hvert {every#} angrep setter frostmerket. Alle treffene dine bremser monstre med {slow%} i {dur} sekunder.'), { every: 3, slow: 0.2, dur: 1.6 }, { mark: 'frost' }),
  C('stormtip', 'element', 0, 5, 1, 'storm', ['bow', 'storm'], l('Charged', 'Ladet'), l('Every {every#} attack leaves the mark of storm and jumps on to one more monster for {mul%} damage.', 'Hvert {every#} angrep setter tordenmerket og hopper videre til ett monster til med {mul%} skade.'), { every: 3, mul: 0.8, r: 3.5 }, { mark: 'storm' }),
  C('thorntip', 'element', 0, 5, 1, 'wild', ['bow', 'wild'], l('Thorned', 'Tornekledd'), l('Every {every#} attack leaves the mark of the wild. When such a monster falls, thorns fly at the {n} nearest for {mul%} damage.', 'Hvert {every#} angrep setter villmerket. Når et slikt monster faller, flyr det torner mot de {n} nærmeste med {mul%} skade.'), { every: 3, n: 2, mul: 0.7, r: 4 }, { mark: 'wild' }),
  C('huntluck', 'ability', 0, 4.5, 1, 'trail', ['ability'], l("Hunter's Luck", 'Jaktlykke'), l('Every monster an ability fells makes that ability ready {s} seconds sooner, {n} monsters at most.', 'Hvert monster en evne feller, gjør evnen klar {s} sekunder tidligere, høyst {n} monstre.'), { s: 0.5, n: 6 }),
  C('opening', 'ability', 0, 4, 1, 'gate', ['ability'], l('Opening Move', 'Åpningstrekk'), l('Your first ability in every wave does {dmg%} more damage and needs no rest afterwards.', 'Den første evnen du bruker i hver bølge, gjør {dmg%} mer skade og trenger ingen hvile etterpå.'), { dmg: 0.6 }),
  C('knowenemy', 'element', 0, 4, 1, 'book', ['react'], l('Know Your Enemy', 'Kjenn din fiende'), l('Monsters that are weak to an element take another {dmg%} from it. Goes for the whole team.', 'Monstre som er svake mot et element, tar {dmg%} til av det. Gjelder hele laget.'), { dmg: 0.2 }, { team: true, needs: 'element' }),
  // ---- silver ----
  C('splitquill', 'style', 1, 6, 2, 'split', ['bow'], l('Split Shot', 'Delt skudd'), l('Every attack sends one more shot at another monster, for {mul%} damage.', 'Hvert angrep sender ett skudd til mot et annet monster, med {mul%} skade.'), { mul: 0.42 }),
  C('lavendersachet', 'element', 1, 5, 1, 'mist', ['dash', 'wild'], l('Mist Step', 'Tåkesteg'), l('A dash leaves green mist behind for {dur} seconds. It goes through armour and leaves the mark of the wild.', 'Et byks legger igjen grønn tåke i {dur} sekunder. Den går gjennom panser og setter villmerket.'), { mul: 1.6, dur: 4, r: 2.5 }),
  C('steadyhand', 'style', 1, 6, 2, 'rooted', ['steady', 'bow'], l('Planted Feet', 'Stødig på beina'), l('While you stand still, your shots pass through one more monster and hit {dmg%} harder.', 'Når du står stille, går skuddene dine gjennom ett monster til og treffer {dmg%} hardere.'), { pierce: 1, dmg: 0.28 }, { steady: true, not: ['restless'] }),
  C('restless', 'style', 1, 6, 1, 'wind', ['bow', 'dash'], l('Restless', 'Rastløs'), l('Attack {rate%} faster while you walk. Standing still no longer helps.', 'Du angriper {rate%} raskere mens du går. Å stå stille hjelper ikke lenger.'), { rate: 0.7 }, { steady: true, not: ['steadyhand', 'fulldraw'] }),
  C('firstimpression', 'style', 1, 5.5, 1, 'first', ['bow'], l('First Strike', 'Første slag'), l('Your first hit on each monster does {mul} times the damage.', 'Det første treffet ditt på hvert monster gjør {mul} ganger så stor skade.'), { mul: 3 }, { bias: { tinn: 2, flint: 0.3 } }),
  C('afterdash', 'style', 1, 6, 1, 'dash', ['dash', 'bow'], l('Second Wind', 'Ny giv'), l('After a dash you attack {rate%} faster for {dur} seconds. Every monster you fell meanwhile starts them over.', 'Etter et byks angriper du {rate%} raskere i {dur} sekunder. Hvert monster du feller imens, starter dem på nytt.'), { rate: 0.9, dur: 3 }),
  C('woolsocks', 'element', 1, 5.5, 2, 'sparks', ['storm', 'body'], l('Sparks Underfoot', 'Gnister under skoene'), l('Walking charges you. After every {dist} steps your next hit throws lightning at {n} monsters and leaves the mark of storm.', 'Du lades opp når du går. Etter {dist} skritt kaster neste treff lyn på {n} monstre og setter tordenmerket.'), { dist: 9, n: 4, mul: 1.6 }),
  C('pinningneedle', 'style', 1, 6.5, 1, 'mercy', ['bow'], l('Mercy Stroke', 'Nådestøt'), l('Your hits end any monster below a third of its health, and it pays {coin} coin more. Crowned ones below a sixth, bosses never.', 'Treffene dine gjør slutt på monstre med under en tredel av helsa igjen, og de betaler {coin} mynt ekstra. Kronede under en sjettedel, sjefer aldri.'), { hp: 0.333, elite: 0.167, coin: 1 }),
  C('collector', 'coin', 1, 5, 2, 'hoard', ['coin', 'bow'], l("Dragon's Hoard", 'Drageskatt'), l('1 % more damage with your weapon for every {per} coins the team has not spent, up to {cap%}.', '1 % mer skade med våpenet ditt for hver {per#} mynt laget ikke har brukt, opptil {cap%}.'), { per: 8, cap: 0.3 }),
  C('hotpennies', 'element', 1, 5, 2, 'hotcoin', ['coin', 'fire'], l('Hot Coins', 'Glohete mynter'), l('Every coin you pick up flings sparks at the {n} nearest monsters. They leave the mark of fire.', 'Hver mynt du plukker opp, kaster gnister på de {n} nærmeste monstrene. De setter ildmerket.'), { n: 3, mul: 1.8, r: 10 }),
  C('parade', 'tower', 1, 5, 1, 'banner', ['tower'], l('Battle Hymn', 'Kampsang'), l('Soldiers from a {toybox} that hears a {musicbox} hit {dmg%} harder and take {less%} less damage.', 'Soldater fra en {toybox} som hører en {musicbox}, slår {dmg%} hardere og tar {less%} mindre skade.'), { dmg: 0.3, less: 0.25 }, { team: true, towers: ['toybox', 'musicbox'] }),
  C('spotter', 'tower', 1, 6, 1, 'point', ['tower', 'bow'], l('Follow My Lead', 'Følg meg'), l('Towers within {r} steps of you shoot at whatever you last hit, if they can reach it, and hit it {dmg%} harder.', 'Tårn innen {r} skritt fra deg skyter på det du sist traff, hvis de når det, og treffer det {dmg%} hardere.'), { r: 9, dmg: 0.22 }),
  C('masterkey', 'tower', 1, 5, 1, 'horn', ['tower', 'ability'], l('Battle Cry', 'Kamprop'), l('{b} frees towers within {r} steps, and nothing can jam them for {dur} seconds.', '{b} løsner tårn innen {r} skritt, og ingenting kan sette dem fast på {dur} sekunder.'), { r: 9, dur: 8 }),
  C('lampkeeper', 'hearth', 1, 5, 1, 'hearth', ['lamp', 'bow'], l('Hearth Guard', 'Ildvakt'), l('Within {r} steps of the Hearth you attack {rate%} faster and reach {far%} further. It mends by {heal} after every wave.', 'Innen {r} skritt fra Stjerneilden angriper du {rate%} raskere og når {far%} lenger. Den leges med {heal} etter hver bølge.'), { rate: 0.55, far: 0.3, r: 11, heal: 3 }),
  C('thermal', 'reaction', 1, 6, 1, 'steam', ['react', 'fire', 'frost'], l('Boiling Point', 'Kokepunktet'), l('Steam bursts also scald everything within {r} steps, for {mul%} of the damage.', 'Dampsmell skålder også alt innen {r} skritt, med {mul%} av skaden.'), { r: 2.5, mul: 0.5 }, { team: true, both: ['fire', 'frost'] }),
  C('fuse', 'reaction', 1, 6, 1, 'fuse', ['react', 'fire', 'storm'], l('Dry Powder', 'Tørt krutt'), l('Blasts reach {r%} further and hit {dmg%} harder.', 'Smell når {r%} lenger og slår {dmg%} hardere.'), { r: 0.3, dmg: 0.35 }, { team: true, both: ['fire', 'storm'] }),
  C('tinderwood', 'reaction', 1, 6, 1, 'wildfire', ['react', 'fire', 'wild'], l('Dry Summer', 'Tørkesommer'), l('Wildfire jumps to {n} more and burns {dur%} longer.', 'Løpeild hopper til {n} flere og brenner {dur%} lenger.'), { n: 3, dur: 0.5 }, { team: true, both: ['fire', 'wild'] }),
  C('glassheart', 'reaction', 1, 6, 1, 'crack', ['react', 'frost', 'storm'], l('Thin Ice', 'Tynn is'), l('Shattered monsters take {dmg%} more damage from everything for as long as their armour is broken.', 'Monstre som er splintret, tar {dmg%} mer skade av alt så lenge panseret er i stykker.'), { dmg: 0.18 }, { team: true, both: ['frost', 'storm'] }),
  C('deeproots', 'reaction', 1, 5.5, 1, 'root', ['react', 'frost', 'wild'], l('Well Rooted', 'Godt rotfestet'), l('Ice roots hold {t} second longer and take the nearest neighbour as well.', 'Isrøtter holder {t} sekund lenger og tar med seg den nærmeste naboen.'), { t: 1, r: 2.5 }, { team: true, both: ['frost', 'wild'] }),
  C('perfume', 'reaction', 1, 6, 1, 'seed', ['react', 'storm', 'wild'], l('Pollen', 'Pollen'), l('Spark seeds fly to {n} more, and leave the mark of the wild where they land.', 'Gnistfrø flyr til {n} flere og setter villmerket der de lander.'), { n: 2 }, { team: true, both: ['storm', 'wild'] }),
  C('alchemy', 'coin', 1, 5, 1, 'alchemy', ['coin', 'react'], l('Alchemy', 'Alkymi'), l('Every reaction drops a coin, up to {cap} in a wave.', 'Hver reaksjon slipper en mynt, opptil {cap} i hver bølge.'), { cap: 14 }, { team: true, needs: 'reaction' }),
  C('longshot', 'style', 1, 6, 1, 'falcon', ['bow'], l('Long View', 'Vidsyn'), l('{dmg%} more damage with your weapon for every step beyond {from}, up to {cap%}.', '{dmg%} mer skade med våpenet ditt for hvert skritt lenger unna enn {from}, opptil {cap%}.'), { dmg: 0.07, from: 5, cap: 0.42 }, { reach: 'far', not: ['pointblank'] }),
  C('pointblank', 'style', 1, 6, 1, 'close', ['bow'], l('Close Quarters', 'På kloss hold'), l('Your weapon does {dmg%} more damage to monsters within {r} steps of you.', 'Våpenet ditt gjør {dmg%} mer skade på monstre innen {r} skritt fra deg.'), { dmg: 0.38, r: 4 }, { reach: 'shot', not: ['longshot'] }),
  C('skypiercer', 'style', 1, 5.5, 1, 'skyfall', ['bow'], l('Skybreaker', 'Himmelstormer'), l('You hit flyers {dmg%} harder, and at most every {icd} seconds a hit brings one down for {down} seconds. Bosses stay up.', 'Du treffer flygende {dmg%} hardere, og høyst hvert {icd#} sekund tar et treff en av dem ned på bakken i {down} sekunder. Sjefer blir i lufta.'), { dmg: 0.3, icd: 5, down: 1.8 }, { needs: 'flyers' }),
  C('combo', 'ability', 1, 5.5, 1, 'three', ['ability'], l('Three in a Row', 'Tre på rad'), l('Use your three quick abilities within {t} seconds, and each of them is ready {s} seconds sooner.', 'Bruk de tre raske evnene dine innen {t} sekunder, så er hver av dem klar {s} sekunder tidligere.'), { t: 8, s: 3 }, { needs: 'three' }),
  C('oldmagic', 'tower', 1, 5, 1, 'awake', ['tower'], l('Old Magic', 'Gammel magi'), l('Awakening a tower costs you {cost%} less, and its great moment comes {haste%} sooner.', 'Å vekke et tårn koster deg {cost%} mindre, og det store øyeblikket kommer {haste%} tidligere.'), { cost: 0.25, haste: 0.25 }, { needs: 'wake' }),
  C('readymade', 'tower', 1, 6, 1, 'blocks', ['tower'], l('Ready-Made', 'Ferdig hogd'), l('The next {n} towers you build stand at level 2 at once.', 'De neste {n} tårnene du bygger, står på nivå 2 med en gang.'), { n: 3 }, { needs: 'early' }),
  C('fullturn', 'own', 1, 6.5, 1, 'circle', ['bow'], l('All the Way Round', 'Hele veien rundt'), l('Every third stroke goes all the way round, and hits {dmg%} harder.', 'Hvert tredje slag går hele veien rundt og treffer {dmg%} hardere.'), { dmg: 0.25 }, { heroes: ['saga'] }),
  C('indelible', 'own', 1, 6.5, 2, 'ink', ['bow'], l('Spreading Ink', 'Blekk som sprer seg'), l('When an inked monster falls, the ink splashes {mul%} harder and {r%} further.', 'Når et monster med blekk på seg faller, spruter blekket {mul%} hardere og {r%} lenger.'), { mul: 1, r: 0.35 }, { heroes: ['rune'] }),
  C('longway', 'own', 1, 6.5, 1, 'hammer', ['bow'], l('The Long Way Home', 'Lang vei hjem'), l('The hammer hits {dmg%} harder on its way back, and a little more for every monster it passed on the way out.', 'Hammeren treffer {dmg%} hardere på vei tilbake, og litt til for hvert monster den passerte på vei ut.'), { dmg: 0.25, each: 0.06 }, { heroes: ['tora'] }),
  C('appetite', 'own', 1, 6.5, 1, 'jaws', ['bow'], l('Growing Appetite', 'Voksende matlyst'), l("The dragon's bites reach {r%} wider, and every {every#} bite counts double.", 'Bittene til dragen tar {r%} bredere, og hvert {every#} bitt teller dobbelt.'), { r: 0.4, every: 5 }, { heroes: ['embla'] }),
  C('packhunt', 'own', 1, 6.5, 1, 'paw', ['bow'], l('Pack Hunt', 'Flokkjakt'), l('What you and the wolf both hit within {t} seconds takes {dmg%} more from you both.', 'Det både du og ulven treffer innen {t} sekunder, tar {dmg%} mer skade fra dere begge.'), { t: 2, dmg: 0.28 }, { heroes: ['ylva'] }),
  C('frombehind', 'own', 1, 6.5, 1, 'dagger', ['bow', 'dash'], l('From Behind', 'Bakfra'), l('Knives from behind hit {dmg%} harder than before, and each monster you fell that way makes your dash ready.', 'Kniver bakfra treffer {dmg%} hardere enn før, og hvert monster du feller slik, gjør bykset ditt klart.'), { dmg: 0.25 }, { heroes: ['ravn'] }),
  // ---- gold ----
  C('sparehands', 'style', 2, 8, 2, 'fan', ['bow'], l('Volley', 'Salve'), l('Every {every#} attack is a fan of {n} shots where you aim, each {mul%} as strong.', 'Hvert {every#} angrep er en vifte på {n} skudd dit du sikter, hvert av dem {mul%} så sterkt.'), { every: 3, n: 4, mul: 0.5 }),
  C('snowbead', 'element', 2, 8, 1, 'iceheart', ['frost', 'bow'], l('Heart of Ice', 'Ishjerte'), l('Your critical hits freeze a monster for {dur} seconds and leave the mark of frost, at most every {icd} seconds each. {crit%} better odds of one.', 'De kritiske treffene dine fryser et monster i {dur} sekunder og setter frostmerket, høyst hvert {icd#} sekund for hvert av dem. {crit%} større sjanse for et.'), { dur: 1.5, crit: 0.24, icd: 4 }),
  C('fulldraw', 'style', 2, 8, 1, 'fulldraw', ['steady', 'bow'], l('Full Draw', 'Fullt drag'), l('Stand still for {t} seconds, and your next shot does {mul} times the damage, through everything.', 'Stå stille i {t} sekunder, så gjør det neste skuddet ditt {mul} ganger skaden, tvers gjennom alt.'), { t: 1.8, mul: 3 }, { steady: true, not: ['restless'] }),
  C('papercrane', 'style', 2, 9, 2, 'wisp', ['bow'], l('Familiar', 'Følgesvenn'), l('A small light follows you and hits as hard as you do, at monsters you are not looking at.', 'Et lite lys følger deg og treffer like hardt som deg, på monstre du ikke ser på.'), { period: 0.8, mul: 1, range: 12 }),
  C('bigbuttons', 'style', 2, 9, 2, 'burst', ['bow'], l('Starburst', 'Stjernesprut'), l('Your shots burst where they hit, for {mul%} damage to everything within {r} steps.', 'Skuddene dine sprekker der de treffer, med {mul%} skade på alt innen {r} skritt.'), { mul: 0.45, r: 1.9 }, { heroes: ['linnea', 'rune', 'tinn', 'flint', 'naal', 'ravn'], bias: { flint: 0.4, ravn: 0.5 } }),
  C('echo', 'ability', 2, 8, 1, 'echo', ['ability'], l('Echo', 'Ekko'), l('{echo} happens once more a moment later, {mul%} as strong.', '{echo} skjer én gang til et øyeblikk senere, {mul%} så sterkt.'), { mul: 0.7, delay: 0.9 }),
  C('overflow', 'ability', 2, 7.5, 1, 'overflow', ['ability'], l('Overflowing', 'Flommer over'), l('When you use your great ability, the other three are ready at once.', 'Når du bruker den store evnen, er de tre andre klare med en gang.'), {}),
  C('gilder', 'coin', 2, 7, 1, 'nugget', ['coin'], l('Golden Touch', 'Gullhånd'), l('One monster in {odds} drops a lump of gold worth {value}, whoever fells it.', 'Ett av {odds} monstre slipper en gullklump verdt {value}, uansett hvem som feller det.'), { odds: 12, value: 10 }, { most: 3 }),
  C('grandfatherclock', 'tower', 2, 9, 1, 'gears', ['tower'], l('Full Tilt', 'For fullt'), l('Every tower works {rate%} faster. Always.', 'Alle tårn jobber {rate%} raskere. Alltid.'), { rate: 0.24 }, { team: true }),
  C('chainreaction', 'reaction', 2, 8.5, 1, 'chain', ['react'], l('One Thing Leads to Another', 'Det ene tar det andre'), l('A reaction throws its last mark on to the {n} nearest monsters within {r} steps.', 'En reaksjon kaster det siste merket sitt videre til de {n} nærmeste monstrene innen {r} skritt.'), { n: 2, r: 3 }, { team: true, needs: 'reaction' }),
  C('fourwinds', 'element', 2, 8.5, 1, 'winds', ['bow', 'fire', 'frost', 'storm', 'wild', 'react'], l('Four Winds', 'Fire vinder'), l('Every other attack leaves a mark, a new one each time: fire, frost, storm, wild.', 'Annethvert angrep setter et merke, et nytt hver gang: ild, frost, torden, villskap.'), { every: 2 }, { mark: 'all' }),
  C('starfall', 'style', 2, 8, 1, 'starfall', ['bow'], l('Starfall', 'Stjernefall'), l('For every {n#} monster the team fells, a star falls where they stand thickest.', 'For hvert {n#} monster laget feller, faller det en stjerne der de står tettest.'), { n: 25, mul: 8, r: 3 }, { team: true }),
  C('lasthope', 'hearth', 2, 7, 1, 'defy', ['lamp'], l('Defiance', 'Trass'), l('While the Hearth has less than half its health, Wardens work {rate%} faster, and towers hit that much harder.', 'Når Stjerneilden har under halvparten av helsa igjen, jobber vokterne {rate%} raskere, og tårnene slår tilsvarende hardere.'), { rate: 0.35 }, { team: true, needs: 'hurt' }),
  C('glasshearth', 'pact', 2, 8, 1, 'brittle', ['lamp'], l('Brittle Flame', 'Skjør ild'), l('The Hearth loses {hp%} of its health for good. All Wardens do {dmg%} more damage.', 'Stjerneilden mister {hp%} av helsa for godt. Alle voktere gjør {dmg%} mer skade.'), { hp: 0.25, dmg: 0.25 }, { team: true, needs: 'whole' }),
  C('comeandgetit', 'pact', 2, 8, 1, 'drum', ['coin'], l('Come and Get It', 'Bare kom'), l('From now on {more%} more monsters come. Take two more blessings at once.', 'Fra nå av kommer det {more%} flere monstre. Ta to velsignelser til med en gang.'), { more: 0.12, n: 2 }, { team: true, needs: 'early' }),
];
/** The forms of the abilities as they were while they were cards. They live with the abilities now (content/heroes) and are never dealt; the numbers stay here for as long as somebody still reads them. */
const F = (id: string, hero: HeroId, evo: 'q' | 'r', other: string, icon: string, name: L, desc: L, v: Record<string, number>): CharmDef => C(id, 'evolution', evo === 'q' ? 1 : 2, 0, 1, icon, ['ability'], name, desc, v, { heroes: [hero], evo, not: [other] });
const FORMS: CharmDef[] = [
  F('cloudburst', 'linnea', 'q', 'followingrain', 'arrowhead', l('Cloudburst', 'Skybrudd'), l('Arrow Rain: lasts {dur%} longer and covers a wider spot.', 'Pileregn: varer {dur%} lenger og dekker et større sted.'), { dur: 0.4, r: 1.2 }),
  F('followingrain', 'linnea', 'q', 'cloudburst', 'crane', l('Following Rain', 'Regn på hælene'), l('Arrow Rain: moves along with the monsters under it, and does {dmg%} more damage.', 'Pileregn: flytter seg sammen med monstrene under, og gjør {dmg%} mer skade.'), { speed: 4.5, dmg: 0.45 }),
  F('herd', 'linnea', 'r', 'frostriders', 'figures', l('The Whole Herd', 'Hele flokken'), l('The Wild Hunt: three stags, spread over the roads, each {mul%} as strong.', 'Oskoreia: tre hjorter, fordelt på veiene, hver {mul%} så sterk.'), { n: 3, mul: 0.5 }),
  F('frostriders', 'linnea', 'r', 'herd', 'snowflake', l('Rime Riders', 'Rimryttere'), l('The Wild Hunt: whatever survives is frozen for {dur} seconds and takes {brittle%} more damage for {brittleT} seconds.', 'Oskoreia: Det som overlever, fryser i {dur} sekunder og tar {brittle%} mer skade i {brittleT} sekunder.'), { dur: 3, brittle: 0.6, brittleT: 8 }),
  F('goldwire', 'saga', 'q', 'goodasnew', 'string', l('Gold Wire', 'Gulltråd'), l('Gold Seam: hangs in the air for {dur} seconds before it bursts, and cuts whoever crosses it.', 'Gullsøm: blir hengende i {dur} sekunder før den sprenges, og kutter alle som krysser den.'), { dur: 5, mul: 0.7, slow: 0.75 }),
  F('goodasnew', 'saga', 'q', 'goldwire', 'gold', l('Good as New', 'God som ny'), l('Gold Seam: every monster she darts through makes it ready {s} seconds sooner, {n} monsters at most.', 'Gullsøm: Hvert monster hun farer gjennom, gjør den klar {s} sekunder tidligere, høyst {n} monstre.'), { s: 0.9, n: 5 }),
  F('dinnerservice', 'saga', 'r', 'strongermended', 'button', l('The Whole Service', 'Hele serviset'), l('Shards: reach {r%} further, whirl {dur%} longer and cut {dmg%} deeper. There were more plates.', 'Skår: når {r%} lenger, virvler {dur%} lenger og kutter {dmg%} dypere. Det var flere tallerkener.'), { r: 0.5, dur: 0.6, dmg: 1.8 }),
  F('strongermended', 'saga', 'r', 'dinnerservice', 'star', l('Stronger at the Joins', 'Sterkest i skjøtene'), l('Shards: once she is whole again, Saga strikes {rate%} faster for {dur} seconds.', 'Skår: Når hun er hel igjen, slår Saga {rate%} raskere i {dur} sekunder.'), { rate: 1, dur: 15 }),
  F('ellipsis', 'rune', 'q', 'exclamation', 'bead', l('Ellipsis', 'Tre prikker'), l('Full Stop: {n} smaller ones along the road, half a second apart.', 'Punktum: {n} mindre etter hverandre langs veien, med et halvt sekund imellom.'), { n: 3, gap: 4, delay: 0.5, mul: 0.8, r: 0.85 }),
  F('exclamation', 'rune', 'q', 'ellipsis', 'pin', l('Exclamation Mark', 'Utropstegn'), l('Full Stop: closes with {dmg%} more damage, and stuns for {stun} seconds.', 'Punktum: lukker seg med {dmg%} mer skade og lammer i {stun} sekunder.'), { dmg: 0.4, stun: 0.9 }),
  F('epilogue', 'rune', 'r', 'errata', 'feather', l('Epilogue', 'Etterord'), l('The Last Chapter: every sign leaves a pool of ink on the road for {dur} seconds. Monsters in it are {slow%} slower.', 'Siste kapittel: Hvert tegn etterlater en blekkdam på veien i {dur} sekunder. Monstre i den går {slow%} saktere.'), { dur: 6, slow: 0.35, mul: 0.5 }),
  F('errata', 'rune', 'r', 'epilogue', 'receipt', l('Errata', 'Trykkfeil'), l('The Last Chapter: signs hit {dmg%} harder, and one that fells something is written once more, up to {n} times.', 'Siste kapittel: Tegnene slår {dmg%} hardere, og et som feller noe, skrives én gang til, opptil {n} ganger.'), { n: 8, dmg: 0.35 }),
  F('doubleload', 'tinn', 'q', 'naileddown', 'arrowhead', l('Double Load', 'Dobbel ladning'), l('Punch Bolt: a second bolt follows the first, {mul%} as strong.', 'Dundrebolt: En bolt til følger etter den første, {mul%} så sterk.'), { mul: 0.75, delay: 0.35 }),
  F('naileddown', 'tinn', 'q', 'doubleload', 'pinned', l('Nailed Down', 'Naglet fast'), l('Punch Bolt: stuns for {stun} seconds instead of pushing, and leaves shells cracked: {brittle%} more damage for {brittleT} seconds.', 'Dundrebolt: lammer i {stun} sekunder i stedet for å dytte, og skallet slår sprekker: {brittle%} mer skade i {brittleT} sekunder.'), { stun: 1.6, brittle: 0.4, brittleT: 6 }),
  F('reserves', 'tinn', 'r', 'powderkegs', 'figures', l('The Reserves', 'Reservene'), l('Hold the Line: {n} guards instead of four, and they stay {dur%} longer.', 'Hold linja: {n} vakter i stedet for fire, og de blir {dur%} lenger.'), { n: 6, dur: 0.25 }),
  F('powderkegs', 'tinn', 'r', 'reserves', 'match', l('Powder Kegs', 'Kruttønner'), l('Hold the Line: every guard that falls or goes off duty does so with a bang, {r} steps wide.', 'Hold linja: Hver vakt som faller eller går av vakt, gjør det med et smell, {r} skritt bredt.'), { r: 3.2, mul: 2.2 }),
  F('twostrokes', 'flint', 'q', 'slowburn', 'match', l('Two Strokes', 'To drag'), l('Strike: may be done twice before it has to rest.', 'Fyr løs: kan gjøres to ganger før den må hvile.'), { gap: 0.6, longer: 1.35 }),
  F('slowburn', 'flint', 'q', 'twostrokes', 'candle', l('Slow Burn', 'Ulmebrann'), l('Strike: the trail burns {dur%} longer, and monsters in it are {slow%} slower.', 'Fyr løs: Sporet brenner {dur%} lenger, og monstre i det går {slow%} saktere.'), { dur: 0.6, slow: 0.3 }),
  F('midsummer', 'flint', 'r', 'beacon', 'star', l('Midsummer Night', 'Sankthans'), l('Bonfire: monsters that caught fire burst when they fall within {t} seconds, for damage {r} steps around.', 'Bål: Monstre som tok fyr, sprenges når de faller innen {t} sekunder, og skader alt innen {r} skritt.'), { t: 20, r: 3.4, mul: 26 }),
  F('beacon', 'flint', 'r', 'midsummer', 'lamp', l('Beacon', 'Vardebål'), l('Bonfire: is lit where you aim and stands for {dur} seconds. Towers within {r} steps work {rate%} faster meanwhile.', 'Bål: tennes der du sikter og står i {dur} sekunder. Tårn innen {r} skritt jobber {rate%} raskere så lenge.'), { dur: 10, r: 9, rate: 0.4 }),
  F('overlock', 'naal', 'q', 'drawstring', 'string', l('Overlock', 'Overlock'), l('Stitch: up to {n} monsters, and {share%} of what hurts one hurts them all.', 'Sy sammen: opptil {n} monstre, og {share%} av det som skader én, skader alle.'), { n: 8, share: 0.48 }),
  F('drawstring', 'naal', 'q', 'overlock', 'needle', l('Drawstring', 'Snøring'), l('Stitch: up to {n} monsters. Pulls the first ones back to the middle of the flock and holds them all there for {stun} seconds.', 'Sy sammen: opptil {n} monstre. Drar de forreste tilbake til midten av flokken og holder alle fast der i {stun} sekunder.'), { n: 8, max: 6, stun: 1.4 }),
  F('lining', 'naal', 'r', 'tailorsrush', 'sock', l('Double Lining', 'Dobbelt fôr'), l('Patchwork: mends the Hearth by {heal} instead of {heal0} and shields it from {shield} damage.', 'Lappeteppe: lapper Stjerneilden med {heal} i stedet for {heal0} og skjermer den mot {shield} skade.'), { heal: 11, heal0: 5, shield: 45 }),
  F('tailorsrush', 'naal', 'r', 'lining', 'metronome', l("Tailor's Rush", 'Skreddersøm'), l('Patchwork: Wardens and towers work {haste%} faster, for {dur} seconds.', 'Lappeteppe: Voktere og tårn jobber {haste%} raskere, i {dur} sekunder.'), { haste: 0.9, dur: 12 }),
];
/** The names of towers and abilities in the texts are always the ones they have today. */
for (const c of LIST) c.desc = fill(c.desc, { toybox: towerName('toybox'), musicbox: towerName('musicbox') });
const RAW: Record<string, L> = Object.fromEntries(LIST.filter((c) => /\{\w+\}/.test(c.desc.en)).map((c) => [c.id, c.desc]));
for (const id in RAW) LIST.find((c) => c.id === id)!.desc = fill(RAW[id], SOME);
export const CHARMS: Record<string, CharmDef> = Object.fromEntries([...LIST, ...FORMS].map((c) => [c.id, c]));
/** Everything that can be dealt. */
export const CHARM_IDS: string[] = LIST.map((c) => c.id);
/** In checkpoints and saves from before. Never dealt, and nobody trips over them. */
export const RETIRED_CHARMS: readonly string[] = ['longgrain', 'whetstone', 'nightcap', 'deeppockets', 'ricochet', 'waltz', 'baton', 'advance', 'openpurse', 'stakes', 'tollbar', 'readinglight', ...FORMS.map((c) => c.id)];
/** The five that give a weapon a mark. */
export const TIPS: readonly string[] = LIST.filter((c) => c.mark).map((c) => c.id);
/** The text for this Warden: two cards are about one particular ability, and say which. */
export const descOf = (id: string, hero: HeroId): L => (RAW[id] ? fill(RAW[id], { b: abilityOf(hero, 'b').name, echo: abilityOf(hero, HEROES[hero].echo).name }) : CHARMS[id].desc);
export const kindName = (id: string): L => { const c = CHARMS[id], h = c.heroes?.[0]; return c.kind === 'own' && h ? fill(KIND_NAME.own, { hero: HEROES[h].name }) : KIND_NAME[c.kind]; };
export const charmCount = (charms: readonly string[], id: string): number => { let n = 0; for (const c of charms) if (c === id) n++; return n; };
/** The element a Warden's weapon has by itself. */
export const weaponElement = (hero: HeroId): number => elCode(HEROES[hero].element);

/** Is something that flies still to come after this wave? In Endless there always is. */
export function flyersAhead(s: GameState): boolean {
  const c = (CAMPAIGN as Record<string, { roster: (typeof CAMPAIGN)['cove']['roster'] & { visit?: { enemy: Parameters<typeof isFlyer>[0]; wave: number } } }>)[s.levelId]; if (!c || s.mode === 'endless') return enemiesBuilt().some(isFlyer); const R = c.roster, W = s.waves;
  if (s.wave > W) return false; const mini = R.miniboss, last = R.boss;
  return (s.wave < W && R.intro.some((i) => isFlyer(i.enemy))) || (mini.wave >= s.wave && (isFlyer(mini.enemy) || !!mini.with?.some((o) => isFlyer(o.enemy)))) || isFlyer(last.enemy) || !!last.with?.some((o) => isFlyer(o.enemy)) || (!!R.visit && R.visit.wave >= s.wave && isFlyer(R.visit.enemy));
}
/** This Warden knows the awakening of a tower in hand, and may awaken one more. */
const wakes = (h: Hero, s: GameState): boolean => s.towers.reduce((n, t) => n + (t.level >= 5 && t.by === h.id ? 1 : 0), 0) < (h.buy & 4 ? 2 : 1) && TOWER_IDS.some((t, i) => (h.hand & (1 << i)) !== 0 && (h.craft[i] ?? '0') !== '0');
const met = (need: Need, h: Hero, s: GameState): boolean => {
  switch (need) {
    case 'soldiers': return s.towers.some((t) => t.type === 'toybox' || t.type === 'pins') || s.heroes.some((o) => o.state !== 'gone' && o.hero === 'tinn');
    case 'element': return teamElements(s) > 0;
    case 'reaction': return countBits(teamElements(s)) >= 2;
    case 'flyers': return flyersAhead(s);
    case 'wake': return wakes(h, s);
    case 'early': return s.waves > 900 || s.mode === 'endless' ? s.wave < 8 : s.wave <= s.waves * 0.4;
    case 'three': return h.aR > 0 && h.bR > 0 && h.cR > 0;
    case 'hurt': return s.lampHp < s.lampMaxHp;
    case 'whole': return s.lampHp > s.lampMaxHp * 0.5;
  }
};
/** Would this do something for this Warden, with these towers, now? Only such cards are ever offered. */
export function charmFits(id: string, s: GameState, slot: number): boolean {
  const c = CHARMS[id], h = s.heroes[slot]; if (!c || !h || c.evo) return false; const H = HEROES[h.hero];
  if (charmCount(h.charms, id) >= c.max || (c.heroes && !c.heroes.includes(h.hero)) || (c.steady && !H.steady) || c.not?.some((n) => h.charms.includes(n))) return false;
  if (c.reach === 'far' ? H.range < 8.5 : c.reach === 'shot' ? H.melee : false) return false;
  if (c.mark && (c.mark === H.element || h.charms.some((o) => CHARMS[o]?.mark))) return false;
  if (c.most && s.heroes.reduce((n, o) => n + (o.state === 'gone' ? 0 : charmCount(o.charms, id)), 0) >= c.most) return false;
  if (c.team && s.heroes.some((o) => (o.state !== 'gone' || c.kind === 'pact') && o.charms.includes(id))) return false;   // a bargain holds even when the one who made it has left
  if (c.both) { const n = teamElements(s); if (!c.both.every((e) => n & (1 << (elCode(e) - 1)))) return false; }
  if (c.towers) { const have = (t: TowerId): boolean => s.towers.some((q) => q.type === t), could = (t: TowerId): boolean => s.heroes.some((o) => o.state !== 'gone' && (o.hand & (1 << TOWER_IDS.indexOf(t))) !== 0); if (!(c.towers.some(have) && c.towers.every((t) => have(t) || could(t)))) return false; }
  return !c.needs || met(c.needs, h, s);
}
/** Odds per metal by round; later drafts are kinder. `luck` from the star map. */
export const rarityOdds = (round: number, luck = 0): [number, number, number] => { const gold = Math.min(0.3, 0.06 + round * 0.03) * (1 + luck), silver = Math.min(0.5, 0.3 + round * 0.04) * (1 + luck * 0.4); return [Math.max(0.1, 1 - gold - silver), silver, gold]; };
/** In the chest of a boss there is no bronze. */
export const chestOdds = (round: number, luck = 0): [number, number, number] => { const gold = Math.min(0.8, Math.min(0.5, 0.2 + 0.04 * round) * (1 + luck)); return [0, 1 - gold, gold]; };

/** What fire, frost, storm and the wild do to each other, in the order of GameState.stats.react. */
export const REACTION_NAME: readonly { a: ElementId; b: ElementId; name: L }[] = [
  { a: 'fire', b: 'frost', name: l('Steam burst', 'Dampsmell') }, { a: 'fire', b: 'storm', name: l('Blast', 'Smell') }, { a: 'fire', b: 'wild', name: l('Wildfire', 'Løpeild') },
  { a: 'frost', b: 'storm', name: l('Shatter', 'Splintring') }, { a: 'frost', b: 'wild', name: l('Ice roots', 'Isrøtter') }, { a: 'storm', b: 'wild', name: l('Spark seeds', 'Gnistfrø') },
];
/** What two elements make of each other, -1 = nothing. */
export const reactionOf = (a: number, b: number): number => (a && b && a !== b ? REACTION_NAME.findIndex((r) => (elCode(r.a) === a && elCode(r.b) === b) || (elCode(r.a) === b && elCode(r.b) === a)) : -1);
/** The dearest standing tower with an element that a weapon mark (`el` 1 to 4) would react with. */
export function tipPartner(s: GameState, el: number): { tower: TowerId; level: number; branch: '' | 'a' | 'b'; reaction: number } | null {
  let best: GameState['towers'][number] | null = null, k = -1; for (const t of s.towers) { const r = reactionOf(t.lent || elCode(elementOf(t)), el); if (r >= 0 && (!best || t.invested > best.invested)) { best = t; k = r; } }
  return best ? { tower: best.type, level: best.level, branch: best.branch, reaction: k } : null;
}
/** The line under a weapon mark: which tower it goes with. null = nothing that stands. */
export function tipLine(s: GameState, id: string): L | null {
  const m = CHARMS[id]?.mark; if (!m || m === 'all') return null; const p = tipPartner(s, elCode(m)); return p && fill(l('With your {tower}: {reaction}.', 'Sammen med {tower}: {reaction}.'), { tower: towerName(p.tower, p.level, p.branch), reaction: REACTION_NAME[p.reaction].name });
}
/** Unique blessings with their counts, rarest first: for the pause page. */
export function charmStacks(charms: readonly string[]): { def: CharmDef; n: number }[] {
  const m = new Map<string, number>(); for (const c of charms) if (CHARMS[c]) m.set(c, (m.get(c) ?? 0) + 1);
  return [...m].map(([id, n]) => ({ def: CHARMS[id], n })).sort((a, b) => b.def.rarity - a.def.rarity || b.n - a.n);
}
