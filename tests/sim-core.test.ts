import { describe, expect, it } from 'vitest';
import { CAMPAIGN, tuneOf } from '@/content/rosters';
import { ENEMIES } from '@/content/enemies';
import { priceOf, REGRET, SAME, TOWERS } from '@/content/towers';
import { company, RULES } from '@/content/rules';
import { MUTATORS } from '@/content/mutators';
import { Bot, COMPETENT, PASSIVE } from '@/sim/bot';
import { standIn } from '../tools/balance/layouts';
import { Sim } from '@/sim/sim';
import { EF, type Difficulty, type GameMode, type HeroId, type LevelId } from '@/sim/types';
import { composeWave, composeWaves, dayAt } from '@/sim/waves';
import { finite, flat, idle, mech, player, Rig, setup } from './sim-util';

/** Play with bots until something ends or `ticks` have passed. */
function play(sim: Sim, ticks: number, seed = 1, each?: () => void, skill = COMPETENT): Sim {
  const bots = sim.state.heroes.map((_, i) => new Bot(sim.def, i, skill, seed + i));
  for (let i = 0; i < ticks && sim.state.phase !== 'victory' && sim.state.phase !== 'defeat'; i++) { const cmds = bots.flatMap((b, k) => b.think(sim.state).map((cmd) => ({ slot: k, cmd }))); sim.step(bots.map((b) => b.input), cmds); each?.(); } return sim;
}
const busy = flat({ mechs: [mech({ kind: 'periodic', cd: 12, warn: 1, dur: 2, shapes: [{ path: 0, from: 20, to: 30 }], effect: { burst: 10, slow: 0.5, push: 1 } })] });

describe('determinism', { timeout: 60000 }, () => {
  it('same setup and inputs give the same state, bit for bit', () => {
    const a = play(new Sim(setup({ n: 2 }), busy), 5000), b = play(new Sim(setup({ n: 2 }), busy), 5000); expect(JSON.stringify(a.state)).toBe(JSON.stringify(b.state)); expect(a.state.stats.kills).toBeGreaterThan(20);
  });
  it('another seed gives another evening', () => { const a = new Sim(setup({ seed: 1 }), busy), b = new Sim(setup({ seed: 2 }), busy); play(a, 3000); play(b, 3000); expect(JSON.stringify(a.state)).not.toBe(JSON.stringify(b.state)); });
  it('state survives structuredClone', () => { const a = play(new Sim(setup({ n: 3 }), busy), 2500); expect(JSON.stringify(structuredClone(a.state))).toBe(JSON.stringify(a.state)); });
});

describe('economy', () => {
  it('pours coins into a plot, keeps partial payments, and finishes the tower', () => {
    const r = new Rig(); const s = r.s, h = s.heroes[0]; h.x = h.px = 0; h.z = h.pz = 6; s.gold = 20; r.cmd({ t: 'select', plot: 1, tower: 'watch' }); const cost = Math.round(TOWERS.watch.levels[0].cost * 0.92); /* everybody knows the first step of the Ballista */ expect(s.plots[1].cost).toBe(cost); r.input[0].pour = true; r.run(1.5);
    expect(s.gold).toBe(0); expect(s.plots[1].poured).toBe(20); expect(s.towers.length).toBe(0); s.gold = 500; r.run(0.1); r.input[0].pour = false; r.run(1); const part = s.plots[1].poured; expect(part).toBeGreaterThan(20); expect(s.towers.length).toBe(0); r.input[0].pour = true; r.run(2); expect(s.towers.length).toBe(1); expect(s.towers[0].type).toBe('watch'); expect(s.gold).toBe(500 + 20 - cost);
    // the button must be released before the next purchase begins
    r.run(2); expect(s.towers[0].level).toBe(1); r.input[0].pour = false; r.run(0.1); r.input[0].pour = true; r.run(2); expect(s.towers[0].level).toBe(2);
  });
  it('asks for a branch at level three', () => {
    const r = new Rig(); r.s.gold = 1e5; const t = r.tower(1, 'watch', 3); const h = r.s.heroes[0]; h.x = 0; h.z = 6; r.input[0].pour = true; r.run(1); expect(t.t.level).toBe(3); expect(r.has('denied')).toBe(true); r.cmd({ t: 'select', plot: 1, tower: 'watch', branch: 'b' }); r.input[0].pour = false; r.run(0.1); r.input[0].pour = true; r.run(3); expect(t.t.level).toBe(4); expect(t.t.branch).toBe('b');
  });
  it('sells for a share and refuses what cannot be afforded or does not fit', () => {
    const r = new Rig(); r.s.gold = 60; r.cmd({ t: 'build', plot: 0, tower: 'watch' }); expect(r.s.gold).toBe(14); r.cmd({ t: 'build', plot: 1, tower: 'watch' }); expect(r.s.towers.length).toBe(1); r.s.gold = 1000; r.cmd({ t: 'build', plot: 1, tower: 'pins' }); r.cmd({ t: 'build', plot: 3, tower: 'watch' }); expect(r.s.towers.length).toBe(1); r.s.gold = 10; r.cmd({ t: 'sell', plot: 0 }); expect(r.s.gold).toBe(10 + 46); expect(r.s.towers.length).toBe(0);   // second thoughts are free
    r.cmd({ t: 'build', plot: 0, tower: 'watch' }); r.run(REGRET + 1); r.s.gold = 10; r.cmd({ t: 'sell', plot: 0 }); expect(r.s.gold).toBe(10 + Math.round(46 * RULES.sell));
  });
  it('locked towers stay locked', () => { const r = new Rig(flat(), { unlockedTowers: ['watch'] }); r.s.gold = 1000; r.cmd({ t: 'build', plot: 1, tower: 'lens' }); expect(r.s.towers.length).toBe(0); });
  it('pays for kills: some at once, the rest in coins that must be fetched', () => { const r = new Rig(); const m = r.spawn('stag', 30); r.s.gold = 0; r.sim.w.kill(m, 0); r.run(1); expect(r.s.pickups.some((p) => p.kind === 'bigcoin' || p.kind === 'coin')).toBe(true); const now = r.s.gold; expect(now).toBeGreaterThan(5); expect(now).toBeLessThan(20); const h = r.s.heroes[0]; h.x = 0; h.z = 1; r.run(2.5); expect(r.s.gold).toBeGreaterThan(now * 1.6); });
  it('pays a bonus for calling a wave early', () => { const r = new Rig(flat(), {}, false); const g = r.s.gold; r.cmd({ t: 'ready', on: true }); expect(r.s.phase).toBe('wave'); expect(r.s.gold).toBeGreaterThan(g + 15); });
  it('money box pays after a wave, with interest at the top', () => { const r = new Rig(); r.tower(1, 'moneybox', 4, 'a'); r.s.gold = 300; (r.sim as unknown as { queue: unknown[] }).queue = []; const ev = r.run(0.1); expect(ev.some((e) => e.e === 'income' && e.value > 62)).toBe(true); });
  it('more of the same costs more, another kind does not, and barricades never do', () => {
    const r = new Rig(); const p = (t: 'watch' | 'thimble' | 'pins'): number => priceOf(r.s, 0, t, 1, ''); const [w, th, pi] = [p('watch'), p('thimble'), p('pins')]; r.tower(0, 'watch'); r.tower(1, 'watch'); r.tower(3, 'pins'); expect(p('watch')).toBe(Math.round(w * (1 + 2 * SAME.build))); expect(p('thimble')).toBe(th); expect(p('pins')).toBe(pi);
    const top = (b: 'a' | 'b'): number => priceOf(r.s, 0, 'watch', 4, b), a = top('a'), b = top('b'); r.tower(2, 'watch', 4, 'a'); expect(top('a')).toBe(Math.round(a * (1 + SAME.expert))); expect(top('b')).toBe(b);
  });
  it('prices respond to thrift, tools and the inflation mutator', () => { const a = new Rig(flat(), { perks: ['hammer2'] }); expect(a.s.prices.upgrade).toBeLessThan(1); a.cmd({ t: 'cheat', what: 'charm:thrift' }); expect(priceOf(a.s, 0, 'watch', 1, '')).toBeLessThan(50); });
});

describe('waves', { timeout: 60000 }, () => {
  it('compose the same way every time, with the right finale, for every diorama and team', () => {
    for (const id of Object.keys(CAMPAIGN) as (keyof typeof CAMPAIGN)[]) for (const d of ['calm', 'proper', 'infestation'] as Difficulty[]) for (const n of [1, 4]) {
      const c = CAMPAIGN[id]; const a = composeWaves(c.roster, c.waveCount, d, n, 99, { paths: 2, airPaths: 2 }), b = composeWaves(c.roster, c.waveCount, d, n, 99, { paths: 2, airPaths: 2 }); expect(a).toEqual(b); expect(a.length).toBe(c.waveCount); expect(a[a.length - 1].some((g) => g.enemy === c.roster.boss.enemy)).toBe(true); expect(a[c.roster.miniboss.wave - 1].some((g) => g.enemy === c.roster.miniboss.enemy)).toBe(true);
      a.forEach((w, i) => { expect(w.length).toBeGreaterThan(0); for (const g of w) { expect(g.count).toBeGreaterThan(0); expect(g.at).toBeGreaterThanOrEqual(0); const intro = c.roster.intro.find((q) => q.enemy === g.enemy); const special = g.enemy === c.roster.miniboss.enemy || c.roster.miniboss.with?.some((q) => q.enemy === g.enemy) || g.enemy === c.roster.boss.enemy || c.roster.boss.with?.some((q) => q.enemy === g.enemy); const thief = n > 2 && g.enemy === 'earwig' && c.roster.threat > 3 && i >= 2 && !intro; if (!special && !thief && !(c.roster.visit?.enemy === g.enemy && c.roster.visit.wave === i + 1)) expect(intro && intro.wave <= i + 1, `${id} wave ${i + 1} ${g.enemy}`).toBeTruthy(); } });
    }
  });
  it('has a main road, and never the same one twice running; the slow set out first; the third wave always holds a fine specimen', () => {
    for (const id of ['mill', 'garden', 'raincity'] as const) { const c = CAMPAIGN[id], all = composeWaves(c.roster, c.waveCount, 'proper', 1, 21, { paths: 2, airPaths: 1 }); expect(all[2].some((g) => g.elite), id).toBe(true); const mains: number[] = [];
      for (const w of all) { const by = [0, 0]; for (const g of w) if (!(ENEMIES[g.enemy].alt > 0)) by[g.path ?? 0] += g.count * ENEMIES[g.enemy].cost; mains.push(by[0] === by[1] ? -1 : by[0] > by[1] ? 0 : 1); } expect(mains.filter((m) => m === 0).length, id).toBeGreaterThan(1); expect(mains.filter((m) => m === 1).length, id).toBeGreaterThan(1); }
    const c = CAMPAIGN.garden; let early = 0, late = 0, n = 0, k = 0; for (let s = 0; s < 12; s++) for (const w of composeWaves(c.roster, c.waveCount, 'proper', 1, s, { paths: 2, airPaths: 1 })) { const span = Math.max(...w.map((g) => g.at)) || 1; for (const g of w) { const v = ENEMIES[g.enemy].speed; if (v < 1.8) { early += g.at / span; n++; } else if (v > 2.6) { late += g.at / span; k++; } } } expect(early / n).toBeLessThan(late / k);
  });
  it('more hands, more pests', () => { const c = CAMPAIGN.mill; const n = (p: number): number => composeWaves(c.roster, 11, 'proper', p, 5).flat().reduce((a, g) => a + g.count, 0); expect(n(4)).toBeGreaterThan(n(1) * 1.8); });
  it('the day only ever moves forward, softly, from morning to night', () => {
    let last = 0; for (let w = 1; w <= 12; w++) for (let p = 0; p <= 1; p += 0.1) { const d = dayAt(w, 12, p); expect(d).toBeGreaterThanOrEqual(last - 1e-9); expect(d - last).toBeLessThan(0.1); last = d; } expect(dayAt(1, 12, 0)).toBeLessThan(0.05); expect(last).toBeGreaterThan(0.85); for (let w = 13; w < 60; w++) { const d = dayAt(w, 12, 0.5); expect(d).toBeGreaterThan(0.55); expect(d).toBeLessThan(0.95); }
  });
  it('ends in victory with stars, or in defeat with none', () => {
    const r = new Rig(flat(), {}, false); let prev = r.s.day, jump = 0; r.cmd({ t: 'cheat', what: 'win' }); expect(r.s.phase).toBe('victory'); expect(r.s.stars).toBe(3); r.run(45, () => { jump = Math.max(jump, Math.abs(r.s.day - prev)); prev = r.s.day; }); expect(r.s.day).toBeGreaterThan(0.98); expect(jump).toBeLessThan(0.02);
    const q = new Rig(flat()); q.noHero(); for (let i = 0; i < 60; i++) q.spawn('beetle', 50); q.run(40); expect(q.s.phase).toBe('defeat'); expect(q.s.stars).toBe(0); expect(q.s.stats.lampBy.beetle).toBeGreaterThan(0);
  });
  it('a team of three or four has work for everybody: more pests through two gates at once, thieves, and less pay for each', () => {
    const c = CAMPAIGN.temple, of = (n: number, seed: number) => composeWaves(c.roster, c.waveCount, 'proper', n, seed, { paths: 2, airPaths: 2, tune: c.tune }); const sum = (w: { count: number }[]): number => w.reduce((a, g) => a + g.count, 0); let two = 0, all = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const a = of(1, seed), t = of(3, seed), f = of(4, seed); expect(sum(f.flat())).toBeGreaterThan(sum(a.flat()) * 2.2); expect(sum(f.flat())).toBeGreaterThan(sum(t.flat()));
      for (let w = 3; w < 11; w++) { all++; const big = f[w].filter((g) => g.count > 1); if (big.some((g) => big.some((q) => q !== g && q.enemy === g.enemy && q.at === g.at && q.path !== g.path))) two++; expect(f[w].filter((g) => g.enemy === 'earwig').reduce((x, g) => x + g.count, 0)).toBe(company(4).thieves); expect(a[w].some((g) => g.enemy === 'earwig')).toBe(false); }
    } expect(two / all).toBeGreaterThan(0.8);
    for (const k of ['count', 'hp', 'boss'] as const) for (let n = 1; n < 4; n++) expect(company(n + 1)[k]).toBeGreaterThan(company(n)[k]); expect(company(4).pay * company(4).count).toBeLessThan(2.6); expect(company(9)).toEqual(company(4));
  });
  it('a team on a single road meets sturdier pests instead of a second gate; one or two figures do not', () => {
    const c = CAMPAIGN.cove, hp = (n: number, paths: number): number => composeWave(c.roster, 4, c.waveCount, 'proper', n, 5, { paths, airPaths: 2, tune: c.tune }).hp; for (const n of [1, 2]) expect(hp(n, 1)).toBeCloseTo(hp(n, 2), 6); for (const n of [3, 4]) expect(hp(n, 1)).toBeGreaterThan(hp(n, 2) * 1.1);
  });
  it('the gates wait while the board is full', () => {
    const r = new Rig(flat()); const sim = r.sim as unknown as { queue: { t: number; enemy: string; path: number; hp: number; elite: boolean }[]; waveT: number }; for (let i = 0; i < RULES.crowd; i++) r.spawn('beetle', 1 + (i % 60) * 0.5, { hp: 1e4 }); sim.waveT = 0; sim.queue = [{ t: 0.5, enemy: 'moth', path: 0, hp: 1, elite: false }, { t: 1e9, enemy: 'beetle', path: 0, hp: 1, elite: false }]; r.s.lampHp = r.s.lampMaxHp = 1e9;
    r.run(2); expect(r.s.enemies.length).toBe(RULES.crowd); r.sim.w.kill(r.sim.w.mobs[0], -1); r.run(1); expect(r.s.enemies.some((e) => e.type === 'moth')).toBe(true);
  });
  it('Infestation may have its own word on a diorama; the others do not notice', () => { let own = 0; for (const id of Object.keys(CAMPAIGN) as (keyof typeof CAMPAIGN)[]) { const c = CAMPAIGN[id]; for (const d of ['calm', 'proper'] as const) expect(tuneOf(id, d)).toBe(c.tune); expect(tuneOf(id, 'infestation')).toBeCloseTo(c.tune * (c.infestation ?? 1), 9); if (c.infestation) own++; } expect(own).toBeGreaterThan(0); });
  it('stag beetles make their first appearance one at a time', () => {
    const with1 = Object.values(CAMPAIGN).filter((c) => c.roster.intro.some((i) => i.enemy === 'stag')); expect(with1.length).toBeGreaterThan(1); for (const c of with1) { const w = c.roster.intro.find((i) => i.enemy === 'stag')!.wave; for (let seed = 1; seed <= 40; seed++) { const g = composeWaves(c.roster, c.waveCount, 'proper', 1, seed, { paths: 2, airPaths: 2, tune: c.tune })[w - 1].filter((x) => x.enemy === 'stag'); expect(g.length).toBeGreaterThan(0); expect(Math.max(...g.map((x) => x.count))).toBe(1); expect(g.length).toBeLessThanOrEqual(3); expect(g.some((x) => x.elite)).toBe(false); } }
  });
  it('the first and every other wave give a draft; a mini-boss leaves a chest besides', () => {
    const r = new Rig(flat(), {}, false); const waves: number[] = []; for (let w = 1; w <= 6; w++) { r.cmd({ t: 'ready', on: true }); r.run(0.2); (r.sim as unknown as { queue: unknown[] }).queue = []; for (const m of [...r.sim.w.mobs]) r.sim.w.kill(m, -1); r.run(0.2); for (const m of [...r.sim.w.mobs]) r.sim.w.kill(m, -1); r.run(0.2); if (r.s.draft) waves.push(w); while (r.s.draft) { r.cmd({ t: 'charm', id: r.s.draft.options[0][0] }); r.run(0.1); } } expect(waves).toEqual([1, 3, 5]); expect(r.s.heroes[0].charms.length).toBeGreaterThanOrEqual(2); expect(r.s.phase).toBe('victory');
  });
  it('the large ones halfway through pay with a draft too, also when they are no boss by nature', () => {
    const r = new Rig(flat({ roster: { ...flat().roster, miniboss: { enemy: 'stag', wave: 2, count: 2 } } }), {}, false); r.cmd({ t: 'cheat', what: 'wave', v: 2 }); r.cmd({ t: 'ready', on: true }); let first = true;
    r.run(60, () => { for (const m of [...r.sim.w.mobs]) { if (m.d.id === 'stag' && first) { first = false; r.sim.w.kill(m, -1); expect(r.s.draft).toBeNull(); } else r.sim.w.kill(m, -1); } }); expect(r.s.wave).toBeGreaterThan(2); expect(r.s.heroes[0].charms.length + (r.s.draft ? 1 : 0)).toBe(1);
  });
  it('the first wave of a very first run waits until it is called', () => { const r = new Rig(flat(), { patient: true }, false); r.run(40); expect(r.s.phase).toBe('build'); const g = r.s.gold; r.cmd({ t: 'ready', on: true }); expect(r.s.phase).toBe('wave'); expect(r.s.gold).toBe(g); });
});

describe('drafts', () => {
  it('stop the clock, offer three, charge for rerolls, and pick for the undecided', () => {
    const r = new Rig(flat(), { n: 2 }, false); r.s.gold = 100; r.cmd({ t: 'cheat', what: 'draft' }); const d = r.s.draft!; const t = r.s.buildT; expect(d.options[0].length).toBe(3); expect(new Set(d.options[0]).size).toBe(3); const before = [...d.options[0]]; r.cmd({ t: 'reroll' }); expect(r.s.gold).toBe(80); expect(r.s.draft!.options[0]).not.toEqual(before); expect(r.s.draft!.price[0]).toBe(40); r.run(5); expect(r.s.buildT).toBeCloseTo(t, 3); expect(r.s.draft).not.toBeNull(); r.run(RULES.draftTime); expect(r.s.draft).toBeNull(); expect(r.s.heroes[0].charms.length).toBe(1); expect(r.s.heroes[1].charms.length).toBe(1);
  });
  it('take all the time in the world when you are alone', () => { const r = new Rig(flat(), {}, false); r.cmd({ t: 'cheat', what: 'draft' }); expect(r.s.draft!.t).toBe(-1); r.run(90); expect(r.s.draft).not.toBeNull(); r.cmd({ t: 'charm', id: r.s.draft!.options[0][0] }); r.run(0.1); expect(r.s.draft).toBeNull(); });
  it('waits for everybody, and ignores nonsense', () => { const r = new Rig(flat(), { n: 2 }, false); r.cmd({ t: 'cheat', what: 'draft' }); r.cmd({ t: 'charm', id: 'nonsense' }, 0); expect(r.s.heroes[0].charms.length).toBe(0); r.cmd({ t: 'charm', id: r.s.draft!.options[0][1] }, 0); r.run(0.3); expect(r.s.draft).not.toBeNull(); r.cmd({ t: 'charm', id: r.s.draft!.options[1][0] }, 1); r.run(0.3); expect(r.s.draft).toBeNull(); });
});

describe('company', () => {
  it('a friend who comes late gets the picks the others have had, all but one, one in every calm', () => {
    const r = new Rig(flat({ waveCount: 30 }), { n: 1 }, false), calm = (): void => { r.s.phase = 'wave'; (r.sim as unknown as { toBuild(t: number): void }).toBuild(20); }; const pickAll = (): void => { for (let k = 0; k < 6 && r.s.draft; k++) { for (const h of r.s.heroes) { const o = r.s.draft?.options[h.id]; if (o?.length && r.s.draft!.picked[h.id] === null) r.cmd({ t: 'charm', id: o[0] }, h.id); } r.run(0.1); } };
    for (let k = 0; k < 4; k++) { r.cmd({ t: 'cheat', what: 'draft' }); r.run(0.1); pickAll(); } expect(r.s.heroes[0].charms.length).toBe(4); r.sim.addPlayer(player({ playerId: 'b', name: 'B', hero: 'tinn', color: 1 })); r.input.push({ ...idle }); const [a, b] = r.s.heroes; r.run(0.2);
    expect(r.s.draft!.options[0]).toEqual([]); expect(r.s.draft!.picked[0]).toBe(''); expect(r.s.draft!.options[1].length).toBeGreaterThan(2); expect(r.s.draft!.t).toBeGreaterThan(0); const round = r.s.draft!.round; pickAll(); r.run(1); expect(b.charms.length).toBe(1); expect(r.s.draft).toBeNull();
    calm(); r.run(0.2); expect(r.s.draft!.round).not.toBe(round); pickAll(); expect(b.charms.length).toBe(2); calm(); r.run(0.2); pickAll(); expect(b.charms.length).toBe(3); calm(); r.run(0.5); expect(r.s.draft).toBeNull(); expect(a.charms.length).toBe(4);
  });
  it('join, leave and come back', () => {
    const r = new Rig(flat(), { n: 1 }, false); expect(r.sim.addPlayer(player({ playerId: 'b', name: 'B', hero: 'tinn', color: 1 }))).toBe(1); r.input.push({ ...idle }); r.run(1); r.cmd({ t: 'cheat', what: 'charm:brasstip' }); r.sim.removePlayer(0); r.run(1); expect(r.s.heroes[0].state).toBe('gone'); r.cmd({ t: 'ready', on: true }, 1); expect(r.s.phase).toBe('wave'); r.sim.restorePlayer(0); r.run(1); expect(r.s.heroes[0].state).toBe('alive'); expect(r.s.heroes[0].charms).toEqual(['brasstip']);
  });
  it('nothing in the game can hurt or hinder a hero', () => {
    const r = new Rig(flat({ mechs: [mech({ effect: { burst: 50, stun: 2, slow: 0.3 } })] })); const h = r.s.heroes[0]; h.x = h.px = 0; h.z = h.pz = 0; for (const id of ['earwig', 'hornet', 'spider', 'mouse', 'centipede', 'hawkmoth'] as const) r.spawn(id, 26, { hp: 50 }); r.cmd({ t: 'mech', index: 0 }); const v = h.speed; r.run(12, () => { r.s.lampHp = 100; expect(h.speed).toBeCloseTo(v, 6); expect(Math.hypot(h.x, h.z)).toBeLessThan(1e-6); expect(h.state).toBe('alive'); }); expect('hp' in h).toBe(false);
  });
  it('friends bring their towers', () => { const r = new Rig(flat(), { unlockedTowers: ['watch'] }); r.sim.unlock(['watch', 'lens']); expect(r.s.unlocked).toEqual(['watch', 'lens']); });
});

describe('mechanisms', () => {
  it('interact: pressed in reach, warned, then felt; and then it rests', () => {
    const r = new Rig(flat({ mechs: [mech({ effect: { stun: 2, burst: 5 }, cd: 5 })] })); const m = r.dummy('beetle', 10, 1000); r.cmd({ t: 'mech', index: 0 }); expect(r.s.mechs[0].warnT).toBeGreaterThan(0); const ev = r.run(0.7); expect(ev.some((e) => e.e === 'mech')).toBe(true); expect(m.e.hp).toBeLessThan(1000); expect(m.stunT).toBeGreaterThan(r.sim.w.time); r.run(1); expect(r.s.mechs[0].cd).toBeGreaterThan(3); r.cmd({ t: 'mech', index: 0 }); expect(r.s.mechs[0].warnT).toBe(0);
    r.s.heroes[0].x = 20; r.run(6); r.cmd({ t: 'mech', index: 0 }); expect(r.s.mechs[0].warnT).toBe(0);
  });
  it('periodic: pushes and slows only where it says, and only what it says', () => {
    const r = new Rig(flat({ mechs: [mech({ kind: 'periodic', cd: 2, warn: 0.5, dur: 1.5, shapes: [{ path: 0, from: 20, to: 30 }], effect: { push: 5, dps: 10, air: false } })] })).noHero(); const a = r.dummy('beetle', 25, 1000), b = r.dummy('beetle', 40, 1000), c = r.dummy('moth', 25, 1000); for (const q of [27, 28, 29]) r.dummy('beetle', q, 1000); r.run(4); expect(a.e.s).toBeLessThan(23); expect(a.e.hp).toBeLessThan(1000); expect(b.e.s).toBeCloseTo(40, 1); expect(b.e.hp).toBe(1000); expect(c.e.hp).toBe(1000);
  });
  it('buffs heroes and towers', () => { const r = new Rig(flat({ mechs: [mech({ effect: { buffRate: 1.5 }, dur: 3, warn: 0.1 })] })); const t = r.tower(1, 'watch'); r.cmd({ t: 'mech', index: 0 }); r.run(0.5); expect(t.t.boost).toBeCloseTo(1.5, 1); });
});

describe('long evenings', () => {
  const heroes: HeroId[] = ['linnea', 'tinn', 'flint', 'naal'];
  const cases: [string, LevelId | 'x', GameMode, Difficulty, number, string[]][] = [['workshop roster, four heroes', 'workshop', 'endless', 'infestation', 4, []], ['calm daily with every mutator', 'clouds', 'daily', 'calm', 2, Object.keys(MUTATORS)], ['forge, alone', 'forge', 'endless', 'proper', 1, []]];
  for (const [name, id, mode, difficulty, n, mutators] of cases) it(`${name}: nothing becomes NaN, nothing leaks`, () => {
    const c = CAMPAIGN[id as keyof typeof CAMPAIGN]; const def = flat({ ...c, id: id as LevelId, mechs: busy.mechs }); const sim = new Sim({ ...setup({ n, mode, difficulty, mutators, seed: 31 }), players: heroes.slice(0, n).map((hero, i) => player({ playerId: `${i}`, name: '', hero, color: i, perks: ['yew1', 'warmup'] })) }, def); const s = sim.state; let peak = 0;
    for (let k = 0; k < 14 && s.phase !== 'defeat' && s.phase !== 'victory'; k++) { s.lampHp = s.lampMaxHp = 1e5; s.gold += 150; play(sim, 1500, 3 + k); finite(s); peak = Math.max(peak, s.enemies.length); expect(sim.w.mobs.length).toBe(s.enemies.length); expect(sim.w.shots.length).toBe(s.projectiles.length); expect(s.projectiles.length).toBeLessThan(600); expect(s.pickups.length).toBeLessThan(400); expect(s.zones.length).toBeLessThan(120); }
    expect(s.wave).toBeGreaterThan(5); expect(peak).toBeGreaterThan(5); for (const e of s.enemies) expect(ENEMIES[e.type]).toBeTruthy();
  }, 60000);
  it('carries a full house within the time budget', () => {
    const sim = new Sim(setup({ n: 4 }), flat({ plots: Array.from({ length: 15 }, (_, i) => ({ x: -24 + (i % 8) * 6.5, z: i < 8 ? 4.5 : -4.5, kind: 'std' as const })) })); const s = sim.state; s.gold = 1e6; const T = ['watch', 'thimble', 'globe', 'lens', 'leyden', 'lavender', 'toybox', 'musicbox'] as const; const cmds = Array.from({ length: 15 }, (_, i) => [{ slot: 0, cmd: { t: 'build' as const, plot: i, tower: T[i % 8] } }, ...[1, 2, 3].map(() => ({ slot: 0, cmd: { t: 'upgrade' as const, plot: i, branch: (i % 2 ? 'a' : 'b') as 'a' | 'b' } }))]).flat(); sim.step([], cmds); expect(s.towers.length).toBe(15); s.phase = 'wave';
    for (let i = 0; i < 220; i++) sim.w.spawn((['beetle', 'silverfish', 'moth', 'pillbug', 'earwig', 'ant'] as const)[i % 6], 0, (i % 55) + 1, { hp: 4000 }); for (let i = 0; i < 60; i++) { s.lampHp = 100; sim.step([], []); } const t0 = performance.now(); for (let i = 0; i < 150; i++) { s.lampHp = 100; sim.step([], []); } const ms = (performance.now() - t0) / 150; expect(s.enemies.filter((e) => !(e.flags & EF.BURROWED)).length).toBeGreaterThan(200); console.log(`full house: ${ms.toFixed(2)} ms/tick`); expect(ms).toBeLessThan(12);   // generous: shared machines; about 1 ms on a quiet one
  });
});
describe('watching is not playing', { timeout: 60000 }, () => {
  it('one tower and a figure standing beside it: the Lamp is hurt by wave four, and out before the end', () => { for (const id of ['cove', 'garden'] as const) { const sim = new Sim(setup({ levelId: id, seed: 3 }), standIn(id, 1)); let hurt = 0; play(sim, 30 * 60 * 20, 3, () => { if (!hurt && sim.state.lampHp < sim.state.lampMaxHp - 0.5) hurt = sim.state.wave; }, PASSIVE); expect(hurt, id).toBeGreaterThan(0); expect(hurt, id).toBeLessThanOrEqual(4); expect(sim.state.phase, id).toBe('defeat'); } });
});
