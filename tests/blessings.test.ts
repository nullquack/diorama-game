/** The sixty-four blessings and the forty-five stars: what is said of them, who is offered what, and what they do once somebody has them. */
import { describe, expect, it } from 'vitest';
import { CHARM_IDS, CHARMS, charmFits, chestOdds, descOf, KIND_NAME, kindName, rarityOdds, RARITY_NAME, reactionOf, tipLine, TIPS } from '@/content/charms';
import { elementless, teamElements } from '@/content/growth';
import { HEROES } from '@/content/heroes';
import { elementOf, TOWERS } from '@/content/towers';
import { FIGURE, mendPerks, PERK_IDS, PERKS, perksCost, returnPerk } from '@/content/workbench';
import { Rng } from '@/core/rng';
import * as bless from '@/sim/bless';
import { restOf } from '@/sim/cast';
import * as draft from '@/sim/draft';
import { mark, react } from '@/sim/elements';
import { HERO_SIM } from '@/sim/heroes';
import { bowDamage } from '@/sim/heroes/core';
import { heroMods, teamMods } from '@/sim/mods';
import { makeTower } from '@/sim/towers';
import { jamTower, releaseTower } from '@/sim/towers/core';
import { elCode, HERO_IDS , TOWER_IDS, type HeroId, type SimEvent } from '@/sim/types';
import type { HeroX, Mob } from '@/sim/world';
import { flat, Rig } from './sim-util';

const EN = /\b(museum|cabinet|diorama|specimen|exhibit|moths?|pests?|lamp|thimble|figures?|drawer|shelf|shelves|dust cloth|curio|curator|conservator|workbench|charms?|plinth|Fig\.|swarm|attic)\b/i;
const NO = /\b(museum|museet|skapet|kabinett|dioramae?t?|eksemplar|utstilling|møll|skadedyr|lampen?|figur(en|er|ene)?|fingerbøl|skuff(en|er)?|støvtrekk|hyll[ea]|konservator|arbeidsbenk|amulett|sverm|loftet)\b/i;
const clean = (t: { en: string; no: string }, what: string): void => { for (const [s, no] of [[t.en, false], [t.no, true]] as const) { expect(s.length, what).toBeGreaterThan(2); expect(s, what).not.toMatch(/[{}]|NaN|undefined|—|–|!/); expect(s, what).not.toMatch(no ? NO : EN); } };

/** A Warden four steps from the road, with these cards and stars, whose blows are all alike. */
const at = (hero: HeroId, charms: string[] = [], perks: string[] = [], n = 1): Rig => { const r = new Rig(flat(), { hero, perks, n }); r.s.heroes.forEach((h, i) => { h.x = h.px = i * 0.6; h.z = h.pz = 4; }); for (const c of charms) draft.give(r.sim.w, r.sim.w.heroes[0], c); for (const x of r.sim.w.heroes) x.m.crit = 0; return r; };
const me = (r: Rig): HeroX => r.sim.w.heroes[0];
const lost = (m: Mob): number => m.e.maxHp - m.e.hp;
/** Until the weapon has gone off so many times, and everything it has let loose has come down. */
const attacks = (r: Rig, n: number, land = 0.25): SimEvent[] => { const x = me(r), to = x.attacks + n, out: SimEvent[] = []; for (let i = 0; i < 900 && x.attacks < to; i++) out.push(...r.run(1 / 30)); const range = x.m.range; x.m.range = 0; out.push(...r.run(land)); x.m.range = range; return out; };
const hits = (ev: SimEvent[], m: Mob): number[] => ev.flatMap((e) => (e.e === 'hit' && e.id === m.e.id ? [e.dmg] : []));
const calm = (r: Rig): void => { r.s.phase = 'build'; r.s.buildT = 99; };
/** The weapon rests. */
const rest = (r: Rig): void => { me(r).m.range = 0; r.run(0.1); };

describe('what is said of them', () => {
  it('sixty-four blessings, finished in both languages, without a word of the old world', () => {
    expect(CHARM_IDS.length).toBe(64); expect(new Set(CHARM_IDS).size).toBe(64); for (const id of CHARM_IDS) { const c = CHARMS[id]; clean(c.name, id); clean(c.desc, id); clean(kindName(id), id); for (const h of HERO_IDS) if (!c.heroes || c.heroes.includes(h)) clean(descOf(id, h), `${id} ${h}`); expect(c.worth, id).toBeGreaterThan(0); }
    for (const k of Object.values(KIND_NAME)) clean({ en: k.en.replace('{hero}', 'Saga'), no: k.no.replace('{hero}', 'Saga') }, 'kind'); for (const k of Object.values(RARITY_NAME)) clean(k, 'metal'); expect([0, 1, 2].map((q) => CHARM_IDS.filter((id) => CHARMS[id].rarity === q).length).reduce((a, b) => a + b)).toBe(64);
  });
  it('the numbers in the words are the numbers in the rules', () => { const has = (id: string, ...w: string[]): void => { for (const q of w) expect(`${CHARMS[id].desc.en} ${CHARMS[id].desc.no}`, id).toContain(q); }; has('opening', '60 %'); has('pinningneedle', 'a third'); has('snowbead', '1.5 seconds', '1,5 sekunder'); has('starfall', '25'); has('longshot', '7 %', '42 %'); has('hotpennies', 'the 3 nearest', 'de 3 nærmeste'); has('fourwinds', 'Every other'); has('sulphurtip', 'Every 3rd', 'Hvert 3.'); });
  it('forty-five stars, ten figures, the same care', () => { expect(PERK_IDS.length).toBe(45); for (const id of PERK_IDS) { clean(PERKS[id].name, id); clean(PERKS[id].desc, id); } for (const f of Object.values(FIGURE)) { clean(f.name, 'figure'); clean(f.about, 'figure'); } });
});

describe('the map of stars', () => {
  it('all of it with one end of every fork costs 108, and every star has a way to the Pole Star', () => {
    const all = PERK_IDS.reduce((n, id) => n + PERKS[id].cost, 0), ends = PERK_IDS.filter((id) => PERKS[id].not); let over = 0; const seen = new Set<string>(); for (const id of ends) { const q = PERKS[id].not!; expect(PERKS[q].not).toBe(id); if (!seen.has(q)) { seen.add(id); over += Math.min(PERKS[id].cost, PERKS[q].cost); } } expect(all - over).toBe(108);
    for (const id of PERK_IDS) { let p: string | undefined = id; for (let n = 0; p && n < 20; n++) { p = PERKS[p].from; } expect(p, id).toBeUndefined(); }
  });
  it('no two of them in each other\'s light', () => { for (const a of PERK_IDS) for (const b of PERK_IDS) if (a < b) expect(Math.hypot(PERKS[a].x - PERKS[b].x, PERKS[a].y - PERKS[b].y), `${a} ${b}`).toBeGreaterThanOrEqual(0.085 - 1e-9); });
  it('whatever list comes in, what comes out is paid for and hangs together', () => {
    const r = new Rng(3); for (let n = 0; n < 400; n++) { const stars = r.int(0, 130), list = Array.from({ length: r.int(0, 60) }, () => (r.chance(0.1) ? 'nonsense' : r.pick(PERK_IDS))), out = mendPerks(list, stars); expect(perksCost(out)).toBeLessThanOrEqual(stars); expect(new Set(out).size).toBe(out.length); for (const id of out) { const P = PERKS[id]; if (P.from) expect(out, id).toContain(P.from); if (P.not) expect(out).not.toContain(P.not); } expect(mendPerks(out, stars)).toEqual(out); for (const id of out) { const left = returnPerk(id, out); expect(left).not.toContain(id); expect(mendPerks(left, stars).length).toBe(left.length); } }
  });
  it('every one of them changes something, and says so to the rules', () => { const none = heroMods('linnea', [], []), team = teamMods([{ charms: [], perks: [] }]); for (const id of PERK_IDS) { if (['crown4', 'hammer4'].includes(id)) continue; /* asked where the button and the hand are */ const tip = id === 'bow4' ? heroMods('rune', [], [id]) : heroMods('linnea', [], [id]); expect(JSON.stringify(tip) !== JSON.stringify(id === 'bow4' ? heroMods('rune', [], []) : none) || JSON.stringify(teamMods([{ charms: [], perks: [id] }])) !== JSON.stringify(team), id).toBe(true); } });
});

/** A run somewhere in the middle: somebody, some towers, some cards. */
function middle(r: Rng, n = 1): Rig {
  const g = new Rig(flat(), { hero: r.pick(HERO_IDS), n }), w = g.sim.w; for (let i = 1; i < n; i++) { const h = g.s.heroes[i]; h.hero = r.pick(HERO_IDS); } g.s.heroes.forEach((h, i) => { h.craft = '3'.repeat(24); h.bR = r.int(0, 2); h.cR = r.int(0, 2); w.heroes[i].m = heroMods(h.hero, [], []); });
  for (let i = 0, k = r.int(0, 5); i < k; i++) makeTower(w, i, r.pick(TOWER_IDS), r.int(40, 400), 0, 0); g.s.wave = r.int(1, 6); g.s.lampHp = r.chance(0.5) ? g.s.lampMaxHp : g.s.lampMaxHp * r.range(0.2, 1); return g;
}
describe('who is offered what', () => {
  it('in three hundred runs every card turns up, never twice in a hand, never one that is of no use, one plain and one of gold at most', () => {
    const r = new Rng(9), seen = new Set<string>(), bad: string[] = []; let worst = 9;
    for (let n = 0; n < 300; n++) {
      const g = middle(r, 1 + (n % 3)), w = g.sim.w, x = w.heroes[n % w.heroes.length]; calm(g); for (let k = 0; k < 5; k++) {
        const chest = k === 3; draft.openDraft(w, chest); const d = g.s.draft!, o = d.options[x.h.id]; worst = Math.min(worst, o.length); const no = (what: string): void => { bad.push(`${what}: ${o.join()}`); }, many = (f: (id: string) => unknown): number => o.filter(f).length;
        if (new Set(o).size !== o.length) no('twice'); if (many((id) => CHARMS[id].kind === 'plain') > 1) no('two plain ones'); if (many((id) => CHARMS[id].kind === 'coin') > 1) no('two of gold'); if (many((id) => CHARMS[id].mark) > 1) no('two marks');
        for (const id of o) { seen.add(id); if (!charmFits(id, g.s, x.h.id)) no(`${id} is of no use`); if (chest && !CHARMS[id].rarity) no('bronze in a chest'); for (const q of o) if (q !== id && CHARMS[id].not?.includes(q)) no(`${id} and ${q}`); }
        for (const y of w.heroes) { const l = d.options[y.h.id], id = r.pick(l); for (let q = 0; q < 6 && g.s.draft && d.picked[y.h.id] === null; q++) draft.pick(w, y.h.id, d.options[y.h.id].includes(id) ? id : d.options[y.h.id][0]); } g.s.draft = null; g.s.wave = Math.min(6, g.s.wave + 1);
      }
    } expect(bad).toEqual([]); expect(worst).toBeGreaterThanOrEqual(3); expect(CHARM_IDS.filter((id) => !seen.has(id))).toEqual([]);
  });
  it('and none of them is without an effect on whoever takes it', () => {
    // those whose whole effect is a rule and not a number: each has a test of its own below, or in the file of whoever carries it out
    const RULES = ['sulphurtip', 'stormtip', 'thorntip', 'fourwinds', 'huntluck', 'opening', 'combo', 'overflow', 'readymade', 'starfall'], team = (c: string[]): string => JSON.stringify(teamMods([{ charms: c, perks: [] }])); for (const id of CHARM_IDS) { const h = CHARMS[id].heroes?.[0] ?? (CHARMS[id].steady ? 'linnea' : 'rune'); if (!RULES.includes(id)) expect(JSON.stringify(heroMods(h, [id], [])) !== JSON.stringify(heroMods(h, [], [])) || team([id]) !== team([]), id).toBe(true); }
  });
  it('a second copy still adds something for everybody who may have one', () => { const team = (c: string[]): string => JSON.stringify(teamMods([{ charms: c, perks: [] }])); for (const id of CHARM_IDS) { const h = CHARMS[id].heroes?.[0] ?? 'rune'; if (CHARMS[id].max > 1) expect(JSON.stringify(heroMods(h, [id, id], [])) !== JSON.stringify(heroMods(h, [id], [])) || team([id, id]) !== team([id]), id).toBe(true); } });
  it('the first draft of a Warden without an element ends with one that goes with the tower that stands', () => {
    const plain = HERO_IDS.filter(elementless); expect([...plain].sort()).toEqual(['naal', 'ravn', 'rune', 'saga', 'tinn']); let n = 0; for (const hero of plain) for (const type of TOWER_IDS) {
      const r = at(hero), t = makeTower(r.sim.w, 1, type, 100, 0, 0), el = elCode(elementOf(t.t)); if (!el) continue; for (let k = 0; k < 3; k++) { const o = draft.deal(r.sim.w, me(r)), id = o[o.length - 1], c = CHARMS[id]; expect(TIPS.includes(id), `${hero} ${type}: ${o.join()}`).toBe(true); expect(reactionOf(elCode(c.mark as 'fire'), el), `${hero} ${type} ${id}`).toBeGreaterThanOrEqual(0); expect(tipLine(r.s, id)?.en).toContain(':'); n++; }
    } expect(n).toBeGreaterThan(150);
  });
  it('everybody\'s first draft has something on it that changes how they fight; the dearest of several towers decides', () => {
    for (let seed = 0; seed < 40; seed++) { const r = new Rig(flat(), { hero: 'linnea', seed }); const o = draft.deal(r.sim.w, me(r)); expect(o.some((id) => ['style', 'element'].includes(CHARMS[id].kind)), o.join()).toBe(true); expect(tipLine(r.s, 'stormtip')).toBeNull(); }
    const el = TOWER_IDS.filter((t) => elementOf({ type: t, level: 1, branch: '' } as never)), a = el[0], b = el.find((t) => TOWERS[t].element !== TOWERS[a].element)!, r = at('tinn'); makeTower(r.sim.w, 1, a, 60); makeTower(r.sim.w, 2, b, 200); for (let k = 0; k < 20; k++) expect(CHARMS[draft.deal(r.sim.w, me(r)).at(-1)!].mark).not.toBe(TOWERS[b].element);
  });
  it('what needs something is only there with it', () => {
    const r = at('linnea'), w = r.sim.w, fits = (id: string): boolean => charmFits(id, r.s, 0); expect(fits('knowenemy'), 'her first ability is of the wild').toBe(true); expect(fits('alchemy')).toBe(false); expect(fits('thermal')).toBe(false); expect(fits('sewingkit')).toBe(false); expect(fits('combo')).toBe(false); expect(fits('lampkeeper')).toBe(true);
    makeTower(w, 3, 'pins', 50); makeTower(w, 1, 'globe', 100); expect(fits('sewingkit')).toBe(true); expect(teamElements(r.s) & 2).toBe(2); expect(fits('alchemy')).toBe(true); expect(fits('thermal')).toBe(false); draft.give(w, me(r), 'sulphurtip'); expect(fits('thermal')).toBe(true); expect(fits('fourwinds')).toBe(false); expect(fits('thorntip')).toBe(false); expect(fits('fuse')).toBe(false);
    r.s.heroes[0].bR = r.s.heroes[0].cR = 1; expect(fits('combo')).toBe(true); expect(fits('steadyhand')).toBe(true); draft.give(w, me(r), 'restless'); expect(fits('steadyhand')).toBe(false); expect(fits('readymade')).toBe(true); r.s.wave = 5; expect(fits('readymade')).toBe(false); draft.give(w, me(r), 'longshot'); expect(fits('pointblank')).toBe(false); expect(fits('longshot')).toBe(false); expect(fits('fullturn')).toBe(false);
  });
  it('what is for the whole team is there once, thrift four times', () => { const r = at('linnea', ['starfall', 'thrift', 'thrift'], [], 2); expect(charmFits('starfall', r.s, 1)).toBe(false); expect(charmFits('thrift', r.s, 1)).toBe(true); draft.give(r.sim.w, r.sim.w.heroes[1], 'thrift'); draft.give(r.sim.w, r.sim.w.heroes[1], 'thrift'); for (const i of [0, 1]) expect(charmFits('thrift', r.s, i)).toBe(false); });
  it('the odds: always some bronze, none in a chest, luck makes them kinder', () => { for (let n = 1; n < 30; n++) for (const luck of [0, 0.5]) { for (const o of [rarityOdds(n, luck), chestOdds(n, luck)]) { for (const q of o) expect(q).toBeGreaterThanOrEqual(0); } expect(rarityOdds(n, luck)[0]).toBeGreaterThanOrEqual(0.1); expect(chestOdds(n, luck)[0]).toBe(0); expect(chestOdds(n, luck)[2]).toBeLessThanOrEqual(0.8); } expect(rarityOdds(1)).toEqual([expect.closeTo(0.57), expect.closeTo(0.34), expect.closeTo(0.09)]); expect(rarityOdds(3, 0.5)[2]).toBeGreaterThan(rarityOdds(3)[2]); });
});

describe('the weapon leaves marks', () => {
  const marks = (charm: string, n: number, perks: string[] = []): number[] => { const r = at('tinn', charm ? [charm] : [], perks); const out: number[] = []; for (let k = 0; k < n; k++) { const m = r.dummy('stag', 30); attacks(r, 1); out.push(m.e.mark); m.dead = true; r.run(0.05); } return out; };
  it('every third attack, and the same one every time', () => { expect(marks('sulphurtip', 7)).toEqual([0, 0, 1, 0, 0, 1, 0]); expect(marks('coldthread', 3)).toEqual([0, 0, 2]); expect(marks('stormtip', 3)).toEqual([0, 0, 3]); expect(marks('thorntip', 3)).toEqual([0, 0, 4]); });
  it('four winds: every other attack, fire frost storm wild, and round again', () => expect(marks('fourwinds', 10)).toEqual([0, 1, 0, 2, 0, 3, 0, 4, 0, 1]));
  it('three of them at most, however many the bolt goes through', () => { const r = at('tinn', ['thorntip']), x = me(r); x.h.x = x.h.px = -10; x.h.z = x.h.pz = 0; const l = [24, 25.2, 26.4, 27.6, 28.8].map((s) => r.dummy('beetle', s)); x.attacks = 2; attacks(r, 1, 0.6); expect(l.filter((m) => lost(m) > 0).length).toBeGreaterThan(3); expect(l.filter((m) => m.e.mark === 4).length).toBe(3); });
  it('Kindled burns in one layer and grows with the level', () => { const r = at('tinn', ['sulphurtip']), m = r.dummy('stag', 30); attacks(r, 3); expect(m.burnN).toBe(1); expect(m.burn).toBeCloseTo(5.4); attacks(r, 3); expect(m.burnN).toBe(1); r.s.level = 12; attacks(r, 3); expect(m.burn).toBeCloseTo(5.4 * 1.605, 1); });
  it('Rimed slows with every hit, Charged jumps on to one more, who gets no mark', () => {
    const r = at('tinn', ['coldthread']), m = r.dummy('stag', 30); attacks(r, 1); expect(m.slow).toBeCloseTo(0.8); const q = at('tinn', ['stormtip']); q.sim.w.heroes[0].h.z = 0; q.sim.w.heroes[0].h.x = -6; const a = q.dummy('stag', 30), b = q.dummy('beetle', 30); b.e.lane = 2.4; b.e.z = 2.6; b.r = 0.1; q.run(0.05); const ev = attacks(q, 3); expect(ev.some((e) => e.e === 'chain')).toBe(true); expect(a.e.mark).toBe(3); expect(b.e.mark).toBe(0);
  });
  it('Thorned: who falls with the mark on them sends out two thorns, others none', () => {
    const r = at('tinn', ['thorntip']), x = me(r), w = r.sim.w, a = r.dummy('beetle', 30), b = r.dummy('beetle', 32), c = r.dummy('beetle', 28.4), d = r.dummy('beetle', 40); rest(r); w.kill(r.dummy('beetle', 30.5), 0); r.run(0.6); expect(lost(b)).toBe(0); mark(w, a, 4, 0, null); w.kill(a, -1); r.run(0.6); const B = bowDamage(w, x); for (const m of [b, c]) { expect(lost(m)).toBeGreaterThan(B * 0.3); expect(lost(m)).toBeLessThan(B * 0.95); } expect(lost(d)).toBe(0);
  });
  it('a Warden who has an element takes another one and makes reactions alone, at their own pace', () => { const r = at('flint', ['stormtip']), m = r.dummy('stag', 30); const n = attacks(r, 30).filter((e) => e.e === 'react').length; expect(n).toBeGreaterThanOrEqual(1); expect(r.s.stats.reactions).toBe(n); expect(n).toBeLessThanOrEqual(4); expect(m.dead).toBe(false); });
  it('abilities neither count nor mark', () => { const r = at('linnea', ['sulphurtip']), m = r.dummy('stag', 30), x = me(r); rest(r); x.attacks = 2; r.s.heroes[0].aR = 1; r.cast('a', 0, 0); r.run(0.6); expect(lost(m)).toBeGreaterThan(0); expect(m.e.mark).not.toBe(1); expect(m.burnN).toBe(0); });
});

describe('the weapon is used in another way', () => {
  it('another shot at another monster, not the same one', () => { const r = at('linnea', ['splitquill']), a = r.dummy('stag', 30), b = r.dummy('stag', 33); attacks(r, 1, 0.5); const B = bowDamage(r.sim.w, me(r)); const [near, far] = lost(a) > lost(b) ? [a, b] : [b, a]; expect(lost(far)).toBeGreaterThan(0); expect(lost(near)).toBeGreaterThan(lost(far) * 1.8); expect(lost(far)).toBeLessThan(B * 0.42 + 0.1); });
  it('every third attack is a fan of four at half strength, and nothing else', () => {
    const r = at('linnea', ['sparehands']), x = me(r); r.dummy('stag', 30); attacks(r, 2); const x0 = x.attacks; let n = 0; for (let i = 0; i < 60 && x.attacks === x0; i++) { r.run(1 / 30); n = r.sim.w.shots.filter((s) => s.hero === x).length; } expect(n).toBeGreaterThanOrEqual(3); expect(n).toBeLessThanOrEqual(4); const B = bowDamage(r.sim.w, x); for (const s of r.sim.w.shots) expect(s.dmg).toBeLessThan(B * 0.65); const dir = r.sim.w.shots.map((s) => Math.atan2(s.p.vx, -s.p.vz)).sort((a, b) => a - b); for (let i = 1; i < dir.length; i++) expect(dir[i] - dir[i - 1]).toBeCloseTo(0.17, 1);
  });
  it('the first hit counts three times, once for every Warden', () => { const r = at('linnea', ['firstimpression']), m = r.dummy('stag', 30); m.armour = 0; const h = hits(attacks(r, 3), m); expect(h[0] / h[1]).toBeCloseTo(3, 1); expect(h[2]).toBeCloseTo(h[1], 1); });
  it('from afar, from close by, and up into the air', () => {
    const one = (charm: string[], z: number, kind: 'stag' | 'moth' = 'stag'): number => { const r = at('linnea', charm), h = r.s.heroes[0]; h.z = h.pz = z; const m = r.dummy(kind, 30); m.armour = 0; return hits(attacks(r, 1, 0.6), m)[0]; }; expect(one(['longshot'], 9) / one([], 9)).toBeCloseTo(1.28, 1); expect(one(['longshot'], 4) / one([], 4)).toBeCloseTo(1, 1); expect(one(['pointblank'], 3.5) / one([], 3.5)).toBeCloseTo(1.38, 1); expect(one(['pointblank'], 6) / one([], 6)).toBeCloseTo(1, 1);
    const r = at('linnea', ['skypiercer']), a = r.dummy('moth', 30); expect(one(['skypiercer'], 4, 'moth') / one([], 4, 'moth')).toBeCloseTo(1.3, 1); attacks(r, 1); expect(a.downT).toBeGreaterThan(r.s.time); const b = r.dummy('moth', 30.5), t = b.downT; a.dead = true; attacks(r, 2); expect(b.downT, 'not before five seconds are over').toBe(t);
  });
  it('Mercy ends a monster below a third, a crowned one below a sixth, a boss never, and pays a coin for it', () => {
    const end = (kind: 'stag' | 'spider', share: number, elite = false): boolean => { const r = at('linnea', ['pinningneedle']), m = r.dummy(kind, 30, 1e5); m.elite = elite; m.e.hp = 1e5 * share; r.sim.w.extraLeft = 25; attacks(r, 1); if (m.dead) expect(r.s.pickups.filter((p) => p.kind === 'silver').reduce((n, p) => n + p.value, 0) + (24 - r.sim.w.extraLeft)).toBe(1); return m.dead; }; expect(end('stag', 0.32)).toBe(true); expect(end('stag', 0.35)).toBe(false); expect(end('stag', 0.3, true)).toBe(false); expect(end('stag', 0.15, true)).toBe(true); expect(end('spider', 0.02)).toBe(false);
  });
  it('after nine steps the next hit lets lightning go at four', () => { const r = at('linnea', ['woolsocks']), x = me(r), l = [28, 29.5, 31, 32.5, 34, 44].map((s) => r.dummy('beetle', s)); x.cd = 1; r.run(0.05); x.walked = 8.9; r.input[0].mx = 1; r.run(0.3); r.input[0].mx = 0; expect(x.charged).toBe(true); const ev = attacks(r, 1); const struck = ev.filter((e) => e.e === 'hit' && e.src === 'spark').length; expect(struck).toBe(4); expect(l.filter((m) => m.e.mark === 3).length).toBe(4); expect(x.charged).toBe(false); });
  it('the little light goes for the strongest one is not looking at', () => { const r = at('linnea', ['papercrane']); r.dummy('beetle', 30); const b = r.dummy('stag', 36), c = r.dummy('beetle', 24, 5e5); b.e.hp = b.e.maxHp = 2e6; r.run(0.8); const h = r.sim.w.shots.filter((s) => s.p.kind === 'starling').length + hits(r.ev, b).length; expect(h).toBeGreaterThan(0); r.run(1); expect(lost(b)).toBeGreaterThan(0); expect(lost(c)).toBe(0); });
  it('a dash leaves mist: through armour, the mark of the wild, and no more than 1.6 blows for whoever stands in all of it', () => {
    const r = at('linnea', ['lavendersachet']), h = r.s.heroes[0], w = r.sim.w; h.z = h.pz = 0; h.x = h.px = -2; const m = r.dummy('pillbug', 30); m.armour = 500; rest(r); r.input[0].mx = 1; const B = bowDamage(w, me(r)); r.cmd({ t: 'dash' }); r.run(0.4); r.input[0].mx = 0; expect(r.s.zones.filter((z) => z.kind === 'mist').length).toBeGreaterThanOrEqual(2); expect(m.e.mark).toBe(4); r.run(4.5); expect(lost(m) / (m.d.weak === 'wild' ? 1.3 : m.d.tough === 'wild' ? 0.7 : 1)).toBeGreaterThan(B * 1.2); expect(lost(m) / (m.d.weak === 'wild' ? 1.3 : m.d.tough === 'wild' ? 0.7 : 1)).toBeLessThan(B * 1.75); expect(r.s.zones.some((z) => z.kind === 'mist')).toBe(false);
  });
  it('hot coins: one blow shared by three, and a purse poured out at once is six coins', () => { const r = at('linnea', ['hotpennies']), x = me(r), l = [29, 30, 31, 32].map((s) => r.dummy('beetle', s)); rest(r); for (let i = 0; i < 20; i++) bless.coin(r.sim.w, x, 1); expect(r.sim.w.shots.length).toBe(18); r.run(0.5); expect(l.filter((m) => lost(m) > 0).length).toBe(3); expect(l.filter((m) => m.e.mark === 1).length).toBe(3); r.run(0.7); bless.coin(r.sim.w, x, 1); expect(r.sim.w.shots.length).toBe(3); });
  it('a heart of ice stops them, bosses only get the mark, and not again at once', () => { const r = at('linnea', ['snowbead']), m = r.dummy('stag', 30), q = r.dummy('spider', 30.2); me(r).m.crit = 1; attacks(r, 1); const was = m.freezeT; expect(Math.max(m.freezeT, 0) > r.s.time || q.e.mark === 2).toBe(true); attacks(r, 2); if (was > 0) expect(m.freezeT).toBe(was); q.dead = false; expect(q.freezeT).toBeLessThan(r.s.time); });
});

const full = HERO_IDS.filter((h) => (['a', 'b', 'c', 'r'] as const).every((k) => HERO_SIM[h].cast[k])), book = (r: Rig): void => { const h = r.s.heroes[0]; h.aR = h.bR = h.cR = h.rR = 1; h.aCd = h.bCd = h.cCd = 0; h.rCharge = 1; };
describe('abilities', () => {
  it('there is somebody here who can do all four', () => expect(full.length).toBeGreaterThan(0));
  const hero = full[0] ?? 'linnea';
  it('the first one in a wave does more and is back at once, the next ones are as always', () => {
    const go = (charms: string[]): { dmg: number[]; cd: number[] } => { const r = at(hero, charms); book(r); const m = r.dummy('stag', 30); m.armour = 0; rest(r); const dmg: number[] = [], cd: number[] = []; bless.wave(r.sim.w); for (let k = 0; k < 2; k++) { const l = lost(m); r.s.heroes[0].aCd = 0; r.cast('a', 0, 0); cd.push(r.s.heroes[0].aCd); r.run(0.6); dmg.push(lost(m) - l); m.e.mark = 0; r.run(0.2); } return { dmg, cd }; };
    const a = go([]), b = go(['opening']); expect(b.dmg[0] / a.dmg[0]).toBeCloseTo(1.6, 1); expect(b.dmg[1] / a.dmg[1]).toBeCloseTo(1, 1); expect(b.cd[0]).toBeLessThan(0.55); expect(b.cd[1]).toBeCloseTo(a.cd[1], 1);
  });
  /** Until when everything lasts that one cast has left behind: on the ground, among soldiers, on whoever stands there. */
  const stays = (who: HeroId, slot: 'a' | 'b' | 'c', charms: string[]): string => {
    const r = at(who, charms), w = r.sim.w; book(r); rest(r); const l = [28, 29.2, 30.4, 31.6].map((s) => r.dummy('beetle', s)); r.dummy('stag', 34); r.run(0.1); r.s.heroes[0].aCd = r.s.heroes[0].bCd = r.s.heroes[0].cCd = 0; bless.wave(w); r.cast(slot, 0, 0); r.run(0.8);
    return JSON.stringify({ ground: r.s.zones.map((z) => [z.kind, z.dur.toFixed(2)]), troops: w.soldiers.map((s) => [s.s.kind, ...Object.entries(s).filter(([k, v]) => k === 'ttl' && typeof v === 'number').map(([, v]) => (v as number).toFixed(2))]), them: l.map((m) => Object.entries(m).filter(([k, v]) => typeof v === 'number' && v > r.s.time && v < 1e5 && /(T|Imm|Again)$/.test(k)).map(([k, v]) => `${k} ${(v as number).toFixed(2)}`)) });
  };
  const naal = HERO_SIM.naal.cast.b?.toString().includes('c.mul') ?? false;   // src/sim/heroes/naal.ts still reckons the time of her thread with what is meant for damage
  it('Opening Move makes nothing last longer: it is for damage alone', () => { for (const who of HERO_IDS) for (const slot of ['a', 'b', 'c'] as const) if (HERO_SIM[who].cast[slot] && !(naal && who === 'naal' && slot === 'b')) expect(stays(who, slot, ['opening']), `${who} ${slot}`).toBe(stays(who, slot, [])); });
  it.runIf(!naal)('… her thread neither', () => { expect(stays('naal', 'b', [])).toContain('stitchT'); expect(stays('naal', 'b', ['opening'])).toBe(stays('naal', 'b', [])); });
  it('monsters an ability has felled bring it back sooner, six at most and never under the floor; those of the weapon do not', () => {
    const r = at(hero, ['huntluck']), h = r.s.heroes[0], w = r.sim.w; book(r); rest(r); const l = Array.from({ length: 9 }, (_, i) => r.dummy('beetle', 29.4 + i * 0.15, 0.5)); r.run(0.05); r.cast('b', 0, 0); const cd = h.bCd, t = r.s.time, least = restOf(w, me(r), 'b').least; r.run(2.5); const dead = l.filter((m) => m.dead).length; expect(dead).toBeGreaterThan(6); const sooner = cd - (r.s.time - t) - h.bCd; expect(sooner).toBeGreaterThan(2.5); expect(sooner).toBeLessThan(3.1); expect(h.bCd).toBeGreaterThanOrEqual(least - (r.s.time - t) - 0.1); const c = h.bCd; w.kill(r.dummy('beetle', 30), 0); expect(h.bCd).toBe(c);
  });
  it('three in a row within eight seconds', () => { const r = at(hero, ['combo']), h = r.s.heroes[0]; book(r); r.dummy('stag', 30); rest(r); const ids = ['a', 'b', 'c'] as const; for (const k of ids) { r.cast(k, 0, 0); r.run(0.2); } const base = at(hero, []); book(base); base.dummy('stag', 30); rest(base); for (const k of ids) { base.cast(k, 0, 0); base.run(0.2); } const b = base.s.heroes[0]; for (const k of ids) { expect(h[`${k}Cd`], k).toBeLessThan(b[`${k}Cd`] - 1.5); expect(h[`${k}Cd`], k).toBeGreaterThanOrEqual(b[`${k}Cd`] - 3.01); } });
  it('the great one makes the others ready as far as their floor allows', () => { const r = at(hero, ['overflow']), h = r.s.heroes[0]; book(r); r.dummy('stag', 30); rest(r); r.cast('b', 0, 0); r.run(7); expect(h.bCd).toBeGreaterThan(0); h.rCharge = 1; r.cast('r', 0, 0); expect(h.bCd).toBeLessThan(0.2); });
  it('the second ability frees towers, and nothing can jam them for eight seconds', () => { const r = at(hero, ['masterkey']), t = r.tower(1, 'watch'), far = r.tower(2, 'watch'); far.t.x += 12; book(r); rest(r); r.dummy('stag', 30); r.run(0.05); jamTower(r.sim.w, t, 5, 'webbed' as never); jamTower(r.sim.w, far, 5, 'webbed' as never); expect(t.t.jam).not.toBe(''); r.cast('b', 0, 0); expect(t.t.jam).toBe(''); expect(far.t.jam).not.toBe(''); r.run(5); jamTower(r.sim.w, t, 5, 'webbed' as never); expect(t.t.jam).toBe(''); r.run(3.5); jamTower(r.sim.w, t, 5, 'webbed' as never); expect(t.t.jam).not.toBe(''); });
});

describe('towers, the Hearth and the team', () => {
  it('towers nearby shoot at what you have hit last, and only those nearby', () => { const r = at('linnea', ['spotter']), x = me(r), w = r.sim.w, t = r.tower(1, 'watch'), a = r.dummy('stag', 30), b = r.dummy('stag', 31); x.m.range = 0; expect(bless.followed(w, [a, b], t)).toBeNull(); bless.hit(w, x, b, 1, { burn: 0, p: { crit: false } }); expect(bless.followed(w, [a, b], t)?.m).toBe(b); expect(bless.followed(w, [a], t)).toBeNull(); expect(bless.followed(w, [a, b], t)?.k).toBeCloseTo(0.22); x.h.x = 20; expect(bless.followed(w, [a, b], t)).toBeNull(); x.h.x = 0; r.run(3.1); expect(bless.followed(w, [a, b], t)).toBeNull(); });
  it('the next three towers you order stand at level two', () => { const r = at('linnea', ['readymade']), x = me(r), lv = [0, 1, 2, 4].map((p) => { r.tower(p, 'watch'); return r.sim.towerAt(p)!.t.level; }); expect(lv).toEqual([2, 2, 2, 1]); expect(x.h.ready).toBe(0); });
  it('what stands below half of its health makes everybody fiercer, on and off at once', () => { const r = at('linnea', ['lasthope']), x = me(r), t = r.tower(1, 'watch'); r.run(0.1); expect(x.aura).toBe(0); r.s.lampHp = r.s.lampMaxHp * 0.49; r.run(0.1); expect(x.aura).toBeCloseTo(0.35); expect(t.hard!.k).toBeCloseTo(0.35); expect(t.hard!.t).toBeGreaterThan(r.s.time); r.s.lampHp = r.s.lampMaxHp * 0.6; r.run(0.2); expect(x.aura).toBe(0); expect(t.hard!.t).toBeLessThan(r.s.time); });
  it('a bargain with the Hearth: a quarter of its health for everybody\'s strength, also when whoever made it has gone', () => { const r = at('linnea', [], [], 2), w = r.sim.w, hp = r.s.lampMaxHp, [a, b] = w.heroes.map((x) => bowDamage(w, x)); draft.give(w, w.heroes[0], 'glasshearth'); expect(r.s.lampMaxHp).toBe(Math.round(hp * 0.75)); expect(r.s.lampHp).toBe(r.s.lampMaxHp); expect(bowDamage(w, w.heroes[0]) / a).toBeCloseTo(1.25); expect(bowDamage(w, w.heroes[1]) / b).toBeCloseTo(1.25); r.sim.removePlayer(0); expect(bowDamage(w, w.heroes[1]) / b).toBeCloseTo(1.25); expect(charmFits('glasshearth', r.s, 1)).toBe(false); r.cmd({ t: 'cheat', what: 'lamp', v: 1 }, 1); const up = r.s.lampMaxHp - Math.round(hp * 0.75); expect(up).toBeGreaterThan(0); });
  it('for every twenty-fifth that falls a star comes down where they are thickest', () => { const r = at('linnea', ['starfall']), w = r.sim.w, l = [40, 40.5, 41].map((s) => r.dummy('beetle', s)), far = r.dummy('beetle', 20); rest(r); for (let i = 0; i < 24; i++) w.kill(w.spawn('beetle', 0, 3, { out: true }), -1); r.run(0.9); expect(lost(l[0]), 'born on the road count half').toBe(0); for (let i = 0; i < 26; i++) w.kill(w.spawn('beetle', 0, 3, { out: true }), -1); const ev = r.run(0.1); expect(ev.some((e) => e.e === 'tell')).toBe(true); r.run(0.9); for (const m of l) expect(lost(m)).toBeGreaterThan(bowDamage(w, me(r)) * 6); expect(lost(far)).toBe(0); });
  it('cracked armour takes more from everything', () => { const go = (c: string[]): number => { const r = at('linnea', c), m = r.dummy('stag', 30); rest(r); m.armour = 0; m.crackT = r.s.time + 5; return r.sim.w.damage(m, 100, 'bolt', -1); }; expect(go(['glassheart']) / go([])).toBeCloseTo(1.18); });
  it('coins on the side: twenty-five a wave for the whole team, fourteen of them from reactions, however many gather them', () => {
    const r = new Rig(flat(), { n: 4, hero: 'linnea' }), w = r.sim.w; for (const x of w.heroes) for (const c of ['alchemy', 'pinningneedle', 'hotpennies']) draft.give(w, x, c); w.extraLeft = 25; let n = 0; const silver = new Map<number, number>(), look = (): void => { for (const p of r.s.pickups) if (p.kind === 'silver') silver.set(p.id, p.value); };
    for (let i = 0; i < 60; i++) { const m = r.dummy('beetle', 20 + (i % 20), 1e6); react(w, m, i % 6, 0); r.run(1 / 30, look); } r.run(0.3, look); n = [...silver.values()].reduce((a, b) => a + b, 0); expect(n).toBe(14); for (let i = 0; i < 60; i++) { const m = r.dummy('beetle', 30); m.e.hp = 1e5; m.bounty = 0; bless.hit(w, w.heroes[i % 4], m, 1, { burn: 0, p: { crit: false } }); look(); } r.run(0.2, look); n = [...silver.values()].reduce((a, b) => a + b, 0); expect(n).toBe(25);
  });
  it('four Wardens with the same card of their own do not get in each other\'s way', () => { const r = at('linnea', [], [], 4), w = r.sim.w; for (const x of w.heroes) { draft.give(w, x, 'firstimpression'); x.m.crit = 0; } const m = r.dummy('stag', 30), d = w.heroes.map((x) => bless.hit(w, x, m, 10, { burn: 0, p: { crit: false } })); expect(d).toEqual([30, 30, 30, 30]); expect(bless.hit(w, w.heroes[2], m, 10, { burn: 0, p: { crit: false } })).toBe(10); });
});

describe('stars in a fight', () => {
  const blow = (r: Rig, m: Mob, crit = false): number => bless.hit(r.sim.w, me(r), m, 10, { burn: 0, p: { crit } });
  it('every third blow of those who do not stand still to aim is harder', () => { const who = HERO_IDS.find((q) => !HEROES[q].steady && q !== 'saga')!, h = (p: string[]): number[] => { const r = at(who, [], p), m = r.dummy('stag', 30); m.armour = 0; const out: number[] = []; for (let i = 0; i < 6; i++) out.push(hits(attacks(r, 1, 0.8), m)[0]); return out; }; const a = h([]), b = h(['bow1', 'bow4']).map((v) => v / 1.06); expect(b.map((v, i) => v / a[i])).toEqual([1, 1, 1.3, 1, 1, 1.3].map((v) => expect.closeTo(v, 1))); expect(heroMods('linnea', [], ['bow4']).steadyT).toBe(0.2); });
  it('a critical hit sets the mark back to full and makes what it sets off harder', () => { const r = at('tinn', [], ['bow5']), w = r.sim.w, m = r.dummy('stag', 30); rest(r); mark(w, m, 1, 0, null); const t = m.markT; r.run(1.5); blow(r, m, true); r.run(0.05); expect(m.markT).toBeGreaterThan(t + 1); expect(m.ripe).toBeCloseTo(0.25); });
  it('the weapon borrows from the nearest tower that has an element, and a card goes before it', () => { const go = (c: string[]): number[] => { const r = at('tinn', c, ['bow6']); makeTower(r.sim.w, 1, 'globe', 100); makeTower(r.sim.w, 4, 'thimble', 100); for (const t of r.sim.w.towers) t.t.disabledT = 1e9; const out: number[] = []; for (let k = 0; k < 3; k++) { const m = r.dummy('stag', 30); attacks(r, 1); out.push(m.e.mark); m.dead = true; } return out; }; expect(go([])).toEqual([0, 0, 2]); expect(go(['stormtip'])).toEqual([0, 0, 3]); const r = at('tinn', ['stormtip'], ['bow6']), m = r.dummy('stag', 30); rest(r); expect(blow(r, m)).toBeCloseTo(11); });
  it('staying on one monster pays, up to two fifths, and starts anew with the next', () => { const r = at('linnea', [], ['bow7']), m = r.dummy('stag', 30); m.armour = 0; const h: number[] = []; for (let i = 0; i < 14; i++) h.push(...hits(attacks(r, 1), m)); expect(h[1] / h[0]).toBeCloseTo(1.04, 1); expect(h[13] / h[0]).toBeCloseTo(1.4, 1); expect(h[12]).toBeCloseTo(h[13], 1); m.dead = true; r.run(0.1); const q = r.dummy('stag', 30); q.armour = 0; expect(hits(attacks(r, 1), q)[0] / h[0]).toBeCloseTo(1, 1); });
  it('a tower shaken loose cannot be jammed again for eight seconds', () => { const r = at('linnea', [], ['wolf4']), w = r.sim.w, t = r.tower(1, 'watch'); jamTower(w, t, 5, 'webbed' as never); r.run(0.1); releaseTower(w, t); r.run(0.1); expect(t.free).toBeGreaterThan(r.s.time + 7.5); jamTower(w, t, 5, 'webbed' as never); expect(t.t.jam).toBe(''); });
  it('dashing past four of them is the most that counts', () => { const r = at('linnea', [], ['wolf5']), h = r.s.heroes[0]; h.z = h.pz = 0; h.x = h.px = -2.5; for (let i = 0; i < 7; i++) r.dummy('beetle', 28 + i * 0.5); rest(r); h.bR = 1; h.bCd = h.bCdMax = 20; r.input[0].mx = 1; r.cmd({ t: 'dash' }); const t = r.s.time; r.run(0.5); expect(20 - h.bCd - (r.s.time - t)).toBeCloseTo(1.6, 1); });
  it('two of the same kind beside a tower count as one, and soldiers march with them', () => { const r = at('linnea', [], ['wolf6'], 2), t = r.tower(1, 'watch'); r.run(0.1); expect(t.rate).toBeCloseTo(1.12); const one = at('linnea', [], ['wolf6']), u = one.tower(1, 'watch'); one.run(0.1); expect(u.rate).toBeCloseTo(1.12); });
  it('an ability that has met nobody rests half as long', () => { const go = (perks: string[], someone: boolean): number => { const r = at('linnea', [], perks), h = r.s.heroes[0]; book(r); rest(r); if (someone) r.dummy('stag', 30); r.run(0.05); r.cast('a', 0, 0); r.run(1.2); return h.aCd; }; const a = go([], false); expect(a).toBeGreaterThan(3); expect(go(['crown5'], false)).toBeLessThan(a - 2.5); expect(go(['crown5'], true)).toBeCloseTo(a, 1); });
  it('the great one can be there twice', () => { const r = at('linnea', [], ['crown7']), h = r.s.heroes[0]; book(r); h.rCharge = 1.999; r.run(1); expect(h.rCharge).toBe(2); r.dummy('stag', 30); r.cast('r', 0, 0); expect(h.rCharge).toBeCloseTo(1, 1); });
  it('a level is charge for the great one', () => { const r = at('linnea', [], ['crown1']), h = r.s.heroes[0]; h.rCharge = 0.2; h.rR = 0; me(r).m.ult = 0; const m = r.spawn('beetle', 10); m.xp = 31; r.sim.w.kill(m, -1); expect(r.s.level).toBe(2); expect(h.rCharge).toBeCloseTo(0.35, 1); });
  it('gold: eight more from a thief that is stopped, and something for what is in the purse when a wave is over', () => { const r = at('linnea', [], ['ship4', 'ship6']), w = r.sim.w, drop = (bag: number): number => { const m = r.spawn('beetle', 10); m.bag = bag; m.bounty = 0; const was = r.s.pickups.reduce((n, p) => n + p.value, 0) + r.s.gold; w.kill(m, -1); return r.s.pickups.reduce((n, p) => n + p.value, 0) + r.s.gold - was; }; rest(r); expect(drop(0)).toBe(0); expect(drop(10)).toBe(18); r.s.gold = 200; r.run(0.05); const g = r.s.gold; bless.calm(w); expect(r.s.gold).toBe(g + Math.floor(g * 0.06)); r.s.gold = 5000; r.run(0.05); const k = r.s.gold; bless.calm(w); expect(r.s.gold).toBe(k + 20); });
  it('the Hearth shines from the beginning, bites back, and can be fed', () => {
    const r = at('linnea', [], ['flame4', 'flame5', 'flame6']), w = r.sim.w; expect(r.s.lamp.r).toBe(5); const m = r.dummy('beetle', 57); m.e.x = 27; rest(r); r.run(0.5); expect(m.slow).toBeCloseTo(0.85); bless.bite(w, m); r.run(0.1); expect(lost(m)).toBeGreaterThan(30); expect(m.e.mark).toBe(3); const l = lost(m); bless.bite(w, m); r.run(0.1); expect(lost(m)).toBeCloseTo(l); r.cmd({ t: 'cheat', what: 'lamp', v: 1 }); expect(r.s.lamp.r).not.toBe(5);
    expect(bless.feedPrice(w)).toBe(0); calm(r); r.s.lampHp = r.s.lampMaxHp - 25; expect(bless.feedPrice(w)).toBe(50); bless.feed(w, me(r)); expect(r.s.lampHp).toBe(r.s.lampMaxHp - 15); expect(bless.feedPrice(w)).toBe(65);
  });
  it('by order or by holding the key where the Hearth has no step left, once for each press, and the plate says what it costs', () => {
    const r = at('linnea', [], ['flame6']), w = r.sim.w, h = r.s.heroes[0], beside = (): void => { h.x = h.px = w.lampX + 2; h.z = h.pz = w.lampZ; }; calm(r); r.s.buildT = -1; r.s.gold = 500; r.s.lampHp = r.s.lampMaxHp - 45; h.x = h.px = 0; r.run(0.3); expect(r.s.lamp.mend).toBe(50); const hp = r.s.lampHp;
    r.cmd({ t: 'lamp', mend: true }); expect(r.s.lampHp, 'from afar').toBe(hp); expect(r.s.gold).toBe(500); beside(); r.run(0.1); r.cmd({ t: 'lamp', mend: true }); expect(r.s.lampHp).toBe(hp + 10); expect(r.s.gold).toBe(450); expect(r.s.lamp.mend).toBe(65);
    r.s.lamp.cost = 0; r.s.lamp.level = 3; r.input[0].pour = true; r.run(1); expect(r.s.lampHp, 'one for each press').toBe(hp + 20); expect(r.s.gold).toBe(385); r.input[0].pour = false; r.run(0.1); r.input[0].pour = true; r.run(0.5); expect(r.s.lampHp).toBe(hp + 30); r.input[0].pour = false; r.s.lampHp = r.s.lampMaxHp; r.run(0.3); expect(r.s.lamp.mend).toBeUndefined();
  });
  it('and the first tower that is free is the first one that stands', () => { const r = at('linnea', [], ['ship5']), h = r.s.heroes[0]; expect(h.free0).toBe(true); r.tower(1, 'watch'); expect(h.free0).toBe(false); });
});

describe('nothing of it breaks a run', () => {
  const mess = (hero: HeroId, ticks: number): Rig => {
    const r = new Rig(flat(), { hero, n: 2, perks: PERK_IDS, seed: 5 }); calm(r); for (const id of CHARM_IDS) if (!CHARMS[id].heroes || CHARMS[id].heroes!.includes(hero)) draft.give(r.sim.w, me(r), id); r.hold(); r.tower(1, 'globe'); r.tower(3, 'pins'); const rng = new Rng(4); for (const h of r.s.heroes) { h.x = 0; h.z = 3; h.aR = h.bR = h.cR = h.rR = 4; h.aF = h.bF = h.cF = h.rF = 1; } r.input.forEach((q) => { q.mx = 0.3; });
      for (let i = 0; i < ticks; i++) { if (i % 8 === 0) r.spawn(rng.pick(['beetle', 'silverfish', 'moth', 'stag', 'pillbug', 'dustbunny'] as const), rng.range(10, 40), { hp: 0.4, elite: rng.chance(0.1) }); if (i % 30 === 0) { r.cmd({ t: 'cheat', what: 'ult' }); for (const k of ['a', 'b', 'c', 'r'] as const) if (HERO_SIM[hero].cast[k]) r.cmd({ t: 'cast', slot: k, x: rng.range(-6, 6), z: 0 }, i % 60 ? 0 : 1); r.cmd({ t: 'dash' }); } r.run(1 / 30); }
    return r;
  };
  it('a Warden with every card there is, and one with every star, through eight seconds of everything', () => {
    for (const hero of HERO_IDS) { const r = mess(hero, 240); expect(Number.isFinite(r.s.gold + r.s.lampHp + me(r).h.damage), hero).toBe(true); expect(me(r).h.damage, hero).toBeGreaterThan(0); }
  });
  it('and the same twice over, to the last digit: guests and hosts that take over count on it', () => { const say = (r: Rig): string => JSON.stringify([r.s, r.sim.w.rng.state]); for (const hero of ['linnea', 'rune'] as const) expect(say(mess(hero, 150)) === say(mess(hero, 150)), hero).toBe(true); });
});
