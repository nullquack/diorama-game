/** How the crowd moves and what each kind is up to. One pass over all of them per step; nothing is allocated for those that merely walk. Bosses: bosses.ts. */
import { lerpAngle, wrapAngle } from '@/core/math';
import { FF, SHF, type FoeAct, type HurtSrc } from '../types';
import { DOOR, FASTEST, KEG, RUSHES, VEIL, veiled } from '../content/pests';
import { beetle } from './arms/common';
import type { Hand } from './hand';
import { bossThink } from './bosses';
import { fades, stepReactions } from './marks';
import { World, type Lure, type Mob } from './world';

const FLAGS_AIL = FF.FROZEN | FF.SLOWED | FF.BURNING | FF.POISONED | FF.STUNNED | FF.INKED | FF.ASLEEP;
/** how many of the foes' own shots and patches may be about at once: more is not harder, only a mess */ const FOE_SHOTS = 26, FOE_PATCHES = 16;
export const act = (w: World, m: Mob, a: FoeAct, dur: number): void => { m.f.act = a; m.f.actT = w.now; m.f.actD = dur; if (a) w.emit({ e: 'act', id: m.f.id, act: a, x: m.f.x, z: m.f.z, dur }); };
export const tell = (w: World, m: Mob, x: number, z: number, r: number, dur: number, dir = 0, len = 0): void => { w.emit({ e: 'tell', id: m.f.id, x, z, r, dir, len, dur }); if (m.boss) w.hold(x, z, dur + 0.3); };
/** hurts every figure in a circle, or in a lane when len > 0 */
export function blast(w: World, m: Mob | null, x: number, z: number, r: number, dmg: number, dir = 0, len = 0): void {
  const s = Math.sin(dir), c = Math.cos(dir); for (const h of w.heroes) { const f = h.h; if (f.state !== 'alive') continue; const dx = f.x - x, dz = f.z - z, al = Math.max(0, Math.min(len, dx * s + dz * c)), ex = dx - s * al, ez = dz - c * al; if (ex * ex + ez * ez < (r + 0.35) ** 2) w.strike(h, x + s * al, z + c * al, dmg, m); }
}
const foeShots = (w: World): number => { let n = 0; for (const x of w.shotsX) if (x.s.owner < 0) n++; return n; }, foePatches = (w: World): number => { let n = 0; for (const x of w.areasX) if (x.a.owner < 0) n++; return n; };
export function patch(w: World, kind: 'web' | 'spores' | 'dust', x: number, z: number, r: number, dur: number, v: number, dmg = 0): void { if (foePatches(w) < FOE_PATCHES) w.area({ kind, owner: -1, src: 'event', x, z, r, dur, v, dmg, beat: 0.6 }); }
export function spit(w: World, m: Mob, dir: number, speed: number, dmg: number, kind: 'spit' | 'web' | 'sting' | 'spore' = 'spit', life = 2.4, r = 0.35): void {
  if (foeShots(w) >= FOE_SHOTS && !m.boss) return; const glue = kind === 'spit' || kind === 'web';
  w.shoot({ kind, owner: -1, src: 'event', x: m.f.x + Math.sin(dir) * m.r, z: m.f.z + Math.cos(dir) * m.r, dir, speed, r, life, dmg, h: 0.8, onEnd: glue ? (x, z) => { for (const h of w.heroes) if ((h.h.x - x) ** 2 + (h.h.z - z) ** 2 < 1) h.mire(0.55, 1.1); } : undefined });
}
/** the way it wants to go this step, and how fast */ const want = { x: 0, z: 0, v: 0 }; export type Want = typeof want;
const out = { x: 0, z: 0 };

export function stepFoes(w: World, dt: number, ahead: (m: Mob) => void): void {
  const l = w.mobs, g = w.grid, now = w.now, bigs = w.bigList(); { const h = w.heroes[w.state.tick % Math.max(1, w.heroes.length)]; if (h && h.h.state === 'alive') g.way(h.slot, h.h.x, h.h.z); }
  for (const c of w.lures) { const g = c.ghost.h; g.px = g.x; g.pz = g.z; g.x = c.h.x; g.z = c.h.z; } if (w.reacts.length) stepReactions(w);
  for (const h of w.heroes) { h.crowd = 0; h.touchN = 0; h.touchD = 0; h.touchM = null; }
  const count = l.length; for (let i = 0; i < count; i++) {
    const m = l[i], f = m.f; if (m.dead) continue; f.px = f.x; f.pz = f.z; f.pdir = f.dir;
    if (m.rise > 0) { m.rise -= dt; f.speed = 0; if (m.rise <= 0) f.flags &= ~FF.RISING; continue; }
    if (f.flags & FLAGS_AIL && ailments(w, m, dt)) continue; if (f.mark) fades(w, m); if (m.type === 'shade') m.hid = veiled(m.type, m.burnT > 0, now - f.hitT, nearby(w, f.x, f.z));
    if (m.carry > 0) { m.carry -= dt; const k = Math.min(1, 1 - m.carry / m.carryOf); f.x = m.cx0 + (m.cx - m.cx0) * k; f.z = m.cz0 + (m.cz - m.cz0) * k; f.alt = (m.flying ? m.def.alt : 0) + Math.sin(k * Math.PI) * m.lift; f.speed = 0; if (k >= 1) { m.carry = 0; if (!m.flying) f.alt = 0; } continue; }
    if (m.lure && m.lure.h.ttl <= 0) { m.lure = null; m.lured = false; m.think = 0; } if (m.tired > 0) m.tired = Math.max(0, m.tired - dt * 0.12);
    let nx = f.x, nz = f.z; if (m.kx || m.kz) { nx += m.kx * dt; nz += m.kz * dt; World.drag(m, dt); }
    if ((m.think -= dt) <= 0) { const id = f.id; think(w, m, ahead); if (m.dead || f.id !== id) continue; }
    const T: Hand | undefined = m.lure ? m.lure.ghost : w.heroes[m.to]; let tx: number, tz: number, d = 99; if (T && T.h.state === 'alive' && !(T.h.flags & SHF.CLOAKED)) { d = Math.hypot(T.h.x - f.x, T.h.z - f.z); if (m.way) { tx = m.gx; tz = m.gz; } else { tx = T.h.x; tz = T.h.z; } } else { tx = f.x + m.fx * 5; tz = f.z + m.fz * 5; }
    const hard = m.freezeT > 0 || m.stunT > 0 || m.sleepT > 0; want.x = want.z = 0; want.v = 0; if (!hard) { const dx = tx - f.x, dz = tz - f.z, q = Math.hypot(dx, dz) || 1; want.x = dx / q; want.z = dz / q; want.v = m.pace; if (m.cool > 0) m.cool -= dt; if (m.boss) bossThink(w, m, T, d, dt, want); else mind(w, m, T, d, dt); if (m.dead) continue; }
    let v = m.rootT > 0 ? 0 : want.v * (m.slowT > 0 ? m.slowK : 1); const flock = m.def.mind === 'flock', door = m.type === 'knight';
    if (T && d < m.r + 0.4 && !flock && !(f.flags & FF.CHARGING) && v > 0) { const over = m.r + 0.3 - d; if (over > 0) { nx -= (T.h.x - f.x) / (d || 1) * over * 0.5; nz -= (T.h.z - f.z) / (d || 1) * over * 0.5; } v = 0; const a = Math.atan2(T.h.x - f.x, T.h.z - f.z); f.dir = door ? swing(f.dir, a, DOOR.turn * dt) : lerpAngle(f.dir, a, 0.3); }
    if (v > 0) { nx += want.x * v * dt; nz += want.z * v * dt; const a = Math.atan2(want.x, want.z); f.dir = f.flags & FF.CHARGING || flock ? a : door ? swing(f.dir, a, DOOR.turn * dt) : lerpAngle(f.dir, a, 0.25); f.walk += v * dt; } f.speed = v;
    // room for each other
    if (f.act !== 'burrow' && !flock && !(f.flags & FF.CHARGING)) {
      let sx = 0, sz = 0; const ci = g.ci(f.x), cj = g.cj(f.z), j1 = cj + 1 < g.d ? cj + 1 : cj, i1 = ci + 1 < g.w ? ci + 1 : ci;
      for (let j = cj > 0 ? cj - 1 : 0; j <= j1; j++) for (let c = ci > 0 ? ci - 1 : 0; c <= i1; c++) for (let k = g.head[j * g.w + c]; k >= 0; k = g.next[k]) { if (k === i) continue; const n = l[k]; if (n.flying !== m.flying) continue; const dx = f.x - n.f.x, dz = f.z - n.f.z, rr = (m.r + n.r) * 0.94, d2 = dx * dx + dz * dz; if (d2 >= rr * rr) continue; const q = Math.sqrt(d2) || 0.01, s = (rr - q) / q * n.mass / (m.mass + n.mass); sx += (dx || m.side * 0.01) * s; sz += (dz || 0.01) * s; }
      for (let b = 0; b < bigs.length; b++) { const n = bigs[b]; if (n === m || n.flying !== m.flying) continue; const dx = f.x - n.f.x, dz = f.z - n.f.z, rr = (m.r + n.r) * 0.95, d2 = dx * dx + dz * dz; if (d2 >= rr * rr) continue; const q = Math.sqrt(d2) || 0.01, s = (rr - q) / q * n.mass / (m.mass + n.mass); sx += dx * s; sz += dz * s; }
      if (sx || sz) { const q = Math.hypot(sx, sz) * 0.4, k = q > 0.16 ? 0.16 / q * 0.4 : 0.4; nx += sx * k; nz += sz * k; }
    }
    out.x = nx; out.z = nz; if (!m.flying) g.pushOut(out, m.r < 0.9 ? m.r : 0.9); g.clampIn(out, 0.3); f.x = out.x; f.z = out.z; if (m.def.alt > 0) height(m, now, dt);
    if (!hard && f.act !== 'burrow') touch(w, m);
  }
  for (const h of w.heroes) if (h.touchM) w.strike(h, h.touchM.f.x, h.touchM.f.z, h.touchD * (1 + Math.min(8, h.touchN - 1) * 0.12), h.touchM);
}
/** how near the closest figure is */
function nearby(w: World, x: number, z: number): number { let d = 1e9; for (const h of w.heroes) if (h.h.state === 'alive') { const q = (h.h.x - x) ** 2 + (h.h.z - z) ** 2; if (q < d) d = q; } return Math.sqrt(d); }
/** turns no faster than that */
const swing = (a: number, b: number, most: number): number => { const d = wrapAngle(b - a); return Math.abs(d) <= most ? b : a + Math.sign(d) * most; };
/** how low they come for a rush */ const LOW: Partial<Record<string, number>> = { wyvern: 0.6 };
/** seconds to the ground for whoever is brought down; units a second back up */ const FALL = 0.3, CLIMB = 7;
/** Who flies, how high: down for a rush, down for good while it has to sit. */
function height(m: Mob, now: number, dt: number): void {
  const f = m.f; if (m.downT > 0) { m.downT -= dt; m.flying = false; f.alt = Math.max(0, f.alt - m.def.alt * dt / FALL); if (m.downT <= 0) { m.downT = 0; m.flying = true; } return; }
  if (m.boss) { if (!(f.flags & FF.CHARGING) && f.act !== 'dive' && f.alt < m.def.alt) f.alt = Math.min(m.def.alt, f.alt + dt * 3); return; } const to = (f.act === 'charge' ? LOW[m.type] ?? 0.7 : m.def.alt) + Math.sin(now * 3 + m.wob) * 0.25, d = to - f.alt, k = CLIMB * dt; f.alt += d > k ? k : d < -k ? -k : d;
}
/** Contact: the worst of all who touch, and a little more for each of the others. A giant tramples. */
function touch(w: World, m: Mob): void {
  for (const h of w.heroes) { const p = h.h; if (p.state !== 'alive') continue; const dx = p.x - m.f.x, dz = p.z - m.f.z, q = m.r + 0.5; if (dx * dx + dz * dz > q * q) continue; h.crowd++;
    if (p.flags & SHF.GIANT && !m.boss && (w.state.tick + m.f.id) % 8 === 0) { w.hurt(m, 16 * p.stats.might * (1 + w.state.level * 0.12), { by: h.slot, src: 'event', from: p, knock: 1.6 }); if (m.dead) return; }
    if (m.f.flags & FF.THIEF) continue; h.touchN++; const dmg = m.dmg * (m.f.flags & FF.CHARGING ? 1.5 : 1); if (dmg > h.touchD) { h.touchD = dmg; h.touchM = m; } }
}
/** Fire, frost and the rest run their course. True when it fell. */
function ailments(w: World, m: Mob, dt: number): boolean {
  const f = m.f; if (m.slowT > 0 && (m.slowT -= dt) <= 0) m.slowK = 1; if (m.rootT > 0) m.rootT -= dt; if (m.slowT <= 0 && m.rootT <= 0) f.flags &= ~FF.SLOWED; if (m.freezeT > 0 && (m.freezeT -= dt) <= 0) f.flags &= ~FF.FROZEN; if (m.stunT > 0 && (m.stunT -= dt) <= 0) f.flags &= ~FF.STUNNED; if (m.sleepT > 0 && (m.sleepT -= dt) <= 0) f.flags &= ~FF.ASLEEP; if (m.inkT > 0 && (m.inkT -= dt) <= 0) f.flags &= ~FF.INKED;
  if (m.burnT <= 0 && m.poisonT <= 0) return false; if ((m.beat -= dt) <= 0) { m.beat += 0.5; if (m.burnT > 0 && w.hurt(m, m.burnDps * 0.5, { by: m.by, src: 'burn', pure: true })) return true; if (m.poisonT > 0 && w.hurt(m, m.poisonDps * 0.5, { by: m.poisonBy, src: 'poison', pure: true })) return true; }
  if (m.burnT > 0 && (m.burnT -= dt) <= 0) f.flags &= ~FF.BURNING; if (m.poisonT > 0 && (m.poisonT -= dt) <= 0) f.flags &= ~FF.POISONED; return false;
}
/** A few times a second: whom to follow, and is there something in the way? */
function think(w: World, m: Mob, ahead: (m: Mob) => void): void {
  const f = m.f; m.think = 0.22 + (f.id % 7) * 0.02; if (m.form > 0) return; const n = w.closest(f.x, f.z); if (n < 0) { m.to = -1; m.way = false; if (w.rng.next() < 0.15) { const a = w.rng.next() * 6.283; m.fx = Math.sin(a) * 0.6; m.fz = Math.cos(a) * 0.6; } return; }
  if (n !== m.to) { const c = w.heroes[m.to]?.h, q = w.heroes[n].h; if (!c || c.state !== 'alive' || c.flags & SHF.CLOAKED || Math.hypot(q.x - f.x, q.z - f.z) < Math.hypot(c.x - f.x, c.z - f.z) - 3) m.to = n; }
  m.lure = w.lures.length ? falls(w, m) : null; m.lured = m.lure !== null; const h = m.lure ? m.lure.ghost.h : w.heroes[m.to].h, d = Math.hypot(h.x - f.x, h.z - f.z); if (d > 33) { if (m.ev && !m.boss && !m.elite) w.remove(m); else if (!(f.flags & FF.THIEF)) ahead(m); return; }
  m.way = false; if (!m.flying && d > 1.5 && !m.lure && !w.grid.clear(f.x, f.z, h.x, h.z) && w.grid.follow(m.to, f.x, f.z, out)) { m.way = true; m.gx = out.x; m.gz = out.z; }
}
/** a copy nearer than this is believed in */ const BELIEVE = 5.5;
/** the nearest copy it falls for, if it is nearer than the real one where the real one is among them */
function falls(w: World, m: Mob): Lure | null { const f = m.f; if (f.flags & FF.THIEF) return null; let b: Lure | null = null, bd = 1e9; for (const c of w.lures) { if (c.h.ttl <= 0) continue; const d = Math.hypot(c.h.x - f.x, c.h.z - f.z); if (d >= bd || d > BELIEVE && !(c.share && m.to === c.owner)) continue; if (c.share) { const o = w.heroes[c.owner]?.h; if (o && o.state === 'alive' && Math.hypot(o.x - f.x, o.z - f.z) <= d) continue; } b = c; bd = d; } if (b) m.to = b.owner; return b; }
const turn = (a: number): void => { const s = Math.sin(a), c = Math.cos(a), x = want.x; want.x = x * c + want.z * s; want.z = want.z * c - x * s; };
/** goes round instead of toward: `s` = how much nearer (+) or further (-) on the way */
const orbit = (m: Mob, s: number): void => { const x = want.x, z = want.z; want.x = x * s + z * m.side; want.z = z * s - x * m.side; const q = Math.hypot(want.x, want.z) || 1; want.x /= q; want.z /= q; };
function rush(w: World, m: Mob, speed: number, dur: number, curl = false): void { const f = m.f; f.flags = (f.flags & ~FF.WINDUP) | FF.CHARGING | (curl ? FF.CURLED : 0); m.a = speed; m.t = dur; act(w, m, 'charge', dur); }
function windup(w: World, m: Mob, a: FoeAct, dur: number): void { m.f.flags |= FF.WINDUP; m.t = dur; act(w, m, a, dur); want.v = 0; }
/** the wyvern has to sit down after every dive */ const SIT = 1.6;
/** bats: how quickly they turn on the way there and on the way round (radians a second), when they stop turning, how long they fly straight on */ const FLOCK = { turn: 5, curve: 2.1, near: 1.2, past: 1.1 };
/** the balloon: where it hangs, seconds between two loads, how long one is warned, what is in a load; shot down: r, seconds, how much worse, how many climb out if there was a load left */ const BASKET = { hang: 6, each: 7, warn: 0.9, r: 1.4, n: 4, loads: 3, fall: 2, after: 0.5, worse: 1.3, left: 3 };
function goblins(w: World, m: Mob, n: number): void { const f = m.f; for (let i = 0; i < n; i++) { const a = m.wob + i * 6.283 / n; w.spawn('beetle', f.x + Math.sin(a) * 0.8, f.z + Math.cos(a) * 0.8, { rising: true, ev: m.ev, to: m.to, dir: a, xp: 0.5 }); } }
/** What each kind does. The pattern of everything that charges: lead-in one can see, rush in a straight line, breather. */
function mind(w: World, m: Mob, T: Hand | undefined, d: number, dt: number): void {
  const f = m.f, now = w.now, quick = m.elite ? 0.75 : 1, kind = m.def.mind; if (f.flags & FF.THIEF) { thief(w, m, d, dt); return; }
  if (m.form > 0) { m.form -= dt; want.x = m.fx; want.z = m.fz; /* whoever came charging in goes on at a walk: nothing that hunts is faster than a figure */ if (m.form <= 0) m.pace = Math.min(m.pace, m.def.speed * w.speedK * 1.06, FASTEST); return; } if (!T || T.h.state !== 'alive') { want.v *= 0.4; return; }
  if (f.act === 'charge') { want.x = m.fx; want.z = m.fz; want.v = m.a; m.t -= dt; if (kind === 'charge') gore(w, m); if (m.t <= 0) { f.flags &= ~(FF.CHARGING | FF.CURLED); act(w, m, '', 0); m.t = kind === 'jump' || kind === 'flank' ? 0.15 : 0.8; m.phase = -1; if (kind === 'swoop') { m.downT = m.t = SIT; m.bareT = now + SIT; } if (m.downNext > 0) { w.bring(m, m.downNext); m.downNext = 0; } } return; }
  if (m.downT > 0 && kind !== 'swoop') { want.v = 0; return; }
  if (m.phase === -1) { want.v = 0; if ((m.t -= dt) <= 0) m.phase = 0; return; }
  switch (kind) {
    case 'weave': if (d > 2.5) turn(Math.sin(now * 3.2 + m.wob) * 0.75); return;
    case 'flutter': if (d > 1.6) turn(Math.sin(now * 2.3 + m.wob) * 0.95); return;
    case 'roll':
      if (f.act === 'curl') { want.v = 0; if ((m.t -= dt) <= 0) { aim(T, m, 0.2); rush(w, m, 7.2, 1.35, true); } return; } f.flags &= ~FF.CURLED;
      if (d < 9.5 && d > 2.5 && m.cool <= 0 && !m.way) { m.cool = w.rng.range(4.5, 7) * quick; windup(w, m, 'curl', 0.7); f.flags = (f.flags & ~FF.WINDUP) | FF.CURLED; } return;
    case 'flank':
      if (m.cool <= 0 && d < 8) { aim(T, m, 0.15); m.cool = w.rng.range(2.6, 4.4) * quick; rush(w, m, m.pace * 2, 0.85); return; } if (d < 7.5) orbit(m, d < 5 ? -0.55 : d > 6 ? 0.5 : 0); return;
    case 'burrow':
      if (f.act === 'burrow') { m.t -= dt; if (m.phase === 0) { want.v = m.pace * 1.9; if ((m.t <= 0 || d < 0.9) && w.mayAim(m.to, 0.8)) { m.phase = 1; m.t = 0.8; tell(w, m, f.x, f.z, 1.6, 0.8); } else if (m.t < -2.5) { m.phase = -1; m.t = 0.4; act(w, m, '', 0); m.cool = 2; } } else { want.v = 0; if (m.t <= 0) { m.phase = -1; m.t = 0.7; act(w, m, '', 0); m.cool = w.rng.range(5, 7.5) * quick; w.emit({ e: 'burst', what: 'foe', x: f.x, z: f.z, r: 1.6 }); blast(w, m, f.x, f.z, 1.6, m.dmg * 1.3); } } return; }
      if (d < 11 && d > 3 && m.cool <= 0) { act(w, m, 'burrow', 3); m.t = 2.2; m.phase = 0; f.flags &= ~(FF.BURNING | FF.POISONED); m.burnT = m.poisonT = 0; } return;
    case 'spit':
      if (f.act === 'spit') { want.v = 0; const a = Math.atan2(T.h.x - f.x, T.h.z - f.z); f.dir = lerpAngle(f.dir, a, 0.3); if ((m.t -= dt) <= 0) { f.flags &= ~FF.WINDUP; act(w, m, '', 0); spit(w, m, a, 7.5, m.dmg); if (m.elite) { spit(w, m, a - 0.3, 7.5, m.dmg); spit(w, m, a + 0.3, 7.5, m.dmg); } m.cool = w.rng.range(3.4, 5) * quick; } return; }
      if (d < 12 && m.cool <= 0) { windup(w, m, 'spit', 0.7); return; } if (d < 6) { want.x = -want.x; want.z = -want.z; want.v *= 0.9; } else if (d < 9.5) { orbit(m, 0); want.v *= 0.5; } return;
    case 'mend':
      if (f.act === 'summon' && (m.t -= dt) <= 0) act(w, m, '', 0); if (m.cool <= 0) { m.cool = 2.4; let n = 0; for (const q of w.query(f.x, f.z, 4)) if (q !== m && q.f.hp < q.f.maxHp && !q.boss) { q.f.hp = Math.min(q.f.maxHp, q.f.hp + Math.min(q.f.maxHp * 0.15, f.maxHp * 0.12)); n++; } if (n) { act(w, m, 'summon', 0.5); m.t = 0.5; } } return;
    case 'dive':
      if (f.act === 'windup') { want.v = 0; f.dir = Math.atan2(m.fx, m.fz); if ((m.t -= dt) <= 0) rush(w, m, ...RUSHES.hornet); return; }
      if (m.cool <= 0 && d < 9 && w.mayAim(m.to, 0.8 + RUSHES.hornet[1])) { aim(T, m, 0.25); m.cool = w.rng.range(3.6, 5.4) * quick; windup(w, m, 'windup', 0.8); tell(w, m, f.x, f.z, 0.75, 0.8, Math.atan2(m.fx, m.fz), 11.5); return; } if (d < 7.5) orbit(m, d < 5.5 ? -0.6 : 0.1); return;
    case 'charge':
      if (f.act === 'windup') { want.v = 0; f.dir = Math.atan2(m.fx, m.fz); if ((m.t -= dt) <= 0) rush(w, m, ...RUSHES.stag); return; }
      if (d < 11 && d > 2 && m.cool <= 0 && !m.way) { if (!w.mayAim(m.to, 0.95 + RUSHES.stag[1])) { if (d < 7) { orbit(m, 0.1); want.v *= 0.7; } return; } aim(T, m, 0.2); m.cool = w.rng.range(4.5, 6.5) * quick; windup(w, m, 'windup', 0.95); tell(w, m, f.x, f.z, m.r + 0.2, 0.95, Math.atan2(m.fx, m.fz), 13); } return;
    // ---- those who came last
    case 'flock': {   // over the figure, straight on, and round again in a wide curve
      if (m.phase === 1) { want.x = m.fx; want.z = m.fz; if ((m.t -= dt) <= 0) m.phase = 2; return; } const to = Math.atan2(want.x, want.z) + (m.phase === 2 ? 0 : Math.sin(now * 1.6 + f.id % 5) * 0.5), a = swing(f.dir, to, (m.phase === 2 ? FLOCK.curve : FLOCK.turn) * dt); if (m.phase === 2 && Math.abs(wrapAngle(to - a)) < 0.3) m.phase = 0;
      want.x = m.fx = Math.sin(a); want.z = m.fz = Math.cos(a); if (m.phase === 0 && d < FLOCK.near) { m.phase = 1; m.t = FLOCK.past; } return; }
    case 'drop': {   // three loads of goblins, and home
      if (m.phase === 9) { want.x = -want.x; want.z = -want.z; want.v *= 1.6; if (d > 26) w.remove(m); return; }
      if (f.act === 'summon') { want.v = 0; if ((m.t -= dt) > 0) return; f.flags &= ~FF.WINDUP; act(w, m, '', 0); m.cool = BASKET.each * quick; w.emit({ e: 'burst', what: 'foe', x: f.x, z: f.z, r: BASKET.r }); blast(w, m, f.x, f.z, BASKET.r, m.dmg); goblins(w, m, BASKET.n); if (++m.a >= BASKET.loads) m.phase = 9; return; }
      if (m.cool <= 0 && d < BASKET.hang + 3 && w.mayAim(m.to, BASKET.warn)) { windup(w, m, 'summon', BASKET.warn); tell(w, m, f.x, f.z, BASKET.r, BASKET.warn); return; } if (d < BASKET.hang - 1) { want.x = -want.x; want.z = -want.z; want.v *= 0.6; } else if (d < BASKET.hang) want.v = 0; return; }
    case 'swoop':
      if (f.act === 'windup') { want.v = 0; f.dir = Math.atan2(m.fx, m.fz); if ((m.t -= dt) <= 0) rush(w, m, ...RUSHES.wyvern); return; }
      if (m.cool <= 0 && d < 11 && w.mayAim(m.to, 0.8 + RUSHES.wyvern[1])) { aim(T, m, 0.25); m.cool = w.rng.range(5, 7) * quick + SIT; windup(w, m, 'windup', 0.8); tell(w, m, f.x, f.z, 0.85, 0.8, Math.atan2(m.fx, m.fz), 13); return; } if (d < 9) orbit(m, d < 6.5 ? -0.6 : d > 7.5 ? 0.4 : 0); return;
    case 'veil': if (m.hid) want.v *= VEIL.hidden / m.def.speed; return;
    case 'fuse':
      if (f.act === 'windup') { want.v = 0; if ((m.t -= dt) > 0) return; w.emit({ e: 'burst', what: 'foe', x: f.x, z: f.z, r: KEG.r }); blast(w, m, f.x, f.z, KEG.r, m.dmg); w.remove(m); w.smash(f.x, f.z, KEG.r, m.to); for (const q of w.query(f.x, f.z, KEG.r)) if (q !== m) w.hurt(q, beetle(w) * KEG.own, { by: -1, src: 'event', from: { x: f.x, z: f.z }, knock: 1.5 }); return; }
      m.b += dt; if (d < KEG.near || m.b > KEG.patience) { if (w.mayAim(m.to, KEG.warn) || m.b > KEG.patience + 2) { windup(w, m, 'windup', KEG.warn); tell(w, m, f.x, f.z, KEG.r, KEG.warn); } else if (d < KEG.near) { orbit(m, 0); want.v *= 0.6; } } return;
    case 'jump':
      if (f.act === 'windup') { want.v = 0; if ((m.t -= dt) <= 0) { aim(T, m, 0.1); rush(w, m, 9.5, 0.42); } return; } if (f.id % 9 === 0 && m.b < now) { m.b = now + w.rng.range(5, 8); if (d < 12) patch(w, 'web', f.x, f.z, 1.5, 6, 0.55); }
      if (d < 4.8 && d > 1.4 && m.cool <= 0) { m.cool = w.rng.range(2.4, 4); windup(w, m, 'windup', 0.38); } return;
  }
}
/** remembers the line to where the figure will be in `lead` seconds */
export function aim(T: Hand, m: Mob, lead: number): void { const h = T.h, dx = h.x + (h.x - h.px) * 30 * lead - m.f.x, dz = h.z + (h.z - h.pz) * 30 * lead - m.f.z, q = Math.hypot(dx, dz) || 1; m.fx = dx / q; m.fz = dz / q; }
/** a stag beetle at full tilt does not mind whom it hits */
function gore(w: World, m: Mob): void { if (w.state.tick % 3) return; for (const q of w.query(m.f.x, m.f.z, m.r + 0.2)) { if (q === m || q.boss) continue; const s = (q.f.x - m.f.x) * m.fz - (q.f.z - m.f.z) * m.fx > 0 ? 1 : -1; w.push(q, m.fz * s * 1.8 + m.fx, -m.fx * s * 1.8 + m.fz); w.hurt(q, m.f.maxHp * 0.06, { by: -1, src: 'event', pure: true }); } }
/** runs from the nearest figure, along the rim if it must, and is gone after a while */
function thief(w: World, m: Mob, d: number, dt: number): void {
  const f = m.f, g = w.grid; m.t += dt; if (m.t > 18 && d > 13) { w.remove(m); return; } let x = -want.x, z = -want.z; const px = f.x / g.hx, pz = f.z / g.hz, e = Math.max(Math.abs(px), Math.abs(pz)); if (e > 0.72) { const k = (e - 0.72) * 7; x -= px * k; z -= pz * k; }
  if (d < 14) { const s = Math.sin(m.t * 1.3 + m.wob) * 0.8, ox = x; x += z * s; z -= ox * s; } else want.v *= 0.45; const q = Math.hypot(x, z) || 1; want.x = x / q; want.z = z / q; if (d < 5) want.v *= 1.25;
}
/** what some leave behind; `by`, `src`: who felled it, and with what */
export function lastWords(w: World, m: Mob, by: number, src: HurtSrc): void {
  const f = m.f; if (m.type === 'dustbunny') { const n = m.elite ? 7 : 3; for (let i = 0; i < n; i++) { const a = m.wob + i * 6.283 / n, q = w.spawn('dustling', f.x + Math.sin(a) * 0.6, f.z + Math.cos(a) * 0.6, { ev: m.ev, to: m.to }); q.kx = Math.sin(a) * 6; q.kz = Math.cos(a) * 6; } }
  else if (m.type === 'balloon') { const x = f.x, z = f.z, left = m.a < BASKET.loads; w.emit({ e: 'tell', id: f.id, x, z, r: BASKET.fall, dir: 0, len: 0, dur: BASKET.after }); w.after(BASKET.after, () => { w.emit({ e: 'burst', what: 'foe', x, z, r: BASKET.fall }); blast(w, m, x, z, BASKET.fall, m.dmg * BASKET.worse); if (left) goblins(w, m, BASKET.left); }); }
  else if (m.type === 'sapper') { if (m.freezeT > 0) return; const x = f.x, z = f.z, from = { x, z }, o = by >= 0 ? { by, src: src === 'burn' ? m.burnSrc : src === 'poison' ? m.poisonSrc : src, from, knock: 1.5, keg: true } : { by, src, from, knock: 1.5, keg: true }, bang = (): void => { if (w.bangs >= KEG.most) { w.after(0.03, bang); return; } w.bangs++; w.src = o.src; w.emit({ e: 'boom', by, src: 'event', evolved: false, x, z, r: KEG.r }); const d = beetle(w) * KEG.felled; w.smash(x, z, KEG.r, by); for (const q of w.query(x, z, KEG.r)) w.hurt(q, d, o); }; w.after(KEG.after, bang); }
  else if (m.type === 'mold') patch(w, 'spores', f.x, f.z, 2.1 * (m.elite ? 1.4 : 1), 4.5, 0.75, m.dmg * 0.5);
}
