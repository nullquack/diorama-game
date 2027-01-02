/** How a Warden dashes: how far, how soon again, how many in store, and what the three talents of level 12 make of it (heroes.md 2.8, 4.1). The step itself is in move.ts, what a single Warden does with it in that one's own file. */
import { DASH, HEROES } from '@/content/heroes';
import { shakeLoose } from '../states';
import type { HeroId } from '../types';
import type { HeroX, TowerX, World } from '../world';
import { rateOf, T, talent } from './core';

/** What the Warden and the talents say, before any card. */
export function dashOf(hero: HeroId, talents: ReadonlySet<string> | readonly string[]): { dist: number; cd: number; n: number; over: boolean } {
  const own = HEROES[hero].dash, has = (id: string): boolean => ('has' in talents ? talents.has(id) : talents.includes(id)), two = has('dash12b');
  return { dist: (own?.dist ?? DASH.dist) * (has('dash12a') ? 1 + T('dash12a').dist : 1), cd: (own?.cd ?? DASH.cd) * (two ? 1 + T('dash12b').cd : 1), n: two ? T('dash12b').n : 1, over: !!own?.over };
}
/** Seconds until the next one. HeroMods.dash has the cards in it, reckoned from the dash everybody has; the Warden's own and the talent come on top. */
export const dashRest = (x: HeroX): number => x.m.dash * ((HEROES[x.h.hero].dash?.cd ?? DASH.cd) / DASH.cd) * (talent(x, 'dash12b') ? 1 + T('dash12b').cd : 1);
/** Writes what startDash and the guest's prediction read. */
export function setDash(x: HeroX): void { const d = dashOf(x.h.hero, x.talents); x.h.dashD = d.dist; x.h.dashN = d.n; x.h.dashCdMax = dashRest(x); }
/** What a talent adds to everybody's dash, where it begins and where it ends. Open Hands: coins on both sides of the way, and the nearest tower that is stuck. */
export function dashed(w: World, x: HeroX, at: 'go' | 'end'): void {
  if (!talent(x, 'dash12c')) return; const h = x.h, O = T('dash12c');
  for (const p of w.state.pickups) if (p.kind !== 'oil' && p.to < 0 && p.value > 0 && (p.x - h.x) ** 2 + (p.z - h.z) ** 2 <= O.r ** 2) p.to = h.id;
  if (at === 'go') return; let b: TowerX | null = null, bd = O.tower ** 2; for (const t of w.towers) { if (t.t.disabledT <= 0) continue; const d = (t.t.x - h.x) ** 2 + (t.t.z - h.z) ** 2; if (d <= bd) { bd = d; b = t; } } if (b) shakeLoose(w, b);
}
/** Has the ability this form? By the choice at its second rank, or by the card of round three that did the same. */
export const formed = (x: HeroX, c: { form: string }, id: string): boolean => c.form === id || x.h.charms.includes(id);
/** The weapon is so much faster in this tick, on top of what the cards say: added to them, not multiplied. */
export function faster(w: World, x: HeroX, rate: number): void { x.mechRate *= 1 + (rate * x.mechRate * w.mut.heroRate) / rateOf(w, x); }
