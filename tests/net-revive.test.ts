import { describe, expect, it } from 'vitest';
import { Rng } from '@/core/rng';
import { diagnose, kindOf, kindsIn } from '@/net/diagnose';
import { netAdvice } from '@/net/errors';
import { heroesBuilt, TALENTS } from '@/content/heroes';
import { towersBuilt } from '@/content/towers';
import { PERK_IDS } from '@/content/workbench';
import { guard } from '@/net/guard';
import { cleanProfile } from '@/net/names';
import { PROTOCOL } from '@/net/protocol';
import { capture, readCheckpoint, revive } from '@/net/revive';
import { def } from '@/levels/testbed/def';
import { Bot, COMPETENT } from '@/sim/bot';
import { Sim } from '@/sim/sim';
import { makeTower } from '@/sim/towers/core';
import { TOWER_IDS, type Command, type MoveInput, type PlayerSetup, type RunSetup, type TowerId } from '@/sim/types';
import { runSetup } from './net-util';

const wire = (v: unknown): unknown => JSON.parse(JSON.stringify(v));
/** Two bots play until the calm before wave `n`. */
function played(n: number, unlocked = ['watch', 'thimble', 'pins', 'lens'] as const): { sim: Sim; setup: ReturnType<typeof runSetup>; bots: Bot[] } {
  const setup = { ...runSetup(2), unlockedTowers: [...unlocked] }, sim = new Sim(setup, def), bots = [0, 1].map((i) => new Bot(def, i, COMPETENT, 5)); run(sim, bots, (s) => s.state.phase === 'build' && s.state.wave >= n && s.state.buildT < 20 || s.state.phase === 'defeat'); return { sim, setup, bots };
}
function run(sim: Sim, bots: Bot[], until: (s: Sim) => boolean, max = 30 * 900): void {
  for (let k = 0; k < max && !until(sim); k++) { const cmds: { slot: number; cmd: Command }[] = [], input: MoveInput[] = []; bots.forEach((b, i) => { for (const c of b.think(sim.state)) cmds.push({ slot: i, cmd: c }); input[i] = b.input; }); sim.step(input, cmds); }
}

describe('a run that outlives its machine', { timeout: 60000 }, () => {
  it('comes back as it was before the wave, over the wire as well', () => {
    const { sim, setup } = played(7), a = sim.state, c = readCheckpoint(wire(capture(sim, setup)))!, b = revive(c, def).state; expect(a.phase).toBe('build'); expect(a.towers.length).toBeGreaterThan(1);
    for (const k of ['wave', 'waves', 'gold', 'goldEarned', 'lampHp', 'lampMaxHp', 'score', 'stats', 'unlocked', 'day', 'lamp', 'prices', 'mutators', 'seed', 'nextWave', 'time', 'tick'] as const) expect(b[k], k).toEqual(a[k]);
    expect(b.towers.map((t) => [t.id, t.type, t.level, t.branch, t.plot, t.maxHp, t.range, t.kills, t.invested])).toEqual(a.towers.map((t) => [t.id, t.type, t.level, t.branch, t.plot, t.maxHp, t.range, t.kills, t.invested]));
    for (const k of ['hero', 'name', 'charms', 'range', 'shotPeriod', 'aCdMax', 'bCdMax', 'cCdMax', 'dashCdMax', 'aR', 'bR', 'cR', 'rR', 'hand', 'craft', 'dashD', 'rCharge', 'coins', 'state'] as const) expect(b.heroes.map((h) => h[k]), k).toEqual(a.heroes.map((h) => h[k]));
    expect(b.buildT).toBeGreaterThanOrEqual(12);
  });
  it('what the towers have saved up comes along, and is used and not only shown', () => {
    const setup = { ...runSetup(2), unlockedTowers: ['souls', 'runes', 'moneybox', 'orrery', 'watch'] as TowerId[] }, sim = new Sim(setup, def), w = sim.w, std = def.plots.flatMap((p, i) => (p.kind === 'std' ? [i] : [])).slice(0, 5); setup.unlockedTowers.forEach((t, i) => { const x = makeTower(w, std[i], t, 100, 0, 1, 4); x.t.branch = 'a'; }); for (let i = 0; i < 5; i++) sim.step([], []);
    const kept: Partial<Record<TowerId, number>> = { souls: 7, runes: 2, moneybox: 3, orrery: 1 }; for (const x of w.towers) if (kept[x.t.type] !== undefined) x.t.ramp = x.store = kept[x.t.type]!; const b = revive(readCheckpoint(wire(capture(sim, setup)))!, def); expect(b.w.towers.length).toBe(5);
    for (const x of b.w.towers) { const k = kept[x.t.type] ?? 0; expect([x.store, x.t.ramp], x.t.type).toEqual([k, k]); } const wild = wire(capture(sim, setup)) as { state: { towers: { type: string; ramp: unknown }[] } }; for (const t of wild.state.towers) t.ramp = 1e9; expect(Math.max(...revive(readCheckpoint(wild)!, def).w.towers.map((x) => x.store))).toBeLessThanOrEqual(256);
  });
  it('can be played on to the end', () => { const { sim, setup, bots } = played(3), b = revive(readCheckpoint(wire(capture(sim, setup)))!, def), w = b.state.wave; run(b, bots, (s) => s.state.wave >= w + 2 || s.state.phase === 'defeat', 30 * 300); expect(b.state.wave).toBeGreaterThanOrEqual(w + 2); expect(b.state.stats.kills).toBeGreaterThan(sim.state.stats.kills); });
  it('every seat comes out of the setup, the box and the new world exactly as it went in', () => {
    const rng = new Rng(77), some = <T,>(from: readonly T[], n: number): T[] => [...from].sort(() => rng.next() - 0.5).slice(0, n), signs = '012345cdew'.split(''), stars = [0, 12, 60, 120]; let hands = 0, gifts = 0;
    for (let k = 0; k < 50; k++) {
      const seats = Array.from({ length: 4 }, (_, i): PlayerSetup => { const hero = rng.pick(heroesBuilt()), card = cleanProfile({ name: 'P' + i, hero, color: i, perks: some(PERK_IDS, rng.int(0, 20)), stars: rng.pick(stars), towers: some(TOWER_IDS, rng.int(0, 24)), hand: some(TOWER_IDS, rng.int(0, 12)), craft: Array.from({ length: 24 }, () => rng.pick(signs)).join(''), talents: some(Object.keys(TALENTS), rng.int(0, 12)), outfit: rng.int(0, 2), mastery: rng.int(1, 20) }); hands += card.hand.length; gifts += card.talents.length; return guard.seat('p' + i, card, i, runSetup(1)) as PlayerSetup; });
      const setup: RunSetup = { ...runSetup(1), players: seats }, c = readCheckpoint(wire(capture(new Sim(structuredClone(setup), def), setup)))!; expect(c, String(k)).not.toBeNull(); expect(c.setup.players).toEqual(seats); const b = revive(c, def);
      b.state.heroes.forEach((h, i) => expect([h.hero, TOWER_IDS.filter((_, n) => h.hand >> n & 1), h.craft]).toEqual([seats[i].hero, TOWER_IDS.filter((t) => !seats[i].hand.length ? towersBuilt().includes(t) : seats[i].hand.includes(t)), seats[i].craft]));
    }
    expect(hands).toBeGreaterThan(200); if (Object.keys(TALENTS).length > 20) expect(gifts).toBeGreaterThan(50);
  });
  it('made under other rules is no picture at all', () => { const { sim, setup } = played(1), c = wire(capture(sim, setup)) as { p?: number }; expect(c.p).toBe(PROTOCOL); expect(readCheckpoint(c)).not.toBeNull(); for (const p of [PROTOCOL - 1, PROTOCOL + 1, '5', null, undefined]) expect(readCheckpoint({ ...c, p })).toBe(null); });
  it('is not taken in the middle of a wave', () => { const { sim, setup, bots } = played(2); run(sim, bots, (s) => s.state.phase === 'wave'); expect(capture(sim, setup)).toBe(null); });
  it('garbage from storage or from a peer is refused or harmless', () => {
    for (const v of [null, 1, 'x', {}, { setup: {} }, { setup: runSetup(2), state: null, more: {} }, { setup: runSetup(2), state: { heroes: [] }, more: {} }]) expect(readCheckpoint(v)).toBe(null);
    const { sim, setup } = played(3), good = wire(capture(sim, setup)) as Record<string, never>, rng = new Rng(3), junk = [null, -1, 1e300, 'x', [], {}, [null], true, { a: 1 }]; let n = 0;
    for (let k = 0; k < 400; k++) {
      const c = structuredClone(good) as unknown as { state: Record<string, unknown> }; let o = c.state; for (let d = 0; d < 3; d++) { const ks = Object.keys(o); if (!ks.length) break; const key = rng.pick(ks), v = o[key]; if (d < 2 && v && typeof v === 'object' && rng.chance(0.75)) { o = v as Record<string, unknown>; continue; } o[key] = rng.pick(junk); break; }
      const r = readCheckpoint(c); if (!r) continue; let s: Sim; try { s = revive(r, def); } catch { continue; } n++; for (let i = 0; i < 20; i++) s.step([], []); expect(Number.isFinite(s.state.gold)).toBe(true);
    }
    expect(n).toBeGreaterThan(200);
  });
});

describe('why there is no connection', () => {
  const e = (mine: string[], theirs: string[], answered = true, online = true): unknown => diagnose({ mine, theirs, answered, online });
  it('points at whoever can do something about it', () => {
    expect(e([], [], true, false)).toBe(netAdvice.offline); expect(e(['host', 'srflx'], [], false)).toBe(netAdvice.asleep); expect(e(['host'], ['host'])).toBe(netAdvice.lan);
    expect(e(['host'], ['host', 'srflx'])).toBe(netAdvice.mine); expect(e(['host', 'srflx', 'relay'], ['host'])).toBe(netAdvice.theirs); expect(e(['srflx'], ['srflx'])).toBe(netAdvice.both);
  });
  it('reads the kinds of candidates', () => {
    expect(kindOf('candidate:1 1 udp 2122260223 192.0.2.1 5000 typ host generation 0')).toBe('host'); expect(kindOf(null)).toBe('');
    expect(kindsIn('v=0\r\na=candidate:1 1 udp 1 192.0.2.1 5 typ host\r\na=candidate:2 1 udp 1 198.51.100.2 5 typ srflx raddr 0.0.0.0 rport 0\r\n')).toEqual(['host', 'srflx']);
  });
});
