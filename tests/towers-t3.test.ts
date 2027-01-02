/** Twelve towers (towers.md 6.8 to 6.10, 6.13, 6.14, 6.16 to 6.20, 6.22, 6.23): each in both branches, awake, and with both ways. What the sheet says is tried out on the road, not read from the table. */
import { describe, expect, it } from 'vitest';
import { TOWERS, towerStats, wakeOf } from '@/content/towers';
import { capture, readCheckpoint, revive } from '@/net/revive';
import { Sim } from '@/sim/sim';
import { maxCharges } from '@/sim/cast';
import { player } from '@/sim/setup';
import { jamTower } from '@/sim/towers/core';
import { moonsOf } from '@/sim/towers/orrery';
import { EF, TOWER_IDS, type Branch, type EnemyId, type SimEvent, type TowerId } from '@/sim/types';
import { World, type Mob, type TowerX } from '@/sim/world';
import { finite, flat, Rig } from './sim-util';

const MINE = ['toybox', 'musicbox', 'moneybox', 'wind', 'hex', 'runes', 'portal', 'roost', 'orrery', 'souls', 'moonwell', 'pylon'] as const satisfies readonly TowerId[];
type Mine = (typeof MINE)[number];
/** those that harm somebody in their everyday work */
const HARM = ['toybox', 'wind', 'hex', 'runes', 'roost', 'orrery', 'souls'] as const satisfies readonly Mine[];
const ROAD = (type: TowerId): boolean => TOWERS[type].plot === 'path';
const lost = (m: Mob): number => m.e.maxHp - m.e.hp;
/** everything can be woken, and this one has the steps `c` */
const hand = (type: TowerId, c: string): string => TOWER_IDS.map((id) => (id === type ? c : '1')).join('');
interface Board { r: Rig; w: World; t: TowerX }
interface Want { level?: number; branch?: Branch; craft?: string; plot?: number; seed?: number; n?: number }
/** One tower and nobody who helps it. Plots: 1 stands beside the road at x = 0, 3 in the middle of it. A monster at s stands at x = s − 30. */
function board(type: TowerId, o: Want = {}): Board {
  const r = new Rig(flat(), { seed: o.seed ?? 7, players: [player({ craft: hand(type, o.craft ?? '1') })] }); const plot = o.plot ?? (ROAD(type) ? 3 : 1); return { r, w: r.sim.w, t: put(r, plot, type, o.level ?? 5, o.branch) };
}
/** One more on the same board. */
function put(r: Rig, plot: number, type: TowerId, level = 1, branch: Branch = ''): TowerX {
  r.s.gold = 1e6; const h = r.s.heroes[0]; h.buy |= 4; h.x = h.px = -20; h.z = h.pz = 20; r.cmd({ t: 'build', plot, tower: type }); for (let l = 2; l <= level; l++) r.cmd({ t: 'upgrade', plot, branch: l === 4 ? branch || 'a' : undefined }); h.x = h.px = -28; h.z = h.pz = 24; const t = r.sim.towerAt(plot)!; expect(t?.t.level, type).toBe(level); return t;
}
/** Its everyday work does no harm any more: what is left is the great act. */
const numb = (t: TowerX): void => { t.st = { ...t.st, dmg: 0, dps: 0, stun: 0, push: 0 }; };
const only = <K extends SimEvent['e']>(ev: readonly SimEvent[], e: K): Extract<SimEvent, { e: K }>[] => ev.filter((q): q is Extract<SimEvent, { e: K }> => q.e === e);
const wakes = (ev: readonly SimEvent[]): Extract<SimEvent, { e: 'wake' }>[] => only(ev, 'wake');
const did = (ev: readonly SimEvent[], k: string): Extract<SimEvent, { e: 'tower' }>[] => only(ev, 'tower').filter((q) => q.k === k);
/** Runs until it winds up, and then until the blow has fallen. Returns what was told. */
function act({ r, t }: Board, after = 0.05, each?: () => void): { told: Extract<SimEvent, { e: 'wake' }>; ev: SimEvent[] } {
  for (let i = 0; i < 1200; i++) { const ev = r.sim.step(r.input, []), g = wakes(ev).find((e) => e.id === t.t.id); each?.(); if (g) return { told: g, ev: [...ev, ...r.run(g.t + after, each)] }; } throw new Error(`${t.t.type} does not wake`);
}
/** Runs until the tower has done something, at most so long. */
function shot({ r, t }: Board, max = 8): number { const was = t.t.shotT, t0 = r.s.time; for (let i = 0; i < max * 30; i++) { r.sim.step(r.input, []); if (t.t.shotT !== was) return r.s.time - t0; } throw new Error(`${t.t.type} does nothing`); }
/** The wave is over: everybody is gone, and the next one is a while away. */
function clear(r: Rig): SimEvent[] { for (const m of r.sim.w.mobs) m.dead = true; (r.sim as unknown as { queue: unknown[] }).queue = []; const ev = r.run(0.2); expect(r.s.phase).toBe('build'); return ev; }
/** A new host takes over. */
const handOver = (r: Rig): Sim => { for (const m of r.sim.w.mobs) m.dead = true; r.s.phase = 'build'; r.s.buildT = 30; r.run(0.1); return revive(readCheckpoint(JSON.parse(JSON.stringify(capture(r.sim, r.sim.setup))))!, flat()); };

/** Loses nothing but its hold on this tower: nothing else on the board does any harm. */
const quiet = (t: TowerX): void => { t.cd = 1e9; };

describe('each of the twelve', () => {
  const AIR: readonly EnemyId[] = ['moth', 'bats', 'moth', 'wyvern'], FOOT: readonly EnemyId[] = ['beetle', 'pillbug', 'mold', 'stag'];
  /** what it does to those who stand there, all along the road past it, in nine seconds (awake: with its first act; the lantern begins without a light) */
  const harm = (type: Mine, level: number, branch: Branch, kinds: readonly (readonly EnemyId[])[], sec = type === 'souls' ? 22 : 9): number[] => { const b = board(type, { level, branch, craft: level === 5 ? '5' : '1' }), l = kinds.map((g, k) => Array.from({ length: 24 }, (_, i) => b.r.dummy(g[i % 4], 21.5 + k * 0.2 + i * 0.7))); b.r.run(sec); finite(b.r.s); return l.map((g) => g.reduce((n, m) => n + lost(m), 0)); };
  it.each(MINE)('%s works from the first level to the fifth in both ways, and touches only what its sign says', (type) => {
    const T = TOWERS[type]; for (const [level, branch] of [[1, ''], [3, ''], [4, 'a'], [4, 'b'], [5, 'a'], [5, 'b']] as const) {
      const why = `${type} ${level}${branch}`, hurts = (HARM as readonly string[]).includes(type); if (!hurts) { const [air, foot] = harm(type, level, branch, [AIR, FOOT]); if (level < 5) expect(foot, why).toBe(type === 'portal' && branch === 'b' ? foot : 0); if (level < 5 || type === 'portal' || type === 'musicbox') expect(air, why).toBe(0); continue; }
      if (T.air) expect(harm(type, level, branch, [AIR])[0], why).toBeGreaterThan(20); if (T.ground) expect(harm(type, level, branch, [FOOT])[0], why).toBeGreaterThan(20); if (!T.air) expect(harm(type, level, branch, [AIR, FOOT])[0], why).toBe(0);
    }
  });
  it.each(MINE)('%s is over when it has been sold: nothing of it stays behind but what it has thrown', (type) => {
    const b = board(type, { craft: '5' }), m = b.r.dummy('mold', 29.4), a = b.r.dummy('moth', 30); b.r.run(5); b.r.cmd({ t: 'sell', plot: b.t.t.plot }); b.r.run(9); const was = [m, a].map(lost); b.r.run(3); expect([m, a].map(lost)).toEqual(was); expect(b.w.soldiers).toHaveLength(0); expect(b.w.zones.filter((z) => z.z.kind === 'rune')).toHaveLength(0);
  });
  it.each(MINE.filter((t) => t !== 'moonwell'))('%s waits with its act until it is worth it, and then does not wait a moment longer', (type) => {
    const b = board(type), every = wakeOf(type, 'a').every, near = type === 'pylon'; if (near) put(b.r, 4, 'moonwell'); b.t.actCd = every; if (near) { b.r.run(every - 0.5); } else { expect(wakes(b.r.run(every + 2))).toHaveLength(0); expect(b.t.t.act).toBe(1); }
    for (let i = 0; i < 5; i++) { const m = b.r.dummy('mold', (type === 'portal' ? 27 : 30) + i * 0.4); m.e.lane = 0; } const ev = b.r.run(near ? 1 : 0.2); expect(wakes(ev)).toHaveLength(1); expect(wakes(ev)[0].t).toBeLessThanOrEqual(1.2); expect(wakes(b.r.run(every - 1.2))).toHaveLength(0); for (const m of b.w.mobs) { m.arch = 0; m.e.s = 29; } b.r.s.wave++; expect(wakes(b.r.run(1.6))).toHaveLength(type === 'portal' ? wakes(b.r.ev).length : 1);
  });
  /** knights fight on, a curse stays where it is, a dragon in the air does not turn round, and a rune does not ask */
  const GOES_ON: readonly string[] = ['toybox', 'hex', 'roost', 'runes'];
  it.each(MINE)('a jam stops %s, and its clock, and it comes back from it', (type) => {
    const b = board(type, { craft: '5' }); b.r.dummy('mold', 27); b.r.run(1); jamTower(b.w, b.t, 9, 'web'); b.r.run(3); const clock = b.t.actCd, shotT = b.t.t.shotT, m = b.r.dummy('pillbug', 28.5); b.r.run(1); if (!GOES_ON.includes(type)) expect(lost(m)).toBe(0); if (type !== 'runes') expect(b.t.t.shotT).toBe(shotT); expect(b.t.actCd).toBe(clock); b.r.run(12); expect(b.t.t.jam).toBe(''); expect(b.t.actCd).not.toBe(clock);
  });
  it('the same seed gives the same evening, with all of them awake on one road', () => {
    const play = (): string => { const r = house(3); for (let i = 0; i < 900; i++) { if (i % 20 === 0) for (const k of ['beetle', 'moth', 'pillbug', 'bats'] as const) r.spawn(k, 6 + (i % 7), { hp: 6 }); r.sim.step(r.input, []); } finite(r.s); return JSON.stringify([r.s.enemies, r.s.towers, r.s.projectiles, r.s.zones, r.s.gold]); }; const a = play(); expect(a.length).toBeGreaterThan(2000); expect(play()).toBe(a);
  });
  it('a full house and a hundred and fifty monsters cost little', () => {
    const r = house(5), K = ['mold', 'moth', 'beetle', 'bats', 'pillbug'] as const; for (let i = 0; i < 150; i++) { const m = r.dummy(K[i % 5], 18 + (i % 50) * 0.5); m.e.lane = ((i % 7) - 3) * 0.3; } r.run(2); let best = 1e9; for (let i = 0; i < 10; i++) { const t0 = performance.now(); r.run(1); best = Math.min(best, (performance.now() - t0) / 30); } expect(best, 'ms a step in the calmest second').toBeLessThan(6);
  });
  it('a change of host in the middle of an act: nothing breaks, and the clock of the act goes on', () => {
    for (const type of MINE) { const b = board(type, { craft: '4' }); for (let i = 0; i < 6; i++) b.r.dummy('mold', 26 + i); let n = 0; while (!wakes(b.r.sim.step(b.r.input, [])).length && n++ < 300); b.r.run(0.2); const at = b.t.t.act, s = handOver(b.r), t = s.w.towers[0]; expect(t.t.type).toBe(type); expect(t.t.level).toBe(5); expect(t.t.act).toBeCloseTo(at, 2); for (let i = 0; i < 60; i++) s.step(b.r.input, []); finite(s.state); }
  });
});
/** All twelve awake and with both ways, on roads they share. */
function house(seed: number): Rig {
  const plots = [...flat().plots, { x: -8, z: -4, kind: 'std' as const }, { x: 8, z: -4, kind: 'std' as const }, { x: -14, z: -4, kind: 'std' as const }, { x: 14, z: -4, kind: 'std' as const }, { x: 18, z: 4, kind: 'std' as const }], r = new Rig(flat({ plots }), { seed, players: [player({ craft: '5'.repeat(24) })] }); r.s.gold = 1e6; r.s.heroes[0].buy |= 4; r.s.heroes[0].x = -20; r.s.heroes[0].z = 20;
  const at: Record<Mine, number> = { portal: 3, toybox: 0, musicbox: 1, moneybox: 2, wind: 4, hex: 5, runes: 6, roost: 7, orrery: 8, souls: 9, moonwell: 10, pylon: 11 }; MINE.forEach((type, i) => { r.cmd({ t: 'build', plot: at[type], tower: type }); for (let l = 2; l <= 4; l++) r.cmd({ t: 'upgrade', plot: at[type], branch: i % 2 ? 'b' : 'a' }); const t = r.sim.towerAt(at[type])!; t.t.level = 5; t.actCd = 1 + i * 0.3; });
  for (const t of r.sim.w.towers) { t.t.craft = 5; t.st = towerStats(t.t.type, 5, t.t.branch, 5); } r.s.heroes[0].x = -28; r.s.heroes[0].z = 24; return r;
}

describe("Knights' Hall", () => {
  it('three riders, one after the other, against the current: whoever stands on that road is hit by each, and nobody who flies', () => {
    const b = board('toybox'); numb(b.t); const l = [2, 8, 20, 35, 41].map((s) => b.r.dummy('larva', s)), fly = b.r.dummy('moth', 20), { told } = act(b, 0.5); expect(told.x).toBeCloseTo(6, 0); expect(told.x2).toBeCloseTo(-24, 0); b.r.run(2.9); expect(l.map((m) => Math.round(lost(m) / 230))).toEqual([0, 3, 3, 3, 0]); expect(lost(fly)).toBe(0); expect(l[2].e.s).toBeLessThan(20); b.r.run(0.6); expect(b.w.soldiers.filter((s) => s.s.kind === 'rider')).toHaveLength(0);
  });
  it('the signature: each leaves a knight behind, as strong as one of the third level, for ten seconds', () => {
    for (const craft of ['2', '4']) { const b = board('toybox', { craft }); b.r.dummy('larva', 20); act(b, 3.4); const l = b.w.soldiers.filter((s) => s.s.kind === 'tin'); expect(l).toHaveLength(craft === '4' ? 3 : 0); if (craft === '4') { expect(l[0].s.maxHp).toBe(towerStats('toybox', 3).hp); expect(l[0].dmg).toBeCloseTo(towerStats('toybox', 3).dmg, 1); expect(l[0].s.x).toBeLessThan(-20); b.r.run(10); expect(b.w.soldiers.filter((s) => s.s.kind === 'tin')).toHaveLength(0); } }
  });
  it('asks who stands on the stones, not by which road they have come: where two roads run together both are in the way', () => {
    const r = new Rig(flat({ paths: [{ pts: [[-30, 0], [-10, 0], [10, 0], [30, 0]], width: 3 }, { pts: [[-30, 14], [-16, 14], [-14, 0], [10, 0], [30, 0]], width: 3 }] }), { players: [player({ craft: hand('toybox', '1') })] }), t = put(r, 1, 'toybox', 5, 'a'), b: Board = { r, w: r.sim.w, t }, other = 1 - t.rally!.path, p = b.w.paths[other]; numb(t);
    const at = (x: number, z: number): Mob => { const m = b.w.spawn('larva', other, p.nearest(x, z).s, { hp: 1e4, lane: 0, out: true }); m.base = 0; m.ab = 1e9; m.e.shield = 0; return m; }, off = at(-20, 14); if (other === 0) off.e.s = 1; r.run(25); expect(wakes(r.ev), 'nobody where they ride').toHaveLength(0);
    const l = [at(-6, 0), at(-2, 0), at(2, 0)]; for (const m of l) expect(m.path).not.toBe(b.w.paths[t.rally!.path]); act(b, 3.4); for (const m of l) expect(lost(m)).toBeCloseTo(230 * 3, 0);
  });
  it('a knock gives way like every other, but two rides are all anybody is taken back by them', () => { const b = board('toybox'), m = b.r.dummy('larva', 30); numb(b.t); m.e.maxHp = m.e.hp = 1e7; let back = 0, was = m.e.s; b.r.run(90, () => { b.t.soldiers.forEach((s) => { s.s.hp = 0; }); back += Math.max(0, was - m.e.s); was = m.e.s; }); expect(wakes(b.r.ev).length).toBeGreaterThan(3); expect(back).toBeGreaterThan(5); expect(back).toBeLessThan(7.1); });
  it('Shield Wall: each of them is held for a second and a half longer, and hit a little less hard', () => {
    const held = (craft: string): number[] => { const b = board('toybox', { level: 3, craft }); b.r.run(4); const m = b.r.dummy('mold', 30); m.bite = 0; let n = 0, first = 0, second = 0; while (m.grips < 2 && n++ < 1200) { b.r.sim.step(b.r.input, []); if (m.held) { if (m.grips) second++; else first++; } } return [first / 30, second / 30, b.t.soldiers[0].dmg]; };
    const a = held('1'), c = held('2'), d = held('5'); expect(a[0]).toBeCloseTo(4, 0); expect(c[0] - a[0]).toBeCloseTo(1.5, 1); expect(c[1] - a[1]).toBeCloseTo(1.5 * 0.75, 1); expect(c[2] / a[2]).toBeCloseTo(0.85, 2); expect(d[0] - a[0]).toBeCloseTo(1.5, 1); expect(d[2]).toBeCloseTo(a[2], 5);
  });
  it('Outriders: four steps nearer to the gate, but never inside it', () => { const at = (craft: string, plot: number): number => { const b = board('toybox', { level: 1, craft, plot }); b.r.run(4); return b.t.soldiers[1].hx; }; expect(at('1', 1) - at('c', 1)).toBeCloseTo(4, 1); expect(at('1', 1)).toBeCloseTo(0, 0); });
});

describe('Bell Shrine', () => {
  it('the Great Bell: for eight seconds faster than anything else makes a tower, and everybody who hears it stands still', () => {
    const b = board('musicbox', { branch: 'a' }), o = put(b.r, 5, 'watch'), m = b.r.dummy('mold', 30), fly = b.r.dummy('moth', 33), far = b.r.dummy('mold', 3); b.r.run(0.5); const was = o.t.boost; expect(was).toBeGreaterThan(2); expect(was).toBeLessThanOrEqual(2.6); act(b, 0.1); expect(o.t.boost).toBeGreaterThan(3.5); expect(o.t.boost).toBeLessThanOrEqual(4); expect(m.stunT - b.r.s.time).toBeGreaterThan(0.6); expect(fly.stunT).toBeGreaterThan(b.r.s.time); expect(far.stunT).toBeLessThan(b.r.s.time); b.r.run(7.6); expect(o.t.boost).toBeGreaterThan(3.5); b.r.run(0.6); expect(o.t.boost).toBeCloseTo(was, 2);
  });
  it('the signature: whatever is stuck and hears it is free again, and whoever sat on it has to start over', () => {
    for (const craft of ['2', '4']) { const b = board('musicbox', { craft }), o = put(b.r, 5, 'watch'), far = put(b.r, 0, 'watch'); far.t.x = -25; b.r.dummy('mold', 30); b.r.run(0.5); for (const q of [o, far]) jamTower(b.w, q, 30, 'web'); act(b, 0.1); expect(o.t.jam, craft).toBe(craft === '4' ? '' : 'web'); expect(far.t.jam).toBe('web'); }
    const b = board('musicbox', { craft: '4' }), o = put(b.r, 5, 'watch'), m = b.r.dummy('hornet', 30); quiet(o); m.seat = o; m.mode = 'raid'; m.e.act = 'jam'; m.timer = 30; m.e.x = o.t.x; m.e.z = o.t.z; jamTower(b.w, o, 30, 'sting'); act(b, 0.3); expect(o.t.jam).toBe(''); expect(m.seat).toBeNull();
  });
  it('Close Harmony: the two nearest that can make something of it get more, the others a little less', () => {
    const pace = (craft: string): number[] => { const b = board('musicbox', { level: 3, craft }), l = [[5, 'watch'], [6, 'moonwell'], [2, 'watch'], [4, 'thimble']].map(([p, t]) => put(b.r, p as number, t as TowerId)); l[2].t.x = 9; b.r.run(0.2); return l.map((t) => t.t.boost - 1); };
    const a = pace('1'), c = pace('2'), d = pace('5'), R = towerStats('musicbox', 3).rate; expect(a).toEqual([R, R, R, R].map((v) => expect.closeTo(v, 2) as number)); expect([c[0], c[3]]).toEqual([R * 1.3, R * 1.3].map((v) => expect.closeTo(v, 2) as number)); expect(c[2]).toBeCloseTo(R * 0.85, 2); expect(d[2]).toBeCloseTo(R, 2); expect(d[0]).toBeCloseTo(R * 1.3, 2);
  });
  it('Carries Far: two steps further, for a little less', () => { const s = (c: number) => towerStats('musicbox', 3, '', c); expect(s(12).range - s(1).range).toBeCloseTo(2, 5); expect(s(1).rate - s(12).rate).toBeCloseTo(0.04, 5); expect(s(5).rate).toBe(s(1).rate); const b = board('musicbox', { level: 1, craft: 'c' }), o = put(b.r, 2, 'watch'); o.t.x = 9.5; b.r.run(0.2); expect(o.t.boost).toBeGreaterThan(1.2); });
});

describe('Gnome Mine', () => {
  it('they throw it at the largest on the whole island, wherever it is, and eight coins lie there', () => {
    const b = board('moneybox'), stag = b.r.dummy('stag', 6), near = b.r.dummy('mold', 30), by = b.r.dummy('beetle', 7.2); b.w.extraLeft = 25; act(b, 1); expect(lost(stag)).toBeCloseTo(520, 0); expect(lost(by)).toBeCloseTo(520, 0); expect(lost(near)).toBe(0); expect(b.r.s.pickups.reduce((n, p) => n + p.value, 0)).toBe(8); expect(b.w.extraLeft, 'part of what a mine earns').toBe(25);
    const c = board('moneybox'), boss = c.r.dummy('spider', 50); c.r.dummy('stag', 30); act(c, 1); expect(lost(boss)).toBeCloseTo(520 - 0, -1); const d = board('moneybox'), wing = d.r.dummy('wyvern', 20); act(d, 1); expect(lost(wing)).toBeGreaterThan(400);
  });
  it('the signature: one chest in a wave, and it stays until somebody fetches it', () => {
    const b = board('moneybox', { craft: '4' }); b.r.dummy('stag', 50); act(b, 0.1); const chest = (): number => b.r.s.pickups.filter((p) => p.value === 25).length; expect(chest()).toBe(1); b.t.actCd = 0; act(b, 0.1); expect(chest()).toBe(1); clear(b.r); b.r.hold(); b.r.dummy('stag', 50); b.t.actCd = 0; act(b, 0.1); expect(chest()).toBe(2);
  });
  /** what three waves pay, the second of them called early */
  const waves = (craft: string, level = 3, extra?: (r: Rig) => void): number[] => { const b = board('moneybox', { level, craft }); extra?.(b.r); return [0, 1, 2].map((i) => { if (i === 1) b.r.s.stats.early++; const g = b.r.s.gold; clear(b.r); const got = b.r.s.gold - g - only(b.r.ev, 'waveclear').reduce((n, e) => n + e.bonus, 0); b.r.hold(); b.r.run(0.1); return got; }); };
  it('Overtime: more after a wave that was called early, a little less after every other', () => { const I = towerStats('moneybox', 3).income; expect(waves('1')).toEqual([I, I, I]); expect(waves('2')).toEqual([Math.round(I * 0.92), Math.round(I * 1.45), Math.round(I * 0.92)]); });
  it('Deeper and Deeper: less now, more with every wave, and only so much', () => { const I = towerStats('moneybox', 3).income; expect(waves('c')).toEqual([1, 2, 3].map((n) => Math.round(I - 5 + 1.5 * n))); const b = board('moneybox', { level: 3, craft: 'c' }); b.t.store = 40; const g = b.r.s.gold; clear(b.r); expect(b.r.s.gold - g - only(b.r.ev, 'waveclear')[0].bonus).toBe(I - 5 + 18); const d = waves('5'); expect(d[0]).toBe(Math.round(I + 1.5)); expect(d[1]).toBe(Math.round((I + 3) * 1.45)); });
  it('the second mine pays less also for what its way adds, and a stuck one pays like every other', () => { const b = board('moneybox', { level: 3, craft: 'c' }), o = put(b.r, 2, 'moneybox', 2); b.t.store = o.store = 9; jamTower(b.w, b.t, 99, 'web'); const g = b.r.s.gold; clear(b.r); const got = b.r.s.gold - g - only(b.r.ev, 'waveclear')[0].bonus; expect(got).toBe(Math.round(58 - 5 + 15) + Math.round((38 - 5 + 15) * 0.65)); });
});

describe('Wind Shrine', () => {
  const back = (m: Mob, was: number): number => was - m.e.s;
  it('a gust pushes whoever is in the cone back along the road, heavy ones less and bosses hardly, and hits them for little', () => {
    const b = board('wind', { level: 3 }), l = (['mold', 'stag', 'spider', 'mold', 'mold'] as const).map((k, i) => b.r.dummy(k, [30, 30.5, 31, 31.5, 23][i])), was = l.map((m) => m.e.s); b.t.cd = 0; shot(b); b.r.run(1.5); expect(back(l[0], was[0])).toBeCloseTo(3, 1); expect(back(l[1], was[1])).toBeCloseTo(1.2, 1); expect(back(l[2], was[2])).toBeCloseTo(0.36, 1); expect(back(l[4], was[4]), 'out of the cone').toBe(0); expect(lost(l[0])).toBeCloseTo(38, 0);
  });
  it('two of them do not take the same one twice within three seconds', () => {
    const b = board('wind', { level: 3 }), m = b.r.dummy('mold', 30); put(b.r, 4, 'wind', 3); let moves = 0, last = m.gustT, at = 0; const gaps: number[] = []; for (let i = 0; i < 30 * 14; i++) { b.r.sim.step(b.r.input, []); m.e.s = Math.max(m.e.s, 24); if (m.gustT !== last) { if (moves++) gaps.push(b.r.s.time - at); at = b.r.s.time; last = m.gustT; } } expect(moves).toBeGreaterThan(3); expect(Math.min(...gaps)).toBeGreaterThanOrEqual(3 - 0.05);
  });
  it('whatever flies has to walk for a while, and the first flyer is what it turns to', () => {
    const b = board('wind', { level: 3 }), fly = b.r.dummy('moth', 25); b.r.dummy('mold', 36); b.t.cd = 0; expect(b.w.isAir(fly)).toBe(true); shot(b); expect(b.t.t.targetId).toBe(fly.e.id); b.r.run(0.5); expect(fly.e.alt).toBeLessThan(0.4); expect(fly.downT - b.r.s.time).toBeGreaterThan(1.3); expect(fly.downT - b.r.s.time).toBeLessThan(1.6); b.r.run(2.2); expect(b.w.isAir(fly)).toBe(true);
  });
  it('the whirlwind walks up the road and takes each of them once; whoever stands behind where it began is left alone', () => {
    const b = board('wind', { level: 4, branch: 'a' }), l = [32, 28, 24, 22.5].map((s) => b.r.dummy('mold', s)), past = b.r.dummy('mold', 18), fly = b.r.dummy('moth', 27), was = l.map((m) => m.e.s); b.t.cd = 0; shot(b); quiet(b.t); const z = b.w.zones.find((q) => q.z.kind === 'twister')!; expect(z.z.v).toBe(-7); expect(z.z.path, 'it starts under the one that flies').toBe(1); b.r.run(2.5); expect(lost(l[0])).toBe(0); expect(lost(fly)).toBeCloseTo(46, 0); expect(lost(l[2])).toBeCloseTo(46, 0); expect(back(l[2], was[2])).toBeCloseTo(2.8, 1); expect(lost(past)).toBeCloseTo(46, 0); expect(b.w.zones).toHaveLength(0);
  });
  it('the Downdraught: nothing flies near it, for as long as it is near it, and it goes on a little slower', () => {
    const b = board('wind', { level: 4, branch: 'b' }), m = b.r.spawn('moth', 14, { hp: 1e4 }); numb(b.t); let inside = 0, up = 0; b.r.run(30, () => { if (w2(b, m) < b.t.t.range - 0.5 && m.mode !== 'lamp') { inside++; if (b.w.isAir(m)) up++; } }); expect(inside).toBeGreaterThan(200); expect(up / inside).toBeLessThan(0.06); const far = board('wind', { level: 4, branch: 'b' }), q = far.r.dummy('moth', 8); far.r.run(3); expect(far.w.isAir(q)).toBe(true);
    const boss = board('wind', { level: 4, branch: 'b' }), h = boss.r.dummy('hawkmoth', 30); let down = 0; boss.r.run(12, () => { if (!boss.w.isAir(h)) down++; }); expect(down / 30).toBeLessThan(3.2); expect(down / 30).toBeGreaterThan(1.2);
  });
  const w2 = (b: Board, m: Mob): number => Math.hypot(m.e.x - b.t.t.x, m.e.z - b.t.t.z);
  it('the North Wind needs three; it throws all of them back in one go, and bosses only a little; the signature keeps them slow and down', () => {
    for (const craft of ['2', '4']) {
      const b = board('wind', { craft }); numb(b.t); const l = [35, 40, 20].map((s) => b.r.dummy('mold', s)), boss = b.r.dummy('spider', 38), fly = b.r.dummy('moth', 30), was = l.map((m) => m.e.s); act(b, 1.5); l.forEach((m, i) => { expect(back(m, was[i]), craft).toBeCloseTo(6, 1); expect(m.movedT).toBeGreaterThan(b.r.s.time); }); expect(38 - boss.e.s).toBeCloseTo(0.7, 1); expect(lost(l[0])).toBeGreaterThan(280); expect(fly.downT - b.r.s.time).toBeCloseTo(craft === '4' ? 3.5 : 1.5, 0); expect(l[0].slowT > b.r.s.time).toBe(craft === '4'); if (craft === '4') expect(l[0].slow).toBeLessThan(0.7);
    }
  });
  it('At Your Back: whoever stands near it runs faster and may dash again sooner, and two shrines are no better', () => {
    const run = (craft: string, n = 1): number[] => { const b = board('wind', { level: 1, craft }); if (n > 1) put(b.r, 5, 'wind').t.craft = 12; if (n > 1) b.r.sim.towerAt(5)!.t.craft = 2; const h = b.r.s.heroes[0]; h.x = h.px = 0; h.z = h.pz = 8; b.r.run(0.2); return [h.speed, h.dashCdMax]; }; const a = run('1'), c = run('2'), d = run('2', 2); expect(c[0] / a[0]).toBeCloseTo(1.12, 2); expect(c[1] / a[1]).toBeCloseTo(0.75, 2); expect(d[0]).toBeCloseTo(c[0], 5);
  });
  it('Cold Front: slower for two seconds', () => { const b = board('wind', { level: 3, craft: 'c' }), m = b.r.dummy('mold', 30); b.t.cd = 0; shot(b); expect(m.slowT - b.r.s.time).toBeGreaterThan(1.8); expect(m.slow).toBeLessThan(0.9); });
});

describe('Hex Totem', () => {
  it('curses the strongest, a boss before everybody: it takes more from all, and is poisoned', () => {
    const b = board('hex', { level: 3 }); b.t.st = { ...b.t.st, count: 0 }; const weak = b.r.dummy('mold', 30, 500), strong = b.r.dummy('pillbug', 31, 9000); b.t.cd = 0; shot(b); expect(strong.brittle).toBeCloseTo(0.34, 2); expect(strong.brittleT - b.r.s.time).toBeCloseTo(5, 0); expect(weak.brittleT).toBeLessThan(b.r.s.time); quiet(b.t); b.r.run(5.5); expect(lost(strong)).toBeGreaterThan(28 * 4.4); const h = lost(strong); b.r.run(1); expect(lost(strong)).toBe(h);
    const c = board('hex', { level: 3 }); c.r.dummy('pillbug', 31, 90000); const boss = c.r.dummy('spider', 30, 5000); c.t.cd = 0; shot(c); expect(boss.brittle).toBeCloseTo(0.34 * 0.6, 2);
  });
  it('a toad hops, bites nobody and has no armour; then it is itself again, with everything it had, and for a while it stays so', () => {
    const b = board('hex', { level: 1 }), m = b.r.dummy('pillbug', 31); b.r.dummy('stag', 30, 1e7); m.base = 1; m.e.shield = m.e.maxShield = 33; const was = m.armour; b.t.cd = 0; shot(b); expect(m.armour).toBe(0); expect(m.e.shield).toBe(0); b.r.run(0.1); expect(m.e.flags & EF.TOAD).toBeTruthy(); const s0 = m.e.s; b.r.run(1); expect(m.e.s - s0).toBeCloseTo(0.3, 1); expect(lost(m)).toBe(0); b.r.run(1.6); expect(m.armour).toBe(was); expect(m.e.shield).toBe(33); expect(m.e.flags & EF.TOAD).toBeFalsy(); let again = 0; for (let t = 2.7; t < 9; t += 1 / 30) { b.r.sim.step(b.r.input, []); if (!again && m.toadT > b.r.s.time) again = t; } expect(again).toBeGreaterThanOrEqual(2.5 + 4 - 0.1);
  });
  it('the dearest of the small ones, never a crowned one, never one that is too large, and wings fall down', () => {
    const b = board('hex', { level: 1 }), dear = b.r.dummy('pillbug', 31), cheap = b.r.dummy('beetle', 30.5), big = b.r.dummy('mold', 29.5), crowned = b.r.spawn('pillbug', 30, { elite: true, hp: 100 }); crowned.base = 0; b.r.dummy('stag', 30, 1e7); b.t.cd = 0; shot(b); const toads = [dear, cheap, big, crowned].map((m) => m.toadT > b.r.s.time); expect(toads).toEqual([true, false, false, false]);
    const a = board('hex', { level: 4, branch: 'a' }); a.r.dummy('stag', 30, 1e7); const l = (['mold', 'moth', 'hornet', 'beetle', 'beetle'] as const).map((k, i) => a.r.dummy(k, 29 + i * 0.5)); a.t.cd = 0; shot(a); expect(l.filter((m) => m.toadT > a.r.s.time)).toHaveLength(4); a.r.run(1); expect(l[1].e.alt).toBeLessThan(0.3);
  });
  it('the Evil Eye moves on when the cursed one falls, with the time that was left and two seconds more', () => {
    for (const branch of ['a', 'b'] as const) { const b = board('hex', { level: 4, branch }); b.t.st = { ...b.t.st, count: 0 }; const m = b.r.dummy('pillbug', 30, 9000), next = b.r.dummy('mold', 32, 800); b.r.dummy('mold', 38, 5000); b.t.cd = 0; shot(b); quiet(b.t); b.r.run(1); b.w.damage(m, 1e7, 'mech', -1, 99); b.r.run(0.1); expect(next.brittleT > b.r.s.time, branch).toBe(branch === 'b'); if (branch === 'b') expect(next.brittleT - b.r.s.time).toBeCloseTo(5 - 1.1 + 2, 0); }
  });
  it('and however often it moves on, it is over at last: where somebody falls all the time nobody has it for longer, and not everybody has it', () => {
    for (const every of [0.2, 0.7]) { const b = board('hex', { level: 4, branch: 'b' }); b.t.st = { ...b.t.st, count: 0, dps: 0 }; for (let i = 0; i < 6; i++) b.r.dummy('mold', 28 + i); const has = (m: Mob): boolean => m.brittleT > b.r.s.time; let longest = 0, sum = 0, n = 0, t = 0; b.r.run(40, () => {
      const l = b.w.mobs.filter((m) => !m.dead); if ((t += 1 / 30) >= every) { t = 0; const v = l.find(has) ?? l[0]; b.w.damage(v, 1e9, 'mech', -1, 99); b.r.dummy('mold', v.e.s); } const c = l.filter((m) => !m.dead && has(m)); sum += c.length; n++; for (const m of c) longest = Math.max(longest, m.brittleT - b.r.s.time); });
    expect(longest, `one falls every ${every} s`).toBeLessThanOrEqual(8 + 1e-6); expect(sum / n).toBeLessThan(4.2); expect(sum / n).toBeGreaterThan(1.5); }
  });
  it('the Hour of the Toads needs four: the small ones hop and take half as much again, the others are cursed and struck', () => {
    const b = board('hex'); b.t.st = { ...b.t.st, count: 0, dps: 0, brittle: 0 }; const small = [0, 1, 2].map((i) => b.r.dummy('mold', 28 + i)), big = b.r.dummy('stag', 32), { ev } = act(b); for (const m of small) { expect(m.toadT - b.r.s.time).toBeCloseTo(5, 0); expect(m.brittle).toBeCloseTo(0.5, 2); expect(lost(m)).toBe(0); } expect(big.toadT).toBeLessThan(b.r.s.time); expect(big.brittle).toBeCloseTo(0.35, 2); expect(lost(big)).toBeGreaterThan(400); expect(did(ev, 'toad').length).toBeGreaterThanOrEqual(3);
  });
  /** not trolls: where one of those falls, the others get their health back */
  it('the signature: who falls as a toad bursts over the others, a quarter of its health and never more than three hundred', () => {
    for (const [craft, hp, want] of [['2', 400, 0], ['4', 400, 100], ['4', 9000, 300]] as const) { const b = board('hex', { craft }); b.t.st = { ...b.t.st, count: 0, dps: 0, brittle: 0 }; const l = [0, 1, 2].map((i) => b.r.dummy('dustbunny', 28 + i * 2.5)), weak = b.r.dummy('dustbunny', 31, hp); act(b); quiet(b.t); for (const m of l) { m.brittleT = -1; m.e.s = 20; } l[0].e.s = 32; b.r.run(0.1); l[0].brittleT = -1; b.w.damage(weak, 1e7, 'mech', -1, 99); b.r.run(0.1); expect(lost(l[0]), `${craft} ${hp}`).toBeCloseTo(want, -1); expect(lost(l[1])).toBe(0); }
  });
  it('Word Gets Round: those close by get half of it, and lose it again when they leave', () => {
    const b = board('hex', { level: 3, craft: '2' }); b.t.st = { ...b.t.st, count: 0 }; b.r.dummy('pillbug', 30, 9000); const by = b.r.dummy('mold', 31.5, 800), off = b.r.dummy('mold', 34, 800); b.t.cd = 0; shot(b); quiet(b.t); b.r.run(1.1); expect(by.brittleT).toBeGreaterThan(b.r.s.time); expect(by.brittle).toBeCloseTo(0.17, 2); expect(lost(by)).toBeGreaterThan(5); expect(off.brittleT).toBeLessThan(b.r.s.time); by.e.s = 36; b.r.run(1.2); expect(by.brittleT).toBeLessThan(b.r.s.time);
  });
  it('Toad Skins: a coin for everyone who falls as a toad, ten in a wave at most, and only out of the common purse', () => {
    const skins = (craft: string, n: number, purse: number): number => { const b = board('hex', { craft }); b.t.st = { ...b.t.st, count: 0, dps: 0 }; b.w.extraLeft = purse; const l = Array.from({ length: n }, (_, i) => b.r.dummy('beetle', 26 + i * 0.4, 50)); act(b); for (const m of l) b.w.damage(m, 1e6, 'mech', -1, 99); b.r.run(0.3); return b.r.s.pickups.filter((p) => p.kind === 'silver').reduce((q, p) => q + p.value, 0); }; expect(skins('2', 6, 25)).toBe(0); expect(skins('c', 6, 25)).toBe(6); expect(skins('c', 16, 25)).toBe(10); expect(skins('c', 16, 4)).toBe(4);
  });
});

describe('Rune Stones', () => {
  const lie = (b: Board): { x: number; z: number; r: number; p: number; t: number }[] => b.r.s.zones.filter((z) => z.kind === 'rune').map(({ x, z, r, p: q, t }) => ({ x, z, r, p: q, t }));
  it('writes as many as it may, never near the gate or the Hearth, never close to each other, in the calm too, and they are still there after the wave', () => {
    for (const [level, branch] of [[1, ''], [3, ''], [4, 'a'], [4, 'b']] as const) {
      const b = board('runes', { level, branch, plot: 0 }), cap = b.t.st.cap; b.r.run(cap * b.t.st.period + 25); const l = lie(b); expect(l.length).toBeLessThanOrEqual(cap); expect(l.length).toBeGreaterThanOrEqual(Math.min(cap, 2)); for (const q of l) { expect(q.x + 30).toBeGreaterThanOrEqual(3 + 6 - 0.01); expect(q.x).toBeLessThanOrEqual(28); for (const o of l) if (o !== q) expect(Math.hypot(o.x - q.x, o.z - q.z)).toBeGreaterThanOrEqual(1.2 * b.t.st.radius - 0.01); expect(q.p).toBe(branch === 'b' ? 1 : 0); }
      clear(b.r); b.r.run(3); expect(lie(b)).toHaveLength(l.length); b.r.cmd({ t: 'sell', plot: 0 }); b.r.run(0.2); expect(lie(b)).toHaveLength(0);
    }
    const c = board('runes', { level: 1 }); clear(c.r); c.r.run(9); expect(lie(c).length).toBeGreaterThan(2);
  });
  it('goes off under whoever steps on it, over everybody on the ground around, and not for wings or for somebody below the ground', () => {
    const b = board('runes', { level: 1 }); while (!lie(b).length) b.r.run(0.1); quiet(b.t); const q = lie(b)[0], s = q.x + 30, fly = b.r.dummy('moth', s), deep = b.r.dummy('woodworm', s); deep.burrow = 1e9; b.r.run(1.5); expect(lie(b)).toHaveLength(1); const on = b.r.dummy('mold', s + 0.5), near = b.r.dummy('mold', s + 2), off = b.r.dummy('mold', s + 3.5); b.r.run(0.2); expect(lie(b)).toHaveLength(0); expect([on, near, off, fly].map(lost)).toEqual([56, 56, 0, 0].map((v) => expect.closeTo(v, 0) as number));
  });
  it('a fresh one is not live yet', () => { const b = board('runes', { level: 1 }); while (!lie(b).length) b.r.sim.step(b.r.input, []); quiet(b.t); const m = b.r.dummy('mold', lie(b)[0].x + 30); b.r.run(0.6); expect(lost(m)).toBe(0); b.r.run(0.3); expect(lost(m)).toBeGreaterThan(50); });
  it('the Great Rune waits for somebody large, a crowned one, or five at once', () => {
    const go = (kinds: readonly EnemyId[], elite = false): boolean => { const b = board('runes', { level: 4, branch: 'b' }); while (!lie(b).length) b.r.run(0.1); quiet(b.t); b.r.run(1); const s = lie(b)[0].x + 30; kinds.forEach((k, i) => { const m = b.r.spawn(k, s + 0.3 * i, { elite, hp: 1000 }); m.base = 0; }); b.r.run(0.3); return lie(b).length === 0; };
    expect(go(['mold'])).toBe(false); expect(go(['mold', 'mold', 'mold', 'mold'])).toBe(false); expect(go(['mold', 'mold', 'mold', 'mold', 'mold'])).toBe(true); expect(go(['stag'])).toBe(true); expect(go(['beetle'], true)).toBe(true);
  });
  it('no more than eighteen on the island: those that were built first wait', () => {
    const b = board('runes', { level: 4, branch: 'a', plot: 1 }), l = [b.t, put(b.r, 2, 'runes', 4, 'a'), put(b.r, 0, 'runes', 4, 'a')]; b.r.run(70); expect(lie(b).length).toBeLessThanOrEqual(18); const of = (t: TowerX): number => b.r.s.zones.filter((z) => z.kind === 'rune' && z.owner === 100 + t.t.id).length; for (const z of b.w.zones) if (z.z.kind === 'rune' && z.z.owner === 100 + l[0].t.id) z.z.dur = 0; b.r.run(60); expect(of(l[0])).toBe(0); expect(of(l[1]) + of(l[2])).toBeGreaterThan(10);
  });
  it('First Page: as near to the gate as it reaches; Old Writing: harder after ten seconds', () => {
    const b = board('runes', { level: 1, craft: 'c' }); while (!lie(b).length) b.r.run(0.1); const edge = -Math.sqrt(81 - 16); expect(lie(b)[0].x).toBeLessThan(edge + 1.2); expect(lie(b)[0].x).toBeGreaterThanOrEqual(edge - 0.01);
    const hit = (craft: string, age: number): number => { const q = board('runes', { level: 1, craft }); while (!lie(q).length) q.r.run(0.1); quiet(q.t); q.r.run(age); const m = q.r.dummy('mold', lie(q)[0].x + 30); q.r.run(0.2); return lost(m); }; expect(hit('2', 5)).toBeCloseTo(56, 0); expect(hit('2', 11)).toBeCloseTo(56 * 1.3, 0); expect(hit('1', 11)).toBeCloseTo(56, 0); expect(hit('c', 11)).toBeCloseTo(56 * 0.96, 0);
  });
  it('the Long Sentence: eight words over the fullest fourteen units, and with the signature each of them crackles', () => {
    for (const craft of ['2', '4']) { const b = board('runes', { craft }); numb(b.t); quiet(b.t); for (const z of b.w.zones) z.z.dur = 0; const l = Array.from({ length: 8 }, (_, i) => b.r.dummy('mold', 26 + i * 1.7)), lone = b.r.dummy('mold', 17), fly = b.r.dummy('moth', 30); const { told } = act(b, 1.1, () => quiet(b.t)); expect(Math.hypot(told.x2 - told.x, told.z2 - told.z)).toBeCloseTo(14, 0); for (const m of l) { expect(lost(m)).toBeGreaterThan(355); expect(lost(m) % 360 === 0 || craft === '4').toBe(true); } expect(lost(fly)).toBe(0); expect(lost(lone)).toBe(0); const h = l.map(lost); b.r.run(3.2, () => quiet(b.t)); const more = l.map((m, i) => lost(m) - h[i]); if (craft === '2') expect(Math.max(...more)).toBe(0); else { expect(Math.min(...more)).toBeGreaterThan(25 * 3); expect(Math.max(...more)).toBeLessThanOrEqual(25 * 6 * 3); } }
  });
});

describe('Portal Arch', () => {
  it('sends whoever walks through it back along the same road, in the same lane, once and never again', () => {
    const b = board('portal', { level: 1 }), m = b.r.spawn('beetle', 28, { hp: 1e4, lane: 0.6 }); let from = 0, n = 0, was = m.e.s; const ev = b.r.run(25, () => { if (m.e.s < was - 2) { n++; from = was; expect(m.e.s).toBeCloseTo(was - 20, 0); } was = m.e.s; }); expect(n).toBe(1); expect(from).toBeCloseTo(29.4, 0); const p = did(ev, 'port'); expect(p).toHaveLength(1); expect(p[0].id).toBe(m.e.id); expect(p[0].x - p[0].x2).toBeCloseTo(20, 0); expect(m.e.s).toBeGreaterThan(31); expect(m.movedT).toBeGreaterThan(0);
  });
  it('pays in charges: a large one three, a crowned one two, a boss two and is only pushed; and when it is empty they walk through', () => {
    const cost = (k: EnemyId, elite = false): number[] => { const b = board('portal', { level: 2 }), m = b.r.spawn(k, 30, { elite, hp: 100 }); m.base = 0; b.t.rate = 0; const was = b.t.store || 8; b.r.sim.step(b.r.input, []); return [Math.round(was - b.t.store), Math.round(30 - m.e.s)]; }; expect(cost('beetle')).toEqual([1, 22]); expect(cost('beetle', true)).toEqual([2, 22]); expect(cost('stag')).toEqual([3, 22]); const [c, back] = cost('spider'); expect(c).toBe(2); expect(back).toBeLessThanOrEqual(2);
    const b = board('portal', { level: 1 }), l = Array.from({ length: 9 }, (_, i) => b.r.dummy('beetle', 29.8 + i * 0.05)); b.r.run(0.1); expect(l.filter((m) => m.e.s < 20)).toHaveLength(5); b.r.run(2.7); expect(l.filter((m) => m.e.s < 20)).toHaveLength(6); expect(b.t.t.ramp).toBeLessThan(0.1);
  });
  it('not a thief on the way out, not wings, not those below the ground; nobody nearer to the gate than five', () => {
    const b = board('portal', { level: 4, branch: 'a' }), thief = b.r.dummy('earwig', 30), fly = b.r.dummy('moth', 30), deep = b.r.dummy('woodworm', 30), m = b.r.dummy('beetle', 30); thief.mode = 'flee'; thief.bag = 9; deep.burrow = 1e9; b.r.run(0.3); expect(Math.abs(thief.e.s - 30)).toBeLessThan(2); expect(fly.e.s).toBeCloseTo(30, 1); expect(deep.e.s).toBeCloseTo(30, 1); expect(m.e.s).toBeCloseTo(8, 1);
  });
  it('the Cold Between: they come out frozen, and it hurts; no harm in the other one', () => { for (const branch of ['a', 'b'] as const) { const b = board('portal', { level: 4, branch }), m = b.r.dummy('pillbug', 30); m.armour = 0; b.r.run(0.1); expect(lost(m)).toBeCloseTo(branch === 'b' ? 90 : 0, 0); expect(m.freezeT > b.r.s.time).toBe(branch === 'b'); } });
  it('the act: twenty under two awakened arches, nobody through twice, never more than eight at a time, nobody of the bosses', () => {
    const plots = [...flat().plots, { x: 6, z: 0, kind: 'path' as const }], r = new Rig(flat({ plots }), { players: [player({ craft: hand('portal', '1') }), player({ playerId: 'q', craft: hand('portal', '1') })], n: 2 }), a = put(r, 3, 'portal', 5, 'a'), c = put(r, 7, 'portal', 4, 'a'); c.t.level = 5; c.st = towerStats('portal', 5, 'a'); for (const t of [a, c]) { t.actCd = 3; }
    const l = Array.from({ length: 20 }, (_, i) => r.dummy('mold', 26 + i * 0.6)), boss = r.dummy('spider', 33), hit = new Map<number, number>(); let most = 0; for (let i = 0; i < 30 * 60; i++) { a.store = c.store = 0; const ev = did(r.sim.step(r.input, []), 'port'); most = Math.max(most, ev.length); for (const e of ev) hit.set(e.id, (hit.get(e.id) ?? 0) + 1); for (const m of l) if (m.e.s < 15) { m.e.s = 27 + (m.e.id % 7); } } expect(hit.size).toBeGreaterThanOrEqual(16); expect(Math.max(...hit.values())).toBe(1); expect(most).toBe(8); expect(hit.has(boss.e.id)).toBe(false); expect(lost(l[0])).toBeCloseTo(260, 0);
    r.s.wave++; r.run(30, () => { a.store = c.store = 0; }); for (const m of l) expect(m.e.s).toBeGreaterThan(5);
  });
  it('the act takes no charges, lets them out between six and nine from the gate, and they walk slowly for a while', () => { const b = board('portal'), l = Array.from({ length: 6 }, (_, i) => b.r.dummy('mold', 31 + i)); const { ev } = act(b); expect(did(ev, 'port')).toHaveLength(6); expect(b.t.store).toBe(14); for (const m of l) { expect(m.e.s).toBeGreaterThanOrEqual(3 + 6 - 0.1); expect(m.e.s).toBeLessThanOrEqual(3 + 9 + 0.1); expect(m.slowT - b.r.s.time).toBeCloseTo(3, 0); } });
  it('the signature: by its charges twice, the second time half as far, and then no more; the act does not count for it', () => {
    for (const craft of ['2', '4']) { const b = board('portal', { craft }), m = b.r.dummy('beetle', 50); quietAct(b.t); const jumps: number[] = []; for (let i = 0; i < 4; i++) { m.movedT = -1; m.e.s = 30; b.r.run(0.1); jumps.push(Math.round(30 - m.e.s)); } expect(jumps, craft).toEqual(craft === '4' ? [22, 20, 0, 0] : [22, 0, 0, 0]); }
  });
  const quietAct = (t: TowerX): void => { t.actCd = 1e9; };
  it('Bad Landing, and Toll: up to twelve in a wave, out of the common purse', () => {
    const b = board('portal', { level: 1, craft: '2' }), m = b.r.dummy('beetle', 30); b.r.run(0.1); expect(m.slowT - b.r.s.time).toBeCloseTo(3, 0);
    for (const [purse, want] of [[25, 12], [5, 5]] as const) { const c = board('portal', { level: 4, branch: 'a', craft: 'c' }); c.w.extraLeft = purse; for (let i = 0; i < 20; i++) c.r.dummy('beetle', 30); c.r.run(0.1, () => { c.t.store = 14; }); c.r.run(0.5); expect(c.r.s.pickups.filter((p) => p.kind === 'silver').reduce((n, p) => n + p.value, 0)).toBe(want); }
  });
  it('an element it has borrowed marks whoever goes through', () => { const b = board('portal', { level: 1 }), p = put(b.r, 1, 'pylon'); p.t.mode = 2; b.r.run(1.2); const m = b.r.dummy('beetle', 30); b.r.run(0.1); expect(m.e.s).toBeLessThan(12); expect(m.e.mark).toBe(3); });
});

describe('Dragon Roost', () => {
  const drakes = (b: Board): number => b.w.zones.filter((z) => z.z.kind === 'drake').length;
  it('flies out over the longest queue, against the traffic, and burns everybody it passes once, on the ground and as high as it reaches', () => {
    const b = board('roost', { level: 3 }), l = [24, 27, 30, 33].map((s) => b.r.dummy('silverfish', s)), fly = b.r.dummy('moth', 30), lone = b.r.dummy('silverfish', 45); b.t.cd = 0; shot(b); quiet(b.t); expect(b.t.t.targetId).toBe(l[3].e.id); b.r.run(0.55); expect(l.map((m) => lost(m) > 0)).toEqual([false, false, false, true]); b.r.run(2); for (const m of l) { expect(lost(m)).toBeGreaterThanOrEqual(112 - 0.1); expect(lost(m)).toBeLessThan(112 * 1.2); } expect(lost(lone)).toBe(0); expect(lost(fly)).toBeGreaterThanOrEqual(112 - 0.1); b.r.run(3); const h = l.map(lost); expect(h[0]).toBeCloseTo(112 * 1.18, -1); b.r.run(2); expect(l.map(lost)).toEqual(h); expect(drakes(b)).toBe(0);
  });
  it('what it sets alight burns with what the sheet says, whatever else burns there, and does not make the fire of others any hotter either', () => {
    /** what one pass does to one of them, beside what somebody else's fire does by itself */
    const pass = (o: Want, spark: number): number => { const b = board('roost', o), m = b.r.dummy('dustling', 30), q = b.r.dummy('dustling', 57); m.armour = q.armour = 0; b.t.actCd = 1e9; b.t.cd = 0; shot(b); quiet(b.t); b.r.run(14, () => { if (spark && b.r.s.tick % 8 === 0) for (const k of [m, q]) { b.w.burn(k, spark, 0.6, -1); k.burnN = Math.min(k.burnN, 3); } }); expect(lost(q), 'fire, and slimes are too wet to burn').toBeCloseTo(spark ? spark * 3 * 14 * 0.7 : 0, -1); return lost(m) - lost(q); };
    const sheet = (o: Want): number => { const st = towerStats('roost', o.level!, o.branch, o.craft === 'c' ? 12 : Number(o.craft ?? 1)), hot = o.craft === 'c' || o.craft === '5'; return st.dmg * (o.craft === 'c' ? 0.85 : 1) + st.dmg * 0.06 * (hot ? 2.5 * 4.5 : 3) + (st.dps ?? 0) * 3.8; };
    const k = pass({ level: 3 }, 0) / sheet({ level: 3 }); for (const o of [{ level: 3 }, { level: 3, craft: 'c' }, { level: 4, branch: 'a' }, { level: 4, branch: 'a', craft: 'c' }, { level: 5, branch: 'a', craft: '5' }, { level: 5, branch: 'b', craft: '5' }] as const) { const why = JSON.stringify(o), clean = pass(o, 0); expect(clean / sheet(o) / k, why).toBeGreaterThan(0.95); expect(clean / sheet(o) / k, why).toBeLessThan(1.05); expect(pass(o, 1) / clean, `${why}, and a spark besides`).toBeCloseTo(1, 1); }
  });
  it('of two dragon fires on one of them the hotter one goes on, and none of what the other had left is lost or doubled', () => {
    const b = board('roost', { level: 5, branch: 'b' }), m = b.r.dummy('dustling', 30), only1 = b.r.dummy('dustling', 50); m.armour = only1.armour = 0; b.t.cd = 1e9; act(b, 0); const mother = b.w.zones.find((z) => z.z.p === 1)!; expect(mother).toBeDefined(); b.r.run(1.5); b.t.cd = 0; shot(b); quiet(b.t); b.r.run(9); const extra = lost(m) - lost(only1), st = towerStats('roost', 5, 'b', 1).dmg, k = lost(only1) / (620 + 30 * 3); expect(extra / k / st).toBeGreaterThan(1.03); expect(extra / k / st, 'its blow, and the second in which only its own fire burns').toBeLessThan(1.09);
  });
  it('the fire goes on when the nest has been sold, and one sees that something burns', () => { const b = board('roost', { level: 4, branch: 'a' }), m = b.r.dummy('dustling', 30); b.t.cd = 0; shot(b); quiet(b.t); while (!lost(m)) b.r.sim.step(b.r.input, []); b.r.cmd({ t: 'sell', plot: 1 }); const h = lost(m); b.r.run(1); expect(lost(m)).toBeGreaterThan(h + 15); expect(m.e.flags & EF.BURNING).toBeTruthy(); b.r.run(5); expect(m.e.flags & EF.BURNING).toBeFalsy(); const q = lost(m); b.r.run(1); expect(lost(m)).toBe(q); });
  it('takes a flyway when that one is the fullest', () => { const b = board('roost', { level: 1 }), fly = [26, 28, 30, 32].map((s) => b.r.dummy('moth', s)); b.r.dummy('mold', 30); b.t.cd = 0; shot(b); quiet(b.t); b.r.run(0.6); const z = b.w.zones.find((q) => q.z.kind === 'drake')!; expect(z.z.path).toBe(b.w.paths.length); b.r.run(1.9); expect(fly.every((m) => lost(m) > 40)).toBe(true); });
  it('the Old One leaves a burning road; the sisters take turns', () => {
    const b = board('roost', { level: 4, branch: 'a' }); b.r.dummy('mold', 30); b.r.dummy('mold', 20); b.t.cd = 0; shot(b); quiet(b.t); b.r.run(2.6); expect(b.w.zones.filter((z) => z.z.kind === 'fire').length).toBeGreaterThan(3); const late = b.r.dummy('pillbug', 24); late.armour = 0; b.r.run(1); expect(lost(late)).toBeGreaterThan(12); expect(lost(late)).toBeLessThan(31); b.r.run(4); expect(b.w.zones).toHaveLength(0);
    const c = board('roost', { level: 4, branch: 'b' }); c.r.dummy('mold', 30); const who: number[] = []; c.r.run(10, () => { for (const z of c.w.zones) if (z.z.kind === 'drake' && z.z.t < 0.05 && z.z.p !== who[who.length - 1]) who.push(z.z.p); }); expect(who.length).toBeGreaterThan(3); expect(who.slice(0, 4).sort()).toEqual([0, 0, 2, 2]);
  });
  it('the mother flies the whole of the fullest road, and with the signature the young ones come right after her, twice as far', () => {
    for (const craft of ['2', '4']) { const b = board('roost', { craft, branch: 'b' }); b.t.cd = 1e3; const l = [4, 12, 30, 44, 57].map((s) => b.r.dummy('mold', s)), fly = b.r.dummy('moth', 30), air = b.r.dummy('wyvern', 50); const { told } = act(b, 0.3); expect(told.x).toBeCloseTo(30, 0); expect(told.x2).toBeCloseTo(-27, 0); expect(b.w.zones.find((z) => z.z.p === 1)!.z.v).toBe(-24); b.r.run(2.6); for (const m of [...l, fly, air]) expect(lost(m)).toBeGreaterThan(619); if (craft === '2') expect(b.t.cd).toBeGreaterThan(900); else { expect(b.t.cd).toBeLessThan(3); b.r.run(1); const z = b.w.zones.find((q) => q.z.kind === 'drake')!; expect(z.z.dur * 9).toBeCloseTo(12, 0); } }
  });
  it('Low Pass: wings it passes come down, but not again at once; Hot Temper: burns longer, stings less', () => {
    const b = board('roost', { level: 3, craft: '2' }), m = b.r.dummy('moth', 30); b.t.cd = 0; shot(b); quiet(b.t); b.r.run(1.2); expect(m.downT).toBeGreaterThan(b.r.s.time); b.r.run(2.5); expect(b.w.isAir(m)).toBe(true); b.t.cd = 0; shot(b); quiet(b.t); b.r.run(1.2); expect(b.w.isAir(m)).toBe(true);
    const burn = (craft: string): number[] => { const q = board('roost', { level: 3, craft }), o = q.r.dummy('mold', 30); q.t.cd = 0; shot(q); quiet(q.t); while (!lost(o)) q.r.sim.step(q.r.input, []); const h = lost(o); q.r.run(6); return [h, lost(o) - h]; }; const a = burn('1'), c = burn('c'), d = burn('5'); expect(c[0] / a[0]).toBeCloseTo(0.85, 1); expect(c[1] / a[1]).toBeCloseTo(2.5 * 1.5, 0); expect(d[0]).toBeCloseTo(a[0], -1);
  });
});

describe('Orrery', () => {
  it('hits whoever stands on the ring, no more often than every four tenths of a second, and never whoever stands inside it', () => {
    const b = board('orrery', { level: 3 }), R = b.t.t.range, x = Math.sqrt(R * R - 16), on = b.r.dummy('mold', 30 + x), air = b.r.dummy('moth', 30 - x), inside = b.r.dummy('mold', 30); let last = 0, t0 = -9; const gaps: number[] = []; b.r.run(12, () => { if (lost(on) > last) { last = lost(on); gaps.push(b.r.s.time - t0); t0 = b.r.s.time; } }); expect(lost(on)).toBeGreaterThan(48 * 10); expect(lost(air)).toBeGreaterThan(48 * 10); expect(lost(inside)).toBe(0); expect(Math.min(...gaps)).toBeGreaterThanOrEqual(0.4 - 1e-6);
  });
  it('whoever draws them knows where they are: the same place on both sides of the wire, when a bell is rung, when it is stuck, and for a new host', () => {
    const b = board('orrery', { level: 4, branch: 'b' }); b.r.run(3); let was = moonsOf(b.t.t, b.r.s.time), jump = 0; const look = (): void => { const m = moonsOf(b.t.t, b.r.s.time), d = Math.abs(((m.a - was.a + 3 * Math.PI) % (2 * Math.PI)) - Math.PI); jump = Math.max(jump, d); was = m; }; b.r.run(2, look); put(b.r, 5, 'musicbox', 3); look(); jump = 0; b.r.run(2, look); expect(jump, 'no leap when the pace changes').toBeLessThan(0.2); jamTower(b.w, b.t, 2, 'web'); b.r.run(0.5, look); const stood = moonsOf(b.t.t, b.r.s.time).a; b.r.run(1); expect(Math.abs(moonsOf(b.t.t, b.r.s.time).a - stood), 'they stand still').toBeLessThan(0.02); jump = 0; was = moonsOf(b.t.t, b.r.s.time); b.r.run(2, look); expect(jump).toBeLessThan(0.2);
  });
  it('the Belt goes out and in, and the Comets knock', () => { const b = board('orrery', { level: 4, branch: 'b' }); let lo = 99, hi = 0; b.r.run(10, () => { const r = moonsOf(b.t.t, b.r.s.time).r; lo = Math.min(lo, r); hi = Math.max(hi, r); }); expect(lo).toBeCloseTo(2, 1); expect(hi).toBeCloseTo(6.5, 1); const c = board('orrery', { level: 4, branch: 'a' }), m = c.r.dummy('mold', 30 + Math.sqrt(64 - 16)), s = m.e.s; let most = 0; c.r.run(6, () => { most = Math.max(most, s - m.e.s); }); expect(lost(m)).toBeGreaterThan(170); expect(most).toBeGreaterThan(0.3); });
  it('of all the Comets that hit it, three units are as far as anybody goes back; then they only hurt', () => {
    const b = board('orrery', { level: 4, branch: 'a' }); put(b.r, 5, 'orrery', 4, 'a'); const m = b.r.dummy('mold', 30 + Math.sqrt(64 - 16)); let back = 0, was = m.e.s, hurt = 0; b.r.run(40, () => { if (m.e.s < was) back += was - m.e.s; was = m.e.s; if (b.r.s.time < 20) hurt = lost(m); if (m.e.s < 35) m.e.s = was = 37; }); expect(back).toBeGreaterThan(2.9); expect(back).toBeLessThan(3.1); expect(lost(m)).toBeGreaterThan(hurt + 175 * 5);
  });
  it('All in Line: they stand still, then six fall where it is thickest; and with the signature they hurry for four seconds', () => {
    for (const craft of ['2', '4']) { const b = board('orrery', { craft }); numb(b.t); const l = [40, 40.5, 41].map((s) => b.r.dummy('dustbunny', s)), lone = b.r.dummy('dustbunny', 20); let n = 0; while (!wakes(b.r.sim.step(b.r.input, [])).length && n++ < 600); b.r.run(0.1); const a = moonsOf(b.t.t, b.r.s.time).a; b.r.run(0.3); expect(moonsOf(b.t.t, b.r.s.time).a).toBeCloseTo(a, 2); b.r.run(0.2); const p0 = moonsOf(b.t.t, b.r.s.time).a; b.r.run(0.3); const pace = ((moonsOf(b.t.t, b.r.s.time).a - p0 + 20 * Math.PI) % (2 * Math.PI)) / 0.3; expect(pace).toBeCloseTo((11 / b.t.t.range) * b.t.t.boost * (craft === '4' ? 2 : 1), 1); b.r.run(2.5); for (const m of l) expect(lost(m)).toBeCloseTo(240 * 6, -2); expect(lost(lone)).toBe(0); }
  });
  it('Inner Ring, and Ebb and Flow', () => { for (const craft of ['1', '2', 'c']) { const b = board('orrery', { level: 2, craft }), m = b.r.dummy('mold', 30 + Math.sqrt(5.3 ** 2 - 2.5 ** 2)), near = b.r.dummy('mold', 30); b.t.t.z = 2.5; b.r.run(8); expect(lost(near) > 0, craft).toBe(craft === '2'); let slow = false; b.r.run(3, () => { slow ||= m.slowT > b.r.s.time; }); expect(slow).toBe(craft === 'c'); } });
});

describe('Moonwell', () => {
  it('mends knights and walls every four seconds of a wave, a share of the whole; with the Healing Rain in the calm too', () => {
    for (const branch of ['a', 'b'] as const) { const b = board('moonwell', { level: 4, branch }), wall = put(b.r, 3, 'pins', 2), hall = put(b.r, 5, 'toybox', 1); b.r.run(4); wall.t.hp = 10; const k = hall.soldiers[0]; k.s.hp = 1; let t = 0, was = wall.t.hp; const at: number[] = []; b.r.run(9, () => { t += 1 / 30; if (wall.t.hp > was + 5) at.push(t); was = wall.t.hp; }); expect(at).toHaveLength(2); expect(at[1] - at[0]).toBeCloseTo(4, 1); expect(wall.t.hp - 10).toBeCloseTo(wall.t.maxHp * (branch === 'a' ? 0.14 : 0.24), -1); expect(k.s.hp).toBeGreaterThan(k.s.maxHp * 0.1); expect(did(b.r.ev, 'mend').length).toBe(2); clear(b.r); wall.t.hp = 10; b.r.run(4.3); expect(wall.t.hp > 11, branch).toBe(branch === 'b'); }
  });
  it('the Hearth gets its share after the wave, the second well gives half, the third nothing, and never over full', () => {
    const give = (n: number, lack: number): number => { const b = board('moonwell', { level: 3 }); for (let i = 1; i < n; i++) put(b.r, [5, 6][i - 1], 'moonwell', 3); b.r.s.lampHp = b.r.s.lampMaxHp - lack; const was = b.r.s.lampHp; clear(b.r); return b.r.s.lampHp - was; }; const base = (() => { const r = new Rig(flat(), { seed: 7 }); r.s.lampHp = r.s.lampMaxHp - 30; const was = r.s.lampHp; clear(r); return r.s.lampHp - was; })(); expect(give(1, 30) - base).toBeCloseTo(5, 5); expect(give(2, 30) - base).toBeCloseTo(7.5, 5); expect(give(3, 30) - base).toBeCloseTo(7.5, 5); expect(give(2, 1)).toBeCloseTo(1, 5);
  });
  /** seconds off the dials in two seconds, where he stands */
  const cool = (setup_: (b: Board) => void, z = 8): number => { const b = board('moonwell', { level: 3 }); setup_(b); const h = b.r.s.heroes[0]; h.x = h.px = 0; h.z = h.pz = z; h.aCd = 50; h.aR = 1; b.r.run(2); return 50 - h.aCd; };
  it('dials run faster near it, the better of two wells counts, and not further away', () => { const a = cool(() => { /* one */ }), two = cool((b) => { put(b.r, 5, 'moonwell', 1); put(b.r, 6, 'moonwell', 3); }), off = cool(() => { /* one */ }, 20); expect(off).toBeCloseTo(2, 1); expect(a / off).toBeCloseTo(1.36, 1); expect(two).toBeCloseTo(a, 2); });
  it('the Silver Spring fills the great ability by three tenths more', () => { const fill = (branch: Branch): number => { const b = board('moonwell', { level: 4, branch }), h = b.r.s.heroes[0]; h.x = h.px = 0; h.z = h.pz = 8; h.rR = 1; b.r.run(0.1); const was = h.rCharge; b.r.run(3, () => { h.rCharge += 0.005; }); return h.rCharge - was; }; const a = fill('a'), c = fill('b'); expect(a / c).toBeCloseTo(1.3, 1); });
  it('what is stuck comes loose sooner, whoever sits on it has to go sooner, and it is the strongest well that counts', () => { const free = (branch: Branch, n = 1): number => { const b = board('moonwell', { level: 4, branch }), o = put(b.r, 5, 'watch'); if (n > 1) put(b.r, 6, 'moonwell', 4, branch); b.r.dummy('mold', 30); jamTower(b.w, o, 6, 'web'); let t = 0; while (o.t.jam && t < 9) { b.r.sim.step(b.r.input, []); t += 1 / 30; } return t; }; expect(free('a')).toBeCloseTo(6 / 1.5, 0); expect(free('b')).toBeCloseTo(6 / 2.5, 0); expect(free('b', 2)).toBeCloseTo(free('b'), 1); });
  it('Full Moon: five seconds off for everybody, everything whole, nobody stuck, a little for the Hearth and never more than ten in a wave', () => {
    const r = new Rig(flat(), { players: [player({ craft: hand('moonwell', '2') }), player({ playerId: 'q' })], n: 2 }), t = put(r, 1, 'moonwell', 5, 'a'), wall = put(r, 3, 'pins', 2), o = put(r, 2, 'watch'), b: Board = { r, w: r.sim.w, t }; r.dummy('mold', 5); const q = r.s.heroes[1]; q.x = q.px = 25; q.z = q.pz = 20; q.bCd = 40; q.bR = 1; wall.t.hp = 1; r.s.lampHp = 5; jamTower(r.sim.w, o, 90, 'web'); act(b, 0); expect(wall.t.hp).toBe(wall.t.maxHp); expect(o.t.jam).toBe(''); expect(q.bCd).toBeLessThan(40 - 5); let n = 5, all = r.s.lampHp - 5; expect(all).toBeCloseTo(2, 5); while (n--) { t.actCd = 0; r.s.lampHp = 5; act(b, 0); all += r.s.lampHp - 5; } expect(all).toBeCloseTo(10, 5);
  });
  it('the signature: catches the Hearth on its way down, once in a wave, and gives nothing to one that is low already', () => {
    const b = board('moonwell', { craft: '4' }), s = b.r.s, half = s.lampMaxHp / 2; b.t.actCd = 1e9; b.r.run(0.1); s.lampHp = half - 1; b.r.run(0.1); expect(s.lampHp).toBeCloseTo(half + 4, 5); s.lampHp = 3; b.r.run(1); expect(s.lampHp).toBe(3);
    s.wave++; b.r.run(1); expect(s.lampHp, 'a new wave, and nothing has happened').toBe(3); s.lampHp = half; b.r.run(0.1); s.lampHp = 7; b.r.run(0.1); expect(s.lampHp, 'it has been mended, and falls again').toBeCloseTo(12, 5); const c = board('moonwell', { craft: '2' }); c.t.actCd = 1e9; c.r.run(0.1); c.r.s.lampHp = 3; c.r.run(1); expect(c.r.s.lampHp).toBe(3);
  });
  it('whoever has more than one in store gets every one of them, only sooner: beside a well, and from Full Moon at whatever moment', () => {
    const rests = (well: number, branch: Branch = ''): { got: number; lost: number } => {
      const r = new Rig(flat(), { players: [player({ hero: 'saga', perks: ['crown6'] })] }), h = r.s.heroes[0]; if (well) r.tower(1, 'moonwell', well, branch); r.hold(); h.x = h.px = 0; h.z = h.pz = 8; h.aR = 1; expect(maxCharges(r.sim.w.heroes[0], 'a')).toBe(2); let got = 0, lost = 0, n = 0, cd = 0; r.run(1);
      r.run(90, () => { if (h.aN > n) got++; else if (h.aCd > cd + 1 && cd > 0) lost++; if (h.aN > 1) h.aN = 1; n = h.aN; cd = h.aCd; }); return { got, lost };
    };
    const plain = rests(0); expect(plain.lost).toBe(0); expect(plain.got).toBeGreaterThan(5); for (const [l, br, k] of [[1, '', 1.2], [3, '', 1.36], [4, 'a', 1.6]] as const) { const q = rests(l, br); expect(q.lost, `level ${l}${br}`).toBe(0); expect(q.got / plain.got, `level ${l}${br}`).toBeGreaterThan(k * 0.85); }
    for (const left of [0.02, 0.4, 2.3, 3.77, 4.9]) { const r = new Rig(flat(), { players: [player({ hero: 'saga', perks: ['crown6'], craft: hand('moonwell', '2') })] }), t = put(r, 1, 'moonwell', 5, 'a'), h = r.s.heroes[0]; r.hold(); h.aR = 1; h.aN = 1; h.aCd = left + 0.8; h.aCdMax = 9; t.actCd = 0.01; act({ r, w: r.sim.w, t }, 0.1); expect(h.aN, `${left} s left`).toBe(2); }
  });
  it('Drink Deep: two seconds right beside it, then harder, for eight seconds after he has gone; Moon Path: faster, and hedges grow', () => {
    const b = board('moonwell', { level: 1, craft: '2' }), h = b.r.s.heroes[0], x = b.w.heroes[0]; h.x = h.px = 0; h.z = h.pz = 6.2; const was = x.mul; b.r.run(1.8); expect(x.mul).toBe(was); b.r.run(0.5); expect(x.mul / was).toBeCloseTo(1.15, 5); b.r.run(5); expect(x.mul / was).toBeCloseTo(1.15, 5); h.x = h.px = -20; h.z = h.pz = 18; b.r.run(7.5); expect(x.mul / was).toBeCloseTo(1.15, 5); b.r.run(0.8); expect(x.mul / was).toBeCloseTo(1, 9);
    const speed = (craft: string): number => { const q = board('moonwell', { level: 1, craft }); put(q.r, 5, 'moonwell').t.craft = q.t.t.craft; const o = q.r.s.heroes[0]; o.x = o.px = 0; o.z = o.pz = 8; q.r.run(0.2); return o.speed; }; expect(speed('c') / speed('1')).toBeCloseTo(1.1, 5); const c = board('moonwell', { level: 1, craft: 'c' }), wall = put(c.r, 3, 'pins', 1); clear(c.r); wall.t.hp = 10; c.r.run(5); expect(wall.t.hp - 10).toBeCloseTo(wall.t.maxHp * 0.05, 0);
  });
});

describe('Soul Lantern', () => {
  const fall = (b: Board, k: EnemyId, s: number, elite = false): void => { const m = b.r.spawn(k, s, { elite, hp: 1 }); b.w.damage(m, 1e7, 'mech', -1, 99); };
  /** how many lights come of these, with nobody there to spend them on */
  const lights = (craft: string, list: readonly (readonly [EnemyId, number, boolean?])[]): number => { const b = board('souls', { level: 3, craft }); b.r.run(0.1); const was = b.t.store; for (const [k, s, e] of list) { fall(b, k, s, e); b.r.run(0.1); } b.r.run(1.2); return Math.round((b.t.store - was - (1.2 + 0.1 * list.length) / 2) * 10) / 10; };
  it('a light for everybody who falls near it, more for the large, half a one for brood, and none for those far away', () => { expect(lights('1', [['beetle', 30]])).toBeCloseTo(1, 1); expect(lights('1', [['bats', 30]])).toBeCloseTo(0.5, 1); expect(lights('1', [['stag', 30]])).toBeCloseTo(6, 1); expect(lights('1', [['beetle', 30, true]])).toBeCloseTo(5, 1); expect(lights('1', [['spider', 30]])).toBeCloseTo(20, 1); expect(lights('1', [['beetle', 44]])).toBe(0); expect(lights('1', [['spider', 30], ['spider', 30]])).toBeGreaterThan(28); });
  it('Long Memory, and Heavy Hearts', () => { expect(lights('2', [['beetle', 42.5]])).toBeCloseTo(1, 1); expect(lights('1', [['beetle', 42.5]])).toBe(0); expect(lights('c', [['stag', 30]])).toBeCloseTo(12, 1); const six = Array.from({ length: 6 }, () => ['beetle', 30] as const); expect(lights('c', six)).toBeCloseTo(4, 1); expect(lights('5', six)).toBeCloseTo(6, 1); });
  it('two lanterns: the nearer one gets it; and it is there eight tenths of a second later', () => { const b = board('souls', { level: 1 }), o = put(b.r, 2, 'souls'); b.r.run(0.1); const a0 = b.t.store, o0 = o.store; fall(b, 'stag', 37); b.r.run(0.6); expect(b.t.store - a0).toBeLessThan(1); expect(o.store - o0).toBeLessThan(1); b.r.run(0.4); expect(b.t.store - a0).toBeLessThan(1); expect(o.store - o0).toBeGreaterThan(6); expect(o.t.ramp).toBeCloseTo(o.store, 1); });
  it('one after the other they go to the first; if that one is gone, to the next close by; what is left stays for the next wave', () => {
    const b = board('souls', { level: 3 }); b.t.store = 10; const m = b.r.dummy('mold', 31), by = b.r.dummy('mold', 30); while (!b.r.s.projectiles.length) b.r.sim.step(b.r.input, []); quiet(b.t); expect(b.t.t.targetId).toBe(m.e.id); m.dead = true; m.e.hp = 5; b.r.run(1.2); expect(lost(by)).toBeCloseTo(84, 0); const left = b.t.store; clear(b.r); b.r.run(2); expect(b.t.store).toBeCloseTo(left, 0); expect(b.r.s.projectiles).toHaveLength(0);
  });
  it('sees those who hide', () => { const b = board('souls', { level: 1 }); b.t.store = 5; const m = b.r.dummy('shade', 31); b.r.run(3); expect(lost(m)).toBeGreaterThan(20); });
  it('Ghost Watch: six lights, a ghost who holds them up, five at most and for fourteen seconds', () => { const b = board('souls', { level: 4, branch: 'a' }); b.t.store = 36; const m = b.r.dummy('mold', 31); m.bite = 0; let most = 0; b.r.run(3, () => { most = Math.max(most, b.t.soldiers.filter((s) => s.s.hp > 0).length); }); expect(most).toBe(5); expect(b.t.soldiers[0].s.kind).toBe('ghost'); expect(b.t.store).toBeLessThan(8); b.t.store = 0; b.r.run(4, () => { b.t.store = 0; }); expect(lost(m)).toBeGreaterThan(130); b.r.run(9.5, () => { b.t.store = 0; }); expect(b.w.soldiers.filter((s) => s.s.hp > 0)).toHaveLength(0); });
  it('Fit to Burst: nothing under ten, at ten for a large one, at twenty-four for anybody, and all of it at once', () => {
    const go = (k: EnemyId, n: number): number => { const b = board('souls', { level: 4, branch: 'b' }); b.t.store = n; const m = b.r.dummy(k, 30); b.r.dummy('mold', 31.5); m.armour = 0; b.r.run(1); return lost(m); }; expect(go('mold', 15)).toBe(0); expect(go('stag', 9)).toBe(0); expect(go('stag', 12)).toBeCloseTo(12 * 98 * 0.8, -2); expect(go('mold', 24)).toBeCloseTo(24 * 98 * 0.8, -2);
  });
  it('All Hallows: the eight largest stand still and take more, the lantern is full; and with the signature a light that fells somebody brings two', () => {
    const b = board('souls', { branch: 'a', craft: '2' }), l = Array.from({ length: 10 }, (_, i) => b.r.dummy(i < 8 ? 'mold' : 'beetle', 25 + i)); quiet(b.t); act(b, 0.1, () => quiet(b.t)); expect(l.map((m) => m.stunT > b.r.s.time)).toEqual([...Array.from({ length: 8 }, () => true), false, false]); expect(b.t.store).toBeGreaterThan(20); const h = l.map(lost); b.w.damage(l[0], 100, 'mech', -1, 99); b.w.damage(l[9], 100, 'mech', -1, 99); expect(lost(l[0]) - h[0]).toBeCloseTo(150, 0); expect(lost(l[9]) - h[9]).toBeCloseTo(100, 0);
  });
  it('the signature, in both branches: two lights come back, from Fit to Burst two for the whole of it, and none when nobody falls', () => {
    // a flyer: nobody for a ghost to fight, so the Ghost Watch sends the light itself
    const back = (branch: 'a' | 'b', craft: string, hp: number, n = 1): number => { const q = board('souls', { branch, craft }); q.t.store = branch === 'b' ? 25 : 5; q.t.actCd = 1e9; for (let i = 0; i < n; i++) q.r.dummy('moth', 30 + i * 0.3, hp); while (!q.r.s.projectiles.length) q.r.sim.step(q.r.input, []); expect(q.t.t.branch).toBe(branch); quiet(q.t); q.r.run(0.75); return Math.round((q.t.store % 1) * 10) / 10 + Math.floor(q.t.store); };
    for (const branch of ['a', 'b'] as const) { expect(back(branch, '4', 5) - back(branch, '2', 5), branch).toBeCloseTo(2, 5); expect(back(branch, '4', 1e6) - back(branch, '2', 1e6), branch).toBe(0); } expect(back('b', '4', 5, 6) - back('b', '2', 5, 6)).toBeCloseTo(2, 5);
  });
});

describe('Ley Pylon', () => {
  it('everybody near it reaches further and reacts sooner; the strongest counts; walls and other pylons get nothing of it', () => {
    const b = board('pylon', { level: 3 }), o = put(b.r, 5, 'watch', 1), base = towerStats('watch', 1).range; b.r.run(0.2); expect(o.t.range / base).toBeCloseTo(1.18, 2); expect(o.quick).toBeCloseTo(0.45, 5); const c = put(b.r, 6, 'pylon', 4, 'a'); c.t.x = 2; b.r.run(0.4); expect(o.t.range / base).toBeCloseTo(1.3, 2); const wall = put(b.r, 3, 'pins', 1), own = b.t.t.range; b.r.run(0.3); expect(b.t.t.range).toBe(own); expect(wall.reach).toBe(1); jamTower(b.w, b.t, 9, 'web'); jamTower(b.w, c, 9, 'web'); b.r.run(0.2); expect(o.t.range).toBeCloseTo(base, 1);
  });
  it('the nearest without an element borrow it, as many as the sheet says; another choice works after a second', () => {
    const b = board('pylon', { level: 1 }), near = put(b.r, 5, 'watch'), far = put(b.r, 2, 'thimble'), frost = put(b.r, 6, 'globe'); far.t.x = 6; b.r.run(0.2); expect(near.t.lent).toBe(1); expect(far.t.lent).toBe(0); expect(frost.t.lent).toBe(0); b.t.t.mode = 2; b.r.run(0.8); expect(near.t.lent).toBe(1); b.r.run(0.4); expect(near.t.lent).toBe(3); const m = b.r.dummy('mold', 33); b.r.run(2.5); expect(m.e.mark).toBe(3);
  });
  it('two beside each other: each tower takes that of the nearer one', () => { const b = board('pylon', { level: 1 }), c = put(b.r, 2, 'pylon'), l = put(b.r, 6, 'watch'), o = put(b.r, 5, 'watch'); c.t.x = 6; c.t.mode = 1; b.r.run(1.4); expect(l.t.lent).toBe(1); expect(o.t.lent).toBe(2); });
  it('Surge: they hit a fifth harder', () => { const hit = (branch: Branch): number => { const b = board('pylon', { level: 4, branch }), o = put(b.r, 5, 'watch'), m = b.r.dummy('dustbunny', 33); m.armour = 0; b.t.t.mode = 1; shot({ ...b, t: o }); o.cd = 1e9; b.r.run(1); return lost(m); }; expect(hit('b') / hit('a')).toBeCloseTo(1.2, 1); });
  it('Ley Lines: a line to each of the six nearest, three beats on whoever stands between, and they hit harder for four seconds', () => {
    const b = board('pylon'), o = put(b.r, 4, 'moonwell'), w2 = put(b.r, 2, 'watch'); o.t.x = 0; w2.t.x = 7; w2.cd = 1e9; b.r.run(0.4); const m = b.r.dummy('silverfish', 30), air = b.r.dummy('moth', 30), off = b.r.dummy('silverfish', 32.5); const { ev } = act(b, 0.02); expect(did(ev, 'ley')).toHaveLength(2); expect(w2.hard?.k).toBeCloseTo(0.3, 5); b.r.run(1.7); expect(lost(m)).toBeCloseTo(360, -1); expect(lost(air)).toBeCloseTo(360, -1); expect(lost(off)).toBe(0); expect(m.e.mark).toBe(1); const t0 = w2.hard!.t; expect(t0 - b.r.s.time).toBeLessThan(4);
  });
  it('waits for somebody between them, but not for ever, and not at all when it stands alone', () => { const b = board('pylon'), every = wakeOf('pylon', 'a').every; expect(wakes(b.r.run(every + 8))).toHaveLength(0); put(b.r, 5, 'moonwell'); let t = 0; while (!wakes(b.r.sim.step(b.r.input, [])).length && t < 12) t += 1 / 30; expect(t).toBeLessThan(6.5); expect(t).toBeGreaterThan(4); });
  it('the signature: every other blow with the next element in the row, so that one tower reacts all by itself', () => { const marks = (craft: string): number[] => { const b = board('pylon', { craft }), o = put(b.r, 5, 'watch'); const seen = new Set<number>(); b.r.dummy('mold', 33); b.r.run(6, () => { seen.add(o.t.lent); }); return [...seen].sort(); }; expect(marks('2')).toEqual([1]); expect(marks('4')).toEqual([1, 2]); const b = board('pylon', { craft: '4' }); b.t.t.mode = 3; b.r.run(1.2); const o = put(b.r, 5, 'watch'), seen = new Set<number>(); b.r.dummy('mold', 33); b.r.run(6, () => { seen.add(o.t.lent); }); expect([...seen].sort()).toEqual([1, 4]); });
  it('Long Wire: one more, the nearest outside; Steady Hum: nobody stuck for longer than two and a half seconds', () => {
    const wire = (craft: string): number[] => { const b = board('pylon', { level: 1, craft }), l = [0, 2].map((p) => put(b.r, p, 'watch')); l[1].t.x = 12; b.r.run(0.3); return l.map((o) => o.t.range / towerStats('watch', 1).range); }; expect(wire('1')).toEqual([1, 1].map((v) => expect.closeTo(v, 2) as number)); expect(wire('2')).toEqual([1.1, 1].map((v) => expect.closeTo(v, 2) as number));
    for (const craft of ['1', 'c']) { const b = board('pylon', { level: 1, craft }), o = put(b.r, 5, 'watch'); b.r.dummy('mold', 30); jamTower(b.w, o, 20, 'web'); b.r.run(2.3); expect(o.t.jam).toBe('web'); b.r.run(0.4); expect(o.t.jam, craft).toBe(craft === 'c' ? '' : 'web'); }
  });
  it('bells and wells are heard further too', () => { const b = board('pylon', { level: 4, branch: 'a' }), bell = put(b.r, 2, 'musicbox', 1), o = put(b.r, 0, 'watch'); bell.t.x = 8; const d = bell.t.range; o.t.x = 8 - d - 1; o.t.z = 4; b.r.run(0.5); expect(o.t.boost).toBeGreaterThan(1.1); });
});

describe('somebody else becomes the host', () => {
  /** What the towers have saved up travels as Tower.ramp, and revive gives it back. */
  const moved = (r: Rig): Sim => { const s = handOver(r); for (const x of s.w.towers) x.t.ramp = x.store = s.state.towers.length ? r.s.towers.find((t) => t.plot === x.t.plot)!.ramp : 0; for (let i = 0; i < 6; i++) s.step(r.input, []); return s; };
  it('the lights in the lantern, the charges of the arch and the waves the mine has stood are all still there', () => { const b = board('souls', { level: 3 }); b.t.store = 8; b.r.run(0.1); const arch = put(b.r, 3, 'portal', 2), mine = put(b.r, 2, 'moneybox', 2); b.r.run(0.1); arch.store = 3; mine.store = 4; b.r.run(0.1); const s = moved(b.r), of = (t: TowerId): TowerX => s.w.towers.find((x) => x.t.type === t)!; expect(of('souls').store).toBeCloseTo(8.1, 0); expect(of('portal').store).toBeGreaterThan(2.9); expect(of('portal').store).toBeLessThan(4); expect(of('moneybox').store).toBe(4); });
  it('a mine does not glow with age: its ramp stays as good as nothing', () => { const b = board('moneybox', { level: 2 }); b.t.store = 30; b.r.run(0.1); expect(b.t.t.ramp).toBeGreaterThan(0); expect(b.t.t.ramp).toBeLessThan(0.15); });
  it('as many runes lie there as before, at once, and the moons go on from where they were', () => { const b = board('runes', { level: 3, plot: 0 }), o = put(b.r, 1, 'orrery', 3); b.r.run(25); clear(b.r); b.r.run(0.5); const n = b.r.s.zones.filter((z) => z.kind === 'rune').length; expect(n).toBeGreaterThan(4); const s = moved(b.r); expect(s.state.zones.filter((z) => z.kind === 'rune')).toHaveLength(n); const t = s.w.towers.find((x) => x.t.type === 'orrery')!.t, a = moonsOf(o.t, s.state.time).a; expect(Math.abs(((moonsOf(t, s.state.time).a - a + 3 * Math.PI) % (2 * Math.PI)) - Math.PI)).toBeLessThan(0.1); });
});

describe('nobody is held for ever (the arch awake, the whirlwind and a Rune who writes And Again)', () => {
  interface Hold { arch?: boolean; wind?: number; rune?: boolean; frost?: boolean; guns?: number; hp: number; n: number; kinds: readonly EnemyId[]; also?: readonly (readonly [plot: number, type: TowerId, level: number, branch?: Branch, craft?: number])[] }
  /** Seconds until the last of them has fallen or is at the Hearth, and how many have fallen. Rune does nothing but that one ability, always at the foremost. */
  function wave(o: Hold): { t: number; fell: number } {
    const r = new Rig(flat(), { players: [player({ hero: o.rune ? 'rune' : 'linnea', craft: '4'.repeat(24) })] }), h = r.s.heroes[0]; r.s.gold = 1e6; r.s.lampHp = r.s.lampMaxHp = 1e6; if (o.arch) { const t = r.tower(3, 'portal', 4, 'a'); t.t.level = 5; t.st = towerStats('portal', 5, 'a', 4); } for (let i = 0; i < (o.wind ?? 0); i++) r.tower([4, 5][i], 'wind', 4, 'a'); if (o.frost) r.tower(1, 'globe', 3); for (let i = 0; i < (o.guns ?? 0); i++) r.tower([1, 2, 6, 5, 0][i], 'watch', 3); for (const [p, type, l, br = '', c = 1] of o.also ?? []) { const t = r.tower(p, type, Math.min(l, 4), br); t.t.level = l as 5; t.t.craft = c; t.st = towerStats(type, t.t.level, br, c); } if (o.rune) { h.cR = 3; h.cF = 2; } r.hold(); h.x = h.px = 3; h.z = h.pz = 8;
    const all: Mob[] = [], t0 = r.s.time; let n = 0, fell = 0; for (let i = 0; i < 30 * 400; i++) {
      while (n < o.n && r.s.time - t0 >= n * 0.7) { const m = r.spawn(o.kinds[n % o.kinds.length], 1, { hp: o.hp, lane: ((n % 5) - 2) * 0.3, out: false }); m.bite = 0; all.push(m); n++; } if (o.rune && h.cCd <= 0 && all.length) { const b = all.reduce((p, q) => (q.e.s > p.e.s ? q : p)); h.x = h.px = b.e.x; h.z = h.pz = 6; r.cast('c', b.e.x, b.e.z); }
      r.sim.step(r.input, []); for (let k = all.length - 1; k >= 0; k--) { const m = all[k]; if (!m.dead && m.mode === 'lamp') { m.dead = true; all.splice(k, 1); } else if (m.dead) { all.splice(k, 1); fell++; } } if (n === o.n && !all.length) return { t: r.s.time - t0, fell };
    } return { t: 999, fell };
  }
  it('not even trolls that nothing can kill, with frost on them besides', () => { const c = { hp: 1e4, n: 12, kinds: ['mold'] } as const; expect(wave({ ...c, wind: 1, frost: true }).t, 'a spire and a whirlwind').toBeLessThan(200); expect(wave({ ...c, wind: 2, arch: true, rune: true }).t).toBeLessThan(200); expect(wave({ ...c, wind: 2, arch: true, rune: true, frost: true }).t, 'all of it').toBeLessThan(320); });
  /** the same towers with nobody in the way of the trolls: every knock of theirs is taken out */
  const still = (o: Hold): { t: number; fell: number } => { const was = World.prototype.knock; World.prototype.knock = () => { /* nobody gives way */ }; try { return wave(o); } finally { World.prototype.knock = was; } };
  it('not by Comets either, nor by riders: in the cold, beside a bell, two, three or four of them together', () => {
    const c = { hp: 1e4, n: 10, kinds: ['mold'] } as const, cold = [6, 'globe', 3] as const, bell = [5, 'musicbox', 4, 'a'] as const;
    for (const [why, also] of [['Comets, a spire and a bell', [[1, 'orrery', 4, 'a'], cold, bell]], ['the same with one moon more', [[1, 'orrery', 4, 'a', 2], cold, bell]], ['two Comets and a bell', [[1, 'orrery', 4, 'a'], [6, 'orrery', 4, 'a'], bell]], ['four awake, and twice as fast for a while', [[1, 'orrery', 5, 'a', 4], [2, 'orrery', 5, 'a', 4], [5, 'orrery', 5, 'a', 4], [0, 'orrery', 5, 'a', 4], cold]], ['the cavalry of four halls', [[1, 'toybox', 5, 'a'], [5, 'toybox', 5, 'a'], [4, 'toybox', 5, 'a'], [2, 'toybox', 5, 'a'], cold]], ['riders and Comets', [[1, 'toybox', 5, 'a'], [4, 'orrery', 4, 'a'], cold, bell]]] as const) { const a = still({ ...c, also }), b = wave({ ...c, also }); expect(a.fell + b.fell, why).toBe(0); expect(b.t / a.t, why).toBeLessThan(1.6); }
  });
  it('a wave the towers can take is never more than 1.6 times as long as the same one without them', () => { for (const [kinds, guns, hp] of [[['beetle', 'pillbug'], 3, 1], [['mold'], 5, 1], [['stag', 'beetle'], 5, 1]] as const) { const c = { kinds, guns, hp, n: 24 }, a = wave(c), b = wave({ ...c, arch: true, wind: 1, rune: true }); expect(b.fell, kinds.join()).toBe(24); expect(b.t / a.t, kinds.join()).toBeLessThan(1.6); } });
  it('whom gusts have taken far enough leans into the wind; an ordinary one never notices', () => {
    const b = board('wind', { level: 3 }), m = b.r.dummy('mold', 30); let sum = 0, was = m.e.s; const pushes: number[] = []; b.r.run(60, () => { if (m.e.s < was) sum += was - m.e.s; else if (sum > 0.05) { pushes.push(sum); sum = 0; } was = m.e.s; if (m.e.s < 26) m.e.s = was = 31; }); expect(pushes.slice(0, 5)).toEqual([3, 3, 3, 3, 3].map((v) => expect.closeTo(v, 1) as number)); expect(pushes.reduce((a, c) => a + c, 0)).toBeGreaterThan(22); expect(pushes.reduce((a, c) => a + c, 0)).toBeLessThan(28); expect(lost(m)).toBeGreaterThan(38 * 14);
  });
});
