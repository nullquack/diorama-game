/**
 * The Moonwell (towers.md 6.18): hurts nobody. Every four seconds of a wave walls and soldiers near it get some of their health back, Wardens near it wait less for a, b and c, and what is stuck comes loose sooner; after each wave the Hearth gets a little. Of two wells the better one counts for each of these. Awake, Full Moon: everybody's breath back, everything whole.
 */
import { hasSig, TOWERS, wakeOf } from '@/content/towers';
import { wayOf } from '@/content/towers/def';
import { hurry, maxCharges } from '../cast';
import { mendLamp } from '../lamp';
import { memory } from '../memory';
import { shakeLoose } from '../states';
import { TOP_LEVEL } from '../types';
import { TICK, type HeroX, type TowerX, type World } from '../world';
import type { ActSim, TowerSim } from './index';
import { stretch } from './pylon';

const way = (i: 0 | 1): Readonly<Record<string, number>> => TOWERS.moonwell.ways[i].v;
/** Seconds between two drops; the shares of what the Hearth gets that the second and every further well give; neither a jam nor the rest of an ability is ever counted away altogether, core and cast.ts let them go. */
const WELL = { beat: 4, second: 0.5, third: 0, last: 1e-6 };
const SLOTS = ['a', 'b', 'c'] as const;

/** A well: seconds since it last healed. */
const mem = memory(() => ({ t: 0 }));
/** A Warden: what wells have given already in this tick, how full the great ability was when a spring last looked, how long it has stood beside one, and until when it hits harder. */
const guest = memory(() => ({ tick: -9, bow: 0, swift: false, sprung: -9, r: 0, near: -9, stood: 0, until: -1 }));
/** A tower: by how much its jam has run faster in this tick. */
const stuck = memory(() => ({ tick: -9, free: 0 }));
/** The team: what Full Moon has given the Hearth in this wave, the last wave in which a well has seen it with half of its health or more, and the one in which a well has caught it. */
const team = memory(() => ({ wave: -1, given: 0, above: -1, caught: -1 }));

/** So much sooner ready again. A dial that runs out under somebody's hand hands out no charge (cast.ts gives one when it has run out by itself), so for those with more than one in store it stops a hair before the end, and the charge comes with the next step. */
function sooner(h: HeroX, k: (typeof SLOTS)[number], sec: number): void { const c = `${k}Cd` as const, was = h.h[c]; if (was <= 0) return; hurry(h, k, sec); if (h.h[c] <= 0 && maxCharges(h, k) > 1) h.h[c] = WELL.last; }
function drink(w: World, h: HeroX, G: ReturnType<typeof guest>): void {
  const V = way(0), tick = w.state.tick; G.stood = (G.near === tick - 1 ? G.stood : 0) + TICK; G.near = tick; if (G.stood < V.stand) return;
  const fresh = G.until <= w.time; G.until = w.time + V.t; if (!fresh) return; h.mul *= V.harder; const over = (): void => { if (G.until > w.time + 1e-6) { w.after(G.until - w.time, over); return; } h.mul /= V.harder; G.until = -1; }; w.after(V.t, over);
}
function mend(w: World, x: TowerX, r: number, share: number): boolean {
  const t = x.t, r2 = r * r; let any = false;
  for (const s of w.soldiers) { const q = s.s; if (q.hp <= 0 || q.hp >= q.maxHp || (q.x - t.x) ** 2 + (q.z - t.z) ** 2 > r2) continue; q.hp = Math.min(q.maxHp, q.hp + q.maxHp * share); any = true; }
  for (const o of w.towers) { const q = o.t; if (q.type !== 'pins' || q.hp <= 0 || q.hp >= q.maxHp || (q.x - t.x) ** 2 + (q.z - t.z) ** 2 > r2) continue; q.hp = Math.min(q.maxHp, q.hp + q.maxHp * share); any = true; } return any;
}
const told = (w: World, x: TowerX, x2: number, z2: number, r: number): void => { x.t.shotT = w.time; w.emit({ e: 'tower', k: 'mend', id: x.t.id, x: x.t.x, z: x.t.z, x2, z2, r }); };

const act: ActSim = {
  warn: 0.8,
  ready: (_w, x, b) => ({ x: x.t.x, z: x.t.z, x2: x.t.x, z2: x.t.z, r: b.range }),
  go: (w, x, b) => {
    const V = wakeOf('moonwell', x.t.branch).v, T = team(w), t = x.t; for (const h of w.heroes) if (h.h.state === 'alive') for (const k of SLOTS) sooner(h, k, V.sooner);
    mend(w, x, 1e6, 1); for (const o of [...w.towers]) if (o.t.jam) shakeLoose(w, o); told(w, x, t.x, t.z, b.range);
    if (T.wave !== w.state.wave) { T.wave = w.state.wave; T.given = 0; } const v = Math.min(V.hearth, V.most - T.given); if (v > 0) T.given += mendLamp(w, v);
  },
};
export const sim: TowerSim = {
  step: (w, x, b) => {
    const s = w.state, M = mem(x), t = x.t; if (s.phase === 'wave' || t.branch === 'b') { M.t += TICK; if (M.t >= WELL.beat - 1e-6) { M.t = 0; if (mend(w, x, b.range, x.st.hp)) told(w, x, t.x, t.z, b.range); } }
    if (t.level < TOP_LEVEL || !hasSig(t.craft) || s.phase !== 'wave') return; const V = wakeOf('moonwell', t.branch).v, T = team(w);
    // on the way down: whoever begins the wave with less than half has nothing to fall from
    if (s.lampHp >= s.lampMaxHp * V.under) T.above = s.wave; else if (T.above === s.wave && T.caught !== s.wave && s.lampHp > 0) { T.caught = s.wave; mendLamp(w, V.save); told(w, x, w.lampX, w.lampZ, 1.5); }
  },
  aid: (w, x) => {
    const t = x.t, st = x.st, tick = w.state.tick, r2 = (x.range * stretch(w, x)) ** 2, ways = wayOf(t.craft), bow = st.bow;
    for (const h of w.heroes) {
      if (h.h.state !== 'alive') continue; const d2 = (h.h.x - t.x) ** 2 + (h.h.z - t.z) ** 2, G = guest(h); if (d2 > r2) continue; if (G.tick !== tick) { G.tick = tick; G.bow = 0; G.swift = false; }
      if (bow > G.bow) { for (const k of SLOTS) sooner(h, k, TICK * (bow - G.bow)); G.bow = bow; }
      // whatever has filled it since the last tick, it gets a share of that on top; whoever has just come has to wait one tick
      if (st.bonus > 0 && G.sprung !== tick) { if (G.sprung === tick - 1 && h.h.rCharge > G.r) h.h.rCharge = Math.min(h.m.rMax, h.h.rCharge + (h.h.rCharge - G.r) * st.bonus); G.sprung = tick; G.r = h.h.rCharge; }
      if (ways & 2 && !G.swift) { G.swift = true; h.h.speed *= way(1).walk; } if (ways & 1 && G.near !== tick && d2 < way(0).near ** 2) drink(w, h, G);
    }
    for (const o of w.towers) {
      const q = o.t, free = st.free - 1; if (q.disabledT <= 0 && !(ways & 2 && q.type === 'pins')) continue; if ((q.x - t.x) ** 2 + (q.z - t.z) ** 2 > r2) continue;
      if (ways & 2 && q.type === 'pins' && q.hp > 0) q.hp = Math.min(q.maxHp, q.hp + q.maxHp * way(1).mend * TICK); if (q.disabledT <= 0) continue;
      const S = stuck(o); if (S.tick !== tick) { S.tick = tick; S.free = 0; } if (free <= S.free) continue; const more = TICK * (free - S.free); S.free = free; q.disabledT = Math.max(WELL.last, q.disabledT - more);
      for (const m of w.mobs) if (!m.dead && m.seat === o && m.e.act === 'jam') m.timer -= more;   // whoever sits on it has had enough sooner too
    }
  },
  /** The best well gives all of it, the second half, and that is that. */
  calm: (w, x) => { let before = 0; for (const o of w.towers) if (o !== x && o.t.type === 'moonwell' && (o.st.income > x.st.income || (o.st.income === x.st.income && o.t.id < x.t.id))) before++; mendLamp(w, x.st.income * (before === 0 ? 1 : before === 1 ? WELL.second : WELL.third)); },
  act,
};
