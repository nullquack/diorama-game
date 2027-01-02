/** Blessings and stars at work in a fight. Everything they do beside plain numbers (mods.ts) is done here, called from fixed places in the rules; nobody else asks who carries which card. growth.md 3.8 and 8.3 say what each of them does. */
import { CHARMS } from '@/content/charms';
import { HEROES } from '@/content/heroes';
import { heroGrowth } from '@/content/growth';
import { shapeOf } from '@/content/shapes';
import { elementOf } from '@/content/towers';
import { PERKS } from '@/content/workbench';
import { formOf, hurry as cut, maxCharges, setRest, type Cast } from './cast';
import { mark, renew } from './elements';
import { HERO_SIM, noted } from './heroes';
import { bowDamage } from './heroes/core';
import { loose, type Attack } from './heroes/basic';
import { splinters } from './heroes/saga';
import { mendLamp } from './lamp';
import { memory } from './memory';
import type { HeroMods } from './mods';
import { bringDown } from './states';
import { releaseTower } from './towers/core';
import { EF, elCode, type AbilitySlot, type Hero, type HeroId, type TowerId } from './types';
import { Q, TICK, type HitSrc, type HeroX, type Mob, type Shot, type SoldierX, type TowerX, type World } from './world';
import { stray } from './xp';

/** All four, one after the other. */
const WINDS = 5;
const FIRE = elCode('fire'), FROST = elCode('frost'), STORM = elCode('storm'), WILD = elCode('wild');
/** These throw what a card adds to their weapon themselves, in heroes/<them>.ts. */
const OWN: readonly HeroId[] = ['tora', 'embla', 'ylva', 'ravn'];
/** marks: at most so many for one attack. fan: between two shots of a fan. familiar: of its shots. socks: so far from the one that was hit. sparks: coins that count in a second. near: how often the nearest tower is looked up. follow: how long the last one hit is remembered. burns: how long the burning of an ability counts as the ability. after: how long one waits to see whether a cast has met anybody. boom: between the ring and the star. free: whoever frees a tower stands so near */
const HOW = { marks: 3, fan: 0.17, familiar: 26, sparks: 6, near: 0.5, follow: 3, burns: 4, after: 1, boom: 0.7, free: 3.2, thorn: 18, beside: 0.35, mist: 0.2, again: 2, ready: 0.5 } as const;
const SOCKS = 7;
const QUICK = ['a', 'b', 'c'] as const;

// ---------- what each Warden carries ----------
/** What the cards come down to where it is more than a number. Anew with every new HeroMods. */
interface Kit { /** code of the mark a card gives, WINDS, or 0 */ tip: number; /** every so many attacks */ every: number; /** must know which shot belongs to which attack */ tags: boolean; /** must know which blow belongs to which cast */ casts: boolean; opening: boolean; combo: boolean; overflow: boolean; luck: boolean }
const KITS = new WeakMap<HeroMods, Kit>();
function kit(x: HeroX): Kit {
  let k = KITS.get(x.m); if (k) return k; const has = (id: string): boolean => x.h.charms.includes(id), card = x.h.charms.map((id) => CHARMS[id]).find((c) => c?.mark), tip = !card ? 0 : card.mark === 'all' ? WINDS : elCode(card.mark as 'fire'), m = x.m, luck = has('huntluck');
  k = { tip, every: card ? card.v.every : PERKS.bow6.v.every, tags: tip > 0 || m.borrow > 0 || m.stubborn > 0 || m.chop > 0, casts: luck || m.miss < 1, opening: has('opening'), combo: has('combo'), overflow: has('overflow'), luck }; KITS.set(m, k); return k;
}
/** One attack, and everything that flies because of it. n: which one (0 = none in particular), left: how many it may still mark, hits: how many it has met, el: what it leaves. */
interface Tag { n: number; left: number; hits: number; el: number; familiar: boolean }
const NONE: Tag = { n: 0, left: 0, hits: 0, el: 0, familiar: false };
const TAGS = new WeakMap<Shot, Tag>();
/** One cast, known by the purse it deals with (World.deal.great), as long as anything of it is about. */
interface Act { x: HeroX; slot: AbilitySlot; met: boolean; kills: number }
const ACTS = new WeakMap<object, Act>();
/** Of a Warden. now: the attack that is out. winds: which wind comes next. lights: shots of the familiar. near: what the nearest tower carries (star bow6), and when it is looked up again. on, hits: whom the weapon stays on (bow7). last, lastT: whom they hit last. skyT: when the next one may be brought down. used: when a, b, c were used last. opened: the first ability of this wave has been; slot, when, and whether its rest is still to come. trail, hit: the dash that is running. coins: in this second. */
const mine = memory(() => ({ now: NONE, winds: 0, lights: 0, near: 0, nearT: -1, on: 0, hits: 0, last: null as Mob | null, lastT: -9, skyT: -1, used: [-99, -99, -99], opened: false, openSlot: '' as AbilitySlot | '', openT: -99, late: false, trail: null as { x: number; z: number; cloud: Cloud } | null, met: [] as number[], dashing: false, coinT: -1, coins: 0 }));
/** Of a monster: the cast that hurt it last, and when a weapon did; who has been at it, Ylva or her wolf; until when it is Kindled. */
const onMob = memory(() => ({ act: null as Act | null, actT: -99, weaponT: -1, her: -99, wolf: -99, lit: -1 }));
/** Mist behind a dash: several pools, and whoever stands in two of them is hurt once. */
interface Cloud { x: HeroX; dps: number; pools: { x: number; z: number; until: number }[]; /** id -> when the mark is set again */ marked: Map<number, number> }
/** Of the game: gold a moment ago, how many have fallen since the last star, when the Hearth may strike back, how often it has been fed, mist, and which towers were stuck a moment ago. */
const mem = memory(() => ({ gold: 0, fallen: 0, wrathT: -1, fed: 0, clouds: [] as Cloud[] }));
const stuck = memory(() => ({ jam: false }));

/** Sooner ready again, as far as the floor allows; a charge comes as much earlier. */
function sooner(x: HeroX, slot: AbilitySlot, sec: number): void { if (slot === 'r') return; const k = `${slot}Cd` as const, was = x.h[k]; if (was <= 0) return; cut(x, slot, sec); if (x.h[k] <= 0 && maxCharges(x, slot) > 1) x.h[k] = 1e-6; }   // the charge itself comes with the next tick
const warden = (w: World, by: number): HeroX | undefined => (by >= 0 && by < 100 ? w.heroes[by] : undefined);
const d2 = (a: { x: number; z: number }, x: number, z: number): number => (a.x - x) ** 2 + (a.z - z) ** 2;
/** The nearest first. */
const nearest = (w: World, x: number, z: number, r: number, slot: number): Mob[] => w.query(x, z, r, slot).slice().sort((a, b) => w.dist2(a, x, z) - w.dist2(b, x, z) || a.e.id - b.e.id);
/** With this element, and not as part of an ability. */
const as = (w: World, el: number, f: () => void): void => w.with({ el, great: null, jump: null }, f);

// ---------- the weapon ----------
/** Once per attack: which of them it is, extra shots and fans. true = the attack has gone off as a fan, so the ordinary shot stays away (if it is out already, it is taken back). */
export function attack(w: World, x: HeroX, a: Attack): boolean {
  const h = x.h, m = x.m, K = kit(x), X = mine(x), was = X.now, tagged = K.tags; if (tagged) { const el = K.tip || (m.borrow ? X.near : 0); X.now = { n: a.n, left: HOW.marks, hits: 0, el: el && a.n % K.every === 0 ? el : 0, familiar: false }; claim(w, x, was); }
  if (h.hero === 'saga') { splinters(w, x, a); return false; } if (OWN.includes(h.hero) && HERO_SIM[h.hero].basic) return false;
  const more = (mul: number, spread: number, quiet: boolean, at?: Mob): void => { const s = loose(w, x, a, mul, spread, quiet, at ?? a.target); if (tagged) TAGS.set(s, X.now); };
  let fan = false; if (m.volleyEvery > 0 && a.n % m.volleyEvery === 0) { fan = true; let out = false; for (let i = w.shots.length - 1; i >= 0; i--) { const s = w.shots[i]; if (s.hero === x && still(s) && s.ttl > 0 && s.p.kind === HEROES[h.hero].arrow) { s.ttl = -99; out = true; break; } } for (let i = 0; i < m.volleyN; i++) more(m.volleyMul, (i - (m.volleyN - 1) / 2) * HOW.fan, out || i > 0); }
  if (m.split > 0) { const others = nearest(w, h.x, h.z, h.range, Q.heroes).filter((q) => q !== a.target && !(q.e.flags & EF.HIDDEN)); for (let i = 0; i < m.split; i++) if (others[i]) more(m.splitMul, 0, true, others[i]); else more(m.splitMul, (i % 2 ? -1 : 1) * 0.12, true); }
  return fan;
}
/** It has only just left the hand. */
const still = (s: Shot): boolean => s.p.x === s.p.px && s.p.z === s.p.pz;
/** Every shot of this Warden that belongs to nothing yet: to the attack of this moment if it has not moved, else to the one before. */
function claim(w: World, x: HeroX, before: Tag): void { const X = mine(x); for (let i = w.shots.length - 1; i >= 0; i--) { const s = w.shots[i]; if (s.hero !== x) continue; if (TAGS.has(s)) return; TAGS.set(s, still(s) ? X.now : before); } }
/** The little light fights along, at the strongest one is not looking at. Every tick, also between two attacks. */
export function crane(w: World, x: HeroX, best: Mob | null, _near: number, _rate: number): void {
  const h = x.h, m = x.m; if (x.crane > 0) x.crane -= TICK; if (m.crane <= 0 || x.crane > 0) return; let c: Mob | null = null, cv = -1; for (const q of w.spot(h.x, h.z, m.craneRange, Q.heroes)) { const v = q.e.hp + q.e.shield + (q.boss ? 1e9 : 0); if (q !== best && (v > cv || (v === cv && c && q.e.id < c.e.id))) { cv = v; c = q; } } c ??= best; if (!c) return;
  const X = mine(x), K = kit(x), el = K.tip || (m.borrow ? X.near : 0), n = ++X.lights, a = w.time * 2 + h.id; x.crane = Math.max(0, x.crane) + m.cranePeriod / m.crane;
  const s = w.fire('starling', h.id, h.x + Math.sin(a) * 0.9, w.ground(h.x, h.z) + 2.3, h.z + Math.cos(a) * 0.9, c, HOW.familiar, bowDamage(w, x) * m.craneMul, 'needle', { hero: x, ap: m.ap }); TAGS.set(s, { n: 0, left: 1, hits: 0, el: el && n % K.every === 0 ? el : 0, familiar: true });
}
/** What touches: a shot, or a blade that only says whether it was a telling blow. */
export type Touch = Pick<Shot, 'burn'> & { p: { crit: boolean } };
/** Every hit of the weapon, before it hurts. Returns the damage. */
export function hit(w: World, x: HeroX, m: Mob, dmg: number, s: Touch): number {
  const h = x.h, k = x.m, K = kit(x), X = mine(x), by = h.id, t = w.time, B = bowDamage(w, x), V = CHARMS, crit = s.p.crit; let G = X.now; if (K.tags && 'src' in s) { const q = TAGS.get(s as Shot); if (q) G = q; else TAGS.set(s as Shot, G); } const first = G.hits++ === 0;
  if (k.spotter > 0) { X.last = m; X.lastT = t; } if (K.luck) onMob(m).weaponT = t;
  // how much harder
  if (k.first > 0) { const bit = 1 << by; if (!(m.met & bit)) { m.met |= bit; dmg *= 1 + k.first; } }
  if (k.farPer > 0 || k.close > 0) { const d = Math.sqrt(d2(m.e, h.x, h.z)); if (k.farPer > 0) dmg *= 1 + Math.min(k.farCap, k.farPer * Math.max(0, d - k.farFrom)); if (k.close > 0 && d <= k.closeR) dmg *= 1 + k.close; }
  if (k.sky > 0 && m.air) { dmg *= 1 + k.sky; if (!m.boss && X.skyT <= t && bringDown(w, m, k.skyT)) X.skyT = t + k.skyIcd; }
  if (k.borrow && K.tip) dmg *= 1 + PERKS.bow6.v.dmg; if (k.chop > 0 && h.hero !== 'saga' && G.n > 0 && G.n % 3 === 0) dmg *= 1 + k.chop;
  if (k.stubborn > 0 && first && G.n > 0) { if (X.on !== m.e.id) { X.on = m.e.id; X.hits = 0; } dmg *= 1 + Math.min(k.stubbornCap, k.stubborn * X.hits++); }
  // what it leaves behind
  if (k.chill < 1) w.slow(m, k.chill, k.chillT); if (s.burn > 0) w.burn(m, s.burn * (B / HEROES[h.hero].dmg), k.burnT, by); if (crit && k.ripe > 0) renew(m, k.ripe);
  if (G.el > 0 && G.left > 0) {
    if (G.el === WINDS) G.el = 1 + (X.winds++ & 3); const el = G.el; G.left--; mark(w, m, el, by, null);
    if (K.tip === FIRE) { const T = V.sulphurtip.v, lit = onMob(m), dps = T.burn * heroGrowth(w.state.level, w.state.wave, w.state.waves) * x.mul; if (lit.lit > t && m.burnT > t) { m.burn = Math.max(m.burn, dps); m.burnT = Math.max(m.burnT, t + T.dur); } else w.burn(m, dps, T.dur, by); lit.lit = t + T.dur; }
    if (K.tip === STORM && G.left === HOW.marks - 1 && !G.familiar) { const T = V.stormtip.v, at = nearest(w, m.e.x, m.e.z, T.r, Q.yours).find((q) => q !== m), d = dmg * T.mul; if (at) w.after(0, () => as(w, 0, () => { if (at.dead) return; w.emit({ e: 'chain', pts: [[m.e.x, m.y, m.e.z], [at.e.x, at.y, at.e.z]], tower: 0 }); w.damage(at, d, 'spark', by, k.ap); })); }
  }
  if (k.freeze > 0 && crit && m.chillImm < t) { m.chillImm = t + k.freezeIcd; if (!m.boss) w.stun(m, k.freeze, 'freeze'); mark(w, m, FROST, by, null); }
  if (x.charged) { x.charged = false; w.after(0, () => as(w, STORM, () => { const l = nearest(w, m.e.x, m.e.z, SOCKS, Q.yours).slice(0, k.socksN); if (!l.length) return; w.emit({ e: 'chain', pts: [[h.x, w.ground(h.x, h.z) + 1.2, h.z], ...l.map((q): [number, number, number] => [q.e.x, q.y, q.e.z])], tower: 0 }); for (const q of l) w.damage(q, B * k.socksMul, 'spark', by, 5); })); }
  if (k.execute > 0 && !m.boss && !m.dead && m.e.hp / m.e.maxHp < k.execute * (m.elite ? V.pinningneedle.v.elite / V.pinningneedle.v.hp : 1)) { w.extra(V.pinningneedle.v.coin, m.e.x, m.e.z); w.emit({ e: 'charmfx', by, id: 'pinningneedle', x: m.e.x, z: m.e.z, r: 0.5 }); as(w, 0, () => w.mute(() => w.damage(m, (m.e.hp + m.e.shield + 1) * 4, 'blade', by, 99, crit))); }
  return dmg;
}
/** Whoever hurts somebody, with whatever: how much harder that is, and whose cast it was. `crit`: a telling blow. */
export function pairs(w: World, m: Mob, amt: number, _src: HitSrc, by: number, crit = false): number {
  const g = w.deal.great; if (g) { const x = warden(w, by); if (x) { const K = kit(x); if (K.casts) { const A = ACTS.get(g); if (A) { A.met = true; const q = onMob(m); q.act = A; q.actT = w.time; } } if (x.m.spotter > 0) { const X = mine(x); X.last = m; X.lastT = w.time; } if (crit && x.m.ripe > 0) renew(m, x.m.ripe); } }
  if (by >= 100) amt *= noted(w, m); return m.crackT > w.time ? amt * w.team.react.crackMul : amt;
}
/** Nothing of today makes a tower go through armour by itself. */
export const bare = (_w: World, _m: Mob, _src: HitSrc): boolean => false;
/** Ylva and her wolf on the same one within two seconds (packhunt): × what this blow does. `her`: it is she who strikes. For heroes/ylva.ts. */
export function pack(w: World, x: HeroX, m: Mob, her: boolean): number { const k = x.m; if (!(k.packhunt > 0)) return 1; const q = onMob(m), t = w.time; if (her) q.her = t; else q.wolf = t; return q.her + k.packhuntT >= t && q.wolf + k.packhuntT >= t ? 1 + k.packhunt : 1; }

// ---------- towers and soldiers ----------
const drilled = { dmg: 1, less: 1 };
const inBand = (x: HeroX, p: { x: number; z: number }): boolean => x.m.foreman > 0 && x.h.state === 'alive' && d2(p, x.h.x, x.h.z) < x.m.foremanR ** 2;
/** Soldiers: × their damage, × what they take. Battle Hymn for those whose hall hears a song, a Warden beside them, and Defiance. The answer is used at once and not kept. */
export function drill(w: World, s: SoldierX): { dmg: number; less: number } {
  const T = w.team, src = s.src, song = T.parade > 0 && !!src && 'tuned' in src && src.tuned; let band = 0; for (const x of w.heroes) if (x.m.foreman > band && inBand(x, s.s) && !(src && 't' in src && inBand(x, src.t))) band = x.m.foreman;   // whose hall stands beside the Warden too is quicker already
  drilled.dmg = (song ? 1 + T.parade : 1) * (1 + band) * (defiant(w) ? 1 + T.lasthope : 1); drilled.less = song ? 1 - T.paradeLess : 1; return drilled;
}
/** The Hearth has less than half of what it could have. */
const defiant = (w: World): boolean => w.team.lasthope > 0 && w.state.lampHp < w.state.lampMaxHp * 0.5;
/** Once a tick, before the towers work: what Wardens and the Hearth give to all of them, and everything here that has a clock of its own. */
export function bands(w: World): void {
  const s = w.state, T = w.team, t = w.time, M = mem(w), hope = defiant(w);
  for (const x of w.towers) {
    let k = 0; for (const h of w.heroes) if (h.m.foreman > k && inBand(h, x.t)) k = h.m.foreman; x.rate += k; if (hope) { const H = x.hard; if (!H || H.t <= t || H.k < T.lasthope) x.hard = { k: T.lasthope, t: t + TICK * 1.5 }; else if (H.k === T.lasthope) H.t = Math.max(H.t, t + TICK * 1.5); }
    const J = stuck(x), jam = !!x.t.jam; if (J.jam && !jam) { let by: HeroX | null = null; for (const h of w.heroes) if (h.m.safe > 0 && h.h.state === 'alive' && d2(x.t, h.h.x, h.h.z) < HOW.free ** 2) by = h; if (by) x.free = Math.max(x.free, t + by.m.safe); } J.jam = jam;
  }
  for (const x of w.heroes) { if (hope) x.aura += T.lasthope; if (x.m.borrow) { const X = mine(x); if (X.nearT <= t) { X.nearT = t + HOW.near; X.near = borrowed(w, x.h); } } }
  if (T.glow > 0 && !s.lamp.level && s.phase === 'wave' && s.tick % 6 === 0) for (const m of w.query(w.lampX, w.lampZ, T.glow, Q.zones)) { m.dazzleT = t + 0.3; w.slow(m, 1 - T.glowSlow, 0.3); }
  if (M.clouds.length) mist(w, M.clouds); if (T.starN > 0 && M.fallen >= T.starN && star(w)) M.fallen -= T.starN;
}
/** What the nearest tower that carries anything would lend (star bow6). */
function borrowed(w: World, h: Hero): number { let el = 0, bd = PERKS.bow6.v.r ** 2; for (const q of w.state.towers) { const e = q.lent || elCode(elementOf(q)), d = d2(q, h.x, h.z); if (e && d < bd) { bd = d; el = e; } } return el; }
/** Follow My Lead: whom a Warden with that card has hit last, if it is among these, and how much harder it is hit. x: the tower that asks; it has to stand near them. */
export function followed(w: World, near: readonly Mob[], x?: TowerX): { m: Mob; k: number } | null {
  let b: HeroX | null = null, bt = w.time - HOW.follow; for (const h of w.heroes) if (h.m.spotter > 0 && h.h.state === 'alive' && (!x || d2(x.t, h.h.x, h.h.z) < h.m.spotterR ** 2)) { const X = mine(h); if (X.last && X.lastT > bt && !X.last.dead && near.includes(X.last)) { b = h; bt = X.lastT; } } return b ? { m: mine(b).last!, k: b.m.spotter } : null;
}
/** A new tower stands: at which level. Takes the free one and one of those that come improved off its owner. */
export function order(_w: World, x: HeroX, _tower: TowerId): 1 | 2 { const h = x.h; h.free0 = false; if (h.ready <= 0) return 1; h.ready--; return 2; }
/** A tower works faster until then; the larger hurry counts. */
export function hurry(w: World, t: TowerX, k: number, until: number): void { t.key = Math.max(t.keyT > w.time ? t.key : 0, k); t.keyT = Math.max(t.keyT, until); }

// ---------- abilities ----------
/** Just before it goes off. Opening Move is for damage alone: whoever lets something stay as long as `c.mul` says must leave this out of it (c.echo ? x.m.echo : 1). */
export function cast(w: World, x: HeroX, c: Cast): void {
  const X = mine(x), K = kit(x), t = w.time; if (K.casts && w.deal.great) ACTS.set(w.deal.great, { x, slot: c.slot, met: false, kills: 0 }); if (!K.opening || c.slot === 'r') return;
  const more = c.again || c.echo; if (more ? X.openSlot !== c.slot || t - X.openT > 12 : X.opened || w.state.phase !== 'wave') return; if (!more) { X.opened = true; X.openSlot = c.slot; X.openT = t; X.late = false; } c.B *= 1 + CHARMS.opening.v.dmg; c.mul *= 1 + CHARMS.opening.v.dmg;
}
/** It has gone off. met: somebody or something was there. */
export function castEnd(w: World, x: HeroX, c: Cast, met: boolean): void {
  const h = x.h, m = x.m, X = mine(x), K = kit(x), t = w.time, slot = c.slot, rest = c.ab.lasts ? c.n(c.ab.lasts) * (1 + c.v(c.ab.lasts)) : 0; if (c.echo || c.again) return;
  if (slot === 'r') { if (K.overflow) for (const k of QUICK) if (h[`${k}R`] > 0) { sooner(x, k, 999); const most = maxCharges(x, k); if (most > 1) h[`${k}N`] = h[`${k}Cd`] > 1e-3 ? most - 1 : most; } return; }
  if (K.opening && X.openT === t && X.openSlot === slot) { const k = `${slot}Cd` as const, n = `${slot}N` as const, most = maxCharges(x, slot); if (most > 1) { h[n] = Math.min(most, h[n] + 1); if (h[n] === most) h[k] = 0; } else if (h[k] > 0) setRest(x, slot, Math.max(HOW.ready, rest)); else X.late = true; }
  if (K.combo) { const U = X.used; U[QUICK.indexOf(slot)] = t; if (Math.min(U[0], U[1], U[2]) >= t - CHARMS.combo.v.t) { for (const k of QUICK) sooner(x, k, CHARMS.combo.v.s); U.fill(-99); w.emit({ e: 'charmfx', by: h.id, id: 'combo', x: h.x, z: h.z, r: 1.5 }); } }
  if (m.key > 0 && slot === 'b') { for (const q of w.towers) if (d2(q.t, h.x, h.z) < m.keyR ** 2) { if (q.t.jam) releaseTower(w, q); q.free = Math.max(q.free, t + m.keyT); } w.emit({ e: 'charmfx', by: h.id, id: 'masterkey', x: h.x, z: h.z, r: m.keyR }); }
  if (m.miss < 1 && !met && !c.mark && !forFriends(x, c)) { const A = w.deal.great && ACTS.get(w.deal.great); if (A) w.after(HOW.after, () => { if (!A.met) sooner(x, slot, h[`${slot}CdMax`] * (1 - m.miss)); }); }
}
/** It is meant for a tower or a Warden, or for nobody at all: nothing to miss. */
const forFriends = (x: HeroX, c: Cast): boolean => { const S = shapeOf(c.ab.id, formOf(x, c.slot), c.rank); return S.shape === 'tower' || S.shape === 'global' || (S.auto === 'self' && !c.ab.n.mul); };

// ---------- the Warden ----------
export function dash(w: World, x: HeroX, at: 'go' | 'end'): void {
  const X = mine(x), h = x.h, m = x.m; if (at === 'go') { X.met.length = 0; X.dashing = true; if (m.lavender > 0) { const cloud: Cloud = { x, dps: (bowDamage(w, x) * m.lavender) / m.lavenderT, pools: [], marked: new Map() }; mem(w).clouds.push(cloud); X.trail = { x: h.x, z: h.z, cloud }; pool(w, x, X.trail); } return; }
  x.dashEnd = w.time; past(w, x); X.dashing = false; if (X.trail) { if (d2(X.trail, h.x, h.z) > 0.6) pool(w, x, X.trail); X.trail = null; }
}
/** Close Shave: whoever one dashes past makes the abilities ready sooner. */
function past(w: World, x: HeroX): void {
  const h = x.h, m = x.m, X = mine(x); if (!(m.shave > 0) || X.met.length >= m.shaveN) return; for (const q of w.query((h.x + h.px) / 2, (h.z + h.pz) / 2, PERKS.wolf5.v.r + Math.hypot(h.x - h.px, h.z - h.pz) / 2, Q.heroes)) { if (X.met.length >= m.shaveN) return; if (X.met.includes(q.e.id)) continue; X.met.push(q.e.id); for (const k of QUICK) sooner(x, k, m.shave); }
}
/** One more pool of mist where they are now. */
function pool(w: World, x: HeroX, T: { x: number; z: number; cloud: Cloud }): void { const h = x.h, m = x.m; T.x = h.x; T.z = h.z; T.cloud.pools.push({ x: h.x, z: h.z, until: w.time + m.lavenderT }); w.addZone('mist', h.x, h.z, m.lavenderR, m.lavenderT, h.id, { src: 'smoke' }); }
/** Goes through armour; the mark comes on entering, and again every two seconds. */
function mist(w: World, all: Cloud[]): void {
  const t = w.time; if (w.state.tick % Math.round(HOW.mist / TICK)) return; let old = false; for (const C of all) {
    let n = 0; for (const p of C.pools) if (p.until > t) n++; if (!n) { if (C.pools.length) old = true; continue; } const by = C.x.h.id, r = C.x.m.lavenderR, done: Mob[] = [];
    for (const p of C.pools) if (p.until > t) for (const m of w.query(p.x, p.z, r, Q.zones)) if (!done.includes(m)) done.push(m);
    as(w, WILD, () => w.mute(() => { for (const m of done) { if ((C.marked.get(m.e.id) ?? -1) <= t) { C.marked.set(m.e.id, t + HOW.again); mark(w, m, WILD, by, null); } w.damage(m, C.dps * HOW.mist, 'smoke', by, 0, false, true); } }));
  } if (old) mem(w).clouds = all.filter((C) => C.pools.some((p) => p.until > t));
}
/** Every tick, after the hero has walked and poured. */
export function step(w: World, x: HeroX): void {
  const h = x.h, m = x.m, X = mine(x), K = kit(x); mem(w).gold = w.state.gold; if (h.state !== 'alive') return; if (K.tags && w.shots.length) claim(w, x, X.now);
  if (X.late && X.openSlot && X.openSlot !== 'r' && h[`${X.openSlot}Cd`] > 0) { X.late = false; setRest(x, X.openSlot, HOW.ready); }   // its rest begins only when it has burnt out
  if (m.socks > 0) { const moved = Math.hypot(h.x - h.px, h.z - h.pz); if (moved > 0) { x.walked += moved; if (x.walked >= m.socks) { x.walked = 0; x.charged = true; } } }
  if (m.fullDraw > 0 && h.stillT >= m.fullDraw) x.bigReady = true; if (X.dashing) { past(w, x); if (X.trail && d2(X.trail, h.x, h.z) >= 4) pool(w, x, X.trail); }
}
/** Coins as ammunition: one blow shared by three sparks. */
export function coin(w: World, x: HeroX, _value: number): void {
  const h = x.h, m = x.m, X = mine(x), n = CHARMS.hotpennies.v.n; if (m.pennies <= 0) return; if (w.time >= X.coinT) { X.coinT = w.time + 1; X.coins = 0; } if (X.coins >= HOW.sparks) return; const l = nearest(w, h.x, h.z, m.penniesR, Q.heroes); if (!l.length) return; X.coins++;
  as(w, FIRE, () => { for (let i = 0; i < Math.min(l.length, n); i++) w.fire('spark', h.id, h.x, w.ground(h.x, h.z) + 1, h.z, l[i], 24, (bowDamage(w, x) * m.pennies) / n, 'fire', { ap: 3, quiet: i > 0 }); });
}

// ---------- somebody falls, a wave ends ----------
/** × what this one pays. No card changes it any more. */
export const toll = (_w: World, _m: Mob): number => 1;
/** Second Wind starts over with every kill. */
export function streak(w: World, by: number): void { const h = warden(w, by); if (h && h.m.afterDash > 0 && h.dashEnd + h.m.afterDashT > w.time) h.dashEnd = w.time; }
/** It is down and has paid. */
export function kill(w: World, by: number, m: Mob): void {
  const T = w.team, t = w.time, e = m.e, x = warden(w, by); if (T.gild > 0 && w.rng.chance(T.gild)) w.pickup('bigcoin', e.x, e.z, T.gildValue, 0.6);
  if (T.finders > 0 && m.bag > 0) w.dropCoins(e.x, e.z, T.finders); if (T.starN > 0) mem(w).fallen += stray(m) ? 0.5 : 1;
  if (x && kit(x).luck) { const q = onMob(m), A = w.deal.great ? ACTS.get(w.deal.great) : q.act && q.act.x === x && q.actT + HOW.burns >= t && q.weaponT < t ? q.act : undefined; if (A && A.x === x && A.slot !== 'r' && A.kills < CHARMS.huntluck.v.n) { A.kills++; sooner(x, A.slot, CHARMS.huntluck.v.s); } }
  const o = e.mark === WILD && m.markT > t ? warden(w, m.markBy) : undefined; if (o && o.h.charms.includes('thorntip')) { const V = CHARMS.thorntip.v, d = bowDamage(w, o) * V.mul, y = m.y; w.after(0, () => as(w, 0, () => { for (const q of nearest(w, e.x, e.z, V.r, Q.yours).filter((q) => q !== m).slice(0, V.n)) w.fire('thorn', o.h.id, e.x, y, e.z, q, HOW.thorn, d, 'thorn', { quiet: true }); })); }
}
/** Something has reacted. What cards change about that, elements.ts works out with the numbers of TeamMods.react. */
export function reaction(_w: World, _k: number, _m: Mob, _by: number): void { /* nothing else yet */ }
/** Starfall: where they will stand thickest in a moment. Light, without a mark. false = nobody is there. */
function star(w: World): boolean {
  const T = w.team, by = w.heroes.find((h) => h.h.state !== 'gone' && h.h.charms.includes('starfall')); if (!by) return false; const l = w.mobs.filter((m) => !m.dead && !w.safe(m) && m.burrow <= 0), at = l.map((m) => w.predict(m, HOW.boom)), r2 = T.starR ** 2; let b = -1, bn = 0; at.forEach((p, i) => { let n = l[i].boss ? 3 : 0; for (const q of at) if (d2(q, p.x, p.z) < r2) n++; if (n > bn) { bn = n; b = i; } }); if (b < 0) return false;
  const { x, z } = at[b]; w.emit({ e: 'tell', id: 0, x, z, r: T.starR, dir: 0, len: 0, dur: HOW.boom, towers: [] }); as(w, 0, () => w.after(HOW.boom, () => { w.emit({ e: 'charmfx', by: by.h.id, id: 'starfall', x, z, r: T.starR }); w.mute(() => w.blast(x, z, T.starR, bowDamage(w, by) * T.starMul, 'beam', by.h.id, { flat: true })); })); return true;
}
/** Somebody bites the Hearth, and it bites back (star flame5). */
export function bite(w: World, m: Mob | null): void {
  const T = w.team, M = mem(w); if (!m || !(T.wrath > 0) || M.wrathT > w.time) return; M.wrathT = w.time + T.wrathIcd;
  as(w, STORM, () => w.after(0, () => { if (m.dead) return; w.emit({ e: 'chain', pts: [[w.lampX, w.ground(w.lampX, w.lampZ) + 2.2, w.lampZ], [m.e.x, m.y, m.e.z]], tower: 0 }); w.lampDealt += w.damage(m, T.wrath * w.hpMul, 'beam', -1); }));
}
/** The wave is over. */
export function calm(w: World): void { const T = w.team, M = mem(w); mendLamp(w, T.lampHeal); if (T.interest > 0) w.bank(Math.min(T.interestCap, Math.floor(M.gold * T.interest)), w.lampX, w.lampZ, 'bigcoin', -1); }
/** The wave begins. */
export function wave(w: World): void { for (const x of w.heroes) { const X = mine(x); X.opened = X.late = false; X.openSlot = ''; } }

// ---------- the Hearth is fed (star flame6) ----------
/** Coins for the next helping; 0 = nobody here knows how, or there is nothing to mend. */
export const feedPrice = (w: World): number => (w.team.feed && w.state.phase === 'build' && w.state.lampHp > 0 && w.state.lampHp < w.state.lampMaxHp ? PERKS.flame6.v.gold + PERKS.flame6.v.more * mem(w).fed : 0);
/** It has been paid for. */
export function feed(w: World, x: HeroX): void { mem(w).fed++; mendLamp(w, PERKS.flame6.v.hp, x.h.id); w.emit({ e: 'lampmend', by: x.h.id }); }
