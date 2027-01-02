/** Saga's rules: a sword in three strokes, a golden seam, a cut that takes everybody off their feet, and an answer to whatever is thrown. Nothing here flies, except the splinters that cards give her. */
import { ENEMIES } from '@/content/enemies';
import { ABILITIES, abilityOf, HEROES, shardsReach, SWING as S, SWING_HIT } from '@/content/heroes';
import { UP } from '@/content/heroes/saga';
import { shapeOf, type ShapeSpec } from '@/content/shapes';
import { wrapAngle } from '@/core/math';
import { formOf, refund, window, type Cast } from '../cast';
import { spend, type Deal } from '../elements';
import { within } from '../foes';
import { landing2, type Landing } from '../landing';
import { memory } from '../memory';
import { lift, shakeLoose, weaken } from '../states';
import { HF } from '../types';
import { Q, TICK, type HeroX, type Mob, type TowerX, type World, type ZoneX } from '../world';
import { inZone } from '../zones';
import { onHit, type Attack } from './basic';
import { bowDamage, rateOf, T, talent } from './core';
import { formed } from './dash';
import type { HeroSim } from './index';

/** On her way through the queue. */
interface Dart { t: number; hits: Set<number>; mul: number; x0: number; z0: number; dir: number; wire: boolean; /** makes the next one come sooner */ quick: boolean; deal: Deal; /** the one it was drawn to */ prey: Mob | null }
/** The blade is up: for so long still, how far round her, what has been caught, and who has run into her. */
interface Guard { t: number; r: number; n: number; met: Set<number>; c: Cast; deal: Deal }
const mem = memory(() => ({
  dart: null as Dart | null, /** how many have made the seam come sooner since it was last cast */ quick: 0, /** in pieces: seconds left, next cut, reach */ shards: null as { t: number; beat: number; dmg: number; cut: number; r: number; deal: Deal; mended: boolean } | null,
  guard: null as Guard | null, /** the next stroke is the heavy one, until then; she is dashing by herself */ heavy: -9, ran: false,
}));
const num = (x: HeroX, slot: 'a' | 'r') => (k: string): number => abilityOf('saga', slot).n[k][Math.max(0, x.h[`${slot}R`] - 1)];
const F = (ab: 'goldseam' | 'risingcut' | 'answer' | 'shards', i: 0 | 1): Readonly<Record<string, number>> => ABILITIES[ab].forms[i].v;

// ---------- the chain ----------
const inArc = (m: Mob, x: number, z: number, aim: number, arc: number): boolean => { if (arc >= Math.PI) return true; const dx = m.e.x - x, dz = m.e.z - z, d = Math.sqrt(dx * dx + dz * dz); if (d < m.r + 0.7) return true; return Math.abs(wrapAngle(Math.atan2(dx, dz) - aim)) < arc + Math.asin(Math.min(1, m.r / d)); };
/** whom she was after is hit if its edge is this near where she comes to a stop */
const NEAR = 1.5;
/** so long after a dash the next stroke is the heavy one */
const OUT = 0.8;
/** how much harder the heavy stroke hits for the mark it breaks */
const BREAK = 1.6;
/** One stroke: left, right, and the third comes down hard. The first one after a dash is a third one. */
function swing(w: World, x: HeroX, a: Attack): void {
  const h = x.h, m = x.m, M = mem(x), step = M.heavy > w.time ? 3 : (h.step % 3) + 1, chop = step === 3, base = HEROES.saga.period * (chop ? S.rest : 1); M.heavy = -9; h.step = step; a.rest = chop ? S.rest : 1; h.shotPeriod = base / rateOf(w, x); h.shotT = w.time;
  const arc = chop ? (m.turn ? Math.PI : S.chopArc) : S.arc, reach = h.range * (chop ? S.chopReach : 1), aim = a.aimed ? a.aim : h.aim; w.emit({ e: 'swing', by: h.id, step, x: h.x, z: h.z, dir: aim, reach, arc, dur: h.shotPeriod, up: !!a.target && w.isAir(a.target) });
  const dmg = bowDamage(w, x) * (chop ? (talent(x, 'saga4b') ? T('saga4b').chop : S.chop) * (1 + m.chop + m.turn) : 1);
  w.after(SWING_HIT[step], () => {
    if (h.state !== 'alive') return; for (const q of [...w.query(h.x, h.z, reach, Q.heroes)]) if (!q.dead && inArc(q, h.x, h.z, aim, arc)) { cut(w, x, q, chop && spend(q) ? dmg * BREAK : dmg); if (chop && !q.dead) { w.stun(q, S.stun * (1 + m.chop), 'stun'); w.knock(q, S.knock); } }
    if (chop && talent(x, 'saga4a')) w.after(T('saga4a').t, () => thrust(w, x, aim));
  });
}
/** Fourth Beat: straight ahead, long and narrow: `width` from the middle to the edge, like every line. */
function thrust(w: World, x: HeroX, dir: number): void {
  const h = x.h, V = T('saga4a'); if (h.state !== 'alive' || h.flags & HF.SHARDS) return; const s = Math.sin(dir), c = Math.cos(dir), l: Landing = { shape: 'line', x0: h.x, z0: h.z, x: h.x + s * V.d, z: h.z + c * V.d, dir, len: V.d, r: V.width, ang: 0, end: 0, over: 0, pd: dir, pl: V.d, path: -1, id: 0, n: 1, row: [] };
  w.emit({ e: 'swing', by: h.id, step: 4, x: h.x, z: h.z, dir, reach: V.d, arc: 0.1, dur: 0.25, up: false }); for (const q of within(w, l, { shape: 'line', reach: V.d, r: l.r, delay: 0, air: true, ground: true })) cut(w, x, q, bowDamage(w, x) * V.mul);
}
/** Cards that would give a bow more arrows give her splinters. */
export function splinters(w: World, x: HeroX, a: Attack): void {
  const h = x.h, m = x.m, aim = h.aim, sx = h.x + Math.sin(aim) * 0.6, sz = h.z + Math.cos(aim) * 0.6, y = w.ground(h.x, h.z) + 1.1; const shard = (mul: number, tgt: Mob | null, dir: number): void => { const crit = w.rng.chance(m.crit); w.fire('shard', h.id, sx, y, sz, tgt, 26, bowDamage(w, x) * mul * S.shard * (crit ? m.critMul : 1), 'blade', { hero: x, crit, ap: m.ap, burn: m.burn, dir, reach: 9, pierce: tgt ? 0 : 1 }); };
  if (m.split > 0) { const others = w.spot(h.x, h.z, 9, Q.heroes).filter((q) => q !== a.target && !q.dead).sort((p, q) => (w.isAir(q) ? 1 : 0) - (w.isAir(p) ? 1 : 0) || (p.e.x - h.x) ** 2 + (p.e.z - h.z) ** 2 - (q.e.x - h.x) ** 2 - (q.e.z - h.z) ** 2 || p.e.id - q.e.id); for (let i = 0; i < m.split; i++) if (others[i]) shard(m.splitMul, others[i], 0); }
  if (m.volleyEvery > 0 && a.n % m.volleyEvery === 0) for (let i = 0; i < m.volleyN - 1; i++) shard(m.volleyMul, null, aim + (i - (m.volleyN - 2) / 2) * 0.3);
}
/** The blade meets a pest: everything that hangs on her weapon comes along. */
function cut(w: World, x: HeroX, q: Mob, dmg: number): void { const crit = w.rng.chance(x.m.crit); if (crit) dmg *= x.m.critMul; dmg = onHit(w, x, { burn: x.m.burn, p: { crit } }, q, dmg); w.damage(q, dmg, 'blade', x.h.id, x.m.ap, crit); }

// ---------- Gold Seam ----------
function seam(w: World, x: HeroX, c: Cast): void {
  const h = x.h, M = mem(x), quick = formed(x, c, 'goodasnew'), wire = formed(x, c, 'goldwire'), D: Dart = { t: 0.35, hits: new Set(), mul: c.mul, x0: h.x, z0: h.z, dir: c.l.dir, wire, quick, deal: w.deal, prey: c.mark?.mob ?? null };
  M.quick = 0;
  // an echo that carries nobody: the seam comes back where the first one was
  if (c.echo && (h.dashT <= 0 || Math.abs(c.l.x0 - h.x) + Math.abs(c.l.z0 - h.z) > 0.01)) { D.x0 = c.l.x0; D.z0 = c.l.z0; for (const q of within(w, c.l, shapeOf('goldseam', formOf(x, 'a'), c.rank))) slash(w, x, D, q); hang(w, x, D, c.l.x, c.l.z); return; }
  M.dart = D; if (!c.echo && talent(x, 'saga8a')) window(x, 'a', T('saga8a').again, h.x, h.z);
}
/** Turn Around: the same way back, half as hard. The first seam hangs where she turned. */
function back(w: World, x: HeroX, c: Cast): void { const h = x.h, M = mem(x); if (M.dart) { const D = M.dart; M.dart = null; hang(w, x, D, h.x, h.z); } M.dart = { t: 0.35, hits: new Set(), mul: c.mul * T('saga8a').mul, x0: h.x, z0: h.z, dir: c.l.dir, wire: formed(x, c, 'goldwire'), quick: formed(x, c, 'goodasnew'), deal: w.deal, prey: null }; }
/** The cut on the way through carries what she has borrowed from the nearest tower; without one, whatever her blade carries. */
function slash(w: World, x: HeroX, D: Dart, q: Mob): void {
  D.hits.add(q.e.id); w.with({ ...D.deal, el: D.deal.el > 0 ? D.deal.el : -1 }, () => cut(w, x, q, bowDamage(w, x) * D.mul * num(x, 'a')('cut')));
  const V = F('goldseam', 1), M = mem(x); if (D.quick && M.quick < V.n) { M.quick++; refund(x, 'a', V.s); }   // Good as New
}
function dartTick(w: World, x: HeroX): void {
  const h = x.h, M = mem(x), D = M.dart!; D.t -= TICK; for (const q of [...w.query(h.x, h.z, 1.2, Q.heroes)]) if (!D.hits.has(q.e.id)) slash(w, x, D, q);
  if (D.t > 0 && h.dashT > 0) return; const q = D.prey; if (q && !q.dead && !w.safe(q) && q.burrow <= 0 && !D.hits.has(q.e.id) && w.dist2(q, h.x, h.z) <= (NEAR + q.r) ** 2) slash(w, x, D, q);   // the one she was after has walked on a little
  M.dart = null; hang(w, x, D, h.x, h.z);
}
/** The seam stays in the air from where she came to there, and then it bursts. */
function hang(w: World, x: HeroX, D: Dart, tx: number, tz: number): void {
  const h = x.h, n = num(x, 'a'), wide = shapeOf('goldseam', 0, h.aR).r, dmg = bowDamage(w, x) * D.mul, dx = tx - D.x0, dz = tz - D.z0, len = Math.hypot(dx, dz), V = F('goldseam', 0); if (len < 0.5) return;
  const zx: ZoneX = w.addZone('seam', D.x0 + dx / 2, D.z0 + dz / 2, len / 2, D.wire ? V.dur : n('dur'), h.id, { dps: D.wire ? dmg * V.mul : 0, slow: V.slow, src: 'blade', tick: 0.25, deal: D.deal, onEnd: () => { w.emit({ e: 'burst', kind: 'seam', x: zx.z.x, z: zx.z.z, r: zx.z.r, dir: zx.z.dir, by: h.id }); for (const q of inZone(w, zx, wide, zx.z.r)) w.damage(q, dmg * n('mul'), 'blade', h.id, 12); } }); zx.z.dir = Math.atan2(dx, dz); zx.z.len = len;
}
/** Gold Road: whoever dashes through it has a dash again at once. */
function road(w: World, x: ZoneX): void {
  const she = w.heroes[x.by], z = x.z; if (!she || !talent(she, 'saga8b')) return; const s = Math.sin(z.dir), c = Math.cos(z.dir);
  for (const o of w.heroes) { const h = o.h; if (h.state !== 'alive' || h.dashT <= 0 || h.dashCd <= 0 || mem(o).dart) continue; const dx = h.x - z.x, dz = h.z - z.z; if (Math.abs(dx * c - dz * s) < 0.9 && Math.abs(dx * s + dz * c) < z.r + 0.5) h.dashCd = 0; }
}

// ---------- Skyward Cut ----------
/** From below: up they go, and she with them. */
function rise(w: World, x: HeroX, c: Cast): void {
  const h = x.h, by = h.id, spec = shapeOf('risingcut', formOf(x, 'b'), c.rank), more = formed(x, c, 'oncemore'), hard = formed(x, c, 'hardground'), O = F('risingcut', 0), H = F('risingcut', 1), air = c.n('air') + (more ? O.air : 0), met = new Map<Mob, number>();
  const onLand = (m: Mob): void => { const n = met.get(m) ?? 0; if (n >= H.most) return; met.set(m, n + 1); w.stun(m, H.stun, 'stun'); w.damage(m, c.B * H.mul, 'blade', by, 6); };
  w.after(spec.delay, () => {
    x.up = air; for (const m of within(w, c.l, spec)) {
      w.damage(m, c.B * c.n('mul'), 'blade', by, 6); if (m.dead) continue; const t = air * (m.d.cost > 8 ? 0.5 : 1);
      if (lift(w, m, t, c.B * c.n('land'), hard ? H.r : 0, { by, src: 'blade', ap: 6, ...(hard ? { onLand } : undefined) }) && talent(x, 'saga16b')) weaken(w, m, 'air', T('saga16b').k, m.liftT - w.time);
    }
    if (more) w.after(air / 2, () => { if (h.state !== 'alive') return; w.emit({ e: 'swing', by, step: 2, x: h.x, z: h.z, dir: h.aim, reach: O.r, arc: Math.PI, dur: 0.3, up: true }); for (const m of within(w, { ...c.l, shape: 'self', x: h.x, z: h.z, r: O.r }, { shape: 'self', reach: 0, r: O.r, delay: 0, air: true, ground: true })) w.damage(m, c.B * O.mul, 'blade', by, 6); });
  });
}

// ---------- Answer in Kind ----------
/** The blade goes up: what sits on the towers near her lets go at once. */
function answer(w: World, x: HeroX, c: Cast): void {
  const h = x.h; mem(x).guard = { t: c.n('dur'), r: c.l.r, n: 0, met: new Set(), c, deal: w.deal }; for (const t of w.towers) if (t.t.disabledT > 0 && near(h, t, c.l.r)) shakeLoose(w, t);
}
const near = (h: { x: number; z: number }, t: TowerX, r: number): boolean => (t.t.x - h.x) ** 2 + (t.t.z - h.z) ** 2 <= r * r;
/** One more that she has caught. */
function caught(w: World, x: HeroX, px: number, pz: number): void {
  const h = x.h, G = mem(x).guard!, V = T('saga16a'); G.n++; w.emit({ e: 'charmfx', by: h.id, id: 'answer', x: px, z: pz, r: 0.6 });
  if (talent(x, 'saga16a') && G.n <= Math.round(V.most / V.charge)) h.rCharge = Math.min(x.m.rMax, h.rCharge + V.charge);
}
/** Is a Saga with her blade up standing close enough to take what is meant for this tower? For jamTower: whatever comes without flying (dust, a boss's fist, fire) goes past shots.ts. */
export function catches(w: World, t: TowerX): boolean { for (const x of w.heroes) if (x.h.hero === 'saga' && x.h.state === 'alive') { const G = mem(x).guard; if (G && near(x.h, t, G.r)) { caught(w, x, t.t.x, t.t.z); return true; } } return false; }
function guardTick(w: World, x: HeroX): void {
  const h = x.h, M = mem(x), G = M.guard!, { c } = G; h.flags |= HF.CATCHING; h.speed *= c.n('walk'); x.cd = Math.max(x.cd, 0.15); G.t -= TICK;
  for (const t of w.towers) if (near(h, t, G.r)) t.free = Math.max(t.free, w.time + 2 * TICK);
  for (const s of w.shots) { const p = s.p; if (p.owner >= 0 || p.kind === 'seed' || s.ttl <= -50) continue; const here = (p.x - h.x) ** 2 + (p.z - h.z) ** 2 <= G.r ** 2; if (!here && !(s.lob && w.towers.some((t) => near(h, t, G.r) && (t.t.x - s.tx) ** 2 + (t.t.z - s.tz) ** 2 < 1))) continue; s.ttl = -99; s.onLand = null; caught(w, x, p.x, p.z); }
  for (const m of [...w.query(h.x, h.z, c.n('touch'), Q.heroes)]) if (!w.isAir(m) && !G.met.has(m.e.id)) { G.met.add(m.e.id); w.stun(m, c.n('stun'), 'stun'); }
  if (G.t > 0) return; M.guard = null; h.flags &= ~HF.CATCHING; w.with(G.deal, () => sendBack(w, x, G));
}
/** With interest, toward where the hand points now. */
function sendBack(w: World, x: HeroX, G: Guard): void {
  const h = x.h, { c } = G, spec = shapeOf('answer', formOf(x, 'c'), c.rank), dir = x.input?.atk && x.input.aim !== undefined ? x.input.aim : h.aim, l = landing2({ ...c.l, x0: h.x, z0: h.z, x: h.x, z: h.z, dir, row: [] }, spec)!, round = l.shape === 'self';
  h.aim = dir; w.emit({ e: 'burst', kind: round ? 'shards' : 'seam', x: round ? h.x : (l.x0 + l.x) / 2, z: round ? h.z : (l.z0 + l.z) / 2, r: round ? l.r : l.len / 2, dir, by: h.id });
  const dmg = c.B * (c.n('mul') + c.n('each') * Math.min(G.n, c.n('most'))); for (const m of within(w, l, spec.also!)) w.damage(m, dmg, 'blade', h.id, 12); if (c.form === 'inherlee') shelter(w, h);
}
/** In Her Lee. TowerX.reach begins anew in every step before anybody can add to it, so the range itself is longer for as long as it lasts: what it was, what it is now, until when. */
const lee = memory(() => ({ t: -1, base: 0, set: 0 }));
function shelter(w: World, h: { x: number; z: number }): void { const V = F('answer', 1); for (const t of w.towers) if (near(h, t, V.r)) { t.free = Math.max(t.free, w.time + V.dur); lee(t).t = w.time + V.dur; stretch(w, t); } }
/** Called in every step by every Saga, and all of them come to the same: longer while it lasts, as it was afterwards. Whoever has improved the tower meanwhile has given it a new range. */
function stretch(w: World, t: TowerX): void {
  const L = lee(t); if (L.t > w.time) { if (t.range !== L.set) { L.base = t.range; t.range = L.set = L.base * (1 + F('answer', 1).far); } } else if (L.set) { if (t.range === L.set) t.range = L.base; L.set = 0; L.t = -1; }
}

// ---------- Shards ----------
function shatter(w: World, x: HeroX, c: Cast): void { const V = F('shards', 0), big = formed(x, c, 'dinnerservice'); mem(x).shards = { t: c.n('dur') * (big ? 1 + V.dur : 1), beat: 0, dmg: c.B, cut: c.n('mul') * (big ? 1 + V.dmg : 1), r: shardsReach(x.h.charms, formOf(x, 'r')), deal: w.deal, mended: formed(x, c, 'strongermended') }; x.h.step = 0; }
function shardsTick(w: World, x: HeroX): void {
  const h = x.h, M = mem(x), s = M.shards!, n = num(x, 'r'); h.flags |= HF.SHARDS; h.speed *= 1 + n('speed'); s.t -= TICK; s.beat -= TICK; if (talent(x, 'saga20a')) undertow(w, h, s.r);
  w.with(s.deal, () => {
    if (s.beat <= 0) { s.beat += n('tick'); for (const q of [...w.query(h.x, h.z, s.r, Q.heroes)]) { w.damage(q, s.dmg * s.cut, 'blade', h.id, 8); w.slow(q, n('slow'), 0.4); } }
    if (s.t > 0) return; M.shards = null; h.flags &= ~HF.SHARDS; w.emit({ e: 'burst', kind: 'shards', x: h.x, z: h.z, r: n('endR'), dir: h.dir, by: h.id }); w.blast(h.x, h.z, n('endR'), s.dmg * n('end') * (s.cut / n('mul')), 'blade', h.id, { ap: 12, stun: n('stun'), knock: n('knock') });
  });
  if (s.t > 0) return; if (s.mended) { const V = F('shards', 1); x.hasteT = w.time + V.dur; x.haste = V.rate; }
  if (talent(x, 'saga20b')) for (const slot of ['a', 'b', 'c'] as const) refund(x, slot, h[`${slot}Cd`] - 1e-4);   // the dial still has to run out, or what is stored would not fill up
}
/** Only those who have come further than she stands: nobody is brought nearer the Hearth. */
function undertow(w: World, h: { x: number; z: number }, r: number): void { const v = T('saga20a').pull; for (const m of w.query(h.x, h.z, r, Q.heroes)) if (m.mode === 'road' && m.e.held !== 2 && m.path.nearest(h.x, h.z).s < m.e.s) m.push += v * (m.boss ? 0.25 : 1); }

export const sim: HeroSim = {
  basic: swing, cast: { a: seam, b: rise, c: answer, r: shatter }, again: back,
  dash: (w, x, at) => { const M = mem(x); if (at === 'go') M.ran = true; else if (M.ran) { M.ran = false; M.heavy = w.time + OUT; } },
  tick: (w, x) => {
    const h = x.h, M = mem(x); if (w.time - h.shotT > S.lapse && h.step) h.step = 0; if (talent(x, 'saga4b')) h.range *= T('saga4b').reach; if (x.up > 0) { h.range += UP.reach; h.speed *= UP.pace; }
    if (M.dart) dartTick(w, x); if (M.shards) shardsTick(w, x); if (M.guard) guardTick(w, x); for (const t of w.towers) if (lee(t).t > 0) stretch(w, t);
  },
  off: (w, x) => { const M = mem(x); M.dart = M.shards = M.guard = null; for (const t of w.towers) if (lee(t).t > 0) { lee(t).t = 0; stretch(w, t); } },
  zones: { /** Gold Wire: whoever crosses the seam while it hangs there */ seam: { step: (w, x) => { road(w, x); if (x.tick > 0 || x.dps <= 0) return; x.tick = 0.5; for (const q of inZone(w, x, 0.5, x.z.r)) { w.slow(q, x.slow, 0.7); w.damage(q, x.dps, 'blade', x.by, 12); } } } },
  bot: {
    /** three in front of her, or something that flies close by */ b: (s, h, at) => at.value >= 3 || s.enemies.some((e) => e.alt > 1.25 && (e.x - h.x) ** 2 + (e.z - h.z) ** 2 < 3.5 ** 2),
    /** two throws on their way, a tower that is stuck beside her, or a boss that draws breath */ c: (s, h) => { const d = (o: { x: number; z: number }): number => (o.x - h.x) ** 2 + (o.z - h.z) ** 2; let n = 0; for (const p of s.projectiles) if (p.owner < 0 && d(p) < 36) n++; return n >= 2 || s.towers.some((t) => t.jam !== '' && d(t) < 16) || s.enemies.some((e) => ENEMIES[e.type].boss && e.act === 'windup' && d(e) < 81); },
  },
};
