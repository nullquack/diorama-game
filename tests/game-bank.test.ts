/** What the game itself does with a run that is left, that goes on under another host, or that is taken up again (src/game/game.ts): the real Game, the real room and the real rules; whatever needs a screen or a loudspeaker is a stand-in. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Rng } from '@/core/rng';
import { applyRun, summarise, type Profile } from '@/content/progress';
import { def } from '@/levels/testbed/def';
import { ManualClock } from '@/net/clock';
import { NetLobby } from '@/net/lobby';
import { LoopNet } from '@/net/transport-loop';
import type { RunSetup } from '@/sim/types';
import { player } from '@/sim/setup';

/** answers to everything, and does nothing */
const any: never = vi.hoisted(() => { const a: unknown = new Proxy(function () { /* nothing */ }, { get: (_, k) => (k === 'then' || k === Symbol.toPrimitive ? undefined : a), set: () => true, apply: () => a, construct: () => a as object }); return a as never; });
const world = vi.hoisted(() => ({ lobby: null as unknown, broken: false }));
vi.mock('@/levels', () => ({ hasLevel: () => true, loadDef: async () => { if (world.broken) throw new Error('no such island'); return (await import('@/levels/testbed/def')).def; } }));
vi.mock('@/view/gameview', () => ({ breathe: async () => undefined, GameView: { create: async () => ({ ctx: { art: {} }, cam: { inIntro: false }, warm: async () => undefined, release: () => ({}), dispose: () => undefined }) } }));
vi.mock('@/view/vfx', () => ({ vfxSettings: {} })); vi.mock('@/view/plots', () => ({ setPlotPreview: () => undefined })); vi.mock('@/audio', () => ({ audio: any })); vi.mock('@/ui/pictures', () => ({ setPainter: () => undefined })); vi.mock('@/ui/files', () => ({ fileReady: () => false })); vi.mock('@/ui/pointer', () => ({ PointerMark: any })); vi.mock('@/swarm/ui', () => ({ openDesk: () => undefined }));
vi.mock('@/game/autoquality', () => ({ AutoQuality: class { set(): void { /* nothing */ } } })); vi.mock('@/game/awake', () => ({ keepAwake: () => undefined })); vi.mock('@/game/ground', () => ({})); vi.mock('@/game/photo', () => ({ PhotoRig: any })); vi.mock('@/game/ready', () => ({ makeReady: async () => undefined }));
vi.mock('@/game/release', async (real) => ({ ...(await real<typeof import('@/game/release')>()), ReleaseWatch: class { /* never any news */ }, isOld: () => false, newestRelease: async () => null, refresh: async () => undefined })); vi.mock('@/game/showcase', () => ({ Showcase: class { take(): null { return null; } async clear(): Promise<void> { /* empty */ } adopt(): void { /* gone */ } } }));
vi.mock('@/net', async (real) => ({ ...(await real<typeof import('@/net')>()), createLobby: () => world.lobby }));
vi.mock('@/ui', async () => {
  const { migrate } = await import('@/ui/store');
  class Fake { data = migrate(null); said: string[] = []; reports = 0; ready = Promise.resolve(); input = any; calm = true; store = this; hud = any;
    get profile(): unknown { return this.data.profile; } get settings(): unknown { return this.data.settings; } onChange(): void { /* nobody listens */ } update(f: (d: unknown) => void): void { f(this.data); } setProfile(p: never): void { this.data.profile = p; }
    toast(t: string): void { this.said.push(t); } loading(): unknown { return { def: () => undefined, progress: () => undefined, team: () => undefined, done: async () => undefined }; } startHud(): unknown { return any; } stopHud(): void { /* gone */ } fail(): void { this.said.push('failed'); }
    /** as the page does it */ result(o: { state: never; localSlots: number[]; date?: string }): void { this.reports++; const P = pages.progress!; this.setProfile(P.applyRun(this.data.profile, P.summarise(o.state, o.localSlots[0], o.date)).profile as never); } }
  return { UI: Fake, MenuFlow: class { constructor() { return any; } } };
});
const pages = vi.hoisted(() => ({ progress: null as null | typeof import('@/content/progress') }));
vi.stubGlobal('document', { getElementById: () => ({}), addEventListener: () => undefined, hidden: false }); vi.stubGlobal('window', {}); vi.stubGlobal('addEventListener', () => undefined); vi.stubGlobal('location', { search: '' });
const { Game } = await import('@/game/game'); pages.progress = { applyRun, summarise } as never;
type Run = { session: { state: ReturnType<typeof sim>['state']; localSlots: number[]; update(dt: number): void; drainEvents(): unknown }; net: { net: { phase: string } } | null; over: boolean };
type G = { run: Run | null; lobby: NetLobby; ui: { store: { profile: Profile }; said: string[]; reports: number }; quit(r: Run): void; finish(r: Run): void; start(r: unknown): Promise<void> };
const sim = (r: Run): { state: import('@/sim/types').GameState } => (r.session as unknown as { sim: { state: import('@/sim/types').GameState } }).sim;

describe('a run that is not over when it is left', { timeout: 60000 }, () => {
  let clock: ManualClock, net: LoopNet, pcs: G[] = [];
  const step = async (ms: number): Promise<void> => { for (const end = clock.now() + ms; clock.now() < end;) { clock.advance(1000 / 60); for (let i = 0; i < 12; i++) await Promise.resolve(); for (const p of pcs) { p.run?.session.update(1 / 60); p.run?.session.drainEvents(); } } };
  const machine = async (key: string): Promise<G> => { const lobby = world.lobby = new NetLobby(net.transport(), { clock, key: key.padEnd(32, '-') }); const g = (await Game.create({ dof: {}, renderer: { domElement: { addEventListener: () => undefined } } } as never)) as unknown as G; expect(g.lobby).toBe(lobby); pcs.push(g); return g; };
  const home = (g: G): { dust: number; runs: number; wins: number; waves: number; xp: number } => { const p = g.ui.store.profile; return { dust: p.dust, runs: p.runs, wins: p.wins, waves: p.wavesCleared, xp: p.heroXp.linnea ?? 0 }; }, NOTHING = { dust: 0, runs: 0, wins: 0, waves: 0, xp: 0 };
  const card = (name: string): { name: string; hero: 'linnea' } => ({ name, hero: 'linnea' });
  /** three of them in wave 7, which has paid nobody anything */
  const party = async (): Promise<[G, G, G, string]> => { const A = await machine('A'), B = await machine('B'), C = await machine('C'), made = A.lobby.create(card('A')); await step(200); const code = await made; for (const [p, n] of [[B, 'B'], [C, 'C']] as const) { void p.lobby.join(code, card(n)); await step(600); } A.lobby.setLevel('testbed', 'proper', 'campaign'); await step(300); B.lobby.setReady(true); C.lobby.setReady(true); await step(300); A.lobby.start(); await step(3000); sim(A.run!).state.wave = 7; await step(1500); expect([A, B, C].map((p) => p.run?.session.state.wave)).toEqual([7, 7, 7]); return [A, B, C, code]; };
  const win = async (host: G): Promise<void> => { Object.assign(sim(host.run!).state, { phase: 'victory', stars: 2 }); await step(1000); for (const p of pcs) if (p.run) { expect(p.run.session.state.phase).toBe('victory'); p.finish(p.run); } };
  beforeEach(() => { const r = new Rng(9); clock = new ManualClock(); net = new LoopNet(clock, () => r.next(), {}); pcs = []; world.broken = false; });

  it('the host leaves: he is paid, and those who play on are not before it is over', async () => {
    const [A, B, C] = await party(); A.quit(A.run!); expect(home(A)).toMatchObject({ runs: 1, wins: 0, waves: 6 }); expect(home(A).dust).toBeGreaterThan(5); expect(A.ui.said).toContain(`${home(A).dust} stardust`); await step(9000); expect([B, C].map((p) => [p.run?.net?.net.phase, p.run?.session.state.wave])).toEqual([['ok', 7], ['ok', 7]]); expect([home(B), home(C)]).toEqual([NOTHING, NOTHING]);
    await win(B); expect(home(B)).toMatchObject({ runs: 1, wins: 1 }); expect(home(C)).toEqual(home(B)); expect([B.ui.reports, C.ui.reports]).toEqual([1, 1]); expect(B.ui.store.profile.paid[0].dust, 'all of it on the page, nothing before').toBe(C.ui.store.profile.paid[0].dust);
  });
  it('a friend leaves and comes back, twice, and has the same in the end as the one who stayed', async () => {
    const [A, B, C, code] = await party(); let first = 0; for (let i = 0; i < 2; i++) { C.quit(C.run!); expect(C.run).toBeNull(); first ||= home(C).dust; expect(home(C)).toMatchObject({ dust: first, runs: 1, waves: 6 }); await step(1500); void C.lobby.join(code, card('C')); await step(4000); expect(C.run?.session.state.wave).toBe(7); } expect(first).toBeGreaterThan(5); expect(C.ui.said.filter((x) => x.includes('stardust'))).toEqual([`${first} stardust`]); await win(A); expect(home(C)).toEqual(home(B)); expect(home(A)).toEqual(home(B));
  });
  it('the same run under a new host cannot be put on the table: then it was left after all, and what was cleared is paid', async () => { const [A, B] = await party(); world.broken = true; const e = vi.spyOn(console, 'error').mockImplementation(() => undefined); A.quit(A.run!); await step(9000); e.mockRestore(); expect(B.run).toBeNull(); expect(home(B)).toEqual(home(A)); });
  it('alone: whoever gives up after a wave gets the page and what it is worth, before that nothing', async () => {
    const g = await machine('S'), setup: RunSetup = { levelId: 'testbed', mode: 'campaign', difficulty: 'proper', seed: 3, mutators: [], players: [player({ playerId: 'local0' })] }, req = { setup, localSlots: [0], online: false }; await g.start(req); g.quit(g.run!); expect([g.run, home(g), g.ui.reports]).toEqual([null, NOTHING, 0]);
    await g.start(req); sim(g.run!).state.wave = 5; const r = g.run!; g.quit(r); expect([r.over, g.ui.reports]).toEqual([true, 1]); expect(home(g)).toMatchObject({ dust: 5, runs: 1, waves: 4 }); await g.start(req); expect(home(g), 'leaving the page does not pay it again').toMatchObject({ dust: 5, runs: 1 }); expect(def.id).toBe('testbed');
  });
});
