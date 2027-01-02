import { describe, expect, it, vi } from 'vitest';
import { Rng } from '@/core/rng';
import { ManualClock } from '@/net/clock';
import { NetClientSession } from '@/net/client';
import { NetHostSession } from '@/net/host';
import { LoopNet, type Weather } from '@/net/transport-loop';
import type { Link } from '@/net/transport';
import { def as testbed } from '@/levels/testbed/def';
import { loadDef } from '@/levels';
import { entity } from '@/net/codec';
import { HEROES as HERO_TABLE, TABLES, pack } from '@/net/schema';
import { HEROES } from '@/content/heroes';
import type { LevelDef } from '@/levels/types';
import { maxCharges, window } from '@/sim/cast';
import { HERO_SIM } from '@/sim/heroes';
import { foesOf, groundOf } from '@/sim/foes';
import { settle } from '@/sim/aim';
import { landing } from '@/sim/landing';
import { shapeOf } from '@/content/shapes';
import { canStand, inBounds, startDash, stepHeroMotion } from '@/sim/move';
import { SLOTS, type GameState, type HeroId, type MoveInput, type PlayerSetup, type SimEvent } from '@/sim/types';
import { TICK, type HeroX } from '@/sim/world';
import { bigState, runSetup } from './net-util';

/** Two dashes in store, whatever the talent's own table says today: what is tested here is the line, not the number. */
vi.mock('@/sim/heroes/dash', async (real) => { const m = await real<typeof import('@/sim/heroes/dash')>(); return { ...m, dashOf: (h: HeroId, t: ReadonlySet<string> | readonly string[]) => ({ ...m.dashOf(h, t), ...([...t].includes('dash12b') ? { n: 2 } : {}) }) }; });

const BAD: Weather = { latency: 60, jitter: 40, loss: 0.05 }; // 120 ms round trip ± 40 each way, 5 % loss
interface Game { clock: ManualClock; net: LoopNet; host: NetHostSession; guests: NetClientSession[]; ev: { host: SimEvent[]; guests: SimEvent[][] }; links: Link[]; run(ms: number, f?: (t: number) => void): void }
async function game(guests: number, w: Partial<Weather>, seed = 1, heroes?: HeroId[], o: { def?: LevelDef; seat?: Partial<PlayerSetup> } = {}): Promise<Game> {
  const def = o.def ?? testbed;
  const clock = new ManualClock(), rng = new Rng(seed), net = new LoopNet(clock, () => rng.next(), w), n = 1 + guests, setup = runSetup(n, heroes); if (o.seat) for (const p of setup.players) Object.assign(p, o.seat);
  const host = new NetHostSession(setup, def, 0, { clock, selfCheck: true }), cs: NetClientSession[] = [], links: Link[] = [];
  const t = net.transport(), room = await t.listen(); let i = 0;
  room.onLink = (l) => { const id = 'g' + i, slot = ++i; l.onMessage = (lane, d) => { if (lane === 'fast') expect(host.receive(id, d)).toBe(true); }; l.onClose = () => host.detach(id); host.attach(id, l, slot); };
  for (let k = 0; k < guests; k++) {
    const c = new NetClientSession(setup, def, 1 + k, { clock }); cs.push(c); const p = t.connect(room.code); clock.advance(1000); const l = await p; links.push(l);
    l.onMessage = (_lane, d) => { expect(c.receive(d)).toBe(true); }; c.setLink(l);
  }
  const ev = { host: [] as SimEvent[], guests: cs.map(() => [] as SimEvent[]) };
  const g: Game = { clock, net, host, guests: cs, ev, links, run(ms, f) { const end = clock.now() + ms; while (clock.now() < end) { clock.advance(1000 / 60); f?.(clock.now()); host.update(1 / 60); ev.host.push(...host.drainEvents()); cs.forEach((c, k) => { c.update(1 / 60); ev.guests[k].push(...c.drainEvents()); }); } } };
  g.run(600); host.begin(); g.run(600); return g;
}
const shown = (s: { state: GameState; alpha: number }, slot: number): { x: number; z: number } => { const h = s.state.heroes[slot]; return { x: h.px + (h.x - h.px) * s.alpha, z: h.pz + (h.z - h.pz) * s.alpha }; };
const still: MoveInput = { mx: 0, mz: 0, pour: false, focus: 0 };

describe('guest session', { timeout: 60000 }, () => {
  it('converges to the host state in bad weather', async () => {
    const g = await game(3, BAD);
    g.host.send(0, { t: 'build', plot: 0, tower: 'watch' }); g.host.send(0, { t: 'ready', on: true }); g.guests.forEach((c, i) => c.send(i + 1, { t: 'ready', on: true }));
    g.run(12000, (t) => g.guests.forEach((c, i) => c.setInput(i + 1, { mx: Math.sin(t / 700 + i), mz: Math.cos(t / 900 + i), pour: false, focus: 0 })));
    g.guests.forEach((c, i) => c.setInput(i + 1, still)); g.run(1500);
    g.host.paused = true; g.run(3000); // stand still so that both sides show the same moment
    for (const [i, c] of g.guests.entries()) {
      expect(c.net.hostPaused).toBe(true); const a = g.host.state, b = c.state; expect(b.tick).toBe(a.tick);
      expect(b.enemies.map((e) => e.id)).toEqual(a.enemies.map((e) => e.id)); expect(b.towers.length).toBe(a.towers.length); expect(b.gold).toBe(a.gold); expect(b.phase).toBe(a.phase); expect(b.lampHp).toBeCloseTo(a.lampHp, 4);
      for (const [k, e] of a.enemies.entries()) { expect(Math.hypot(b.enemies[k].x - e.x, b.enemies[k].z - e.z)).toBeLessThan(0.03); expect(b.enemies[k].hp).toBeCloseTo(e.hp, 0); }
      const h = shown(c, i + 1), t = a.heroes[i + 1]; expect(Math.hypot(h.x - t.x, h.z - t.z)).toBeLessThan(0.02);
    }
    expect(g.host.state.enemies.length + g.ev.host.filter((e) => e.e === 'die').length).toBeGreaterThan(3);
  });

  it('never loses, repeats or reorders a command', async () => {
    const g = await game(1, { ...BAD, loss: 0.2 }); const sent: string[] = []; let n = 0; const got: string[] = []; const step = g.host.sim.step.bind(g.host.sim);
    g.host.sim.step = (inp, cmds) => { for (const c of cmds) if (c.slot === 1) got.push(c.cmd.t === 'ping' ? 'ping' + c.cmd.x : c.cmd.t); return step(inp, cmds); };
    g.run(20000, (t) => { if (n < Math.floor(t / 180)) { n = Math.floor(t / 180); const c = n % 5 === 0 ? ({ t: 'dash' } as const) : ({ t: 'ping', x: n % 25, z: 0, kind: 0 } as const); g.guests[0].send(1, c); sent.push(c.t === 'ping' ? 'ping' + c.x : c.t); } });
    g.run(1500); expect(sent.length).toBeGreaterThan(90); expect(got).toEqual(sent);
  });

  it('every reliable event arrives exactly once, in order', async () => {
    const g = await game(2, { ...BAD, loss: 0.15 }); const step = g.host.sim.step.bind(g.host.sim); let n = 0; const out: number[] = [];
    g.host.sim.step = (i, c) => { const e = step(i, c).slice(); if (++n % 4 === 0) { e.push({ e: 'income', tower: n, value: 1 }); out.push(n); } return e; };
    g.run(15000); g.host.sim.step = step; g.run(1500);
    for (const l of g.ev.guests) expect(l.filter((e) => e.e === 'income').map((e) => (e as { tower: number }).tower)).toEqual(out);
  });

  it('the local hero answers at once and never rubber-bands', async () => {
    const g = await game(1, BAD, 3); const c = g.guests[0]; let p = shown(c, 1), v = { x: 0, z: 0 }, worst = 0, back = 0, frames = 0; const speed = g.host.state.heroes[1].speed / 60; let heading = 0;
    // first response: one local tick, not a round trip
    c.setInput(1, { mx: 1, mz: 0, pour: false, focus: 0 }); g.run(70); expect(shown(c, 1).x - p.x).toBeGreaterThan(speed); p = shown(c, 1); let turned = 0;
    g.run(20000, (t) => {
      const h = Math.floor(t / 1700) * 1.9; if (h !== heading) { heading = h; turned = t; } c.setInput(1, { mx: Math.sin(h), mz: Math.cos(h), pour: false, focus: 0 });
      const q = shown(c, 1), d = { x: q.x - p.x, z: q.z - p.z }; frames++; const jump = Math.hypot(d.x - v.x, d.z - v.z);
      if (t - turned > 250) { worst = Math.max(worst, jump); if (d.x * Math.sin(h) + d.z * Math.cos(h) < -0.005) back++; } p = q; v = d;
    });
    console.log(`local hero: worst frame-to-frame velocity change ${(worst * 100).toFixed(2)} cm (a normal step is ${(speed * 100).toFixed(1)} cm), backward frames ${back}/${frames}, last correction ${c.stats.error.toFixed(4)}, host ran dry on ${g.host.peers.get('g0')!.dry} ticks of 600`);
    expect(back).toBe(0); expect(worst).toBeLessThan(speed * 0.6);
  });

  it('dash is felt immediately, seen once, and lands where the host says', async () => {
    const g = await game(1, BAD, 4); const c = g.guests[0]; g.run(500); const p = shown(c, 1); c.setInput(1, { mx: 1, mz: 0, pour: false, focus: 0 }); c.send(1, { t: 'dash' }); g.run(100);
    expect(shown(c, 1).x - p.x).toBeGreaterThan(0.8); expect(g.ev.guests[0].filter((e) => e.e === 'dash').length).toBe(1);
    c.setInput(1, still); g.run(2500); expect(g.ev.guests[0].filter((e) => e.e === 'dash').length).toBe(1); expect(g.ev.host.filter((e) => e.e === 'dash').length).toBe(1);
    const a = shown(c, 1), b = g.host.state.heroes[1]; expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(0.02);
  });

  it.each(['flint', 'saga'] as const)('%s: an ability that carries a guest does so at once, to where the host puts them', async (who) => {
    const g = await game(2, BAD, 14, ['linnea', 'tinn', who]); const c = g.guests[1]; expect(c.state.heroes[2].hero).toBe(who); let worst = 0; const slot = HEROES[who].echo, H = g.host.state.heroes[2]; H[`${slot}R`] = Math.max(1, H[`${slot}R`]);   // a Warden begins with `a` alone; this one has to be learned
    for (const reach of [0, 1]) {
      if (reach) { g.host.send(0, { t: 'cheat', what: 'elite:beetle', v: 12 }); g.run(800); expect(c.state.enemies.length).toBeGreaterThan(5); for (let k = 0; k < 400 && c.state.enemies.length && Math.hypot(c.state.enemies[0].x - shown(c, 2).x, c.state.enemies[0].z - shown(c, 2).z) > 6; k++) { const q = shown(c, 2), t = c.state.enemies[0], d = Math.hypot(t.x - q.x, t.z - q.z); c.setInput(2, { mx: (t.x - q.x) / d, mz: (t.z - q.z) / d, pour: false, focus: 0 }); g.run(17); } }
      c.setInput(2, still); g.host.send(0, { t: 'cheat', what: 'ult' }); g.run(700); const n = g.ev.guests[1].filter((e) => e.e === 'cast').length, p = shown(c, 2); c.stats.error = 0;
      c.send(2, { t: 'cast', slot }); g.run(110); const q = shown(c, 2); expect(Math.hypot(q.x - p.x, q.z - p.z)).toBeGreaterThan(1); g.run(2500, () => { worst = Math.max(worst, c.stats.error); });
      expect(g.ev.guests[1].filter((e) => e.e === 'cast').length).toBe(n + 1); const a = shown(c, 2), b = g.host.state.heroes[2]; expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(0.03);
    }
    console.log(`strike: worst correction ${worst.toFixed(4)} u`); expect(worst).toBeLessThan(0.1);
  });

  it('others move smoothly: playback speed stays even through jitter and loss', async () => {
    const g = await game(1, BAD, 5); const c = g.guests[0]; let last = -1; const st: number[] = [];
    g.run(1500); g.run(15000, () => { const r = c.state.tick - 1 + c.alpha; if (last >= 0) st.push(r - last); last = r; });
    st.sort((a, b) => a - b); console.log(`playback: ticks per frame min ${st[0].toFixed(3)} p1 ${st[Math.floor(st.length * 0.01)].toFixed(3)} median ${st[st.length >> 1].toFixed(3)} max ${st[st.length - 1].toFixed(3)} (ideal 0.5), delay ${c.timeline.delay.toFixed(0)} ms, measured loss ${(c.timeline.loss * 100).toFixed(1)} %`);
    expect(st[Math.floor(st.length * 0.01)]).toBeGreaterThan(0.3); expect(st[st.length - 1]).toBeLessThan(0.75); expect(c.timeline.delay).toBeLessThan(160);
  });


  it('host pause stops the world, resume starts it again', async () => {
    const g = await game(1, BAD, 7); const c = g.guests[0]; g.host.paused = true; g.run(1500); expect(c.net.hostPaused).toBe(true); const t = c.state.tick; g.run(1000); expect(c.state.tick).toBe(t); expect(t).toBe(g.host.state.tick);
    g.host.paused = false; g.run(1500); expect(c.net.hostPaused).toBe(false); expect(c.state.tick).toBeGreaterThan(t + 25);
  });

  it('survives a cut cable: same hero, same page', async () => {
    const g = await game(1, BAD, 8); const c = g.guests[0]; g.run(1000); g.net.cut = true; g.run(2500); expect(c.net.phase).toBe('lagging'); g.net.cut = false; g.run(1500); expect(c.net.phase).toBe('ok');
    c.setInput(1, { mx: 1, mz: 0, pour: false, focus: 0 }); g.run(800); c.setInput(1, still); g.run(1500); const h = g.host.state.heroes[1], s = shown(c, 1); expect(h.state).toBe('alive'); expect(Math.hypot(s.x - h.x, s.z - h.z)).toBeLessThan(0.02);
  });

  it('bandwidth with 200 pests, 4 players', async () => {
    const g = await game(3, BAD, 9); const big = bigState(4, 200), s = g.host.sim.state; s.enemies = big.enemies.map((e) => ({ ...e, id: e.id + 1e6 })); s.pickups = big.pickups; 
    // keep them alive and walking, with a realistic storm of hits, shots and impacts
    let id = 5e6; const rng = new Rng(2);
    g.host.sim.step = () => {
      s.tick++; s.time += 1 / 30; const ev: SimEvent[] = [];
      for (const e of s.enemies) { e.px = e.x; e.pz = e.z; e.pdir = e.dir; const d = e.speed / 30; e.x += Math.sin(e.dir) * d; e.z += Math.cos(e.dir) * d; e.s += d; e.walk += d; if (rng.chance(0.5)) e.dir += rng.range(-0.05, 0.05); }
      for (const h of s.heroes) { h.px = h.x; h.pz = h.z; h.x = Math.sin(s.time + h.id) * 9; h.z = Math.cos(s.time * 0.8 + h.id) * 9; h.dir = s.time % 3; h.rCharge = (s.time / 40) % 1; h.targetId = s.enemies[(s.tick >> 3) % 200].id; h.aim = s.time; }
      for (const t of s.towers) { t.aim += 0.05; t.targetId = s.enemies[(s.tick >> 3) % 200].id; t.damage += 3; }
      for (const p of s.projectiles) { p.px = p.x; p.py = p.y; p.pz = p.z; p.x += p.vx / 30; p.y += p.vy / 30; p.z += p.vz / 30; p.vy -= 0.3; } if (s.tick % 20 === 0) s.projectiles = s.projectiles.slice(-30);
      for (let k = 0; k < 3; k++) { const e = rng.pick(s.enemies); if (k < 2) { const p = { id: ++id, kind: 'arrow' as const, x: rng.range(-20, 20), y: 2, z: rng.range(-20, 20), px: 0, py: 0, pz: 0, vx: rng.range(-20, 20), vy: 2, vz: rng.range(-20, 20), owner: 0, crit: false }; s.projectiles.push(p); ev.push({ e: 'shot', owner: 0, kind: 'arrow', x: p.x, y: 2, z: p.z, dir: 1 }); } e.hp -= 1; e.hitT = s.time; ev.push({ e: 'hit', id: e.id, x: e.x, y: 1, z: e.z, dmg: 12, crit: false, src: 'arrow' }); }
      if (s.tick % 6 === 0) { const e = s.enemies[0]; ev.push({ e: 'die', id: e.id, type: e.type, x: e.x, y: 0, z: e.z, dir: 0, scale: 1, by: 0 }); s.enemies.splice(0, 1); s.enemies.push({ ...e, id: ++id, hp: 40 }); }
      return ev;
    };
    g.run(2000); const b0 = g.guests.map((c) => c.stats.bytes), s0 = g.host.sent, n0 = g.guests[0].stats.snaps; const t0 = performance.now(); g.run(10000); const cpu = performance.now() - t0;
    const per = g.guests.map((c, i) => (c.stats.bytes - b0[i]) / 10 / 1000); const rate = (g.guests[0].stats.snaps - n0) / 10;
    process.stderr.write(`200 pests, 90 hits/s, 60 shots/s: ${per.map((v) => v.toFixed(1)).join(' / ')} kB/s received per guest at ${rate.toFixed(1)} snapshots/s, host sends ${((g.host.sent - s0) / 10000).toFixed(1)} kB/s in total; 10 s of host + 3 guests took ${cpu.toFixed(0)} ms CPU` + "\n");
    for (const v of per) expect(v).toBeLessThan(40);
  });

  it('malformed and hostile packets are refused without harm', async () => {
    const g = await game(1, {}, 10); const rng = new Rng(4); const good: Uint8Array[] = []; const l = g.links[0]; const send = l.send.bind(l); l.send = (lane, d) => { good.push(d.slice()); send(lane, d); }; g.guests[0].send(1, { t: 'build', plot: 1, tower: 'watch' }); g.run(500); let bad = 0;
    for (let i = 0; i < 3000; i++) { const d = rng.pick(good).slice(0, 60); for (let k = 0; k < 4; k++) d[rng.int(0, d.length - 1)] = rng.int(0, 255); if (!g.host.receive('g0', d)) bad++; }
    expect(bad).toBeGreaterThan(100); g.run(1000); expect(Number.isFinite(g.host.state.heroes[1].x)).toBe(true); expect(g.host.state.heroes[1].speed).toBeLessThan(20);
  });
});

// ---------- one's own hand is never waited for ----------
const LINE: Weather = { latency: 75, jitter: 10, loss: 0.02 };   // 150 ms there and back, two in a hundred never arrive
/** a guest whose Warden knows everything, somewhere quiet. What nobody has written yet does nothing but go there, and a ride lasts four seconds */
async function ready(hero: HeroId, seed: number, at: { x: number; z: number }, o: Parameters<typeof game>[4] & { weather?: Weather } = {}): Promise<{ g: Game; c: NetClientSession; h: GameState['heroes'][number]; calm(): void }> {
  const S = HERO_SIM[hero]; for (const k of SLOTS) S.cast[k] ??= (_w, x) => { if (hero === 'embla' && k === 'r') window(x, 'r', 4, 0, 0); }; S.again ??= () => undefined;
  const g = await game(1, o.weather ?? LINE, seed, ['linnea', hero], o), x = g.host.sim.w.heroes[1], h = x.h, c = g.guests[0]; Object.assign(h, { ...at, px: at.x, pz: at.z, petX: at.x, petZ: at.z }); const calm = (): void => { h.rCharge = 1; for (const k of SLOTS) { h[`${k}R`] = 2; if (k !== 'r') { h[`${k}Cd`] = 0; h[`${k}N`] = maxCharges(x, k) > 1 ? 1 : 0; } } }; calm(); g.run(900); c.stats.error = 0; g.ev.guests[0].length = g.ev.host.length = 0; return { g, c, h, calm };
}
const gap = (g: Game): number => { const a = shown(g.guests[0], 1), b = g.host.state.heroes[1]; return Math.hypot(a.x - b.x, a.z - b.z); };
const count = (l: SimEvent[], k: SimEvent['e']): number => l.filter((e) => e.e === k).length;

describe('a guest feels no delay', { timeout: 60000 }, () => {
  it.each([['saga', 'a', 'goldseam', 'blade'], ['flint', 'b', 'strike', 'fire']] as const)('%s runs at a monster that walks: to where it was drawn, once, and the one it was drawn to is hit', async (who, slot, id, src) => {
    const { g, c, h, calm } = await ready(who, 21, { x: 0, z: 0 }), S = shapeOf(id, 0, 2), w = g.host.sim.w, step = g.host.sim.step.bind(g.host.sim); let worst = 0, tries = 0, met = 0; const watch = (ms: number): void => g.run(ms, () => { worst = Math.max(worst, c.stats.error); });
    // both weapons rest, or their blows would be counted for the run's. Whoever walks walks 3 u a second: by themselves the last ones of a wave hurry, and some stretches of road are quicker
    c.setInput(1, { ...still, atk: 1, aim: 0, dist: 5 }); g.host.setInput(0, { ...still, atk: 1 }); let pace = 0; g.host.sim.step = (a, b) => { const was = w.mobs.map((m) => m.e.s), all = [...w.mobs], e = step(a, b); all.forEach((m, k) => { const v = (m.e.s - was[k]) / TICK; if (v > 0.1) { m.base *= 3 / v; pace = v; } }); return e; };
    for (let k = 0; k < 12; k++) {
      for (const m of w.mobs) { m.e.hp = 0; m.dead = true; } g.host.send(0, { t: 'cheat', what: 'elite:beetle', v: 1 }); g.run(700 + k * 250); const m = w.mobs.find((q) => !q.dead)!; m.e.hp = m.e.maxHp = 1e6; const side = k % 2 ? 1 : -1, q = m.path.at(m.e.s + 3.4, 0), at = { x: q.x + side * (2 + k % 3), z: q.z + 2.5 }; /* beside the road, where it will come by */ Object.assign(h, { ...at, px: at.x, pz: at.z }); calm(); g.run(1000); c.stats.error = 0; g.ev.guests[0].length = g.ev.host.length = 0;
      const me = { ...c.state.heroes[1], x: c.predictor.at!.x, z: c.predictor.at!.z }, f = foesOf(c.state, c.def, S.delay + c.lag).find((q) => q.id === m.e.id)!; if (Math.hypot(f.x - me.x, f.z - me.z) > S.reach - 0.5) continue; const l = landing(groundOf(c.def, []), me, slot, 0, 2, f, null), from = shown(c, 1); expect(Math.abs(pace - 3)).toBeLessThan(1);
      // keys are read once a tick, so he is off after 33 ms at the latest (the guest's clock may be up to 4 percent slow) and has run for the rest of the 50
      c.send(1, { t: 'cast', slot, x: l.x, z: l.z, id: m.e.id }); watch(50); expect(count(g.ev.guests[0], 'cast')).toBe(1); expect(Math.hypot(shown(c, 1).x - from.x, shown(c, 1).z - from.z)).toBeGreaterThan((0.05 * 0.96 - TICK) * 0.95 * l.pl / S.time!); watch(1600);
      expect([count(g.ev.guests[0], 'cast'), count(g.ev.host, 'cast')]).toEqual([1, 1]); expect(gap(g)).toBeLessThan(0.03); expect(Math.hypot(h.x - l.x, h.z - l.z)).toBeLessThan(0.1); tries++; if (g.ev.host.some((q) => q.e === 'hit' && q.id === m.e.id && q.src === src)) met++;
    }
    expect(tries).toBeGreaterThan(9); expect(worst).toBeLessThan(0.15); expect(met, `of ${tries}`).toBe(tries);
  });
  it('a leap over a wall, and a step through one and back again', async () => {
    const walled: LevelDef = { ...testbed, colliders: [{ c: [0, 15], h: [6, 0.6], rot: 0 }] }, { g, c } = await ready('ylva', 22, { x: 0, z: 18 }, { def: walled }); let worst = 0; const watch = (ms: number): void => g.run(ms, () => { worst = Math.max(worst, c.stats.error); }), z = (): number => shown(c, 1).z;
    c.setInput(1, { ...still, atk: 1, aim: Math.PI, dist: 6 }); c.send(1, { t: 'cast', slot: 'a', x: 0.5, z: 12.5 }); watch(400); expect(z()).toBeLessThan(13); watch(1500); expect(gap(g)).toBeLessThan(0.03); expect(count(g.ev.guests[0], 'cast')).toBe(1); expect(worst, 'the leap').toBeLessThan(0.15);
    const b = await ready('ravn', 23, { x: 0, z: 18 }, { def: walled }); const see = (ms: number): void => b.g.run(ms, () => { worst = Math.max(worst, b.c.stats.error); }); worst = 0; b.c.send(1, { t: 'cast', slot: 'a', x: 0, z: 12.6 }); see(70); expect(shown(b.c, 1).z).toBeLessThan(13.2); see(600); expect(worst, 'the step').toBeLessThan(0.15); const x = b.g.host.sim.w.heroes[1].h; Object.assign(x, { again: 1, againT: 3, againX: 0, againZ: 18 }); b.g.run(500); expect(b.c.state.heroes[1].again).toBe(1);
    worst = b.c.stats.error = 0; b.c.send(1, { t: 'cast', slot: 'a', x: 9, z: 9 }); see(70); expect(shown(b.c, 1).z).toBeGreaterThan(17.5); expect(b.c.state.heroes[1].again).toBe(0); see(1500); expect(gap(b.g)).toBeLessThan(0.03); expect(b.g.ev.guests[0].filter((e) => e.e === 'cast').length).toBe(2); expect(worst).toBeLessThan(0.15);
  });
  it.each([60, 120, 250, 500])('Turn Around, pressed again after %i ms: back at once, and nobody is pulled there', async (wait) => {
    const { g, c, h } = await ready('saga', 31, { x: 0, z: 16 }, { seat: { talents: ['saga8a'] } }); let worst = 0, far = 0; const watch = (ms: number): void => g.run(ms, () => { worst = Math.max(worst, c.stats.error); far = Math.max(far, shown(c, 1).x); }); c.setInput(1, { ...still, atk: 1, aim: Math.PI / 2, dist: 6 });
    c.send(1, { t: 'cast', slot: 'a', x: 6, z: 16 }); watch(wait); expect(c.state.heroes[1].again, 'the dial shows it').toBe(1); c.send(1, { t: 'cast', slot: 'a', x: 6, z: 16 }); watch(20); expect(c.state.heroes[1].again).toBe(0); watch(300); expect(shown(c, 1).x).toBeLessThan(0.5); watch(1200);
    expect(far).toBeGreaterThan(wait < 100 ? 0.8 : 2); expect(worst).toBeLessThan(0.15); expect(gap(g)).toBeLessThan(0.03); expect(Math.abs(h.x)).toBeLessThan(0.1); expect([count(g.ev.host, 'cast'), count(g.ev.guests[0], 'cast'), count(g.ev.host, 'denied')]).toEqual([2, 2, 0]);
  });
  it.each([['b', 0], ['b', 1], ['c', 0], ['r', 0], ['r', 1]] as const)('Saga walks on while she casts %s (form %i): as slow or as fast as the host lets her, from the press on', async (slot, fo) => {
    const { g, c, h } = await ready('saga', 32, { x: -12, z: 16 }, {}); h[`${slot}F`] = fo; g.run(500); let worst = 0; const watch = (ms: number): void => g.run(ms, () => { worst = Math.max(worst, c.stats.error); }); c.setInput(1, { ...still, mx: 1, atk: 1, aim: 0, dist: 5 }); watch(400); c.send(1, { t: 'cast', slot, x: h.x + 2, z: 20 }); watch(3000); c.setInput(1, { ...still }); watch(900); expect(count(g.ev.host, 'cast')).toBe(1); expect(worst).toBeLessThan(0.15); expect(gap(g)).toBeLessThan(0.03);
  });
  it('a blade that the host does not let up slows nobody down for longer than his word takes', async () => {
    const { g, c, h } = await ready('saga', 33, { x: -12, z: 16 }, {}); let worst = 0; c.setInput(1, { ...still, mx: 1, atk: 1, aim: 0, dist: 5 }); g.run(400); c.send(1, { t: 'cast', slot: 'c', x: 0, z: 20 }); h.cCd = h.cCdMax = 9; g.run(400); c.stats.error = 0; g.run(900, () => { worst = Math.max(worst, c.stats.error); }); expect(count(g.ev.host, 'denied')).toBe(1); expect(worst).toBeLessThan(0.15); c.setInput(1, { ...still }); g.run(900); expect(gap(g)).toBeLessThan(0.03);
  });
  it('a ride on the dragon, over everything in the way', async () => {
    const walled: LevelDef = { ...testbed, colliders: [{ c: [6, 15], h: [0.6, 5], rot: 0 }] }, { g, c, h } = await ready('embla', 24, { x: 0, z: 15 }, { def: walled }); let worst = 0; const watch = (ms: number): void => g.run(ms, () => { worst = Math.max(worst, c.stats.error); }); c.setInput(1, { ...still, mx: 1, mz: 0 }); c.send(1, { t: 'cast', slot: 'r', x: 0, z: 15 }); watch(60); expect(c.state.heroes[1].petS).toBe(5); const from = shown(c, 1).x;
    watch(1500); expect(h.petS).toBe(5); expect(shown(c, 1).x).toBeGreaterThan(8); expect(shown(c, 1).x - from).toBeGreaterThan(h.speed * 1.5 * 1.2); c.setInput(1, { ...still }); watch(900); expect(gap(g)).toBeLessThan(0.03); expect(worst).toBeLessThan(0.15); expect(count(g.ev.guests[0], 'cast')).toBe(1);
  });
  it('a ride out over the sky: along the edge of the world, and down to the nearest ground, when it is over or when she wants to', async () => {
    const def = await loadDef('cove'), { g, c, h, calm } = await ready('embla', 32, def.spawn, { def }); let worst = 0, sky = 0; const watch = (ms: number, until?: () => boolean): void => { const end = g.clock.now() + ms; while (g.clock.now() < end && !until?.()) g.run(1000 / 60, () => { worst = Math.max(worst, c.stats.error); expect(inBounds(def, h.x, h.z)).toBe(true); if (!canStand(def, h.x, h.z)) sky++; }); };
    for (const [mx, mz, press] of [[1, 0, false], [-0.8, -0.6, false], [0.6, 0.8, true], [-1, 0.2, true]] as const) {
      const at = { ...def.spawn }; while (canStand(def, at.x + mx * 2, at.z + mz * 2)) { at.x += mx * 0.5; at.z += mz * 0.5; } Object.assign(h, { ...at, px: at.x, pz: at.z }); g.run(700); calm(); g.run(500); c.stats.error = worst = sky = 0; g.ev.guests[0].length = g.ev.host.length = 0; c.setInput(1, { ...still, mx, mz }); c.send(1, { t: 'cast', slot: 'r', x: 0, z: 0 }); watch(3600); expect(h.petS).toBe(5); expect(sky, 'out over the sky').toBeGreaterThan(20); c.setInput(1, { ...still });
      if (press) { const from = shown(c, 1), d = (): number => Math.hypot(shown(c, 1).x - from.x, shown(c, 1).z - from.z); watch(200); c.send(1, { t: 'cast', slot: 'r', x: 0, z: 0 }); watch(70); expect(c.state.heroes[1].petS).toBe(0); expect(d(), 'at once').toBeGreaterThan(0.1); } else watch(12000, () => h.petS !== 5); watch(1800);
      expect([h.petS, h.over, c.predictor.at!.petS, c.predictor.at!.over]).toEqual([0, false, 0, false]); expect(canStand(def, h.x, h.z)).toBe(true); expect(worst, `${mx} ${mz} ${press}`).toBeLessThan(0.15); expect(gap(g)).toBeLessThan(0.03); expect(count(g.ev.guests[0], 'cast')).toBe(press ? 2 : 1);
    }
  });
  it('a dash in the tick of a ride goes as the host says: before it, and not from the saddle', async () => {
    const { g, c, calm } = await ready('embla', 33, { x: -8, z: 15 }); let worst = 0; const both = (k: SimEvent['e']): number[] => [count(g.ev.guests[0], k), count(g.ev.host, k)]; c.setInput(1, { ...still, mx: 0.7, mz: 0 });
    const turn = (what: ('r' | 'dash')[], dashes: number, casts: number): void => { g.run(400); c.stats.error = worst = 0; g.ev.guests[0].length = g.ev.host.length = 0; for (const k of what) c.send(1, k === 'r' ? { t: 'cast', slot: 'r', x: 0, z: 15 } : { t: 'dash' }); g.run(900, () => { worst = Math.max(worst, c.stats.error); }); expect(both('dash'), what.join()).toEqual([dashes, dashes]); expect(both('cast'), what.join()).toEqual([casts, casts]); expect(worst, what.join()).toBeLessThan(0.15); };
    turn(['r', 'dash'], 0, 1); turn(['dash'], 0, 0); turn(['dash', 'r'], 0, 1); calm(); g.run(600); turn(['dash', 'r'], 1, 1); turn(['r', 'dash'], 0, 1);
  });
  it('Glo and Grim stop with the word, are off again in the same step as on the host, and never jump', async () => {
    for (const [who, slot, talents, far] of [['embla', 'b', [], 0], ['embla', 'b', ['embla16a'], 0], ['embla', 'c', [], 0], ['embla', 'a', [], 1], ['ylva', 'b', [], 1]] as [HeroId, 'a' | 'b' | 'c', string[], number][]) for (const seed of [51, 52, 53]) {
      const { g, c, h, calm } = await ready(who, seed, { x: 0, z: 6 }, { seat: { talents } }), w = g.host.sim.w, name = `${who} ${slot} ${talents.join()} ${seed}`, pet = (): { x: number; z: number } => { const q = c.state.heroes[1]; return { x: q.petX, z: q.petZ }; }, step = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);
      g.host.setInput(0, { ...still, atk: 1 }); g.host.send(0, { t: 'cheat', what: 'elite:beetle', v: 1 }); g.run(700); const m = w.mobs[0]; m.e.hp = m.e.maxHp = 1e6; m.base = 0.01; const q = m.path.at(m.path.length * 0.5, 0); m.e.s = m.path.length * 0.5; Object.assign(h, { x: q.x + 1, z: q.z + 5, px: q.x + 1, pz: q.z + 5, petX: q.x + 1, petZ: q.z + 5 }); calm(); const out = Math.atan2(1, 0.2);
      c.setInput(1, { ...still, atk: who === 'embla' ? 2 : 1, aim: out, dist: 5 }); g.run(1600); const from = pet(); if (who === 'embla') expect(step(from, h), name).toBeGreaterThan(3); let last = from, worst = 0, held = 0, apart = 0, t0 = 0, there = { x: h.petX, z: h.petZ }, most = 0;
      c.setInput(1, { ...still, atk: who === 'embla' ? 2 : 1, aim: -out, dist: 5 }); c.send(1, { t: 'cast', slot, x: m.e.x, z: m.e.z, ...(far ? { id: m.e.id } : {}) }); g.run(40); last = pet();
      g.run(4000, (t) => { t0 ||= t; const now = pet(), e = c.state.enemies.find((o) => o.id === m.e.id); worst = Math.max(worst, step(now, last)); const on = { x: h.petX, z: h.petZ }; most = Math.max(most, step(on, there)); there = on; if (!far && t - t0 < (slot === 'c' ? 480 : talents.length ? 1480 : 680)) expect(step(now, last), `${name}: it stays where it is, ${t - t0}`).toBeLessThan(0.03); last = now; if (far && e && (e.held === 2 || e.held === 5)) { if (++held > 12) apart = Math.max(apart, step(now, e)); } });
      expect(worst, `${name}: the longest way in one frame, and on the host`).toBeLessThan(most * 1.1 + 0.1); if (far) { expect(held, name).toBeGreaterThan(20); expect(apart, `${name}: beside the one it holds`).toBeLessThan(m.r + 0.8); } expect(step(c.predictor.at!.petS ? last : pet(), { x: h.petX, z: h.petZ }), `${name}: and in the end both have it in the same place`).toBeLessThan(0.05);
    }
  });
  it('along houses, walls and shores: where a hair decides on which side one passes, both pass on the same', async () => {
    for (const [who, slot, level] of [['tora', null, 'forge'], ['saga', 'a', 'forge'], ['ylva', 'a', 'cove']] as const) {
      const def = await loadDef(level), { g, c, h } = await ready(who, 34, def.spawn, { def }), r = new Rng(5); let worst = 0, turnT = 0, goT = 0, mx = 0, mz = 0, dashes = 0, runs = 0, rubbed = 0;
      g.run(26000, (t) => {
        for (const k of ['aCd', 'bCd', 'cCd'] as const) h[k] = 0; if (t > turnT) { turnT = t + r.range(200, 1500); const a = r.range(-3.1, 3.1); mx = Math.sin(a); mz = Math.cos(a); } c.setInput(1, { ...still, mx, mz, atk: 1, aim: Math.atan2(mx, mz), dist: 6 }); worst = Math.max(worst, c.stats.error);
        if (t > goT) { goT = t + r.range(300, 1900); if (slot && r.chance(0.4)) { const q = c.predictor.at!, a = r.range(-3, 3); c.send(1, { t: 'cast', slot, x: q.x + Math.sin(a) * 6, z: q.z + Math.cos(a) * 6 }); runs++; } else { c.send(1, { t: 'dash' }); dashes++; } } if (h.dashT <= 0 && h.moving > 0.9 && Math.hypot(h.x - h.px, h.z - h.pz) < h.speed * TICK * 0.9) rubbed++;
      }); expect(dashes).toBeGreaterThan(5); if (slot) expect(runs).toBeGreaterThan(3); expect(rubbed, 'has been held up').toBeGreaterThan(50); expect(worst, `${who} on ${level}`).toBeLessThan(0.15);
    }
  });
  it('a hole in the line in the middle of a dash: the host carries on with it, and the guest does not count that step twice', async () => {
    const def = await loadDef('forge'); let dry = 0, worst = 0, flown = 0; for (const seed of [41, 42, 43]) {
      const { g, c, h } = await ready('saga', seed, def.spawn, { def, weather: { latency: 60, jitter: 90, loss: 0.12 } }), p = [...g.host.peers.values()][0], take = p.consume.bind(p), r = new Rng(seed); let goT = 0, mx = 0, mz = 0, was = 0; const d0 = p.dry;
      p.consume = (d, i, m) => { const n = p.dry, up = h.dashT > 0; take({ ...d, flies: d.flies ?? ((slot) => g.host.state.heroes[slot].dashT > 0) }, i, m); if (up && p.dry > n) flown++; };   // as net/host.ts says it
      g.run(25000, (t) => { h.aCd = 0; if (t > goT) { goT = t + r.range(500, 900); const a = r.range(-3.1, 3.1); mx = Math.sin(a); mz = Math.cos(a); if (r.chance(0.5)) c.send(1, { t: 'dash' }); else { const q = c.predictor.at!; c.send(1, { t: 'cast', slot: 'a', x: q.x + mx * 6, z: q.z + mz * 6 }); } } c.setInput(1, { ...still, mx, mz, atk: 1, aim: 0, dist: 6 }); if (c.predictor.error !== was) worst = Math.max(worst, was = c.predictor.error); }); dry += p.dry - d0;
    } expect(dry).toBeGreaterThan(10); expect(flown, 'some of them in the middle of a dash').toBeGreaterThan(1); expect(worst).toBeLessThan(0.15);
  });
  it('whoever has a hand walks on the grid of the wire: from what has arrived one takes the same step as from what was sent, to the last bit', async () => {
    const def = await loadDef('forge'), { g, h } = await ready('linnea', 35, def.spawn, { def }), r = new Rng(3), T = TABLES[HERO_TABLE]; let dashes = 0, q = structuredClone(h); g.host.dispose();
    for (let k = 0; k < 3000; k++) {
      if (h.dashT <= 0) { h.speed = r.range(4, 8); h.dashCdMax = r.range(1.2, 1.6); h.dashD = r.range(4, 5); const own = structuredClone(h); q = entity(T, 1, pack(T, h as unknown as Record<string, unknown>, undefined, true)) as unknown as typeof h; expect([h.speed, h.dashD, h.dashCdMax], 'nobody writes in the fields of others').toEqual([own.speed, own.dashD, own.dashCdMax]); }
      const a = r.range(-3.1, 3.1), i = { ...still, mx: Math.sin(a), mz: Math.cos(a), atk: 1 as const, aim: a }, go = k % 9 === 0, both = [h, q].map((o) => { const did = go && startDash(o, i); stepHeroMotion(o, i, def, TICK); return did; }); if (both[0]) dashes++; expect(both[1]).toBe(both[0]);
      for (const f of ['x', 'z', 'dir', 'moving', 'stillT', 'dashT', 'dashV', 'dashN'] as const) if (q[f] !== h[f] && (f !== 'dashV' || h.dashT > 0)) throw new Error(`step ${k}, ${f}: ${h[f]} here, ${q[f]} there`); expect(q.dashCd).toBeCloseTo(h.dashCd, 9); if (!h.over) expect(canStand(def, h.x, h.z)).toBe(true);
    } expect(dashes).toBeGreaterThan(20);
  });
  it('whoever points far beyond the edge points in the same direction here and there', async () => {
    const def = await loadDef('cove'); let n = 0; for (const [who, slot] of [['linnea', 'a'], ['rune', 'b'], ['tinn', 'a']] as const) {
      const edge = { x: -28, z: -24 }; while (!canStand(def, edge.x, edge.z)) { edge.x *= 0.98; edge.z *= 0.98; } const { g, c, calm } = await ready(who, 36, edge, { def });
      for (const far of [20, 30]) for (let i = 0; i < 12; i++) { calm(); g.run(300); g.ev.guests[0].length = g.ev.host.length = 0; const a = (i / 12) * Math.PI * 2; c.send(1, { t: 'cast', slot, x: edge.x + Math.sin(a) * far, z: edge.z + Math.cos(a) * far }); g.run(500); const me = g.ev.guests[0].find((e) => e.e === 'cast'), he = g.ev.host.find((e) => e.e === 'cast'); if (me?.e !== 'cast' || he?.e !== 'cast') throw new Error(`${who}: nothing at ${i}`); expect(Math.hypot(me.tx - he.tx, me.tz - he.tz), `${who} ${far} ${i}`).toBeLessThan(0.05); n++; }
    } expect(n).toBe(72);
  });
  it('what is in store is counted as the host counts it, a little ahead: nothing for what has no store', async () => {
    const a = await ready('linnea', 37, { x: 4, z: 15 }); a.c.setInput(1, { ...still, atk: 1, aim: 2, dist: 6 }); let some = 0; for (let k = 0; k < 3; k++) { a.h.bCd = a.h.bCdMax = 0.6; a.g.run(1000, () => { some = Math.max(some, a.c.state.heroes[1].bN); }); } expect(some).toBe(0);
    // two of the first ability, as with the star Double Edge: both sides know it from the seat
    const { g, c, h } = await ready('linnea', 38, { x: 4, z: 15 }); for (const s of [g.host.sim.w.heroes[1], (c as unknown as { kit: HeroX }).kit]) s.m.charges = 1; h.aN = 0; h.aCd = h.aCdMax = 1; c.setInput(1, { ...still, atk: 1, aim: 0, dist: 6 }); g.run(400); const seen: number[] = []; let late = 0; g.run(18000, () => { const n = c.state.heroes[1].aN; if (seen.at(-1) !== n) seen.push(n); if (n < h.aN) late++; }); expect(seen).toEqual([0, 1, 2]); expect(h.aN).toBe(2); expect(late, 'never behind the host').toBe(0);
    c.send(1, { t: 'cast', slot: 'a', x: 0, z: 20 }); g.run(60); expect(c.state.heroes[1].aN).toBe(1); expect(c.state.heroes[1].aCd).toBeGreaterThan(1); const rest = c.state.heroes[1].aCd; g.run(600); expect(h.aN).toBe(1); c.send(1, { t: 'cast', slot: 'a', x: 6, z: 20 }); g.run(60); expect(c.state.heroes[1].aN).toBe(0); expect(c.state.heroes[1].aCd, 'the rest goes on').toBeLessThan(rest); g.run(900); expect([c.state.heroes[1].aN, h.aN]).toEqual([0, 0]);
  });
  it('two dashes, one straight after the other, and no third', async () => {
    const { g, c, h } = await ready('linnea', 25, { x: -8, z: 16 }, { seat: { talents: ['dash12b'] } }); let worst = 0; const watch = (ms: number): void => g.run(ms, () => { worst = Math.max(worst, c.stats.error); }); expect([h.dashN, c.state.heroes[1].dashN]).toEqual([2, 2]); c.setInput(1, { ...still, mx: 1, mz: 0 }); const x = shown(c, 1).x;
    for (let k = 0; k < 3; k++) { c.send(1, { t: 'dash' }); watch(330); expect(count(g.ev.guests[0], 'dash')).toBe(Math.min(2, k + 1)); } const walked = h.speed * 0.99; expect(shown(c, 1).x - x).toBeGreaterThan(2 * h.dashD + walked * 0.4);
    watch(1200); c.setInput(1, { ...still }); watch(900); expect([count(g.ev.host, 'dash'), count(g.ev.guests[0], 'dash')]).toEqual([2, 2]); expect(gap(g)).toBeLessThan(0.03); expect(worst).toBeLessThan(0.15);
  });
  it('walks where its player walks with one packet in five lost and the hand never still', async () => {
    const { g, c } = await ready('linnea', 31, { x: 0, z: 15 }, { weather: { latency: 75, jitter: 20, loss: 0.2 } }); let worst = 0, far = 0; const at = shown(c, 1);
    g.run(9000, (t) => { c.setInput(1, { ...still, mx: Math.sin(t / 700), mz: Math.cos(t / 450) * 0.6, atk: 2, aim: Math.sin(t / 90) * 3, dist: 4 + (t % 1000) / 100 }); worst = Math.max(worst, c.stats.error); far = Math.max(far, Math.hypot(shown(c, 1).x - at.x, shown(c, 1).z - at.z)); }); c.setInput(1, { ...still }); g.run(1200); expect(far).toBeGreaterThan(2); expect(worst).toBeLessThan(0.15); expect(gap(g)).toBeLessThan(0.03);
  });
  it('a dial that has run out here has run out there: nobody waits for it and nobody is refused', async () => {
    const { g, c } = await ready('linnea', 26, { x: 4, z: 15 }); let sent = 0, last = -1e9; c.setInput(1, { ...still, atk: 1, aim: 2, dist: 6 }); g.host.sim.w.heroes[1].m.q = 0.3; g.run(22000, (t) => { const h = c.state.heroes[1]; if (h.bR > 0 && h.bCd <= 0 && t - last > 300) { c.send(1, { t: 'cast', slot: 'b', x: 0, z: 10 }); sent++; last = t; } }); g.run(600);
    expect(sent).toBeGreaterThan(2); expect(count(g.ev.host, 'denied')).toBe(0); expect(g.ev.host.filter((e) => e.e === 'cast').length).toBe(sent); expect(g.ev.guests[0].filter((e) => e.e === 'cast').length).toBe(sent);
  });
  it('what the host refuses is taken back, and the next one is heard again', async () => {
    const { g, c, h } = await ready('linnea', 27, { x: 4, z: 15 }); g.host.sim.w.heroes[1].h.bCd = 0; c.send(1, { t: 'cast', slot: 'b', x: 0, z: 10 }); h.bCd = 9; h.bCdMax = 9; g.run(40); expect(c.state.heroes[1].bCd).toBeGreaterThan(1); g.run(900); expect(count(g.ev.host, 'denied')).toBe(1); expect(count(g.ev.guests[0], 'denied')).toBe(1); expect(c.state.heroes[1].bCd).toBeGreaterThan(5); expect(c.state.heroes[1].bCd).toBeLessThan(9);
    h.bCd = 0; g.run(600); g.ev.guests[0].length = 0; expect(c.state.heroes[1].bCd).toBe(0); c.send(1, { t: 'cast', slot: 'b', x: 0, z: 10 }); g.run(1500); expect(count(g.ev.guests[0], 'cast')).toBe(1);
    h.points = 1; h.cR = 0; g.run(500); c.send(1, { t: 'rank', slot: 'c' }); g.run(20); expect(c.state.heroes[1].cR).toBe(1); expect(c.state.heroes[1].points).toBe(0);
  });
  it.each(['linnea', 'saga'] as const)('%s: her own weapon is heard as it goes off, as often as on the host and never twice', async (who) => {
    const { g, c, h } = await ready(who, 28, { x: 6, z: 15 }), k = who === 'saga' ? 'swing' : 'shot', mine = (l: SimEvent[]): number => l.filter((e) => (e.e === 'shot' && e.owner === 1) || (e.e === 'swing' && e.by === 1)).length; c.setInput(1, { ...still, atk: 2, aim: 1, dist: 7 }); g.run(50); expect(mine(g.ev.guests[0]), k).toBe(1); expect(mine(g.ev.host)).toBe(0); expect(c.state.heroes[1].aim).toBeCloseTo(1, 1);
    if (who === 'linnea') expect(c.state.projectiles.some((p) => p.owner === 1)).toBe(true); g.run(12000); const a = mine(g.ev.guests[0]), b = mine(g.ev.host); expect(b).toBeGreaterThan(12); expect(Math.abs(a - b)).toBeLessThan(3); c.setInput(1, { ...still, atk: 1, aim: 1, dist: 7 }); g.run(1200); expect(mine(g.ev.guests[0]) - mine(g.ev.host)).toBeLessThan(2); expect(Math.abs(mine(g.ev.guests[0]) - mine(g.ev.host))).toBeLessThan(2); expect(h.flags).toBeGreaterThanOrEqual(0);
    const n = mine(g.ev.guests[0]); g.run(700); expect(mine(g.ev.guests[0])).toBe(n); expect(c.state.projectiles.length).toBe(0);
  });
  it.each([15, 75])('an arrow of our own never flies back, also where the real one takes its place (%i ms)', async (latency) => {
    const { g, c, h } = await ready('linnea', 30, { x: 0, z: 15 }, { weather: { latency, jitter: 5, loss: 0.01 } }); let back = 0, over = 0, lone = 0, n = 0; const last = new Map<number, number>(); c.setInput(1, { ...still, atk: 2, aim: 0.6, dist: 9 }); g.run(200);
    g.run(6000, () => { const s = Math.sin(0.6), k = Math.cos(0.6), a = c.alpha, now = new Map<number, number>(); for (const p of c.state.projectiles) if (p.owner === 1) { const d = (p.px + (p.x - p.px) * a - h.x) * s + (p.pz + (p.z - p.pz) * a - h.z) * k, was = last.get(p.id); now.set(p.id, d); n++; if (was !== undefined && d < was - 0.02) back++; if (was === undefined && p.id < 0x40000000) { const t = [...last].filter(([id]) => id >= 0x40000000 && !c.state.projectiles.some((q) => q.id === id)).map(([, v]) => v)[0]; if (t !== undefined) { over++; if (d < t - 0.3) back++; } else lone++; } } last.clear(); for (const [i2, d] of now) last.set(i2, d); });
    expect(n).toBeGreaterThan(100); expect(back).toBe(0); expect(over + lone).toBeGreaterThan(6); if (latency < 20) expect(over).toBeGreaterThan(lone);
  });
  it('whoever is named is named as this player sees it, and it is that one', async () => {
    const { g, c } = await ready('linnea', 29, { x: 0, z: 4 }); g.host.send(0, { t: 'cheat', what: 'elite:beetle', v: 10 }); const S = shapeOf('huntmark', 0, 2), look = (): ReturnType<typeof foesOf> => foesOf(c.state, c.def, S.delay + c.lag), near = (f: { x: number; z: number }): boolean => Math.hypot(f.x - c.predictor.at!.x, f.z - c.predictor.at!.z) < S.reach - 2; for (let k = 0; k < 60 && !look().some(near); k++) g.run(250); const me = c.predictor.at!, foes = look(), t = foes.find(near); g.ev.host.length = 0; expect(t).toBeTruthy(); const k = settle(S, me, t!, foes, [], [])!; c.send(1, { t: 'cast', slot: 'c', x: t!.x, z: t!.z }); g.run(300); const e = g.ev.host.find((q) => q.e === 'cast'), m = g.host.state.enemies.find((q) => q.id === k.id); expect(e).toBeTruthy(); expect(m, 'it is still there').toBeTruthy(); if (e?.e === 'cast' && m) expect(Math.hypot(e.tx - m.x, e.tz - m.z)).toBeLessThan(1.5);
  });
});
