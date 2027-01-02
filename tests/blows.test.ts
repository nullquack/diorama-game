/** What the closed files owe everybody: where a blow comes from, in which order an area goes through its list, and what a raised door and a veil mean for shots. The door and the veil are stood in for here, so that only the calls are measured and not who is behind them (sim/monsters has tests of its own). */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '@/sim/world';   // before everything else: a world that is loaded by way of the real monsters would keep them, and the stand-ins would hear nothing
import { order } from '@/sim/elements';
import { Q, type Mob, type TowerX, type World } from '@/sim/world';
import type { TowerId } from '@/sim/types';
import { flat, mech, Rig } from './sim-util';

const seen = vi.hoisted(() => ({ /** every time the door was asked: origin or null */ door: [] as { id: number; from: { x: number; z: number } | null }[], shut: new Set<number>(), veiled: new Set<number>() }));
vi.mock('@/sim/monsters', async (load) => ({
  ...(await load<typeof import('@/sim/monsters')>()), hidden: (_w: World, m: Mob) => seen.veiled.has(m.e.id),
  /** it looks along the road, to +x */ doorMul: (w: World, m: Mob, by: number): number => { const o = w.origin; seen.door.push({ id: m.e.id, from: o.on ? { x: o.x, z: o.z } : null }); const x = o.on ? o.x : by >= 100 ? w.towerOf(by)!.t.x : by >= 0 ? w.heroes[by].h.x : m.e.x; return seen.shut.has(m.e.id) && x > m.e.x ? 0.25 : 1; },
}));

const lost = (m: Mob, f: () => void): number => { const h = m.e.hp; f(); return h - m.e.hp; };
/** a tower at x 10 that does nothing by itself, and a thick one on the road at x 0 */
function scene(type: TowerId = 'watch'): { r: Rig; w: World; t: TowerX; by: number; m: Mob } { const r = new Rig().noHero(), t = r.tower(2, type); t.cd = 1e9; const m = r.dummy('beetle', 30); m.armour = 0; r.run(1 / 30); seen.door.length = 0; return { r, w: r.sim.w, t, by: 100 + t.t.id, m }; }
beforeEach(() => { seen.door.length = 0; seen.shut.clear(); seen.veiled.clear(); });

describe('where a blow comes from', () => {
  it('a bang from its own middle, whoever threw it: behind a door all of it, in front a quarter, and a quarter of the push', () => {
    const { w, m, by } = scene(); seen.shut.add(m.e.id); const hit = (dx: number): number => lost(m, () => w.blast(m.e.x + dx, m.e.z, 2, 100, 'blast', by, { flat: true, knock: 2 }));
    expect(hit(-1)).toBeCloseTo(100, 5); expect(m.kb).toBeCloseTo(2, 5); expect(seen.door.every((q) => q.from!.x === m.e.x - 1)).toBe(true); m.kb = 0; expect(hit(1)).toBeCloseTo(25, 5); expect(m.kb).toBeCloseTo(0.5, 5); expect(w.origin.on).toBe(false);
    expect(lost(m, () => w.mute(() => w.blast(m.e.x + 1, m.e.z, 2, 100, 'blast', by, { flat: true })))).toBeCloseTo(100, 5); expect(lost(m, () => w.damage(m, 100, 'arrow', by))).toBeCloseTo(25, 5);
  });
  it('a stone comes from where it lands', () => {
    const { r, w, m, by } = scene(); seen.shut.add(m.e.id); const at = (dx: number): number => lost(m, () => { let on = false; w.lob('button', by, 10, 3, 4, m.e.x + dx, m.e.z, 0.3, 100, 1.5, 'blast', { onLand: () => { on = w.origin.on; } }); r.run(0.5); expect(on).toBe(true); }); expect(at(-1)).toBeGreaterThan(60); expect(at(1)).toBeLessThan(26);
  });
  it('what one stands in, the thread and the mechanisms come from no side at all', () => {
    const { r, w, m, by } = scene(); seen.shut.add(m.e.id); let end = 0; w.addZone('fire', m.e.x + 1, m.e.z, 2, 1, by, { dps: 40, onEnd: () => { end = lost(m, () => w.blast(m.e.x + 1, m.e.z, 2, 100, 'blast', by, { flat: true })); } });
    expect(lost(m, () => r.run(0.9, () => { m.burnT = -1; }))).toBeGreaterThan(20); expect(seen.door.length).toBe(0); r.run(0.3, () => { m.burnT = -1; }); expect(end).toBeCloseTo(25, 5); expect(w.muted).toBe(false);   // the bang at its end is a blow again
    const o = r.dummy('beetle', 20); m.stitch = o.stitch = 7; m.stitchT = o.stitchT = 1e9; seen.shut.add(o.e.id); seen.door.length = 0; w.damage(m, 50, 'arrow', by); expect(seen.door.map((q) => q.id)).toEqual([m.e.id]);
    const q = new Rig(flat({ mechs: [mech({ warn: 0.1, effect: { burst: 50, dps: 50 } })] })), k = q.dummy('beetle', 30); q.run(0.1); seen.door.length = 0; seen.shut.add(k.e.id); q.cmd({ t: 'mech', index: 0 }); expect(lost(k, () => q.run(2))).toBeGreaterThan(80); expect(seen.door.length).toBe(0);
  });
  it('a tempered blow that jumps on comes from the one it has hit', () => {
    const { r, w, t, m, by } = scene(), o = r.dummy('beetle', 28.5); r.run(1 / 30); seen.door.length = 0; seen.shut.add(o.e.id); t.temper = { n: 1, t: 1e9, mul: 1, form: '', by: 0 }; const got = lost(o, () => w.blow(t, () => w.damage(m, 100, 'arrow', by)));
    expect(seen.door).toEqual([{ id: m.e.id, from: null }, { id: o.e.id, from: { x: m.e.x, z: m.e.z } }]); expect(got).toBeLessThan(20);
  });
});
describe('in which order', () => {
  it('a bang and every beat of a zone go through their list as sim/elements puts it, also when only the tower says what they carry', () => {
    const { r, w, by, m } = scene('globe'), many = [29, 31, 30.5].map((x) => r.dummy('beetle', x)), all = [m, ...many]; r.run(1 / 30); for (const o of all) o.armour = 0; const first = new Set<number>(), real = w.damage.bind(w); w.damage = (o, ...a) => { if (a[1] !== 'react') first.add(o.e.id); return real(o, ...a); };   // a reaction falls a tick after the blow that caused it, and is no part of this one
    /** all but one wear nothing; that one, last in the list, wears another mark and has most health */ const dress = (): number[] => { const l = [...w.query(m.e.x, m.e.z, 3, Q.zones)], big = l[l.length - 1]; for (const o of l) { o.e.mark = 0; o.reactT = -9; o.e.hp = 1000; } big.e.mark = 1; big.markT = 1e9; big.e.hp = 5000; w.towerOf(by)!.reactT = -9; return order(w, l, -1, by).map((o) => o.e.id); };
    const a = dress(); w.blast(m.e.x, m.e.z, 3, 1, 'blast', by); expect(a.length).toBe(4); expect([...first]).toEqual(a); w.addZone('fire', m.e.x, m.e.z, 3, 5, by, { dps: 4 }); let beats = 0;
    for (let k = 0; k < 40; k++) { for (const o of all) o.burnT = -1; const b = dress(); first.clear(); r.run(1 / 30); if (first.size) { beats++; expect([...first]).toEqual(b); } } expect(beats).toBeGreaterThan(1);
  });
});
describe('a door and a veil in the way of a shot', () => {
  it('what is caught goes no further, and hardly moves it; what is not goes on', () => {
    const { r, w, m, by } = scene(), back = r.dummy('beetle', 27), shoot = (): [number, number] => { const h = back.e.hp; return [lost(m, () => { w.fire('needle', by, m.e.x + 6, 0.8, 0, m, 24, 50, 'needle', { pierce: 3, reach: 14, knock: 0.4 }); r.run(0.8); }), h - back.e.hp]; };
    const [a, b] = shoot(); expect(a).toBeCloseTo(50, 3); expect(b).toBeGreaterThan(0); seen.shut.add(m.e.id); const [c, d] = shoot(); expect(c).toBeCloseTo(12.5, 3); expect(d).toBe(0); expect(w.shots.length).toBe(0);
  });
  it('a shot that looks for the next one, and a cloud that looks for somebody to follow, do not find who is hidden', () => {
    const { r, w, m, by } = scene(), near = r.spawn('beetle', 32, { lane: 1.4 }), far = r.dummy('beetle', 35); near.base = 0; near.e.hp = near.e.maxHp = 1e6; seen.veiled.add(near.e.id); r.run(1 / 30);
    const shot = (): void => { w.fire('button', by, m.e.x - 5, 0.8, 0, m, 24, 50, 'blast', { bounce: 1 }); r.run(1.2); }; expect(lost(near, () => expect(lost(far, shot)).toBeGreaterThan(0))).toBe(0);
    const z = w.addZone('dust', near.e.x, near.e.z, 1, 2, -1, { chase: 1 }); r.run(0.1); expect(z.prey).not.toBe(near); expect(z.prey).not.toBeNull(); seen.veiled.clear(); z.prey = null; r.run(0.1); expect(z.prey).toBe(near);
  });
});
