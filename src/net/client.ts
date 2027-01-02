/** A guest's session: plays back the host's world, predicts its own hero, and sends inputs and commands. */
import { abilityOf, HEROES as WARDENS, SWING, TALENTS } from '@/content/heroes';
import { paceOf } from '@/content/heroes/saga';
import { shapeOf } from '@/content/shapes';
import type { LevelDef } from '@/levels/types';
import { autoAim, settle } from '@/sim/aim';
import { EARLY, maxCharges } from '@/sim/cast';
import { foesOf, friendsOf, groundOf, towersOf } from '@/sim/foes';
import { again as pressAgain, landing, middle, standOf, type Ground } from '@/sim/landing';
import { carry } from '@/sim/move';
import { busyWith } from '@/sim/pets';
import { Sim } from '@/sim/sim';
import type { HeroX } from '@/sim/world';
import { SLOTS, TICK, type AbilitySlot, type Command, type Form, type GameState, type Hero, type MoveInput, type Projectile, type RunSetup, type SimEvent } from '@/sim/types';
import type { BitReader } from './bits';
import { ClientBase, IDLE, type ClientOptions } from './client-base';
import { entity, readEvents, readFrame, type Frame } from './codec';
import { Predictor, Trigger, type Pending } from './predict';
import { quantInput, type SnapHead } from './protocol';
import { HEROES, TABLES } from './schema';
import { Timeline } from './timeline';
import type { NetSession } from './view';

/** The point of a cast, so fine that both sides reckon from the very same number. */
const fine = (v: number): number => Math.round(v * 64) / 64;
/** The host takes no point further out than this beyond the island, and draws in x and z each by itself (protocol.ts, cleanCommand). */
const OUT = 4.9;
type Cast = Command & { t: 'cast' };
/** A dash or a cast we have asked for. `shown`: seen here already, so the host's word for it says nothing new. */
interface Asked { k: 'dash' | AbilitySlot; again: boolean; cmd: number; at: number; shown: boolean; /** it may be pressed a second time: for so long, back to there */ open?: { sec: number; x: number; z: number } }
/** So long the host may take to answer, and so long a dial stays as we have set it without an answer, ms. */
const ANSWER = 2500, BELIEVED = 1000;
export class NetClientSession extends ClientBase<Pending> implements NetSession {
  readonly online = true as const; readonly state: GameState; readonly timeline: Timeline; readonly predictor: Predictor; readonly localSlots: number[];
  private frames = new Map<number, Frame>(); private dashNext = false; private moveNext: Pick<Pending, 'leap' | 'ride' | 'pet'> = {}; private readonly ground: Ground; private readonly gun = new Trigger();
  /** our own hero as the rules know it: for what nobody sends us, how many of an ability one can have in store */ private readonly kit: HeroX | undefined; /** the edge beyond which nobody can point */ private readonly edge: number;
  /** our own hero as the newest picture from the host has it, not the delayed one that is drawn */ private host: Hero | null = null;
  /** in the order they were sent: effects shown ahead of the host's word, whose echo is swallowed */ private asked: Asked[] = [];
  /** dials and ranks the host's picture does not show yet */ private dials: Asked[] = []; private ranks: { slot: AbilitySlot; form: Form; cmd: number; at: number }[] = []; private shots = new Map<number, { gx: number; gz: number; gy: number; tick: number }>();

  constructor(setup: RunSetup, readonly def: LevelDef, slot: number, o: ClientOptions = {}) {
    super(slot, o); this.localSlots = [slot];
    const sim = new Sim(setup, def), b = def.bounds; this.state = sim.state; this.kit = sim.w.heroes[slot]; this.edge = (b.type === 'rect' ? Math.max(b.hx, b.hz) : b.r) + OUT; this.timeline = new Timeline(this.state); this.timeline.onTick = (k) => this.nudge(k);
    this.predictor = new Predictor(slot, def); this.ground = groundOf(def, []);
  }
  get alpha(): number { return this.timeline.alpha; }
  setInput(slot: number, i: MoveInput): void { if (slot === this.slot) this.input = quantInput(i); }
  /** How far behind this screen is and how long a word takes, in seconds: whoever aims with it looks so far ahead (Brackets, settle, autoAim). */
  get lag(): number { return (this.timeline.delay + this.net.rtt / 2) / 1000 + TICK; }
  send(slot: number, cmd: Command): void {
    if (slot !== this.slot || cmd.t === 'speed' || cmd.t === 'cheat' || this.cmds.length >= 48) return; if (cmd.t === 'cast') cmd = this.pointed(cmd);
    this.command(cmd); const now = this.clock.now();
    if (cmd.t === 'dash') { const { leap, ride } = this.moveNext; if (!leap && !(ride ?? this.predictor.at?.petS === 5)) this.dashNext = true; }   // in the tick of a leap, and in the saddle, the host says no to it
    else if (cmd.t === 'cast') this.foresee(cmd); else if (cmd.t === 'rank') { const n = this.host; if (n && n.points > this.ranks.length && n[`${cmd.slot}R`] < 4) this.ranks.push({ slot: cmd.slot, form: cmd.form ?? 0, cmd: this.cmdId, at: now }); }
  }
  /** Where we stand by our own reckoning, and where the hand points. */
  private me(): Hero | null { const o = this.state.heroes[this.slot], h = this.predictor.at; return o && h ? { ...o, x: h.x, z: h.z, dir: h.dir, petX: h.petX, petZ: h.petZ, petS: h.petS, aim: this.input.atk ? this.input.aim ?? o.aim : o.aim } : o ?? null; }
  /** An ability goes where this player has pointed, and takes whom this player sees there. Without a point: the same rule as the host's, but judged by this picture, and leading by its age. Deciding here lets the effect appear in the right place at once. Of a leap its end goes out (controls.md 7.1), so that both sides come down in the same spot. */
  private pointed(c: Cast): Cast {
    const h = this.me(), n = this.host; let x = c.x, z = c.z, id = c.id ?? 0; if (!h || !n) return c; const slot = c.slot, rank = n[`${slot}R`], form = n[`${slot}F`] as Form, hand = x !== undefined && z !== undefined && Number.isFinite(x + z), i = this.input;
    if (!hand && (rank <= 0 || h.again === 1 + SLOTS.indexOf(slot))) { const d = i.dist || 4; x = h.x + Math.sin(h.aim) * d; z = h.z + Math.cos(h.aim) * d; }
    else if (rank > 0 && h.again !== 1 + SLOTS.indexOf(slot)) {
      const S = shapeOf(abilityOf(h.hero, slot).id, form, rank), one = S.shape === 'unit' || S.shape === 'tower', path = S.shape === 'path', foes = !hand || one && !id ? foesOf(this.state, this.def, S.delay + this.lag) : []; if (!hand) { const q = autoAim(foes, towersOf(this.state), this.ground, h, slot); x = q.x; z = q.z; }
      if (one && !id || path && !hand) { const k = settle(S, standOf(S, h), { x: x!, z: z! }, S.shape === 'tower' ? [] : foes, S.shape === 'tower' ? towersOf(this.state) : [], S.ally ? friendsOf(this.state, this.slot) : []); if (k) { id = k.id; if (one) { x = k.x; z = k.z; } } if (path) { const l = landing(this.ground, h, slot, form, rank, { x: x!, z: z! }, k); x = l.x; z = l.z; } }
    }
    const q = this.drawn(h, x!, z!); return { t: 'cast', slot, x: fine(q.x), z: fine(q.z), ...(id ? { id } : {}) };
  }
  /** Somebody at the edge of the island who points far out points in this direction and no other: the point comes nearer along its own line, before the host would push it aside. */
  private drawn(h: { x: number; z: number }, x: number, z: number): { x: number; z: number } { const E = this.edge, dx = x - h.x, dz = z - h.z; let k = 1; if (Math.abs(x) > E) k = Math.min(k, (Math.sign(x) * E - h.x) / dx); if (Math.abs(z) > E) k = Math.min(k, (Math.sign(z) * E - h.z) / dz); return k < 1 ? { x: h.x + dx * Math.max(0, k), z: h.z + dz * Math.max(0, k) } : { x, z }; }
  /** Show our own ability at once if the last word from the host says it is ready: the gesture, the sound, the dial, and every step it takes us. */
  private foresee(c: Cast): void {
    const by = this.slot, slot = c.slot, i = SLOTS.indexOf(slot), n = this.host, h = this.me(), ask: Asked = { k: slot, again: false, cmd: this.cmdId, at: this.clock.now(), shown: false }; this.asked.push(ask); if (!h || !n || h.state !== 'alive' || !this.live) return; const o = this.state.heroes[by], rank = n[`${slot}R`], form = n[`${slot}F`] as Form, again = ask.again = o.again === 1 + i;
    if (rank <= 0 || !again && (slot === 'r' ? o.rCharge < 1 : o[`${slot}Cd`] > EARLY && o[`${slot}N`] <= 0)) return; const ab = abilityOf(h.hero, slot), S = shapeOf(ab.id, form, rank), p = { x: c.x!, z: c.z! }, id = c.id ?? 0; if (!again && !id && (S.shape === 'unit' || S.shape === 'tower')) return;
    const l = again ? pressAgain(this.ground, { ...h, againX: o.againX, againZ: o.againZ }, slot, form, rank, p) : landing(this.ground, h, slot, form, rank, p, S.shape === 'path' || id ? { id, ...p } : null), ride = ab.id === 'ride', t = middle(l);
    if (ride) this.moveNext.ride = !again; if (l.pl > 0 && (again || !ride)) this.moveNext.leap = carry(l, ab, rank, form); const pet = again ? null : busyWith(h.hero, slot, rank, this.kit?.talents ?? new Set()); if (pet) this.moveNext.pet = pet;
    if (ab.id === 'goldseam' && !again && this.kit?.talents.has('saga8a')) { ask.open = { sec: TALENTS.saga8a.v.again, x: h.x, z: h.z }; o.again = 1 + i; o.againX = h.x; o.againZ = h.z; }   // Turn Around: at once
    const pace = again ? null : paceOf(ab.id, form, rank); if (pace) { const from = this.seq + 2 + Math.round(pace.wait / TICK); this.predictor.pace = { from, to: from + Math.round(pace.dur / TICK) - 1, k: pace.k, full: 0 }; }   // this tick still goes at the old speed
    ask.shown = true; this.dials.push(ask); if (again) { o.again = 0; o.againT = 0; } if (slot !== 'r' && !WARDENS[h.hero].melee && this.gun.shotT !== null) this.gun.shotT = this.time;
    this.show({ e: 'cast', by, hero: h.hero, slot, rank, form, ...this.place(), tx: t.x, tz: t.z, dir: l.shape === 'path' ? l.pd : l.dir, again });
  }
  /** our own hero as he is drawn, and the time that is shown */
  private place(): { x: number; z: number } { const h = this.state.heroes[this.slot]; return { x: h.px + (h.x - h.px) * this.alpha, z: h.pz + (h.z - h.pz) * this.alpha }; }
  private get time(): number { return this.state.time - (1 - this.alpha) * TICK; }
  private show(ev: SimEvent): void { this.mine.add(ev); this.timeline.emit(ev); }
  /** how long after our own hand the host's word for it is shown here, in seconds */
  private get late(): number { return (this.net.rtt + this.timeline.delay) / 1000 + 2 * TICK; }
  /** The weapon goes off: gesture, sound, and a streak from the hand. */
  private shoot(n: Hero): void {
    const h = this.state.heroes[this.slot], d = WARDENS[h.hero], g = this.gun, p = this.place(), e = this.input.focus ? this.state.enemies.find((q) => q.id === this.input.focus) : undefined, aim = this.input.aim ?? h.aim; g.shotT = this.time; let dir = aim, room = h.range; if (e) { const dx = e.x - p.x, dz = e.z - p.z; dir = Math.atan2(dx, dz); room = Math.hypot(dx, dz) - 1; }
    if (d.melee) { const chop = g.step === 3; this.show({ e: 'swing', by: this.slot, step: g.step, ...p, dir, reach: h.range * (chop ? SWING.chopReach : 1), arc: chop ? SWING.chopArc : SWING.arc, dur: n.shotPeriod * (chop ? SWING.rest : 1), up: !!e && e.alt > 1.25 }); return; }
    const x = p.x + Math.sin(dir) * 0.5, z = p.z + Math.cos(dir) * 0.5, y = this.def.height(p.x, p.z) + 1.1; this.show({ e: 'shot', owner: this.slot, kind: d.arrow, x, y, z, dir }); const q = g.streak(h.hero, this.slot, x, y, z, dir, room); if (q) this.state.projectiles.push(q);
  }
  drainEvents(): SimEvent[] {
    const now = this.clock.now(), A = this.asked, p = this.predictor; while (A.length && now - A[0].at > ANSWER) A.shift();
    return this.timeline.drain().filter((e) => {
      if (this.mine.has(e)) return true; const own = this.slot;
      if (e.e === 'dash' && e.by === own) return !this.answer((a) => a.k === 'dash');
      if (e.e === 'cast' && e.by === own) { const shown = this.answer((a) => a.k === e.slot && a.again === e.again); if (!shown && this.gun.shotT !== null) this.gun.shotT = this.time; return !shown; }
      if (e.e === 'denied' && e.by === own) { const i = e.why === 'gold' || e.why === 'hand' ? -1 : A.findIndex((a) => a.k !== 'dash'); if (i >= 0) { const [a] = A.splice(i, 1); this.dials = this.dials.filter((q) => q !== a); } return true; }
      if (this.host && (e.e === 'shot' && e.owner === own && e.kind === WARDENS[this.host.hero].arrow || e.e === 'swing' && e.by === own)) { if (this.gun.heard(now, this.late, this.host)) return false; if (this.gun.shotT !== null) { this.gun.shotT = this.time; if (e.e === 'swing') this.gun.step = e.step; } }
      const by = e.e === 'shot' ? e.owner : e.e === 'pickup' ? e.by : -1; if (by === own && p.ready && 'x' in e) { e.x += p.gapX; e.z += p.gapZ; }
      return true;
    });
  }
  /** The host's word for something of ours: takes it from the list and says whether it has been shown. */
  private answer(is: (a: Asked) => boolean): boolean { const i = this.asked.findIndex(is); return i >= 0 && this.asked.splice(i, 1)[0].shown; }
  private mine = new WeakSet<SimEvent>();

  // ---------- receiving ----------
  protected restart(): void { this.frames.clear(); this.timeline.restart(); }
  protected take(r: BitReader, h: SnapHead, now: number): boolean {
    if (this.frames.has(h.seq)) return false;
    const base = h.base ? this.frames.get(h.base) : null; if (base === undefined) { if (h.seq > this.newest + 60) this.ack = 0; return false; } // we no longer hold that baseline; the next ack repairs it
    const f = readFrame(r, base, h.seq, h.tick, h.ms, h.ev, this.timeline.lives), ev = readEvents(r, h.tick);
    this.frames.set(h.seq, f); if (this.frames.size > 120) for (const k of this.frames.keys()) if (k < h.seq - 100) this.frames.delete(k);
    this.timeline.push(f, now, h.paused || !h.live); this.timeline.addEvents(ev); return true;
  }
  protected fresh(h: SnapHead): void {
    this.ack = h.seq; this.dials = this.dials.filter((a) => a.cmd > h.cmdAck); this.ranks = this.ranks.filter((a) => a.cmd > h.cmdAck); const r = this.timeline.latest?.tabs[HEROES]?.recs.get(this.slot); if (r) this.host = entity(TABLES[HEROES], this.slot, r) as unknown as Hero;
    this.predictor.reconcile(this.frames.get(h.seq)!, this.pending, this.state.towers, h.used); this.stats.error = Math.max(this.stats.error * 0.98, this.predictor.error);
  }

  // ---------- every frame ----------
  protected get speed(): number { const sp = this.timeline.latest?.root.speed; return typeof sp === 'number' ? sp : 1; }
  protected draw(ms: number, real: number, now: number): void {
    this.timeline.advance(now);
    const p = this.predictor, h = this.state.heroes[this.slot], n = this.host; if (!h) return; if (n) this.dial(h, n, real);
    if (this.truth) Object.assign(h, this.truth); p.show(h, this.acc / TICK, this.alpha, ms / 1000, this.state, this.input); if (this.gun.shotT !== null) { h.shotT = this.gun.shotT; if (WARDENS[h.hero].melee) h.step = this.gun.step; }
  }
  /** What is ready, as it will be when the next word of ours arrives: the newest picture, run on by the inputs it has not seen, less what we have pressed since. So nobody waits for a dial that has run out on the host already. */
  private dial(h: Hero, n: Hero, real: number): void {
    const on = this.pending.length * TICK, kit = this.kit; if (kit) kit.h = n; const most = (k: AbilitySlot): number => (kit && n[`${k}R`] > 0 ? maxCharges(kit, k) : 1);
    // who has several in store gets one more when the rest is over, and the next rest begins; who has one has no number at all
    for (const k of ['a', 'b', 'c'] as const) { const all = most(k); let left = n[`${k}Cd`] - on, have = n[`${k}N`]; if (have < all && all > 1 && left <= 0) { have++; left = have < all ? left + n[`${k}CdMax`] : 0; } h[`${k}CdMax`] = n[`${k}CdMax`]; h[`${k}N`] = have; h[`${k}Cd`] = Math.max(0, left); }
    h.rCharge = n.rCharge; h.points = n.points; h.again = n.againT > on ? n.again : 0; h.againT = Math.max(0, n.againT - on); h.againX = n.againX; h.againZ = n.againZ; for (const k of SLOTS) { h[`${k}R`] = n[`${k}R`]; h[`${k}F`] = n[`${k}F`]; }
    this.dials = this.dials.filter((a) => real - a.at < BELIEVED); this.ranks = this.ranks.filter((a) => real - a.at < BELIEVED);
    for (const a of this.dials) { const k = a.k as AbilitySlot; if (a.again) { h.again = 0; h.againT = 0; continue; } if (a.open) { h.againT = Math.max(0, a.open.sec - (real - a.at) / 1000); h.again = h.againT > 0 ? 1 + SLOTS.indexOf(k) : 0; h.againX = a.open.x; h.againZ = a.open.z; } if (k === 'r') h.rCharge = Math.max(0, h.rCharge - 1); else { const have = h[`${k}N`]; h[`${k}N`] = Math.max(0, have - 1); if (have < 1 || h[`${k}Cd`] <= 0) h[`${k}Cd`] = Math.max(0.01, (h[`${k}CdMax`] || abilityOf(h.hero, k).cd[Math.max(0, n[`${k}R`] - 1)]) - (real - a.at) / 1000); } }
    for (const a of this.ranks) { h[`${a.slot}R`]++; if (a.form) h[`${a.slot}F`] = a.form; h.points--; }
  }
  /** `show` overwrites the hero in place, so put the host's delayed position back first; the gap is measured against it. */
  private truth: Pick<Hero, 'x' | 'z' | 'petX' | 'petZ' | 'petDir' | 'petS'> | null = null;
  protected tick(): void {
    const e: Pending = { seq: ++this.seq, in: this.paused ? IDLE : this.input, dash: this.dashNext, ...this.moveNext }; this.dashNext = false; this.moveNext = {}; this.pending.push(e); if (this.pending.length > 90) this.pending.shift();
    const d = this.predictor.step(e, this.state.towers), n = this.host, me = this.predictor.at; if (d) { this.asked.push({ k: 'dash', again: false, cmd: this.cmdId, at: this.clock.now(), shown: true }); this.show({ e: 'dash', by: this.slot, ...d }); } if (n && me && this.gun.tick(e.in, n, me, this.clock.now())) this.shoot(n);
  }
  /**
   * Our hero is drawn ahead of the host's picture of it. Arrows it fires must leave the bow we see and still land where the host says,
   * and coins must fly to the hero we see: shift them by the gap, fading with distance travelled.
   */
  private nudge(k: number): void {
    const p = this.predictor, h = this.state.heroes[this.slot]; if (h) this.truth = { x: h.x, z: h.z, petX: h.petX, petZ: h.petZ, petDir: h.petDir, petS: h.petS };
    if (h && p.ready && Math.abs(p.gapX) + Math.abs(p.gapZ) >= 0.02) for (const c of this.state.pickups) if (c.to === this.slot) { const w = Math.max(0, 1 - Math.hypot(c.x - h.x, c.z - h.z) / 3); c.x += p.gapX * w; c.z += p.gapZ * w; }
    if (p.ready) for (const q of this.state.projectiles as Projectile[]) {
      if (q.owner !== this.slot) continue; let s = this.shots.get(q.id);
      if (!s) { const t = this.gun.take(q); if (t) { s = { gx: t.x + q.vx * TICK - q.x, gz: t.z + q.vz * TICK - q.z, gy: t.y - q.y, tick: k }; this.shots.set(q.id, s); q.px = t.x; q.pz = t.z; q.py = t.y; } } if (!s) { const x = q.px, z = q.pz; s = { gx: p.gapX, gz: p.gapZ, gy: this.def.height(x + p.gapX, z + p.gapZ) - this.def.height(x, z), tick: k }; this.shots.set(q.id, s); q.px += s.gx; q.pz += s.gz; q.py += s.gy; }
      const w = Math.max(0, 1 - (k - s.tick + 1) / 8); q.x += s.gx * w; q.z += s.gz * w; q.y += s.gy * w;
    }
    this.gun.fly(this.state.projectiles); if (this.shots.size > 80) for (const [id, s] of this.shots) if (s.tick < k - 60) this.shots.delete(id);
  }
}
