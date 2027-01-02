/** Saga (sword) and Rune (ink): what the sheet says is what happens. */
import { describe, expect, it } from 'vitest';
import { CHARM_IDS, CHARMS, charmFits } from '@/content/charms';
import { abilityOf, HEROES, SWING, SWING_HIT } from '@/content/heroes';
import { EF, HF, SLOTS, type HeroId, type SimEvent } from '@/sim/types';
import type { Mob } from '@/sim/world';
import { flat, Rig } from './sim-util';

const lost = (m: Mob): number => m.e.maxHp - m.e.hp;
const at = (hero: HeroId, z: number, x = 0): Rig => { const r = new Rig(flat(), { hero }), h = r.s.heroes[0]; h.x = h.px = x; h.z = h.pz = z; for (const k of SLOTS) h[`${k}R`] = 2; return r; };
const charm = (r: Rig, ...ids: string[]): Rig => { for (const id of ids) r.cmd({ t: 'cheat', what: `charm:${id}` }); return r; };
/** All four learnt so well, in this form (0 = none). */
const learn = (r: Rig, rank: number, form = 0): Rig => { const h = r.s.heroes[0]; for (const k of SLOTS) { h[`${k}R`] = rank; h[`${k}F`] = form; } return r; };
const of = <E extends SimEvent['e']>(ev: SimEvent[], e: E): Extract<SimEvent, { e: E }>[] => ev.filter((q) => q.e === e) as never;

describe('Saga', () => {
  it('strikes left, right, and hard from above; the blow lands a moment after the stroke begins', () => {
    const r = at('saga', 2); const m = r.dummy('beetle', 30); const first = r.run(1 / 30); expect(of(first, 'swing').map((e) => e.step)).toEqual([1]); expect(lost(m)).toBe(0); r.run(SWING_HIT[1] + 0.05); expect(lost(m)).toBeGreaterThan(HEROES.saga.dmg * 0.8);
    const ev = r.run(4); const steps = of(ev, 'swing').map((e) => e.step); expect(steps.slice(0, 5)).toEqual([2, 3, 1, 2, 3]); expect(r.has('shot')).toBe(false); expect(of(ev, 'hit').every((e) => e.src === 'blade')).toBe(true); const hits = of(ev, 'hit').filter((e) => !e.crit).map((e) => e.dmg); expect(Math.max(...hits) / Math.min(...hits)).toBeCloseTo(SWING.chop, 0);
  });
  it('hits everything in front of her and nobody behind; a full turn takes them all', () => {
    const r = at('saga', 0); const front = [31.5, 32.5].map((s) => r.dummy('beetle', s)), back = r.dummy('beetle', 27); r.input[0].focus = front[0].e.id; r.run(2.4); expect(front.every((m) => lost(m) > 0)).toBe(true); expect(lost(back)).toBe(0);
    const q = charm(at('saga', 0), 'fullturn'); const f = q.dummy('beetle', 32), b = q.dummy('beetle', 27.6); q.input[0].focus = f.e.id; q.run(2.4); expect(lost(b)).toBeGreaterThan(0);
  });
  it('the third stroke stuns and pushes, and the chain starts over after a rest', () => {
    const r = at('saga', 2); const m = r.dummy('beetle', 30); let stunned = false; const s0 = m.e.s; r.run(1.6, () => { stunned ||= !!(m.e.flags & EF.STUNNED); }); expect(stunned).toBe(true); expect(m.e.s).toBeLessThan(s0 - 0.5); const h = r.s.heroes[0]; r.sim.w.kill(m, 0); r.run(2); expect(h.step).toBe(0);
  });
  it('jumps for a moth that comes close, and cannot reach one that does not', () => { const r = at('saga', 2); const m = r.dummy('moth', 30); const ev = r.run(1); expect(of(ev, 'swing')[0].up).toBe(true); expect(lost(m)).toBeGreaterThan(0); const q = at('saga', 8); const n = q.dummy('moth', 30); q.run(2); expect(lost(n)).toBe(0); });
  it('Gold Seam: through the line, then the seam bursts', () => {
    const r = at('saga', 0, -3); const l = [28.5, 30, 31.5].map((s) => r.dummy('pillbug', s)); const h = r.s.heroes[0]; r.sim.w.heroes[0].cd = 99; const ev = [...r.q(2, 0), ...r.run(0.4)]; expect(h.x).toBeCloseTo(2, 1); expect(of(ev, 'cast').length).toBe(1); const z = r.s.zones.find((o) => o.kind === 'seam')!; expect(z.r * 2).toBeCloseTo(h.x + 3, 0); expect(z.dir).toBeCloseTo(Math.PI / 2, 1); const cut = l.map(lost); expect(cut.every((v) => v > 0)).toBe(true);
    const later = r.run(0.8); expect(of(later, 'burst').map((e) => e.kind)).toEqual(['seam']); l.forEach((m, i) => expect(lost(m)).toBeGreaterThan(cut[i] * 1.5));
  });
  it('Gold Wire hangs and cuts whoever crosses; Good as New comes back sooner for each one felled', () => {
    const r = charm(at('saga', 3), 'goldwire'); r.q(0, -1); r.run(0.5); r.s.heroes[0].x = 25; const m = r.spawn('beetle', 27, { hp: 100 }); r.run(3); expect(lost(m)).toBeGreaterThan(0); expect(r.s.zones.some((z) => z.kind === 'seam')).toBe(true); r.run(3); expect(r.s.zones.some((z) => z.kind === 'seam')).toBe(false);
    const cd = (id: string): number => { const q = charm(at('saga', 0, -3), id); [28.5, 30, 31.5].forEach((s) => q.dummy('beetle', s, 5)); q.q(0, 0); q.run(1.2); return q.qCd; }; expect(cd('goodasnew')).toBeLessThan(cd('goldwire') - 3 * CHARMS.goodasnew.v.s + 0.2);
  });
  it('Shards: in pieces for a while, everything around suffers, then whole again', () => {
    const go = (...c: string[]): { t: number; r: Rig; m: Mob; far: Mob } => { const r = charm(at('saga', 2), ...c); const m = r.dummy('beetle', 30), far = r.dummy('beetle', 34.6); r.cmd({ t: 'cheat', what: 'ult' }); r.cast('r'); let t = 0; r.run(6, () => { if (r.s.heroes[0].flags & HF.SHARDS) t += 1 / 30; }); expect(of(r.ev, 'burst').map((e) => e.kind)).toEqual(['shards']); return { t, r, m, far }; };
    const a = go(), b = go('dinnerservice'); expect(a.t).toBeCloseTo(abilityOf('saga', 'r').n.dur[1], 0); expect(lost(a.m)).toBeGreaterThan(HEROES.saga.dmg * 8); expect(b.t).toBeGreaterThan(a.t * 1.3); expect(lost(b.far)).toBeGreaterThan(lost(a.far)); const c = go('strongermended'); expect(c.r.s.heroes[0].flags & HF.HASTE).toBeTruthy();
  });
  it('charms that give a bow more arrows give her splinters', () => { const r = charm(at('saga', 2), 'splitquill'); r.dummy('beetle', 30); const far = r.dummy('moth', 36); const ev = r.run(2); expect(of(ev, 'shot').every((e) => e.kind === 'shard')).toBe(true); expect(lost(far)).toBeGreaterThan(0); });
});

describe('Rune', () => {
  it('ink finds its own way, round corners if it must, and does not mind armour', () => {
    const r = at('rune', 5); const m = r.dummy('pillbug', 30); r.run(3); expect(lost(m)).toBeGreaterThan(HEROES.rune.dmg * 2); expect(HEROES.rune.ap).toBeGreaterThan(20);
    const q = at('rune', 5); const n = q.dummy('beetle', 26); q.run(1.2); const p = q.sim.w.fire('ink', 0, 0, 1, 8, n, 16, 10, 'ink', { seek: true }); p.p.vx = 16; p.p.vz = 0; const before = lost(n); q.sim.w.heroes[0].cd = 99; q.run(2); expect(lost(n)).toBeGreaterThan(before);
  });
  it('a drop bursts, leaves ink, and the ink splashes when its wearer falls', () => {
    const r = at('rune', 5); const a = r.dummy('beetle', 30), b = r.dummy('beetle', 31); r.run(1.4); expect(lost(b)).toBeGreaterThan(0); expect(a.e.flags & EF.INKED).toBeTruthy(); expect(b.e.flags & EF.INKED).toBeTruthy(); r.sim.w.heroes[0].cd = 99; r.run(0.5); const c = r.dummy('pillbug', 31.8), b0 = lost(b); r.run(0.1); r.sim.w.kill(a, 0); const ev = r.run(0.3); expect(of(ev, 'burst').map((e) => e.kind)).toEqual(['splash']); expect(lost(b)).toBeGreaterThan(b0); expect(lost(c)).toBeGreaterThan(0); expect(c.e.flags & EF.INKED).toBeTruthy();
  });
  it('Full Stop draws them to its middle, then closes', () => {
    const r = at('rune', 6); r.sim.w.heroes[0].cd = 99; const ahead = r.dummy('beetle', 32.6), behind = r.dummy('beetle', 27.4); const gap = ahead.e.s - behind.e.s; r.q(0, 0); r.run(1.6); expect(ahead.e.s - behind.e.s).toBeLessThan(gap * 0.4); expect(lost(ahead)).toBe(0); const ev = r.run(1); expect(of(ev, 'burst').map((e) => e.kind)).toEqual(['blot']); expect(lost(ahead)).toBeGreaterThan(HEROES.rune.dmg); expect(ahead.e.flags & EF.INKED).toBeTruthy();
    const q = charm(at('rune', 6), 'ellipsis'); q.q(0, 0); q.run(1.3); expect(q.s.zones.filter((z) => z.kind === 'blot').length).toBe(3); const x = charm(at('rune', 6), 'exclamation'); x.sim.w.heroes[0].cd = 99; const m = x.dummy('beetle', 30); x.q(0, 0); x.run(2.4); expect(m.e.flags & EF.STUNNED).toBeTruthy();
  });
  it('The Last Chapter: announced, one after another, where they stand thickest', () => {
    const go = (...c: string[]): SimEvent[] => { const r = charm(at('rune', 12), ...c); [29, 30, 31].forEach((s) => r.dummy('beetle', s)); r.dummy('beetle', 10); r.cmd({ t: 'cheat', what: 'ult' }); return [...r.cast('r'), ...r.run(7)]; };
    const ev = go(), signs = of(ev, 'sign'), landed = of(ev, 'burst').filter((e) => e.kind === 'sign'); expect(signs.length).toBe(abilityOf('rune', 'r').n.n[1]); expect(landed.length).toBe(signs.length); expect(Math.abs(signs[0].x)).toBeLessThan(1.5); expect(signs[signs.length - 1].last).toBe(true); expect(signs.filter((s) => Math.abs(s.x) < 3).length).toBeGreaterThan(4);
    const r = charm(at('rune', 12), 'epilogue'); r.dummy('beetle', 30); r.cmd({ t: 'cheat', what: 'ult' }); r.cast('r'); r.run(3); expect(r.s.zones.some((z) => z.kind === 'ink')).toBe(true);
    const e = charm(at('rune', 12), 'errata'); for (let i = 0; i < 40; i++) { e.dummy('beetle', 12 + i, 60); e.dummy('beetle', 12 + i, 125); e.dummy('beetle', 12 + i, 190); }; e.cmd({ t: 'cheat', what: 'ult' }); expect(of([...e.cast('r'), ...e.run(9)], 'sign').length).toBe(abilityOf('rune', 'r').n.n[1] + CHARMS.errata.v.n);
  });
});

describe('cards they are offered', () => {
  it('leave out what would do nothing', () => {
    const fits = (hero: HeroId): string[] => { const r = at(hero, 2); r.tower(0, 'watch'); return CHARM_IDS.filter((id) => charmFits(id, r.s, 0)); }, saga = fits('saga'), rune = fits('rune');
    for (const id of ['steadyhand', 'indelible']) expect(saga, id).not.toContain(id); for (const id of ['fullturn']) expect(rune, id).not.toContain(id); expect(saga).toContain('fullturn'); for (const id of ['indelible', 'steadyhand']) expect(rune).toContain(id);
  });
  it('and what is about the weapon makes it do more', () => {
    for (const hero of ['saga', 'rune'] as const) { const run = (id: string): number => { const r = at(hero, 2); if (id) charm(r, id); const l = [28.6, 30, 31.4].map((s) => r.dummy('pillbug', s)); r.run(14, () => { for (const m of l) m.kb = 0; }); return l.reduce((a, m) => a + lost(m), 0); }; const none = run('');
      for (const id of ['waxstring', 'brasstip', 'sharpeye', 'splitquill', 'papercrane', ...(hero === 'saga' ? ['fullturn'] : ['steadyhand'])]) expect(run(id), `${hero} ${id}`).toBeGreaterThan(none * 1.02); }
  }, 30000);
});
