import { describe, expect, it } from 'vitest';
import { daily } from '@/swarm/content/daily';
import { ERRAND_GROUPS, ERRANDS, progress } from '@/swarm/content/errands';
import { FIGURES, masteryNeed, masteryOf } from '@/swarm/content/figures';
import { checkKit, kitOf, migrateSwarm } from '@/swarm/content/kit';
import { buyMeta, META, META_BY, refundMeta, spentMeta } from '@/swarm/content/meta';
import { BOONS } from '@/swarm/content/boons';
import { EVENTS, NIGHTS, nightOpen, rulesOf, xpNeed } from '@/swarm/content/nights';
import { emptySwarm, type SwarmProfile } from '@/swarm/content/profile';
import { PASSIVES } from '@/swarm/content/passives';
import { RELICS } from '@/swarm/content/relics';
import { claim, settle } from '@/swarm/content/settle';
import { START_PASSIVES, START_WEAPONS } from '@/swarm/content/start';
import { how, openFigures, openPassives, openRelics, openStages, openWeapons, STAGE_IN, STAGE_NAMES } from '@/swarm/content/unlocks';
import { VOWS } from '@/swarm/content/vows';
import { newSwarmState } from '@/swarm/sim';
import { stageLand, type StageDef } from '@/swarm/stages/types';
import { HERO_IDS } from '@/sim/types';
import { PASSIVE_IDS, STAGE_IDS, WEAPON_IDS, type SwarmState } from '@/swarm/types';
import { ABILITY_OF, abilityTile, nightAbility } from '@/swarm/ui/abilities';
import { soft } from '@/swarm/ui/book';
import { placeArt } from '@/swarm/ui/icons';
import { EVENT_ART } from '@/swarm/ui/icons/finds';
import { META_ART, VOW_ART } from '@/swarm/ui/icons/meta';
import { PASSIVE_ART } from '@/swarm/ui/icons/passives';
import { BOON_ART, RELIC_ART } from '@/swarm/ui/icons/relics';
import { EVOLVED_ART, WEAPON_ART } from '@/swarm/ui/icons/weapons';
import { N } from '@/swarm/ui/strings';

const stage = { land: stageLand('meadow', { bounds: { type: 'rect', hx: 50, hz: 50, r: 6 }, height: () => 0, waterY: -5, colliders: [] }), spawn: { x: 0, z: 0 }, shrines: [], crates: { kind: 'jar', spots: [] } } as unknown as StageDef;
const end = (o: Partial<SwarmState> = {}, stats: Partial<SwarmState['stats']> = {}, gold = 0): SwarmState => { const s = newSwarmState({ game: 'swarm', stage: o.stage ?? 'meadow', night: o.night ?? 1, mode: o.mode ?? 'night', seed: 1, vows: [], players: [{ playerId: 'a', name: '', hero: 'linnea', color: 0, kit: kitOf(emptySwarm(), 'linnea') }] }, stage); Object.assign(s, { phase: 'defeat', time: 300 }, o); Object.assign(s.stats, stats); s.heroes[0].gold = gold; return s; };

describe('the knapsack', () => {
  it('sells in steps, gives everything back, and never goes below zero', () => { let p: SwarmProfile = { ...emptySwarm(), gold: 1000 }; for (let i = 0; i < 40; i++) p = buyMeta(p, META[i % 5].id) ?? p; expect(p.gold).toBeGreaterThanOrEqual(0); expect(spentMeta(p) + p.gold).toBe(1000); expect(refundMeta(p).gold).toBe(1000); expect(refundMeta(p).meta).toEqual({}); });
  it('keeps the second flap shut until the third island', () => { const p = { ...emptySwarm(), gold: 9999 }; expect(buyMeta(p, 'again')).toBeNull(); expect(buyMeta({ ...p, nights: { pines: 1 } }, 'again')).not.toBeNull(); });
  it('has prices that climb, and ids that are not used twice', () => { for (const m of META) { expect(m.cost.length).toBe(m.max); for (let i = 1; i < m.max; i++) expect(m.cost[i]).toBeGreaterThan(m.cost[i - 1]); } expect(new Set(META.map((m) => m.id)).size).toBe(META.length); });
});
describe('quests and what they open', () => {
  it('open every weapon, talisman, relic, Warden and island there is, each once, and nothing that does not exist', () => {
    const g = ERRANDS.flatMap((e) => e.gives), of = (k: string): string[] => g.filter((q) => q.kind === k).map((q) => q.id); for (const k of ['weapon', 'passive', 'relic', 'figure']) expect(new Set(of(k)).size, k).toBe(of(k).length); const own = HERO_IDS.map((h) => FIGURES[h].weapon);
    expect([...START_WEAPONS, ...of('weapon'), ...own.filter((w) => !START_WEAPONS.includes(w))].sort()).toEqual([...WEAPON_IDS].sort()); expect([...START_PASSIVES, ...of('passive')].sort()).toEqual([...PASSIVE_IDS].sort()); expect(of('relic').sort()).toEqual(Object.keys(RELICS).filter((id) => !RELICS[id].start).sort()); expect(of('figure').sort()).toEqual(['embla', 'flint', 'naal', 'ravn', 'tinn', 'tora', 'ylva']);
    expect(new Set(ERRANDS.map((e) => e.id)).size).toBe(ERRANDS.length); for (const e of ERRANDS) expect(ERRAND_GROUPS.some((q) => q.id === e.group), e.id).toBe(true);
  });
  it('are written in both languages, without shouting', () => { for (const x of [...ERRANDS, ...META, ...VOWS, ...NIGHTS]) for (const t of [x.name, x.desc]) { expect(t.en.length).toBeGreaterThan(1); expect(t.no.length).toBeGreaterThan(1); expect(t.en + t.no).not.toMatch(/!/); } });
  it('a finished profile has everything', () => { let p: SwarmProfile = emptySwarm(); for (const e of ERRANDS) p = { ...p, errands: { ...p.errands, [e.id]: e.goal } }; p = { ...p, meta: Object.fromEntries(META.map((m) => [m.id, m.max])), earned: 1e6, runs: 99, evolved: [...WEAPON_IDS], seenRelics: Object.keys(RELICS), nights: Object.fromEntries(STAGE_IDS.map((s) => [s, 10])), heroes: Object.fromEntries(HERO_IDS.map((h) => [h, { xp: 1e6, trait: 1, dawns: 3, best: 900 }])), secrets: [...STAGE_IDS], daily: Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`2026-01-0${i + 1}`, 1])) }; const r = claim(p, 99, ERRANDS); expect(r.profile.done.length).toBe(ERRANDS.length); p = r.profile; expect(openWeapons(p).length).toBe(26); expect(openPassives(p).length).toBe(16); expect(openRelics(p).length).toBe(34); expect(openFigures(p).length).toBe(10); expect(openStages(p).length).toBe(6); });
  it('say how each locked thing is opened', () => { for (const id of WEAPON_IDS) expect(how('weapon', id).no.length).toBeGreaterThan(5); for (const id of STAGE_IDS) expect(how('stage', id).en.length).toBeGreaterThan(5); expect(progress(emptySwarm(), 'three')).toBe(0); });
});
describe('after a night', () => {
  it('there is gold, practice and something new even after the first short one', () => { const p = emptySwarm(), before = JSON.stringify(p), r = settle(p, end({}, { time: 300, kills: 1400, crates: 6 }, 40), 0); expect(JSON.stringify(p)).toBe(before); expect(r.report.gold).toBeGreaterThanOrEqual(META_BY.might.cost[0]); expect(r.report.unlocked.map((u) => u.id)).toContain('marbles'); expect(r.profile.runs).toBe(1); expect(r.report.mastery.xp).toBeGreaterThan(0); });
  it('a night with friends pays once, however often it changes hands', () => {
    const two = (o: Partial<SwarmState>, stats: Partial<SwarmState['stats']>, gold: number): SwarmState => { const s = end(o, stats, gold); s.heroes.push({ ...structuredClone(s.heroes[0]), id: 1 }); return s; }, p0 = { ...emptySwarm(), runs: 3 };
    const half = settle(p0, two({ phase: 'play', time: 400 }, { byType: { beetle: 90 } }, 50), 0), whole = two({ phase: 'victory', time: 905 }, { byType: { beetle: 200 }, bosses: 2 }, 120), again = settle(half.profile, whole, 0), once = settle(p0, whole, 0);
    const sum = (p: SwarmProfile): unknown => ({ earned: p.earned, runs: p.runs, dawns: p.dawns, time: p.time, kills: p.kills, xp: p.heroes.linnea, errands: p.errands, nights: p.nights }); expect(half.report.gold).toBeGreaterThan(0); expect(half.report.gold + again.report.gold).toBe(once.report.gold); expect(again.profile.runs).toBe(4); expect(sum(again.profile)).toMatchObject({ time: 905, kills: { beetle: 200 }, dawns: 1, xp: once.profile.heroes.linnea });
    /* one that was finished the first time has had its gift and is not counted any further */ for (const id in once.profile.errands) if (!half.profile.done.includes(id)) expect(again.profile.errands[id], id).toBe(once.profile.errands[id]); expect(settle(again.profile, whole, 0).report.gold).toBe(0); expect(settle(again.profile, { ...whole, seed: 2 }, 0).report.gold, 'the next night pays').toBe(once.report.gold); expect(migrateSwarm(JSON.parse(JSON.stringify(again.profile))).paid).toEqual(again.profile.paid);
  });
  it('even the shortest first night pays for one step', () => { const r = settle(emptySwarm(), end({ time: 20 }, { time: 20 }, 0), 0); expect(META.some((m) => buyMeta(r.profile, m.id))).toBe(true); expect(settle(r.profile, end({ time: 20 }, { time: 20 }, 0), 0).report.gold).toBeLessThan(10); });
  it('a morning opens the next night and the next island, once', () => { const s = end({ phase: 'victory', time: 905 }), a = settle(emptySwarm(), s, 0); expect(a.report.won).toBe(true); expect(nightOpen(a.profile, 'meadow')).toBe(2); expect(openStages(a.profile)).toContain('pines'); expect(a.report.unlocked.filter((u) => u.kind === 'stage').length).toBe(1); expect(a.report.unlocked.some((u) => u.kind === 'figure' && u.id === 'naal')).toBe(true); const b = settle(a.profile, s, 0); expect(b.report.unlocked.some((u) => u.kind === 'stage' || u.kind === 'night')).toBe(false); const c = settle({ ...a.profile, runs: 15, errands: { ...a.profile.errands } }, end(), 0); expect(c.report.errands).toContain('round'); expect(c.report.unlocked.some((u) => u.kind === 'stage')).toBe(false); });
  it('practice teaches the traits at five and at twelve', () => { let xp = 0; for (let n = 1; n < 5; n++) xp += masteryNeed(n); expect(masteryOf(xp).level).toBe(5); const p: SwarmProfile = { ...emptySwarm(), heroes: { linnea: { xp: xp - 10, trait: 2, dawns: 0, best: 0 } } }, r = settle(p, end(), 0); expect(r.report.unlocked).toContainEqual({ kind: 'trait', id: 'linnea1' }); expect(kitOf(r.profile, 'linnea').trait).toBe(0); });
});
describe('strangers’ bags and old saves', () => {
  it('are cut to size and never throw', () => { for (const bad of [null, 7, 'x', [], { meta: 3, weapons: 'all', mastery: NaN }, { meta: { might: 99, __proto__: { x: 1 }, nope: 4 }, mastery: 400, trait: 9, weapons: ['bomb', 'top', 7], relics: ['deck', 'deck', 'nuke'] }]) { const k = checkKit(bad, 'saga'); expect(k.weapons).toContain('opener'); expect(k.weapons).not.toContain('bomb'); expect(k.mastery).toBeLessThanOrEqual(20); for (const id in k.meta) expect(k.meta[id]).toBeLessThanOrEqual(META_BY[id].max); expect(k.relics.filter((r) => r === 'nuke').length).toBe(0); } });
  it('migrateSwarm mends what it can', () => { expect(migrateSwarm(undefined)).toEqual(emptySwarm()); const p = migrateSwarm({ gold: -4, runs: 'many', meta: { might: 3.7, ghost: 2 }, nights: { meadow: 44, moon: 3 }, weapons: ['top', 'top', 'axe'], last: { stage: 'moon', night: 0 }, heroes: { linnea: { xp: 5 }, bob: {} } }); expect(p.gold).toBe(0); expect(p.meta).toEqual({ might: 3 }); expect(p.nights).toEqual({ meadow: 10 }); expect(p.weapons).toEqual(['top']); expect(p.last.stage).toBe('meadow'); expect(Object.keys(p.heroes)).toEqual(['linnea']); });
});
describe('nights', () => {
  it('get harder one after another, and pay for it', () => { for (const id of STAGE_IDS) for (let n = 2; n <= 10; n++) { const a = rulesOf({ stage: id, night: n - 1, vows: [] }), b = rulesOf({ stage: id, night: n, vows: [] }); expect(b.hp).toBeGreaterThan(a.hp); expect(b.pay).toBeGreaterThan(a.pay); } for (let n = 2; n < 90; n++) expect(xpNeed(n)).toBeGreaterThan(xpNeed(n - 1)); });
  it('the night of the day is the same for everybody that day, and another one tomorrow', () => { expect(daily('2026-05-17')).toEqual(daily('2026-05-17')); const l = Array.from({ length: 20 }, (_, i) => daily(`2026-03-${String(i + 1).padStart(2, '0')}`)); expect(new Set(l.map((d) => d.seed)).size).toBe(20); expect(new Set(l.map((d) => d.stage)).size).toBeGreaterThan(3); for (const d of l) expect(d.vows.length).toBeGreaterThan(0); });
});

/** every pair of texts in a table, with the way to it */
const texts = (o: unknown, at: string, out: [string, string, string][] = []): [string, string, string][] => { if (o && typeof o === 'object') { const q = o as Record<string, unknown>; if (typeof q.en === 'string' && typeof q.no === 'string') out.push([at, q.en, q.no]); else for (const [k, v] of Object.entries(q)) texts(v, `${at}.${k}`, out); } return out; };
describe('what the night is called', () => {
  const ALL = [...texts(BOONS, 'boon'), ...texts(ERRANDS, 'quest'), ...texts(EVENTS, 'event'), ...texts(NIGHTS, 'night'), ...texts(PASSIVES, 'talisman'), ...texts(RELICS, 'relic'), ...texts(VOWS, 'vow'), ...texts(STAGE_NAMES, 'island'), ...texts(STAGE_IN, 'in'), ...texts(N, 'N')];
  it('stands in both languages, never shouts, and has no dashes', () => { expect(ALL.length).toBeGreaterThan(500); for (const [at, en, no] of ALL) { expect(en.length, at).toBeGreaterThan(0); expect(no.length, at).toBeGreaterThan(0); expect(en + no, at).not.toMatch(/[!\u2014]/); } });
  it('has left the sewing room', () => { for (const [at, en, no] of ALL) { expect(en, at).not.toMatch(/swarm|keepsake|curiosit|sewing|errand|\bpests?\b|fine specimen|\bjam\b|\blamps?\b|cabinet|drawer|\barena/i); expect(no, at).not.toMatch(/sverm|minnesak|kuriosit|syskrin|ærend|skadedyr|prakteksemplar|syltet|\blamp[ae]|\bskapet|skuff(?!e)|\barena/i); } });
  it('fits where it is shown', () => { for (const q of [BOONS, ERRANDS, NIGHTS, PASSIVES, RELICS, VOWS].flatMap((t) => Object.values(t) as { name: { en: string; no: string } }[])) for (const s of [q.name.en, q.name.no]) expect(s.length, s).toBeLessThanOrEqual(26); });
  it('has a picture for every single thing', () => {
    const need: [string, Record<string, string>, readonly string[]][] = [['weapon', WEAPON_ART, WEAPON_IDS], ['evolved', EVOLVED_ART, WEAPON_IDS], ['talisman', PASSIVE_ART, PASSIVE_IDS], ['relic', RELIC_ART, Object.keys(RELICS)], ['boon', BOON_ART, Object.keys(BOONS)], ['vow', VOW_ART, VOWS.map((v) => v.id)], ['knapsack', META_ART, META.map((m) => m.id)], ['event', EVENT_ART, Object.keys(EVENTS)]];
    for (const [k, art, ids] of need) for (const id of ids) { expect(art[id]?.length ?? 0, `${k} ${id}`).toBeGreaterThan(40); expect(art[id], `${k} ${id}`).not.toMatch(/NaN|undefined/); } for (const id of STAGE_IDS) expect(placeArt(id), id).not.toMatch(/NaN|undefined/);
  });
  it('breaks a long name where the words meet', () => { for (const [a, b] of [['Evighetslyset', 'Evighets-lyset'], ['Stjernemorteren', 'Stjerne-morteren'], ['Innhøstingen', 'Inn-høstingen'], ['Trollkongen', 'Troll-kongen'], ['Langbue', 'Langbue'], ['Lyset', 'Lyset']]) expect(soft(a).replace('\u00ad', '-')).toBe(b); });
  it('gives every Warden one ability with a key of its own, and says nothing of it before the rules have it', () => { expect(Object.keys(ABILITY_OF).length).toBe(10); expect(new Set(Object.values(ABILITY_OF)).size).toBe(10); for (const h of HERO_IDS) { const a = abilityTile(h); expect(a?.id, h).toBe(ABILITY_OF[h]); const had = (FIGURES[h] as { ability?: string }).ability; expect(nightAbility(h)?.id, h).toBe(had); } });
});
