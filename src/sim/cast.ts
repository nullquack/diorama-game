/**
 * Casting, the same for every ability of every Warden: may it, where does it land, who is meant, what does it cost, and how long is the rest. What it then does is in sim/heroes/<hero>.ts, and nothing in here knows.
 */
import { abilityOf, HEROES, TALENTS, type AbilityDef } from '@/content/heroes';
import { shapeOf, type ShapeSpec } from '@/content/shapes';
import { nearElement } from '@/content/towers';
import { autoAim, settle } from './aim';
import * as bless from './bless';
import { REACT } from './elements';
import { foesOf, friendsOf, groundOf, towersOf, within } from './foes';
import { HERO_SIM } from './heroes';
import { bowDamage } from './heroes/core';
import { again as pressAgain, landing, landing2, middle, standOf, type Aim, type Landing, type Mark } from './landing';
import { memory } from './memory';
import { castMove, tickAgain } from './move';
import { elCode, SLOTS, type AbilitySlot, type Command, type Form } from './types';
import { Q, TICK, type HeroX, type Mob, type TowerX, type World } from './world';

/** One cast, as the Warden's own file gets it. */
export interface Cast {
  slot: AbilitySlot; ab: AbilityDef; rank: number; /** '' or the id of the form */ form: string;
  l: Landing; l2: Landing | null; /** the point of the hand before it was pulled within reach */ at: Aim; /** the one it takes hold of; of a path the one it was drawn to: hit first and in full if its edge is within `end` + 1.5 of where it ends */ mark: { mob?: Mob; tower?: TowerX; hero?: HeroX } | null;
  /** weapon damage at the cast, × mul */ B: number; /** 1; less for an echo, more for an opening */ mul: number; again: boolean; echo: boolean;
  /** a number of the ability at this rank */ n(key: string): number;
  /** a number of the chosen form, or `or` when it has none */ v(key: string, or?: number): number;
}
/** Nothing shortens a rest under this share of what the ability asks for … */
const LEAST = 0.6;
/** … and what lasts is never there for more than this share of the time. */
const STANDS = 0.75;
/** Pressed so few seconds too early, it goes off all the same, and the next rest is longer by as much. */
export const EARLY = 0.1;
/** Nothing but the early press knows of this: seconds still owed, a b c r. And what the talents say, once, for they never change in a run. */
const mem = memory(() => ({ owed: [0, 0, 0, 0], gifts: null as ReturnType<typeof giftsOf> | null }));
/**
 * How the numbers of a form or a talent reach the rest, for all Wardens alike. Form: `cd` × the rest, `more` seconds on top of it, `charges` more in store, and under the name that `lasts` has (`dur`) the share it stays longer, .5 = half as long again.
 * Talent: the same with its slot in front: `bCd`, `bMore`, `bN`, `bLasts`.
 */
function giftsOf(x: HeroX): { cd: number; more: number; n: number; lasts: number }[] { return SLOTS.map((s) => { const g = { cd: 1, more: 0, n: 0, lasts: 0 }; for (const id of x.talents) { const v = TALENTS[id]?.v; if (!v) continue; g.cd *= v[`${s}Cd`] ?? 1; g.more += v[`${s}More`] ?? 0; g.n += v[`${s}N`] ?? 0; g.lasts += v[`${s}Lasts`] ?? 0; } return g; }); }
const gift = (x: HeroX, slot: AbilitySlot): { cd: number; more: number; n: number; lasts: number } => (mem(x).gifts ??= giftsOf(x))[at(slot)];
const NONE: Readonly<Record<string, number>> = {};
/** The numbers of the form that is in force. */
const formV = (x: HeroX, slot: AbilitySlot): Readonly<Record<string, number>> => { const f = formOf(x, slot); return f ? abilityOf(x.h.hero, slot).forms[f - 1].v : NONE; };
const at = (slot: AbilitySlot): number => SLOTS.indexOf(slot);
export const formOf = (x: HeroX, slot: AbilitySlot): Form => x.h[`${slot}F`] as Form;
/** How many can be in store at once. 1 = an ability that simply rests. */
export const maxCharges = (x: HeroX, slot: AbilitySlot): number => (slot === 'r' ? 1 : (abilityOf(x.h.hero, slot).charges ?? 1) + (formV(x, slot).charges ?? 0) + gift(x, slot).n + (slot === 'a' ? x.m.charges : 0));
export function ready(x: HeroX, slot: AbilitySlot): boolean { const h = x.h; return h[`${slot}R`] > 0 && (slot === 'r' ? h.rCharge >= 1 : maxCharges(x, slot) > 1 ? h[`${slot}N`] > 0 : h[`${slot}Cd`] <= 0); }

/** The rest this ability asks for now, and how much of it no help can take away. */
export function restOf(w: World, x: HeroX, slot: AbilitySlot): { rest: number; least: number } {
  const ab = abilityOf(x.h.hero, slot), i = Math.max(0, x.h[`${slot}R`] - 1), v = formV(x, slot), g = gift(x, slot), cd = ab.cd[i];
  const least = Math.max(LEAST * cd, ab.lasts ? (ab.n[ab.lasts]?.[i] ?? 0) * (1 + (v[ab.lasts] ?? 0) + g.lasts) / STANDS : 0); return { rest: Math.max(cd * x.m.q * (slot === 'a' ? x.m.a : 1) * w.mut.cd * (v.cd ?? 1) * g.cd + (v.more ?? 0) + g.more, least), least };
}
/** The rest begins. cast.ts does it by itself unless the Warden's file has answered 'later'. */
export function startCd(w: World, x: HeroX, slot: AbilitySlot): void { if (slot === 'r') return; const r = restOf(w, x, slot), i = at(slot), M = mem(x); setRest(x, slot, r.rest + M.owed[i]); M.owed[i] = 0; x.least[i] = r.least; }
/** So many seconds of rest and not one more: for an ability whose own form has other times. */
export function setRest(x: HeroX, slot: AbilitySlot, sec: number): void { if (slot === 'r') return; x.h[`${slot}Cd`] = x.h[`${slot}CdMax`] = sec; x.least[at(slot)] = Math.min(x.least[at(slot)], sec); }
/** With more than one in store the dial has to run out by itself, or tickCasts never sees it end and the one it was for is lost: a hair of it is left. */
const hair = (x: HeroX, slot: 'a' | 'b' | 'c'): number => (x.h[`${slot}Cd`] > 0 && maxCharges(x, slot) > 1 ? 1e-4 : 0);
/** Somebody or something else shortens the rest: wells, cards, stars, a friend. Never under HeroX.least. */
export function hurry(x: HeroX, slot: AbilitySlot, sec: number): void { if (slot === 'r') return; const k = `${slot}Cd` as const; x.h[k] = Math.min(x.h[k], Math.max(x.least[at(slot)], hair(x, slot), x.h[k] - sec)); }
/** Only what the ability's own card, form or talent gives back: goes under the floor, and takes the floor down with it. */
export function refund(x: HeroX, slot: AbilitySlot, sec: number): void { if (slot === 'r') return; const k = `${slot}Cd` as const, i = at(slot); x.h[k] = Math.max(hair(x, slot), x.h[k] - sec); x.least[i] = Math.max(0, x.least[i] - sec); }
/** It may be pressed once more within so many seconds: for the hammer, the copy, the dragon. Of a ride this is its length as well: when the time is up she comes down by herself (move.ts, tickAgain), here and on the guest's side in the same tick. */
export function window(x: HeroX, slot: AbilitySlot, sec: number, px: number, pz: number): void { const h = x.h; h.again = sec > 0 ? 1 + at(slot) : 0; h.againT = Math.max(0, sec); h.againX = px; h.againZ = pz; }
/** Every tick: the dials, the charges, the windows. */
export function tickCasts(w: World, x: HeroX): void {
  const h = x.h; for (let i = 0; i < 3; i++) {
    const slot = SLOTS[i] as 'a' | 'b' | 'c', k = `${slot}Cd` as const; if (x.least[i] > 0) x.least[i] = Math.max(0, x.least[i] - TICK); const was = h[k]; if (was > 0) h[k] = Math.max(0, was - TICK);
    const most = h[`${slot}R`] > 0 ? maxCharges(x, slot) : 1, n = `${slot}N` as const; if (most > 1) { if (h[n] < most && h[k] <= 0) { if (was > 0) h[n]++; if (h[n] < most) startCd(w, x, slot); } } else if (h[n]) h[n] = 0;
  }
  tickAgain(h);
  if (h.state === 'alive' && w.state.phase === 'wave') h.rCharge = Math.min(x.m.rMax, h.rCharge + (TICK / abilityOf(h.hero, 'r').cd[Math.max(0, h.rR - 1)]) * x.m.ult);
}

/** Where it went in round three: where the densest group within reach will be in a moment, her own target a little sooner than others, or straight ahead. Still so for whoever has no hand at all (MoveInput.atk was never sent: old bots, tests), or tests/golden would go another way. */
const AUTO = 12;
function crowd(w: World, x: HeroX): Aim {
  const h = x.h, list = w.spot(h.x, h.z, AUTO, Q.heroes); let b: Mob | null = null, bs = -1; for (const m of list) { let v = m.boss ? 5 : m.elite ? 2 : 1; for (const o of list) if (o !== m && (o.e.x - m.e.x) ** 2 + (o.e.z - m.e.z) ** 2 < 10) v += 1; if (m.e.id === h.targetId) v += 0.5; if (v > bs) { bs = v; b = m; } }
  return b ? w.predict(b, 0.5) : { x: h.x + Math.sin(h.dir) * 6, z: h.z + Math.cos(h.dir) * 6 };
}
/** What somebody has pointed at, or the place the game chooses. */
function place(w: World, x: HeroX, S: ShapeSpec, slot: AbilitySlot): Aim { return x.input?.atk === undefined && S.auto !== 'tower' && S.auto !== 'away' && S.auto !== 'flyer' ? crowd(w, x) : autoAim(foesOf(w.state, w.def, S.delay), towersOf(w.state), groundOf(w.def, w.state.towers), x.h, slot); }
/** Whom it takes hold of: the one that was named, if it lives and is about where it was seen and within reach, else whoever settle() finds. A path whose end was drawn goes exactly there; the name only says who is meant to be hit. */
function whom(w: World, x: HeroX, S: ShapeSpec, p: Aim, id: number, hand: boolean): Mark | null {
  const h = x.h, from = standOf(S, h), path = S.shape === 'path', near = (q: Aim): boolean => (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < 16 && (path || (q.x - from.x) ** 2 + (q.z - from.z) ** 2 < (S.reach + 2) ** 2); if (S.shape !== 'unit' && S.shape !== 'tower' && !path) return null;
  if (id > 0 && S.shape !== 'tower') { const m = w.byId.get(id); if (m && !m.dead && !w.safe(m) && m.burrow <= 0 && near(m.e)) return path && hand ? { id, x: p.x, z: p.z } : { id, x: m.e.x, z: m.e.z }; }
  if (path && hand) return { id: 0, x: p.x, z: p.z }; if (path && !S.snap) return null;
  if (S.shape === 'tower' && id) { if (id > 0) { const t = w.state.towers.find((q) => q.id === id); if (t && near(t)) return { id, x: t.x, z: t.z }; } else { const o = w.state.heroes[-1 - id]; if (S.ally && o && o !== h && o.state === 'alive' && near(o)) return { id, x: o.x, z: o.z }; } }
  const k = settle(S, from, p, S.shape === 'tower' ? [] : foesOf(w.state, w.def, S.delay), S.shape === 'tower' ? towersOf(w.state) : [], S.ally ? friendsOf(w.state, h.id) : []), m = k && S.shape === 'unit' ? w.byId.get(k.id) : null; return m ? { id: k!.id, x: m.e.x, z: m.e.z } : k;
}
const denied = (w: World, x: HeroX, why: 'cooldown' | 'target' | 'locked'): void => w.emit({ e: 'denied', by: x.h.id, why });
/** Is it only a breath too early? */
const soon = (x: HeroX, slot: AbilitySlot): boolean => (slot === 'r' ? x.h.rCharge >= 1 - (EARLY * x.m.ult) / abilityOf(x.h.hero, 'r').cd[Math.max(0, x.h.rR - 1)] : x.h[`${slot}Cd`] <= EARLY + 1e-6);
/** Then the dial is taken as run out, and what was left of it is added to the next one. */
function owe(x: HeroX, slot: AbilitySlot): void { const h = x.h; if (slot === 'r') { h.rCharge = 1; return; } const k = `${slot}Cd` as const; mem(x).owed[at(slot)] += h[k]; h[k] = 0; if (maxCharges(x, slot) > 1) h[`${slot}N`]++; }
export function castCommand(w: World, x: HeroX, c: Command & { t: 'cast' }): void {
  const h = x.h, slot = c.slot, S = HERO_SIM[h.hero]; if (h.state !== 'alive') return; const again = h.again === 1 + at(slot) && !!S.again;
  if (h[`${slot}R`] <= 0 || !S.cast[slot]) { denied(w, x, 'locked'); return; } const ok = again || ready(x, slot); if (!ok && !soon(x, slot)) { denied(w, x, 'cooldown'); return; }
  const spec = shapeOf(abilityOf(h.hero, slot).id, formOf(x, slot), h[`${slot}R`]), hand = c.x !== undefined && c.z !== undefined && Number.isFinite(c.x + c.z), p: Aim = hand ? { x: c.x!, z: c.z! } : place(w, x, spec, slot), mark = again ? null : whom(w, x, spec, p, c.id ?? 0, hand);
  if (!again && !mark && (spec.shape === 'unit' || spec.shape === 'tower')) { denied(w, x, 'target'); return; } if (!ok) owe(x, slot);
  const l = go(w, x, slot, spec, p, mark, 1, again, hand, false, null);
  if (!again && x.m.echo > 0 && slot === HEROES[h.hero].echo) w.after(x.m.echoDelay, () => {
    if (h.state !== 'alive' || h[`${slot}R`] <= 0) return; const old = !hand && x.input?.atk === undefined, q = old ? place(w, x, spec, slot) : p, k = whom(w, x, spec, q, mark?.id ?? 0, hand); if (!k && (spec.shape === 'unit' || spec.shape === 'tower')) return;
    go(w, x, slot, spec, q, k, x.m.echo, false, hand, true, old ? null : l); w.emit({ e: 'charmfx', by: h.id, id: 'echo', x: h.x, z: h.z, r: 1.5 });
  });
}
/** Lets it go off. An echo comes in the place of the first (`was`) and carries nobody; only where there is no hand at all it chooses anew and carries those who leap, as in round three. */
function go(w: World, x: HeroX, slot: AbilitySlot, spec: ShapeSpec, p: Aim, mark: Mark | null, mul: number, again: boolean, hand: boolean, echo: boolean, was: Landing | null): Landing {
  const h = x.h, S = HERO_SIM[h.hero], ab = abilityOf(h.hero, slot), rank = h[`${slot}R`], form = formOf(x, slot), F = form ? ab.forms[form - 1] : null, G = groundOf(w.def, w.state.towers), from = standOf(spec, h);
  // a place the game has chosen right at her feet still has a direction
  const me = hand ? h : { hero: h.hero, x: h.x, z: h.z, aim: Math.atan2(p.x - from.x, p.z - from.z), petX: h.petX, petZ: h.petZ };
  const l = again ? pressAgain(G, h, slot, form, rank, p) : was && (spec.shape === 'path' || spec.shape === 'place' || spec.shape === 'cross') ? was : landing(G, me, slot, form, rank, p, mark), el = F?.element ?? ab.element;
  const owed = mem(x).owed[at(slot)]; if (!echo && !again) { if (slot === 'r') h.rCharge = Math.max(0, h.rCharge - 1); else { const n = `${slot}N` as const, many = maxCharges(x, slot) > 1; if (many) h[n]--; if (!many || h[`${slot}Cd`] <= 0) startCd(w, x, slot); h.rCharge = Math.min(x.m.rMax, h.rCharge + 0.02); } x.casts[at(slot)]++; }
  const cast: Cast = {
    slot, ab, rank, form: F?.id ?? '', l, l2: landing2(l, spec), at: p, mark: mark && mark.id ? { mob: mark.id > 0 && spec.shape !== 'tower' ? w.byId.get(mark.id) : undefined, tower: mark.id > 0 && spec.shape === 'tower' ? w.towers.find((t) => t.t.id === mark.id) : undefined, hero: mark.id < 0 ? w.heroes[-1 - mark.id] : undefined } : null,
    B: bowDamage(w, x) * mul, mul, again, echo, n: (k) => ab.n[k]?.[rank - 1] ?? 0, v: (k, or = 0) => F?.v[k] ?? or,
  };
  w.with({ el: el === 'near' ? nearElement(w.state, h.x, h.z) : el ? elCode(el) : 0, great: { left: REACT.great } }, () => {
    const t = middle(l), dir = l.shape === 'path' ? l.pd : l.dir; if (slot !== 'r' && !echo) { h.aim = dir; if (!HEROES[h.hero].melee) h.shotT = w.time; } w.emit({ e: 'cast', by: h.id, hero: h.hero, slot, rank, form, x: h.x, z: h.z, tx: t.x, tz: t.z, dir, again }); bless.cast(w, x, cast);
    if (!was) castMove(h, l, ab, rank, form, again); const met = within(w, l, spec).length > 0;
    if (again) { h.again = 0; h.againT = 0; S.again!(w, x, cast); } else if (S.cast[slot]!(w, x, cast) === 'later' && !echo && slot !== 'r') { setRest(x, slot, 0); mem(x).owed[at(slot)] = owed; }
    bless.castEnd(w, x, cast, met);
  }); return l;
}
