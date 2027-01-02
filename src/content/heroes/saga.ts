import type { AbilityDef, HeroDef, TalentDef } from './def';
import { same } from './def';
import { form, talent } from './dash12';
import { l } from '../text';
import type { AbilityId, Form } from '@/sim/types';

export const hero: HeroDef = {
  id: 'saga', name: l('Saga', 'Saga'), role: l('Blade', 'Sverd'), title: l('The Mended', 'Den lappede'),
  desc: l('Fell with an island and climbed back up. Does not talk about the climb.', 'Falt med en øy og klatret opp igjen. Snakker ikke om klatringen.'),
  bow: { name: l('The Mended Blade', 'Det lappede sverdet'), desc: l('Sweeps left, then right, then once from above, which stuns and pushes. She jumps for whatever flies.', 'Feier mot venstre, så mot høyre, og så ovenfra, som lammer og dytter. Det som flyr, hopper hun etter.') },
  speed: 6.6, range: 3.4, dmg: 9.7, period: 0.5, arrow: 'shard', arrowSpeed: 26, crit: 0.08, critMul: 2, pierce: 0, bounce: 0, bounceMul: 0, ap: 4, burn: 0, burnT: 0, knock: 0,
  element: '', melee: true, steady: false, air: false, echo: 'a',
  abilities: ['goldseam', 'risingcut', 'answer', 'shards'],
  unlock: { kind: 'start' },
  ratings: { power: 5, reach: 1, crowd: 5, control: 4, support: 2 },
};

export const abilities: readonly [AbilityDef, AbilityDef, AbilityDef, AbilityDef] = [
  { id: 'goldseam', hero: 'saga', slot: 'a', name: l('Gold Seam', 'Gullsøm'), element: 'near', cd: [9, 8, 7.5, 6.5], n: { /* on the way through */ cut: [0.8, 1, 1.15, 1.4], mul: [2, 2.6, 3, 3.8], /* the seam hangs for so long, then bursts */ dur: same(0.7) },
    desc: l('Darts straight through a row of monsters. A seam of gold stays in the air behind her, and bursts a moment later.', 'Farer tvers gjennom en rekke monstre. En søm av gull blir hengende i lufta bak henne og sprenges et øyeblikk etter.'),
    forms: [
      form('goldwire', l('Gold Wire', 'Gulltråd'), l('Hangs in the air for {dur} seconds before it bursts, and cuts whoever crosses it.', 'Blir hengende i {dur} sekunder før den sprenges, og kutter alle som krysser den.'), { dur: 5, mul: 0.7, slow: 0.75 }),
      form('goodasnew', l('Good as New', 'God som ny'), l('Every monster she darts through makes it ready {s} seconds sooner, {n} monsters at most.', 'Hvert monster hun farer gjennom, gjør den klar {s} sekunder tidligere, høyst {n} monstre.'), { s: 0.9, n: 5 })] },
  { id: 'risingcut', hero: 'saga', slot: 'b', name: l('Skyward Cut', 'Himmelhugg'), element: '', cd: [11, 10, 9.5, 8.5], n: { mul: [1.2, 1.5, 1.8, 2.3], air: [0.8, 0.9, 1, 1.2], land: [1, 1.3, 1.5, 2] },
    desc: l('A cut from below. She and everything in front of her go up for {air} seconds, and they come down hard. Any tower can reach them there.', 'Et hugg nedenfra. Hun og alt foran henne går til værs i {air} sekunder, og de kommer hardt ned. Der oppe når alle tårn dem.'),
    forms: [
      form('oncemore', l('Once More', 'En gang til'), l('She strikes once more up there, all the way round. They stay up {air} seconds longer.', 'Hun slår en gang til der oppe, hele veien rundt. De blir i lufta {air} sekunder lenger.'), { mul: 1.8, r: 2.4, air: 0.5 }),
      form('hardground', l('Hard Ground', 'Hard bakke'), l('Whoever lands also hits whoever stands there: {mul} times her blow, {r} steps wide.', 'Den som lander, treffer også dem som står der: {mul} ganger slaget hennes, {r} skritt bredt.'), { mul: 1.3, r: 1.6, stun: 0.5, most: 2 })] },
  { id: 'answer', hero: 'saga', slot: 'c', name: l('Answer in Kind', 'Svar på tiltale'), element: '', cd: [16, 15, 14, 12], n: { dur: [1.2, 1.3, 1.4, 1.7], mul: [2, 2.5, 3, 3.8], /* for each thing caught, and how many count */ each: same(0.8), most: same(6), walk: same(0.45), /* whoever touches her */ touch: same(1.3), stun: same(0.8) },
    desc: l('For {dur} seconds she catches whatever is thrown nearby. Then she sends it back, with interest. Towers close to her come loose.', 'I {dur} sekunder fanger hun alt som blir kastet i nærheten. Så sender hun det tilbake, med renter. Tårn tett ved henne løsner.'),
    forms: [
      form('mirrorsteel', l('Mirror Steel', 'Speilstål'), l('The answer goes out in every direction.', 'Svaret går ut i alle retninger.'), {}),
      form('inherlee', l('In Her Lee', 'I ly av henne'), l('Towers nearby cannot be jammed for {dur} seconds afterwards, and reach {far%} further.', 'Tårn i nærheten kan ikke settes fast i {dur} sekunder etterpå, og når {far%} lenger.'), { r: 6, dur: 8, far: 0.2 })] },
  { id: 'shards', hero: 'saga', slot: 'r', name: l('Shards', 'Skår'), element: '', cd: same(70), n: { dur: same(3.2), tick: same(0.2), mul: [0.27, 0.36, 0.41, 0.52], slow: same(0.7), speed: same(0.15), end: [3.8, 5, 5.7, 7.2], endR: same(5), stun: same(0.8), knock: same(1.6) },
    desc: l('The blade goes to pieces and whirls around her for {dur} seconds. Then it is whole again, with a blow of gold.', 'Sverdet går i hundre biter som virvler rundt henne i {dur} sekunder. Så er det helt igjen, med et smell av gull.'),
    forms: [
      form('dinnerservice', l('More Pieces', 'Flere biter'), l('The shards reach {r%} further, whirl {dur%} longer and cut {dmg%} deeper. There were more of them than anybody thought.', 'Bitene når {r%} lenger, virvler {dur%} lenger og kutter {dmg%} dypere. Det var flere av dem enn noen trodde.'), { r: 0.5, dur: 0.6, dmg: 1.8 }),
      form('strongermended', l('Strongest at the Joins', 'Sterkest i skjøtene'), l('Once the blade is whole again, she strikes {rate%} faster for {dur} seconds.', 'Når sverdet er helt igjen, slår hun {rate%} raskere i {dur} sekunder.'), { rate: 1, dur: 15 })] },
];

/** Two at 4, 8, 16 and 20; the three at 12 are everybody's (dash12.ts). */
export const talents: readonly TalentDef[] = [
  talent('saga4a', 4, l('Fourth Beat', 'Fjerde slag'), l('After the heavy stroke comes a quick thrust, {d} steps long.', 'Etter det tunge slaget kommer et raskt støt, {d} skritt langt.'), { d: 5, mul: 0.6, width: 1, t: 0.15 }),
  talent('saga4b', 4, l('Long Arm', 'Lang arm'), l('All her strokes reach further. The heavy one is a little lighter.', 'Alle slagene når lenger. Det tunge er litt lettere.'), { reach: 1.15, chop: 1.6 }),
  talent('saga8a', 8, l('Turn Around', 'Snu'), l('Gold Seam can be pressed again at once, back the way she came, half as hard.', 'Gullsøm kan trykkes en gang til med det samme, tilbake samme vei, halvparten så hardt.'), { again: 2, mul: 0.5 }),
  talent('saga8b', 8, l('Gold Road', 'Gullvei'), l('Wardens who dash through the seam can dash again at once.', 'Voktere som bykser gjennom sømmen, kan bykse igjen med en gang.'), {}),
  talent('saga16a', 16, l('With Interest', 'Rentes rente'), l('Each thing she catches also charges her great ability a little.', 'Hver ting hun fanger, lader også den store evnen litt.'), { charge: 0.02, most: 0.12 }),
  talent('saga16b', 16, l('Caught in the Air', 'Tatt i lufta'), l('Monsters that are up in the air take a fifth more from everybody.', 'Monstre som er til værs, tar en femdel mer skade av alle.'), { k: 0.2 }),
  talent('saga20a', 20, l('Undertow', 'Understrøm'), l('The whirling shards drag monsters in toward her.', 'Bitene som virvler, drar monstrene inn mot henne.'), { pull: 1.3 }),
  talent('saga20b', 20, l('Whole Again', 'Hel igjen'), l('When the blade is whole, all three other abilities are ready.', 'Når sverdet er helt igjen, er de tre andre evnene klare.'), {}),
];

/** Saga's chain. arc = half angle; the third stroke: damage, reach, stun and push, and how much longer it takes; lapse = seconds without a stroke before the chain begins again; shard = a splinter's share */
export const SWING = { arc: 1.31, chopArc: 0.79, chop: 1.8, chopReach: 1.12, stun: 0.38, knock: 1, rest: 1.5, lapse: 1.4, shard: 0.7 } as const;
/** Seconds from the start of a stroke (event `swing`) until it lands, by step; step 0 does not exist. */
export const SWING_HIT = [0, 0.09, 0.09, 0.17] as const;
/** While she hangs in the air after Skyward Cut: how much further she reaches, and how fast she drifts. */
export const UP = { reach: 0.8, pace: 0.6 } as const;
/** What an ability of hers does to her own walking: after `wait` seconds, for `dur` seconds, times `k`. null: nothing. The guest runs ahead with it until the host's word is there; tests/abilities-old holds it against the rules tick by tick. */
export function paceOf(id: AbilityId, form: Form, rank: number): { wait: number; dur: number; k: number } | null {
  const i = id === 'risingcut' ? 1 : id === 'answer' ? 2 : id === 'shards' ? 3 : 0; if (!i || rank <= 0) return null; const { n, forms: [one] } = abilities[i], r = Math.min(4, rank) - 1;
  return i === 1 ? { wait: 0.1, dur: n.air[r] + (form === 1 ? one.v.air : 0), k: UP.pace } : i === 2 ? { wait: 0, dur: n.dur[r], k: n.walk[r] } : { wait: 0, dur: n.dur[r] * (form === 1 ? 1 + one.v.dur : 1), k: 1 + n.speed[r] };
}
/** Shards: how far the whirl of the blade reaches while HF.SHARDS is set. */
export const SHARDS_R = 3.6;
/** The same with More Pieces, as the form (rF 1) or, in an old run, as the card. */
export const shardsReach = (charms: readonly string[], form = 0): number => SHARDS_R * (form === 1 || charms.includes('dinnerservice') ? 1 + abilities[3].forms[0].v.r : 1);
