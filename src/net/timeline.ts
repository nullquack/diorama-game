/**
 * The guest's window onto the host's world. Frames arrive late, early, out of order or not at all; the timeline plays them back a small, adaptive moment
 * behind and re-creates exactly what a local Sim would have shown: one GameState object, stepped tick by tick, with px/x pairs and an alpha.
 */
import type { GameState, SimEvent } from '@/sim/types';
import { TICK } from '@/sim/types';
import { isCosmetic, newLives, type Frame, type LoggedEvent } from './codec';
import { Playhead, type Mark } from './playhead';
import { ANG, ENEMIES, TABLES, clone, value, type Layout, type Rec } from './schema';
import type { Json } from './value';

const TAU = Math.PI * 2;
/** Units. Nobody walks so far between two pictures: a monster that is further off than this was put there (a portal, a gust, a full stop), and is drawn there at once. */
const JUMP = 6;
const apart = (l: Layout, a: Rec, b: Rec): boolean => { const { x, z } = l.ix, m = l.fields[x].m; return (a.q[x] - b.q[x]) ** 2 + (a.q[z] - b.q[z]) ** 2 > (JUMP * m) ** 2; };
interface Slot { o: Record<string, unknown>; x: Json; tick: number }
interface Kept extends Mark { f: Frame }

export class Timeline {
  readonly lives = newLives();
  /** tick shown (state is "at" this tick, displayed between tick-1 and tick) */
  tick = -1; alpha = 1; private readonly head = new Playhead();
  /** current playback delay behind the newest possible, ms */ get delay(): number { return this.head.delay; } /** share of snapshots that never arrive, 0..1 */ get loss(): number { return this.head.loss; }
  /** newest frame by sequence */
  latest: Frame | null = null;
  private frames: Kept[] = []; private pool: Map<number, Slot>[] = TABLES.map(() => new Map()); private rootRef: Record<string, Json> = {};
  private events: LoggedEvent[] = []; private seen = new Set<number>(); private evMax = -1; private out: SimEvent[] = [];
  /** called after each tick has been written into `state`, before its events are released */
  onTick: (tick: number) => void = () => {};
  constructor(readonly state: GameState) {
    TABLES.forEach((l, t) => { for (const o of (this.st[l.key] as { id: number }[] | undefined) ?? []) this.pool[t].set(o.id, { o: o as unknown as Record<string, unknown>, x: null, tick: -1 }); });
  }
  private get st(): Record<string, unknown> { return this.state as unknown as Record<string, unknown>; }

  /** `still`: the host is paused, so nothing moves after this frame. */
  push(f: Frame, now: number, still = false): void {
    if (this.head.heard(f.seq, f.ms, now, still)) this.latest = f; const sp = f.root.speed, speed = typeof sp === 'number' ? sp : 1;
    let i = this.frames.length; while (i > 0 && this.frames[i - 1].tick > f.tick) i--;
    const q = this.frames[i - 1]; if (q && q.tick === f.tick) { q.end = Math.max(q.end, f.ms); if (f.seq > q.f.seq) { q.f = { ...f, ms: q.ms }; q.speed = speed; if (f.tick <= this.tick) this.write(this.tick, false); } }
    else this.frames.splice(i, 0, { f, tick: f.tick, ms: f.ms, end: f.ms, speed });
  }
  addEvents(list: LoggedEvent[]): void {
    for (const e of list) {
      if (this.seen.has(e.i) || e.i < this.evMax - 5000) continue; this.seen.add(e.i); if (e.i > this.evMax) this.evMax = e.i;
      let i = this.events.length; while (i > 0 && this.events[i - 1].i > e.i) i--; this.events.splice(i, 0, e);
    }
    if (this.seen.size > 6000) for (const i of this.seen) if (i < this.evMax - 5000) this.seen.delete(i);
    if (this.events.length > 1500) this.events = this.events.filter((e) => !isCosmetic(e.ev));
  }
  drain(): SimEvent[] { const e = this.out; this.out = []; return e; }
  emit(e: SimEvent): void { this.out.push(e); }
  /** Forget the clock (new connection). The picture stays until new frames arrive. */
  restart(): void { this.head.restart(); this.frames = this.frames.slice(-1); this.latest = null; }

  /** Advance playback to local time `now`. */
  advance(now: number): void {
    const R = this.head.advance(now, this.frames); if (R === null) return; const k = Math.max(0, Math.ceil(R - 1e-6));
    if (k > this.tick) {
      if (this.tick < 0 || k - this.tick > 20) { // joined, or came back from a hidden tab: jump, keep only what matters
        const from = k - 6; this.events = this.events.filter((e) => e.tick >= from || !isCosmetic(e.ev)); this.tick = k; this.write(k, true); this.release(k);
      } else while (this.tick < k) { this.tick++; this.write(this.tick, true); this.release(this.tick); }
    } else { if (k < this.tick && this.head.still) { this.tick = k; this.write(k, false); } this.release(this.tick); }   // ran on for a tick before it heard that the host stands still: back to where it stands
    this.alpha = Math.min(1, Math.max(0, R - (this.tick - 1)));
    while (this.frames.length > 2 && this.frames[1].tick <= this.tick - 1 && this.frames.length > 1) this.frames.shift();
  }
  private release(k: number): void { const E = this.events; let n = 0; while (n < E.length && E[n].tick <= k) this.out.push(E[n++].ev); if (n) E.splice(0, n); if (this.out.length > 3000) this.out = this.out.filter((e) => !isCosmetic(e)); }

  // ---------- writing one tick into the state object ----------
  private write(k: number, step: boolean): void {
    const F = this.frames; let i = F.length - 1; while (i > 0 && F[i].f.tick > k) i--;
    const A = F[i].f, B = F[i + 1]?.f ?? null, f = B ? Math.max(0, Math.min(1, (k - A.tick) / (B.tick - A.tick))) : 0, st = this.st, a = A.root, b = B?.root;
    for (const key in a) if (a[key] !== this.rootRef[key] || !(key in this.rootRef)) st[key] = clone(a[key]);
    for (const key in this.rootRef) if (!(key in a) && !TABLES.some((t) => t.key === key)) delete st[key];
    this.rootRef = a;
    st.tick = k; const ta = a.time as number, tb = b?.time; if (typeof ta === 'number') st.time = typeof tb === 'number' && Math.abs(tb - ta) < 1 ? ta + (tb - ta) * f : ta + (k - A.tick) * TICK;
    if (typeof a.day === 'number' && typeof b?.day === 'number' && Math.abs(b.day - a.day) < 0.1) st.day = a.day + (b.day - a.day) * f;
    for (let t = 0; t < TABLES.length; t++) if (A.tabs[t]) this.writeTable(t, A, B, k, f, step);
    this.onTick(k);
  }
  private writeTable(t: number, A: Frame, B: Frame | null, k: number, f: number, step: boolean): void {
    const l = TABLES[t], ta = A.tabs[t]!, tb = B?.tabs[t] ?? null, pool = this.pool[t], born = this.lives.born[t], died = this.lives.died[t]; let arr = this.st[l.key] as Record<string, unknown>[]; if (!Array.isArray(arr)) arr = this.st[l.key] = []; let n = 0;
    const now60 = Math.round((this.st.time as number) * 60);
    const put = (id: number, ra: Rec | undefined, rb: Rec | undefined): void => {
      if (t === ENEMIES && ra && rb && apart(l, ra, rb)) rb = undefined;   // goes on as it went, until the tick in which it is elsewhere
      let s = pool.get(id); const old = !!s && s.tick >= k - 1 && s.tick >= 0; if (!s) { s = { o: { id }, x: null, tick: -1 }; pool.set(id, s); }
      const o = s.o; let ox = 0, oy = 0, oz = 0, od = 0; if (old) { ox = o.x as number; oy = o.y as number; oz = o.z as number; od = o.dir as number; }
      this.fill(l, o, ra, rb, k - A.tick, B ? B.tick - k : 0, f, now60);
      const x = (ra ?? rb)!.x; if (x !== s.x) { if (s.x) for (const key in s.x as object) if (!x || !(key in (x as object))) delete o[key]; if (x) for (const key in x as Record<string, Json>) o[key] = clone((x as Record<string, Json>)[key]); s.x = x; }
      if (step || !old) {
        const ix = l.ix; if (ix.x !== undefined) { const v = ix.vx !== undefined; o.px = old ? ox : v ? (o.x as number) - (o.vx as number) * TICK : o.x; o.pz = old ? oz : v ? (o.z as number) - (o.vz as number) * TICK : o.z; if (ix.y !== undefined) o.py = old ? oy : (o.y as number) - (o.vy as number) * TICK; }
        if (ix.dir !== undefined) o.pdir = old ? od : o.dir;
      }
      if (t === ENEMIES && ((o.x as number) - (o.px as number)) ** 2 + ((o.z as number) - (o.pz as number)) ** 2 > JUMP ** 2) { o.px = o.x; o.pz = o.z; o.pdir = o.dir; }
      s.tick = k; arr[n++] = o;
    };
    for (const id of ta.ids) { const d = died.get(id); if (d !== undefined && d <= k) continue; put(id, ta.recs.get(id), tb?.recs.get(id)); }
    if (tb) for (const id of tb.ids) if (!ta.recs.has(id)) { const at = born.get(id); if ((at === undefined ? B!.tick : at) <= k) put(id, undefined, tb.recs.get(id)); }
    arr.length = n;
    if (pool.size > n + 40) for (const [id, s] of pool) if (s.tick < k - 90) pool.delete(id);
    if (died.size > 400) for (const [id, at] of died) if (at < k - 300) died.delete(id);
    if (born.size > 400) for (const [id, at] of born) if (at < k - 300) born.delete(id);
  }
  private fill(l: Layout, o: Record<string, unknown>, a: Rec | undefined, b: Rec | undefined, since: number, until: number, f: number, now60: number): void {
    const F = l.fields, r = a ?? b!;
    for (let i = 0; i < F.length; i++) {
      const c = F[i], q = r.q[i];
      if (c.lerp && a && b) { const p = b.q[i]; if (p !== q) { if (c.t === 'a') { const d = ((p - q + ANG / 2) % ANG + ANG) % ANG - ANG / 2; let v = q + d * f; if (v > ANG / 2) v -= ANG; o[c.k] = v * TAU / ANG; } else o[c.k] = (q + (p - q) * f) / c.m; continue; } }
      else if (c.t === 't' && a && b && b.q[i] !== q && b.q[i] <= now60 + 1) { o[c.k] = b.q[i] / 60; continue; }
      o[c.k] = value(c, q);
    }
    // only one neighbour: dead reckoning, forward from the last sighting or backward from the first
    const dt = a && b ? 0 : a ? since * TICK : -until * TICK; if (!dt) return;
    if (l.ix.vx !== undefined) { o.x = (o.x as number) + (o.vx as number) * dt; o.y = (o.y as number) + (o.vy as number) * dt; o.z = (o.z as number) + (o.vz as number) * dt; }
    else if (l.ix.walk !== undefined) { const v = (o.speed as number) * dt, d = o.dir as number; o.x = (o.x as number) + Math.sin(d) * v; o.z = (o.z as number) + Math.cos(d) * v; o.s = (o.s as number) + v; o.walk = (o.walk as number) + v; }
  }
}
