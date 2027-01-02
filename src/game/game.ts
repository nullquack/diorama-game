/**
 * The game as a whole: menus over a living diorama ⇄ runs (alone or with friends over the net) ⇄ results.
 * Everything here is wiring; rules live in sim, looks in view, words in ui.
 */
import type { Engine } from '@/render/engine';
import type { LevelDef } from '@/levels/types';
import { hasLevel, loadDef } from '@/levels';
import { leanBy, type LeanBy } from '@/view/camera';
import { breathe, GameView } from '@/view/gameview';
import { vfxSettings } from '@/view/vfx';
import { setPlotPreview, type PlotPreview } from '@/view/plots';
import { aimUi, showAim } from '@/view/boards';
import { createLobby, lastRoom, NetError, netErrorText, netStatusText, type NetLaunch, type NetNotice, type NetSession, type NightLaunch } from '@/net';
import { MenuFlow, UI, type RunRequest } from '@/ui';
import { playAgain, playerCard } from '@/ui/card';
import { audio } from '@/audio';
import { tr, type L } from '@/core/i18n';
import { clamp, damp } from '@/core/math';
import { S } from '@/ui/strings';
import { setPainter } from '@/ui/pictures';
import { PointerMark } from '@/ui/pointer';
import { uiBus, type UiSound } from '@/ui/widgets';
import { fileReady } from '@/ui/files';
import type { Door } from '@/door/api';
import { homeOf } from '@/door/places';
import { applyRun, summarise, worthBanking, type RunSummary } from '@/content/progress';
import { handOf } from '@/sim/setup';
import type { LevelId, RunSetup, SimEvent } from '@/sim/types';
import { AutoQuality } from './autoquality';
import { keepAwake } from './awake';
import { guardWorld, tasteAt } from './aim-guard';
import { Aimer, HOOKS } from './aimer';
import { aimPoint, noticeAt, pickGround, project, rayAt } from './ground';
import { LocalSession, type Session } from './session';
import { PhotoRig } from './photo';
import { makeReady } from './ready';
import { ReleaseWatch, isOld, newestRelease, refresh } from './release';
import { Showcase } from './showcase';
import { Weight } from './weight';
import type { NetNight, NightHost, NightRun } from '@/swarm/run';
import type { NightRequest } from '@/swarm/ui/api';
import type { SwarmSession } from '@/swarm/types';
import type { StageDef } from '@/swarm/stages';
import { openDesk } from '@/swarm/ui';

interface Run {
  session: Session; net: NetSession | null; view: GameView; def: LevelDef; hud: ReturnType<UI['startHud']>; req: RunRequest; aimer: Aimer; weight: Weight;
  /** seconds since victory or defeat, and that the island has begun to tell of it */ endT: number; ends: boolean; over: boolean; paused: ReturnType<UI['pause']> | null; photo: PhotoRig | null; slow: number;
  /** guest: the host is waiting in the lobby */ recall?: boolean; /** guest: has been told that the host is gone */ told?: boolean;
}

/** in the corner, when a run is banked without a page of its own (growth.md 10.2) */
const TAKEN: L = { en: '{n} stardust', no: '{n} stjernestøv' };
const NEWS: Record<NetNotice['t'], L> = { joined: { en: '{n} joined', no: '{n} ble med' }, back: { en: '{n} is back', no: '{n} er tilbake' }, left: { en: '{n} left', no: '{n} gikk' }, kicked: { en: '{n} left', no: '{n} gikk' }, away: { en: '{n} lost the connection', no: '{n} mistet forbindelsen' } };

export class Game {
  readonly ui: UI; readonly flow: MenuFlow; readonly show: Showcase; readonly auto: AutoQuality;
  private lobby = createLobby(); private run: Run | null = null; /** the other game, the Night Horde: never at the same time */ private night: NightRun | null = null; private loading = 0; private token = 0; private away = false; /** said when the next run is on the table */ private news: string | null = null;
  private readonly mark: PointerMark;

  private constructor(readonly engine: Engine) {
    this.ui = new UI(document.getElementById('ui')!, document.getElementById('stage')!);
    this.show = new Showcase(engine); this.auto = new AutoQuality(engine);
    this.flow = new MenuFlow(this.ui, {
      // some hosts (claude.ai artifacts) block WebRTC altogether: offer playing alone only
      lobby: import.meta.env.VITE_OFFLINE ? null : this.lobby, lastRoom,
      desk: openDesk, startNight: (req) => { if (!req.online) void this.startNight(req); },
      startRun: (req) => { if (!req.online) void this.start(req); },          // online runs arrive through lobby.onLaunch on every machine
      backdrop: (_level, view) => { this.show.view = view; return this.show.level; },   // choosing builds nothing: what stands there stays
      portrait: (hero, rect, color) => this.show.portrait(hero, rect, color ?? this.ui.store.data.color), live: (what, rect) => this.show.live(what, rect),
      onReload: () => { void newestRelease(5000).then((n) => refresh(n, true)); },
    });
    setPainter({
      hero: async (id, kind) => { const m = await import('@/view/figures/picture'); return m.heroPicture(engine.renderer, id, m.PICTURES[id][kind]); },
      pest: async (id) => (await import('@/view/pests/picture')).pestPicture(engine.renderer, id, { size: 320 }),
    });
    this.ui.onSound = (id) => audio.ui(id); this.mark = new PointerMark(this.ui.root, this.ui.input);
    // the weapon by itself, or not: V turns it in the middle of a fight, and it stays that way
    HOOKS.sound = (id) => uiBus.sound(id as UiSound); HOOKS.auto = (on, device) => { const s = this.ui.store.settings; this.ui.store.set('autoAttack', { ...s.autoAttack, [device]: on }); this.run?.hud.toast(tr(on ? S.row.autoOn : S.row.autoOff)); }; HOOKS.mayAuto = () => !this.night;   // by night all weapons look after themselves, and there is nothing to turn
    this.ui.store.onChange(() => this.applySettings()); this.applySettings();
    this.lobby.card = () => playerCard(this.ui.store);   // what the room asks for in the moment a run starts
    this.lobby.onLaunch = (l) => this.launch(l); this.lobby.onNight = (l) => { void this.launchNight(l); };
    this.lobby.onHanded = (from, to) => { this.news = tr(to === null ? netStatusText.handedToYou : netStatusText.handed, { host: from, name: to ?? '' }); this.run?.hud.toast(this.news); this.night?.toast(this.news); };
    // an old page cannot fetch pieces of itself that a new release has replaced, and cannot play with friends who have the new one: get it, keeping the address
    this.lobby.onOutdated = () => { void newestRelease(5000).then((n) => { if (isOld(n)) void refresh(n); }); };
    new ReleaseWatch((n) => { if (this.idle) void refresh(n); }, (n) => { if (!this.run && !this.night) void refresh(n); });
    this.lobby.onRunOver = () => {   // guests: the host went back to the lobby. After a finished run they first get their report, then follow; the host cannot start again without them.
      const w = this.night; if (w?.net) { if (w.ended || w.over) w.recall = true; else this.leave(() => this.flow.lobby()); return; }
      const r = this.run; if (!r?.net) return; if (!r.paused && (r.session.state.phase === 'victory' || r.session.state.phase === 'defeat')) r.recall = true; else this.leave(() => this.flow.lobby());
    };
    this.ui.input.onTap = (x, y, kind, ms) => this.tap(x, y, kind, ms);
    const wake = (): void => { void audio.init(); };
    for (const ev of ['pointerdown', 'keydown', 'touchend'] as const) addEventListener(ev, wake, { once: true, capture: true });
    // how a run ends may be hurried along when it has gone on for a moment: any key, button, click or tap
    const hurry = (): void => { const r = this.run; if (r?.ends && !r.over && !r.paused && !r.photo && r.endT > 1.5) r.view.ending.skip(); }; for (const ev of ['pointerdown', 'keydown'] as const) addEventListener(ev, hurry, { capture: true }); this.ui.input.push((_slot, _a, down) => { if (down) hurry(); });
    // nobody at the table: a game of one's own waits, also when it had not quite begun
    const gone = (): void => { this.away = true; this.wait(); }; addEventListener('blur', gone); addEventListener('focus', () => { this.away = false; }); document.addEventListener('visibilitychange', () => { if (document.hidden) gone(); else this.away = false; });
    this.ui.input.onPadLost = () => { if (!(this.run && !this.run.over) && !(this.night && !this.night.over)) return; this.wait(); this.ui.toast(tr(S.hud.padLost)); };
    engine.renderer.domElement.addEventListener('webglcontextlost', () => { this.wait(); let n = 0; const look = (): void => { if (!engine.renderer.getContext().isContextLost()) return; n = document.hidden ? 0 : n + 1; if (n > 3) this.ui.fail('context'); else setTimeout(look, 1000); }; look(); });   // often it comes back by itself, at the latest when the page is in view again
  }
  /** Nothing would be lost if the page were loaded anew. */
  private get idle(): boolean { return !this.run && !this.night && !this.loading && (this.lobby.state.status === 'idle' || this.lobby.state.status === 'error'); }
  /** Nobody else is in this game: it is ours to stop. Also true for a run that is open to friends as long as none is here; one whose line is down (`away`) finds it standing still. */
  private mine(r: { net: unknown; session: { isHost: boolean } }): boolean { const l = this.lobby.state; return !r.net || (r.session.isHost && !l.players.some((p) => p.id !== l.selfId && !p.away)); }
  /** … and nobody has a figure to come back to either: the room can be closed without a word. */
  private solo(r: { net: unknown; session: { isHost: boolean } }): boolean { return !r.net || (r.session.isHost && this.lobby.state.players.length < 2); }
  private wait(): void { const w = this.night; if (w && this.mine(w)) { w.pause(); return; } const r = this.run; if (r && this.mine(r) && !r.over && !r.paused && !r.photo) this.pause(); }
  static async create(engine: Engine): Promise<Game> { const g = new Game(engine); await g.ui.ready; audio.setScene('menu'); await makeReady(g.show, g.pickDisplay()); const door = window.__door; if (!door || door.gone) g.flow.start(); else void g.arrive(door); return g; }
  /** The page's loading screen opens on the diorama; the menu stands behind it, in the same place as the name on it, before that is taken away. */
  private async arrive(door: Door): Promise<void> { await door.open(); this.ui.root.classList.add('v-arrive'); this.flow.start(); await new Promise<void>((r) => { requestAnimationFrame(() => requestAnimationFrame(() => r())); }); door.close(); setTimeout(() => { this.ui.root.classList.remove('v-arrive'); /* or the page would only now make its entrance */ for (const e of this.ui.root.querySelectorAll('.screen')) for (const a of e.getAnimations()) a.finish(); }, 1200); }

  // ---------------------------------------------------------------- settings
  private applySettings(): void {
    const s = this.ui.store.settings; audio.setVolumes({ master: s.master, music: s.music, sfx: s.sfx, ambience: s.ambience });
    vfxSettings.damageNumbers = s.damageNumbers ? 'all' : 'off'; vfxSettings.shake = this.ui.calm ? 0 : s.shake; vfxSettings.reduceFlashes = this.ui.calm; /* the name of a reaction over the one it happens to: fx/react.ts, reactWord */ (vfxSettings as { words?: boolean }).words = s.words; this.ui.input.mirror = s.touchSwap; this.auto.set(s.quality);
  }
  /** The island behind the title: the same one the loading page has flown to. */
  private pickDisplay(): LevelId { const st = this.ui.store, id = homeOf(st.profile.levels, st.data.lastLevel) as LevelId; return hasLevel(id) ? id : 'cove'; }
  /** The diorama of the run just left is there already; otherwise its picture hangs there. Nothing is built while somebody waits for a menu. */
  private menuScene(): void { audio.setScene('menu'); const d = this.ui.store.data, night = `swarm/${d.swarm.last.stage}.webp`; this.show.cloth = d.lastGame === 'swarm' && fileReady(night) ? night : `previews/${this.pickDisplay()}.webp`; }

  // ---------------------------------------------------------------- starting
  private async start(req: RunRequest): Promise<void> {
    if (this.loading) return; this.loading++; const me = ++this.token;
    this.flow.close(); audio.prepare(req.setup.levelId); const load = this.ui.loading({ levelId: req.setup.levelId });
    try {
      this.endRun(); await breathe(); const def = await loadDef(req.setup.levelId); load.def(def);
      const session = new LocalSession(req.setup, def);
      const view = await this.assemble(me, def, () => session, (p) => load.progress(p)); if (!view) return; load.progress(1);
      this.enter({ session, net: null, view, def, req }); void load.done();
    } catch (e) { console.error(e); await load.done(); this.ui.fail('crash', String((e as Error)?.stack ?? e)); }
    finally { this.loading--; }
  }
  private bench: Promise<void> = Promise.resolve(); private made: GameView | null = null;
  /** There is one plinth, so one diorama is put together at a time. Null when a newer run has taken its place meanwhile. */
  private async assemble(me: number, def: LevelDef, open: () => Session, progress: (p: number) => void): Promise<GameView | null> {
    const before = this.bench; let free!: () => void; this.bench = new Promise((r) => { free = r; }); await before;
    try {
      const here = me === this.token ? this.show.take(def.id) : null; if (!here && me === this.token) await this.show.clear(); if (me !== this.token) return null; this.scrap();
      const session = open(), view = this.made = await GameView.create(this.engine, def, session.state, session.localSlots, progress, here); progress(0.88);
      await view.warm(session.state); if (me !== this.token) { this.scrap(); return null; } return view;
    } finally { free(); }
  }
  /** Built, but never played. */
  private scrap(): void { this.made?.dispose(); this.made = null; this.madeNight?.dispose(); this.madeNight = null; }
  /** Host and guests alike; may also interrupt a run when rejoining. */
  private async launch(l: NetLaunch): Promise<void> {
    this.loading++; const me = ++this.token; this.flow.close(); audio.prepare(l.setup.levelId); const load = this.ui.loading({ levelId: l.setup.levelId });
    const team = (): void => load.team(l.players.filter((p) => p.id !== this.lobby.state.selfId && !p.away).map((p) => ({ name: p.name, progress: p.progress, color: p.color, slot: Math.max(0, l.setup.players.findIndex((x) => x.playerId === p.id)) }))), off = l.late ? (): void => {} : this.lobby.onChange(team);
    let owed: RunSummary | null = null;
    try {
      owed = this.endRun(l.setup); await breathe(); const def = await loadDef(l.setup.levelId); if (me !== this.token) return; load.def(def); l.progress(0.1);
      let session!: NetSession; const view = await this.assemble(me, def, () => (session = l.createSession(def)), (p) => { load.progress(p); l.progress(p * 0.9); }); if (!view) return; load.progress(1); l.progress(1);
      try { await l.ready(); } catch { if (me !== this.token) return; this.scrap(); await load.done(); if (me === this.token) { this.menuScene(); this.flow.lobby(); } return; }
      if (me !== this.token) return;
      this.enter({ session, net: session, view, def, req: { setup: l.setup, localSlots: session.localSlots, online: true } }); owed = null; void load.done(); if (this.news) { this.ui.toast(this.news, 7000); this.news = null; }
    } catch (e) {
      if (me !== this.token) { console.warn(e); return; }
      if (e instanceof NetError) { await load.done(); this.lobby.leave(); this.leave(() => this.flow.menu()); this.ui.toast(tr(netErrorText[e.code])); return; }
      console.error(e); await load.done(); this.lobby.leave(); this.ui.fail('crash', String((e as Error)?.stack ?? e)); }
    finally { if (owed) this.bank(owed); off(); this.loading--; }
  }
  private enter(r: Pick<Run, 'session' | 'net' | 'view' | 'def' | 'req'>): void {
    const { session, view, def } = r, cam = this.engine, input = this.ui.input, hand = input.pointer; this.made = null;
    const run: Run = this.run = { ...r, hud: null!, aimer: null!, weight: new Weight({ now: () => cam.time, on: () => this.ui.store.settings.hitPause && !this.ui.calm, kick: (k) => view.ctx.vfx.addShake(k, true), rumble: (k, ms) => input.rumble(0, k, ms) }), endT: 0, ends: false, over: false, paused: null, photo: null, slow: 1 };
    // the session may be exchanged while the run goes on (see `invite`): always ask the run
    const aimer = run.aimer = new Aimer(input, guardWorld({ session: () => run.session, def, point: () => { const s = run.session, h = s.state.heroes[s.slot]; return hand.seen && h ? aimPoint(cam, def, hand.x, hand.y, h) : null; }, ray: (y) => rayAt(cam, hand.x, hand.y, y), blocked: () => this.busy(run), press: () => this.whose(run) }), () => this.ui.store.settings);
    run.hud = this.ui.startHud({
      def, localSlots: session.localSlots, get online() { return !!run.net; }, canSpeed: session.isHost,
      send: (slot, cmd) => run.session.send(slot, cmd), project: (x, y, z) => project(cam, x, y, z), notice: (gate) => noticeAt(cam, gate), opening: () => view.cam.inIntro,
      onPreview: (_i, p) => setPlotPreview(p), onPause: () => this.pause(), pick: (x, y) => pickGround(cam, def, x, y), hand: () => handOf(run.req.setup, run.session.slot), aim: (a, down) => { aimer.action(a, down); },
    });
    this.engine.dof.aperture = 0.25; audio.setScene(def.id);
    const shot = view.ctx.art.beauty?.[0]; if (shot && !this.ui.calm) view.cam.startIntro(shot);
    this.ui.store.update((d) => { d.lastLevel = def.id; });
    if (run.net) this.listen(run, run.net); keepAwake(true);
    if (this.away) this.wait();
  }
  private listen(r: Run, net: NetSession): void {
    net.net.on((n) => { if (n) r.hud.toast(tr(NEWS[n.t], { n: n.name })); });
  }
  /** Something lies over the run that has the keys: nothing is aimed meanwhile. */
  private busy(r: Run): boolean { if (r.paused || r.photo || r.over) return true; const s = r.session, d = s.state.draft; return r.hud.menuOpen || !!d && !!d.options[s.slot]?.length && d.picked[s.slot] === null; }
  /** The site or the gadget under the pointer, null = free ground. */
  private under(r: Run, x: number, z: number): { plot: number; mech: number } | null {
    const near = (a: { x: number; z: number }, m: number): boolean => Math.hypot(a.x - x, a.z - z) < m, plot = r.def.plots.findIndex((p) => near(p, 2)), mech = plot >= 0 ? -1 : r.def.mechs.findIndex((m) => m.kind === 'interact' && near(m, 2.2)); return plot >= 0 || mech >= 0 ? { plot, mech } : null;
  }
  /** Whose is a click just here? Between the waves the sites and gadgets have it, in a wave the weapon. Who walks by clicking has to hold it a moment before it is an attack. */
  private whose(r: Run): 'attack' | 'world' | 'late' {
    const s = this.ui.store.settings, p = this.ui.input.pointer, calm = r.session.state.phase === 'build'; if (calm) { const hit = pickGround(this.engine, r.def, p.x, p.y); if (hit && this.under(r, hit.x, hit.z)) return 'world'; } return s.clickWalk && (calm || s.autoAttack.kbm) ? 'late' : 'attack';
  }

  // ---------------------------------------------------------------- during a run
  private pause(): void {
    const r = this.run; if (!r || r.paused || r.over || r.photo) return; if (this.mine(r)) r.session.paused = true; r.aimer.cancel('page'); audio.ui('open'); const lobby = this.lobby;
    r.paused = this.ui.pause({
      state: r.session.state, localSlots: r.session.localSlots, online: !!r.net, isHost: r.session.isHost,
      onResume: () => { r.paused = null; r.session.paused = false; },
      onRestart: () => { r.paused = null; if (r.net) { this.lobby.endRun(); this.lobby.start(); } else void this.start(this.again(r.req)); },
      onQuit: () => { r.paused = null; this.quit(r); },
      onPhoto: () => { r.paused = null; this.photo(); },
      ...(this.canInvite(r) ? { onInvite: () => this.invite(r) } : {}), ...(r.net && r.session.isHost ? { onLobby: () => { r.paused = null; this.lobby.endRun(); this.leave(() => this.flow.lobby()); } } : {}), get lobby() { return r.net ? lobby : null; },
    });
  }
  /** Leaving in the middle. Friends play on without us; a run of our own that counts for something gets its report. */
  private quit(r: Run): void {
    if (r.net && !this.solo(r)) { if (r.session.isHost) this.lobby.handOver(); else this.lobby.leave(); this.leave(() => this.flow.menu()); return; }
    if (this.unbanked(r)) this.finish(r); else { this.lobby.leave(); this.leave(() => this.flow.cabinet()); }
  }
  private canInvite(r: Run): boolean { return !import.meta.env.VITE_OFFLINE && !r.net && r.req.setup.mode !== 'daily' && r.session instanceof LocalSession && (r.session.state.phase === 'build' || r.session.state.phase === 'wave'); }
  /** Open the run on the table to friends: the same world goes on, only the session around it changes. The world stands still until the player goes back to it. */
  private async invite(r: Run): Promise<string> {
    const old = r.session as LocalSession; if (r.net) return this.lobby.state.code;
    const net = await this.lobby.openRun(this.flow.profile(), () => ({ setup: r.req.setup, def: r.def, slot: old.slot, sim: old.sim, alpha: old.alpha, paused: old.paused }));
    if (this.run !== r) { this.lobby.leave(); throw new NetError('unknown', 'run is over'); }
    r.aimer.cancel('host'); r.session = r.net = net; this.listen(r, net); return this.lobby.state.code;
  }
  private photoPage: ReturnType<UI['photo']> | null = null;
  private photo(): void {
    const r = this.run; if (!r) return; if (this.mine(r)) r.session.paused = true; r.aimer.cancel('photo'); r.hud.setHidden(true);
    const rig = r.photo = new PhotoRig(this.engine, r.view, r.def);
    this.photoPage = this.ui.photo({
      day: this.engine.day, aperture: rig.aperture, focus: rig.focus, fov: rig.fov, onChange: (p) => rig.set(p),
      capture: () => new Promise((ok, no) => { this.engine.render(); this.engine.renderer.domElement.toBlob((b) => (b ? ok(b) : no(new Error('capture'))), 'image/png'); }),
      onExit: () => { this.photoPage = null; rig.end(); r.photo = null; r.session.paused = false; r.hud.setHidden(false); },
    });
  }
  /** The same again, with what has been won since. */
  private again(req: RunRequest): RunRequest { return playAgain(req, this.ui.store); }
  private finish(r: Run): void {
    r.over = true; r.aimer.cancel('over'); showAim(null); keepAwake(false); this.ui.stopHud(); if (r.net && this.solo(r)) { this.lobby.leave(); r.net = null; } const s = r.session.state; const go = (id: LevelId): void => { void this.start(this.again({ ...r.req, setup: { ...r.req.setup, levelId: id, mode: 'campaign', mutators: [] } })); };
    this.ui.result({
      state: s, def: r.def, localSlots: r.session.localSlots, online: !!r.net, isHost: r.session.isHost, date: r.req.date,
      onNext: r.net ? undefined : go, onRetry: () => { if (r.net) { this.lobby.endRun(); this.leave(() => this.flow.lobby()); } else void this.start(this.again(r.req)); },
      onCabinet: () => { if (r.net) { this.lobby.leave(); } this.leave(() => this.flow.cabinet()); },
      onPage: r.net ? undefined : (p) => this.leave(() => { this.flow.cabinet(); if (p !== 'map' && p !== 'daily' && p !== 'weekly') this.flow.open(p); }),
      onEndless: r.net || s.phase !== 'victory' ? undefined : () => { void this.start(this.again({ ...r.req, setup: { ...r.req.setup, mode: 'endless', mutators: [] } })); },
      onLobby: r.net ? () => { if (r.session.isHost) this.lobby.endRun(); this.leave(() => this.flow.lobby()); } : undefined,
    });
  }
  /** Whoever leaves takes home what was cleared so far (growth.md 5.4). */
  private unbanked(r: Run): boolean { return !r.over && worthBanking(r.session.state); }
  private bank(s: RunSummary): void { const { profile, gains } = applyRun(this.ui.store.profile, s); this.ui.store.setProfile(profile); if (gains.dustSum > 0) this.ui.toast(tr(TAKEN, { n: gains.dustSum })); }
  /** `next`: what is played now. Is it the same run under another host, then it is not over, and what it would pay is handed back: the caller banks it if nothing comes of that. */
  private endRun(next?: RunSetup): RunSummary | null {
    const w = this.night; if (w) { this.night = null; keepAwake(false); w.dispose(); }
    const r = this.run; if (!r) return null; this.run = null; keepAwake(false); const was = r.req.setup, s = this.unbanked(r) ? summarise(r.session.state, r.session.localSlots[0], r.req.date) : null, goesOn = !!next && next.seed === was.seed && next.levelId === was.levelId;
    r.photo?.end(); r.aimer.dispose(); r.weight.clear(); this.mark.clear(); showAim(null); setPlotPreview(null); this.ui.stopHud(); this.show.adopt(r.def, r.view.release()); r.session.dispose(); if (s && !goesOn) this.bank(s); return goesOn ? s : null;
  }
  // ---------------------------------------------------------------- the other game: a night of the Night Horde (src/swarm/run.ts)
  private async startNight(req: NightRequest): Promise<void> {
    if (this.loading) return; this.loading++; const me = ++this.token; this.flow.close(); audio.prepareSwarm(req.setup.stage); const load = this.ui.loading({ stage: req.setup.stage });
    try {
      this.endRun(); await breathe(); const [{ loadStage }, { LocalSwarmSession }] = await Promise.all([import('@/swarm/stages'), import('@/swarm/session')]), stage = await loadStage(req.setup.stage); load.stage(stage);
      const session = new LocalSwarmSession(req.setup, stage), view = await this.assembleNight(me, stage, () => session, (p) => load.progress(p)); if (!view) return; load.progress(1);
      await this.enterNight(req, session, null, stage, view); void load.done();
    } catch (e) { console.error(e); await load.done(); this.ui.fail('crash', String((e as Error)?.stack ?? e)); }
    finally { this.loading--; }
  }
  private madeNight: NightRun['view'] | null = null;
  private async assembleNight(me: number, stage: StageDef, open: () => SwarmSession, progress: (p: number) => void): Promise<NightRun['view'] | null> {
    const before = this.bench; let free!: () => void; this.bench = new Promise((r) => { free = r; }); await before;
    try {
      if (me === this.token) await this.show.clear(); if (me !== this.token) return null; this.scrap(); const { SwarmView } = await import('@/swarm/view');
      const session = open(), view = this.madeNight = await SwarmView.create(this.engine, stage, session.state, session.slot, progress); progress(0.88);
      await view.warm(session.state); if (me !== this.token) { this.scrap(); return null; } return view;
    } finally { free(); }
  }
  private async launchNight(l: NightLaunch): Promise<void> {
    this.loading++; const me = ++this.token; this.flow.close(); audio.prepareSwarm(l.setup.stage); const load = this.ui.loading({ stage: l.setup.stage });
    const team = (): void => load.team(l.players.filter((p) => p.id !== this.lobby.state.selfId && !p.away).map((p) => ({ name: p.name, progress: p.progress, color: p.color, slot: Math.max(0, l.setup.players.findIndex((x) => x.playerId === p.id)) }))), off = l.late ? (): void => {} : this.lobby.onChange(team);
    try {
      this.endRun(); await breathe(); const stage = await (await import('@/swarm/stages')).loadStage(l.setup.stage); if (me !== this.token) return; load.stage(stage); l.progress(0.1);
      let session!: NetNight; const view = await this.assembleNight(me, stage, () => (session = l.createSession(stage)), (p) => { load.progress(p); l.progress(p * 0.9); }); if (!view) return; load.progress(1); l.progress(1);
      try { await l.ready(); } catch { if (me !== this.token) return; this.scrap(); await load.done(); if (me === this.token) { this.menuScene(); this.flow.lobby(); } return; }
      if (me !== this.token) return; await this.enterNight({ setup: l.setup, online: true }, session, session, stage, view); void load.done(); if (this.news) { this.ui.toast(this.news, 7000); this.news = null; }
    } catch (e) {
      if (me !== this.token) { console.warn(e); return; }
      if (e instanceof NetError) { await load.done(); this.lobby.leave(); this.leave(() => this.flow.menu()); this.ui.toast(tr(netErrorText[e.code])); return; }
      console.error(e); await load.done(); this.lobby.leave(); this.ui.fail('crash', String((e as Error)?.stack ?? e)); }
    finally { off(); this.loading--; }
  }
  private async enterNight(req: NightRequest, session: SwarmSession, net: NetNight | null, stage: StageDef, view: NightRun['view']): Promise<void> {
    const { NightRun: N } = await import('@/swarm/run'), room = (): void => { this.lobby.endRun(); this.leave(() => this.flow.lobby()); }; this.madeNight = null; let run!: NightRun;
    const again = (to: Partial<NightRequest['setup']> = {}): void => { void this.startNight({ ...req, setup: { ...req.setup, ...to, seed: req.setup.mode === 'daily' ? req.setup.seed : (req.setup.seed * 48271 + 11) >>> 0, players: this.flow.nightPlayers(req.setup.players) } }); };
    const host: NightHost = {
      engine: this.engine, ui: this.ui, mine: () => this.mine(run), tr, note: (n) => (n.hostPaused && !run.session.isHost ? netStatusText.hostPaused : n.phase === 'lagging' ? netStatusText.lagging : undefined),
      pauseOptions: () => ({
        ...(run.net ? {} : { onRestart: () => again() }), onQuit: () => { if (run.net && !this.solo(run)) { if (run.session.isHost) this.lobby.handOver(); else this.lobby.leave(); this.leave(() => this.flow.nightDesk()); } else { this.lobby.leave(); run.net = null; run.finish(); } },
        ...(!import.meta.env.VITE_OFFLINE && !run.net && req.setup.mode !== 'daily' && !run.ended ? { onInvite: () => this.inviteNight(run, req) } : {}), ...(run.net && run.session.isHost ? { onLobby: room } : {}), lobby: run.net ? this.lobby : null,
      }),
      reportOptions: () => { if (run.net && this.solo(run)) { this.lobby.leave(); run.net = null; } keepAwake(false); const off = (): void => { if (run.net) this.lobby.leave(); };
        return { onAgain: () => { if (run.net) room(); else again(); }, onNext: (stage, night) => { if (run.net) { this.lobby.setNight({ stage, night, mode: 'night', vows: [...req.setup.vows] }); room(); } else again({ stage, night }); }, onDesk: () => { off(); this.leave(() => this.flow.nightDesk()); }, onHome: () => { off(); this.leave(() => this.flow.menu()); }, onLobby: run.net ? () => { if (run.session.isHost) room(); else this.leave(() => this.flow.lobby()); } : undefined }; },
      recalled: () => this.leave(() => this.flow.lobby()),
      lost: (code) => { const text = tr(netErrorText[code as keyof typeof netErrorText] ?? netErrorText.unknown); if (run.over) this.ui.toast(text); else { this.leave(() => this.flow.nightDesk()); this.ui.toast(text, 9000); } },
    };
    run = this.night = new N(host, session, net?.net ?? null, stage, view, req.setup, req.date); if (net) this.listenNight(run, net); keepAwake(true); if (this.away) this.wait();
  }
  private listenNight(r: NightRun, net: NetNight): void { net.net.on((n) => { if (n) r.toast(tr(NEWS[n.t], { n: n.name })); }); }
  private async inviteNight(r: NightRun, req: NightRequest): Promise<string> {
    if (r.net) return this.lobby.state.code; const { LocalSwarmSession } = await import('@/swarm/session'), old = r.session; if (!(old instanceof LocalSwarmSession)) throw new NetError('unknown', 'not ours');
    const net = await this.lobby.openNight(this.flow.profile(), () => ({ setup: req.setup, stage: r.stage, slot: old.slot, sim: old.sim, alpha: old.alpha, paused: old.paused }));
    if (this.night !== r) { this.lobby.leave(); throw new NetError('unknown', 'night is over'); } r.swap(net); this.listenNight(r, net); return this.lobby.state.code;
  }

  private leave(then: () => void): void { this.token++; this.endRun(); this.menuScene(); then(); }

  /** A short click or tap on the ground. ms: how long it was down. */
  private tap(x: number, y: number, kind: 'mouse' | 'touch', ms: number): void {
    const r = this.run; if (!r || r.paused || r.over) return; const hit = pickGround(this.engine, r.def, x, y); if (!hit) return; const input = this.ui.input, set = this.ui.store.settings;
    if (r.photo) { this.photoPage?.setFocus(r.photo.focusOn(hit.x, r.def.height(hit.x, hit.z) + 0.6, hit.z)); return; }
    const s = r.session, h = s.state.heroes[s.slot], calm = s.state.phase === 'build', on = this.under(r, hit.x, hit.z);
    if (on) {
      const open = (): boolean => (on.plot >= 0 ? r.hud.tapPlot(on.plot) : r.hud.tapMech(on.mech)), to = on.plot >= 0 ? r.def.plots[on.plot] : r.def.mechs[on.mech];
      // in a wave a click is a blow: only a very short one, with nobody in the way, at the very spot one stands at, opens something as well
      if (kind === 'mouse' && !calm) { if (ms < 200 && h && r.aimer.ui.lock === 0 && Math.hypot(h.x - to.x, h.z - to.z) < 4) open(); return; }
      if (!open()) input.moveTo(0, to); return;
    }
    if (set.clickWalk && kind === 'mouse' && (calm || set.autoAttack.kbm)) input.moveTo(0, hit);
  }
  /** How far the eye leans toward the hand, this frame. */
  private readonly leaning: LeanBy = { device: 'kbm', sx: 0, sy: 0, aim: 0, pushed: false, reach: 0, yaw: 0, k: 0 }; private readonly way = { x: 0, z: 0 };
  private lean(r: Run): { x: number; z: number } {
    const L = this.leaning, input = this.ui.input, u = r.aimer.ui, p = input.pointer, S = this.ui.store.settings, c = input.stage, w = c.clientWidth || innerWidth, h = c.clientHeight || innerHeight; L.device = input.device(0); L.yaw = r.view.cam.yaw; L.aim = u.more?.aim ?? 0; L.pushed = u.slot > 0 || input.hand(0).m > 0; L.reach = u.spec?.reach ?? 0;
    L.sx = (p.x / w) * 2 - 1; L.sy = (p.y / h) * 2 - 1; L.k = !S.camLean || this.ui.calm || this.busy(r) || r.view.cam.inIntro || L.device === 'kbm' && !p.seen ? 0 : r.session.state.phase === 'build' ? 0.5 : 1; return leanBy(L, this.way);
  }
  /** The cursor and what hangs on it. */
  private point(dt: number): void {
    const r = this.run, w = this.night, u = aimUi;
    if (w) { const me = w.session.state.heroes[w.session.slot]; this.mark.update(dt, { run: !w.paused && !w.over && !!me && w.session.state.phase === 'play', hero: me?.hero ?? null, at: (x, z) => this.onPicture(x, w.stage.land.height(x, z), z) }); return; }
    if (!r) return; const s = r.session.state, h = s.heroes[r.session.slot], run = !r.paused && !r.photo && !r.over && !!h; let hand = false; if (run && s.phase === 'build' && !u.slot && r.aimer.ui.device === 'kbm') { const p = this.ui.input.pointer, hit = p.over ? pickGround(this.engine, r.def, p.x, p.y) : null; hand = !!hit && !!this.under(r, hit.x, hit.z); }
    this.mark.update(dt, { run, hand, plain: this.busy(r), hero: h?.hero ?? null, taste: h?.hero === 'embla' && u.slot === 3 && u.l ? tasteAt(s, u.l) : '', at: (x, z) => this.onPicture(x, r.def.height(x, z), z) });
  }
  private onPicture(x: number, y: number, z: number): { x: number; y: number } | null { const q = project(this.engine, x, y, z); return q.behind ? null : q; }

  /** round trips by hero slot */ private readonly pingBuf: number[] = [];
  private pings(n: NetSession): number[] { const b = this.pingBuf; b.length = 0; for (const p of n.net.players) if (p.slot >= 0) b[p.slot] = p.ping; return b; }
  private note(n: NetSession): L | undefined { const v = n.net; return v.hostPaused && !n.isHost ? netStatusText.hostPaused : v.phase === 'lagging' ? netStatusText.lagging : this.catching(n); }
  /** Somebody who came late picks cards alone, and the wave box is away meanwhile: say why. */
  private catching(n: NetSession): L | undefined {
    const s = n.state, d = s.draft; if (!d || d.options[n.slot]?.length) return undefined; const h = s.heroes.find((x) => d.options[x.id]?.length && d.picked[x.id] === null); if (!h) return undefined;
    const T = netStatusText.catchingUp; return { en: T.en.replace('{name}', h.name), no: T.no.replace('{name}', h.name) };
  }

  // ---------------------------------------------------------------- frame
  tick(dt: number): void {
    this.ui.update(dt); this.ui.fps(this.engine.stats.fps); if (this.night) { this.night.tick(dt); this.point(dt); this.auto.update(dt); return; } const r = this.run;
    if (!r) { if (!this.loading) { this.show.update(dt); this.auto.update(dt); } else { this.show.away(); this.engine.update(dt); } audio.update(null, dt); return; }
    const { session, view, hud, def } = r, input = this.ui.input, rig = view.cam, c = input.takeCamera();
    if (r.photo) { const m = input.move(0, r.photo.yaw); r.photo.update(dt, c, m); }
    else if (!r.over) { const lim = def.camera.turn ?? 180; rig.yawOff = clamp(rig.yawOff + c.yaw, -lim, lim); rig.zoom = clamp(rig.zoom * c.zoom, 0.55, 1.45); }
    else { rig.yawOff += dt * 3.2; rig.zoom = damp(rig.zoom, 1.25, 0.6, dt); }
    const s = session.state;
    if (rig.inIntro && (c.yaw || c.zoom !== 1 || Math.hypot(input.move(0, 0).mx, input.move(0, 0).mz) > 0.2)) rig.skipIntro();
    const free = r.photo || r.over || r.paused, h = s.heroes[session.slot], m = free || !h ? { mx: 0, mz: 0 } : input.move(0, rig.yaw, h); if (Math.hypot(m.mx, m.mz) > 0.2) rig.skipIntro(); const aim = r.aimer.frame(dt); if (!r.over) showAim(r.aimer.ui); session.setInput(session.slot, { mx: m.mx, mz: m.mz, pour: !free && !!h && hud.pour(0), ...(free ? { focus: 0 } : aim) }); const way = this.lean(r); rig.lean(way.x, way.z);
    if (r.net && !session.paused && !r.over && (r.paused || r.photo) && this.mine(r)) session.paused = true;   // the last friend dropped out while our pause page was open
    const ended = s.phase === 'victory' || s.phase === 'defeat'; r.slow = damp(r.slow, ended && r.endT < 1.4 ? 0.35 : 1, 6, dt);
    session.update(r.net ? dt : this.engine.busy ? 0 : dt * r.slow); const ev: SimEvent[] = session.drainEvents();
    view.events(ev); for (const e of ev) if (!r.over) hud.event(e); audio.onEvents(ev, session.state, session.localSlots); r.weight.rest(); if (!r.over && !r.photo) r.weight.day(ev, session.state, session.slot);
    view.update(session.state, session.alpha, dt);
    if (!r.over) hud.update(session.state, dt, r.net ? { ping: r.net.net.rtt, pings: this.pings(r.net), reconnecting: r.net.net.phase === 'reconnecting', note: this.note(r.net) } : undefined);
    audio.setListener(this.engine.focus.x, this.engine.focus.z, rig.dist, rig.yaw, this.engine.time); this.point(dt); audio.update(r.paused || r.photo || (r.over && session.paused) ? null : session.state, dt);
    this.auto.update(dt);
    if (ended && !r.over && !r.paused && !r.photo) { if (!r.ends) { r.ends = true; view.ending.start(s.phase === 'victory'); } r.endT += dt; if (view.ending.update(dt)) this.finish(r); }
    if (r.over && r.recall && (r.endT += dt) > 8.4) { this.leave(() => this.flow.lobby()); return; }
    if (r.over && r.net?.net.error && !r.told) { r.told = true; this.ui.toast(tr(netErrorText[r.net.net.error])); }
    if (r.net && r.net.net.phase === 'ended' && r.net.net.error && !r.over) { const code = r.net.net.error as keyof typeof netErrorText; const text = tr(netErrorText[code] ?? netErrorText.unknown); this.leave(() => this.flow.menu()); this.ui.toast(text, 9000); }
  }
}
