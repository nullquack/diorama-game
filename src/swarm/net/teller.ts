/**
 * Tells one guest about the night. Every packet stands by itself and may get lost: the teller remembers what was in it, and when the guest's receipts show that it never came, what is still true
 * of it is told again, as it is by then. There is no full picture on another lane; a guest who has just come in simply knows nothing yet, and hears of what is near first.
 */
import { BitWriter } from '@/net/bits';
import { FINE, MAX_FOES_SEEN, SRC_BITS, floor } from './limits';
import type { SwarmEvent } from '../types';
import { SLOT_BITS, event, isCarried, isLight, type FoeRefs } from './events';
import { blankWord, foeFix, foeFull, foeNews, gait, isRush, stride, ticksOf, timetable, type FoeWord, type Gait } from './foes';
import { Out, type Place } from './io';
import { HERO_STATES, PHASES, SRCS } from './names';
import { PAPERS, type PaperName } from './papers';
import type { FoeTrack, ThingTrack, Track, Watch } from './watch';

/** bytes: a packet that fits into one datagram; a second at the very most; saved up for a rush */ const PACKET = 1100, RATE = 40000, BURST = 7000; /** while a packet is smaller than this, small errors are put right as well: many little corrections look calmer than few large ones */ const EASY = 640;
/** further away than this from the guest's figure: shots, places and helpers are not told of, blows not at all */ const FAR = 38, EARSHOT = 27;
interface Rec<T extends Track> { t: T; n: number; /** newest version sent, and newest known to have come; -1 = none */ told: number; sure: number; /** the guest has certainly heard of it in full */ known: boolean; sent: boolean; leaving: boolean }
interface FoeRec extends Rec<FoeTrack>, Place { g: Gait; at: number; bump: number }
interface Item { k: number; e: SwarmEvent; n: number; fly: boolean; done: boolean }
interface Blow { id: number; src: number; dmg: number; n: number; crit: boolean }
interface Sent { at: number; /** world tick */ p: number; lines: { r: Rec<Track>; ver: number; full: boolean; end: boolean }[]; fixes: FoeRec[]; papers: [PaperName, number][]; items: Item[] }
/** Numbers for things, handed out anew only after the guest is known to have let go of them. */
class Slots { private free: number[] = []; private top = 0; constructor(private readonly most: number) {} take(): number { return this.free.length > 24 || this.top >= this.most ? this.free.shift() ?? -1 : this.top++; } back(n: number): void { this.free.push(n); } }

export class Teller implements FoeRefs {
  seq = 0; /** bytes a second it may use right now; falls when the line cannot carry it */ rate = RATE; private tokens = BURST; private last: number; loss = 0;
  private things: { recs: Rec<ThingTrack>[]; slots: Slots }[]; private foes: FoeRec[] = []; private byId = new Map<number, FoeRec>(); private foeSlots = new Slots(MAX_FOES_SEEN);
  private papers: Record<PaperName, { told: number; sure: number }> = { vitals: { told: 0, sure: 0 }, affairs: { told: 0, sure: 0 }, sums: { told: 0, sure: 0 } };
  private queue: Item[] = []; private light: Item[] = []; private blows = new Map<number, Blow>(); private count = 0; private sent = new Map<number, Sent>(); private readonly w = new BitWriter(4096); private readonly out = new Out(this.w); private word = blankWord(); private g: Gait = { who: -1, turn: 0, pace: 0 };
  constructor(readonly slot: number, private readonly v: Watch, now: number) {
    this.last = now; this.things = v.tables.map((t) => ({ slots: new Slots(1 << t.kind.bits), recs: [...t.all.values()].map((q) => this.rec(q)) })); for (const t of v.foes.values()) this.meet(t);
  }
  private rec<T extends Track>(t: T): Rec<T> { return { t, n: -1, told: -1, sure: -1, known: false, sent: false, leaving: false }; }
  private meet(t: FoeTrack): void { const r: FoeRec = { ...this.rec(t), x: t.f.x, z: t.f.z, g: { who: -1, turn: 0, pace: 0 }, at: 0, bump: 0 }; this.foes.push(r); this.byId.set(t.id, r); }
  refOf(id: number): number { const r = this.byId.get(id); return r && r.told >= 0 ? r.n : -1; }
  idOf(n: number): number { return n; }

  /** once per step of the rules: what happened, and where this guest must believe everybody to be by now */
  follow(moved: boolean): void {
    const v = this.v, k = v.s.tick; v.tables.forEach((t, i) => { for (const q of t.fresh) this.things[i].recs.push(this.rec(q)); }); for (const t of v.freshFoes) this.meet(t);
    if (moved) for (const r of this.foes) if (r.told >= 0) stride(r, r.g, 1, v.s.heroes[r.g.who], v.p - 1);
    const me = v.s.heroes[this.slot]; for (const e of v.events) {
      if (e.e === 'hit') { if (!me || Math.abs(e.x - me.x) > EARSHOT || Math.abs(e.z - me.z) > EARSHOT) continue; const src = Math.max(0, SRCS.indexOf(e.src)), q = this.blows.get(e.id * 64 + src); if (q) { q.dmg += e.dmg; q.n += e.n; q.crit ||= e.crit; } else this.blows.set(e.id * 64 + src, { id: e.id, src, dmg: e.dmg, n: e.n, crit: e.crit }); continue; }
      if (isCarried(e)) continue; const i: Item = { k, e, n: 0, fly: false, done: false }; if (isLight(e)) { if (this.light.length < 60) this.light.push(i); } else { i.n = ++this.count; this.queue.push(i); if (this.queue.length > 1500) this.queue.splice(0, 500); }
    }
  }

  // ---------------------------------------------------------------------------------------- receipts
  /** `top`: newest packet that has come, `mask`: which of the 32 before it */
  receipt(top: number, mask: number): void {
    for (const [seq, p] of this.sent) { const d = top - seq; if (d < 0) break; const came = d === 0 || (d <= 32 && ((mask >>> (d - 1)) & 1) === 1); if (!came && d <= 3) continue; this.sent.delete(seq); this.loss += ((came ? 0 : 1) - this.loss) * 0.02; if (came) this.came(p); else this.lost(p); }
  }
  private came(p: Sent): void {
    for (const l of p.lines) { if (l.end) { this.release(l.r); continue; } if (l.full) l.r.known = true; if (l.ver > l.r.sure) l.r.sure = l.ver; }
    for (const [name, ver] of p.papers) { const q = this.papers[name]; if (ver > q.sure) q.sure = ver; } let some = false; for (const i of p.items) { i.done = true; some = true; } if (some) this.queue = this.queue.filter((i) => !i.done);
  }
  private lost(p: Sent): void {
    for (const { r, ver, full, end } of p.lines) if (end) r.leaving = false; else if (full && !r.known) r.told = -1; else if (r.told === ver) r.told = r.sure;
    for (const r of p.fixes) if (r.at === p.p) r.bump = 1; /* unless it has been put right since: the guest still believes what it did before, and walks it further astray every tick */ for (const [name, ver] of p.papers) { const q = this.papers[name]; if (q.told === ver) q.told = q.sure; } for (const i of p.items) i.fly = false;
  }
  /** the guest has let go of it: its number is free */
  private release(r: Rec<Track>): void {
    const foe = this.byId.get(r.t.id); if (foe === r) { this.byId.delete(r.t.id); this.foes.splice(this.foes.indexOf(foe), 1); if (r.n >= 0) this.foeSlots.back(r.n); r.n = -1; return; }
    for (const t of this.things) { const i = t.recs.indexOf(r as Rec<ThingTrack>); if (i < 0) continue; t.recs.splice(i, 1); if (r.n >= 0) t.slots.back(r.n); r.n = -1; return; }
  }

  // ---------------------------------------------------------------------------------------- packets
  /** Up to three packets: `head` writes the common beginning of one. */
  tell(now: number, head: (w: BitWriter, seq: number) => void, send: (d: Uint8Array<ArrayBuffer>) => void): void {
    this.tokens = Math.min(BURST, this.tokens + Math.max(0, now - this.last) / 1000 * this.rate); if (now - this.last > 20) this.rate = this.loss > 0.12 ? Math.max(12000, this.rate * 0.995) : Math.min(RATE, this.rate + 80); this.last = now;
    for (let i = 0, more = true; i < 3 && more; i++) {
      if (i && this.tokens < 1200) return; const seq = ++this.seq, p: Sent = { at: now, p: this.v.p, lines: [], fixes: [], papers: [], items: [] }; this.w.reset(); head(this.w, seq); more = this.body(p, Math.max(300, Math.min(PACKET, this.tokens)) * 8); const d = this.w.finish(); this.tokens -= d.length; this.sent.set(seq, p); send(d);
      if (this.sent.size > 400) { const [k, o] = this.sent.entries().next().value!; this.sent.delete(k); this.lost(o); }
    }
  }
  /** Most important first; the crowd takes what is left. True when something had to wait. */
  private body(p: Sent, most: number): boolean {
    const io = this.out, v = this.v, s = v.s, now = v.p; let more = false;
    io.uv(s.tick - now); io.sv(v.shift); io.n(PHASES.indexOf(s.phase), 3); io.n(s.speed, 2); io.uv(this.count);
    // ---- figures
    io.n(s.heroes.length, 3); const me = s.heroes[this.slot], at = { x: me.x, z: me.z }; io.exact(at); io.ref = { x: Math.round(at.x * 32) / 32, z: Math.round(at.z * 32) / 32 }; io.a(me.dir, 10); io.q(me.speed, 1 / 256, 12); io.q(floor(me.dashCd), FINE, 13); if (io.bit(me.dashT > 0)) { io.q(floor(me.dashT), FINE, 10); io.a(me.dashDir, 12); io.bit(me.dashV < 0); io.q(Math.abs(me.dashV), 1 / 8, 9); }
    s.heroes.forEach((h, i) => { io.n(HERO_STATES.indexOf(h.state), 2); io.a(h.aim, 8); if (i === this.slot) return; io.s(h.x, 1 / 64, 14); io.s(h.z, 1 / 64, 14); io.a(h.dir, 8); io.q(h.moving, 1 / 3, 2); io.bit(h.dashT > 0); });
    // ---- papers
    for (const name of PAPERS) { const l = v.lanes[name], q = this.papers[name]; if (!io.bit(l.ver > 0 && q.told < l.ver)) continue; const base = l.past.has(q.sure) ? q.sure : 0; io.uv(l.ver); io.uv(base ? l.ver - base : 0); io.delta(base ? l.past.get(base)! : null, l.now); q.told = l.ver; p.papers.push([name, l.ver]); }
    if (io.size > most * 0.8) most = io.size + 3000;
    // ---- what flies, burns, helps and lies about
    v.tables.forEach((t, i) => { if (this.table(p, i, io.size + (most - io.size) * 0.7)) more = true; });
    // ---- pests that have come
    const seen = this.foes, room = io.size + (most - io.size) * 0.6; let fresh = seen.filter((r) => !r.known && r.told !== r.t.ver && r.t.gone < 0); if (fresh.length > 8) { const d = (r: FoeRec): number => (r.t.f.x - at.x) ** 2 + (r.t.f.z - at.z) ** 2; fresh = fresh.sort((a, b) => d(a) - d(b)); }
    for (const r of fresh) { if (io.size > room) { more = true; break; } if (r.n < 0 && (r.n = this.foeSlots.take()) < 0) break; io.bit(true); io.n(r.n, SLOT_BITS); this.describe(r.t); foeFull(io, this.word); this.believe(r, p, true); } io.bit(false);
    // ---- what has happened
    let n = 0; for (const i of this.queue) { if (i.fly) continue; if (io.size > most || n++ > 40) { more = true; break; } io.bit(true); io.uv(this.count - i.n); io.n(s.tick - i.k, 6); event(io, i.e, this); i.fly = true; p.items.push(i); } io.bit(false);
    for (const i of this.light) { if (io.size > most) break; io.bit(true); io.n(s.tick - i.k, 6); event(io, i.e, this); } io.bit(false); this.light.length = 0;
    n = 0; for (const b of this.blows.values()) { const ref = this.refOf(b.id); if (ref < 0) continue; if (io.size > most || n++ > 26) break; io.bit(true); io.n(ref, SLOT_BITS); io.n(b.src, SRC_BITS); io.uv(Math.round(b.dmg)); io.uv(b.n - 1); io.bit(b.crit); } io.bit(false); this.blows.clear();
    // ---- pests that are gone
    for (let i = seen.length - 1; i >= 0; i--) { const r = seen[i]; if (r.t.gone < 0 || r.leaving) continue; if (!r.sent) { this.release(r); continue; } io.bit(true); io.n(r.n, SLOT_BITS); io.n(now - r.t.gone, 5); if (io.bit(r.t.src !== null)) { io.n(r.t.by + 1, 3); io.n(Math.max(0, SRCS.indexOf(r.t.src!)), SRC_BITS); } r.leaving = true; p.lines.push({ r, ver: 0, full: false, end: true }); } io.bit(false);
    // ---- pests that have changed, then those that are not where the guest must believe them to be
    for (const r of seen) { if (!r.known || r.t.gone >= 0 || r.told === r.t.ver) continue; if (io.size > most) { more = true; break; } io.bit(true); io.n(r.n, SLOT_BITS); this.describe(r.t); foeNews(io, this.word); this.believe(r, p, false); } io.bit(false);
    const off: { r: FoeRec; k: number }[] = []; for (const r of seen) { if (!r.known || r.told !== r.t.ver || r.t.gone >= 0 || (r.at === now && !r.bump)) continue; const k = this.wrong(r, at, now); if (k >= 0.4) off.push({ r, k }); } off.sort((a, b) => b.k - a.k);
    for (const { r, k } of off) { if (k < 1 && io.size > EASY * 8) break; if (io.size > most - 50) { more = true; break; } io.bit(true); io.n(r.n, SLOT_BITS); this.describe(r.t); foeFix(io, this.word); this.trust(r); p.fixes.push(r); } io.bit(false); return more;
  }
  private table(p: Sent, i: number, most: number): boolean {
    const io = this.out, t = this.v.tables[i], { kind } = t, me = this.v.s.heroes[this.slot], now = this.v.p, { recs, slots } = this.things[i]; let more = false; const near = kind.key === 'drops' ? 60 : FAR;
    for (let k = recs.length - 1; k >= 0; k--) {
      const r = recs[k], q = r.t; if (r.leaving) continue; let op = 0; if (q.gone >= 0) { if (!r.sent || (r.known && r.sure === q.ver && kind.end(q.l) - q.gone <= 1)) { this.release(r); continue; } op = 3; } else if (r.told === q.ver) continue; else op = r.known ? 2 : 1; // in full until it has certainly come: packets overtake each other
      if (op === 1) { const e = q.e as unknown as Place & { len?: number }; if (Math.abs(e.x - me.x) - (e.len ?? 0) > near || Math.abs(e.z - me.z) - (e.len ?? 0) > near) continue; if (kind.end(q.l) <= now) continue; }
      if (io.size > most) { more = true; if (op !== 3) continue; } if (r.n < 0 && (r.n = slots.take()) < 0) { more = true; continue; }
      io.n(op, 2); io.n(r.n, kind.bits); if (op === 3) { io.n(now - q.gone, 5); io.n(q.by + 1, 3); r.leaving = true; p.lines.push({ r, ver: q.ver, full: false, end: true }); continue; }
      if (now - q.l.t > 28) { q.l = kind.take(q.e, now, this.v, q.l, q.r0); q.ver++; } if (op === 1) io.uv(q.id); kind.code(io, { ...q.l }, op === 1, now); r.told = q.ver; r.sent = true; p.lines.push({ r, ver: q.ver, full: op === 1, end: false });
    }
    io.n(0, 2); return more;
  }

  // ---------------------------------------------------------------------------------------- pests
  /** how it walks now, into `this.g`. Of a rush the rules know more than can be seen. Returns the ticks it still goes on, or -1. */
  private bearing(t: FoeTrack): number {
    const f = t.f; gait(f, t.v, this.v.s.heroes, this.g); const m = isRush(f.type, f.act, f.flags) ? this.v.insides(f.id) : null; if (!m) return -1;
    this.g.who = -1; this.g.turn = Math.atan2(m.fx, m.fz); this.g.pace = f.act === 'charge' ? m.a * (m.slowT > 0 ? m.slowK : 1) : 0; return ticksOf(Math.max(0, m.t));
  }
  private describe(t: FoeTrack): void { const f = t.f, w: FoeWord = this.word, p = this.v.p, left = this.bearing(t); w.id = t.id; w.type = f.type; w.age = Math.min(31, Math.round((this.v.s.time - f.bornT) * 30)); w.x = f.x + t.sx; w.z = f.z + t.sz; w.who = this.g.who; w.turn = this.g.turn; w.pace = this.g.pace; w.scale = f.scale; w.flags = f.flags; w.alt = f.alt; w.act = f.act; w.ago = left < 0 ? p - t.actAt : Math.max(0, ticksOf(f.actD) - left); w.actD = f.actD; w.hp = f.hp; w.maxHp = f.maxHp; w.mark = f.mark ?? 0; }
  /** the guest will take it as it was written, rounding and all */
  private trust(r: FoeRec): void { const w = this.word; r.x = w.x; r.z = w.z; r.g.who = w.who; r.g.turn = w.turn; r.g.pace = w.pace; r.at = this.v.p; r.bump = 0; }
  private believe(r: FoeRec, p: Sent, full: boolean): void { this.trust(r); timetable(r.g, this.word, this.v.p); r.told = r.t.ver; r.sent = true; p.lines.push({ r, ver: r.t.ver, full, end: false }); }
  /** The larger the more it is worth a word; from 1 on it cannot wait. Near ones are held to a few centimetres, those at the edge of the picture to half a unit. */
  private wrong(r: FoeRec, me: Place, now: number): number {
    const t = r.t, f = t.f, d = Math.hypot(f.x - me.x, f.z - me.z), rush = f.act !== '' || t.flags & 2; this.bearing(t); const off = Math.hypot(r.x - f.x - t.sx, r.z - f.z - t.sz) + Math.abs(this.g.pace - r.g.pace) * 0.12, tol = (0.1 + Math.max(0, d - 6) * 0.018) * (rush ? 0.5 : 1); return off / tol + r.bump + (now - r.at) / (d < 24 ? 45 : 90);
  }
}
