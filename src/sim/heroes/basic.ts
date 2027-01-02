/** The ordinary attack: whom it goes at, when it is time, and what hangs on it when it touches. */
import { HEROES } from '@/content/heroes';
import { wrapAngle } from '@/core/math';
import { LANE } from '../aim';
import * as bless from '../bless';
import { EF, HF, type Hero, type ProjectileKind } from '../types';
import { Q, TICK, type HeroX, type HitSrc, type Mob, type Shot, type World } from '../world';
import { bowDamage, rateOf } from './core';
import { HERO_SIM } from './index';

/** One attack, made ready here: whom, where, how hard. Goes off as a shot, or is handed to the Warden's own `basic`. */
export interface Attack {
  /** null = nobody is meant: it goes along `aim` */ target: Mob | null; /** the line of the hand; while the Warden chooses, toward the target */ aim: number; /** the hand's point, else where the target stands */ px: number; pz: number; aimed: boolean; dmg: number; steady: boolean; /** Full Draw */ big: boolean; /** HeroX.attacks */ n: number;
  /** × the time until the next one. A Warden whose strokes are not alike sets it */ rest: number;
}
const SRC: Partial<Record<ProjectileKind, HitSrc>> = { arrow: 'arrow', bolt: 'bolt', firearrow: 'arrow', needle: 'needle', ink: 'ink' };
/** Not while in pieces. */
const BUSY = HF.SHARDS;

/** What is aimed at is hit whatever its height: shots.ts leaves out the height test for these. */
const FLAT = { flat: true };
/** A glance of the hand makes those within 30 degrees of it so much nearer. */
const GLANCE = Math.PI / 6, NEARER = 0.7;
/** How far off the line of the hand the chosen one may have got on its way here, and so near it does not matter. */
const OFF = 0.6, CLOSE = 2.5;
/** A blade takes whoever stands about there. */
const ARC = Math.PI / 3, STEP = 1.2;
const seen = (w: World, m: Mob | undefined): m is Mob => !!m && !m.dead && !w.safe(m) && m.burrow <= 0 && !(m.e.flags & EF.HIDDEN);
const off = (x: number, z: number, h: { x: number; z: number }, aim: number): number => Math.abs(wrapAngle(Math.atan2(x - h.x, z - h.z) - aim));
/** Whom the player meant, if it can be true: it lives, can be seen, is about within reach and about where the hand points. */
function meant(w: World, x: HeroX, id: number, aim: number): Mob | null {
  const h = x.h, m = id ? w.byId.get(id) : undefined; if (!seen(w, m)) return null; const d = Math.sqrt(w.dist2(m, h.x, h.z)); return d - m.r <= h.range + 2 && (d < CLOSE || off(m.e.x, m.e.z, h, aim) <= OFF) ? m : null;
}
/** Nobody was named: the nearest whose body, a little widened, the line of the hand touches. Link by link for long ones. */
function lane(h: Hero, list: readonly Mob[], aim: number): Mob | null {
  const s = Math.sin(aim), c = Math.cos(aim); let b: Mob | null = null, bd = 1e9; for (const m of list) for (let i = -2; i < (m.segs ? m.segN * 2 : 0); i += 2) {
    const dx = (i < 0 ? m.e.x : m.segs![i]) - h.x, dz = (i < 0 ? m.e.z : m.segs![i + 1]) - h.z, f = dx * s + dz * c, r = m.r + LANE; if (Math.abs(dx * c - dz * s) > r || f < 0 && f * f + (dx * c - dz * s) ** 2 > r * r) continue; if (f < bd || f === bd && b && m.e.id < b.e.id) { bd = f; b = m; }
  } return b;
}
/** A sword is no sniper's weapon: who stands in front, near and not far off the line, before the line is asked at all. */
function front(w: World, x: HeroX, aim: number): Mob | null { const h = x.h; let b: Mob | null = null, bv = 1e9; for (const m of w.spot(h.x, h.z, h.range + STEP, Q.heroes)) { const d = Math.sqrt(w.dist2(m, h.x, h.z)), a = d < m.r ? 0 : off(m.e.x, m.e.z, h, aim); if (a > ARC) continue; const v = d - m.r + 1.5 * a; if (v < bv || v === bv && b && m.e.id < b.e.id) { bv = v; b = m; } } return b; }

/** Once a tick for every Warden. MoveInput.atk: 0 its own target, as it always was; 1 rests and looks where the hand points; 2 attacks there, whoever is there; 3 its own target, with a glance at where the hand points. */
export function shoot(w: World, x: HeroX, focus: number): void {
  const h = x.h, m = x.m, t = w.time, d = HEROES[h.hero], own = HERO_SIM[h.hero].basic, I = x.input, atk = I?.atk ?? 0, hand = I?.aim ?? h.aim; const rate = rateOf(w, x); x.mechRate = 1; h.shotPeriod = d.period / rate; if (x.cd > 0) x.cd -= TICK * rate;
  if (h.state !== 'alive') { h.targetId = 0; x.seen.focus = null; return; }
  const list = w.spot(h.x, h.z, h.range, Q.heroes); let best: Mob | null = null, ok: Mob | null = null; const near = list.length, far = I?.dist ?? 0;
  if (atk === 1 || atk === 2) { ok = meant(w, x, focus, hand); best = ok; if (atk === 2 && !best) best = lane(h, list, hand); if (atk === 2 && !ok && d.melee && !d.tip) best = front(w, x, hand) ?? best; }
  else {
    // keep the current target unless something is clearly closer; a focused target wins outright
    const keep = h.targetId, foc = focus ? w.byId.get(focus) : undefined; let bd = 1e9; if (foc && !foc.dead && !w.safe(foc) && foc.burrow <= 0 && w.dist2(foc, h.x, h.z) < (h.range + foc.r) ** 2) best = ok = foc;
    else for (const q of list) { let v = Math.sqrt(w.dist2(q, h.x, h.z)) - q.r; if (atk === 3 && v > 0 && off(q.e.x, q.e.z, h, hand) < GLANCE) v *= NEARER; if (q.e.id === keep) v = v * 0.72 - 0.4; if (q.mode === 'lamp') v -= 2; if (q.mode === 'raid' || q.mode === 'flee') v -= 2.5; if (v < bd) { bd = v; best = q; } }
  }
  h.aim = best ? Math.atan2(best.e.x - h.x, best.e.z - h.z) : atk ? hand : h.dir; if (atk === 1) best = null; h.targetId = best ? best.e.id : 0;
  const S = x.seen; S.focus = ok; S.x = h.x + Math.sin(I?.aim ?? h.aim) * far; S.z = h.z + Math.cos(I?.aim ?? h.aim) * far; S.aimed = atk === 2;
  bless.crane(w, x, best, near, rate);
  if (!best && atk !== 2 || atk === 1 || x.cd > 0 || h.dashT > 0 || h.flags & BUSY) { if (x.cd < 0) x.cd = 0; return; }
  x.attacks++; const steady = !!(h.flags & HF.STEADY); let dmg = bowDamage(w, x) * (steady ? 1 + m.steadyDmg : 1); const big = m.fullDraw > 0 && x.bigReady; if (big) { dmg *= m.fullDrawMul; x.bigReady = false; h.stillT = Math.min(h.stillT, m.steadyT + 0.01); w.emit({ e: 'charmfx', by: h.id, id: 'fulldraw', x: h.x, z: h.z, r: 1 }); }
  const a: Attack = { target: best, aim: atk === 2 ? hand : h.aim, px: S.aimed || !best ? S.x : best.e.x, pz: S.aimed || !best ? S.z : best.e.z, aimed: S.aimed, dmg, steady, big, n: x.attacks, rest: 1 }; if (own) own(w, x, a); else { h.shotT = t; loose(w, x, a, 1, 0, false); }
  x.cd = Math.max(0, x.cd + d.period * a.rest); bless.attack(w, x, a);
}
/** Finds its own way once it is out: leaves along the line of the hand and bends to its target from there. */
const SEEKS: readonly ProjectileKind[] = ['ink'];
/** Units: so far it flies straight first; so near the hand's point somebody must be to be meant by it; and where nobody is, so far ahead and so far off its flight (cosine of 35 degrees) it looks. */
const STRAIGHT = 2.5, THERE = 5, AHEAD = 4, ASIDE = 0.819;
/** Of those that were aimed: the hand's point, and how much of the straight part is left. */
const hands = new WeakMap<Shot, { x: number; z: number; left: number }>();
/**
 * Whom a shot that finds its own way turns to in this tick, null = it flies on as it flies. One that was let go by itself looks all round, `look` units far. One that was aimed does not overrule the hand: first straight on, then to the one it was meant for,
 * and if there is none (any more) to whoever is nearest the hand's point, or else to somebody who is nearly in its way.
 */
export function prey(w: World, s: Shot, look: number): Mob | null {
  const p = s.p, A = hands.get(s), v = Math.sqrt(p.vx * p.vx + p.vz * p.vz) || 1; let m = s.target ? w.byId.get(s.target) ?? null : null; if (m && (m.dead || m.burrow > 0 || s.hits.includes(s.target))) m = null;
  if (A && A.left > 0) { A.left -= v * TICK; if (!m || (m.e.x - p.x) * p.vx + (m.e.z - p.z) * p.vz > 0) return null; A.left = 0; }   // not past the one it is for
  if (m) return m; m = A ? around(w, s, A.x, A.z, THERE, -1) ?? around(w, s, p.x, p.z, AHEAD, ASIDE * v) : around(w, s, p.x, p.z, look, -1); s.target = m ? m.e.id : 0; return m;
}
/** The nearest one it has not hit yet. `cone` > 0: only ahead, the cosine times the pace. */
function around(w: World, s: Shot, x: number, z: number, r: number, cone: number): Mob | null {
  let b: Mob | null = null, bd = 1e9; for (const q of w.spot(x, z, r, Q.shots)) { if (s.hits.includes(q.e.id)) continue; const dx = q.e.x - x, dz = q.e.z - z, d = dx * dx + dz * dz; if (d < bd && (cone <= 0 || dx * s.p.vx + dz * s.p.vz >= cone * Math.sqrt(d))) { bd = d; b = q; } } return b;
}
/** One shot of this attack: `mul` of its damage, so far off its line. Without a target it flies along the line of the hand, a little further than the weapon reaches. */
export function loose(w: World, x: HeroX, a: Attack, mul: number, spread: number, quiet: boolean, target: Mob | null = a.target): Shot {
  const h = x.h, m = x.m, d = HEROES[h.hero], { steady, big } = a, crit = w.rng.chance(m.crit), y = w.ground(h.x, h.z) + 1.1, sx = h.x + Math.sin(h.aim) * 0.5, sz = h.z + Math.cos(h.aim) * 0.5, long = m.pierce || steady && m.steadyPierce || big, bends = a.aimed && !!target && SEEKS.includes(d.arrow), free = !target || bends;
  const s = w.fire(d.arrow, h.id, sx, y, sz, free ? null : target, d.arrowSpeed, a.dmg * mul * (crit ? m.critMul : 1), SRC[d.arrow]!, { hero: x, crit, ap: m.ap, pierce: m.pierce + (steady ? m.steadyPierce : 0) + (big ? 20 : 0), bounce: m.bounce, bounceMul: m.bounceMul, splash: m.splash, splashR: m.splashR, knock: d.knock, burn: m.burn, spread: free ? undefined : spread || undefined, dir: free ? a.aim + spread : undefined, reach: long ? h.range * 1.35 : free ? h.range + (bends ? 4 : 2) : spread ? h.range * 1.2 : undefined, quiet, ...(a.aimed ? FLAT : undefined) });
  if (bends) s.target = target!.e.id; if (a.aimed && SEEKS.includes(d.arrow)) hands.set(s, { x: a.px, z: a.pz, left: STRAIGHT }); return s;
}
/** Every hit of the weapon, before it hurts: what the Warden has to say about it, then the cards. Returns the damage. */
export function onHit(w: World, x: HeroX, s: bless.Touch, m: Mob, dmg: number): number { const own = HERO_SIM[x.h.hero].hit; if (own) dmg = own(w, x, m, dmg, 'src' in s ? (s as Shot) : null); return bless.hit(w, x, m, dmg, s); }
