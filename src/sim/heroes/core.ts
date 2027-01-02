/** What every Warden has: how hard the weapon hits, how fast, what it carries, and the clock that runs beside it. Nothing can hurt a Warden. Walking is in move.ts, the attack in basic.ts. */
import { heroGrowth } from '@/content/growth';
import { DASH, HEROES, TALENTS } from '@/content/heroes';
import { tickCasts } from '../cast';
import { memory } from '../memory';
import type { HeroMods } from '../mods';
import { rests } from '../move';
import { elCode, HF, type Hero } from '../types';
import { TICK, type HeroX, type World } from '../world';
import { dashOf } from './dash';
import { HERO_SIM } from './index';

export const isNight = (day: number): boolean => day > 0.52 && day < 0.985;
/** Weapon damage of one ordinary attack right now. Everything a Warden does is a multiple of it. */
export function bowDamage(w: World, x: HeroX): number {
  const m = x.m, s = w.state; let k = m.dmg; if (m.collectCap > 0) k += Math.min(m.collectCap, s.gold / m.collectPer / 100);
  return HEROES[x.h.hero].dmg * k * heroGrowth(s.level, s.wave, s.waves) * w.mut.heroDmg * x.mul;
}
/** Code of what the weapon carries, 0 = nothing. */
export const weaponEl = (_w: World, x: HeroX): number => { const e = HEROES[x.h.hero].element; return e ? elCode(e) : 0; };
const byLamp = (w: World, h: Hero, m: HeroMods): boolean => (h.x - w.lampX) ** 2 + (h.z - w.lampZ) ** 2 < m.lampR ** 2;
/** Attacks go this many times as fast as written. */
export function rateOf(w: World, x: HeroX): number {
  const h = x.h, m = x.m, t = w.time; let r = 1 + m.rate + x.aura; if (h.flags & HF.STEADY) r += m.steadyRate; if (m.restless > 0 && h.moving > 0.1) r += m.restless; if (x.hasteT > t) r += x.haste; if (m.afterDash > 0 && x.dashEnd + m.afterDashT > t) r += m.afterDash;
  if (m.lampRate > 0 && byLamp(w, h, m)) r += m.lampRate; return r * x.mechRate * w.mut.heroRate;
}
/** How this one dashes never changes in a run. */
const steps = memory(() => ({ n: 0, k: 1 }));
/** After walking: dials and charge, and what the view and the guest's prediction read. Then the Warden's own. */
export function tickHero(w: World, x: HeroX): void {
  const h = x.h, m = x.m, t = w.time; let f = h.flags & HF.DASHING; tickCasts(w, x);
  const D = steps(x); if (!D.n) { const d = dashOf(h.hero, x.talents); D.n = d.n; D.k = d.cd / DASH.cd; } h.dashCdMax = m.dash * D.k; h.dashN = h.dashCd > 0 ? Math.max(0, D.n - Math.ceil(h.dashCd / rests(h, x.input?.atk !== undefined) - 1e-6)) : D.n;
  h.speed = m.speed * w.mut.heroSpeed; h.range = m.range * (1 - 0.35 * w.state.dim) * (m.lampFar > 0 && byLamp(w, h, m) ? 1 + m.lampFar : 1); h.hold = x.input?.hold ?? 0;
  if (h.state !== 'alive') { h.flags = 0; h.hold = 0; return; } if (x.up > 0) x.up = Math.max(0, x.up - TICK);
  if (m.steadyRate > 0 && h.stillT >= m.steadyT) f |= HF.STEADY; if (x.hasteT > t || x.dashEnd + m.afterDashT > t && m.afterDash > 0) f |= HF.HASTE; if (h.rCharge >= 1) f |= HF.NEAR_FULL_ULT; if (x.input?.atk === 1 || x.input?.atk === 2) f |= HF.AIMING; h.flags = f | (h.flags & HF.POURING);
  HERO_SIM[h.hero].tick?.(w, x);
}
/** The talents a Warden has brought along, and their numbers. */
export const talent = (x: HeroX, id: string): boolean => x.talents.has(id);
export const T = (id: string): Readonly<Record<string, number>> => TALENTS[id]?.v ?? {};
