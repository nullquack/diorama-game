/** What a Warden's blessings and stars add up to, in plain numbers, and which blessings do something for each other. For the pause page and the cards. */
import type { L } from '@/core/i18n';
import { heroMods, teamMods } from '@/sim/mods';
import type { HeroId } from '@/sim/types';
import { CHARMS } from './charms';
import { l, num } from './text';
import type { StatRow } from './towers';

type Mods = Readonly<Record<string, number>>;
type Row = { key: string; label: L; v: (m: Mods, t: Mods) => number; fmt: (v: number) => L; /** 1 = more is better */ up: 1 | -1 };
const signed = (v: number): L => { const n = Math.round(v * 100); const s = `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)} %`; return l(s, s); };
const share = (v: number): L => { const s = `${Math.round(v * 100)} %`; return l(s, s); };
const sec = (v: number): L => { const n = num(v); return l(`${n.en} s`, `${n.no} s`); };
const plain = (v: number): L => num(v);
/** What stands on the page, and what it is called. A number that the rules no longer have counts as nothing, and its row is not shown. */
const ROWS: Row[] = [
  { key: 'dmg', label: l('Weapon damage', 'Våpenskade'), v: (m) => m.dmg - 1, fmt: signed, up: 1 }, { key: 'rate', label: l('Attack speed', 'Angrepsfart'), v: (m) => m.rate, fmt: signed, up: 1 },
  { key: 'steady', label: l('Attack speed, standing still', 'Angrepsfart, i ro'), v: (m) => m.steadyRate, fmt: signed, up: 1 }, { key: 'restless', label: l('Attack speed, walking', 'Angrepsfart, på gang'), v: (m) => m.restless, fmt: signed, up: 1 }, { key: 'lampRate', label: l('Attack speed, at the Hearth', 'Angrepsfart, ved Stjerneilden'), v: (m) => m.lampRate, fmt: signed, up: 1 },
  { key: 'crit', label: l('Odds of a critical hit', 'Sjanse for kritisk treff'), v: (m) => m.crit, fmt: share, up: 1 }, { key: 'range', label: l('Reach', 'Rekkevidde'), v: (m) => m.range, fmt: plain, up: 1 }, { key: 'ap', label: l('Armour ignored', 'Panser ignorert'), v: (m) => m.ap, fmt: plain, up: 1 },
  { key: 'arrows', label: l('Extra shots per attack', 'Ekstra skudd per angrep'), v: (m) => m.split, fmt: plain, up: 1 }, { key: 'chop', label: l('Third attack', 'Tredje angrep'), v: (m) => m.chop, fmt: signed, up: 1 }, { key: 'ink', label: l('Ink splashes', 'Blekksprut'), v: (m) => m.ink, fmt: signed, up: 1 }, { key: 'pierce', label: l('Monsters a shot passes through', 'Monstre et skudd går gjennom'), v: (m) => m.pierce, fmt: plain, up: 1 }, { key: 'bounce', label: l('Bounces', 'Sprett'), v: (m) => m.bounce, fmt: plain, up: 1 },
  { key: 'splash', label: l('Burst on impact', 'Sprenges ved treff'), v: (m) => m.splash, fmt: share, up: 1 }, { key: 'chill', label: l('Your hits slow by', 'Treffene dine bremser med'), v: (m) => 1 - (m.chill ?? 1), fmt: share, up: 1 }, { key: 'burn', label: l('Burn per second', 'Brann per sekund'), v: (m) => m.burn, fmt: plain, up: 1 },
  { key: 'first', label: l('First hit on each monster', 'Første treff på hvert monster'), v: (m) => m.first, fmt: signed, up: 1 },
  { key: 'speed', label: l('Walking speed', 'Gangfart'), v: (m) => m.speed, fmt: plain, up: 1 }, { key: 'dash', label: l('Between dashes', 'Mellom byks'), v: (m) => m.dash, fmt: sec, up: -1 },
  { key: 'q', label: l('Quick abilities, wait', 'Raske evner, ventetid'), v: (m) => m.q, fmt: share, up: -1 }, { key: 'ult', label: l('Great ability, charging', 'Store evne, lading'), v: (m) => m.ult - 1, fmt: signed, up: 1 },
  { key: 'pickup', label: l('Coins come from', 'Mynter kommer fra'), v: (m) => m.pickup, fmt: plain, up: 1 }, { key: 'free', label: l('Freeing jammed towers', 'Løsne tårn'), v: (m) => (1 + 2 * m.free) / 3 - 1, fmt: signed, up: 1 },
  { key: 'aura', label: l('Speed of towers beside you', 'Fart på tårn ved siden av deg'), v: (m) => m.foreman ?? 0, fmt: signed, up: 1 }, { key: 'towers', label: l('Speed of every tower', 'Fart på alle tårn'), v: (_, t) => t.towerRate, fmt: signed, up: 1 },
  { key: 'cost', label: l('Price of towers', 'Pris på tårn'), v: (_, t) => t.build - 1, fmt: signed, up: -1 }, { key: 'bounty', label: l('Pay per monster', 'Betaling per monster'), v: (_, t) => t.bounty - 1, fmt: signed, up: 1 }, { key: 'barrier', label: l('Health of barricades and soldiers', 'Helse til sperringer og soldater'), v: (_, t) => t.barrier - 1, fmt: signed, up: 1 }, { key: 'heal', label: l('The Hearth mends per wave', 'Stjerneilden leges per bølge'), v: (_, t) => t.lampHeal, fmt: plain, up: 1 },
];
/** Rows that differ from the Warden with nothing. With `add` (a blessing being considered) `next` and `better` say what it would change; rows it does not touch have no `next`. */
export function charmSummary(hero: HeroId, charms: readonly string[], perks: readonly string[] = [], add?: string): StatRow[] {
  const at = (c: readonly string[], p: readonly string[]): [Mods, Mods] => [heroMods(hero, c, p), teamMods([{ charms: c, perks: p }])] as unknown as [Mods, Mods]; const zero = at([], []), now = at(charms, perks), then = add && CHARMS[add] ? at([...charms, add], perks) : null; const out: StatRow[] = [];
  for (const r of ROWS) { const a = r.v(...zero) || 0, b = r.v(...now) || 0, c = then ? r.v(...then) || 0 : b; if (Math.abs(a - b) < 1e-6 && Math.abs(b - c) < 1e-6) continue; const row: StatRow = { key: r.key, label: r.label, value: r.fmt(b) }; if (Math.abs(c - b) > 1e-6) { row.next = r.fmt(c); row.better = (c - b) * r.up > 0 ? 1 : -1; } out.push(row); }
  return out;
}

/** Blessings that do more together than apart (growth.md 3.9). Both directions; every sentence is true in the simulation. */
const ALL_PAIRS: [string, string, L][] = [
  ['sharpeye', 'snowbead', l('More critical hits, more frozen monsters.', 'Flere kritiske treff, flere frosne monstre.')],
  ['steadyhand', 'fulldraw', l('Both pay for standing still.', 'Begge lønner seg når du står stille.')],
  ['longshot', 'fulldraw', l('The long shot, and the strong one.', 'Det lange skuddet, og det sterke.')],
  ['restless', 'woolsocks', l('You are walking anyway.', 'Du går jo likevel.')],
  ['feltsoles', 'woolsocks', l('Faster feet, more sparks.', 'Raskere føtter, flere gnister.')],
  ['afterdash', 'feltsoles', l('Dash more often, and be quick more often.', 'Byks oftere, og vær rask oftere.')],
  ['lavendersachet', 'feltsoles', l('More dashes, more mist.', 'Flere byks, mer tåke.')],
  ['splitquill', 'firstimpression', l('The second shot often meets somebody new.', 'Det andre skuddet møter ofte en ny.')],
  ['firstimpression', 'pinningneedle', l('One opens, the other closes.', 'Den ene åpner, den andre lukker.')],
  ['pointblank', 'sparehands', l('The whole fan lands on those who stand close.', 'Hele vifta treffer den som står tett på.')],
  ['bigbuttons', 'fulldraw', l('Three times the shot, three times the burst.', 'Tre ganger skuddet, tre ganger smellet.')],
  ['quickfingers', 'combo', l('Three in a row comes round sooner.', 'Tre på rad kommer fortere rundt.')],
  ['quickfingers', 'echo', l('Twice as much, more often.', 'Dobbelt opp, oftere.')],
  ['pocketwatch', 'overflow', l('The great one opens the door for the rest, more often.', 'Den store åpner døra for resten, oftere.')],
  ['pocketwatch', 'oilcan', l('Both charge the great ability.', 'Begge lader den store evnen.')],
  ['overflow', 'combo', l('All three ready, and all three in a row.', 'Alle tre klare, og alle tre på rad.')],
  ['opening', 'huntluck', l('A strong start that soon comes round again.', 'En sterk start som snart kommer igjen.')],
  ['collector', 'oldmagic', l('Saving for the great tower makes you strong meanwhile.', 'Mens du sparer til det store tårnet, blir du sterk av det.')],
  ['hotpennies', 'gilder', l('Large coins count too.', 'Store mynter teller også.')],
  ['hotpennies', 'alchemy', l('Reactions drop coins, coins make reactions.', 'Reaksjoner slipper mynter, mynter lager reaksjoner.')],
  ['fourwinds', 'chainreaction', l('Four marks to pass on.', 'Fire merker å kaste videre.')],
  ['alchemy', 'chainreaction', l('Every link in the chain pays.', 'Hvert ledd i kjeden betaler.')],
  ['coldthread', 'glassheart', l('Your frost is half of what shatters them.', 'Frosten din er halve jobben med å splintre dem.')],
  ['sulphurtip', 'thermal', l('Your fire is half of every cloud of steam.', 'Ilden din er halvparten av hver dampsky.')],
  ['stormtip', 'fuse', l('Your lightning is half of every blast.', 'Lynet ditt er halvparten av hvert smell.')],
  ['thorntip', 'tinderwood', l('Dry thorns burn best.', 'Tørre torner brenner best.')],
  ['thorntip', 'deeproots', l('Your thorns grow into roots when it freezes.', 'Tornene dine blir røtter når det fryser.')],
  ['stormtip', 'perfume', l('Your lightning makes the seeds fly.', 'Lynet ditt får frøene til å fly.')],
  ['glasshearth', 'lasthope', l('The first brings you closer to the second.', 'Den første bringer deg nærmere den andre.')],
  ['lampkeeper', 'glasshearth', l('Somebody ought to stay by it now.', 'Noen bør bli stående ved den nå.')],
  ['comeandgetit', 'starfall', l('More monsters, more stars.', 'Flere monstre, flere stjerner.')],
  ['parade', 'sewingkit', l('Soldiers with better shields and a better tune.', 'Soldater med bedre skjold og bedre sang.')],
  ['spotter', 'masterkey', l('Towers beside you hear both.', 'Tårn ved siden av deg hører begge.')],
  ['grandfatherclock', 'masterkey', l('Nothing stops them now.', 'Nå er det ingenting som stopper dem.')],
  ['skypiercer', 'fullturn', l('Brought down, they stand within reach of the blade.', 'Nede på bakken er de innen rekkevidde av bladet.')],
];
/** both halves have to be dealt at all */
const PAIRS = ALL_PAIRS.filter(([a, b]) => CHARMS[a] && CHARMS[b]);
/** Named partnerships between `id` and what is already owned. */
export function charmPartners(id: string, owned: readonly string[]): { with: string; text: L }[] { const out: { with: string; text: L }[] = []; for (const [a, b, text] of PAIRS) { if (a === id && owned.includes(b)) out.push({ with: b, text }); else if (b === id && owned.includes(a)) out.push({ with: a, text }); } return out; }
export const PARTNER_IDS: readonly (readonly [string, string])[] = PAIRS.map(([a, b]) => [a, b] as const);
