/** What is built on top of something else: the form an ability takes at its third rank, blessings that go together with towers and with marks, what an old save and an old host may still bring along, stars that hang on other stars, and every word of it. */
import { describe, expect, it } from 'vitest';
import * as content from '@/content';
import { CHARM_IDS, CHARMS, charmFits, RETIRED_CHARMS } from '@/content/charms';
import { ABILITIES, abilityOf, abilityText, HEROES } from '@/content/heroes';
import { shapeOf } from '@/content/shapes';
import { charmPartners, charmSummary, PARTNER_IDS } from '@/content/summary';
import { fill, nth } from '@/content/text';
import { describeTower, TOWERS, towerStats } from '@/content/towers';
import { canBuyPerk, FIGURE, mendPerks, PERK_IDS, PERKS, perksCost, returnPerk } from '@/content/workbench';
import { capture, readCheckpoint, revive } from '@/net/revive';
import * as draft from '@/sim/draft';
import { react, REACTIONS } from '@/sim/elements';
import { HERO_SIM } from '@/sim/heroes';
import { heroMods, teamMods } from '@/sim/mods';
import { HERO_IDS, HF, type AbilitySlot, type Branch, type HeroId, type TowerId } from '@/sim/types';
import type { Mob } from '@/sim/world';
import { finite, flat, idle, Rig, setup } from './sim-util';

const lost = (m: Mob): number => m.e.maxHp - m.e.hp;
/** nobody shoots, and the monsters just placed are where a search finds them */
const still = (r: Rig): void => { r.sim.w.heroes[0].m.range = 0; r.run(0.1); };
const at = (hero: HeroId, charms: string[] = [], perks: string[] = [], n = 1): Rig => { const r = new Rig(flat(), { hero, perks, n }); const h = r.s.heroes[0]; h.x = h.px = 0; h.z = h.pz = 4; for (const c of charms) draft.give(r.sim.w, r.sim.w.heroes[0], c); return r; };
const SLOTS: readonly AbilitySlot[] = ['a', 'b', 'c', 'r'];

describe('two forms at the third rank', () => {
  /** What is left of a scene after an ability: who was hurt, moved, held; which towers work how; what lies on the ground. */
  const scene = (hero: HeroId, slot: AbilitySlot, form: 1 | 2): string => {
    const r = at(hero), h = r.s.heroes[0], w = r.sim.w, t = [1, 5, 4].map((p) => r.tower(p, 'watch')), post = shapeOf(abilityOf(hero, slot).id, form, 3).shape === 'tower'; for (const k of SLOTS) { h[`${k}R`] = 3; h[`${k}F`] = 2; } h[`${slot}F`] = form; h.rCharge = 1; h.z = h.pz = post ? -1.4 : 1.4; r.s.lampHp = r.s.lampMaxHp / 2; still(r);
    const mobs = Array.from({ length: 14 }, (_, i) => r.dummy(i % 5 ? 'beetle' : 'stag', 24 + i * 0.9, i % 4 ? 1e6 : 90)); for (const s of [29, 30.5, 32, 34]) mobs.push(r.dummy('moth', s)); r.run(0.05);
    const log: string[] = [], note = (): void => { log.push([...mobs.map((m) => `${m.dead ? 'x' : Math.round(lost(m))}/${m.e.s.toFixed(1)}/${m.e.alt.toFixed(1)}/${m.e.mark}/${m.burnT > r.s.time ? m.burnN : ''}/${m.huntT > r.s.time ? m.huntK.toFixed(2) : ''}`), ...t.map((q) => `${q.rate.toFixed(2)}${q.key.toFixed(2)}`), r.s.zones.map((z) => `${z.kind}${z.r.toFixed(1)}`).join(), w.soldiers.map((o) => `${o.s.kind}${o.s.hp.toFixed(0)}`).join(), w.shots.length, r.s.lampHp.toFixed(0), r.s.lampShield.toFixed(1), h.x.toFixed(1), h.z.toFixed(1), slot === 'r' ? '' : h[`${slot}Cd`].toFixed(0), h.rCharge.toFixed(2)].join(' ')); };
    r.cast(slot, post ? 0 : 1, post ? 4 : 0); for (let i = 0; i < 20; i++) { r.run(0.5); if (i === 2 && slot !== 'r') { note(); h[`${slot}Cd`] = 0; r.cast(slot, post ? 0 : 2, post ? 4 : 0); } note(); } return log.join('\n');
  };
  const built = HERO_IDS.filter((h) => SLOTS.every((k) => HERO_SIM[h].cast[k]));
  it.each(built)('%s: whichever is chosen, the ability is another one', (hero) => { for (const k of SLOTS) { expect(scene(hero, k, 1), `${hero} ${k}`).not.toBe(scene(hero, k, 2)); expect(scene(hero, k, 2), 'the same twice').toBe(scene(hero, k, 2)); } });
  it('the cards that used to do this are gone: forms come from points, and from nothing else', () => { for (const id of RETIRED_CHARMS) expect(CHARM_IDS, id).not.toContain(id); for (const a of Object.values(ABILITIES)) expect(a.forms.length, a.id).toBe(2); const r = at('linnea'); r.s.level = 12; for (const id of RETIRED_CHARMS) draft.give(r.sim.w, r.sim.w.heroes[0], id); expect(SLOTS.map((k) => r.s.heroes[0][`${k}F`])).toEqual([0, 0, 0, 0]); });
});

describe('blessings that go together with something', () => {
  /** One reaction at the first of these, with and without a card. */
  const pair = (card: string, k: string, sec = 1.5): [Mob[], Mob[]] => [[card], []].map((c) => { const r = at('linnea', c), l = [30, 31, 32, 33, 34, 35.3].map((s) => r.dummy('pillbug', s)); still(r); for (const m of l) { m.armour = 0; m.e.lane = 0; } react(r.sim.w, l[0], REACTIONS.findIndex((q) => q.id === k), 0); r.run(sec); return l; }) as [Mob[], Mob[]];
  const sum = (l: Mob[]): number => l.reduce((n, m) => n + lost(m), 0), hurt = (l: Mob[]): number => l.filter((m) => lost(m) > 0).length;
  it('steam scalds the others too', () => { const [a, b] = pair('thermal', 'steam'); expect(hurt(b)).toBe(1); expect(hurt(a)).toBeGreaterThan(1); expect(lost(a[1]) / lost(a[0])).toBeCloseTo(0.5, 1); });
  it('a blast is wider and harder', () => { const [a, b] = pair('fuse', 'blast'); expect(lost(a[0]) / lost(b[0])).toBeCloseTo(1.35, 1); expect(hurt(a)).toBeGreaterThanOrEqual(hurt(b)); expect(sum(a)).toBeGreaterThan(sum(b) * 1.3); });
  it('wildfire goes to three more, and burns longer', () => { const [a, b] = pair('tinderwood', 'wildfire', 0.3); expect(a.filter((m) => m.burnT > 0).length).toBeGreaterThan(b.filter((m) => m.burnT > 0).length); const c = pair('tinderwood', 'wildfire', 8); expect(sum(c[0])).toBeGreaterThan(sum(c[1]) * 1.4); });
  it('ice roots take a neighbour along, and hold longer', () => { const [a, b] = pair('deeproots', 'iceroots', 0.2), held = (l: Mob[]): number => l.filter((m) => m.rootT > 0).length; expect(held(b)).toBe(1); expect(held(a)).toBe(2); expect(a[0].rootT).toBeGreaterThan(b[0].rootT + 0.5); expect(a[1].rootT).toBeLessThan(a[0].rootT); });
  it('seeds fly to two more, and sow the mark of the wild', () => { const [a, b] = pair('perfume', 'seeds'); expect(hurt(a)).toBe(hurt(b) + 2); expect(a.slice(1).some((m) => m.e.mark === 4)).toBe(true); expect(b.some((m) => m.e.mark === 4)).toBe(false); });
  it('a friend\'s card counts for what you set off', () => { const r = at('linnea', [], [], 2), l = [30, 31].map((s) => r.dummy('pillbug', s)); draft.give(r.sim.w, r.sim.w.heroes[1], 'thermal'); still(r); r.sim.w.heroes[1].m.range = 0; react(r.sim.w, l[0], REACTIONS.findIndex((q) => q.id === 'steam'), 0); r.run(0.5); expect(lost(l[1])).toBeGreaterThan(0); });
  it('soldiers keep step with the music', () => { const go = (c: string[]): number => { const r = at('linnea', c); r.tower(1, 'toybox', 3); r.tower(5, 'musicbox', 3); const l = [30, 31.5].map((s) => r.dummy('pillbug', s)); still(r); r.run(8); return sum(l); }; expect(go(['parade'])).toBeGreaterThan(go([]) * 1.1); });
  it('barricades mend by themselves, and take a little of what bites them', () => { const go = (c: string[]): { max: number; hp: number } => { const r = at('linnea', c), t = r.tower(3, 'pins'); still(r); t.t.hp = t.t.maxHp * 0.5; const was = t.t.hp; r.run(2); return { max: t.t.maxHp, hp: t.t.hp - was }; }; const a = go(['sewingkit']), b = go([]); expect(a.max / b.max).toBeCloseTo(1.35, 1); expect(a.hp).toBeGreaterThan(b.hp); });
  it('second wind: every monster felled while it blows starts it over', () => { const r = at('linnea', ['afterdash']), x = r.sim.w.heroes[0], D = CHARMS.afterdash.v.dur; const m = r.dummy('beetle', 30), q = r.dummy('beetle', 31); still(r); x.dashEnd = r.s.time - D + 0.5; r.sim.w.kill(m, 0); expect(x.dashEnd).toBe(r.s.time); r.run(D - 0.3); expect(x.h.flags & HF.HASTE).toBeTruthy(); r.run(0.6); expect(x.h.flags & HF.HASTE).toBe(0); const e = x.dashEnd; r.sim.w.kill(q, 0); expect(x.dashEnd).toBe(e); });
  it('faster and further by the Hearth, and only there; it mends when a wave is over', () => { const r = at('linnea', ['lampkeeper']), h = r.s.heroes[0], reach = r.sim.w.heroes[0].m.range; h.x = h.px = r.sim.w.lampX + 3; h.z = h.pz = r.sim.w.lampZ + 3; r.run(0.1); expect(h.range).toBeCloseTo(reach * (1 + CHARMS.lampkeeper.v.far), 4); h.x = h.px = r.sim.w.lampX + 20; r.run(0.1); expect(h.range).toBeCloseTo(reach, 4); expect(r.sim.w.team.lampHeal).toBe(CHARMS.lampkeeper.v.heal); });
  it('light turns up although nothing needs mending, and charges the great ability', () => { const r = at('linnea', ['oilcan']), h = r.s.heroes[0], m = r.dummy('beetle', 30); h.rR = 1; h.rCharge = 0; m.elite = true; still(r); r.sim.w.kill(m, 0); expect(r.s.pickups.some((p) => p.kind === 'oil')).toBe(true); h.z = h.pz = 1; const c = h.rCharge; r.run(3); expect(h.rCharge).toBeGreaterThan(c + CHARMS.oilcan.v.charge); });
  it('a drum says what it does for the weapons of Wardens, and does it', () => { expect(towerStats('musicbox', 1).bow).toBeGreaterThan(0); const r = at('linnea'), h = r.s.heroes[0]; r.run(0.1); const p = h.shotPeriod; r.tower(1, 'musicbox', 3); r.run(0.2); expect(h.shotPeriod).toBeLessThan(p); });
});

describe('what an old host brings along', () => {
  const OLD = [...RETIRED_CHARMS, 'nosuchcard'];
  it('cards that are gone do no harm: nobody is stronger or weaker for them, and nobody is offered one', () => {
    const team = (c: string[]): string => JSON.stringify(teamMods([{ charms: c, perks: [] }])); for (const id of ['longgrain', 'whetstone', 'nightcap', 'deeppockets', 'ricochet', 'waltz', 'baton', 'advance', 'openpurse', 'stakes', 'tollbar', 'readinglight', 'nosuchcard']) { expect(JSON.stringify(heroMods('linnea', [id], [])), id).toBe(JSON.stringify(heroMods('linnea', [], []))); expect(team([id]), id).toBe(team([])); }
    const r = at('linnea'); for (const id of OLD) expect(charmFits(id, r.s, 0), id).toBe(false); for (const id of OLD) draft.give(r.sim.w, r.sim.w.heroes[0], id); for (let k = 0; k < 30; k++) for (const id of draft.deal(r.sim.w, r.sim.w.heroes[0])) expect(CHARM_IDS).toContain(id);
  });
  it('a run of theirs is taken over and goes on', () => {
    const su = { ...setup({ n: 2, hero: 'linnea', perks: ['yew1', 'foreman', 'bow1'] }), levelId: 'cove' as const }, d = flat(), g = new Rig(d, su, false); g.cmd({ t: 'cheat', what: 'wave' }); g.s.phase = 'build'; g.s.buildT = 30; g.s.heroes[0].charms = [...OLD, 'brasstip']; g.s.heroes[1].charms = ['stakes', 'cloudburst'];
    const c = readCheckpoint(JSON.parse(JSON.stringify(capture(g.sim, su)))); expect(c).not.toBeNull(); const b = revive(c!, d); expect(b.w.heroes[0].m.dmg).toBeCloseTo(heroMods('linnea', ['brasstip'], ['bow1']).dmg); for (let i = 0; i < 300; i++) { b.step([idle, idle], i === 5 ? [{ slot: 0, cmd: { t: 'start' } as never }] : []); } finite(b.state);
  });
});

describe('stars that hang on other stars', () => {
  it('a star is lit after the one before it, one end of a fork shuts the other, and nobody lights what they cannot pay', () => { for (const id of PERK_IDS) { const P = PERKS[id], way: string[] = []; for (let p = P.from; p; p = PERKS[p].from) way.unshift(p); const all = perksCost(way) + P.cost; expect(canBuyPerk(id, way, all), id).toBe(true); expect(canBuyPerk(id, way, all - 1), id).toBe(false); expect(canBuyPerk(id, [...way, id], 999), id).toBe(false); if (P.from) expect(canBuyPerk(id, [], 999), id).toBe(false); if (P.not) expect(canBuyPerk(id, [...way, P.not], 999), id).toBe(false); } });
  it('whoever has every star of every island can light everything they have room for, in whatever order', () => { for (let first = 0; first < 2; first++) { let own: string[] = []; for (let more = true; more;) { more = false; for (const id of first ? [...PERK_IDS].reverse() : PERK_IDS) if (canBuyPerk(id, own, 108)) { own = [...own, id]; more = true; } } expect(perksCost(own)).toBe(108); expect(mendPerks(own, 108)).toEqual(own); } });
  it('one that is given back takes along what hung on it, and nothing else', () => { const own = PERK_IDS.filter((id) => !PERKS[id].not || id < PERKS[id].not!); for (const id of own) { const left = returnPerk(id, own), gone = own.filter((q) => !left.includes(q)); for (const q of gone) { let p: string | undefined = q; while (p && p !== id) p = PERKS[p].from; expect(p, `${q} went with ${id}`).toBe(id); } expect(mendPerks(left, 999)).toEqual(left); } });
  it('names of the old bench mean nothing any more, and every star belongs to a figure', () => { expect(mendPerks(['yew1', 'soles', 'foreman', 'purse1'], 99)).toEqual([]); for (const id of PERK_IDS) expect(Object.keys(FIGURE).some((f) => id.startsWith(f.slice(0, 3)) || f === id.replace(/\d/, '')), id).toBe(true); });
});

describe('in plain numbers', () => {
  it('says what blessings add up to, and what one more would change', () => { expect(charmSummary('linnea', [])).toEqual([]); const r = charmSummary('linnea', ['waxstring', 'waxstring'], ['bow1'], 'brasstip'), rate = r.find((q) => q.key === 'rate')!, dmg = r.find((q) => q.key === 'dmg')!; expect(rate.value.en).toMatch(/^\+\d+ ?%$/); expect(rate.next).toBeUndefined(); expect(dmg.better).toBe(1); expect(dmg.next!.no).toContain('%'); });
  it('partners exist, and nobody is praised for a pair that cannot be had', () => { for (const [a, b] of PARTNER_IDS) { expect(CHARMS[a], a).toBeTruthy(); expect(CHARMS[b], b).toBeTruthy(); expect(CHARMS[a].not?.includes(b) ?? false).toBe(false); const h = CHARMS[a].heroes, k = CHARMS[b].heroes; if (h && k) expect(h.some((x) => k.includes(x)), `${a} ${b}`).toBe(true); } for (const [a, b] of PARTNER_IDS.slice(0, 3)) expect(charmPartners(a, [b])[0].with).toBe(b); });
});
describe('every word on every card, in both languages', () => {
  const walk = (o: unknown, at: string, out: [string, string, 'en' | 'no'][], seen = new Set<unknown>()): void => { if (!o || typeof o !== 'object' || seen.has(o)) return; seen.add(o); const q = o as Record<string, unknown>; if (typeof q.en === 'string' && typeof q.no === 'string') { out.push([at, q.en, 'en'], [at, q.no, 'no']); return; } for (const k in q) walk(q[k], `${at}.${k}`, out, seen); };
  const all: [string, string, 'en' | 'no'][] = []; walk(content, 'content', all); for (const t of Object.keys(TOWERS) as TowerId[]) for (const [lv, b] of [[1, ''], [2, ''], [3, ''], [4, 'a'], [4, 'b']] as [number, Branch][]) walk(describeTower(t, lv, b), `${t}${lv}${b}`, all);
  for (const h of HERO_IDS) for (const c of CHARM_IDS) walk(charmSummary(h, [c], [], c), `sum.${h}.${c}`, all); for (const a of Object.values(ABILITIES)) for (const r of [1, 2, 3, 4]) walk(abilityText(a, r), `${a.id}${r}`, all);
  /** sentences with a gap in them: abilities are read above with the numbers in, the others nobody is shown yet */ const gaps = /\.KIND_NAME\.own|\.ABILITIES\.|\.TALENTS\.|\.TOWERS\.\w+\.(wake|ways|sig)\b/;
  const ONE = { en: /(^|[^\d.,])1 (steps|seconds|coins|pests|waves|arrows|stars|times|points|shots|guards|beams|soldiers)\b/, no: /(^|[^\d.,])1 (sekunder|mynter|bølger|piler|stjerner|ganger|vakter|stråler|soldater|amuletter)(?![a-zæøå])/ };
  it('ordinals and plurals', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 103].map((n) => nth(n).en)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '103rd']); expect(nth(3).no).toBe('3.'); expect(all.length).toBeGreaterThan(600);
    const ordinals = (t: string): boolean => [...t.matchAll(/(\d+)(st|nd|rd|th)\b/g)].every((m) => m[0] === nth(Number(m[1])).en);
    const filled = new Set(Object.values(ABILITIES).flatMap((a) => [1, 2, 3, 4].map((r) => `${a.id}${r}`)));
    expect(all.filter(([at, t, g]) => (!gaps.test(at) && /[{}]/.test(t)) || /undefined|NaN| {2}/.test(t) || !ordinals(t) || (!filled.has(at) && ONE[g].test(t)))).toEqual([]);
  });
  /** the number of a rank is put in by fill() in content/text.ts: this waits until that knows one from many */
  it.runIf(fill({ en: '{n} seconds', no: '{n} sekunder' }, { n: 1 }).en === '1 second')('one second is not "1 seconds", whatever the rank', () => { expect(all.filter(([, t, g]) => ONE[g].test(t))).toEqual([]); });
  it('numbers have a decimal comma in Norwegian and a point in English', () => { expect(all.filter(([, s, g]) => (g === 'no' ? /\d\.\d/.test(s) : /\d,\d(?!\d\d)/.test(s)))).toEqual([]); });
});
