import type { AbilityDef, HeroDef, TalentDef } from './def';
import { same } from './def';
import { form, talent } from './dash12';
import { l } from '../text';

export const hero: HeroDef = {
  id: 'linnea', name: l('Linnea', 'Linnea'), role: l('Archer', 'Skytter'), title: l('The Long Sight', 'Den langsynte'),
  desc: l('Grew up where the trees are older than the islands. Counts her arrows, out loud, when nervous.', 'Vokste opp der trærne er eldre enn øyene. Teller pilene sine høyt når hun er nervøs.'),
  bow: { name: l('Longbow', 'Langbue'), desc: l('Quick arrows with a long reach. The further away it is, the better she aims.', 'Raske piler med lang rekkevidde. Jo lenger unna det er, jo bedre sikter hun.') },
  speed: 6.1, range: 11, dmg: 13.2, period: 0.6, arrow: 'arrow', arrowSpeed: 30, crit: 0.16, critMul: 2.2, pierce: 0, bounce: 0, bounceMul: 0, ap: 2, burn: 0, burnT: 0, knock: 0,
  element: '', melee: false, steady: true, air: true, echo: 'b',
  abilities: ['rootarrow', 'arrowrain', 'huntmark', 'hunt'],
  unlock: { kind: 'start' },
  ratings: { power: 4, reach: 5, crowd: 2, control: 3, support: 2 },
};

export const abilities: readonly [AbilityDef, AbilityDef, AbilityDef, AbilityDef] = [
  { id: 'rootarrow', hero: 'linnea', slot: 'a', name: l('Root Arrow', 'Rotpil'), element: 'wild', cd: [8, 7.5, 7, 6], n: { mul: [1.2, 1.5, 1.8, 2.3], hold: [1.2, 1.5, 1.8, 2.2], /* what the neighbours get of it */ near: same(0.5) },
    desc: l('An arrow that takes root. What it hits stays where it is for {hold} seconds, and so do its nearest neighbours.', 'En pil som slår rot. Den som blir truffet, blir stående i {hold} sekunder, og det samme gjør de nærmeste naboene.'),
    forms: [
      form('thicket', l('Thicket', 'Kratt'), l('The roots stay for {dur} seconds as a thicket. Whoever walks through is slower and gets scratched.', 'Røttene blir stående som et kratt i {dur} sekunder. De som går gjennom, går saktere og får riper.'), { dur: 5, r: 1.9, slow: 0.55, mul: 0.25 }),
      form('threeshoots', l('Three Shoots', 'Tre skudd'), l('Three arrows side by side, each {mul%} as strong.', 'Tre piler ved siden av hverandre, hver {mul%} så sterk.'), { mul: 0.7 })] },
  { id: 'arrowrain', hero: 'linnea', slot: 'b', name: l('Arrow Rain', 'Pileregn'), element: 'wild', cd: [11, 10, 9.5, 8.5], n: { r: [3, 3.4, 3.6, 4], dur: same(2.6), tick: same(0.26), mul: [0.46, 0.62, 0.68, 0.84], slow: same(0.7) },
    desc: l('Arrows fall on one spot for {dur} seconds. Monsters below slow down.', 'Det regner piler på ett sted i {dur} sekunder. Monstrene under sakker farten.'),
    forms: [
      form('cloudburst', l('Cloudburst', 'Skybrudd'), l('Lasts {dur%} longer and covers a wider spot.', 'Varer {dur%} lenger og dekker et større sted.'), { dur: 0.4, r: 1.2 }),
      form('followingrain', l('Following Rain', 'Regn på hælene'), l('Moves along with the monsters under it, and does {dmg%} more damage.', 'Flytter seg sammen med monstrene under, og gjør {dmg%} mer skade.'), { speed: 4.5, dmg: 0.45 })] },
  { id: 'huntmark', hero: 'linnea', slot: 'c', name: l("Hunter's Mark", 'Jaktmerket'), element: '', cd: [15, 14, 13.5, 13], n: { k: [0.18, 0.24, 0.28, 0.36], /* the same, for the text */ pct: [18, 24, 28, 36], dur: [7, 7.5, 8, 9], /* of the rest, when it falls in time */ back: same(0.4) }, lasts: 'dur',
    desc: l('Points one out. It takes {pct} % more damage from everybody, and it cannot hide.', 'Peker ut én. Den tar {pct} % mer skade av alle, og den kan ikke gjemme seg.'),
    forms: [
      form('moregame', l('More Game', 'Flere på kornet'), l('Marks {n} at once, each with {mul%} of the effect.', 'Merker {n} på én gang, hver med {mul%} av virkningen.'), { n: 3, mul: 0.65 }),
      form('nowayback', l('No Way Back', 'Ingen vei tilbake'), l('Once the marked one is below {hp%} of its health, her next arrow ends it. Bosses only feel it very clearly.', 'Når den merkede har under {hp%} av helsa igjen, gjør neste pil slutt på det. Sjefer merker det bare svært godt.'), { hp: 0.18, boss: 4 })] },
  { id: 'hunt', hero: 'linnea', slot: 'r', name: l('The Wild Hunt', 'Oskoreia'), element: 'wild', cd: same(70), n: { mul: [8, 11, 12.5, 16], speed: same(15), stun: same(0.9) },
    desc: l('A stag of moonlight gallops the length of the road, from the Hearth and outward. Monsters are advised to move. They will not be in time.', 'En hjort av måneskinn galopperer langs hele veien, fra Stjerneilden og utover. Monstre bør flytte seg. De rekker det ikke.'),
    forms: [
      form('herd', l('The Whole Herd', 'Hele flokken'), l('Three stags, spread over the roads, each {mul%} as strong.', 'Tre hjorter, fordelt på veiene, hver {mul%} så sterk.'), { n: 3, mul: 0.5 }),
      form('frostriders', l('Rime Riders', 'Rimryttere'), l('Whatever survives is frozen for {dur} seconds and takes {brittle%} more damage for {brittleT} seconds.', 'Det som overlever, fryser i {dur} sekunder og tar {brittle%} mer skade i {brittleT} sekunder.'), { dur: 3, brittle: 0.6, brittleT: 8 }, 'frost')] },
];

/** Two at 4, 8, 16 and 20; the three at 12 are everybody's (dash12.ts). bN, bCd: one more of slot b in store, × its rest (sim/cast.ts, giftsOf). */
export const talents: readonly TalentDef[] = [
  talent('linnea4a', 4, l('Deep Breath', 'Dypt pust'), l('Standing still, her arrows go through one more.', 'Når hun står stille, går pilene gjennom ett monster til.'), { pierce: 1 }),
  talent('linnea4b', 4, l('Light on Her Feet', 'Lett på foten'), l('Aims steadily while walking too, but only half as well.', 'Sikter stødig også mens hun går, men bare halvparten så godt.'), { rate: 0.17 }),
  talent('linnea8a', 8, l('Two Clouds', 'To skyer'), l('Two Arrow Rains in store. Each takes a third longer to gather.', 'To pileregn på lager. Hvert av dem bruker en tredel lenger tid på å samle seg.'), { bN: 1, bCd: 4 / 3 }),
  talent('linnea8b', 8, l('Deep Roots', 'Dype røtter'), l('What is rooted can neither throw, heal nor steal.', 'Det som er rotfestet, kan verken kaste, lege eller stjele.'), {}),
  talent('linnea16a', 16, l('Old Grudge', 'Gammelt nag'), l('When the marked one falls, the mark jumps to the strongest nearby and lives out its time there.', 'Når den merkede faller, hopper merket til den sterkeste i nærheten og lever ut tida si der.'), { r: 8 }),
  talent('linnea16b', 16, l('Bounty', 'Skuddpremie'), l('A marked monster that falls pays {n} coins extra.', 'Et merket monster som faller, betaler {n} mynter ekstra.'), { n: 4 }),
  talent('linnea20a', 20, l('There and Back', 'Tur og retur'), l('The stag turns at the gate and comes home the same way, {mul%} as strong.', 'Hjorten snur ved porten og kommer hjem samme vei, {mul%} så sterk.'), { mul: 0.4 }),
  talent('linnea20b', 20, l('Riderless', 'Uten rytter'), l('The stag shakes loose every tower it passes and carries home every coin on the road.', 'Hjorten løsner alle tårn den passerer, og tar med seg alle mynter på veien hjem.'), { r: 5 }),
];
