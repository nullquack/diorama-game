/** Naal's rules: she hauls them back to where they came from, sews them together so that one blow is felt by all, ties herself to whoever needs it, and mends the rest. */
import { ENEMIES } from '@/content/enemies';
import { ABILITIES, HEROES } from '@/content/heroes';
import { shapeOf } from '@/content/shapes';
import { castCommand, formOf, hurry, ready, type Cast } from '../cast';
import { mark } from '../elements';
import { SABOTEUR } from '../enemies';
import { within } from '../foes';
import { mendLamp } from '../lamp';
import { memory } from '../memory';
import { putBack, root, shakeLoose, taken, weaken } from '../states';
import { along, near } from '../towers/core';
import { EF, HF } from '../types';
import { Q, TICK, type HeroX, type HitSrc, type Mob, type Shot, type TowerX, type World } from '../world';
import { loose, type Attack } from './basic';
import { T, talent } from './core';
import { faster, formed } from './dash';
import type { HeroSim } from './index';

type Ab = 'haulin' | 'stitch' | 'lifeline' | 'patchwork';
const F = (ab: Ab, i: 0 | 1): Readonly<Record<string, number>> => ABILITIES[ab].forms[i].v;
/** Those who hang on one thread: its number, until when, how much of a blow the others feel in all, how many have been sewn on since. */
interface Seam { id: number; t: number; share: number; all: Mob[]; more: number }
/** What she is tied to: a tower and perhaps the next one, or a friend. */
interface Line { t: number; a: TowerX | null; b: TowerX | null; o: HeroX | null; tie: { t: number; far: number }; /** the same for an orrery: its moons hit on the ring itself, and a wider one would miss the road */ ring: { t: number; far: number }; rate: number; rope: number; wait: number; slack: number; beat: number; every: number; dmg: number; slow: number; inside: number; /** whom it has cut, for her heartstring, and how much that has mended */ cut: Set<number> | null; healed: number }
const mem = memory(() => ({ seams: [] as Seam[], line: null as Line | null, /** a friend goes on a little faster after the thread has let go */ knot: null as { o: HeroX; t: number; rate: number } | null, /** the light over the land, as long as it makes the towers angry */ light: null as { k: number; t: number } | null }));

// ---------- the bow ----------
/** how fast the thread flies, how far it looks for the next one (shots.ts) */
const FAST = HEROES.naal.arrowSpeed, NEXT = 6.5;
function shot(w: World, x: HeroX, a: Attack): void { x.h.shotT = w.time; const s = loose(w, x, a, 1, 0, false); if (talent(x, 'naal4a')) { s.bounce += T('naal4a').bounce; s.bounceMul *= T('naal4a').mul / HEROES.naal.bounceMul; } }
/** how hard the first one was hit */
const begun = memory(() => ({ d: 0 }));
/** Full Circle: when nobody is left for it to go on to, the thread goes back to the first. */
function around(w: World, x: HeroX, m: Mob, dmg: number, s: Shot | null): number {
  if (!s || s.p.kind !== 'needle' || !talent(x, 'naal4b')) return dmg; if (s.hits.length === 1) { begun(s).d = dmg; return dmg; } if (s.pierce > 0 || s.bounce > 0 && w.spot(m.e.x, m.e.z, NEXT, Q.heroes).some((o) => !s.hits.includes(o.e.id))) return dmg;
  const a = w.byId.get(s.hits[0]); if (!a || a.dead) return dmg; const by = x.h.id, px = m.e.x, pz = m.e.z, d = Math.sqrt(w.dist2(a, px, pz)), back = begun(s).d * T('naal4b').mul; w.fire('needle', by, px, m.y, pz, a, FAST, 0, 'needle', { quiet: true, pierce: 99 });
  w.after(d / FAST, () => { if (!a.dead) w.from(px, pz, () => w.damage(a, back, 'needle', by, x.m.ap)); }); return dmg;
}

// ---------- Haul In ----------
/** how far the thread is out after a second; what of a step on its road is still worth a pull */
const THROW = 55, LEAST = 0.1;
/** So far back along its own road it is nearest to where she stands. 0 = it is as near as it has ever been. */
function wayTo(m: Mob, x: number, z: number, far: number): number {
  const s = m.e.s, lane = m.e.lane, last = Math.min(far, s - m.path.gate - m.r); let b = 0, bd = 1e9; for (let d = 0; d <= last; d += 0.25) { const p = m.path.at(s - d, lane), q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < bd - 1e-6) { bd = q; b = d; } } return b;
}
/** Seconds until it is there (states.ts: at least six units a second, faster the further it has to go). */
const until = (d: number): number => (d > 0.75 ? Math.log(d / 0.75) / 8 : 0) + Math.min(d, 0.75) / 6;
/** Whoever is off its road lets go of everything, is on it again, and has had enough of towers and coins for a while. */
function pull(w: World, x: HeroX, m: Mob, dist: number, boss: number): number { const off = m.mode === 'raid' || m.mode === 'return', d = putBack(w, m, dist, { boss: Math.min(1, boss / dist), heavy: talent(x, 'naal8a') ? 1 : ABILITIES.haulin.n.heavy[0] }, off ? 'road' : undefined); if (off && d > 0) m.leash = SABOTEUR.rest; return d; }
function haul(w: World, x: HeroX, c: Cast): void {
  const h = x.h, by = h.id, S = shapeOf('haulin', formOf(x, 'a'), c.rank), V = F('haulin', 1), taut = formed(x, c, 'tautthread'), l = c.l; w.fire('hook', by, l.x0, w.ground(h.x, h.z) + 1.1, l.z0, null, THROW, 0, 'needle', { dir: l.dir, reach: S.reach, pierce: 99 });
  w.after(S.delay, () => {
    const got = within(w, l, S), moved = new Map<number, number>(); for (const m of got) {
      const off = m.mode === 'raid' || m.mode === 'return', way = Math.max(wayTo(m, h.x, h.z, c.n('far')), off ? 0.5 : 0), id = m.stitchT > w.time ? m.stitch : 0; w.damage(m, c.B * c.n('mul'), 'needle', by, x.m.ap); if (id && way > LEAST) moved.set(id, Math.max(moved.get(id) ?? 0, way)); if (m.dead) continue;
      const d = way > LEAST ? pull(w, x, m, way, c.n('boss')) : 0; if (taut) { root(w, m, V.dur); weaken(w, m, 'thread', V.k, V.dur); } else w.after(until(d), () => { if (!m.dead) root(w, m, c.n('hold')); });
    }
    // who hangs on the same seam is drawn along
    const k = c.n('along'); if (moved.size) for (const m of w.mobs) { const d = m.stitchT > w.time && !m.dead && !got.includes(m) ? moved.get(m.stitch) : undefined; if (d) pull(w, x, m, d * k, c.n('boss') * k); }
  });
}

// ---------- Stitch ----------
const hangs = (w: World, L: Seam, m: Mob): boolean => !m.dead && m.stitch === L.id && m.stitchT > w.time;
/** So much of a blow on one of them each of the others feels. */
function weigh(w: World, L: Seam): number { let n = 0; for (const m of L.all) if (hangs(w, L, m)) n++; const k = n > 1 ? L.share / (n - 1) : 0; for (const m of L.all) if (m.stitch === L.id) m.stitchK = k; return n; }
function stitch(w: World, x: HeroX, c: Cast): void {
  const h = x.h, by = h.id, O = F('stitch', 0), D = F('stitch', 1), S = shapeOf('stitch', formOf(x, 'b'), c.rank), tight = formed(x, c, 'overlock'), all = within(w, c.l, { ...S, most: tight ? (c.rank > 3 ? O.n4 : O.n) : c.n('n') }), t = w.time + c.n('dur') * (c.echo ? x.m.echo : 1); if (!all.length) return;
  const L: Seam = { id: w.nextId++, t, share: tight ? O.share : c.n('share'), all, more: 0 }; for (const m of all) { m.stitchT = Math.max(m.stitchT > w.time ? m.stitchT : 0, t); L.t = Math.max(L.t, m.stitchT); m.stitch = L.id; } weigh(w, L); mem(x).seams.push(L); if (!c.echo) rests(x, c.n('dur')); w.emit({ e: 'charmfx', by, id: 'stitch', x: c.l.x, z: c.l.z, r: 3 });
  const tug = formed(x, c, 'drawstring'), draw = tug ? all.filter((m) => m.mode === 'road') : []; for (const m of all) w.damage(m, c.B * c.n('mul'), 'needle', by, 5, false, false, true);
  // the first ones back to the middle of those on the same road; all of them stand still
  const back = draw.map((m) => { let s = 0, n = 0; for (const o of draw) if (o.path === m.path) { s += o.e.s; n++; } return Math.min(D.max, m.e.s - s / n); }); draw.forEach((m, i) => { if (m.dead) return; if (back[i] > LEAST) { putBack(w, m, back[i], { boss: Math.min(1, TUG / back[i]) }); m.laneT = 0; } }); if (tug) for (const m of all) if (!m.dead) w.stun(m, D.stun, 'stun');
}
/** Nothing that lasts is there all the time (heroes.md 2.2, rule 7). Stitch is none of the seven that say so in `lasts`, so the floor under its rest is laid here: at most so much of the time. */
const STANDS = 0.75;
function rests(x: HeroX, dur: number): void { const h = x.h, least = dur / STANDS; h.bCd = Math.max(h.bCd, least); h.bCdMax = Math.max(h.bCdMax, h.bCd); x.least[1] = Math.max(x.least[1], least); }
/** so far a boss lets itself be drawn together with the others */
const TUG = 1.5;
/** What was passed on in this tick: of an area only the first it meets on a thread counts for the others. */
const passed = memory(() => ({ tick: -1, l: [] as { id: number; by: number; src: HitSrc; m: Mob }[] }));
function first(w: World, m: Mob, by: number, src: HitSrc): boolean { const M = passed(w), id = m.stitch; if (M.tick !== w.state.tick) { M.tick = w.state.tick; M.l.length = 0; } for (const q of M.l) if (q.id === id && q.by === by && q.src === src) return q.m === m; M.l.push({ id, by, src, m }); return true; }
/** World.damage asks this whenever somebody on a thread has been hurt. `lost`: what it has really cost. The others feel their part of it, from no side, whatever they wear and whatever makes them take more; it goes no further, and nothing reacts to it. */
export function sew(w: World, m: Mob, lost: number, src: HitSrc, by: number, dot: boolean): void {
  if (!(lost > 0) || !(m.stitchK > 0) || !first(w, m, by, src)) return; const t = w.time, id = m.stitch, d = lost * m.stitchK, all = w.mobs.filter((o) => o !== m && !o.dead && o.stitch === id && o.stitchT > t);
  w.with(PLAIN, () => w.mute(() => { for (const o of all) w.damage(o, d / (taken(w, o) * (o.sleepT > t ? 1.4 : 1)), 'needle', by, 99, false, dot, true); }));
}
const PLAIN = { el: 0, great: null, jump: null } as const;
/** the mark it wore when somebody last looked */
const worn = memory(() => ({ t: -1 }));
/** What marks one of them marks them all: whoever has none gets it. Only a new mark goes round, or they would keep it alive among themselves for ever. */
function share(w: World, L: Seam): void {
  for (const m of L.all) { if (!(m.e.mark > 0) || !hangs(w, L, m) || worn(m).t === m.markT) continue; worn(m).t = m.markT; for (const o of L.all) if (o !== m && !(o.e.mark > 0) && hangs(w, L, o)) { mark(w, o, m.e.mark, m.markBy, null); if (o.e.mark > 0) worn(o).t = o.markT; } }
}
/** Loose End. */
function sewOn(w: World, x: HeroX, L: Seam, at: Mob): void {
  const V = T('naal8b'); if (!talent(x, 'naal8b') || L.more >= V.most || L.t <= w.time) return; let b: Mob | null = null, bd = 1e9; for (const o of w.spot(at.e.x, at.e.z, V.r, Q.heroes)) { if (o.dead || o.stitchT > w.time || w.safe(o) || o.burrow > 0) continue; const d = w.dist2(o, at.e.x, at.e.z); if (d < bd || d === bd && b && o.e.id < b.e.id) { bd = d; b = o; } }
  if (!b) return; L.more++; L.all.push(b); b.stitch = L.id; b.stitchT = L.t; w.emit({ e: 'charmfx', by: x.h.id, id: 'stitch', x: b.e.x, z: b.e.z, r: 1 });
}
function fallen(w: World, x: HeroX, m: Mob): void { for (const L of mem(x).seams) if (m.stitch === L.id && m.stitchT > w.time) { sewOn(w, x, L, m); weigh(w, L); } }

// ---------- Lifeline ----------
/** half as wide as the thread cuts; how long a tower believes that it still holds; how often she looks who walks between three threads */
const EDGE = 0.5, HOLDS = 0.1, LOOK = 4;
function tie(w: World, x: HeroX, c: Cast): void {
  const M = mem(x), a = c.mark?.tower ?? null, o = c.mark?.hero ?? null; if (!a && !o) return; if (M.line) letGo(w, x, M.line); const V = F('lifeline', 0), H = F('lifeline', 1), end = a ? a.t : o!.h, r2 = V.r ** 2, three = formed(x, c, 'threecorners'), heart = formed(x, c, 'heartstring'); let b: TowerX | null = null, bd = r2;
  if (three) for (const t of a ? near(w, a, V.r) : w.towers) { const d = (t.t.x - end.x) ** 2 + (t.t.z - end.z) ** 2; if (d <= bd) { bd = d; b = t; } }
  M.line = { t: w.time + c.n('dur'), a, b, o, tie: { t: -1, far: c.n('far') }, ring: { t: -1, far: 0 }, rate: c.n('rate'), rope: talent(x, 'naal16a') ? T('naal16a').rope : c.n('rope'), wait: c.n('slack'), slack: 0, beat: 0, every: c.n('beat'), dmg: c.B * c.n('mul'), slow: c.n('slow'), inside: b ? V.slow : 0, cut: heart ? new Set() : null, healed: 0 };
  for (const t of [a, b]) if (t) { if (t.t.jam) shakeLoose(w, t); w.emit({ e: 'charmfx', by: x.h.id, id: 'lifeline', x: t.t.x, z: t.t.z, r: 1 }); } if (o) w.emit({ e: 'charmfx', by: x.h.id, id: 'lifeline', x: o.h.x, z: o.h.z, r: 1 });
}
/** It lets go, or has snapped. */
function letGo(w: World, x: HeroX, L: Line): void { const M = mem(x); M.line = null; if (!talent(x, 'naal16b')) return; const V = T('naal16b'); for (const t of [L.a, L.b]) if (t) t.free = Math.max(t.free, w.time + V.dur); if (L.o) M.knot = { o: L.o, t: w.time + V.friend, rate: L.rate * V.rate }; }
function holdOn(w: World, x: HeroX, L: Line): void {
  const h = x.h, o = L.o; if (L.b && !w.towers.includes(L.b)) { L.b = null; L.inside = 0; } if (L.t <= w.time || (o ? o.h.state !== 'alive' : !w.towers.includes(L.a!))) { letGo(w, x, L); return; } const end = o ? o.h : L.a!.t; h.flags |= HF.TIED;
  if ((end.x - h.x) ** 2 + (end.z - h.z) ** 2 > L.rope ** 2) { L.slack += TICK; if (L.slack >= L.wait) letGo(w, x, L); return; } L.slack = 0;
  faster(w, x, L.rate); if (o) faster(w, o, L.rate); L.tie.t = L.ring.t = w.time + HOLDS; for (let i = 0; i < 2; i++) { const t = i ? L.b : L.a; if (!t) continue; const q = t.t.type === 'orrery' ? L.ring : L.tie; if (!t.line || t.line.t <= w.time || t.line.far <= q.far) t.line = q; }
  const b = L.b?.t; if (b && L.inside > 0 && w.state.tick % LOOK === 0) { const side = (p: { x: number; z: number }, q: { x: number; z: number }, m: Mob): number => (q.x - p.x) * (m.e.z - p.z) - (q.z - p.z) * (m.e.x - p.x); for (const m of w.mobs) { if (m.dead || w.safe(m)) continue; const u = side(h, end, m), v = side(end, b, m), k = side(b, h, m); if (u >= 0 && v >= 0 && k >= 0 || u <= 0 && v <= 0 && k <= 0) w.slow(m, 1 - L.inside, 0.3); } }
  L.beat -= TICK; if (L.beat > 0) return; L.beat = L.every; const all = along(w, h.x, h.z, end.x, end.z, EDGE); if (b) for (const q of [...along(w, end.x, end.z, b.x, b.z, EDGE), ...along(w, b.x, b.z, h.x, h.z, EDGE)]) if (!all.includes(q)) all.push(q);
  w.with(PLAIN, () => w.mute(() => { for (const m of all) { if (m.dead || w.safe(m) || m.burrow > 0) continue; w.slow(m, L.slow, L.every + 0.1); w.damage(m, L.dmg, 'needle', h.id, x.m.ap); if (L.cut && !L.cut.has(m.e.id)) { L.cut.add(m.e.id); const V = F('lifeline', 1); if (L.cut.size % V.k === 0 && L.healed < V.n) { L.healed++; mendLamp(w, 1, h.id); } } } }));
}

// ---------- Light over the Land ----------
function patchwork(w: World, x: HeroX, c: Cast): void {
  const s = w.state, L = F('patchwork', 0), R = F('patchwork', 1), thick = formed(x, c, 'lining'), rush = formed(x, c, 'tailorsrush'), top = c.rank > 3, k = rush ? R.haste : c.n('haste'), t = w.time + (rush ? R.dur : c.n('dur')); mendLamp(w, thick ? (top ? L.heal4 : L.heal) : c.n('heal'), x.h.id); s.lampShield = Math.max(s.lampShield, thick ? (top ? L.shield4 : L.shield) : c.n('shield'));
  if (talent(x, 'naal20a')) for (const o of w.heroes) if (o !== x && o.h.state === 'alive') { for (const slot of ['a', 'b', 'c'] as const) hurry(o, slot, o.h[`${slot}Cd`] * T('naal20a').back); }
  for (const q of w.towers) { if (q.t.disabledT > 0) shakeLoose(w, q); if (q.t.type === 'pins') q.t.hp = q.t.maxHp; w.emit({ e: 'heal', what: 'tower', id: q.t.id, x: q.t.x, z: q.t.z, value: 0 }); } for (const q of s.soldiers) q.hp = q.maxHp; glow(w, (mem(x).light = { k, t }));
}
/** As long as it lasts every Warden is quicker, and every tower there is hits harder, also one that is built meanwhile. Looked at anew in every step: of two such lights, or of two reasons, the stronger counts, and when it is over the weaker one is still there. */
function glow(w: World, L: { k: number; t: number }): void {
  for (const t of w.towers) if (!t.hard || t.hard.t <= w.time || t.hard.k < L.k) t.hard = L;
  for (const o of w.heroes) if (o.h.state === 'alive' && (o.hasteT <= w.time || o.haste < L.k || o.haste === L.k && o.hasteT < L.t)) { o.haste = L.k; o.hasteT = L.t; }
}
/** Not Yet. The Hearth would go out now: sim.ts asks here before it does. True if it does not. */
export function notYet(w: World): boolean {
  const l = w.state.lamp; if (l.yet) return false;   // once an island, for all of her together; it stands beside LampState.spare, so a new host knows of it as well
  for (const x of w.heroes) { if (x.h.hero !== 'naal' || x.h.state !== 'alive' || !talent(x, 'naal20b') || !ready(x, 'r')) continue; l.yet = true; w.state.lampHp = 1; w.state.lampHitT = w.time; castCommand(w, x, { t: 'cast', slot: 'r' }); return true; } return false;
}

export const sim: HeroSim = {
  basic: shot, hit: around, cast: { a: haul, b: stitch, c: tie, r: patchwork }, kill: fallen,
  tick: (w, x) => {
    const M = mem(x); if (M.seams.length) { for (const L of M.seams) { if (weigh(w, L) < 1) L.t = -1; else share(w, L); } if (M.seams.some((L) => L.t <= w.time)) M.seams = M.seams.filter((L) => L.t > w.time); }
    if (M.line) holdOn(w, x, M.line); if (M.knot) { if (M.knot.t <= w.time || M.knot.o.h.state !== 'alive') M.knot = null; else faster(w, M.knot.o, M.knot.rate); } if (M.light) { if (M.light.t <= w.time) M.light = null; else glow(w, M.light); }
  },
  off: (_w, x) => { const M = mem(x); M.line = M.knot = null; if (M.light) { M.light.t = -1; M.light = null; } },
  bot: {
    /** somebody has come past her, or many of them hang on one thread */ a: (s, h, at, def) => {
      const L = def.lamp, mine = Math.hypot(h.x - L.x, h.z - L.z); let sewn = 0, e = null as (typeof s.enemies)[number] | null, bd = 9; for (const q of s.enemies) { if (q.flags & EF.STITCHED) sewn++; const d = q.id === at.id ? -1 : (q.x - at.x) ** 2 + (q.z - at.z) ** 2; if (d < bd && !(q.flags & (EF.INSIDE | EF.FRESH))) { bd = d; e = q; } }
      if (!e) return false; const left = Math.hypot(e.x - L.x, e.z - L.z); return left < mine - 1 || ENEMIES[e.type].alt > 0 && left < mine + 1.5 || sewn >= 4 && !!(e.flags & EF.STITCHED);
    },
    /** a tower that is stuck, or four of them on their way between her and it */ c: (s, h, at) => {
      if (at.id <= 0) return false; const t = s.towers.find((q) => q.id === at.id); if (!t) return false; if (t.jam) return true; const dx = t.x - h.x, dz = t.z - h.z, l = dx * dx + dz * dz || 1; let n = 0; for (const e of s.enemies) { if (e.flags & (EF.INSIDE | EF.FRESH)) continue; const k = Math.max(0, Math.min(1, ((e.x - h.x) * dx + (e.z - h.z) * dz) / l)); if ((h.x + dx * k - e.x) ** 2 + (h.z + dz * k - e.z) ** 2 < 4) n++; } return n >= 4;
    },
    /** the Hearth under seven tenths, or three towers stuck */ r: (s, h, at) => { void h; void at; return s.lampHp < s.lampMaxHp * 0.7 || s.towers.filter((t) => t.jam).length >= 3; },
  },
};
