/** Rune's rules: ink that finds its own way, a line nobody on foot gets past, a full stop, a stretch of road that is struck out, and the last chapter. */
import { ABILITIES, INK as I } from '@/content/heroes';
import { shapeOf } from '@/content/shapes';
import { formOf, hurry, type Cast } from '../cast';
import { mark } from '../elements';
import { foesOf, within } from '../foes';
import { copyAt } from '../landing';
import { memory } from '../memory';
import { halt, putBack, shakeLoose, type Stood } from '../states';
import { EF } from '../types';
import { Q, TICK, type HeroX, type Mob, type Shot, type World, type ZoneX } from '../world';
import { inZone } from '../zones';
import { loose, prey, type Attack } from './basic';
import { bowDamage, T, talent } from './core';
import { formed, handed } from './dash';
import type { HeroSim } from './index';

const F = (ab: 'inkline' | 'fullstop' | 'strikeout' | 'chapter', i: 0 | 1): Readonly<Record<string, number>> => ABILITIES[ab].forms[i].v;
/** those that cannot be healed: until when, and the most health they may have */
const mem = memory(() => ({ sore: [] as { m: Mob; till: number; hp: number }[] }));

// ---------- Ink Staff ----------
function staff(w: World, x: HeroX, a: Attack): void { x.h.shotT = w.time; const s = loose(w, x, a, 1, 0, false); if (talent(x, 'rune4a')) { const V = T('rune4a'); if (a.n % V.every === 0) { s.splashR *= V.r; s.splash = V.splash; } } }
/** Turn after the target; if it is gone, after somebody else. */
function seek(w: World, s: Shot): void {
  const p = s.p, m = prey(w, s, I.look); if (!m) return;   // whom it turns to, and that it does not overrule the hand: heroes/basic.ts
  const v = Math.sqrt(p.vx * p.vx + p.vz * p.vz) || 1, dx = m.e.x + m.vx * 0.05 - p.x, dz = m.e.z + m.vz * 0.05 - p.z, d = Math.sqrt(dx * dx + dz * dz) || 1e-3; const turn = I.turn * TICK, nx = p.vx / v, nz = p.vz / v, tx = dx / d, tz = dz / d; const ang = Math.atan2(nx * tz - nz * tx, nx * tx + nz * tz), a = d < 2 ? ang : Math.max(-turn, Math.min(turn, ang)), c = Math.cos(a), sn = Math.sin(a);
  p.vx = (nx * c - nz * sn) * v; p.vz = (nx * sn + nz * c) * v; p.vy = (m.y - p.y) / Math.max(0.06, d / v) + s.g * TICK;
}
/** Wet it: when it falls within a few seconds, its neighbours get `dmg`, and the ink. */
function wet(w: World, m: Mob, dmg: number, by: number): void { if (m.dead) return; if (m.inkT < w.time || dmg >= m.ink) { m.ink = dmg; m.inkBy = by; } m.inkT = w.time + I.stay; }
const spillOf = (w: World, x: HeroX): number => bowDamage(w, x) * I.mul * (1 + x.m.ink);
/** A drop bursts on whoever it meets, and wets the ones beside it. */
function inkBurst(w: World, s: Shot, hit: Mob, dmg: number): void {
  const x = s.hero, by = s.p.owner, ink = x ? spillOf(w, x) : dmg * I.mul; w.damage(hit, dmg, s.src, by, s.ap, s.p.crit); w.emit({ e: 'impact', kind: 'ink', x: hit.e.x, y: hit.y, z: hit.e.z, r: s.splashR }); wet(w, hit, ink, by);
  for (const m of [...w.query(hit.e.x, hit.e.z, s.splashR, Q.zones)]) if (m !== hit) { w.damage(m, dmg * s.splash, 'ink', by, 99); wet(w, m, ink, by); }
}
/** An inked one has fallen. The mark it wore goes along with the ink. */
function spill(w: World, m: Mob): void {
  const x = m.e.x, z = m.e.z, d = m.ink, by = m.inkBy, h = w.heroes[by], r = I.spillR * (1 + (h ? h.m.inkR : 0)), worn = m.e.mark > 0 && m.markT > w.time ? m.e.mark : 0; m.inkT = -1;
  w.after(0.1, () => { w.emit({ e: 'burst', kind: 'splash', x, z, r, dir: 0, by }); for (const q of [...w.query(x, z, r, Q.zones)]) { if (worn) mark(w, q, worn, by, null); w.with({ el: -1, great: null }, () => w.damage(q, d, 'ink', by, 99)); wet(w, q, d * I.fade, by); } });
}
/** Margin Notes: what a blow of a tower is worth to this one. 1 unless it is wet with the ink of a Rune who takes notes. */
export function noted(w: World, m: Mob): number { const x = m.inkT > w.time ? w.heroes[m.inkBy] : undefined; return x && talent(x, 'rune4b') ? 1 + T('rune4b').k : 1; }

// ---------- Draw the Line ----------
/** How long lines have already stopped this one, and since when that is counted. */
const stopped = memory(() => ({ from: -99, sec: 0, tick: -1 }));
/** One line: who has touched it, and the one in front of it, when there are two. */
const ink = memory(() => ({ met: new Set<number>(), front: null as ZoneX | null }));
function inkLine(w: World, x: HeroX, c: Cast): void {
  const S = shapeOf('inkline', formOf(x, 'a'), c.rank), two = formed(x, c, 'doubleline'), D = F('inkline', 0), burst = formed(x, c, 'wetink'), W = F('inkline', 1); let front: ZoneX | null = null;
  for (let i = 0; i < c.l.n; i++) {
    const b = copyAt(c.l, S, i, { ...c.l, row: [] }); w.after(S.delay + (two ? i * D.delay : 0), () => {
      const zx: ZoneX = w.addZone('inkline', (b.x0 + b.x) / 2, (b.z0 + b.z) / 2, S.r, c.n('dur'), x.h.id, { dps: c.B * c.n('mul'), src: 'ink', slow: c.n('boss'), mul: spillOf(w, x), onEnd: burst ? () => bleed(w, zx, c.B * W.mul) : null });
      zx.z.dir = b.dir + Math.PI / 2; zx.z.len = c.l.len; zx.z.path = c.l.path; ink(zx).front = front; front = zx;
    });
  }
}
/** Wet Ink: the line bursts. */
function bleed(w: World, x: ZoneX, dmg: number): void {
  const z = x.z, V = F('inkline', 1); w.emit({ e: 'burst', kind: 'splash', x: z.x, z: z.z, r: z.len / 2, dir: z.dir, by: x.by }); for (const m of inZone(w, x, V.r)) { if (w.isAir(m)) continue; putBack(w, m, V.back); w.damage(m, dmg, 'ink', x.by, 99); wet(w, m, x.mul, x.by); }
}
/** Whoever walks toward it stops when its edge is there, from either side, and goes on once its middle is past. */
function lineStep(w: World, x: ZoneX): void {
  const z = x.z, L = ink(x), t = w.time, ux = Math.cos(z.dir), uz = -Math.sin(z.dir), she = w.heroes[x.by], bold = !!she && talent(she, 'rune8a'), A = ABILITIES.inkline.n, most = A.most[0], span = A.within[0];   // u: across the line
  for (const m of inZone(w, x, z.r + 0.3)) {
    const first = !L.met.has(m.e.id), e = m.e; if (w.isAir(m)) { if (bold && first) { L.met.add(e.id); const V = T('rune8a'); w.slow(m, V.slow, V.dur); } continue; }
    if (first) { L.met.add(e.id); w.damage(m, x.dps, 'ink', x.by, 99); if (m.dead) continue; wet(w, m, x.mul, x.by); } if (m.boss) { halt(m, x.slow); continue; }
    if (((e.x - z.x) * ux + (e.z - z.z) * uz) * (Math.sin(e.dir) * ux + Math.cos(e.dir) * uz) >= 0) continue;   // on its way out
    if ((m.d.cost > 8 || m.roll > 0) && z.t > z.dur / 2) continue; const q = stopped(m); if (t - q.from > span) { q.from = t; q.sec = 0; } if (q.tick !== w.state.tick) { if (q.sec >= most) continue; q.tick = w.state.tick; q.sec += TICK; } halt(m, 0);   // two lines on one spot hold it no shorter than one
  }
  if (L.front) between(w, x, L.front);
}
/** Double Line: neither here nor there. */
function between(w: World, far: ZoneX, close: ZoneX): void {
  const a = far.z, b = close.z, dx = b.x - a.x, dz = b.z - a.z, n = dx * dx + dz * dz; if (n < 0.01) return; const V = F('inkline', 0), half = a.len / 2, l = Math.sqrt(n);
  for (const m of w.query((a.x + b.x) / 2, (a.z + b.z) / 2, Math.hypot(half, l / 2), Q.zones)) { if (w.isAir(m) || m.boss) continue; const px = m.e.x - a.x, pz = m.e.z - a.z, k = (px * dx + pz * dz) / n; if (k > 0 && k < 1 && Math.abs(px * dz - pz * dx) / l < half + m.r) w.slow(m, V.slow, 0.15); }
}

// ---------- Full Stop ----------
function fullStop(w: World, x: HeroX, c: Cast): void {
  const cx = c.l.x, cz = c.l.z, small = talent(x, 'rune8b') ? T('rune8b').r : 1; if (!formed(x, c, 'ellipsis')) { blot(w, x, c, cx, cz, c.B, small); return; }
  const E = F('fullstop', 0), put = (k: number, qx: number, qz: number): void => { if (k) w.after(k * E.delay, () => blot(w, x, c, qx, qz, c.B * E.mul, E.r * small)); else blot(w, x, c, qx, qz, c.B * E.mul, E.r * small); };
  if (c.l.n > 1) { const S = shapeOf('fullstop', formOf(x, 'b'), c.rank); for (let k = 0; k < c.l.n; k++) { const q = copyAt(c.l, S, k, { ...c.l, row: [] }); put(k, q.x, q.z); } return; }
  // the card of round three: its landing is that of a single one
  let b = 0, bs = 0, bd = 1e9; w.paths.forEach((p, i) => { const q = p.nearest(cx, cz); if (q.d < bd) { bd = q.d; b = i; bs = q.s; } }); for (let k = 0; k < E.n; k++) { const q = bd < 4 ? w.paths[b].at(Math.max(w.paths[b].gate + 1, bs - k * E.gap)) : { x: cx, z: cz }; put(k, q.x, q.z); }
}
function blot(w: World, x: HeroX, c: Cast, cx: number, cz: number, dmg: number, size: number): void {
  const by = x.h.id, r = c.n('r') * size, mid = (l: typeof w.paths): number[] => l.map((p) => { const q = p.nearest(cx, cz); return q.d < r + 1 ? q.s : -1; }), loud = formed(x, c, 'exclamation'), X = F('fullstop', 1);
  w.addZone('blot', cx, cz, r, c.n('dur'), by, { src: 'ink', mul: c.n('pull'), slow: c.n('slow'), pull: { road: mid(w.paths), air: mid(w.airPaths) }, onEnd: () => { const R = c.n('endR') * size; w.emit({ e: 'burst', kind: 'blot', x: cx, z: cz, r: R, dir: 0, by }); for (const m of [...w.query(cx, cz, R, Q.zones)]) { if (loud) w.stun(m, X.stun, 'stun'); wet(w, m, spillOf(w, x), by); w.damage(m, dmg * c.n('mul') * (loud ? 1 + X.dmg : 1), 'ink', by, 99); } } });
}
/** Everything around is drawn to the middle: those ahead go back, those behind come along. */
function drawIn(w: World, x: ZoneX): void {
  const z = x.z, P = x.pull!; for (const m of w.query(z.x, z.z, z.r, Q.zones)) {
    w.slow(m, x.slow, 0.15); if (m.mode !== 'road') continue; const at = (m.air ? P.air : P.road)[m.path.id]; if (at === undefined || at < 0) continue; const k = m.boss ? 0.12 : 0.35 + 0.65 * m.cc, ds = at - m.e.s; m.push -= Math.max(-x.mul, Math.min(x.mul, ds * 3)) * k; if (!m.boss) m.laneT = 0;
  }
}

// ---------- Strike That ----------
/** Mob.past: so many places, so many ticks apart, in a ring that turns for everybody at once; of each the road, how far along, and where. */
const PAST = { n: 8, every: 16, of: 4 } as const;
/** the tick in which somebody last kept that book */
const book = memory(() => ({ tick: -1 }));
function write(P: Float32Array, i: number, m: Mob): void { const e = m.e; P[i] = e.path; P[i + 1] = e.s; P[i + 2] = e.x; P[i + 3] = e.z; }
/** As if it had always stood here. */
function blank(m: Mob): void { const P = (m.past ??= new Float32Array(PAST.n * PAST.of)); for (let i = 0; i < P.length; i += PAST.of) write(P, i, m); }
/** Everybody's last seconds. One Rune writes them down for the whole team; when there was none for a while, what he finds in the book is old, and it starts anew. */
function remember(w: World, x: HeroX): void {
  if (w.heroes.find((o) => o.h.hero === 'rune' && o.h.state === 'alive') !== x) return; const tick = w.state.tick, L = book(w), gap = tick - L.tick; L.tick = tick; if (gap > 1) for (const m of w.mobs) if (m.past) blank(m);
  if (tick % PAST.every) return; const now = ((tick / PAST.every) % PAST.n) * PAST.of; for (const m of w.mobs) if (m.past) write(m.past, now, m); else blank(m);
}
/** Where it was `sec` seconds ago, and how far it has come since: along its road, or as the crow flies for one that is off it. */
function ago(w: World, m: Mob, sec: number): { d: number; was: Stood } {
  const P = m.past, e = m.e; if (!P) return { d: 0, was: { x: e.x, z: e.z, s: e.s } }; const tick = w.state.tick, last = Math.floor(tick / PAST.every), age = Math.min(PAST.n - 1, Math.max(0, (sec * 30 - (tick % PAST.every)) / PAST.every)), j = Math.floor(age), k = age - j, i0 = ((last - j + PAST.n * 2) % PAST.n) * PAST.of, i1 = ((last - Math.min(PAST.n - 1, j + 1) + PAST.n * 2) % PAST.n) * PAST.of, mix = (o: number): number => P[i0 + o] + (P[i1 + o] - P[i0 + o]) * k;
  const same = P[i1] === e.path, was = { x: mix(2), z: mix(3), s: same ? mix(1) : e.s }; return { d: (m.mode === 'road' || m.mode === 'lamp') && same ? Math.max(0, e.s - was.s) : Math.hypot(e.x - was.x, e.z - was.z), was };
}
function strikeOut(w: World, x: HeroX, c: Cast): void {
  const by = x.h.id, S = shapeOf('strikeout', formOf(x, 'c'), c.rank), t = c.n('t'), A = F('strikeout', 1), P = F('strikeout', 0);
  const blow = (m: Mob, dist: number, was: Stood | 'road'): void => { putBack(w, m, dist, { boss: c.n('boss') }, was); if (talent(x, 'rune16a')) forGood(w, x, m); w.damage(m, c.B * c.n('mul'), 'ink', by, 99); wet(w, m, spillOf(w, x), by); };
  if (talent(x, 'rune16b')) for (const o of w.heroes) if (o.h.state === 'alive' && (o.h.x - c.l.x) ** 2 + (o.h.z - c.l.z) ** 2 <= c.l.r ** 2) for (const slot of ['a', 'b', 'c'] as const) if (o !== x || slot !== 'c') hurry(o, slot, o.h[`${slot}Cd`] * T('rune16b').share);
  w.after(S.delay, () => {
    const all = within(w, c.l, S), then = all.map((m) => ago(w, m, t)); let worst = -1; if (formed(x, c, 'pageone')) all.forEach((m, i) => { if (!m.boss && !m.elite && m.d.cost <= P.cost && (worst < 0 || m.e.hp + m.e.shield > all[worst].e.hp + all[worst].e.shield)) worst = i; });
    all.forEach((m, i) => (i === worst ? blow(m, m.e.s, 'road') : blow(m, then[i].d, then[i].was)));
    // a cast of its own for whoever counts how far somebody has been put back
    if (formed(x, c, 'onceagain')) w.after(A.delay, () => w.with({ great: { left: 0 } }, () => all.forEach((m, i) => { if (!m.dead && m.burrow <= 0) blow(m, then[i].d * A.far, then[i].was); })));
  });
}
/** For Good: no shield any more, and nobody can mend it. */
function forGood(w: World, x: HeroX, m: Mob): void { const e = m.e, L = mem(x).sore, till = w.time + T('rune16a').dur, q = L.find((o) => o.m === m); if (e.shield > 0) { e.shield = 0; w.emit({ e: 'shieldbreak', id: e.id, x: e.x, z: e.z }); } if (q) q.till = till; else L.push({ m, till, hp: e.hp }); }
function keepSore(w: World, x: HeroX): void { const M = mem(x); if (!M.sore.length) return; for (const q of M.sore) if (q.m.e.hp > q.hp) q.m.e.hp = q.hp; else q.hp = q.m.e.hp; if (M.sore.some((q) => q.m.dead || q.till <= w.time)) M.sore = M.sore.filter((q) => !q.m.dead && q.till > w.time); }

// ---------- The Last Chapter ----------
function chapter(w: World, x: HeroX, c: Cast): void {
  const h = x.h, by = h.id, open: { x: number; z: number; t: number }[] = [], E = F('chapter', 0), N = F('chapter', 1), again = formed(x, c, 'errata'), hard = c.n('mul') * (again ? 1 + N.dmg : 1), pools = formed(x, c, 'epilogue'), R = c.n('r'), gap = c.n('gap'), warn = c.n('warn'); let left = c.n('n'), extra = again ? N.n : 0, n = 0, idle = 0, note = talent(x, 'rune20a');
  const reach = handed(x) ? shapeOf('chapter', formOf(x, 'r'), c.rank).reach ** 2 : Infinity;   // in round three he wrote over the whole island, and whoever has no hand still does
  const write = (): void => {
    if (left <= 0) return; const t = w.time, foot = note && left === 1; let b: Mob | null = null, bv = 0; const L = w.mobs.filter((m) => !m.dead && !w.safe(m) && m.burrow <= 0);
    if (foot) { for (const m of L) if (m.e.hp + m.e.shield > bv) { bv = m.e.hp + m.e.shield; b = m; } }
    else for (const m of L) { if ((m.e.x - h.x) ** 2 + (m.e.z - h.z) ** 2 > reach) continue; let v = 0; for (const o of L) if ((o.e.x - m.e.x) ** 2 + (o.e.z - m.e.z) ** 2 < R * R) v += o.boss ? 6 : Math.min(4, o.d.cost); v *= 1 + 0.5 * Math.min(1, m.e.s / m.path.length); for (const o of open) if (o.t > t && (o.x - m.e.x) ** 2 + (o.z - m.e.z) ** 2 < 6) v *= m.boss ? 0.8 : 0.35; if (v > bv) { bv = v; b = m; } }
    if (!b) { if (++idle < 12) w.after(gap, write); return; } left--; if (foot) note = false; const p = w.predict(b, warn), sx = p.x, sz = p.z, last = left <= 0, mul = foot ? T('rune20a').mul : 1; open.push({ x: sx, z: sz, t: t + warn }); w.emit({ e: 'sign', by, n: n++, x: sx, z: sz, r: R, dur: warn, last });
    w.after(warn, () => {
      let fell = false; w.emit({ e: 'burst', kind: 'sign', x: sx, z: sz, r: R, dir: 0, by }); for (const m of [...w.query(sx, sz, R, Q.zones)]) { wet(w, m, spillOf(w, x), by); w.damage(m, c.B * hard * mul, 'ink', by, 99); if (m.dead) fell = true; }
      if (talent(x, 'rune20b')) { const V = T('rune20b'); for (const q of w.towers) if ((q.t.x - sx) ** 2 + (q.t.z - sz) ** 2 <= V.r ** 2) { if (q.t.disabledT > 0) shakeLoose(w, q); q.free = Math.max(q.free, w.time + V.dur); } }
      if (pools) w.addZone('ink', sx, sz, R, E.dur, by, { dps: c.B * E.mul, slow: 1 - E.slow, src: 'ink' }); if (fell && extra > 0) { extra--; if (left++ <= 0) w.after(gap, write); }
    });
    if (left > 0) w.after(gap, write);
  }; write();
}
export const sim: HeroSim = {
  basic: staff, cast: { a: inkLine, b: fullStop, c: strikeOut, r: chapter },
  tick: (w, x) => { remember(w, x); keepSore(w, x); },
  kill: (w, x, m) => { if (m.inkT > w.time && m.inkBy === x.h.id) spill(w, m); },
  off: (_w, x) => { mem(x).sore.length = 0; },
  shots: { ink: { step: (w, s) => { seek(w, s); return false; }, hit: inkBurst } },
  zones: {
    blot: { step: drawIn }, inkline: { step: lineStep },
    /** Epilogue: the ink stays on the road */ ink: { beat: 0.25, flat: true, hit: (w, x, m) => { const h = w.heroes[x.by]; w.slow(m, x.slow, 0.4); if (h) wet(w, m, spillOf(w, h), x.by); w.damage(m, x.dps * 0.25, 'ink', x.by, 99, false, true); } },
  },
  bot: {
    /** three of them on the same road, no more than five steps behind, and a tower that can use it */ a: (s, _h, at) => { const m = s.enemies.find((e) => e.id === at.id); if (!m) return false; let n = 0; for (const e of s.enemies) if (e.path === m.path && e.alt < 1.25 && !(e.flags & (EF.INSIDE | EF.FRESH | EF.BURROWED)) && e.s <= m.s + 0.01 && e.s > m.s - 5) n++; return n >= 3 && s.towers.some((t) => (t.x - at.x) ** 2 + (t.z - at.z) ** 2 < t.range ** 2); },
    /** three that have come far, or anybody at the door */ c: (s, h, at, def) => {
      const r = shapeOf('strikeout', h.cF as 0 | 1 | 2, h.cR).r; let n = 0; for (const f of foesOf(s, def, 0)) { if ((f.x - at.x) ** 2 + (f.z - at.z) ** 2 > (r + f.r) ** 2) continue; if ((f.x - def.lamp.x) ** 2 + (f.z - def.lamp.z) ** 2 < 64) return true; const e = s.enemies.find((q) => q.id === f.id); if (e && e.s > 0.65 * (e.s + f.left)) n++; } return n >= 3;
    },
  },
};
