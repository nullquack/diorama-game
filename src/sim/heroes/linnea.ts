/** Linnea's rules: an arrow that takes root, rain on one spot, the one everybody is to shoot at, and a hunt that runs the whole road the wrong way. */
import { ENEMIES } from '@/content/enemies';
import { ABILITIES, HEROES } from '@/content/heroes';
import { shapeOf } from '@/content/shapes';
import { clamp } from '@/core/math';
import { formOf, refund, type Cast } from '../cast';
import { touch } from '../elements';
import { within } from '../foes';
import { copyAt } from '../landing';
import { memory } from '../memory';
import { addSoldier } from '../soldiers';
import { blind, brittle, forget, hunt as hunted, root, shakeLoose } from '../states';
import { HF } from '../types';
import { Q, TICK, type HeroX, type Mob, type Shot, type SoldierX, type World } from '../world';
import { loose, type Attack } from './basic';
import { T, talent } from './core';
import { faster, formed } from './dash';
import type { HeroSim } from './index';

/** the next arrow is a well-aimed one (she has just dashed); those she has pointed out, whether the one great arrow has been spent on them, how much of the rest is still to be given back, and whether they end there */
const mem = memory(() => ({ sure: false, marks: [] as { m: Mob; spent: boolean }[], back: 0, end: false }));
const F = (ab: 'rootarrow' | 'arrowrain' | 'huntmark' | 'hunt', i: 0 | 1): Readonly<Record<string, number>> => ABILITIES[ab].forms[i].v;

// ---------- Longbow ----------
/** By hand, the further away it is, the better she aims: so much of a chance for every step beyond five, and no more after six of them. */
const FAR = { from: 5, per: 0.02, most: 6 } as const;
function bow(w: World, x: HeroX, a: Attack): void {
  const h = x.h, m = x.m, M = mem(x), was = m.crit, d = a.aimed && a.target ? Math.sqrt(w.dist2(a.target, h.x, h.z)) : 0;
  if (M.sure) { M.sure = false; if (!a.steady) { a.steady = true; a.dmg *= 1 + m.steadyDmg; } }
  m.crit = was + FAR.per * clamp(d - FAR.from, 0, FAR.most); h.shotT = w.time; const s = loose(w, x, a, 1, 0, false); m.crit = was;
  if (a.steady && talent(x, 'linnea4a')) { s.pierce += T('linnea4a').pierce; s.ttl = Math.max(s.ttl, (h.range * 1.35) / HEROES.linnea.arrowSpeed); }
}
/** No Way Back: her arrow finds somebody she has pointed out who has little left. */
function hit(w: World, x: HeroX, m: Mob, dmg: number, s: Shot | null): number {
  const h = x.h, M = mem(x), V = F('huntmark', 1); if (!M.end || s?.src !== 'arrow' || m.huntBy !== h.id || m.huntT <= w.time || m.e.hp > m.e.maxHp * V.hp) return dmg;
  if (m.boss) { const q = M.marks.find((o) => o.m === m); if (!q || q.spent) return dmg; q.spent = true; dmg = (dmg / (s.p.crit ? x.m.critMul : 1)) * V.boss; s.p.crit = true; return dmg; }
  w.with({ el: 0, great: null, jump: null }, () => w.mute(() => w.damage(m, m.e.hp + m.e.shield + 1, 'arrow', h.id, 99, true))); return dmg;
}

// ---------- Root Arrow ----------
/** Held where it is; with Deep Roots it can do nothing else either. */
function hold(w: World, x: HeroX, m: Mob, dur: number): void { const d = root(w, m, dur); if (d > 0 && talent(x, 'linnea8b')) blind(w, m, d); }
function rootArrow(w: World, x: HeroX, c: Cast): void {
  const h = x.h, S = shapeOf('rootarrow', formOf(x, 'a'), c.rank), y = w.ground(h.x, h.z) + 0.9, k = formed(x, c, 'threeshoots') ? F('rootarrow', 1).mul : 1, B = c.B * c.n('mul') * k, lane = { ...c.l, row: [] };
  for (let i = 0; i < c.l.n; i++) { copyAt(c.l, S, i, lane); w.fire('rootarrow', h.id, lane.x0, y, lane.z0, null, S.reach / S.delay, 0, 'arrow', { dir: lane.dir, reach: S.reach, quiet: i > 0 }); }   // for the eye; who is hit is settled below
  w.after(S.delay, () => {
    const first = within(w, c.l, S), near: Mob[] = [], V = F('rootarrow', 0);
    for (const m of first) for (const o of w.query(m.e.x, m.e.z, S.first!, Q.yours)) if (!first.includes(o) && !near.includes(o)) near.push(o);
    for (const m of first) { w.emit({ e: 'impact', kind: 'rootarrow', x: m.e.x, y: m.y, z: m.e.z, r: S.first! }); if (formed(x, c, 'thicket')) w.addZone('thicket', m.e.x, m.e.z, V.r, V.dur, h.id, { dps: c.B * V.mul, slow: V.slow, src: 'arrow', mul: 1 }); }
    for (const m of first) { hold(w, x, m, c.n('hold')); w.damage(m, B, 'arrow', h.id, 2); } for (const m of near) { hold(w, x, m, c.n('hold')); w.damage(m, B * c.n('near'), 'arrow', h.id, 2); }
  });
}

// ---------- Arrow Rain ----------
/** The first fall comes so soon that there is room for ten of them, as it is written. */
const FIRST = 0.2;
function rain(w: World, x: HeroX, c: Cast): void {
  const [W, A] = [F('arrowrain', 0), F('arrowrain', 1)], wide = formed(x, c, 'cloudburst'), along = formed(x, c, 'followingrain');
  w.addZone('rainarrows', c.l.x, c.l.z, c.n('r') * (wide ? W.r : 1), c.n('dur') * (wide ? 1 + W.dur : 1) * (c.echo ? x.m.echo : 1), x.h.id, { chase: along ? A.speed : 0, dps: c.B * c.n('mul') * (along ? 1 + A.dmg : 1), slow: c.n('slow'), tick: FIRST, mul: c.n('tick'), src: 'arrow' });
}

// ---------- Hunter's Mark ----------
function point(w: World, x: HeroX, c: Cast): void {
  const h = x.h, M = mem(x), more = formed(x, c, 'moregame'), k = c.n('k') * (more ? F('huntmark', 0).mul : 1); for (const q of M.marks) forget(w, q.m, h.id); M.marks.length = 0; M.back = c.n('back'); M.end = formed(x, c, 'nowayback');
  for (const m of within(w, c.l, shapeOf('huntmark', formOf(x, 'c'), c.rank))) put(w, x, m, k, c.n('dur'));
}
function put(w: World, x: HeroX, m: Mob, k: number, dur: number): void { hunted(w, m, x.h.id, k, dur); if (m.huntBy === x.h.id && m.huntT > w.time) mem(x).marks.push({ m, spent: false }); }
/** One she has pointed out is down, whoever did it. */
function fallen(w: World, x: HeroX, m: Mob): void {
  const M = mem(x), i = M.marks.findIndex((q) => q.m === m); if (i < 0) return; M.marks.splice(i, 1); const left = m.huntT - w.time; if (left <= 0 || m.huntBy !== x.h.id) return;
  if (talent(x, 'linnea16b')) w.extra(T('linnea16b').n, m.e.x, m.e.z); if (talent(x, 'linnea16a') && jump(w, x, m, left)) return;   // it lives on, so nothing is given back
  if (M.back > 0) { refund(x, 'c', x.h.cCdMax * M.back); M.back = 0; }   // once for each cast
}
/** Old Grudge: to the strongest nearby who is not pointed out yet. */
function jump(w: World, x: HeroX, m: Mob, left: number): boolean {
  let b: Mob | null = null, bh = 0; for (const o of w.query(m.e.x, m.e.z, T('linnea16a').r, Q.yours)) { const v = o.e.hp + o.e.shield; if (o !== m && o.huntT <= w.time && (v > bh || (v === bh && b && o.e.id < b.e.id))) { bh = v; b = o; } } if (!b) return false; put(w, x, b, m.huntK, left); return true;
}

// ---------- The Wild Hunt ----------
/** whether it has turned already, and how fast it runs */
const run = memory(() => ({ home: false, v: 15 }));
/** One down the busiest road, or the whole herd. By hand the first takes the road that was pointed at. */
function hunt(w: World, x: HeroX, c: Cast): void {
  const h = x.h; let here = 0, hd = 1e9; w.paths.forEach((p, i) => { const q = p.nearest(h.x, h.z); if (q.d < hd) { hd = q.d; here = i; } }); const mine = c.l.path;
  const busy = w.paths.map((_, i) => ({ i, n: w.mobs.reduce((a, m) => a + (!m.dead && !w.safe(m) && !m.air && m.e.path === i ? m.d.cost : 0), 0) + (i === here ? 0.5 : 0) + (i === mine ? 1e6 : 0) })).sort((a, b) => b.n - a.n || a.i - b.i); const H = F('hunt', 0), herd = formed(x, c, 'herd'), rime = formed(x, c, 'frostriders'), width = shapeOf('hunt', 0, c.rank).r;
  for (let k = 0; k < (herd ? H.n : 1); k++) { const p = w.paths[busy[k % busy.length].i], q = p.at(p.length), s = addSoldier(w, 'stag', q.x, q.z, q.x, q.z, 1, { owner: h.id, by: h.id, dmg: c.B * c.n('mul') * (herd ? H.mul : 1), ttl: 20, src: x, run: { path: p, s: p.length, hits: new Set(), width, stun: c.n('stun'), wait: Math.floor(k / busy.length) * 0.7, rime } }); run(s).v = c.n('speed'); }
}
/** Against the traffic, from the Hearth to the edge of the world. There and Back: only to the gate, and then home behind them. */
function gallop(w: World, x: SoldierX): void {
  const s = x.s, r = x.run!, R = run(x), she = w.heroes[x.by]; if (r.wait > 0) { r.wait -= TICK; return; } r.s += (R.home ? R.v : -R.v) * TICK;
  if (!R.home && she && r.s <= r.path.gate && talent(she, 'linnea20a')) { R.home = true; r.s = r.path.gate; r.hits.clear(); x.dmg *= T('linnea20a').mul; } if (r.s <= 0 || r.s >= r.path.length) { s.hp = 0; return; }
  const p = r.path.at(r.s, 0); s.x = p.x; s.z = p.z; s.dir = R.home ? Math.atan2(p.tx, p.tz) : Math.atan2(-p.tx, -p.tz); s.moving = 1; if (she && talent(she, 'linnea20b')) riderless(w, she, s.x, s.z);
  for (const m of [...w.query(s.x, s.z, r.width, Q.heroes)]) { if (r.hits.has(m.e.id)) continue; if (w.isAir(m) && m.e.held !== 2) continue;   /* only what is on the ground, as it is drawn */ r.hits.add(m.e.id); s.shotT = w.time; w.stun(m, r.stun, 'stun'); w.knock(m, 2.5); w.damage(m, x.dmg, 'melee', x.by, 8); if (r.rime && !m.dead) chill(w, m); }
}
/** Rime Riders: a boss does not stand still for it. */
function chill(w: World, m: Mob): void { const V = F('hunt', 1); if (m.boss) root(w, m, V.dur); else w.stun(m, V.dur, 'freeze'); brittle(w, m, V.brittle, V.brittleT); }
function riderless(w: World, she: HeroX, x: number, z: number): void {
  const r2 = T('linnea20b').r ** 2; for (const t of w.towers) if (t.t.disabledT > 0 && (t.t.x - x) ** 2 + (t.t.z - z) ** 2 <= r2) shakeLoose(w, t);
  if (she.h.state === 'alive') for (const p of w.state.pickups) if (p.to < 0 && p.kind !== 'oil' && p.value > 0 && (p.x - x) ** 2 + (p.z - z) ** 2 <= r2) p.to = she.h.id;
}

export const sim: HeroSim = {
  basic: bow, hit, cast: { a: rootArrow, b: rain, c: point, r: hunt }, kill: fallen,
  dash: (_w, x, at) => { if (at === 'end') mem(x).sure = true; },
  /** As good as standing still: until the first arrow after a dash, and half of it while she walks with Light on Her Feet. */
  tick: (w, x) => { if (x.h.flags & HF.STEADY) return; if (mem(x).sure) faster(w, x, x.m.steadyRate); else if (x.h.moving > 0.1 && talent(x, 'linnea4b')) faster(w, x, T('linnea4b').rate); },
  off: (w, x) => { const M = mem(x); for (const q of M.marks) forget(w, q.m, x.h.id); M.marks.length = 0; M.sure = false; },
  zones: {
    rainarrows: { step: (w, x) => {
      if (x.tick > 0) return; const z = x.z; x.tick += x.mul;   // on the beat, or there would be one fall less
      for (const m of [...w.query(z.x, z.z, z.r, Q.zones)]) { w.slow(m, x.slow, 0.6); w.damage(m, x.dps, 'arrow', x.by, 2); }
      for (let i = 0; i < 2; i++) { const a = w.rng.range(0, 6.283), d = Math.sqrt(w.rng.next()) * z.r, ix = z.x + Math.sin(a) * d, iz = z.z + Math.cos(a) * d; w.emit({ e: 'impact', kind: 'rainarrow', x: ix, y: w.ground(ix, iz), z: iz, r: 0 }); }
    } },
    /** Scratches all the time, which leaves no mark; the mark it leaves itself, at every second beat. */
    thicket: { step: (w, x) => { if (x.tick > 0) return; x.tick = 0.5; const z = x.z, leaf = x.mul > 0; x.mul = -x.mul; for (const m of [...w.query(z.x, z.z, z.r, Q.zones)]) { if (w.isAir(m)) continue; w.slow(m, x.slow, 0.6); if (leaf) touch(w, m, x.by); w.damage(m, x.dps, 'arrow', x.by, 2, false, true); } } },
  },
  soldiers: { stag: { think: gallop } },
  bot: {
    /** the foremost is heavy, quick or a thief, or has somebody close by */ a: (s, _h, at) => { const e = s.enemies.find((q) => q.id === at.id); return at.value >= 1.5 || (!!e && ENEMIES[e.type].tags.some((t) => t === 'tank' || t === 'fast' || t === 'hunter')); },
    /** a boss at once, else somebody who will live long enough for it to be worth it */ c: (s, _h, at) => { const e = s.enemies.find((q) => q.id === at.id); return !!e && (!!ENEMIES[e.type].boss || e.hp + e.shield > 12 * HEROES.linnea.dmg * (1 + 0.055 * (Math.min(s.wave, 40) - 1))); },
  },
};
