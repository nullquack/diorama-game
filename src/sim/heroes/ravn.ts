/** Ravn's rules: three knives that count for more from behind, a step through the dark that leaves somebody standing there, a trade of places, a piece of night over the road, and four of him. */
import { ENEMIES } from '@/content/enemies';
import { ABILITIES, HEROES } from '@/content/heroes';
import { KNIVES } from '@/content/heroes/ravn';
import { shapeOf } from '@/content/shapes';
import { elementOf } from '@/content/towers';
import { lerpAngle, wrapAngle } from '@/core/math';
import { formOf, refund, window as open, type Cast } from '../cast';
import type { Deal } from '../elements';
import { foesOf, within } from '../foes';
import type { Landing } from '../landing';
import { memory } from '../memory';
import { jumpTo, standNear } from '../move';
import { addSoldier } from '../soldiers';
import { blind, lure, putBack, turn, weaken } from '../states';
import { EF, elCode, HF, type EnemyId } from '../types';
import { Q, TICK, type HeroX, type Mob, type Shot, type SoldierX, type World, type ZoneX } from '../world';
import { prey, type Attack } from './basic';
import { bowDamage, rateOf, T, talent } from './core';
import { formed } from './dash';
import type { HeroSim } from './index';

type Ab = 'shadowstep' | 'tradeplaces' | 'blackout' | 'fourofhim';
const F = (ab: Ab, i: 0 | 1): Readonly<Record<string, number>> => ABILITIES[ab].forms[i].v;
const own = HEROES.ravn, AP = 6;
/** what his abilities are measured in: a whole throw, not one knife */
const WHOLE = KNIVES.n;
/** what counts as heavy, as everywhere */
const HEAVY = 8;
const heavy = (m: Mob): boolean => m.d.cost > HEAVY;
const gone = (w: World, m: Mob): boolean => m.dead || w.safe(m) || m.burrow > 0;
/** Four of Him while it lasts. */
interface Four { c: Cast; deal: Deal; t: number; more: number; all: SoldierX[]; share: number }
const mem = memory(() => ({
  /** until then the next throw comes from behind, whatever way they look */ sure: -9, /** whom he has just hit from behind, and when */ back: null as Mob | null, backT: -9,
  /** the copies he has left standing, the oldest first; the one he can go back to */ left: [] as SoldierX[], door: null as SoldierX | null, four: null as Four | null, darks: [] as ZoneX[],
}));

// ---------- Raven Knives ----------
/** of one knife: it counts as from behind, whatever way they look */
const sure = memory(() => ({ yes: false }));
/** of a monster: the last tick in which it stood in the dark, and in which one */
const seen = memory(() => ({ t: -9, zone: null as ZoneX | null }));
const COS = Math.cos(KNIVES.behind), FLAT: object = { flat: true };
/** Does this knife fly within 75 degrees of the way it walks? */
const behind = (m: Mob, vx: number, vz: number): boolean => { const v = Math.hypot(vx, vz); return v > 0 && (vx * Math.sin(m.e.dir) + vz * Math.cos(m.e.dir)) / v >= COS; };
const inDark = (w: World, m: Mob): boolean => seen(m).t >= w.time - 1.5 * TICK;
/** So much more from behind, by everything that hangs on it. */
const fromBehind = (x: HeroX): number => (talent(x, 'ravn4b') ? T('ravn4b').behind : own.behind!) * (1 + x.m.behind);
/** What one throw looks like: from where, along which line or at whom, how hard each knife, how many. */
interface Fan { x: number; z: number; dir: number; at: Mob | null; dmg: number; n: number; sure: boolean; aimed: boolean; quiet: boolean; big: boolean }
function fan(w: World, x: HeroX, o: Fan): void {
  const h = x.h, k = x.m, y = w.ground(o.x, o.z) + 1.1, sx = o.x + Math.sin(o.dir) * 0.5, sz = o.z + Math.cos(o.dir) * 0.5, mid = o.n >> 1; for (let i = 0; i < o.n; i++) {
    const off = (i - (o.n - 1) / 2) * KNIVES.fan, crit = o.sure || w.rng.chance(k.crit), free = !o.at;
    const s = w.fire('knife', h.id, sx, y, sz, o.at, own.arrowSpeed, o.dmg * (crit ? k.critMul : 1), 'knife', { hero: x, crit, ap: k.ap, pierce: k.pierce + (o.big ? 20 : 0), bounce: k.bounce, bounceMul: k.bounceMul, splash: k.splash, splashR: k.splashR, burn: i === mid ? k.burn : 0, spread: free ? undefined : off || undefined, dir: free ? o.dir + off : undefined, reach: k.pierce || o.big ? h.range * 1.35 : free ? h.range + 2 : off ? h.range * 1.2 : undefined, quiet: o.quiet || i !== mid, ...(o.aimed ? FLAT : undefined) }); if (o.sure) sure(s).yes = true;
  }
}
function fling(w: World, x: HeroX, a: Attack): void {
  const h = x.h, k = x.m, M = mem(x), V = T('ravn4a'), n = talent(x, 'ravn4a') && a.n % V.every === 0 ? V.n : KNIVES.n, first = M.sure > w.time, R = M.four; M.sure = -9; h.shotT = w.time; const one = (dir: number, at: Mob | null, mul: number, n: number): void => fan(w, x, { x: h.x, z: h.z, dir, at, dmg: a.dmg * mul, n, sure: first, aimed: a.aimed, quiet: false, big: a.big });
  one(a.target ? h.aim : a.aim, a.target, 1, n);
  // cards that would give a bow more arrows: one knife each, with the weight of the three
  if (k.split > 0) { const d = (q: Mob): number => w.dist2(q, h.x, h.z), L = w.spot(h.x, h.z, h.range, Q.yours).filter((q) => q !== a.target).sort((p, q) => d(p) - d(q) || p.e.id - q.e.id); for (let i = 0; i < k.split && i < L.length; i++) one(Math.atan2(L[i].e.x - h.x, L[i].e.z - h.z), L[i], WHOLE * k.splitMul, 1); }
  if (k.volleyEvery > 0 && a.n % k.volleyEvery === 0) for (let i = 0; i < k.volleyN - 1; i++) one(a.aim + (i - (k.volleyN - 2) / 2) * 0.3 + (k.volleyN % 2 ? 0 : 0.15), null, WHOLE * k.volleyMul, 1);
  if (R) for (const q of R.all) if (q.s.hp > 0) {   // and each of the others does as he does, at the same point
    const s = q.s, near = (a.px - h.x) ** 2 + (a.pz - h.z) ** 2 < 1, dir = a.target ? Math.atan2(a.target.e.x - s.x, a.target.e.z - s.z) : near ? a.aim : Math.atan2(a.px - s.x, a.pz - s.z); s.dir = dir; s.shotT = w.time; w.with({ el: borrowed(w, s), great: null }, () => fan(w, x, { x: s.x, z: s.z, dir, at: a.target, dmg: a.dmg * R.share, n, sure: first, aimed: a.aimed, quiet: true, big: a.big }));
  }
}
/** What a knife says when it touches. */
function touches(w: World, x: HeroX, m: Mob, dmg: number, s: Shot | null): number {
  if (!s || s.p.kind !== 'knife') return dmg; const M = mem(x), back = sure(s).yes || M.four !== null || inDark(w, m) || behind(m, s.p.vx, s.p.vz); M.back = back ? m : null; M.backT = w.time; return dmg * (back ? fromBehind(x) : talent(x, 'ravn4b') ? T('ravn4b').front : 1);
}
/** A cut that does not fly: always from behind. */
function cut(w: World, x: HeroX, m: Mob, dmg: number): void { const M = mem(x); M.back = m; M.backT = w.time; w.damage(m, dmg * fromBehind(x), 'shadow', x.h.id, AP); }

// ---------- the copies ----------
/** One of him who is not him: left standing, or beside him wherever he goes. */
const ghost = memory(() => ({ with: false, a: 0, share: 0.4, cd: 0.25 }));
/** health of one that nothing can hurt: made whole again in every tick */
const WHOLESOME = 999;
/** It holds whoever comes this near, and lets go this far off. */
const REACH = 1.1, LOST = 1.7;
/** A copy this near a tower throws what the tower has. */
function borrowed(w: World, s: { x: number; z: number }): number { let el = 0, bd = ABILITIES.shadowstep.n.tower[0] ** 2; for (const t of w.towers) { const d = (t.t.x - s.x) ** 2 + (t.t.z - s.z) ** 2, e = d <= bd ? elCode(elementOf(t.t)) : 0; if (e > 0) { bd = d; el = e; } } return el; }
function conjure(w: World, x: HeroX, px: number, pz: number, ttl: number, share: number, beside: number | null): SoldierX {
  const hp = talent(x, 'ravn20a') ? T('ravn20a').hp : WHOLESOME, q = addSoldier(w, 'copy', px, pz, px, pz, hp, { owner: x.h.id, by: x.h.id, ttl, src: x, slot: beside === null ? 0 : 1 }), G = ghost(q); G.with = beside !== null; G.a = beside ?? 0; G.share = share; q.s.dir = q.s.pdir = x.h.dir; return q;
}
const vanish = (w: World, q: SoldierX): void => { q.s.hp = 0; for (const m of w.mobs) if (m.held === q.s) m.held = null; };
function stands(w: World, q: SoldierX): void {
  const s = q.s, G = ghost(q), x = w.heroes[s.owner], t = w.time; if (!x || x.h.hero !== 'ravn' || x.h.state === 'gone') { vanish(w, q); return; } const h = x.h, solid = talent(x, 'ravn20a'); if (!solid) s.hp = s.maxHp;
  if (G.with) { const R = mem(x).four; if (!R) { vanish(w, q); return; } const r = R.c.n('r'); s.x = h.x + Math.sin(G.a) * r; s.z = h.z + Math.cos(G.a) * r; s.moving = h.moving; if (t - s.shotT > 0.3) s.dir = wrapAngle(lerpAngle(s.dir, h.dir, 0.3)); }
  else {
    const reach = ABILITIES.shadowstep.n.reach[0]; G.cd -= TICK * (rateOf(w, x) || 1); if (G.cd <= 0) {
      let b: Mob | null = null, bd = 1e9; for (const m of w.spot(s.x, s.z, reach, Q.yours)) { const d = Math.sqrt(w.dist2(m, s.x, s.z)) - m.r; if (d < bd) { bd = d; b = m; } } if (!b) G.cd = 0;
      else { G.cd += own.period; const m = b; s.dir = Math.atan2(m.e.x - s.x, m.e.z - s.z); s.shotT = t; w.with({ el: borrowed(w, s), great: null }, () => fan(w, x, { x: s.x, z: s.z, dir: s.dir, at: m, dmg: bowDamage(w, x) * G.share, n: KNIVES.n, sure: false, aimed: false, quiet: false, big: false })); }
    }
  }
  if (!solid) return; const can = (m: Mob): boolean => !m.dead && !w.isAir(m) && !m.air && m.burrow <= 0 && m.roll <= 0 && m.mode === 'road' && !m.boss && m.d.id !== 'stag' && m.confT < t && m.slipT <= t && (m.held === null || m.held === s || m.held.hp <= 0);
  let m = q.target; if (m && (!can(m) || w.dist2(m, s.x, s.z) > (LOST + m.r) ** 2)) { if (m.held === s) m.held = null; m = null; } if (!m) { let bd = 1e9; for (const o of w.spot(s.x, s.z, REACH, Q.heroes)) { const d = w.dist2(o, s.x, s.z); if (can(o) && !o.held && d < bd) { bd = d; m = o; } } } q.target = m; if (m) m.held = s;
}

// ---------- Shadow Step ----------
function step(w: World, x: HeroX, c: Cast): void {
  const h = x.h, M = mem(x), l = c.l, two = formed(x, c, 'twoofhim'), stay = c.n('dur'); M.sure = w.time + c.n('first'); M.left = M.left.filter((q) => q.s.hp > 0); const q = conjure(w, x, l.x0, l.z0, stay * (talent(x, 'ravn8b') ? T('ravn8b').mul : 1), c.n('copy'), null);
  M.left.push(q); while (M.left.length > (two ? F('shadowstep', 1).most : 1)) vanish(w, M.left.shift()!);
  // the way back stands open. With a second step in store the key is for that one first
  if (two && h.aN > 0) M.door = null; else { M.door = q; open(x, 'a', stay, l.x0, l.z0); } if (formed(x, c, 'rightthrough')) through(w, x, c);
}
/** Right Through: everybody between there and here. */
function through(w: World, x: HeroX, c: Cast): void {
  const { x0, z0, x: px, z: pz } = c.l, len = Math.hypot(px - x0, pz - z0), r = shapeOf('shadowstep', 1, c.rank).also?.r ?? 1.2; if (len < 0.3) return; const dir = Math.atan2(px - x0, pz - z0), l: Landing = { shape: 'path', x0, z0, x: px, z: pz, dir, len, r, ang: 0, end: 0, over: 0, pd: dir, pl: len, path: -1, id: 0, n: 1, row: [] };
  for (const m of within(w, l, { shape: 'path', reach: len, r, delay: 0, air: true, ground: true })) cut(w, x, m, c.B * WHOLE * F('shadowstep', 0).mul);
}
/** Back to the one he left. They change over, and it is gone; two of him stay two. */
function stepBack(w: World, x: HeroX, c: Cast): void {
  const M = mem(x), q = M.door; M.door = null; M.sure = w.time + c.n('first'); if (q && q.s.hp > 0) { if (!formed(x, c, 'twoofhim')) { vanish(w, q); M.left = M.left.filter((o) => o !== q); } else if (talent(x, 'ravn8b')) q.s.ttl = Math.max(0.1, q.s.ttl - c.n('dur')); }
  if (formed(x, c, 'rightthrough')) through(w, x, c); if (talent(x, 'ravn8a')) { const V = T('ravn8a'); w.emit({ e: 'charmfx', by: x.h.id, id: 'ravn8a', x: c.l.x, z: c.l.z, r: V.r }); for (const m of [...w.query(c.l.x, c.l.z, V.r, Q.yours)]) cut(w, x, m, c.B * WHOLE * V.mul); }
}

// ---------- Trade Places ----------
/** so near to a place where one can stand he looks for one; seconds until whoever was sent out has arrived */
const FOOT = 6, ARRIVED = 0.6;
/** Nobody is kept on the road for ever: a golem needs as long for the way back as the trade needs to be ready again. So whoever is traded once more within so many seconds, by any of them, goes only so much of the way, each time anew. It is remembered for longer than the longest rest of the trade, or four who trade at once and then wait together would never feel it. The first time is always the whole way. */
const ONCE = { t: 20, falls: 0.75 } as const, traded = memory(() => ({ n: 0, t: -99 }));
function trade(w: World, x: HeroX, c: Cast): void { w.after(shapeOf('tradeplaces', formOf(x, 'b'), c.rank).delay, () => {
  const h = x.h, m = c.mark?.mob; if (h.state !== 'alive') return; if (!m || gone(w, m)) { refund(x, 'b', h.bCdMax); return; }   // there is nobody left to trade with
  const fair = formed(x, c, 'fairtrade'), V = F('tradeplaces', 0), hx = h.x, hz = h.z, mx = m.e.x, mz = m.e.z, r = fair ? V.r : c.n('near'), most = fair ? V.n - 1 : c.n('more'), d = (q: Mob): number => (q.e.x - mx) ** 2 + (q.e.z - mz) ** 2;
  const rest = heavy(m) || m.boss ? [] : w.query(mx, mz, r, Q.cast).filter((q) => q !== m && !heavy(q) && !q.boss && !gone(w, q)).sort((a, b) => d(a) - d(b) || a.e.id - b.e.id).slice(0, most); const foot = standNear(w.def, mx, mz, FOOT); if (foot) jumpTo(h, foot.x, foot.z);
  for (const q of [m, ...rest]) {
    const back = c.n('back') * (fair ? V.mul : 1), s = q.e.s, far = s - q.path.nearest(hx, hz).s, S = traded(q), tired = w.time - S.t > ONCE.t ? (S.n = 0) : S.n, to = Math.min(q.boss ? c.n('boss') : back, far) * ONCE.falls ** tired, p = q.path.at(Math.max(0, s - to), q.e.lane), at = { x: p.x, z: p.z, s: Math.max(0, s - to) }; w.damage(q, c.B * WHOLE * c.n('mul'), 'shadow', h.id, AP); if (q.dead) continue; S.n++; S.t = w.time;
    const went = to > 0.05 ? putBack(w, q, to, { boss: 1, heavy: 1 }, at) : 0; if (talent(x, 'ravn16a')) w.extra(T('ravn16a').n, q.e.x, q.e.z); if (formed(x, c, 'whichway')) w.after(went > 0 ? ARRIVED : 0, () => { turn(w, q, F('tradeplaces', 1).dur); });
  }
}); }

// ---------- Blackout ----------
/** What a dark knows: whose, how much harder everybody hits in it, how long it still waits for somebody, whether it pays, what it still may pay, whom it has led astray or, of the bosses, made wait for the next trick, and what comes when it is over. */
const night = memory(() => ({ x: null as HeroX | null, k: 0, wait: 0, left: 0, owed: 0, moon: false, met: new Set<Mob>(), next: null as (() => void) | null }));
/** what is written on them in one tick holds so long: until the next one, and a little */
const HOLDS = 0.15;
function dark(w: World, x: HeroX, c: Cast): void { const q = mem(x).darks.at(-1); if (c.echo && q && q.z.t < q.z.dur) after(w, x, c, q); else w.after(shapeOf('blackout', formOf(x, 'c'), c.rank).delay, () => { fall(w, x, c, c.n('dur') * (c.echo ? x.m.echo : 1)); }); }
/** nothing that lasts is there for more than this share of the time (heroes.md 2.2, rule 7; cast.ts, STANDS); shorter than this it is not worth it */
const STANDS = 0.75, WINK = 0.4;
/** The echo. Inside the first dark a second one would change nothing, so it comes when that one is over: weaker and shorter, as the card says, and no longer than the rest allows, which from now on nobody hurries further than that. */
function after(w: World, x: HeroX, c: Cast, q: ZoneX): void {
  const h = x.h, first = c.n('dur'), dur = Math.min(first * x.m.echo, h.cCdMax * STANDS - first), deal = w.deal; if (dur < WINK) return; x.least[2] = Math.max(x.least[2], (first + dur) / STANDS - (h.cCdMax - h.cCd));
  const N = night(q); N.next = () => { if (h.state === 'alive') w.with(deal, () => { const E = night(fall(w, x, c, dur)); E.left = N.left; E.owed = N.owed; }); };
}
function fall(w: World, x: HeroX, c: Cast, dur: number): ZoneX {
  const M = mem(x), l = c.l, V = T('ravn16b'), lies = talent(x, 'ravn16b'), zx = w.addZone('blackout', l.x, l.z, l.r, dur, x.h.id, { slow: c.n('slow'), src: 'shadow' }), N = night(zx); N.x = x; N.k = c.n('k') * (c.echo ? c.mul : 1); N.wait = lies ? V.dur : 0; N.left = formed(x, c, 'lightfingers') ? F('blackout', 1).most : 0; N.moon = formed(x, c, 'newmoon');
  M.darks = M.darks.filter((o) => o.z.t < o.z.dur); M.darks.push(zx); if (lies) while (M.darks.length > V.n) { const o = M.darks.shift()!; night(o).next = null; o.z.t = 1e9; } return zx;
}
function nightfall(w: World, zx: ZoneX, dt: number): void {
  const z = zx.z, N = night(zx), t = w.time; let inside = false; for (const m of w.query(z.x, z.z, z.r, Q.zones)) {
    inside = true; const S = seen(m); S.t = t; S.zone = zx; if (!m.boss) blind(w, m, HOLDS); else if (!N.met.has(m)) { N.met.add(m); blind(w, m, HOLDS); } /* once for each dark: asked again in every tick, two of them over one boss would keep it waiting for ever */ w.slow(m, zx.slow, HOLDS); weaken(w, m, 'dark', N.k, HOLDS);
    if (N.moon && w.isAir(m) && !m.boss && !N.met.has(m)) { N.met.add(m); lure(w, m, z.x, z.z, z.dur - z.t); }   // it flies round and round in there
  }
  if (inside) N.wait = 0; else if (N.wait > 0) { N.wait -= dt; z.t = Math.max(0, z.t - dt); }   // Lies in Wait
}
/** Light Fingers: what it had on it, and half as much again. */
function pays(w: World, m: Mob): void { const S = seen(m), N = S.zone && inDark(w, m) ? night(S.zone) : null; if (!N || N.left <= 0) return; N.owed += m.bounty * F('blackout', 1).k; const n = Math.min(N.left, Math.floor(N.owed)); if (n <= 0) return; N.owed -= n; N.left -= n; w.extra(n, m.e.x, m.e.z); }

// ---------- Four of Him ----------
function four(w: World, x: HeroX, c: Cast): void {
  const h = x.h, M = mem(x), V = T('ravn20b'), plus = talent(x, 'ravn20b'), n = c.n('copies') + (plus ? V.n : 0), r = c.n('r'); if (M.four) part(w, x, M.four); const R: Four = (M.four = { c, deal: w.deal, t: c.n('dur'), more: 0, all: [], share: c.n('mul') * (plus ? V.mul : 1) });
  for (let i = 0; i < n; i++) { const a = h.aim + Math.PI + (i - (n - 1) / 2) * ((Math.PI * 2) / (n + 1)) * 1.15; R.all.push(conjure(w, x, h.x + Math.sin(a) * r, h.z + Math.cos(a) * r, R.t + 1, R.share, a)); } h.flags |= HF.FOUR;
}
/** It is over: they are gone, or they are ravens. */
function part(w: World, x: HeroX, R: Four): void {
  const h = x.h, M = mem(x), left = R.all.filter((q) => q.s.hp > 0), from = left.length ? left.map((q) => ({ x: q.s.x, z: q.s.z })) : [{ x: h.x, z: h.z }]; M.four = null; h.flags &= ~HF.FOUR; for (const q of left) vanish(w, q); if (!formed(x, R.c, 'outonwings')) return;
  const V = F('fourofhim', 1), d = (q: Mob): number => (q.e.x - h.x) ** 2 + (q.e.z - h.z) ** 2, L = w.spot(h.x, h.z, V.far, Q.yours).filter((q) => !(q.e.flags & EF.HIDDEN)).sort((p, q) => d(p) - d(q) || p.e.id - q.e.id);
  w.with(R.deal, () => { for (let i = 0; i < V.n; i++) { const o = from[i % from.length], dir = h.aim + (i / V.n) * Math.PI * 2, s = w.fire('raven', h.id, o.x, w.ground(o.x, o.z) + 1.3, o.z, null, RAVEN.v, R.c.B * WHOLE * V.mul, 'shadow', { dir, reach: RAVEN.v * RAVEN.t, ap: AP, quiet: i > 0, g: 0 }); s.target = L.length ? L[i % L.length].e.id : 0; } });
}
/** pace, seconds in the air at most, how sharp it turns (rad a second); how high it flies, over everybody it is not meant for, until so near that it dives */
const RAVEN = { v: 13, t: 3.2, turn: 7, high: 4.6, dive: 3 } as const;
/** After the one it has chosen; if that one is gone, after the next. */
function flap(w: World, s: Shot): boolean {
  const p = s.p, m = prey(w, s, F('fourofhim', 1).far), high = w.ground(p.x, p.z) + RAVEN.high; if (!m) { p.vy = (high - p.y) * 4; return false; } const dx = m.e.x + m.vx * 0.05 - p.x, dz = m.e.z + m.vz * 0.05 - p.z, d = Math.hypot(dx, dz) || 1e-3, now = Math.atan2(p.vx, p.vz), by = wrapAngle(Math.atan2(dx, dz) - now), most = RAVEN.turn * TICK, a = now + (d < 1.5 ? by : Math.max(-most, Math.min(most, by)));
  p.vx = Math.sin(a) * RAVEN.v; p.vz = Math.cos(a) * RAVEN.v; p.vy = d > RAVEN.dive ? (high - p.y) * 4 : (m.y - p.y) / Math.max(0.06, d / RAVEN.v); return false;
}

/** Those who heal, throw or hide behind a door: worth putting out the light for. */
const CRAFTY: readonly EnemyId[] = ['mold', 'spider', 'knight', 'weevil', 'shade'];
export const sim: HeroSim = {
  basic: fling, hit: touches, cast: { a: step, b: trade, c: dark, r: four }, again: stepBack,
  tick: (w, x) => { const h = x.h, R = mem(x).four; if (!R) return; h.flags |= HF.FOUR; R.t -= TICK; for (const q of R.all) if (q.s.hp > 0) q.s.ttl = R.t + 1; if (R.t <= 1e-6) part(w, x, R); },
  kill: (w, x, m, by) => {
    const h = x.h, M = mem(x), R = M.four, S = seen(m); if (S.zone && night(S.zone).x === x) pays(w, m); if (by !== h.id) return; if (x.m.behind > 0 && M.back === m && M.backT === w.time) h.dashCd = 0;
    if (R && formed(x, R.c, 'longnight')) { const V = F('fourofhim', 0), more = Math.min(V.s, V.max - R.more); if (more > 0) { R.more += more; R.t += more; } }
  },
  off: (w, x) => { const M = mem(x); for (const q of M.left) vanish(w, q); if (M.four) for (const q of M.four.all) vanish(w, q); for (const q of M.darks) night(q).next = null; M.left = []; M.door = M.four = null; },
  zones: { blackout: { step: nightfall, end: (_w, zx) => night(zx).next?.() } },
  soldiers: { copy: { think: stands, holds: true, hurt: true } },
  shots: { raven: { step: flap } },
  bot: {
    /** somebody at the door while he is far out himself, or one of the large ones */ b: (s, h, at, def) => {
      const e = s.enemies.find((q) => q.id === at.id); if (!e) return false; const d = (o: { x: number; z: number }): number => Math.hypot(o.x - def.lamp.x, o.z - def.lamp.z), out = d(h) - d(e), D = ENEMIES[e.type]; return out >= 9 && (d(e) <= 7 || !D.boss && (D.cost > HEAVY || !!(e.flags & EF.ELITE)));
    },
    /** two who have tricks, five under two towers, or a boss */ c: (s, h, at, def) => {
      const r = shapeOf('blackout', h.cF as 0 | 1 | 2, h.cR).r; let n = 0, sly = 0, boss = false; for (const f of foesOf(s, def, 0)) { if ((f.x - at.x) ** 2 + (f.z - at.z) ** 2 > (r + f.r) ** 2) continue; const e = s.enemies.find((q) => q.id === f.id); if (!e) continue; n++; if (CRAFTY.includes(e.type)) sly++; if (ENEMIES[e.type].boss) boss = true; }
      return boss || sly >= 2 || n >= 5 && s.towers.filter((t) => (t.x - at.x) ** 2 + (t.z - at.z) ** 2 < t.range ** 2).length >= 2;
    },
  },
};
