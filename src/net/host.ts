/** The host's session: runs the one true Sim, feeds it everybody's inputs and streams snapshots. */
import type { LevelDef } from '@/levels/types';
import { Sim, type SlotCommand } from '@/sim/sim';
import { groundOf } from '@/sim/foes';
import type { Ground } from '@/sim/landing';
import { stepHeroMotion } from '@/sim/move';
import { petStep } from '@/sim/pets';
import { TICK, type Command, type GameState, type MoveInput, type PlayerSetup, type RunSetup, type SimEvent } from '@/sim/types';
import { BitReader, BitWriter } from './bits';
import { buildFrame, diffState, frameToState, isCosmetic, newLives, readFrame, writeEvents, writeFrame, type Frame, type Lives, type LoggedEvent } from './codec';
import { HostBase, type BaseOptions, type HostPeer } from './host-base';
import { cleanCommand, isBound, writeHead, type InputPacket } from './protocol';
import { TABLES } from './schema';
import type { NetSession } from './view';

const RING = 90;
/** Seconds a hero stands and waits for a lost player before stepping off the stage. */
const LINGER = 4000;

export interface HostOptions extends BaseOptions { /** a run that is already going */ sim?: Sim; /** compare every Nth frame with its own encoding; default in dev builds */ selfCheck?: boolean }
export class NetHostSession extends HostBase<Command, PlayerSetup> implements NetSession {
  readonly sim: Sim; readonly online = true as const; private readonly ground: Ground;
  private inputs: (MoveInput | undefined)[] = []; private cmds: SlotCommand[] = []; private ev: SimEvent[] = [];
  private frames = new Map<number, Frame>(); private seq = 0; private prev: Frame | null = null; private lives: Lives = newLives(); private seen: Map<number, number>[] = TABLES.map(() => new Map());
  private log: LoggedEvent[] = []; private evNext = 0; private marks: number[] = [0, 0, 0]; private bodies = new Map<string, Uint8Array>();
  private readonly body = new BitWriter(8192); private readonly head = new BitWriter(64); private warned = new Set<string>(); private readonly selfCheck: boolean;

  readonly localSlots: number[];
  constructor(setup: RunSetup, readonly def: LevelDef, slot: number, o: HostOptions = {}) {
    super(slot, o, LINGER); this.localSlots = [slot]; this.ground = groundOf(def, []); this.sim = o.sim ?? new Sim(setup, def); this.track(); this.selfCheck = o.selfCheck ?? !!import.meta.env?.DEV;
  }
  get state(): GameState { return this.sim.state; }
  setInput(slot: number, i: MoveInput): void { this.inputs[slot] = i; }
  send(slot: number, cmd: Command): void { this.cmds.push({ slot, cmd }); }
  drainEvents(): SimEvent[] { const e = this.ev; this.ev = []; return e; }
  protected step(): void {
    const s = this.sim, inputs = this.inputs.slice(), cmds = this.cmds; this.cmds = []; const fix = new Map<number, { x: number; z: number }>();
    for (const i of Object.keys(inputs)) if (+i !== this.slot) delete inputs[+i];
    const drive = { bound: isBound, flies: (slot: number): boolean => (s.state.heroes[slot]?.dashT ?? 0) > 0, walk: (slot: number, i: MoveInput): void => { const h = s.state.heroes[slot]; if (h) { if (!fix.has(slot)) fix.set(slot, { x: h.x, z: h.z }); stepHeroMotion(h, i, this.def, TICK, s.state.towers); petStep(h, i, TICK, this.ground); } } };
    for (const p of this.peers.values()) p.consume(drive, inputs, cmds);
    let ev: SimEvent[]; try { ev = s.step(inputs, cmds); } catch (e) { console.error('sim.step', e); ev = []; }
    for (const [slot, p] of fix) { const h = s.state.heroes[slot]; if (h) { h.px = p.x; h.pz = p.z; } }
    for (const e of ev) { this.ev.push(e); this.log.push({ i: this.evNext++, tick: s.state.tick, ev: e }); }
    if (this.ev.length > 4000) this.ev = this.ev.filter((e) => !isCosmetic(e)).slice(-2000); // hidden tab: nobody is draining
    this.track();
  }
  /** Remember on which tick every entity appeared and vanished. */
  private track(): void {
    const st = this.sim.state as unknown as Record<string, unknown>, tick = this.sim.state.tick;
    for (let t = 0; t < TABLES.length; t++) {
      const seen = this.seen[t], arr = st[TABLES[t].key]; let n = 0; if (Array.isArray(arr)) for (const o of arr as { id: number }[]) { if (!seen.has(o.id)) this.lives.born[t].set(o.id, tick); seen.set(o.id, tick); n++; }
      if (seen.size > n) for (const [id, at] of seen) if (at !== tick) { seen.delete(id); this.lives.died[t].set(id, tick); this.lives.born[t].delete(id); }
      const d = this.lives.died[t]; if (d.size > 600) for (const [id, at] of d) if (at < tick - 300) d.delete(id);
    }
  }

  // ---------- sending ----------
  protected offer(ms: number): void {
    const now = this.clock.now(), due: HostPeer<Command>[] = []; for (const p of this.peers.values()) if (p.link?.open && p.since >= p.interval) due.push(p);
    if (!due.length) { if (!this.peers.size) this.log.length = 0; return; }
    const f = buildFrame(this.sim.state, ++this.seq, ms, this.evNext, this.prev); this.prev = f; this.frames.set(f.seq, f); this.lastSend = now;
    for (const k of this.frames.keys()) { if (k >= f.seq - RING) break; this.frames.delete(k); }
    const floor = this.marks[0]; this.marks = [this.marks[1], this.marks[2], this.evNext]; this.bodies.clear();
    for (const p of due) { p.since = 0; this.sendTo(p, f, floor, now); }
    let keep = this.evNext; for (const p of this.peers.values()) keep = Math.min(keep, p.ackEv); keep = Math.max(keep, this.evNext - 6000);
    let n = 0; while (n < this.log.length && this.log[n].i < keep) n++; if (n) this.log.splice(0, n);
    if (this.selfCheck && f.seq % 151 === 0) this.verify(f);
  }
  private sendTo(p: HostPeer<Command>, f: Frame, floor: number, now: number): void {
    const link = p.link!; if (link.buffered > 48000) return; // congested: skip, the next one supersedes this anyway
    const base = this.frames.get(p.acked) ?? null;
    if (!base && now - p.fullAt < 900 + p.rtt * 2) return;   // a full picture is on its way on the reliable lane
    const key = (base?.seq ?? 0) + ':' + p.ackEv; let b = this.bodies.get(key);
    if (!b) {
      const w = this.body.reset(); writeFrame(w, base, f, this.lives); let list = this.log.filter((e) => e.i >= p.ackEv && (e.i >= floor || !isCosmetic(e.ev)));
      if (list.length > 160) { let over = list.length - 160; list = list.filter((e) => !(over > 0 && e.ev.e === 'hit' && !e.ev.crit && over--)); over = list.length - 220; if (over > 0) list = list.filter((e) => !(over > 0 && isCosmetic(e.ev) && over--)); }
      writeEvents(w, list, f.tick); b = w.finish(); this.bodies.set(key, b);
    }
    writeHead(this.head.reset(), { run: this.run, seq: f.seq, base: base?.seq ?? 0, tick: f.tick, ms: f.ms, ev: f.ev, paused: this._paused, live: this.live, used: p.used, low: p.low, cmdAck: p.cmdNext - 1, echo: p.echo, hold: now - p.echoAt });
    this.head.raw(b); const msg = this.head.finish(); p.bytes += msg.length; this.sent += msg.length;
    if (base) { p.size += (msg.length - p.size) * 0.05; if (p.interval < 3 && p.size > 1150 * p.interval) p.interval++; else if (p.interval > 1 && p.size < 800 * (p.interval - 1)) p.interval--; link.send('fast', msg); }
    else { p.fullAt = now; link.send('ctl', msg); }
  }
  private verify(f: Frame): void {
    try {
      const w = new BitWriter(8192); writeFrame(w, null, f, this.lives); const bad = diffState(this.sim.state, frameToState(readFrame(new BitReader(w.finish()), null, f.seq, f.tick, f.ms, f.ev, newLives())), false);
      for (const m of bad) { const k = m.replace(/\[\d+\]/g, '[]').split(' ')[0]; if (!this.warned.has(k) && this.warned.size < 20) { this.warned.add(k); console.warn('[net] codec does not carry', m); } }
    } catch (e) { if (!this.warned.has('x')) { this.warned.add('x'); console.warn('[net] codec self-check failed', e); } }
  }

  // ---------- peers ----------
  protected get events(): number { return this.evNext; }
  protected clean(c: unknown): Command | null { return cleanCommand(c, this.def); }
  protected leaves(slot: number): void { this.sim.removePlayer(slot); }
  protected returns(slot: number): void { this.sim.restorePlayer(slot); }
  addPlayer(p: PlayerSetup): number | null { if (this.sim.state.heroes.length >= 4) return null; const s = this.sim.addPlayer(p); this.track(); return s; }
  override takeOver(id: string, slot: number, p: PlayerSetup): number | null { const s = super.takeOver(id, slot, p); if (s !== null) this.sim.reseat(s, p); return s; }
  protected acknowledge(p: HostPeer<Command>, m: InputPacket, now: number): void {
    if (m.ack > p.acked && m.ack <= this.seq) { const f = this.frames.get(m.ack); if (f) { p.acked = m.ack; p.ackEv = Math.max(p.ackEv, f.ev); } } else if (m.ack === 0 && p.acked && now - p.fullAt > 500 + p.rtt * 2) { p.acked = 0; p.fullAt = -1e9; }
  }
}
