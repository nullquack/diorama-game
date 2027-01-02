/** Runs the local hero ahead of the host with the Sim's own motion code, and folds corrections in so gently that nobody notices. */
import type { LevelDef } from '@/levels/types';
import { groundOf } from '@/sim/foes';
import type { Ground } from '@/sim/landing';
import { launch, nearMechAt, nearPlotAt, startDash, stepHeroMotion, tickAgain, type Carry } from '@/sim/move';
import { petStep } from '@/sim/pets';
import { HEROES as WARDENS, SWING } from '@/content/heroes';
import { HF, TICK, type GameState, type Hero, type HeroId, type MoveInput, type Projectile } from '@/sim/types';
import { clamp, lerpAngle } from '@/core/math';
import { entity, type Frame } from './codec';
import { HEROES, TABLES } from './schema';

/** `leap`: an ability that carries the figure somewhere moves it like a dash does: what sim/landing.ts reckoned, and castMove on the host will push it by. `ride`: takes the saddle or leaves it, until the host says otherwise. `pet`: what keeps the companion where it is from this step on (sim/pets.ts, busyWith). tests/net-session checks that both sides agree. */
export interface Pending { seq: number; in: MoveInput; dash: boolean; leap?: Carry; ride?: boolean; pet?: { s: number; n: number } }
/** Where we were on the way from one place to another, unrounded, after the tick with this number. */
interface Flight { seq: number; x: number; z: number; t: number; dir: number; v: number }
/** So much the wire may have taken from it or added: one step of each field's own (net/schema.ts), and a little for the sum. */
const HAIR = { at: 1.1 / 1024, t: 1.1 / 240, dir: 1.1 * Math.PI / 2048, v: 1.1 / 64 };
/** Corrections larger than this are teleports (revival, level mechanisms): show them as such. */
const SNAP = 9;
/** So many ticks the host's Sim may begin or end a change of pace before or after us. */
const EDGE = 3;
/** Motion fields owned by the prediction; everything else on the hero stays the host's word. */
const OWN = ['x', 'z', 'dir', 'moving', 'stillT', 'dashT', 'dashCd', 'dashDir', 'dashV', 'over', 'dashN', 'petX', 'petZ', 'petDir'] as const;

export class Predictor {
  private h: Hero | null = null; private p = { x: 0, z: 0, dir: 0 }; private ox = 0; private oz = 0; private od = 0;
  /** last correction in units, before smoothing (net graph, tests) */
  error = 0;
  /** where the hero is drawn, minus where the host's (delayed) picture has it */
  gapX = 0; gapZ = 0;
  /** What an ability of ours does to our walking (paceOf), from one input to another, until the host's word has it: `full` is the speed without it. */
  pace: { from: number; to: number; k: number; full: number } | null = null;
  private readonly ground: Ground; /** the last second of it */ private readonly flights: (Flight | undefined)[] = new Array(64);
  /** what the companion is busy with by our own reckoning, and since which step */ private busy: { s: number; n: number; from: number } | null = null; /** how far it is drawn from where it is, whether the host leads it, and where it was drawn last */ private qx = 0; private qz = 0; private led = false; private sx = 0; private sz = 0;
  constructor(readonly slot: number, private readonly def: LevelDef) { this.ground = groundOf(def, []); }
  get ready(): boolean { return this.h !== null; }
  /** where the hero really stands by our reckoning, without smoothing */
  get at(): Readonly<Hero> | null { return this.h; }
  /** Start over from the host's truth and replay what it has not seen yet. `used`: the last of our ticks that is in it. */
  reconcile(f: Frame, pending: Pending[], towers: GameState['towers'], used: number): void {
    const rec = f.tabs[HEROES]?.recs.get(this.slot); if (!rec) return;
    const n = entity(TABLES[HEROES], this.slot, rec) as unknown as Hero, was = this.h, B = this.busy; if (B && used >= B.from && (!B.n || n.petS < 2 || used >= B.from + B.n)) this.busy = null; /* the host has seen it: it is over, or has been refused, or from here on the host says where it goes */ this.recall(n, used); this.agree(n.speed, used + 1); let prev = { x: n.x, z: n.z, dir: n.dir };
    for (const e of pending) { prev = { x: n.x, z: n.z, dir: n.dir }; this.apply(n, e, towers); }
    if (was) {
      const ex = was.x - n.x, ez = was.z - n.z, d = Math.hypot(ex, ez); this.error = d;
      if (d > SNAP) this.ox = this.oz = this.od = 0; else { this.ox += ex; this.oz += ez; this.od += lerpAngle(n.dir, was.dir, 1) - n.dir; }
      if (!this.led) { const px = was.petX - n.petX, pz = was.petZ - n.petZ; if (Math.hypot(px, pz) > SNAP) this.qx = this.qz = 0; else { this.qx += px; this.qz += pz; } }
    }
    this.p = pending.length ? prev : { x: n.x, z: n.z, dir: n.dir }; this.h = n;
  }
  /** The host's word for the speed of our tick `next`. Near either end it may be a tick or two apart from ours; in between it has to be as we thought, or the host has said no, or something else has changed: then its word goes for everything. */
  private agree(speed: number, next: number): void {
    const p = this.pace; if (!p) return; if (next > p.to + EDGE) { this.pace = null; return; } if (!p.full || next < p.from - EDGE) { p.full = speed; return; }
    const is = (v: number): boolean => Math.abs(speed - v) < 0.02, edge = next < p.from + EDGE || next > p.to - EDGE; if (!is(p.full * p.k) && !(edge && is(p.full))) this.pace = null;
  }
  private apply(h: Hero, e: Pending, towers: GameState['towers']): boolean {
    const w = this.pace; if (w) { w.full ||= h.speed; h.speed = w.full * (e.seq >= w.from && e.seq <= w.to ? w.k : 1); }
    const up = h.state === 'alive'; if (up && e.ride === false) h.petS = 0; const d = e.dash && startDash(h, e.in); if (up) { if (e.ride) h.petS = 5; if (e.leap) launch(h, e.leap); this.stay(h, e); }
    stepHeroMotion(h, e.in, this.def, TICK, towers); petStep(h, e.in, TICK, this.ground); tickAgain(h); this.flights[e.seq & 63] = h.dashT > 0 ? { seq: e.seq, x: h.x, z: h.z, t: h.dashT, dir: h.dashDir, v: h.dashV } : undefined; return d;
  }
  /** Busy, and through with it: in the same steps as on the host. In the saddle it is busy with that and nothing else. */
  private stay(h: Hero, e: Pending): void {
    if (e.ride !== undefined) this.busy = null; else if (e.pet) this.busy = { ...e.pet, from: e.seq }; const B = this.busy; if (!B || e.seq < B.from || h.petS === 5) return; if (!B.n || e.seq < B.from + B.n) { if (h.petS < 2) h.petS = B.s; } else if (h.petS === B.s) h.petS = 0;
  }
  /** In the middle of a dash or a run the host's picture is rounded, and from a rounded place one may pass a corner on the other side. If it is the one we have reckoned ourselves, ours is the better one. */
  private recall(n: Hero, used: number): void {
    const m = this.flights[used & 63]; if (!(n.dashT > 0) || !m || m.seq !== used || Math.abs(m.x - n.x) > HAIR.at || Math.abs(m.z - n.z) > HAIR.at || Math.abs(m.t - n.dashT) > HAIR.t || Math.abs(m.v - n.dashV) > HAIR.v || Math.abs(lerpAngle(n.dashDir, m.dir, 1) - n.dashDir) > HAIR.dir) return;
    n.x = m.x; n.z = m.z; n.dashT = m.t; n.dashDir = m.dir; n.dashV = m.v;
  }
  /** One local tick. Returns the dash start when one began. */
  step(e: Pending, towers: GameState['towers']): { x: number; z: number; dir: number } | null {
    const h = this.h; if (!h) return null; this.p = { x: h.x, z: h.z, dir: h.dir }; const x = h.x, z = h.z; return this.apply(h, e, towers) ? { x, z, dir: h.dashDir } : null;
  }
  /** Write the predicted motion into the displayed hero. `a` = fraction of the current local tick, `alpha` = the view's interpolation factor, `hand` = what the player does right now. */
  show(o: Hero, a: number, alpha: number, dt: number, s: GameState, hand: MoveInput): void {
    const h = this.h; if (!h) return; const k = Math.exp(-dt / 0.11); this.ox *= k; this.oz *= k; this.od *= k;
    const hostX = o.x, hostZ = o.z, led = h.petS !== 5 && (o.petS === 2 || o.petS === 1 && (h.hero === 'ylva' || hand.atk !== 1 && hand.atk !== 2)), { petX, petZ, petDir, petS } = o; for (const f of OWN) (o as Record<typeof f, unknown>)[f] = h[f];
    const vx = h.x - this.p.x, vz = h.z - this.p.z, x = this.p.x + vx * a + this.ox, z = this.p.z + vz * a + this.oz;
    this.gapX = x - hostX; this.gapZ = z - hostZ;
    // the view shows lerp(px, x, alpha): keep a true velocity in the pair while landing exactly on x
    o.px = x - vx * alpha; o.x = x + vx * (1 - alpha); o.pz = z - vz * alpha; o.z = z + vz * (1 - alpha); o.dir = o.pdir = lerpAngle(this.p.dir, h.dir, a) + this.od;
    // a companion the host leads somewhere is drawn where the host's picture has it, beside the monster it holds there; one that follows our hand, where we have reckoned it. From the one to the other it glides
    o.petS = h.petS; if (led) { o.petX = petX; o.petZ = petZ; o.petDir = petDir; o.petS = petS; } this.qx *= k; this.qz *= k; if (led !== this.led) { this.led = led; this.qx = this.sx - o.petX; this.qz = this.sz - o.petZ; if (Math.hypot(this.qx, this.qz) > SNAP) this.qx = this.qz = 0; } this.sx = o.petX += this.qx; this.sz = o.petZ += this.qz;
    o.hold = hand.hold ?? 0; o.flags = (o.flags & ~(HF.DASHING | HF.AIMING)) | (h.flags & HF.DASHING) | (hand.atk === 1 || hand.atk === 2 ? HF.AIMING : 0);
    if (o.state === 'alive') { o.nearPlot = nearPlotAt(this.def, x, z); o.nearMech = nearMechAt(this.def, x, z); }
    // one's own hand is never waited for: a Warden who is being aimed looks where the hand points, now. One who chooses for himself looks at whom he has chosen
    const e = hand.atk === 1 || hand.atk === 2 || !o.targetId ? undefined : s.enemies.find((q) => q.id === o.targetId); if (e) o.aim = Math.atan2(e.px + (e.x - e.px) * alpha - x, e.pz + (e.z - e.pz) * alpha - z); else if (hand.atk) o.aim = hand.aim ?? o.aim;
  }
}

/** A shot of our own that has left the weapon here and not yet on the host: seen and heard at once, hurts nobody. */
interface Streak { q: Projectile; left: number }
/** Whose weapon keeps an even time. The hammer that has to come home first, the dragon and the spear tell it themselves. */
const EVEN: readonly HeroId[] = ['linnea', 'saga', 'rune', 'tinn', 'flint', 'naal', 'ravn'];
/** A streak is never longer, in seconds and in u. */
const LONG = 0.25, FAR = 6;
/** Counts the time of our own weapon, so that a player who aims sees and hears each shot as it goes off and not a round trip later. Only the gesture, the sound and a streak that fades: what is hit, the host says, and its shot takes over where the streak is. */
export class Trigger {
  /** when the weapon last went off as shown here, and a blade's stroke. null: as the host says */ shotT: number | null = null; step = 0;
  readonly streaks: Streak[] = []; private left = 0; private period = 0.6; /** those the host has not confirmed yet, ms */ private readonly out: number[] = []; private ids = 0x40000000;
  /** One tick of our own. True: it goes off now. `n`: the newest word from the host, `me`: where we are by our own reckoning. */
  tick(i: MoveInput, n: Hero, me: Hero, now: number): boolean {
    this.left -= TICK; const fires = i.atk === 2 && EVEN.includes(n.hero) && n.state === 'alive' && me.dashT <= 0 && me.petS !== 5 && !(n.flags & HF.SHARDS); if (this.left > 0) return false; if (!fires) { this.left = 0; return false; }
    while (this.out.length && now - this.out[0] > 1500) this.out.shift(); if (WARDENS[n.hero].melee) this.step = ((this.out.length ? this.step : n.step) % 3) + 1;
    this.period = n.shotPeriod * (this.step === 3 && WARDENS[n.hero].melee ? SWING.rest : 1); this.left = Math.max(0, this.left + this.period); this.out.push(now); return true;
  }
  /** The host's word for a shot of ours. `late`: how long after our own it should come, in seconds. True: it has been seen and heard already. */
  heard(now: number, late: number, n: Hero): boolean {
    while (this.out.length && now - this.out[0] > 1500) this.out.shift(); const at = this.out.shift(); if (at === undefined) { this.period = n.shotPeriod; this.left = Math.max(0, n.shotPeriod - late); return false; }
    this.left += clamp(((now - at) / 1000 - late) * 0.5, -0.2 * this.period, 0.2 * this.period); return true;
  }
  /** From there, this way; `room`: how far until it would hit somebody. */
  streak(hero: HeroId, slot: number, x: number, y: number, z: number, dir: number, room: number): Projectile | null {
    const d = WARDENS[hero], v = d.arrowSpeed, left = Math.min(FAR, v * LONG, room); if (left < 0.5) return null; const q: Projectile = { id: this.ids++, kind: d.arrow, x, y, z, px: x, py: y, pz: z, vx: Math.sin(dir) * v, vy: 0, vz: Math.cos(dir) * v, owner: slot, crit: false }; this.streaks.push({ q, left }); return q;
  }
  /** One tick of the picture: they fly on, and those that are through are left out. */
  fly(into: Projectile[]): void {
    for (let i = 0; i < this.streaks.length;) { const s = this.streaks[i], q = s.q; if (s.left <= 0) { this.streaks.splice(i, 1); continue; } const v = Math.hypot(q.vx, q.vz), d = Math.min(s.left, v * TICK), k = d / v; s.left = d < v * TICK - 1e-6 ? 0 : s.left - d; q.px = q.x; q.pz = q.z; q.py = q.y; q.x += q.vx * k; q.z += q.vz * k; into.push(q); i++; }
  }
  /** The host's own shot has come into the picture: the streak it belongs to, if that is still to be seen and ahead of it. */
  take(q: Projectile): Projectile | null { const s = this.streaks[0]; if (!s || s.q.kind !== q.kind) return null; this.streaks.shift(); return (s.q.x - q.x) * q.vx + (s.q.z - q.z) * q.vz > 0 ? s.q : null; }
}
