/**
 * One night of Nattsverm on the table: session + picture + interface + sound, alone or with friends. The Game (src/game/game.ts) opens and closes it and owns the room;
 * everything here is wiring, as there: rules in sim, looks in view, words in ui.
 */
import { Vector3 } from 'three';
import type { Engine } from '@/render/engine';
import type { UI } from '@/ui';
import type { NetView } from '@/net';
import { audio } from '@/audio';
import { clamp, damp } from '@/core/math';
import type { L } from '@/core/i18n';
import { Aimer } from '@/game/aimer';
import { pickGround, rayAt } from '@/game/ground';
import { showAim } from '@/view/boards';
import { nightWorld } from './aim-night';
import { settle } from './content/settle';
import type { NightReport, SwarmProfile } from './content/profile';
import type { StageDef } from './stages/types';
import type { SwarmSession, SwarmSetup } from './types';
import { nightPages } from './ui/pages';
import type { NightPauseOptions, NightReportOptions } from './ui/api';
import { createSwarmHud, type SwarmHud } from './ui/hud';
import type { SwarmView } from './view';

export type NetNight = SwarmSession & { net: NetView };
/** What the night cannot decide by itself. */
export interface NightHost {
  engine: Engine; ui: UI; /** nobody else is here: the night is ours to stop */ mine(): boolean;
  /** what stands on the pause page besides resume */ pauseOptions(): Pick<NightPauseOptions, 'onRestart' | 'onQuit' | 'onInvite' | 'onLobby' | 'lobby'>;
  reportOptions(): Pick<NightReportOptions, 'onAgain' | 'onNext' | 'onDesk' | 'onHome' | 'onLobby'>; /** the words over the picture while the line is bad */ note(n: NetView): L | undefined; tr(l: L): string;
  /** the last picture has been looked at long enough and the room has gone on */ recalled(): void; /** the line is gone for good */ lost(code: string | undefined): void;
}

export class NightRun {
  readonly aimer: Aimer; over = false; paused: { close(): void } | null = null; recall = false; private endT = 0; private slow = 1; private hud: SwarmHud; private off: () => void; private banked = false; private told = false; private w = 1; private hgt = 1; private unfit: () => void;
  constructor(private readonly h: NightHost, public session: SwarmSession, public net: NetView | null, readonly stage: StageDef, readonly view: SwarmView, readonly setup: SwarmSetup, private readonly date?: string) {
    const e = h.engine, box = e.container, eye = new Vector3(), fit = (): void => { this.w = box.clientWidth; this.hgt = box.clientHeight; }; fit(); addEventListener('resize', fit); this.unfit = () => removeEventListener('resize', fit); // the size is asked for once: reading it between two writes makes the browser lay out the page again
    const me = this; // the session may be exchanged while the night goes on (inviting friends): always ask the run
    const hand = h.ui.input.pointer; this.aimer = new Aimer(h.ui.input, nightWorld({ session: () => this.session, stage, point: () => (hand.over ? pickGround(e, stage.land, hand.x, hand.y) : null), ray: (y) => rayAt(e, hand.x, hand.y, y), blocked: () => !!this.paused || this.over || this.session.state.phase !== 'play' }), () => h.ui.store.settings);
    this.hud = createSwarmHud({ ui: h.ui, root: h.ui.root, state: session.state, stage, slot: session.slot, input: h.ui.input, get net() { return !!me.net; }, send: (c) => this.session.send(c), project: (x, y, z) => { eye.set(x, y, z).project(e.camera); const px = (eye.x * 0.5 + 0.5) * this.w, py = (0.5 - eye.y * 0.5) * this.hgt; return { x: px, y: py, on: eye.z <= 1 && px > 0 && py > 0 && px < this.w && py < this.hgt }; }, menu: (w) => { if (w === 'pause') this.pause(); } });
    h.ui.lay(this.hud); this.off = h.ui.input.push((slot, a, down, rep) => { if (slot !== 0 || rep || this.over || this.paused) return false; if (!down) { this.aimer.action(a, false); return false; } /* whoever lets go lets go, whatever has come up in the meantime */ const s = this.session.state; if (a === 'pause') { this.pause(); return true; } /* Esc is both; on a pad, cancel is the button that dashes */ if (s.phase !== 'play') return false;
      if (a === 'dash') this.session.send({ t: 'dash' }); else if (this.aimer.action(a, true)) return true; else if (a === 'interact') this.session.send({ t: 'use' }); else if (a === 'speed' && !this.net) this.session.send({ t: 'speed', v: s.speed > 1 ? 1 : 2 }); else if (a === 'ping') { const f = s.heroes[this.session.slot]; this.session.send({ t: 'ping', x: f.x + Math.sin(f.aim) * 4, z: f.z + Math.cos(f.aim) * 4, kind: 0 }); } else return false; return true; });
    e.dof.aperture = 0; audio.enterSwarm(stage.id);
  }
  get ended(): boolean { const p = this.session.state.phase; return p === 'victory' || p === 'defeat'; }
  toast(text: string): void { this.hud.toast(text); }
  /** friends come in: the same world, another session around it */
  swap(s: NetNight): void { this.aimer.cancel('host'); this.session = s; this.net = s.net; }

  pause(): void {
    if (this.paused || this.over) return; const h = this.h, s = this.session, me = this; if (h.mine()) s.paused = true; this.aimer.cancel('page'); audio.ui('open');
    this.paused = nightPages.pause(h.ui, { state: s.state, stage: this.stage, slot: s.slot, isHost: s.isHost, get online() { return !!me.net; }, /* asked again each time: friends may come in while the page is open */ get onRestart() { return h.pauseOptions().onRestart; }, get onInvite() { return h.pauseOptions().onInvite; }, get onLobby() { return h.pauseOptions().onLobby; }, get lobby() { return h.pauseOptions().lobby; }, onQuit: () => h.pauseOptions().onQuit(), onResume: () => this.resume() });
  }
  /** the page has closed itself */
  resume(): void { this.paused = null; this.session.paused = false; }

  /** What was carried home goes into the save, once, however the night ended. */
  bank(): { report: NightReport; before: SwarmProfile; profile: SwarmProfile } | null {
    if (this.banked || this.session.state.time < 5) return null; this.banked = true; const st = this.h.ui.store, before = st.data.swarm, { profile, report } = settle(before, this.session.state, this.session.slot, this.date); st.update((d) => { d.swarm = profile; }); return { report, before, profile };
  }
  finish(): void {
    if (this.over) return; this.over = true; this.aimer.cancel('over'); showAim(null); this.paused?.close(); this.paused = null; const b = this.bank(), h = this.h, s = this.session; this.dropHud(); if (!b) { h.reportOptions().onHome(); return; }
    nightPages.report(h.ui, { state: s.state, stage: this.stage, slot: s.slot, setup: this.setup, online: !!this.net, isHost: s.isHost, ...b, ...h.reportOptions() });
  }

  tick(dt: number): void {
    const { session, view, h } = this, input = h.ui.input, c = input.takeCamera(), s = session.state, me = s.heroes[session.slot];
    if (!this.over) { view.yawOff = clamp(view.yawOff + c.yaw, -180, 180); view.zoom = clamp(view.zoom * c.zoom, 0.6, 1.35); } else view.zoom = damp(view.zoom, 1.3, 0.5, dt);
    const m = this.over || this.paused || !me ? { mx: 0, mz: 0 } : input.move(0, view.yaw, me), aim = this.aimer.frame(dt); if (!this.over) showAim(this.aimer.ui); session.setInput(this.over || this.paused || !me ? m : { ...m, ...aim });
    if (this.net && !session.paused && !this.over && this.paused && h.mine()) session.paused = true;
    this.slow = damp(this.slow, this.ended && this.endT < 1.4 ? 0.35 : 1, 6, dt); session.update(this.net ? dt : h.engine.busy ? 0 : dt * this.slow);
    const ev = session.drain(); view.events(ev); if (!this.over) for (const e of ev) this.hud.event(e); audio.onSwarm(ev, session.state, session.slot); view.update(session.state, session.alpha, dt);
    if (!this.over) this.hud.update(session.state, dt, this.net ? { ping: this.net.rtt, reconnecting: this.net.phase === 'reconnecting', note: this.note() } : undefined);
    audio.setListener(h.engine.focus.x, h.engine.focus.z, view.dist, view.yaw); audio.updateSwarm(this.paused && session.paused ? null : session.state, dt);
    if (this.ended && !this.over && !this.paused) { this.endT += dt; if (this.endT > (s.phase === 'victory' ? 6.5 : 3.2)) this.finish(); } else if (!this.ended) this.endT = 0;   // whoever stays out goes on
    if (this.over && this.recall && (this.endT += dt) > 10) h.recalled();
    if (this.net?.phase === 'ended' && this.net.error && !this.told) { this.told = true; h.lost(this.net.error); }
  }
  private note(): string { const n = this.net && this.h.note(this.net); return n ? this.h.tr(n) : ''; }
  private dropHud(): void { this.off(); this.off = () => {}; this.unfit(); this.aimer.dispose(); this.hud.dispose(); this.h.ui.lay(null); }
  dispose(): void { showAim(null); if (!this.over) { this.bank(); this.dropHud(); } this.over = true; this.view.dispose(); this.session.dispose(); }
}
