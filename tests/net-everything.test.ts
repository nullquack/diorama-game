/**
 * Everything there is, once, through a host and a guest: all forty abilities in every form by both of them, every tower in both branches from the first level to the great moment, and every kind of monster, ordinary and crowned.
 * Whatever a new rule puts into the state has to survive the line: no step may throw, no number may be NaN, the host's own check of its encoding stays silent, and when the clock stands still both sides say the same, field by field of net/schema.ts.
 */
import { describe, expect, it, vi } from 'vitest';
import { ABILITIES, abilityOf } from '@/content/heroes';
import { shapeOf } from '@/content/shapes';
import { TOWERS } from '@/content/towers';
import { Rng } from '@/core/rng';
import type { LevelDef } from '@/levels/types';
import { NetClientSession } from '@/net/client';
import { ManualClock } from '@/net/clock';
import { isCosmetic } from '@/net/codec';
import { NetHostSession } from '@/net/host';
import { ANG, pack, TABLES } from '@/net/schema';
import { LoopNet } from '@/net/transport-loop';
import { maxCharges } from '@/sim/cast';
import { player } from '@/sim/setup';
import { ENEMY_IDS, HERO_IDS, SLOTS, TOWER_IDS, type Branch, type Command, type GameState, type HeroId, type MoveInput, type RunSetup, type SimEvent, type TowerId } from '@/sim/types';
import { finite, flat } from './sim-util';

/** What a guest reckons for his own figure runs ahead of the host by the line, a fifth of a second or so: how far that may be, in the field's own measure. Glo on his way home flies thirteen units a second. */
const AHEAD: Readonly<Record<string, number>> = { stillT: 0.5, againT: 0.5, dashCd: 0.5, aCd: 0.5, bCd: 0.5, cCd: 0.5, petX: 3, petZ: 3, petDir: 7, aim: 0.03 };
const LINE = { latency: 50, jitter: 25, loss: 0.04 }, still: MoveInput = { mx: 0, mz: 0, pour: false, focus: 0 };
interface Pair { host: NetHostSession; guest: NetClientSession; s: GameState; seen: { host: SimEvent[]; guest: SimEvent[] }; run(sec: number, each?: () => void): void; say(slot: number, c: Command): void; same(what: string): void; quiet(): void }

async function pair(heroes: HeroId[], def: LevelDef, seed = 5): Promise<Pair> {
  const clock = new ManualClock(), rng = new Rng(seed), net = new LoopNet(clock, () => rng.next(), LINE), setup: RunSetup = { levelId: 'testbed', mode: 'campaign', difficulty: 'proper', seed, mutators: [], players: heroes.map((hero, i) => player({ playerId: `p${i}`, name: `P${i}`, hero, color: i, craft: '1'.repeat(24) })) };
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {}), fail = vi.spyOn(console, 'error').mockImplementation(() => {}), host = new NetHostSession(setup, def, 0, { clock, selfCheck: true }), guest = new NetClientSession(setup, def, 1, { clock });
  const room = await net.transport().listen(); room.onLink = (l) => { l.onMessage = (lane, d) => { if (lane === 'fast') expect(host.receive('g', d)).toBe(true); }; host.attach('g', l, 1); };
  const p = net.transport().connect(room.code); clock.advance(1000); const l = await p; l.onMessage = (_, d) => { expect(guest.receive(d)).toBe(true); }; guest.setLink(l);
  const seen = { host: [] as SimEvent[], guest: [] as SimEvent[] }, s = host.state, keep = (e: SimEvent): boolean => !isCosmetic(e) && e.e !== 'dash' && e.e !== 'cast';
  const run = (sec: number, each?: () => void): void => { for (let i = 0; i < sec * 60; i++) { clock.advance(1000 / 60); each?.(); host.update(1 / 60); guest.update(1 / 60); seen.host.push(...host.drainEvents().filter(keep)); seen.guest.push(...guest.drainEvents().filter(keep)); } };
  const g: Pair = { host, guest, s, seen, run, say: (slot, c) => (slot ? guest : host).send(slot, c),
    same(what) {
      finite(s, what); host.setInput(0, still); guest.setInput(1, still); run(0.5); host.paused = true; run(1.5); const c = guest.state; expect(c.tick, what).toBe(s.tick);
      for (const T of TABLES) {
        const a = (s as unknown as Record<string, Record<string, unknown>[]>)[T.key], b = (c as unknown as Record<string, Record<string, unknown>[]>)[T.key]; expect(b.map((o) => o.id), `${what}: ${T.key}`).toEqual(a.map((o) => o.id));
        a.forEach((o, i) => { const p = pack(T, o, undefined, true).q, q = pack(T, b[i], undefined, true).q, off: string[] = []; T.fields.forEach((f, k) => { const d = Math.abs(p[k] - q[k]), turn = f.t === 'a' ? Math.min(d, ANG - d) : d; const own = T.key === 'heroes' && i === 1 ? AHEAD[f.k] : undefined; if (turn > (own !== undefined ? own * (f.t === 'a' ? ANG / 6.2832 : f.m) : f.t === 'q' || f.t === 'a' || f.t === 't' ? 2 : 0)) off.push(`${f.k} ${String(o[f.k])} / ${String(b[i][f.k])}`); }); expect(off, `${what}: ${T.key} ${String(o.type ?? o.kind ?? o.hero ?? '')} ${i}`).toEqual([]); });
      }
      expect([c.phase, c.wave, c.plots.map((q) => q.want ?? ''), c.heroes.map((h) => h.woke), c.stats.kills], what).toEqual([s.phase, s.wave, s.plots.map((q) => q.want ?? ''), s.heroes.map((h) => h.woke), s.stats.kills]); expect(c.gold, what).toBeCloseTo(s.gold, 1); expect(c.lampHp, what).toBeCloseTo(s.lampHp, 1);
      expect(seen.guest.map((e) => e.e), `${what}: what happened`).toEqual(seen.host.map((e) => e.e)); seen.host.length = seen.guest.length = 0; host.paused = false; run(0.3);
    },
    quiet() { expect(warn.mock.calls.map((q) => q.join(' '))).toEqual([]); expect(fail.mock.calls.map((q) => q.join(' '))).toEqual([]); warn.mockRestore(); fail.mockRestore(); } };
  run(0.6); host.begin(); run(0.6); hold(host); run(0.3); return g;
}
/** a wave that never ends by itself */
function hold(host: NetHostSession): void { const q = host.sim as unknown as { queue: unknown[]; waited: number[] }; q.waited = host.state.mechs.map(() => 0); host.state.phase = 'wave'; host.state.buildT = 0; q.queue = [{ t: 1e9, enemy: 'beetle', path: 0, hp: 1, elite: false }]; }
const clear = (g: Pair): void => { for (const m of g.host.sim.w.mobs) m.dead = true; g.s.lampHp = g.s.lampMaxHp; };
/** two roads of monsters that stay long enough to have something done to them, one of them in the air */
function crowd(g: Pair, n = 8): void { const w = g.host.sim.w; for (let i = 0; i < n; i++) { const m = w.spawn(i % 4 === 3 ? 'moth' : i % 4 === 2 ? 'pillbug' : 'beetle', 0, 24 + i * 1.6, { out: true, elite: i === 1 }); m.e.hp = m.e.maxHp = 260; } }

describe('everything there is, through host and guest', { timeout: 900000 }, () => {
  for (let k = 0; k < 5; k++) { const two: HeroId[] = [HERO_IDS[k], HERO_IDS[k + 5]]; it(`the abilities of ${two[0]} and ${two[1]}, in every form`, async () => {
    const g = await pair(two, flat()), went = new Map<string, number>(), { s, host } = g; let tower = false;
    for (const [form, rank] of [[0, 1], [1, 2], [2, 3], [1, 4], [2, 4]] as const) for (const slot of SLOTS) {
      clear(g); crowd(g); if (!tower) { tower = true; s.gold = 1e5; g.say(0, { t: 'build', plot: 1, tower: 'watch' }); g.say(0, { t: 'build', plot: 2, tower: 'thimble' }); }
      s.heroes.forEach((h, i) => { Object.assign(h, { aR: rank, bR: rank, cR: rank, rR: Math.min(3, rank), aF: form, bF: form, cF: form, rF: form, rCharge: 1, aCd: 0, bCd: 0, cCd: 0 }); h.x = h.px = -6 + i * 4; h.z = h.pz = 5; h.again = h.againT = 0; h.over = false; for (const k of ['a', 'b', 'c'] as const) { const n = maxCharges(host.sim.w.heroes[i], k); h[`${k}N`] = n > 1 ? n : 0; } }); g.run(0.5);
      const at = (i: number): { x: number; z: number } => { const e = s.enemies[i], t = s.towers[0]; return shapeOf(abilityOf(two[i & 1], slot).id, form, rank).shape === 'tower' ? { x: t.x, z: t.z } : e ? { x: e.x, z: e.z } : { x: 0, z: 0 }; }, before = host.sim.w.heroes.map((x) => x.casts.reduce((a, b) => a + b, 0));
      for (const i of [0, 1]) g.say(i, { t: 'cast', slot, ...at(2 + i) }); g.run(1.2, () => { host.setInput(0, { ...still, atk: 1, aim: 0.4 }); g.guest.setInput(1, { ...still, mx: 0.6, atk: 1, aim: -0.4 }); });
      for (const i of [0, 1]) if (s.heroes[i].again) g.say(i, { t: 'cast', slot, ...at(4) }); g.run(1.6); host.sim.w.heroes.forEach((x, i) => { if (x.casts.reduce((a, b) => a + b, 0) > before[i]) { const id = abilityOf(two[i], slot).id; went.set(id, (went.get(id) ?? 0) + 1); } });
      g.same(`${two.join(' and ')}, ${slot}, form ${form}, rank ${rank}`);
    }
    for (const h of two) for (const slot of SLOTS) expect(went.get(abilityOf(h, slot).id) ?? 0, `${abilityOf(h, slot).id} went off in every form`).toBe(5); g.quiet();
  }); }
  it('there are forty of them', () => { expect(Object.keys(ABILITIES).length).toBe(40); expect(HERO_IDS.flatMap((h) => SLOTS.map((k) => abilityOf(h, k).id)).length).toBe(40); });

  for (const branch of ['a', 'b'] as Branch[]) for (let k = 0; k < 4; k++) { const six = TOWER_IDS.slice(k * 6, k * 6 + 6); it(`${six.join(', ')}: branch ${branch}, from the first stone to the great moment`, async () => {
    const g = await pair(['linnea', 'tora'], flat({ plots: [...six.map((t, i) => ({ x: -15 + i * 6, z: TOWERS[t].plot === 'path' ? 0 : i % 2 ? 4 : -4, kind: TOWERS[t].plot === 'path' ? 'path' as const : 'std' as const })), { x: 24, z: 6, kind: 'std' as const }] })), { s } = g; s.gold = 1e7;
    const far = (): void => { for (const h of s.heroes) { h.x = h.px = -26; h.z = h.pz = 22; } }; far();
    for (let level = 1; level <= 5; level++) {
      six.forEach((tower: TowerId, plot) => { /* one awake for each player: the one before belongs to nobody now, as if its owner had left */ for (const t of s.towers) if (t.level === 5) t.by = -1; g.say(0, level === 1 ? { t: 'build', plot, tower } : { t: 'upgrade', plot, ...(level === 4 && { branch }) }); g.run(0.05); }); for (const t of s.towers) t.by = 0;
      clear(g); crowd(g, 10); g.run(level === 5 ? 9 : 3, () => { if (s.enemies.length < 6) crowd(g, 6); }); if (level === 5) g.run(6, () => { if (s.enemies.length < 6) crowd(g, 6); }); g.same(`level ${level}`);
    }
    expect(s.towers.map((t) => [t.type, t.level, t.branch])).toEqual(six.map((t) => [t, 5, branch])); g.quiet();
  }); }

  for (let k = 0; k < ENEMY_IDS.length; k += 4) { const few = ENEMY_IDS.slice(k, k + 4); it(`the monsters ${few.join(', ')}, and their crowned ones`, async () => {
    const g = await pair(['saga', 'ravn'], flat()), { s, host } = g; s.gold = 1e5; for (const [plot, tower] of [[0, 'watch'], [3, 'pins'], [1, 'toybox']] as const) g.say(0, { t: 'build', plot, tower }); g.run(0.5);
    for (const type of few) for (const elite of [false, true]) {
      clear(g); for (let i = 0; i < 3; i++) host.sim.w.spawn(type, 0, 14 + i * 3, { out: true, elite }); g.run(7, () => { s.lampHp = s.lampMaxHp; g.guest.setInput(1, { ...still, mx: Math.sin(s.time), atk: 1, aim: 0 }); }); g.same(`${type}${elite ? ' with a crown' : ''}`);
      for (const m of [...host.sim.w.mobs]) host.sim.w.kill(m, 0); g.run(1.5); g.same(`${type} down`);
    }
    g.quiet();
  }); }
});
