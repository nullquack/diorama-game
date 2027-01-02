/** A night on the host's machine: the one true world, everybody's inputs, and what each guest is told of it. */
import type { StageDef } from '../stages/types';
import { TICK, type MoveInput, type SwarmCommand, type SwarmEvent, type SwarmPlayer, type SwarmSetup, type SwarmState } from '../types';
import { SwarmSim, type SlotCommand } from '../sim';
import { stepSwarmHero } from '../sim/move';
import { HostBase, type BaseOptions, type HostPeer } from '@/net/host-base';
import { writeHead, type InputPacket } from '@/net/protocol';
import type { SwarmNetSession } from '@/net/view';
import { cleanSwarmCommand, isBoundCommand } from './commands';
import { Teller } from './teller';
import { Watch } from './watch';

/** Seconds a figure stands and waits for a lost player: short, for it can be eaten while it stands. */
const LINGER = 1500;
const isMarginal = (e: SwarmEvent): boolean => e.e === 'hit' || e.e === 'fire' || e.e === 'boom' || e.e === 'chain' || e.e === 'pickup' || e.e === 'drop' || e.e === 'die';
export interface SwarmHostOptions extends BaseOptions { /** a night that is already going */ sim?: SwarmSim }
export class SwarmHostSession extends HostBase<SwarmCommand, SwarmPlayer> implements SwarmNetSession {
  readonly sim: SwarmSim; readonly watch: Watch; private m: MoveInput = { mx: 0, mz: 0 }; private cmds: SlotCommand[] = []; private ev: SwarmEvent[] = []; readonly tellers = new Map<string, Teller>();
  constructor(setup: SwarmSetup, readonly stage: StageDef, slot: number, o: SwarmHostOptions = {}) { super(slot, o, LINGER); this.sim = o.sim ?? new SwarmSim(setup, stage); this.watch = new Watch(this.sim.state, (id) => this.sim.world.byId(id)); }
  get state(): SwarmState { return this.sim.state; }
  setInput(m: MoveInput): void { this.m = { ...m }; }
  send(c: SwarmCommand): void { this.cmds.push({ slot: this.slot, c }); }
  drain(): SwarmEvent[] { const e = this.ev; this.ev = []; return e; }
  protected step(): void {
    const s = this.sim.state, still = (): boolean => s.phase === 'draft' || s.phase === 'chest' || s.phase === 'defeat', inputs: (MoveInput | undefined)[] = [], cmds: { slot: number; cmd: SwarmCommand }[] = [], from = new Map<number, { x: number; z: number }>();
    inputs[this.slot] = this.m; const drive = { bound: isBoundCommand, walk: (slot: number, i: MoveInput): void => { const h = s.heroes[slot]; if (!h || still()) return; if (!from.has(slot)) from.set(slot, { x: h.x, z: h.z }); stepSwarmHero(h, i, this.sim.world.grid, TICK); }, flies: (slot: number): boolean => !still() && (s.heroes[slot]?.dashT ?? 0) > 0 };
    for (const p of this.peers.values()) p.consume(drive, inputs as never, cmds); const all = this.cmds; this.cmds = []; for (const c of cmds) all.push({ slot: c.slot, c: c.cmd }); const before = still();
    let ev: SwarmEvent[]; try { ev = this.sim.step(s.heroes.map((_, i) => inputs[i] ?? { mx: 0, mz: 0 }), all); } catch (e) { console.error('swarm step', e); ev = []; }
    for (const [slot, q] of from) { const h = s.heroes[slot]; if (h) { h.px = q.x; h.pz = q.z; } }
    for (const e of ev) this.ev.push(e); if (this.ev.length > 4000) this.ev = this.ev.filter((e) => !isMarginal(e)).slice(-2000); // hidden tab: nobody is draining
    const moved = !before; this.watch.look(ev, moved); for (const t of this.tellers.values()) t.follow(moved);
  }
  protected offer(ms: number): void {
    const now = this.clock.now(), s = this.sim.state; this.lastSend = now; if (this._paused) this.watch.still();
    for (const p of this.peers.values()) {
      const t = this.tellers.get(p.id), link = p.link; if (!t || !link?.open || p.since < p.interval || link.buffered > 48000 || !s.heroes[p.slot]) continue; p.since = 0; // congested: what there is to say is said later, as it is by then
      t.tell(now, (w, seq) => writeHead(w, { run: this.run, seq, base: 0, tick: s.tick, ms, ev: 0, paused: this._paused, live: this.live, used: p.used, low: p.low, cmdAck: p.cmdNext - 1, echo: p.echo, hold: now - p.echoAt }), (d) => { p.bytes += d.length; this.sent += d.length; link.send('fast', d); });
    }
  }
  // ---------- people
  protected get events(): number { return 0; }
  protected clean(c: unknown): SwarmCommand | null { return cleanSwarmCommand(c); }
  protected leaves(slot: number): void { this.sim.removePlayer(slot); this.watch.people(); }
  protected returns(slot: number): void { this.sim.restorePlayer(slot); this.watch.people(); }
  /** a new line, or a page that starts from nothing: whatever was agreed on is forgotten */
  protected joined(p: HostPeer<SwarmCommand>): void { this.tellers.set(p.id, new Teller(p.slot, this.watch, this.clock.now())); }
  protected acknowledge(p: HostPeer<SwarmCommand>, m: InputPacket): void { if (m.ack) this.tellers.get(p.id)?.receipt(m.ack, m.mask); }
  detach(id: string, atOnce = false): void { this.tellers.delete(id); super.detach(id, atOnce); }
  addPlayer(p: SwarmPlayer): number | null { return this.state.heroes.length >= 4 ? null : this.sim.addPlayer(p); }
  /** A stranger does not go on with somebody else's things: they get a figure of their own in that place, as strong as the evening asks for. */
  takeOver(id: string, slot: number, p: SwarmPlayer): number | null { if (!this.state.heroes[slot]) return null; this.detach(id, true); this.peers.delete(id); this.leaves(slot); return this.sim.addPlayer(p, slot); }
}
