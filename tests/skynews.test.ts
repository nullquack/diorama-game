/** What is coming through the air (docs/round4/monsters.md, 12): five states, somebody who joins in the middle, and one horn for every wave with wings, in time. */
import { describe, expect, it } from 'vitest';
import { isFlyer } from '@/content/enemies';
import { CAMPAIGN } from '@/content/rosters';
import { TOWERS } from '@/content/towers';
import { airAnswer, airCover, airHelp, airTowers, flyersOf, HORN, hangSky, forgetSky, sideOf, skyHorn, skyMemory, skyNews, turned, type SkyRoute } from '@/game/skynews';
import { LEVEL_ORDER, loadDef } from '@/levels';
import { EF, TOWER_IDS, type Enemy, type EnemyId, type GameState, type LevelId, type TowerId } from '@/sim/types';
import { skyUi } from '@/view/boards';
import { skyline } from '@/view/skyways';
import { flat, Rig } from './sim-util';

const def = flat(), ROADS = def.paths.length, WAYS = def.airPaths.length;
const board = (f: (s: GameState) => void): GameState => { const s = structuredClone(new Rig(def).s); s.nextWave = []; s.enemies = []; for (const g of s.gates) Object.assign(g, { next: '', eta: -1, left: 0, boss: false }); f(s); return s; };
const fly = (id: number, type: EnemyId, s: number, flags = 0): Enemy => ({ id, type, s, flags, path: 0, x: 0, z: 0, alt: 2 }) as unknown as Enemy;
const calm = (f: (s: GameState) => void = () => undefined): GameState => board((s) => { s.phase = 'build'; s.wave = 4; s.nextWave = [{ enemy: 'moth', count: 5, path: 0 }, { enemy: 'beetle', count: 9, path: 0 }]; Object.assign(s.gates[ROADS], { next: 'moth', eta: 24, left: 5 }); f(s); });
const fight = (f: (s: GameState) => void): GameState => calm((s) => { s.phase = 'wave'; s.nextWave = []; f(s); });

describe('the news of the sky', () => {
  it('none: nobody flies', () => { const r = skyNews(board((s) => { s.nextWave = [{ enemy: 'beetle', count: 9, path: 0 }]; }), ROADS, WAYS); expect(r).toHaveLength(WAYS); expect(r[0]).toMatchObject({ k: 0, gate: ROADS, state: 'none', n: 0, kinds: [], eta: -1, full: false }); });
  it('coming, and soon from ten seconds on, in the time one feels', () => {
    const r = skyNews(calm(), ROADS, WAYS)[0]; expect(r).toMatchObject({ state: 'coming', n: 5, eta: 24, kinds: [{ enemy: 'moth', n: 5 }], boss: false, full: true, out: 0, lead: 0 });
    expect(skyNews(calm((s) => { s.gates[ROADS].eta = 9.9; }), ROADS, WAYS)[0].state).toBe('soon'); expect(skyNews(calm((s) => { s.gates[ROADS].eta = 18; s.speed = 2; }), ROADS, WAYS)[0]).toMatchObject({ state: 'soon', eta: 9 });
  });
  it('here: those in the light are counted, those in the gate are still to come, and the one nearest the Hearth leads', () => {
    const r = skyNews(fight((s) => { s.gates[ROADS].left = 3; s.enemies = [fly(7, 'moth', 12), fly(8, 'moth', 31), fly(9, 'moth', 2, EF.INSIDE), fly(10, 'beetle', 60)]; }), ROADS, WAYS)[0]; expect(r).toMatchObject({ state: 'here', out: 2, n: 5, lead: 8 });
  });
  it('a wave with wings further on is coming, not here, and remembers from the calm what it brings', () => {
    const m = skyMemory(); skyNews(calm((s) => { s.nextWave.push({ enemy: 'bats', count: 20, path: 0 }); }), ROADS, WAYS, m); const r = skyNews(fight((s) => { Object.assign(s.gates[ROADS], { next: 'bats', eta: 16, left: 25 }); }), ROADS, WAYS, m)[0]; expect(r.state).toBe('coming'); expect(r.kinds.map((x) => x.enemy).sort()).toEqual(['bats', 'moth']); expect(r.n).toBe(25);
  });
  it('somebody who joins in the middle knows the gate and what flies, and gets the large warning', () => {
    const r = skyNews(fight((s) => { s.wave = 9; Object.assign(s.gates[ROADS], { next: 'hornet', eta: 7, left: 4 }); s.enemies = [fly(1, 'bats', 9), fly(2, 'bats', 8)]; }), ROADS, WAYS)[0]; expect(r).toMatchObject({ state: 'here', n: 6, out: 2, full: true }); expect(r.kinds).toEqual([{ enemy: 'hornet', n: 4 }, { enemy: 'bats', n: 2 }]);
  });
  it('the large warning: two waves with wings, then only for somebody new or a boss', () => {
    const m = skyMemory(), wave = (n: number, e: EnemyId): boolean => { const a = calm((s) => { s.wave = n; s.time = n * 60; s.nextWave = [{ enemy: e, count: 3, path: 0 }]; }); const f = skyNews(a, ROADS, WAYS, m)[0].full; const b = calm((s) => { s.wave = n; s.time = n * 60 + 30; s.phase = 'wave'; s.nextWave = []; s.enemies = [fly(1, e, 5)]; }); expect(skyNews(b, ROADS, WAYS, m)[0].full, 'it does not change its mind').toBe(f); return f; };
    expect([wave(4, 'moth'), wave(5, 'moth'), wave(6, 'moth'), wave(7, 'bats'), wave(8, 'bats'), wave(9, 'moth'), wave(10, 'hawkmoth'), wave(11, 'hawkmoth')]).toEqual([true, true, false, true, false, false, true, true]);
    const again = calm((s) => { s.wave = 1; s.time = 1; s.nextWave = [{ enemy: 'moth', count: 3, path: 0 }]; }); expect(skyNews(again, ROADS, WAYS, m)[0].full, 'a new run forgets').toBe(true);
  });
  it('late in a wave the card shows the next one, but the sky still tells of this one', () => {
    const m = skyMemory(); skyNews(calm(), ROADS, WAYS, m); const s = fight((q) => { q.canCall = true; q.nextWave = [{ enemy: 'hornet', count: 2, path: 0 }]; q.gates[ROADS].left = 0; q.gates[ROADS].eta = -1; q.enemies = [fly(3, 'moth', 20)]; }); expect(skyNews(s, ROADS, WAYS, m)[0]).toMatchObject({ state: 'here', n: 1, kinds: [{ enemy: 'moth', n: 5 }] });
    const next = calm((q) => { q.wave = 5; q.nextWave = []; q.phase = 'wave'; Object.assign(q.gates[ROADS], { next: 'hornet', left: 2, eta: 3 }); }); expect(skyNews(next, ROADS, WAYS, m)[0].kinds).toEqual([{ enemy: 'hornet', n: 2 }]);
  });
  it('sorts by way, and a way that is not there is not asked for', () => { const two = flyersOf([{ enemy: 'moth', count: 2, path: 0 }, { enemy: 'hornet', count: 1, path: 3 }, { enemy: 'ant', count: 9, path: 1 }, { enemy: 'moth', count: 4, path: 1 }], 2); expect(two).toEqual([[{ enemy: 'moth', n: 2 }], [{ enemy: 'hornet', n: 1 }, { enemy: 'moth', n: 4 }]]); expect(flyersOf([{ enemy: 'moth', count: 2, path: 0 }], 0)).toEqual([]); });
  it('hangs on the wall once a tenth of a second, and comes down again', () => { forgetSky(); const s = calm(); const a = hangSky(s, ROADS, WAYS); expect(skyUi.routes).toBe(a); expect(hangSky(s, ROADS, WAYS)).toBe(a); s.time += 0.2; expect(hangSky(s, ROADS, WAYS)).not.toBe(a); forgetSky(); expect(skyUi.routes).toEqual([]); });
});

describe('who can do something about it', () => {
  const tower = (type: string, invested = 70): GameState['towers'][number] => ({ type, level: 1, branch: '', invested }) as unknown as GameState['towers'][number];
  it('asks for towers that reach the air, and says when they are too few', () => {
    const s = calm(); s.towers = [tower('thimble')]; expect(airAnswer(s)).toBe('none'); expect(airCover(s).towers).toBe(0); s.towers.push(tower('watch')); expect(airAnswer(s)).toBe('enough'); expect(airCover(s)).toMatchObject({ towers: 1, ok: true });
    s.nextWave = [{ enemy: 'wyvern', count: 6, path: 0 }]; expect(airAnswer(s)).toBe('little'); s.nextWave = [{ enemy: 'beetle', count: 60, path: 0 }]; expect(airAnswer(s)).toBe(''); s.nextWave = [{ enemy: 'bats', count: 1, path: 0 }]; expect(airAnswer(s)).toBe('');
  });
  it('Saga alone does not count, Linnea does', () => { const s = calm(); s.towers = []; s.heroes[0].hero = 'saga'; expect(airCover(s)).toEqual({ towers: 0, heroes: false, ok: false }); s.heroes[0].hero = 'linnea'; expect(airCover(s).ok).toBe(true); });
});

describe('who could help', () => {
  const only = (...t: TowerId[]): number => t.reduce((m, x) => m | (1 << TOWER_IDS.indexOf(x)), 0);
  it('a tower that is being built counts, and the one with the most in it stands first', () => {
    const s = calm(); s.towers = []; expect(airTowers(s)).toEqual([]); const p = s.plots[0]; Object.assign(p, { want: 'watch', up: false, poured: 0, cost: 70 }); expect(airTowers(s), 'only marked').toEqual([]); p.poured = 20; expect(airTowers(s)).toEqual(['watch']); expect(airAnswer(s)).toBe('enough');
    s.towers = [{ type: 'leyden', level: 2, branch: '', invested: 210 }] as unknown as GameState['towers']; expect(airTowers(s)).toEqual(['leyden', 'watch']);
  });
  it('names at most two from the own hand that can be paid for; else the cheapest; else a friend who has one', () => {
    const s = calm(); s.towers = []; s.gold = 9999; const own = airHelp(s, 0).own; expect(own.length).toBeLessThanOrEqual(2); for (const t of own) expect(TOWERS[t].air).toBe(true);
    s.heroes[0].hand = only('watch', 'thimble'); expect(airHelp(s, 0)).toEqual({ own: ['watch'], mate: null }); s.gold = 0; expect(airHelp(s, 0).own, 'too poor: still named').toEqual(['watch']);
    s.heroes[0].hand = only('thimble'); expect(airHelp(s, 0)).toEqual({ own: [], mate: null }); s.heroes.push({ ...structuredClone(s.heroes[0]), id: 1, hand: only('watch') }); expect(airHelp(s, 0)).toEqual({ own: [], mate: { slot: 1, tower: 'watch' } }); s.heroes[1].state = 'gone'; expect(airHelp(s, 0).mate).toBe(null);
  });
});

describe('the ribbon', () => {
  it.each(LEVEL_ORDER.map((id) => [id]))('%s: begins in the gate, never touches land or water, and ends short of the Hearth', async (id) => {
    const d = await loadDef(id); d.airPaths.forEach((p, k) => {
      const l = skyline(d, k), a = l.at[0], z = l.at[l.at.length - 1]; expect(l.length).toBeGreaterThan(10); expect(l.at.length).toBe(l.side.length); if (p.gate?.y !== undefined) expect(a[1]).toBeCloseTo(p.gate.y, 3);
      /* it bends over cliffs and bridges and never breaks: how much steeper it gets from one half unit to the next */ const h = l.length / (l.at.length - 1), up = l.at.slice(1).map((q, i) => (q[1] - l.at[i][1]) / h); up.slice(1).forEach((u, i) => expect(Math.abs(u - up[i]), `${d.id} ${k} at ${(i * h).toFixed(1)}`).toBeLessThan(0.45));
      expect(Math.hypot(z[0] - d.lamp.x, z[2] - d.lamp.z)).toBeGreaterThan(2.2); expect(Math.hypot(z[0] - d.lamp.x, z[2] - d.lamp.z)).toBeLessThan(4.5);
      l.at.forEach((q, i) => { expect(q.every(Number.isFinite)).toBe(true); expect(Math.hypot(...l.side[i])).toBeCloseTo(1, 4); if ((i * l.length) / (l.at.length - 1) > 4) expect(q[1] - Math.max(d.height(q[0], q[2]), d.waterY ?? -1e9), `way ${k} at ${i}`).toBeGreaterThan(1); });
    });
  });
});

describe('from where', () => {
  it('has four words, and does not change them for a small turn of the camera', () => { expect([0, 90, 180, -90, 200, 44, 46].map((d) => sideOf(d))).toEqual(['far', 'right', 'near', 'left', 'near', 'far', 'right']); expect(sideOf(50, 'far')).toBe('far'); expect(sideOf(58, 'far')).toBe('right'); expect(sideOf(-170, 'near')).toBe('near'); expect(turned(270)).toBe(-90); expect(turned(-540)).toBe(-180); });
});

describe('the horn', { timeout: 120000 }, () => {
  /** plays one wave with nobody at home and listens: when did the horn sound, when was the first of them in the light */
  const listen = (r: Rig, d: { paths: unknown[]; airPaths: unknown[] }, secs: number, m = skyMemory()): { horns: number[]; first: number } => {
    const horns: number[] = []; let first = -1, t = 0; for (let i = 0; i < secs * 10; i++) { const routes: SkyRoute[] = skyNews(r.s, d.paths.length, d.airPaths.length, m); if (skyHorn(r.s, routes, m, 0.1)) horns.push(t); if (first < 0 && routes.some((x) => x.out)) { first = t; break; } r.run(0.1); t += 0.1; } return { horns, first };
  };
  it('sounds once before the first wing of every wave with wings, on every island: never less than 2.5 seconds ahead', async () => {
    const wrong: string[] = []; let n = 0;
    for (const id of LEVEL_ORDER) { const d = await loadDef(id), c = CAMPAIGN[id as Exclude<LevelId, 'testbed'>]; for (let seed = 1; seed <= 8; seed++) {
      // one wave for each seed is played from the calm on, so that all of them have had their turn after a few seeds
      const r = new Rig(d, { levelId: id, seed }, false), w = 2 + ((seed * 5) % (c.waveCount - 1)); r.s.lampHp = r.s.lampMaxHp = 1e9; r.cmd({ t: 'cheat', what: 'wave', v: w }); r.run(0.2); if (!r.s.nextWave.some((g) => isFlyer(g.enemy))) continue;
      const { horns, first } = listen(r, d, 90); n++; if (first < 0) { wrong.push(`${id} ${w} ${seed}: nobody came`); continue; } if (horns.length !== 1) wrong.push(`${id} ${w} ${seed}: ${horns.length} horns`); /* the gate's clock (insideTime in sim/gates.ts) knows neither how long the route is nor who wears a crown: those who are slower than their kind come up to a second later than it says */ else if (first - horns[0] < 2.5 || first - horns[0] > 5.8) wrong.push(`${id} ${w} ${seed}: ${(first - horns[0]).toFixed(1)} s ahead`);
    } }
    expect(wrong).toEqual([]); expect(n).toBeGreaterThan(24);
  });
  it('one a wave, none while there are wings in the air, and none within 14 seconds of the last', () => {
    const m = skyMemory(), s = calm((q) => { q.gates[ROADS].eta = HORN.at - 0.1; }), ask = (q: GameState, secs = 0.1): boolean => skyHorn(q, skyNews(q, ROADS, WAYS, m), m, secs); expect(ask(s)).toBe(true); expect(ask(s)).toBe(false); s.wave++; expect(ask(s)).toBe(false); expect(ask(s, 14)).toBe(true); s.wave++; s.enemies = [fly(1, 'moth', 3)]; expect(ask(s, 30)).toBe(false); s.enemies = []; expect(ask(s, 5)).toBe(false); expect(ask(s, 9.1)).toBe(true);
  });
  it('is there even when the bell was rung at once', async () => { const d = await loadDef('clouds'), r = new Rig(d, { levelId: 'clouds', seed: 3 }, false); r.cmd({ t: 'cheat', what: 'wave', v: 4 }); r.run(0.2); r.cmd({ t: 'ready', on: true }); r.run(0.1); const { horns, first } = listen(r, d, 30); expect(horns).toHaveLength(1); expect(first - horns[0]).toBeGreaterThan(2.4); });
});
