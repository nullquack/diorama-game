/** The weapons of the four who came last: the sledge that comes home, Glo, the ice spear with its wolf, the raven knives. What each does with a hand on it: horde.md 3; numbers: content/weapons.ts. */
import { wrapAngle } from '@/core/math';
import { FF, type Helper, type OwnedWeapon, type SwarmHero } from '../../types';
import type { Arm, ArmStats, FoeX, HeroX, ShotSpec, SwarmWorld } from '../api';
import { TAU, blast, blow, closest, few, fire, meant, memory, pose, quick, ready, slowTo, solo, spotOf, standing, thick, toward, used } from './common';
import { walk } from './toys';

/** a helper that belongs to a weapon is renewed every step, and gone so soon after nobody does it any more */ const KEEP = 0.6;

// ---------- sledge: out, and home to wherever she is by then ----------
/** seconds after which one counts as caught, wherever it is; how close to her hand that is; how much faster home; the shortest throw; sparks a step; never faster than this */
const HOME = { late: 3, pace: 1.1, least: 3, sparks: 10, most: 54 };
const belt = memory(() => ({ /** of this throw: how many are still out, seconds since */ out: 0, t: 0, throw: 0, tick: -1, sparks: 0 }));
export const sledge: Arm = {
  tick(w, me, o, s, dt) {
    const b = belt(o), h = me.h; if (b.out > 0 && (b.t += dt) > HOME.late) caught(o, s, b.out); ready(o, dt); o.cdMax = Math.max(0.05, s.cd); if (o.cd > 0 || b.out > 0) return;
    // the hand says where it turns as well: a short throw is home sooner
    const hand = spotOf(me, o, HOME.least, s.area); let first: number, far = s.area; if (hand) { first = me.point!; far = hand.d; } else { const p = thick(w, h.x, h.z, s.area, 1.6, 1)[0]; if (!p) return; first = toward(h.x, h.z, p.x, p.z); }
    const most = solo(w, 5, 3), n = Math.min(most, s.amount), dmg = s.dmg * s.amount / n, k = ++b.throw, r = Math.min(1.3, 0.9 * Math.sqrt(h.stats.area)), /** she waits for it, so haste is in the flight as well, or it would be worth nothing */ v = Math.min(HOME.most, s.speed * h.stats.haste * quick(me)), out = far / v, life = HOME.late + 0.5; b.out = n; b.t = 0; pose(w, me, o, first, s.cd); fire(w, me, o, first);
    for (let i = 0; i < n; i++) {
      let kept = 0; const spec: ShotSpec = { kind: 'sledge', owner: me.slot, src: 'sledge', x: h.x, z: h.z, h: 0.9, dir: first + i * TAU / n, speed: v, r, life, dmg, pierce: 1e9, crit: s.crit, critMul: s.critMul, knock: s.knock, evolved: o.evolved, returns: out / life, home: HOME.pace, onTurn: () => { spec.knock = 0; },
        // whoever throws has fallen: it drops, and waits for her
        step: (q, t) => { if (!standing(me)) { if (q.speed > 0) { kept = q.speed; q.speed = 0; q.h = 0; } q.life += t; return; } if (q.speed <= 0) { q.speed = kept; q.h = 0.9; } q.x += Math.sin(q.dir) * q.speed * t; q.z += Math.cos(q.dir) * q.speed * t; },
        onHit: (m) => spark(w, me, o, s, m, dmg), onEnd: () => { if (b.throw === k) caught(o, s, 1); if (s.v.ring > 0 && standing(me)) blast(w, h.x, h.z, s.v.ring * Math.sqrt(h.stats.area), dmg, blow(me, 'sledge', { crit: s.crit, critMul: s.critMul, knock: 1 }), true); } };
      w.shoot(spec);
    }
  },
};
/** the last of them is back in her hand: what is left of the pause begins now */
function caught(o: OwnedWeapon, s: ArmStats, n: number): void { const b = belt(o); if (b.out <= 0) return; b.out -= n; if (b.out <= 0) { b.out = 0; used(o, Math.max(0.05, s.cd - b.t)); o.cdMax = s.cd; } }
function spark(w: SwarmWorld, me: HeroX, o: OwnedWeapon, s: ArmStats, m: FoeX, dmg: number): void { if (!(s.v.spark > 0)) return; const b = belt(o), now = w.state.tick; if (b.tick !== now) { b.tick = now; b.sparks = 0; } if (b.sparks >= HOME.sparks) return; const t = w.nearest(m.f.x, m.f.z, 3.4, (q) => q === m); if (!t) return; b.sparks++; w.hurt(t, dmg * s.v.spark, { by: me.slot, src: 'sledge', crit: s.crit, critMul: s.critMul, quiet: true }); }

// ---------- Glo ----------
/** breath: how far, how wide (half), how much more than a bite; the long one of a grown dragon: how far, how wide, how often at a cool-down of .4, and how many of them are told to the pictures */
const BREATH = { r: 4.5, half: 0.6, mul: 1.8, long: 5.5, wide: 0.5, each: 0.1, beat: 0.22, per: 0.4, told: 3 };
const nest = memory(() => ({ h: null as Helper | null, t: 0, n: 0, x: 0, z: 0, look: 0, s: null as ArmStats | null })), prey: FoeX[] = [];
export const glo: Arm = {
  tick(w, me, o, s) { const b = nest(o), h = me.h; b.s = s; o.cd = Math.max(0, b.t); o.cdMax = s.cd; if (b.h && b.h.ttl > 0) { b.h.ttl = KEEP; return; } b.x = h.x; b.z = h.z; const g = b.h = w.helper('glo', me.slot, h.x, h.z, KEEP, (q, dt) => hunt(w, me, o, b, q, dt)); g.dir = g.pdir = h.dir; },
  drop(_w, _me, o) { const b = nest(o); if (b.h) b.h.ttl = 0; },
};
/** he is large, and she sits on him */ export const riding = (h: SwarmHero): boolean => h.hero === 'embla' && h.ultT > 0;
function hunt(w: SwarmWorld, me: HeroX, o: OwnedWeapon, b: ReturnType<typeof nest>, g: Helper, dt: number): void {
  const h = me.h, s = b.s!, now = w.state.time; if (riding(h)) { g.x = h.x; g.z = h.z; g.dir = h.dir; g.moving = h.moving; b.look = 0; return; }
  const go = (x: number, z: number, v: number): void => { const dx = x - g.x, dz = z - g.z, d = Math.sqrt(dx * dx + dz * dz), k = Math.min(d, v * dt); g.moving = d > 0.3 ? 1 : 0; if (d < 0.05) return; g.x += dx / d * k; g.z += dz / d * k; if (d > 0.3) g.dir = Math.atan2(dx, dz); };
  if (h.state === 'down') { g.ttl = KEEP; go(h.x + 0.9, h.z + 0.4, s.speed); return; }
  // busy for her: he carries somebody
  if ((me.mem.haulT ?? 0) > now) { const m = w.byId(me.mem.haul); if (m) { const k = Math.min(1, dt * 14); g.dir = toward(g.x, g.z, m.f.x + 1e-3, m.f.z); g.x += (m.f.x - g.x) * k; g.z += (m.f.z - g.z) * k; g.moving = 1; b.look = 0; return; } }
  const round = me.mem.round ?? 0; if (round > now) { const a = (round - now) / 0.5 * TAU; g.x = h.x + Math.sin(a) * 1.4; g.z = h.z + Math.cos(a) * 1.4; g.dir = a - Math.PI / 2; g.moving = 1; return; }
  const hand = spotOf(me, o, 0, s.v.reach); if (hand) { b.x = hand.x; b.z = hand.z; b.look = 0; }
  else if ((b.look -= dt) <= 0) { b.look = 0.3; const p = thick(w, h.x, h.z, s.v.reach, s.area, 1)[0]; if (p) { b.x = p.x; b.z = p.z; } else { const a = h.dir + 2.2; b.x = h.x + Math.sin(a) * 1.3; b.z = h.z + Math.cos(a) * 1.3; } }
  go(b.x, b.z, s.speed); if ((b.t -= dt * quick(me)) > 0) return;
  const dmg = s.dmg * ((me.mem.fed ?? 0) > now ? me.mem.feast || 1 : 1), q = blow(me, 'glo', s), lit = (m: FoeX): void => { w.ail(m, 'burn', s.dur, dmg * s.v.lit, me.slot); w.ail(m, 'slow', 0.9, 0.65); }, K = Math.sqrt(h.stats.area);
  const most = solo(w, 6, 4), n = Math.min(most, s.amount), worth = s.amount / n, stream = s.v.stream > 0, near = closest(w, g.x, g.z, stream ? BREATH.long * K : s.area, n); if (!near.length) { b.t = 0.06; return; }
  const dir = stream && hand ? me.point! : toward(g.x, g.z, near[0].f.x, near[0].f.z); g.dir = dir; g.shotT = now; pose(w, me, o, toward(h.x, h.z, g.x, g.z), s.cd); b.n++;
  /** out of his mouth: he sits a little behind where it begins, so that whoever is right below him is in it */
  const cone = (r: number, half: number, each: number, step: number, tell: boolean): void => { if (tell) fire(w, me, o, dir, r, half * 2, step, g.x, g.z); q.from = { x: g.x, z: g.z }; q.way = true; for (const m of w.arc(g.x - Math.sin(dir), g.z - Math.cos(dir), dir, r + 1, half * 2)) { if (!w.hurt(m, each, q)) lit(m); } w.smash(g.x + Math.sin(dir) * r * 0.5, g.z + Math.cos(dir) * r * 0.5, r * 0.45, me.slot); };
  if (stream) { b.t = BREATH.beat * s.cd / BREATH.per; cone(BREATH.long * K, BREATH.wide + BREATH.each * s.amount, dmg * s.v.stream, 3, b.n % BREATH.told === 1); return; }
  b.t = s.cd; if (s.v.breath > 0 && b.n % s.v.breath === 0) { cone(BREATH.r * K, BREATH.half, dmg * BREATH.mul, 2, true); return; }
  fire(w, me, o, dir, s.area, 0, 1, g.x, g.z); prey.length = 0; for (const m of near) prey.push(m); w.smash(g.x, g.z, 1, me.slot);
  for (let i = 0; i < prey.length; i++) { const m = prey[i], x = m.f.x, z = m.f.z; if (!m.dead) { q.from = h; q.knock = 0.8; if (!w.hurt(m, dmg * worth, q)) lit(m); } for (const e of w.query(x, z, s.v.wide * K)) if (e !== m && !w.hurt(e, dmg * s.v.splash * worth, { by: me.slot, src: 'glo', crit: s.crit, critMul: s.critMul, quiet: true })) lit(e); }
}

// ---------- ice spear, and Grim ----------
const THRUSTS = [0, Math.PI, Math.PI / 2, -Math.PI / 2, 0.6, -0.6];
/** the wolf: pace, how far from her he looks, how often he looks and bites, how wide */ const GRIM = { pace: 11, home: 9, see: 7, look: 0.6, bite: 0.9, r: 1.1 };
const den = memory(() => ({ wolf: null as Helper | null, cd: 0, foe: null as FoeX | null, look: 0, s: null as ArmStats | null }));
export const icespear: Arm = {
  tick(w, me, o, s, dt) {
    const b = den(o), h = me.h; b.s = s; if (b.wolf && b.wolf.ttl > 0) b.wolf.ttl = KEEP; else b.wolf = w.helper('grim', me.slot, h.x - 1, h.z, KEEP, (g, t) => prowl(w, me, b, g, t)); if (!ready(o, dt)) return;
    const hand = meant(w, me, o, s.area + 0.3), t = hand ? null : w.nearest(h.x, h.z, s.area + 0.3); if (!hand && !t) return; used(o, s.cd); const first = hand ? hand.dir : toward(h.x, h.z, t!.f.x, t!.f.z), n = Math.min(solo(w, 6, 4), s.amount), dmg = s.dmg * s.amount / n, q = { ...blow(me, 'icespear', s, h), way: true }; pose(w, me, o, first, s.cd); fire(w, me, o, first, s.area, 0, n);
    for (let i = 0; i < n; i++) {
      const dir = first + THRUSTS[i], sn = Math.sin(dir), cs = Math.cos(dir), tip = (s.area - 1.5) ** 2; for (const m of w.lane(h.x, h.z, dir, s.area, s.v.half)) { const d = (m.f.x - h.x) ** 2 + (m.f.z - h.z) ** 2; if (!w.hurt(m, d > tip ? dmg * s.v.tip : dmg, q)) w.ail(m, 'slow', 1, 0.7); } w.smash(h.x + sn * s.area * 0.6, h.z + cs * s.area * 0.6, s.area * 0.35, me.slot);
      if (s.v.wind > 0) w.shoot({ kind: 'icewind', owner: me.slot, src: 'icespear', x: h.x + sn * s.area * 0.8, z: h.z + cs * s.area * 0.8, h: 0.7, dir, speed: 15, r: 1, life: s.v.wind / 15, dmg: dmg * 0.7, pierce: 99, crit: s.crit, critMul: s.critMul, evolved: true, onHit: (m) => { if (m.boss) slowTo(w, m, 0.8, 0.35); else w.ail(m, 'freeze', 0.35); } });
    }
  },
  drop(_w, _me, o) { const b = den(o); if (b.wolf) b.wolf.ttl = 0; },
};
function prowl(w: SwarmWorld, me: HeroX, b: ReturnType<typeof den>, g: Helper, dt: number): void {
  const h = me.h, s = b.s!; if (h.state === 'down') { g.ttl = KEEP; b.foe = null; walk(w, g, h.x - 1, h.z + 0.5, GRIM.home, dt); return; } b.cd -= dt; b.look -= dt;
  // the big ones first; the one that is a long way off is not worth the walk
  if (!b.foe || b.foe.dead || b.look <= 0) { b.look = GRIM.look; b.foe = null; let v = -1e9; for (const m of w.query(h.x, h.z, GRIM.see)) { if (m.hid) continue; const k = (m.boss ? 9 : m.elite ? 6 : 0) + Math.min(4, m.mass) - Math.hypot(m.f.x - g.x, m.f.z - g.z) * 0.35; if (k > v) { v = k; b.foe = m; } } }
  const f = b.foe; if (!f) { const a = h.dir - 1.9; walk(w, g, h.x + Math.sin(a) * 1.5, h.z + Math.cos(a) * 1.5, GRIM.home, dt); return; } const d2 = (f.f.x - g.x) ** 2 + (f.f.z - g.z) ** 2, near = GRIM.r + f.r; if (d2 > (near * 0.7) ** 2) walk(w, g, f.f.x, f.f.z, GRIM.pace, dt); else { g.moving = 0; g.dir = toward(g.x, g.z, f.f.x, f.f.z); }
  if (b.cd <= 0 && d2 < near * near) { b.cd = GRIM.bite / h.stats.haste; g.shotT = w.state.time; blast(w, f.f.x, f.f.z, GRIM.r, s.dmg * s.v.wolf, { ...blow(me, 'icespear', { crit: s.crit, critMul: s.critMul, knock: 0 }), quiet: true }, false, undefined, false); }
}

// ---------- raven knives ----------
/** from behind: the knife flies within 75 degrees of the way the monster is heading */ const BEHIND = 75 / 180 * Math.PI; const HELD = FF.FROZEN | FF.STUNNED | FF.ASLEEP;
const sleeve = memory(() => ({ double: null as Helper | null }));
/** One throw from wherever he, or a copy of him, stands. */
function cast(w: SwarmWorld, me: HeroX, evolved: boolean, s: ArmStats, x: number, z: number, dir: number, k: number): void {
  const want = Math.min(solo(w, 11, 7), s.amount), n = few(w, want, 2), dmg = s.dmg * k * s.amount / n; for (let i = 0; i < n; i++) w.shoot({ kind: 'knife', owner: me.slot, src: 'ravenknives', x, z, h: 0.9, dir: dir + (i - (n - 1) / 2) * s.v.fan, speed: s.speed, r: 0.3, life: (s.area + 1) / s.speed, dmg, pierce: s.pierce, crit: s.crit, critMul: s.critMul, evolved });
}
/** A copy throws for itself: at whoever is nearest to it. True when it did. */
function copied(w: SwarmWorld, me: HeroX, evolved: boolean, s: ArmStats, c: Helper, k: number): boolean { const t = w.nearest(c.x, c.z, s.area); if (!t) return false; c.dir = toward(c.x, c.z, t.f.x, t.f.z); c.shotT = w.state.time; cast(w, me, evolved, s, c.x, c.z, c.dir, k); return true; }
export const ravenknives: Arm = {
  tick(w, me, o, s, dt) {
    const h = me.h, b = sleeve(o); if (s.v.copy > 0) { if (b.double && b.double.ttl > 0) b.double.ttl = KEEP; else b.double = w.helper('copy', me.slot, h.x - Math.sin(h.dir) * 1.6, h.z - Math.cos(h.dir) * 1.6, KEEP, (c, t) => { const tx = h.x - Math.sin(h.dir) * 1.6, tz = h.z - Math.cos(h.dir) * 1.6, k = Math.min(1, t * 9), x = c.x + (tx - c.x) * k, z = c.z + (tz - c.z) * k; c.moving = h.moving; if (w.state.time - c.shotT > 0.3) c.dir = h.dir; c.x = x; c.z = z; }); }
    if (!ready(o, dt)) return; const hand = meant(w, me, o, s.area), t = hand ? null : w.nearest(h.x, h.z, s.area); if (!hand && !t) return; used(o, s.cd); const dir = hand ? hand.dir : toward(h.x, h.z, t!.f.x, t!.f.z); pose(w, me, o, dir, s.cd); fire(w, me, o, dir); cast(w, me, o.evolved, s, h.x, h.z, dir, 1); if (s.v.copy > 0 && b.double) copied(w, me, o.evolved, s, b.double, s.v.copy);
  },
  deal(w, me, _o, s, m, dmg, h) {
    if (h.src !== 'ravenknives' || !h.from) return dmg; const f = m.f; if ((f.flags & HELD) !== 0 || m.haulT > w.state.time || m.lured || m.to >= 0 && m.to !== me.slot || (me.mem.dark ?? 0) > w.state.time) return dmg * s.v.back;
    return Math.abs(wrapAngle(Math.atan2(f.x - h.from.x, f.z - h.from.z) - f.dir)) < BEHIND ? dmg * s.v.back : dmg;
  },
  drop(_w, _me, o) { const b = sleeve(o); if (b.double) b.double.ttl = 0; },
};
/** A copy of him that monsters fall for: throws his own knives at so much of their strength for as long as it stands. `place`: where it is to be, null = where it was left. */
export function decoy(w: SwarmWorld, me: HeroX, x: number, z: number, secs: number, k: number, share: boolean, place: ((c: Helper, dt: number) => void) | null): Helper {
  const h = me.h; let cd = 0.12; const c = w.helper('copy', me.slot, x, z, secs, (q, dt) => { if (h.state === 'gone' || h.state === 'down') { q.ttl = 0; return; } place?.(q, dt); if ((cd -= dt) > 0) return; const o = h.weapons.find((e) => e.id === 'ravenknives'); if (!o) return; const s = me.stats(o); cd = copied(w, me, o.evolved, s, q, k) ? s.cd / quick(me) : 0.1; }); c.dir = c.pdir = h.dir; w.lure(c, share); return c;
}
