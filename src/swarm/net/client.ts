/**
 * A night on a guest's machine. Three clocks: our own figure runs ahead of the host by what the line takes (own.ts); everybody else, shots and events are shown a small moment behind the newest news (Playhead);
 * the pests walk in the time of our own figure, by their own simple rule, so that one is bitten by what one sees. `F` = the tick the pests are at, `p` = the tick the rest is at.
 */
import { abilityOf } from '@/content/heroes';
import { lerpAngle } from '@/core/math';
import type { BitReader } from '@/net/bits';
import { ClientBase, type ClientOptions } from '@/net/client-base';
import { Playhead, type Mark } from '@/net/playhead';
import { quantInput, type SnapHead } from '@/net/protocol';
import type { Json } from '@/net/value';
import type { SwarmNetSession } from '@/net/view';
import { newSwarmState } from '../sim';
import { copyStays } from '../sim/casts';
import { CARRIES, aimFoes, nightAuto, nightShape } from '../sim/lands';
import type { StageDef } from '../stages/types';
import { FF, TICK, type Area, type Foe, type HurtSrc, type MoveInput, type SwarmCommand, type SwarmEvent, type SwarmHero, type SwarmPhase, type SwarmSetup, type SwarmState } from '../types';
import { SLOT_BITS, event, type FoeRefs } from './events';
import { blankWord, foeFix, foeFull, foeNews, isNamed, stride, timetable, type FoeWord, type Gait } from './foes';
import { In, type Place } from './io';
import { FINE, SRC_BITS } from './limits';
import { HERO_STATES, PHASES, SRCS } from './names';
import { OwnFigure, type OwnWord, type Pending, type Way } from './own';
import { PAPERS, readAffairs, readSums, readVitals, runClocks, type PaperName } from './papers';
import { Press } from './press';
import { KINDS, type AreaLine, type DropLine, type Ease, type Kind, type Line, type World } from './things';

type Cast = Extract<SwarmCommand, { t: 'cast' }>;
interface Other { x: number; z: number; dir: number; aim: number; moving: number; dash: boolean; state: SwarmHero['state'] }
interface Moment extends Mark { p: number; shift: number; phase: SwarmPhase; others: Other[] }
interface Body { f: Foe; /** newest packet that has told of its place, and of the rest: they overtake each other */ seq: number; news: number; x: number; z: number; /** where it is drawn, minus where it is */ ex: number; ez: number; /** and how fast that changes */ vx: number; vz: number; g: Gait; alt: number; gone: boolean; stale: boolean; /** the rush we have announced ourselves */ cue: number }
interface Thing { e: { id: number }; /** the line it follows, and the newest one heard of */ l: Line; next: Line; ease: Ease; shown: boolean; gone: boolean; stale: boolean }
interface Shelf { kind: Kind<{ id: number }, Line>; at: (Thing | undefined)[]; all: Set<Thing>; /** newest packet that has spoken of each number */ last: number[] }
/** things to be done when the picture gets there */
class Agenda { private l: { t: number; f: () => void }[] = []; add(t: number, f: () => void): void { let i = this.l.length; while (i > 0 && this.l[i - 1].t > t) i--; this.l.splice(i, 0, { t, f }); } run(t: number): void { let n = 0; while (n < this.l.length && this.l[n].t <= t) n++; if (n) for (const q of this.l.splice(0, n)) q.f(); } clear(): void { this.l = []; } }
const calm = (): Ease => ({ x: 0, z: 0, h: 0, d: 0 }), JUMP = 10, /** ticks the pests may be ahead of the news */ LEAD = 13, /** per second: how briskly a mistake is walked off */ EASE = 13, FADE = Math.exp(-EASE * TICK);

export class SwarmClientSession extends ClientBase<Pending> implements SwarmNetSession, FoeRefs {
  readonly state: SwarmState; alpha = 1; readonly own: OwnFigure; readonly head = new Playhead(); readonly foeStats = { fixes: 0, news: 0, births: 0, jumps: 0 };
  private moments: Moment[] = []; private k = -1; private p = -1; private lead = 0; private world: World; private bodies: (Body | undefined)[] = []; private crowd = new Set<Body>(); /** newest packet in which each number has come or gone */ private lives: number[] = []; private shelves: Shelf[] = KINDS.map((kind) => ({ kind, at: [], all: new Set(), last: [] }));
  private plays = new Agenda(); private ticks = new Agenda(); private ev: SwarmEvent[] = []; private told = new Set<number>(); private word: FoeWord = blankWord(); private staleAt = Infinity; private dashNext = false; private dashes = 0; private goNext: Way | null = null; /** our own ability has been shown already: the host's word of it, if it comes before `saidBy`, is no news */ private said = 0; private saidBy = 0; private readonly finger = new Press(); /** a press that waits for its moment */ private soon: { c: Cast; till: number } | null = null; /** the host's time at the newest packet, less the inputs used up by then, in ticks */ private base = 0;
  private papers: Record<PaperName, { past: Map<number, Json>; ver: number; now: Json }> = { vitals: { past: new Map(), ver: 0, now: null }, affairs: { past: new Map(), ver: 0, now: null }, sums: { past: new Map(), ver: 0, now: null } }; private echo: { seq: number; i: number; at: number } | null = null; private ownWord: OwnWord | null = null; private ahead = 0; private day = 0;
  constructor(readonly setup: SwarmSetup, readonly stage: StageDef, slot: number, o: ClientOptions = {}) {
    super(slot, o); this.state = newSwarmState(setup, stage); this.state.shrines = []; this.state.crates = []; this.world = { s: this.state, shift: 0 }; this.own = new OwnFigure(stage);
    this.state.heroes.forEach((h, i) => { if (i !== slot) h.state = 'gone'; }); // until the host has said who is here: whoever left before a hand-over must not flash up
  }
  // ---------------------------------------------------------------------------------------- what the page asks for
  setInput(m: MoveInput): void { this.input = { ...m, pour: false, focus: m.focus ?? 0 }; }
  send(c: SwarmCommand): void {
    if (c.t === 'speed' || c.t === 'cheat' || c.t === 'stay') return; if (c.t === 'dash') { if (this.still || this.state.heroes[this.slot]?.state !== 'alive') return; this.dashNext = true; }
    if (c.t === 'cast' && c.slot === 'a') { const h = this.state.heroes[this.slot]; if (h && CARRIES[abilityOf(h.hero, 'a').id]) { this.soon = null; this.press(c, this.clock.now() + 500); return; } }
    if (c.t === 'pick' || c.t === 'skip') { const d = this.state.draft; if (!d || d.seq !== c.seq || d.picked[this.slot] !== null || this.echo?.seq === c.seq) return; this.echo = { seq: c.seq, i: c.t === 'pick' ? c.i : -1, at: this.clock.now() }; d.picked[this.slot] = this.echo.i; } // the card is taken at once, the host's word follows
    this.command(c);
  }
  drain(): SwarmEvent[] { const e = this.ev; this.ev = []; return e; }
  /** seconds of the night until the host hears what we do now, by the clock of this screen */ get early(): number { return Math.max(0, this.want) * TICK; }
  /** and how far the monsters are still behind that: mostly nothing, for they walk in the time of our own figure */ get lag(): number { return Math.max(0, this.want - this.lead) * TICK; }
  /** where a second press takes us back to, by our own reckoning: the copy itself is only told of a moment later */ get stood(): Place | null { const h = this.state.heroes[this.slot]; return h ? this.finger.home(this.state, h) : null; }
  /** the same in the host's own ticks, as exactly as it can be known: when he runs the input that is made next */ private get hears(): number { return (this.base + this.seq) * TICK; }
  /** An ability that carries us along is shown at once, like the dash, and said so that the host runs it with the same input. One that is not ready is refused here already. Where nobody has pointed we choose ourselves, from what we see, and say so: then the host comes down in the same place. */
  private press(c: Cast, till: number): void {
    const s = this.state, h = s.heroes[this.slot], me = this.own.at, real = this.clock.now(); if (!h || !me || this.moments[this.moments.length - 1]?.phase !== 'play' || this.paused || h.state !== 'alive') return; const now = this.hears, v = this.finger.judge(h, now);
    if (v === 'nothing') return; if (v === 'no') { this.ev.push({ e: 'denied', by: this.slot, why: 'cooldown', slot: 'a' }); return; } if (v === 'wait') { if (real < till) this.soon = { c, till }; return; }
    if (v === 'back') { const q = this.finger.home(s, h); this.finger.traded(h, real); if (q) this.goes({ at: null, mark: null, back: { x: q.x, z: q.z } }); this.command(c); return; }
    const id = abilityOf(h.hero, 'a').id, S = nightShape(id), here = { ...h, x: me.x, z: me.z }; let at = Number.isFinite(c.x) && Number.isFinite(c.z) ? { x: c.x!, z: c.z! } : null; if (!at) { const a = nightAuto(this.own.land, here, aimFoes(s.foes, s.heroes, s.time, S.delay, here), 'a'); at = { x: a.x, z: a.z }; c = { ...c, x: a.x, z: a.z, ...(a.id > 0 ? { id: a.id } : {}) }; }
    let mark: Way['mark'] = null; if (S.snapAir) { let d = (S.snap ?? 2) ** 2; for (const f of s.foes) if (f.alt > 0.5 && f.hp > 0) { const q = (f.x - at.x) ** 2 + (f.z - at.z) ** 2; if (q < d) { d = q; mark = { id: f.id, x: f.x, z: f.z }; } } if (mark && Math.hypot(mark.x - me.x, mark.z - me.z) > S.reach + 0.5) mark = null; }
    this.finger.went(h, now, real, me, id === 'shadowstep' ? copyStays(h) : 0); this.goes({ at, mark }); this.command(c);
  }
  private goes(w: Way): void { const t = this.clock.now(); if (t > this.saidBy) this.said = 0; this.goNext = w; this.said++; this.saidBy = t + 2500; }
  /** the world stands still: cards, chest, the end */ private get still(): boolean { const m = this.moments[this.moments.length - 1]; return !m || m.phase === 'draft' || m.phase === 'chest' || m.phase === 'defeat'; }
  protected get speed(): number { const m = this.moments[this.moments.length - 1]; return Math.max(1, m?.speed ?? 1); }
  protected restart(): void {
    this.head.restart(); this.moments = []; this.own.forget(); this.ownWord = null; this.bodies = []; this.lives = []; for (const b of this.crowd) b.stale = true; for (const s of this.shelves) { s.at = []; s.last = []; for (const t of s.all) t.stale = true; } this.staleAt = Infinity; // they stay in the picture until we hear of them again, or for a second
    for (const n of PAPERS) this.papers[n] = { past: new Map(), ver: 0, now: this.papers[n].now }; this.plays.clear(); this.ticks.clear(); this.told.clear(); this.finger.forget(); this.soon = null; this.said = 0;
  }
  protected tick(): void {
    const q = this.soon, me = this.state.heroes[this.slot]; if (me) this.finger.hold(me, this.clock.now()); if (q) { this.soon = null; this.press(q.c, q.till); }
    const e: Pending = { seq: ++this.seq, in: quantInput(this.paused ? undefined : this.input), dash: this.dashNext && !this.paused, go: this.paused ? null : this.goNext }; this.dashNext = false; this.goNext = null; this.pending.push(e); if (this.pending.length > 90) this.pending.shift();
    const at = this.own.at, from = e.go && at ? { x: at.x, z: at.z } : null, d = this.own.step(e, this.still); if (from) { const to = this.own.to; this.ev.push({ e: 'cast', by: this.slot, hero: this.state.heroes[this.slot].hero, slot: 'a', ...from, tx: to.x, tz: to.z, dir: to.dir }); }
    if (d) { this.dashes = Math.min(3, this.dashes + 1); this.ev.push({ e: 'dash', by: this.slot, ...d }); }
  }

  // ---------------------------------------------------------------------------------------- hearing
  refOf(): number { return -1; }
  idOf(ref: number): number { return this.bodies[ref]?.f.id ?? 0; }
  protected take(r: BitReader, h: SnapHead, now: number): boolean {
    const d = h.seq - this.ack; if (this.ack && (d === 0 || d < -32 || (d < 0 && ((this.mask >>> (-d - 1)) & 1) === 1))) return false; const s = this.state, io = new In(r);
    const p = h.tick - io.uv(), shift = io.sv(), phase = PHASES[io.n(0, 3)] ?? 'play', speed = io.n(0, 2), count = io.uv();
    // ---- figures
    const n = io.n(0, 3), at = { x: 0, z: 0 }; io.exact(at); io.ref = { x: Math.round(at.x * 32) / 32, z: Math.round(at.z * 32) / 32 }; const own: OwnWord = { ...at, dir: io.a(0, 10), speed: io.q(0, 1 / 256, 12), dashCd: io.q(0, FINE, 13), dashT: 0, dashDir: 0, dashV: 0, state: 'alive' }; if (io.bit()) { own.dashT = io.q(0, FINE, 10); own.dashDir = io.a(0, 12); const over = io.bit(); own.dashV = io.q(0, 1 / 8, 9) * (over ? -1 : 1); }
    const others: Other[] = []; for (let i = 0; i < n; i++) { const state = HERO_STATES[io.n(0, 2)] ?? 'alive', aim = io.a(0, 8); if (i === this.slot) { own.state = state; others.push({ x: own.x, z: own.z, dir: own.dir, aim, moving: 0, dash: false, state }); } else others.push({ state, aim, x: io.s(0, 1 / 64, 14), z: io.s(0, 1 / 64, 14), dir: io.a(0, 8), moving: io.q(0, 1 / 3, 2), dash: io.bit() }); }
    const newest = this.head.heard(h.seq, h.ms, now, h.paused || !h.live); this.moment({ tick: h.tick, ms: h.ms, end: h.ms, speed, p, shift, phase, others }); if (newest) { this.ownWord = own; this.ahead = h.tick - h.used; this.base = p - shift - h.used; }
    if (this.k < 0) { this.p = p; this.world.shift = shift; this.k = h.tick - 1; } if (this.staleAt === Infinity) this.staleAt = now + 1500;
    // ---- papers
    for (const name of PAPERS) { if (!io.bit()) continue; const q = this.papers[name], ver = io.uv(), back = io.uv(), base = back ? q.past.get(ver - back) : null; if (base === undefined) throw new RangeError('paper'); const j = io.delta(base ?? null); q.past.set(ver, j); q.past.delete(ver - 80); this.ticks.add(h.tick, () => this.paper(name, ver, j)); }
    // ---- things
    for (const shelf of this.shelves) for (let op = io.n(0, 2); op; op = io.n(0, 2)) this.thing(io, shelf, op, p, h.seq);
    // ---- pests that have come, and what has happened
    while (io.bit()) { const slot = io.n(0, SLOT_BITS); foeFull(io, this.word); this.birth(slot, h.seq, p); } const ref = { x: at.x, z: at.z };
    while (io.bit()) { const i = count - io.uv(), k = h.tick - io.n(0, 6), e = event(io, null, this); if (!this.told.has(i)) { this.told.add(i); this.ticks.add(k, () => this.tell(e, ref)); } } if (this.told.size > 3000) this.told = new Set([...this.told].slice(-1500));
    while (io.bit()) { const k = h.tick - io.n(0, 6), e = event(io, null, this); this.ticks.add(k, () => this.tell(e, ref)); }
    while (io.bit()) { const b = this.bodies[io.n(0, SLOT_BITS)], src = SRCS[io.n(0, SRC_BITS)] ?? 'event', dmg = io.uv(), m = io.uv() + 1, crit = io.bit(); if (b) this.ticks.add(h.tick, () => this.blow(b, src, dmg, m, crit)); }
    // ---- pests that are gone, have changed, or are elsewhere
    while (io.bit()) { const slot = io.n(0, SLOT_BITS), t = p - io.n(0, 5), b = this.bodies[slot]; let by = -1, src: HurtSrc | null = null; if (io.bit()) { by = io.n(0, 3) - 1; src = SRCS[io.n(0, SRC_BITS)] ?? 'event'; } if ((this.lives[slot] ?? 0) > h.seq) continue; this.lives[slot] = h.seq; if (!b) continue; this.bodies[slot] = undefined; this.plays.add(t, () => this.fell(b, by, src)); }
    while (io.bit()) { const b = this.bodies[io.n(0, SLOT_BITS)]; foeNews(io, this.word); if (b && b.news < h.seq) { b.news = h.seq; this.foeStats.news++; this.news(b, p); if (b.seq < h.seq) { b.seq = h.seq; this.place(b, p); } } }
    while (io.bit()) { const b = this.bodies[io.n(0, SLOT_BITS)]; foeFix(io, this.word); if (b && b.seq < h.seq) { b.seq = h.seq; this.foeStats.fixes++; this.place(b, p); } }
    if (!this.ack || d > 0) { this.mask = !this.ack || d > 32 ? 0 : ((d === 32 ? 0 : this.mask << d) | (1 << (d - 1))) >>> 0; this.ack = h.seq; } else this.mask = (this.mask | (1 << (-d - 1))) >>> 0; s.speed = speed; return true;
  }
  protected fresh(): void {
    const w = this.ownWord, me = this.state.heroes[this.slot]; if (w && me) { this.own.hear(w, me, this.pending, this.still); this.stats.error = Math.max(this.stats.error * 0.98, this.own.error); }
  }
  private moment(m: Moment): void { const l = this.moments; let i = l.length; while (i > 0 && l[i - 1].tick > m.tick) i--; const q = l[i - 1]; if (q && q.tick === m.tick) { q.end = Math.max(q.end, m.ms); q.phase = m.phase; q.speed = m.speed; } else l.splice(i, 0, m); }
  private paper(name: PaperName, ver: number, j: Json): void { const q = this.papers[name], s = this.state; if (ver <= q.ver) return; const was = q.now; q.ver = ver; q.now = j; if (name === 'vitals') { readVitals(s, j); const h = s.heroes[this.slot]; if (h) this.finger.heard(h, this.clock.now()); } else if (name === 'sums') readSums(s, j); else { const day = s.day; readAffairs(s, j, was, this.k); this.day = s.day; if (was && Math.abs(s.day - day) < 0.1) s.day = day; this.answer(); } }
  /** our own card is on the table before the host has seen it */
  private answer(): void { const e = this.echo, d = this.state.draft; if (!e) return; if (!d || d.seq !== e.seq || d.picked[this.slot] !== null || this.clock.now() - e.at > 2500) { if (d?.seq !== e.seq || d.picked[this.slot] === null) this.echo = null; return; } d.picked[this.slot] = e.i; }

  // ---------------------------------------------------------------------------------------- things
  private thing(io: In, shelf: Shelf, op: number, p: number, seq: number): void {
    const { kind, at } = shelf, slot = io.n(0, kind.bits), q = at[slot], old = (shelf.last[slot] ?? 0) > seq; if (!old) shelf.last[slot] = seq;
    if (op === 3) { const t = p - io.n(0, 5), by = io.n(0, 3) - 1; if (q && !old) { at[slot] = undefined; this.plays.add(t, () => { this.drop(shelf, q); if (by >= 0 && kind.key === 'drops' && q.shown) { const d = q.e as SwarmState['drops'][number]; this.ev.push({ e: 'pickup', kind: d.kind, x: d.x, z: d.z, value: d.value, by }); } }); } return; }
    if (op === 2) { const l = q ? { ...q.next } : kind.blank(); kind.code(io, l, false, p); if (q && !old) { q.next = l; this.plays.add(l.t, () => this.turn(shelf, q, l)); } return; }
    const l = kind.blank(); l.id = io.uv(); kind.code(io, l, true, p); if (old) return; if (q && q.next.id === l.id) { q.next = l; this.plays.add(l.t, () => this.turn(shelf, q, l)); return; } if (q) this.plays.add(l.t, () => this.drop(shelf, q)); // its number has been given to another: we must have seen it end
    let was: Thing | undefined; for (const o of shelf.all) if (o.stale && o.l.id === l.id) { was = o; break; } if (was) { const w = was; w.stale = false; w.next = l; at[slot] = w; this.plays.add(l.t, () => this.turn(shelf, w, l)); return; }
    const t: Thing = { e: null as never, l, next: l, ease: calm(), shown: false, gone: false, stale: false }, ref = { ...io.ref }; at[slot] = t; shelf.all.add(t); this.plays.add(l.t, () => this.appear(shelf, t, ref));
  }
  private appear(shelf: Shelf, t: Thing, ref: Place): void {
    const { kind } = shelf; if (t.gone) return; if (kind.end(t.l) <= this.p) { this.drop(shelf, t); return; } const e = t.e = kind.make(t.l, this.world), key = kind.key; t.shown = true;
    if (key === 'shots') { const q = e as SwarmState['shots'][number]; if (q.owner === this.slot && this.own.at && Math.hypot(q.x - ref.x, q.z - ref.z) < 3) { t.ease.x = this.own.shown.x - ref.x; t.ease.z = this.own.shown.z - ref.z; if (Math.hypot(t.ease.x, t.ease.z) > 3) t.ease = calm(); q.x += t.ease.x; q.z += t.ease.z; } } // ours leave from where we see ourselves
    if (key !== 'drops') { const from = Math.max(t.l.t, this.p - 1); kind.step(e, t.l, from, this.world, t.ease); } kind.list(this.state).push(e); if (key === 'drops') { const q = e as SwarmState['drops'][number]; if (this.state.time - q.bornT < 1) this.ev.push({ e: 'drop', id: q.id, kind: q.kind, x: q.x, z: q.z }); }
  }
  /** follows another line from now on; what lies between the two is walked off in a few ticks */
  private turn(shelf: Shelf, t: Thing, l: Line): void {
    if (t.gone) return; if (!t.shown) { t.l = l; return; } if (shelf.kind.key === 'drops') { t.l = l; (t.e as SwarmState['drops'][number]).kind = (l as DropLine).kind; return; } const e = t.e as unknown as Record<string, never>, keep = { ...e } as Record<string, number>, q = calm(); t.l = l; shelf.kind.step(t.e, l, this.p, this.world, q); const now = { ...e } as Record<string, number>; Object.assign(e, keep);
    const size = shelf.kind.key === 'areas' ? 'r' : 'h'; q.x = keep.x - now.x; q.z = keep.z - now.z; q.h = size in keep ? keep[size] - now[size] : 0; q.d = 0; t.ease = Math.hypot(q.x, q.z) > JUMP ? calm() : q;
  }
  private drop(shelf: Shelf, t: Thing): void { if (t.gone) return; t.gone = true; shelf.all.delete(t); const i = shelf.at.indexOf(t); if (i >= 0) shelf.at[i] = undefined; if (!t.shown) return; const l = shelf.kind.list(this.state), n = l.indexOf(t.e); if (n >= 0) { l[n] = l[l.length - 1]; l.pop(); } }

  // ---------------------------------------------------------------------------------------- pests
  private get F(): number { return this.p + this.lead; }
  private goal(g: Gait): Place | undefined { return g.who < 0 ? undefined : g.who === this.slot && this.own.at ? this.own.at : this.state.heroes[g.who]; }
  private news(b: Body, p: number): void {
    const f = b.f, w = this.word, now = this.state.time; f.flags = w.flags; b.alt = w.alt; f.scale = w.scale; f.act = w.act; if (w.act) { f.actT = now - Math.max(0, this.F - p + w.ago) * TICK; f.actD = w.actD; } f.mark = w.mark; if (isNamed(w.flags)) f.hp = f.maxHp * (w.hp / (w.maxHp || 1)); else f.hp = f.maxHp; timetable(b.g, w, p); this.pose(b);
  }
  /** a rush begins and ends by its timetable, at the time of our own figure: what we see is what we have to be out of the way of */
  private pose(b: Body): void {
    const f = b.f, { from = 0, to = 0 } = b.g; if (!to) return; const F = this.F;
    if (f.act === 'windup' && F >= from) { f.act = 'charge'; f.actT = this.state.time - (F - from) * TICK; f.actD = (to - from) * TICK; f.flags = (f.flags & ~FF.WINDUP) | FF.CHARGING; if (b.cue !== from) { b.cue = from; this.ev.push({ e: 'act', id: f.id, act: 'charge', x: f.x, z: f.z, dur: f.actD }); } }
    if (f.act === 'charge' && F >= to) { f.act = ''; f.flags &= ~(FF.CHARGING | FF.CURLED); }
  }
  /** It was there at tick `p`. It has walked on since, and is drawn where it was until the difference has been walked off. */
  private place(b: Body, p: number): void {
    const w = this.word, x = b.x, z = b.z; b.g.who = w.who; b.g.turn = w.turn; b.g.pace = w.pace; b.x = w.x; b.z = w.z; stride(b, b.g, Math.max(-3, Math.min(LEAD + 3, this.F - p)), this.goal(b.g), p); b.ex += x - b.x; b.ez += z - b.z; if (b.ex * b.ex + b.ez * b.ez > JUMP * JUMP) { b.ex = b.ez = b.vx = b.vz = 0; b.f.px = b.f.x = b.x; b.f.pz = b.f.z = b.z; this.foeStats.jumps++; }
  }
  private birth(slot: number, seq: number, p: number): void {
    const w = this.word, was = this.bodies[slot]; if ((this.lives[slot] ?? 0) > seq) return; this.lives[slot] = seq; if (was && was.f.id === w.id) { was.seq = was.news = seq; was.f.type = w.type; was.f.maxHp = w.maxHp; this.news(was, p); this.place(was, p); return; } if (was) this.fell(was, -1, null); this.foeStats.births++;
    for (const b of this.crowd) if (b.stale && b.f.id === w.id) { b.stale = false; b.seq = b.news = seq; this.bodies[slot] = b; b.f.maxHp = w.maxHp; this.news(b, p); this.place(b, p); return; }
    const s = this.state, n = Math.max(0, this.F - p), f: Foe = { id: w.id, type: w.type, x: w.x, z: w.z, px: w.x, pz: w.z, dir: 0, pdir: 0, alt: w.alt, hp: w.hp, maxHp: w.maxHp, scale: w.scale, flags: w.flags, hitT: -9, bornT: s.time - (w.age >= 31 ? 9 : (w.age + n) * TICK), walk: (w.id * 1.7) % 6, speed: w.pace, act: '', actT: 0, actD: 0 };
    const b: Body = { f, seq, news: seq, x: w.x, z: w.z, ex: 0, ez: 0, vx: 0, vz: 0, g: { who: w.who, turn: w.turn, pace: w.pace }, alt: w.alt, gone: false, stale: false, cue: -1 }; timetable(b.g, w, p); f.dir = f.pdir = stride(b, b.g, n, this.goal(b.g), p); f.x = f.px = b.x; f.z = f.pz = b.z; this.news(b, p); this.bodies[slot] = b; this.crowd.add(b); s.foes.push(f);
  }
  private fell(b: Body, by: number, src: HurtSrc | null): void {
    if (b.gone) return; b.gone = true; this.crowd.delete(b); const l = this.state.foes, i = l.indexOf(b.f), f = b.f; if (i >= 0) { l[i] = l[l.length - 1]; l.pop(); } if (src) { f.hp = 0; this.ev.push({ e: 'die', id: f.id, type: f.type, x: f.x, z: f.z, dir: f.dir, scale: f.scale, flags: f.flags, by, src }); }
  }
  private blow(b: Body, src: HurtSrc, dmg: number, n: number, crit: boolean): void { if (b.gone) return; b.f.hitT = this.state.time; this.ev.push({ e: 'hit', id: b.f.id, x: b.f.x, z: b.f.z, dmg, crit, src, n }); }
  private walk(n: number): void {
    for (const b of this.crowd) {
      const f = b.f, x = b.x, z = b.z, a = stride(b, b.g, n, this.goal(b.g), this.F - n), sx = (b.vx + EASE * b.ex) * TICK, sz = (b.vz + EASE * b.ez) * TICK; b.vx = (b.vx - EASE * sx) * FADE; b.vz = (b.vz - EASE * sz) * FADE; b.ex = (b.ex + sx) * FADE; b.ez = (b.ez + sz) * FADE; // like a well-damped spring: neither place nor speed ever jumps
      f.px = f.x; f.pz = f.z; f.pdir = f.dir; f.x = b.x + b.ex; f.z = b.z + b.ez; f.dir = lerpAngle(f.dir, a, b.g.who < 0 && b.g.pace > 6 ? 0.6 : 0.25); f.speed = b.g.to ? (this.F > b.g.from! && this.F < b.g.to ? b.g.fast! : 0) : b.g.pace; this.pose(b); f.walk += Math.hypot(b.x - x, b.z - z); f.alt += (b.alt - f.alt) * 0.35;
    }
  }

  // ---------------------------------------------------------------------------------------- the picture
  private tell(e: SwarmEvent, ref: Place): void {
    const s = this.state, o = this.own.shown, mine = 'by' in e && e.by === this.slot && this.own.at !== null;
    if (e.e === 'act' && e.act === 'charge') { for (const b of this.crowd) if (b.f.id === e.id && b.cue >= 0) { b.cue = -1; return; } } // we have said so already
    if (e.e === 'dash' && mine) { if (this.dashes > 0) { this.dashes--; return; } } else if (e.e === 'cast' && mine && e.slot === 'a' && this.said > 0 && this.clock.now() < this.saidBy) { this.said--; return; } else if (e.e === 'denied' && mine && e.slot === 'a' && this.said > 0) { this.said--; this.finger.refused(s.heroes[this.slot], this.clock.now()); } else if (e.e === 'tell') e = { ...e, dur: Math.max(0.12, e.dur - this.lead * TICK) }; // until we have to be out of there
    else if (e.e === 'fire') { const w = s.heroes[e.by]?.weapons.find((q) => q.id === (e as { weapon: string }).weapon); if (w) w.cd = w.cdMax; if (mine && Math.hypot(e.x - ref.x, e.z - ref.z) < 2.5) e = { ...e, x: e.x + o.x - ref.x, z: e.z + o.z - ref.z }; }
    else if (e.e === 'phase') s.phase = e.phase === 'draft' && !s.draft && !s.shop ? s.phase : e.phase; this.ev.push(e);
  }
  private step(k: number): void {
    const l = this.moments; let i = l.length - 1; while (i > 0 && l[i].tick > k) i--; const a = l[i], b = l[i + 1], s = this.state; if (!a) return; const calmly = a.phase === 'draft' || a.phase === 'chest' || a.phase === 'defeat', on = Math.max(0, k - a.tick), p = Math.max(this.p, b ? Math.min(b.p, a.p + on) : calmly ? a.p : a.p + on), n = p - this.p; this.k = k; this.p = p; this.world.shift = a.shift; s.tick = k;
    if (n > 0 || !s.time) s.time = Math.max(0, (p - (b && p >= b.p ? b.shift : a.shift)) * TICK); s.day += (this.day - s.day) * 0.05; runClocks(s, TICK, n > 0);
    s.heroes.forEach((h, q) => { const u = a.others[q], v = b?.others[q]; if (!u) return; h.aim = u.aim; if (q === this.slot) return; h.px = h.x; h.pz = h.z; h.pdir = h.dir; h.moving = u.moving; h.flags = (h.flags & ~1) | (u.dash ? 1 : 0);
      let x = u.x, z = u.z; if (v) { const f = Math.min(1, on / Math.max(1, b.tick - a.tick)); x += (v.x - u.x) * f; z += (v.z - u.z) * f; } else if (on && i > 0 && n > 0) { const w = l[i - 1].others[q], f = Math.min(3, on) / Math.max(1, a.tick - l[i - 1].tick); if (w && Math.hypot(u.x - w.x, u.z - w.z) < 1.5) { x += (u.x - w.x) * f; z += (u.z - w.z) * f; } } h.x = x; h.z = z; h.dir = lerpAngle(h.dir, (v && on ? v : u).dir, 0.5); if (Math.hypot(h.x - h.px, h.z - h.pz) > 4) { h.px = h.x; h.pz = h.z; } });
    this.plays.run(p); this.ticks.run(k); if (a.phase !== s.phase && !((a.phase === 'draft' && !s.draft && !s.shop) || (a.phase === 'chest' && !s.chest))) s.phase = a.phase;
    const want = Math.max(0, Math.min(LEAD, this.want)), dn = n > 0 ? n + Math.max(-0.6, Math.min(1.2, (want - this.lead) * 0.2)) : 0; if (n > 0) this.lead += dn - n; if (n > 30) this.lead = want;
    for (const shelf of this.shelves) for (const t of shelf.all) { if (!t.shown) continue; if (n > 0) { if (shelf.kind.end(t.l) <= p) { this.drop(shelf, t); continue; } shelf.kind.step(t.e, t.l, p, this.world, t.ease); } else { const e = t.e as unknown as Record<string, number>; e.px = e.x; e.pz = e.z; if ('pdir' in e) e.pdir = e.dir; if ('ph' in e) e.ph = e.h; } }
    if (n > 0) this.walk(dn); else for (const q of this.crowd) { const f = q.f; f.px = f.x; f.pz = f.z; f.pdir = f.dir; }
    if (this.clock.now() > this.staleAt) { this.staleAt = 1e300; for (const q of [...this.crowd]) if (q.stale) this.fell(q, -1, null); for (const shelf of this.shelves) for (const t of [...shelf.all]) if (t.stale) this.drop(shelf, t); }
  }
  /** ticks between the news and our own figure */ private want = 0;
  protected draw(ms: number, _real: number, now: number): void {
    const R = this.head.advance(now, this.moments); if (R === null) return; const own = this.ahead + this.seq + this.acc / TICK; this.want += (own - R - this.want) * Math.min(1, ms / 300 + (Math.abs(own - R - this.want) > 8 ? 0.2 : 0));
    const to = Math.max(0, Math.ceil(R - 1e-6)); if (to - this.k > 120) { this.k = to - 1; } while (this.k < to) this.step(this.k + 1); this.plays.run(this.p); this.ticks.run(this.k); /* what came late, while nothing moves */ this.alpha = Math.max(0, Math.min(1, 1 - (this.k - R)));
    while (this.moments.length > 2 && this.moments[1].tick <= this.k - 2) this.moments.shift(); const me = this.state.heroes[this.slot]; if (!me) return; this.own.show(me, this.acc / TICK, this.alpha, ms / 1000);
    for (const t of this.shelves[1].all) { const l = t.l as AreaLine; if (l.to !== this.slot || !t.shown) continue; const e = t.e as unknown as Area; e.px = me.px + l.x; e.x = me.x + l.x; e.pz = me.pz + l.z; e.z = me.z + l.z; } // what hangs on us goes where we go
  }
}
