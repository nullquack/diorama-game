/** Tinn's rules: bolts that go through a whole row and harder for every one, a chain that hauls down whatever flies, a light that all towers shoot at, and guards who stand in the road. */
import { ENEMIES } from '@/content/enemies';
import { ABILITIES, HEROES } from '@/content/heroes';
import { shapeOf } from '@/content/shapes';
import { TOWERS } from '@/content/towers';
import { drill } from '../bless';
import { formOf, type Cast } from '../cast';
import { within } from '../foes';
import type { Landing } from '../landing';
import { memory } from '../memory';
import { pushHero } from '../move';
import { addSoldier } from '../soldiers';
import { bringDown, brittle, putBack, root, weaken } from '../states';
import { TOWER_SIM } from '../towers';
import { benchOf, type Bench } from '../towers/core';
import { moonsOf } from '../towers/orrery';
import type { Signal } from '../towers/pick';
import { EF, elCode, type EnemyId, type Form, type SoldierKind, type TowerId } from '../types';
import { Q, TICK, type HeroX, type Mob, type Shot, type SoldierX, type TowerX, type World, type ZoneX } from '../world';
import { loose, type Attack } from './basic';
import { T, talent } from './core';
import { formed } from './dash';
import type { HeroSim } from './index';

type Ab = 'punchbolt' | 'anchorbolt' | 'onmymark' | 'holdline';
const F = (ab: Ab, i: 0 | 1): Readonly<Record<string, number>> => ABILITIES[ab].forms[i].v;

// ---------- the crossbow ----------
/** everyone after the first takes so much more, up to the fourth; what shots.ts takes off a shot for each one it goes through; and the armour a bolt ignores where there is frost in it */
const ROW = { more: 0.1, most: 3, lost: 0.87 } as const, COLD = 20;
const FROST = elCode('frost');
const cold = (w: World, m: Mob): boolean => m.e.mark === FROST || m.freezeT > w.time;
function fire(w: World, x: HeroX, a: Attack): void {
  const kneel = talent(x, 'tinn4a') && x.h.stillT >= T('tinn4a').still, light = talent(x, 'tinn4b'); if (light) { a.rest = T('tinn4b').period; x.h.shotPeriod *= a.rest; }
  x.h.shotT = w.time; const s = loose(w, x, a, 1, 0, false); if (light) s.pierce = Math.max(0, s.pierce - T('tinn4b').pierce); if (kneel) s.pierce = 99;
}
/** The next in the row takes more, not less. */
function through(w: World, x: HeroX, m: Mob, dmg: number, s: Shot | null): number { if (!s || s.p.kind !== 'bolt') return dmg; const n = s.hits.length - 1; s.ap = cold(w, m) ? Math.max(COLD, x.m.ap) : x.m.ap; return n > 0 ? dmg * (1 + ROW.more * Math.min(ROW.most, n)) / ROW.lost ** n : dmg; }

// ---------- Punch Bolt ----------
/** how fast the eye sees it go: whoever is in its way has it in them a moment after it was let go */
const FAST = 60;
function punch(w: World, x: HeroX, c: Cast): void {
  const h = x.h, S = shapeOf('punchbolt', formOf(x, 'a'), c.rank), D = F('punchbolt', 0);
  const bolt = (k: number): void => { w.fire('bolt', h.id, c.l.x0, w.ground(h.x, h.z) + 1.1, c.l.z0, null, FAST, 0, 'bolt', { dir: c.l.dir, reach: S.reach, pierce: 99, crit: true }); w.after(S.delay, () => ram(w, x, c, within(w, c.l, S), c.B * c.n('mul') * k)); };
  bolt(1); if (formed(x, c, 'doubleload')) w.after(D.delay, () => { if (h.state === 'alive') { h.shotT = w.time; bolt(D.mul); } });
  if (talent(x, 'tinn8a') && !c.echo) { pushHero(h, c.l.dir + Math.PI, T('tinn8a').d, BACK); h.dashCd = 0; }   // Recoil
}
/** seconds he flies backwards */
const BACK = 0.2;
/** Everybody in its way: hurt, and then a good way back, or stuck where they stand. */
function ram(w: World, x: HeroX, c: Cast, all: readonly Mob[], dmg: number): void {
  const by = x.h.id, N = F('punchbolt', 1), nail = formed(x, c, 'naileddown'), from = new Map<Mob, number>();
  for (const m of all) {
    if (m.dead) continue; if (nail) { w.stun(m, N.stun, 'stun'); brittle(w, m, N.brittle, N.brittleT); } const s = m.e.s; w.damage(m, dmg, 'bolt', by, cold(w, m) ? COLD : c.n('ap'), true); if (nail || m.dead) continue; const d = putBack(w, m, c.n('back')); if (d > 0.2 && m.mode === 'road') from.set(m, s - d);
  } if (from.size && talent(x, 'tinn8b')) w.after(QUEUE, () => crash(w, from));
}
/** so long after the blow the first of them has come so far */
const QUEUE = 0.25;
/** Traffic Jam. Who ends up behind somebody that was behind it has run into that one: both stand still, each of them once. */
function crash(w: World, to: ReadonlyMap<Mob, number>): void {
  const hurt = new Set<Mob>(); for (const [m, s] of to) for (const o of w.mobs) {
    if (o === m || o.dead || w.safe(o) || o.mode !== 'road' || o.path !== m.path || o.burrow > 0 || Math.abs(o.e.lane - m.e.lane) > m.r + o.r + 0.3) continue; const end = to.get(o), was = o.e.s; if (end !== undefined ? s <= end || end <= s - (m.r + o.r) : was > s + m.r + o.r + MET || was < s - m.r - o.r) continue; hurt.add(m); hurt.add(o);
  } for (const m of hurt) w.stun(m, T('tinn8b').stun, 'stun');
}
/** how much further out than where it stops somebody may stand and still have been hit by it: they were walking on toward it */
const MET = 2;

// ---------- Anchor Bolt ----------
/** how high the claw opens */
const HIGH = 2.3;
function anchor(w: World, x: HeroX, c: Cast): void {
  const h = x.h, by = h.id, S = shapeOf('anchorbolt', formOf(x, 'b'), c.rank), L = F('anchorbolt', 0), C = F('anchorbolt', 1), long = formed(x, c, 'longchain'), clip = formed(x, c, 'clipped');
  w.lob('anchor', by, h.x, w.ground(h.x, h.z) + 1.3, h.z, c.l.x, c.l.z, S.delay, 0, 0, 'bolt', { ty: w.ground(c.l.x, c.l.z) + HIGH });
  w.after(S.delay, () => {
    const high = within(w, c.l, S);   // somebody on foot who has just been thrown up hangs in both circles: the claw has him, and the one below does not count him again
    for (const m of within(w, c.l2!, S.also!)) if (!m.air && !high.includes(m)) { w.slow(m, c.n('slow'), c.n('slowT')); w.damage(m, c.B * c.n('walk'), 'bolt', by, x.m.ap); }
    for (const m of high) {
      w.damage(m, c.B * c.n('mul'), 'bolt', by, x.m.ap); if (m.dead || !m.air) continue; const small = clip && !m.boss && m.d.cost < C.small;
      if (m.boss) root(w, m, 0, { mul: 1 - c.n('lame'), dur: c.n('lameT') }); if (!bringDown(w, m, c.n('down') * (clip && !small ? C.down : 1), undefined, clip ? C.boss : c.n('boss'))) continue; if (small) { m.downT = w.time + FOREVER; const C = grounded(w); if (!C.includes(m)) C.push(m); }
      if (talent(x, 'tinn16b')) weaken(w, m, 'chain', T('tinn16b').k, m.downT - w.time); if (long) w.after(FALL, () => { if (!m.dead) crush(w, m, c.B * L.mul, L.land, by, x.m.ap); });
    }
  });
}
/** longer than any island stands; seconds from the pull until it hits the ground */
const FOREVER = 1e4, FALL = 0.2;
/** Clipped Wings: everybody who is never to fly again. Whoever is thrown up afterwards, by whomever, may fly on a moment after it has come down (states.ts, land): these may not. */
const grounded = memory(() => [] as Mob[]);
/** Called in every step by every Tinn, and all of them come to the same. */
function keepDown(w: World): void { const l = grounded(w); if (!l.length) return; let n = 0; for (const m of l) { if (m.dead) continue; l[n++] = m; if (m.e.held !== 2 && m.downT < w.time + FOREVER / 2) m.downT = w.time + FOREVER; } l.length = n; }
/** It lands on those who walk below. */
function crush(w: World, m: Mob, dmg: number, r: number, by: number, ap: number): void { const { x, z } = m.e; w.emit({ e: 'burst', kind: 'landing', x, z, r, dir: m.e.dir, by }); w.from(x, z, () => { for (const o of [...w.query(x, z, r, Q.zones)]) if (o !== m && !o.air && !w.isAir(o)) w.damage(o, dmg, 'bolt', by, ap); }); }

// ---------- On My Mark ----------
/** These have nothing they could point at it. They are only quicker when it burns close by. */
const MUTE: ReadonlySet<TowerId> = new Set<TowerId>(['lavender', 'musicbox', 'moneybox', 'pins', 'brazier', 'runes', 'portal', 'moonwell', 'pylon']);
/** Of one light: what towers are told; those who hit on a ring and nowhere else, so that reaching further would take the ring off the road (`ring`: quicker, and no more); and those without a shot; whether it walks; Wardens who hit harder because of it. */
const light = (): Signal => ({ x: 0, z: 0, r: 0, t: -1, rate: 1, far: 0 });
const lit = memory(() => ({ sig: light(), ring: light(), near: light(), r: 0, speed: 0, prey: null as Mob | null, orders: 0, loud: false, mul: 1 }));
function mark(w: World, x: HeroX, c: Cast): void {
  const S = shapeOf('onmymark', formOf(x, 'c'), c.rank), A = F('onmymark', 0), O = F('onmymark', 1), walk = formed(x, c, 'standingorder'); w.after(S.delay, () => {
    const zx = w.addZone('signal', c.l.x, c.l.z, c.l.r, c.n('dur') * (walk ? 1 + O.dur : 1) * (c.echo ? x.m.echo : 1), x.h.id), Z = lit(zx); Z.sig.rate = Z.ring.rate = 1 + c.n('rate'); Z.sig.far = c.n('far'); Z.ring.far = 0; Z.sig.r = Z.ring.r = c.l.r; Z.near.rate = 1 + c.n('quick'); Z.r = c.n('near'); Z.speed = walk ? O.speed : 0; Z.orders = talent(x, 'tinn16a') ? T('tinn16a').dmg : 0; burnOn(w, zx);
    // a step later: only then they reach as far as the light lets them
    if (formed(x, c, 'allatonce')) { const all = w.towers.filter((t) => t.signal === Z.sig || t.signal === Z.ring); w.after(TICK, () => { for (const t of all) volley(w, t, A.mul); }); }
  });
}
/** A beam and a cloud have no single shots: half a second of them is one, as Temper counts (steps); so often the cold bites (steps); an arm that is up comes down within so many seconds; so near a knight must be to strike. */
const HALF = 15, BITE = 6, SWING = 0.4, CLOSE = 0.95;
/** One shot nobody has to wait for: the tower does what it would do if it were ready now, and its own clock goes on as if nothing had happened. */
function volley(w: World, t: TowerX, mul: number, late = false): void {
  if (t.t.disabledT > 0 || !w.towers.includes(t)) return; const { cd, hit, tick } = t, type = t.t.type, cold = type === 'globe' && t.t.branch !== 'a'; if (type === 'titan' && !late && cd > t.st.period - SWING * t.rate) { w.after(SWING, () => volley(w, t, mul, true)); return; }
  t.cd = 0; t.tick = cold ? BITE : 1; t.hit *= mul * (type === 'lens' ? HALF : cold ? HALF / BITE : 1);
  w.with({ el: -1, great: null, jump: null }, () => { const b = benchOf(w, t); if (t.soldiers.length) allStrike(w, t, b, mul); if (type === 'orrery') allMoons(w, t, b); else if (type !== 'toybox') TOWER_SIM[type].step(w, t, b); });
  t.cd = cd; t.hit = hit; t.tick = tick;
}
/** An orrery: as if there were a moon everywhere on the ring. */
function allMoons(w: World, t: TowerX, b: Bench): void {
  const { x, z } = t.t, { r, inner } = moonsOf(t.t, w.time), st = t.st; for (const m of [...w.query(x, z, r + st.radius, Q.towers)]) { const d = Math.sqrt(w.dist2(m, x, z)), near = st.radius + m.r, k = Math.abs(d - r) <= near ? 1 : inner && Math.abs(d - inner) <= near ? TOWERS.orrery.ways[0].v.share : 0; if (!k) continue; t.t.shotT = w.time; w.blow(t, (q) => w.mute(() => w.damage(m, st.dmg * b.on(m) * k * q, 'frost', b.by, b.ap))); }
}
/** Knights and ghosts: each of them strikes whoever stands before him, as in soldiers.ts. Before the hall itself does anything: that tells them anew how hard. */
function allStrike(w: World, t: TowerX, b: Bench, mul: number): void {
  for (const s of t.soldiers) { const m = s.target; if (!m || m.dead || s.s.hp <= 0 || w.isAir(m) || w.dist2(m, s.s.x, s.s.z) > (m.r + CLOSE) ** 2) continue; s.s.shotT = w.time; const dmg = s.dmg * drill(w, s).dmg * mul; w.blow(t, (k) => { if (s.cleave > 0) w.blast(m.e.x, m.e.z, s.cleave, dmg * k, 'melee', s.by, { ap: b.ap, ground: true, flat: true }); else w.damage(m, dmg * k, 'melee', s.by, b.ap); }); }
}
/** Every tick: who can reach it. The newest light is stepped last, so a tower that reaches two follows that one. */
function burnOn(w: World, zx: ZoneX): void {
  const Z = lit(zx), z = zx.z, t = w.time + 2 * TICK, { sig, ring, near } = Z; if (Z.speed > 0) follow(w, zx); sig.x = ring.x = near.x = z.x; sig.z = ring.z = near.z = z.z; sig.t = ring.t = near.t = t;
  for (const o of w.towers) { const d = (o.t.x - z.x) ** 2 + (o.t.z - z.z) ** 2; if (MUTE.has(o.t.type)) { if (d <= Z.r ** 2) o.signal = near; continue; } const far = o.range * o.reach * (1 - 0.35 * w.state.dim) * (o.signal && o.signal.t > w.time && o.signal.far ? 1 : 1 + sig.far); if (d <= far * far) o.signal = o.t.type === 'orrery' ? ring : sig; }
  if (Z.orders > 0 && w.heroes[z.owner]?.h.state === 'alive') for (const o of w.heroes) if (o.h.id !== z.owner) spur(w, o, z, Z.orders);   // once he has left there is nobody to take it back
}
/** Standing Order: after the strongest one inside, and never faster than it can. */
function follow(w: World, zx: ZoneX): void {
  const Z = lit(zx), z = zx.z; let b = Z.prey; if (!b || b.dead || w.safe(b) || w.dist2(b, z.x, z.z) > (z.r + b.r) ** 2) { b = null; let bv = -1; for (const m of w.spot(z.x, z.z, z.r, Q.zones)) { const v = m.e.hp + m.e.shield + (m.boss ? 1e9 : 0); if (v > bv || v === bv && b && m.e.id < b.e.id) { bv = v; b = m; } } Z.prey = b; }
  if (!b) return; const dx = b.e.x - z.x, dz = b.e.z - z.z, d = Math.hypot(dx, dz), v = Math.min(d, Z.speed * TICK); if (d > 0.01) { z.x += (dx / d) * v; z.z += (dz / d) * v; }
}
/** Clear Orders. HeroX.mul is on everything a Warden deals; it is taken back in the next tick, when `orders` looks again. */
const spurred = memory(() => ({ k: 0, t: -1 }));
/** A Warden hits harder while the one it is after, or the spot its hand points at, is inside the ring. */
function spur(w: World, o: HeroX, z: { x: number; z: number; r: number }, k: number): void {
  if (o.h.state !== 'alive') return; const P = spurred(o), m = o.h.targetId ? w.byId.get(o.h.targetId) : undefined, at = m && !m.dead ? w.dist2(m, z.x, z.z) <= (z.r + m.r) ** 2 : o.seen.aimed && (o.seen.x - z.x) ** 2 + (o.seen.z - z.z) ** 2 <= z.r ** 2; if (!at) return; P.t = w.time + 2 * TICK; if (!P.k) { P.k = k; o.mul *= 1 + k; }
}
/** Called in every step by every Tinn, and all of them come to the same. */
function calmDown(w: World, all = false): void { for (const o of w.heroes) { const P = spurred(o); if (P.k && (all || P.t <= w.time)) { o.mul /= 1 + P.k; P.k = 0; } } }

// ---------- Hold the Line ----------
/** whoever stands guard, and can be hurt */
const GUARDS: ReadonlySet<SoldierKind> = new Set<SoldierKind>(['tin', 'nutcracker', 'drummer', 'guard', 'ghost']);
const mine = (x: HeroX, s: SoldierX): boolean => s.s.kind === 'guard' && s.src === x && s.s.hp > 0;
/** longer than this = he is one who has stayed */
const STAYS = 5000;
function holdTheLine(w: World, x: HeroX, c: Cast): void {
  const S = shapeOf('holdline', formOf(x, 'r'), c.rank), l: Landing = c.l, V = F('holdline', 0), K = F('holdline', 1), more = formed(x, c, 'reserves'), keg = formed(x, c, 'powderkegs'), n = more ? (c.rank > 3 ? V.n4 : V.n) : c.n('n'), by = x.h.id, hp = c.n('hp') * w.team.barrier * (1 + 0.09 * (w.state.wave - 1));
  w.after(S.delay, () => {
    for (let i = 0; i < n; i++) { const k = (i + 0.5) / n, px = l.x0 + (l.x - l.x0) * k, pz = l.z0 + (l.z - l.z0) * k, g = addSoldier(w, 'guard', px, pz, px, pz, hp, { owner: by, by, dmg: c.n('dmg') * (c.B / HEROES.tinn.dmg), period: 0.8, ttl: c.n('dur') * (more ? 1 + V.dur : 1), src: x, slot: i, keg: keg ? K.r : 0, kegDmg: c.B * K.mul }); g.s.dir = g.s.pdir = l.dir; }
    for (const t of w.towers) if (t.t.type === 'pins') t.t.hp = t.t.maxHp; for (const q of w.state.soldiers) if (GUARDS.has(q.kind)) q.hp = q.maxHp;
  });
}
/** One Stays: of those whose time is up in this tick the first one, if there are not two on the island already, whoever has sent them. */
function oneStays(w: World, x: HeroX): void {
  let n = 0, one: SoldierX | null = null; for (const s of w.soldiers) { if (s.s.kind !== 'guard' || s.s.hp <= 0) continue; if (s.s.ttl > STAYS) n++; else if (s.src === x && s.s.ttl <= TICK + 1e-6 && (!one || s.slot < one.slot)) one = s; } if (one && n < T('tinn20a').most) one.s.ttl = 9999;
}
/** Good Neighbours. */
function neighbours(w: World, x: HeroX): void { const r2 = T('tinn20b').r ** 2; for (const s of w.soldiers) if (mine(x, s)) for (const t of w.towers) if ((t.t.x - s.s.x) ** 2 + (t.t.z - s.s.z) ** 2 <= r2) t.free = Math.max(t.free, w.time + 2 * TICK); }

/** Worth a chain of its own. */
const big = (type: EnemyId): boolean => ENEMIES[type].cost >= 4;
/** It could shoot at a light that burns there. */
const reach = (t: { type: TowerId; x: number; z: number; range: number }, at: { x: number; z: number }): boolean => !MUTE.has(t.type) && (t.x - at.x) ** 2 + (t.z - at.z) ** 2 <= (t.range * 1.15) ** 2;
export const sim: HeroSim = {
  basic: fire, hit: through, cast: { a: punch, b: anchor, c: mark, r: holdTheLine },
  tick: (w, x) => { calmDown(w); keepDown(w); if (w.soldiers.length) { if (talent(x, 'tinn20a')) oneStays(w, x); if (talent(x, 'tinn20b')) neighbours(w, x); } },
  off: (w, x) => { calmDown(w, true); for (const s of w.soldiers) if (mine(x, s) && s.s.ttl > STAYS) s.s.ttl = 1; },
  zones: { signal: { step: burnOn } },
  bot: {
    /** two of them under the claw, or one that is large */ b: (s, h, at) => { const r = shapeOf('anchorbolt', h.bF as Form, h.bR).r; let n = 0; for (const e of s.enemies) if (e.alt > 1.25 && !(e.flags & (EF.INSIDE | EF.FRESH)) && (e.x - at.x) ** 2 + (e.z - at.z) ** 2 < r * r) n += big(e.type) ? 2 : 1; return n >= 2; },
    /** somebody worth it, and three towers to do it */ c: (s, h, at) => { const r = shapeOf('onmymark', h.cF as Form, h.cR).r; let n = 0; for (const e of s.enemies) if (!(e.flags & (EF.INSIDE | EF.FRESH)) && (e.x - at.x) ** 2 + (e.z - at.z) ** 2 < r * r) n += ENEMIES[e.type].boss || e.flags & EF.ELITE ? 5 : 1; if (n < 5) return false; let k = 0; for (const t of s.towers) if (reach(t, at)) k++; return k >= 3; },
  },
};
