/** Flint's rules: he sets fire to everything and keeps count of it, and then he says when it goes off. He runs through them with his head down, leaves a light for them to follow, and now and then everything catches fire. */
import { ENEMIES } from '@/content/enemies';
import { ABILITIES, abilityOf, HEROES } from '@/content/heroes';
import { shapeOf } from '@/content/shapes';
import { formOf, maxCharges, refund, restOf, type Cast } from '../cast';
import type { Deal } from '../elements';
import { within } from '../foes';
import { memory } from '../memory';
import { lure } from '../states';
import { EF, elCode, type Form, type ZoneKind } from '../types';
import { Q, TICK, type HeroX, type Mob, type Shot, type World, type ZoneX } from '../world';
import { bowDamage, T, talent } from './core';
import { faster, formed } from './dash';
import type { HeroSim } from './index';

type Ab = 'flareup' | 'strike' | 'wisp' | 'bonfire';
const F = (ab: Ab, i: 0 | 1): Readonly<Record<string, number>> => ABILITIES[ab].forms[i].v;
/** On his way: seconds left, whom he has been through, where he last left fire, the one he was drawn to, and whether somebody else's fire has helped him on. */
interface Run { t: number; hits: Set<number>; mul: number; lastX: number; lastZ: number; prey: Mob | null; slow: boolean; helped: boolean; deal: Deal }
const mem = memory(() => ({ run: null as Run | null, /** the big fire, and the towers it makes angry */ fire: null as ZoneX | null, hard: null as { k: number; t: number } | null, hardR: 0, /** Hot Feet: not again before this */ warm: -1 }));
const n = (x: HeroX, k: string): number => abilityOf('flint', 'b').n[k][Math.max(0, x.h.bR - 1)];

// ---------- layers ----------
/** how many of the layers on it belong to which seat, and until when they burn: two of him on one island keep a row each, or every arrow of the one would rub out what the other has lit. Whatever anybody else has lit there counts as one, however much of it there is */
const book = memory(() => ({ n: [0, 0, 0, 0], t: [-1, -1, -1, -1] }));
const own = (w: World, m: Mob, by: number): number => { const b = book(m); return b.t[by] > w.time ? b.n[by] : 0; };
/** 0 = it does not burn. */
function layers(w: World, m: Mob, by: number): number { if (!(m.burnT > w.time) || m.burnN <= 0) return 0; const k = own(w, m, by); return Math.max(1, Math.min(3, k + (m.burnN > k || m.burnBy !== by ? 1 : 0))); }
function note(w: World, m: Mob, by: number, k: number, dur: number): void { const b = book(m), was = own(w, m, by); b.n[by] = Math.min(3, was + k); b.t[by] = Math.max(was ? b.t[by] : -1, w.time + dur); }
/** Draught: what runs, burns better. */
const draught = (x: HeroX, m: Mob): number => (talent(x, 'flint4b') && Math.max(m.base, m.e.speed) > T('flint4b').speed ? 1 + T('flint4b').burn : 1);
/** He lights it: so many layers, `k` times as hot as his arrows do. */
function light(w: World, x: HeroX, m: Mob, many: number, B: number, k = 1, dur = x.m.burnT): void { const dps = x.m.burn * (B / HEROES.flint.dmg) * k * draught(x, m), by = x.h.id; for (let i = 0; i < many; i++) w.burn(m, dps, dur, by); note(w, m, by, many, dur); }
/** Every arrow brings one; the first one into somebody unhurt brings two with Kindling. bless.ts lights the first right after this. */
function arrow(w: World, x: HeroX, m: Mob, dmg: number, s: Shot | null): number {
  if (!s || !(s.burn > 0)) return dmg; const by = x.h.id; s.burn = x.m.burn * draught(x, m); let k = 1; if (talent(x, 'flint4a') && m.e.hp >= m.e.maxHp && m.e.shield >= m.e.maxShield) for (; k < T('flint4a').layers; k++) w.burn(m, s.burn * (bowDamage(w, x) / HEROES.flint.dmg), x.m.burnT, by); note(w, m, by, k, x.m.burnT); return dmg;
}
/** how often a fire that lies on the ground is written down in the book, and how long it goes on burning on whoever leaves it (zones.ts) */
const BOOK = 8, AFTER = 1.2;
/** His own fires light whoever stands in them by themselves. */
function keepBook(w: World, x: HeroX): void { const by = x.h.id; if (x.h.aR <= 0 || (w.state.tick + by) % BOOK) return; for (const z of w.zones) if (z.z.kind === 'fire' && z.by === by) for (const m of w.query(z.z.x, z.z.z, z.z.r, Q.heroes)) if (!w.isAir(m)) note(w, m, by, 1, AFTER); }

// ---------- Flare Up ----------
/** Everything that burns in there goes off at once. Each one that goes off hurts itself and, half as much, whoever stands close by; nobody takes that from more than two others, and everybody is hurt once, by all of it together. */
function flare(w: World, x: HeroX, c: Cast): void {
  const by = x.h.id, V = F('flareup', 0), W = F('flareup', 1), white = formed(x, c, 'whitehot'), pass = formed(x, c, 'passiton'), each = c.B * c.n('mul') * (white ? W.mul : 1), all = within(w, c.l, shapeOf('flareup', formOf(x, 'a'), c.rank));
  const off: { m: Mob; d: number; x: number; z: number }[] = [], cool: Mob[] = []; for (const m of all) { const k = layers(w, m, by); if (k) off.push({ m, d: k * each, x: m.e.x, z: m.e.z }); else cool.push(m); }
  const takes = new Map<Mob, number>(), more = new Map<Mob, number[]>(); for (const o of off) { takes.set(o.m, o.d); for (const m of w.query(o.x, o.z, c.n('near'), Q.heroes)) if (m !== o.m) { const l = more.get(m); if (l) l.push(o.d); else more.set(m, [o.d]); } }
  for (const [m, l] of more) { l.sort((a, b) => b - a); let d = takes.get(m) ?? 0; for (let i = 0; i < l.length && i < c.n('most'); i++) d += l[i] * c.n('share'); takes.set(m, d); }
  if (!white) for (const o of off) { o.m.burnT = w.time; o.m.burn = o.m.burnN = 0; book(o.m).n.fill(0); }   // all of it is used up, whoever has lit it
  for (const o of off) w.emit({ e: 'burst', kind: 'flare', x: o.x, z: o.z, r: c.n('near'), dir: 0, by }); w.mute(() => { for (const [m, d] of takes) w.damage(m, d, 'fire', by, x.m.ap); });
  for (const m of cool) if (!m.dead) light(w, x, m, 1, c.B);
  if (pass) { const lit = new Set<Mob>(); for (const o of off) { const l = w.query(o.x, o.z, V.r, Q.heroes).filter((m) => m !== o.m && !lit.has(m)).sort((a, b) => w.dist2(a, o.x, o.z) - w.dist2(b, o.x, o.z) || a.e.id - b.e.id).slice(0, V.n); for (const m of l) { lit.add(m); light(w, x, m, V.layers, c.B); } } }
  // Applause: three of them clap at most. Three seconds of it would be more than is left of the rest with a card or two, and he would never stop
  if (talent(x, 'flint8a') && !c.echo) refund(x, 'a', T('flint8a').s * Math.min(T('flint8a').most, off.length));
}

// ---------- Strike ----------
/** the one he was drawn to is hit if its edge is this near where he stops; so far apart he leaves fire; seconds he burns whom he runs through, and how far he throws them */
const NEAR = 1.5, STEP = 1.5, BURNS = 4, PUSH = 0.8;
function strike(w: World, x: HeroX, c: Cast): void {
  const h = x.h, M = mem(x), S = shapeOf('strike', formOf(x, 'b'), c.rank), slow = formed(x, c, 'slowburn');
  // an echo that carries nobody: the fire runs the same way once more
  if (c.echo && (h.dashT <= 0 || Math.abs(c.l.x0 - h.x) + Math.abs(c.l.z0 - h.z) > 0.01)) { for (const m of within(w, c.l, S)) scorch(w, x, m, c.B); const l = c.l, k = Math.max(1, Math.round(l.len / STEP)); for (let i = 0; i <= k; i++) trail(w, x, l.x0 + ((l.x - l.x0) * i) / k, l.z0 + ((l.z - l.z0) * i) / k, c.B, slow); return; }
  M.run = { t: 0.35, hits: new Set(), mul: c.mul, lastX: h.x, lastZ: h.z, prey: c.mark?.mob ?? null, slow, helped: false, deal: w.deal }; trail(w, x, h.x, h.z, c.B, slow);
}
function scorch(w: World, x: HeroX, m: Mob, B: number): void { light(w, x, m, 1, B, 1, BURNS); w.damage(m, B * n(x, 'mul'), 'fire', x.h.id, 4); if (!m.dead) w.knock(m, PUSH, x.h.id); }
function trail(w: World, x: HeroX, px: number, pz: number, B: number, slow: boolean): void { const S = F('strike', 1); w.addZone('fire', px, pz, n(x, 'fireR'), n(x, 'fireDur') * (slow ? 1 + S.dur : 1), x.h.id, { dps: B * n(x, 'fireMul'), src: 'fire', slow: slow ? 1 - S.slow : 1 }); }
function runOn(w: World, x: HeroX): void {
  const h = x.h, M = mem(x), R = M.run!, B = bowDamage(w, x) * R.mul; R.t -= TICK; if (talent(x, 'flint8b') && !R.helped && M.warm <= w.time && foreign(w, x)) { R.helped = true; M.warm = w.time + restOf(w, x, 'b').rest; if (maxCharges(x, 'b') > 1) h.bN = Math.min(maxCharges(x, 'b'), h.bN + 1); else refund(x, 'b', h.bCd); }
  w.with(R.deal, () => {
    for (const m of [...w.query(h.x, h.z, REACH, Q.heroes)]) if (!R.hits.has(m.e.id)) { R.hits.add(m.e.id); scorch(w, x, m, B); } if ((h.x - R.lastX) ** 2 + (h.z - R.lastZ) ** 2 > STEP ** 2) { R.lastX = h.x; R.lastZ = h.z; trail(w, x, h.x, h.z, B, R.slow); }
    if (R.t > 0 && h.dashT > 0) return; M.run = null; const q = R.prey; if (q && !q.dead && !w.safe(q) && q.burrow <= 0 && !R.hits.has(q.e.id) && w.dist2(q, h.x, h.z) <= (NEAR + q.r) ** 2) scorch(w, x, q, B);   // the one he was after has walked on a little
  });
}
/** half the width of his way: no rank and no form changes it */
const REACH = shapeOf('strike', 0, 1).r;
const HOT: ReadonlySet<ZoneKind> = new Set<ZoneKind>(['fire', 'flamewall']);
/** Hot Feet: is there fire under him that is not his? However many there are, it helps him once in every rest that Strike would have needed by itself (`warm`), or he could run to and fro for ever: in one Flame Gate, or in the pools that a second one of him leaves behind. */
function foreign(w: World, x: HeroX): boolean {
  const h = x.h; for (const q of w.zones) { const z = q.z; if (!HOT.has(z.kind) || q.by === h.id) continue; const s = Math.sin(z.dir), c = Math.cos(z.dir), dx = h.x - z.x, dz = h.z - z.z, k = Math.max(-z.len / 2, Math.min(z.len / 2, dx * s + dz * c)); if ((dx - s * k) ** 2 + (dz - c * k) ** 2 <= z.r ** 2) return true; } return false;
}

// ---------- Will-o'-the-Wisp ----------
/** Of one light: who has come, what it does when it bursts, how fast and along which road it wanders. */
const wisp = memory(() => ({ x: null as HeroX | null, B: 0, mul: 0, r: 0, stun: 0, far: 0, came: [] as Mob[], coins: 0, most: 0, road: -1, s: 0, off: { x: 0, z: 0 }, v: 0, beat: 0 }));
/** how often it looks for new company, and for how long it must still burn to be worth following; how near the gate it goes; a road is meant when it is this near */
const LOOK = 6, WORTH = 0.6, GATE = 3, ROAD = 4;
const errand = (m: Mob): boolean => m.mode === 'raid' || m.mode === 'flee' || ENEMIES[m.d.id].tags.includes('hunter');
function candle(w: World, x: HeroX, c: Cast): void {
  const O = F('wisp', 0), V = F('wisp', 1), bad = formed(x, c, 'badcompany'), walk = formed(x, c, 'outforawalk'), S = shapeOf('wisp', formOf(x, 'c'), c.rank); w.after(S.delay, () => {
    const zx = w.addZone('wisp', c.l.x, c.l.z, c.l.r, c.n('dur') * (c.echo ? x.m.echo : 1), x.h.id), W = wisp(zx); W.x = x; W.B = c.B; W.mul = c.n('mul') * (bad ? V.mul : 1); W.r = bad ? V.r : c.n('r'); W.stun = bad ? V.stun : 0; W.far = c.l.r * c.n('errand') * (talent(x, 'flint16a') ? T('flint16a').r : 1); W.coins = talent(x, 'flint16b') ? T('flint16b').n : 0; W.most = T('flint16b').most ?? 0;
    if (walk) { let bd = ROAD; w.paths.forEach((p, i) => { const q = p.nearest(c.l.x, c.l.z); if (q.d < bd) { bd = q.d; W.road = i; W.s = q.s; const at = p.at(q.s); W.off.x = c.l.x - at.x; W.off.z = c.l.z - at.z; } }); if (W.road >= 0) { W.v = O.speed; zx.z.path = W.road; zx.z.v = -O.speed; } }
    call(w, zx);
  });
}
/** Whoever is close enough leaves the road for it, and those on an errand from further away. */
function call(w: World, zx: ZoneX): void {
  const W = wisp(zx), z = zx.z, left = z.dur - z.t; if (left < WORTH) return;
  for (const m of [...w.query(z.x, z.z, Math.max(z.r, W.far), Q.zones)]) { if (m.lureT > w.time || W.came.includes(m) || w.dist2(m, z.x, z.z) > (z.r + m.r) ** 2 && !errand(m)) continue; if (lure(w, m, z.x, z.z, left)) W.came.push(m); }
}
function burnOn(w: World, zx: ZoneX): void {
  const W = wisp(zx), z = zx.z; if (W.v > 0) { const p = w.paths[W.road]; W.s = Math.max(Math.min(W.s, p.gate + GATE), W.s - W.v * TICK); const q = p.at(W.s), k = Math.max(0, 1 - z.t); z.x = q.x + W.off.x * k; z.z = q.z + W.off.z * k; for (const m of W.came) if (!m.dead && m.lureT > w.time) { m.lx = z.x; m.lz = z.z; } }
  if (++W.beat % LOOK === 0) call(w, zx);
}
/** Then it bursts, and thanks for the company. */
function burst(w: World, zx: ZoneX): void {
  const W = wisp(zx), z = zx.z, x = W.x!, by = x.h.id, all = [...w.query(z.x, z.z, W.r, Q.zones)]; w.emit({ e: 'burst', kind: 'flare', x: z.x, z: z.z, r: W.r, dir: 0, by }); if (W.coins > 0) { let k = 0; for (const m of W.came) if (!m.dead && w.dist2(m, z.x, z.z) <= (z.r + m.r) ** 2) k++; if (k) w.extra(Math.min(W.most, k * W.coins), z.x, z.z); }
  w.from(z.x, z.z, () => { for (const m of all) { if (W.stun) w.stun(m, W.stun, 'stun'); w.damage(m, W.B * W.mul, 'fire', by, x.m.ap); if (!m.dead) light(w, x, m, 1, W.B); } });
}

// ---------- Bonfire ----------
/** seconds everybody burns, layers they get, and the push */
const BIG = { dur: 5, layers: 3, knock: 1.6, ap: 8 } as const;
function bonfire(w: World, x: HeroX, c: Cast): void {
  const h = x.h, by = h.id, M = mem(x), D = F('bonfire', 0), V = F('bonfire', 1), R = c.l.r, { x: fx, z: fz } = c.l, far = formed(x, c, 'beacon'), night = formed(x, c, 'midsummer'); w.emit({ e: 'impact', kind: 'firearrow', x: fx, y: w.ground(fx, fz), z: fz, r: R });
  for (const m of w.query(fx, fz, R, Q.heroes)) { if (night) { m.tinderT = w.time + D.t; m.tinderBy = by; m.tinder = c.B * D.mul; } light(w, x, m, BIG.layers, c.B, c.n('burn'), BIG.dur); }
  w.blast(fx, fz, R, c.B * c.n('mul'), 'fire', by, { ap: BIG.ap, knock: BIG.knock }); if (talent(x, 'flint20a')) onPurpose(w, by, c.B);
  M.fire = w.addZone('fire', fx, fz, c.n('fireR'), far ? V.dur : c.n('fireDur'), by, { dps: c.B * c.n('fireMul'), src: 'fire' }); M.hard = far ? { k: V.dmg, t: -1 } : null; M.hardR = V.r;
}
/** All his other fires flare up. Whoever stands in several of them is hurt once: one trail is one fire, however many pools it is made of. */
function onPurpose(w: World, by: number, B: number): void {
  const V = T('flint20a'), hit = new Set<Mob>(); for (const q of w.zones) { const z = q.z; if (z.kind !== 'fire' || q.by !== by || z.t >= z.dur) continue; w.emit({ e: 'burst', kind: 'flare', x: z.x, z: z.z, r: V.r, dir: 0, by }); for (const m of [...w.query(z.x, z.z, V.r, Q.heroes)]) if (!hit.has(m)) { hit.add(m); w.from(z.x, z.z, () => w.damage(m, B * V.mul, 'fire', by, BIG.ap)); } }
}
/** As long as it burns: Beacon for the towers round it, Embers for himself. */
function bask(w: World, x: HeroX): void {
  const M = mem(x), f = M.fire!; if (f.z.t >= f.z.dur) { M.fire = M.hard = null; return; } if (talent(x, 'flint20b')) faster(w, x, T('flint20b').rate); const H = M.hard; if (!H) return; H.t = w.time + 2 * TICK;
  for (const t of w.towers) if ((t.t.x - f.z.x) ** 2 + (t.t.z - f.z.z) ** 2 <= M.hardR ** 2 && (!t.hard || t.hard.t <= w.time || t.hard.k < H.k)) t.hard = H;
}
const FIRE = elCode('fire');
/** Midsummer: whoever caught fire in the bonfire goes up in flames when it falls. */
function goUp(w: World, x: HeroX, m: Mob): void { if (m.tinderT <= w.time || m.tinderBy !== x.h.id) return; const { x: tx, z: tz } = m.e, d = m.tinder, by = m.tinderBy, r = F('bonfire', 0).r; w.after(0.12, () => w.with({ el: FIRE, great: null, jump: null }, () => { w.emit({ e: 'charmfx', by, id: 'midsummer', x: tx, z: tz, r }); w.blast(tx, tz, r, d, 'fire', by, { ap: 4 }); })); }

/** A dash leaves a little fire behind: how wide, how long, how hot, per second. */
const SPILL = { r: 1.1, dur: 2, mul: 0.7 } as const;
export const sim: HeroSim = {
  hit: arrow, cast: { a: flare, b: strike, c: candle, r: bonfire }, kill: goUp,
  dash: (w, x, at) => { if (at === 'go') w.addZone('fire', x.h.x, x.h.z, SPILL.r, SPILL.dur, x.h.id, { dps: bowDamage(w, x) * SPILL.mul, src: 'fire' }); },
  tick: (w, x) => { const M = mem(x); if (M.run) runOn(w, x); if (M.fire) bask(w, x); keepBook(w, x); },
  off: (_w, x) => { const M = mem(x); M.run = null; M.fire = M.hard = null; M.warm = -1; },
  zones: { wisp: { step: burnOn, end: burst } },
  bot: {
    /** three of them burn: that is five layers and more as a rule */ a: (s, h, at) => { const r = shapeOf('flareup', h.aF as Form, h.aR).r, d = HEROES.flint.dmg * (1 + 0.055 * (Math.min(s.wave, 40) - 1)) * ABILITIES.flareup.n.mul[Math.max(0, h.aR - 1)]; let k = 0, weak = 0; for (const e of s.enemies) if (e.flags & EF.BURNING && (e.x - at.x) ** 2 + (e.z - at.z) ** 2 < r * r) { k += 2; if (e.hp + e.shield < 2 * d) weak++; } return k >= 5 || weak >= 2; },
    /** four would come, it is far enough from the Hearth, and two towers can use it */ c: (s, h, at, def) => { const r = shapeOf('wisp', h.cF as Form, h.cR).r; if ((at.x - def.lamp.x) ** 2 + (at.z - def.lamp.z) ** 2 < 16) return false; let k = 0, t = 0; for (const e of s.enemies) if (!(e.flags & (EF.INSIDE | EF.FRESH)) && (e.x - at.x) ** 2 + (e.z - at.z) ** 2 < r * r) k++; for (const q of s.towers) if ((q.x - at.x) ** 2 + (q.z - at.z) ** 2 < q.range ** 2) t++; return k >= 4 && t >= 2; },
  },
};
/** for the tests */
export const layersOf = layers;
