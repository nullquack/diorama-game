/**
 * How an ability lies on the ground: what is drawn while it is being aimed, and what it hits. One row per ability, one value per rank, and what a form changes.
 * sim/landing.ts is the only thing that turns a row into a place, so that the picture and the blow cannot disagree. Both games read it. Damage and times are in content/heroes.
 */
import type { AbilityId, Form } from '@/sim/types';
import { ABILITIES } from './heroes';

export type Shape = 'self' | 'place' | 'line' | 'cone' | 'path' | 'cross' | 'unit' | 'tower' | 'road' | 'global';
export interface ShapeSpec {
  shape: Shape;
  /** place, path, unit, tower, cross: furthest point. line, cone: length */ reach: number;
  /** nearest point, or shortest path */ min?: number;
  /** self, place: radius. line, path, cross: HALF the width. unit: radius round the chosen one, 0 = only that one */ r: number;
  /** cone: half the opening, radians */ ang?: number;
  /** cross: whole length of the band */ span?: number;
  /** path: radius of what happens where it ends */ end?: number;
  /** path: goes on so far beyond the point */ past?: number;
  /** path: seconds on the way */ time?: number;
  /** path: through the air, walls do not stop it; only the place it ends must be walkable */ over?: boolean;
  /** place: the hero himself goes there */ moves?: boolean;
  /** line: ends at the first monster, and so wide around it is hit too */ first?: number;
  /** at most so many are taken: bosses first, then nearest to the point (line: nearest to the hero) */ most?: number;
  /** n lanes or cones, so many radians apart */ fan?: readonly [n: number, step: number];
  /** n places in a row along the nearest road toward where they come from, so many steps apart; no road within 4: along dir */ row?: readonly [n: number, gap: number];
  /** begins at the companion (petX, petZ) instead of the hero */ pet?: boolean;
  /** tower: also a friend this near the point */ ally?: number;
  /** path, unit: catches a monster this close to the point; snapAir: only one that flies */ snap?: number; snapAir?: boolean;
  /** a second shape that belongs to it, drawn fainter and counted for itself */ also?: Omit<ShapeSpec, 'auto' | 'also'>;
  /** seconds from the cast until it bites: monsters are marked where they will be then */ delay: number;
  air: boolean; ground: boolean;
  /** whom the brackets make golden */ gold?: 'burning' | 'marked';
  /** where it goes when nobody has pointed */ auto: 'crowd' | 'first' | 'strong' | 'flyer' | 'away' | 'tower' | 'self';
}
type Four = readonly [ShapeSpec, ShapeSpec, ShapeSpec, ShapeSpec];
/** what it hits */
const BOTH = { air: true, ground: true }, AIR = { air: true, ground: false }, GROUND = { air: false, ground: true }, NOBODY = { air: false, ground: false };
type Ranked = { [K in 'reach' | 'r' | 'span' | 'most']?: readonly [number, number, number, number] };
/** Four ranks of one row: `by` has what grows with them. */
const s4 = (base: ShapeSpec, by: Ranked = {}): Four => [0, 1, 2, 3].map((i) => ({ ...base, ...Object.fromEntries(Object.entries(by).map(([k, v]) => [k, v[i]])) })) as unknown as Four;

const SHAPES: Record<AbilityId, Four> = {
  rootarrow: s4({ shape: 'line', reach: 12, r: 0.7, first: 1.7, delay: 0.2, ...BOTH, auto: 'first' }),
  arrowrain: s4({ shape: 'place', reach: 12, r: 3, delay: 0.35, ...BOTH, auto: 'crowd' }, { r: [3, 3.4, 3.6, 4] }),
  huntmark: s4({ shape: 'unit', reach: 16, r: 0, snap: 1.8, delay: 0, ...BOTH, auto: 'strong' }),
  hunt: s4({ shape: 'road', reach: 0, r: 2.6, delay: 0.4, ...GROUND, auto: 'crowd' }),
  goldseam: s4({ shape: 'path', reach: 6.5, r: 1.4, min: 4, past: 2, time: 0.24, delay: 0.7, ...BOTH, auto: 'crowd' }),
  risingcut: s4({ shape: 'cone', reach: 4.2, r: 0, ang: 0.75, delay: 0.1, ...BOTH, auto: 'crowd' }),
  /** the line goes where the hand points when it is let loose */
  answer: s4({ shape: 'self', reach: 0, r: 4, also: { shape: 'line', reach: 9, r: 2.2, delay: 1.3, ...BOTH }, delay: 1.3, ...BOTH, auto: 'self' }, { r: [4, 4.4, 4.8, 5.4] }),
  shards: s4({ shape: 'self', reach: 0, r: 3.6, delay: 0, ...BOTH, auto: 'self' }),
  inkline: s4({ shape: 'cross', reach: 10, r: 0.4, span: 4, delay: 0.2, ...GROUND, auto: 'first' }, { span: [4, 4.8, 5.6, 6.8] }),
  fullstop: s4({ shape: 'place', reach: 10, r: 3.2, delay: 0.2, ...BOTH, auto: 'crowd' }, { r: [3.2, 3.6, 3.8, 4.2] }),
  strikeout: s4({ shape: 'place', reach: 11, r: 2.6, delay: 0.1, ...BOTH, auto: 'first' }, { r: [2.6, 2.8, 3, 3.4] }),
  /** a ring at its reach, no brackets */
  chapter: s4({ shape: 'self', reach: 16, r: 0, delay: 0.7, ...BOTH, auto: 'self' }),
  punchbolt: s4({ shape: 'line', reach: 20, r: 1, delay: 0.15, ...BOTH, auto: 'crowd' }),
  anchorbolt: s4({ shape: 'place', reach: 13, r: 2.6, also: { shape: 'place', reach: 13, r: 1.4, delay: 0.35, ...GROUND }, delay: 0.35, ...AIR, auto: 'flyer' }, { r: [2.6, 2.9, 3.2, 3.7] }),
  onmymark: s4({ shape: 'place', reach: 15, r: 3.2, delay: 0.2, ...BOTH, auto: 'strong' }, { r: [3.2, 3.4, 3.7, 4.2] }),
  holdline: s4({ shape: 'cross', reach: 12, r: 0.6, span: 2.6, delay: 0.3, ...GROUND, auto: 'first' }, { span: [2.6, 3.4, 3.4, 4.3] }),
  flareup: s4({ shape: 'place', reach: 10, r: 2.8, gold: 'burning', delay: 0, ...BOTH, auto: 'crowd' }, { r: [2.8, 3, 3.2, 3.6] }),
  strike: s4({ shape: 'path', reach: 7.5, r: 1.1, min: 4, past: 1.5, time: 0.28, delay: 0, ...BOTH, auto: 'crowd' }),
  wisp: s4({ shape: 'place', reach: 10, r: 4, delay: 0.2, ...BOTH, auto: 'first' }, { r: [4, 4.3, 4.6, 5.2] }),
  bonfire: s4({ shape: 'self', reach: 0, r: 7, delay: 0, ...BOTH, auto: 'self' }),
  haulin: s4({ shape: 'line', reach: 11, r: 0.8, first: 0, delay: 0.2, ...BOTH, auto: 'first' }),
  stitch: s4({ shape: 'place', reach: 11, r: 5, most: 5, delay: 0, ...BOTH, auto: 'crowd' }, { most: [5, 6, 7, 9] }),
  lifeline: s4({ shape: 'tower', reach: 9, r: 0.5, ally: 2, also: { shape: 'line', reach: 9, r: 0.5, delay: 0, ...BOTH }, delay: 0, ...BOTH, auto: 'tower' }),
  /** helps, hurts nobody */
  patchwork: s4({ shape: 'global', reach: 0, r: 0, delay: 0, ...NOBODY, auto: 'self' }),
  calledhome: s4({ shape: 'place', reach: 10, r: 2, delay: 0.35, ...BOTH, auto: 'crowd' }),
  temper: s4({ shape: 'tower', reach: 9, r: 0, delay: 0.5, ...NOBODY, auto: 'tower' }),
  rod: s4({ shape: 'place', reach: 9, r: 4.4, delay: 0.3, ...BOTH, auto: 'crowd' }, { r: [4.4, 4.8, 5.2, 6] }),
  greathammer: s4({ shape: 'place', reach: 14, r: 3.6, also: { shape: 'place', reach: 14, r: 10, delay: 0.6, ...AIR }, delay: 0.6, ...BOTH, auto: 'crowd' }),
  fetch: s4({ shape: 'unit', reach: 10, r: 0, snap: 1.8, pet: true, delay: 0.3, ...BOTH, auto: 'first' }),
  breath: s4({ shape: 'cone', reach: 6.5, r: 0, ang: 0.65, pet: true, delay: 0.4, ...BOTH, auto: 'crowd' }, { reach: [6.5, 6.8, 7.1, 7.8] }),
  swallow: s4({ shape: 'place', reach: 10, r: 2.5, gold: 'marked', delay: 0.3, ...BOTH, auto: 'tower' }),
  ride: s4({ shape: 'self', reach: 0, r: 0, delay: 0, ...BOTH, auto: 'self' }),
  leap: s4({ shape: 'path', reach: 7.5, r: 0.6, min: 2, time: 0.32, over: true, end: 1.9, snap: 2.4, snapAir: true, delay: 0.32, ...BOTH, auto: 'flyer' }),
  seize: s4({ shape: 'unit', reach: 11, r: 0, snap: 1.8, pet: true, delay: 0.4, ...BOTH, auto: 'strong' }),
  howl: s4({ shape: 'self', reach: 0, r: 5, delay: 0, ...BOTH, auto: 'self' }, { r: [5, 5.5, 6, 7] }),
  fimbul: s4({ shape: 'place', reach: 12, r: 5.5, delay: 0.3, ...BOTH, auto: 'crowd' }, { r: [5.5, 6, 6.3, 7] }),
  shadowstep: s4({ shape: 'place', reach: 6.5, r: 0.5, moves: true, delay: 0, ...NOBODY, auto: 'away' }, { reach: [6.5, 7, 7.5, 8.5] }),
  /** most counts the one that was chosen */
  tradeplaces: s4({ shape: 'unit', reach: 12, r: 1.8, snap: 1.8, most: 1, delay: 0.1, ...BOTH, auto: 'first' }, { most: [1, 2, 3, 4] }),
  blackout: s4({ shape: 'place', reach: 10, r: 3.4, delay: 0.2, ...BOTH, auto: 'crowd' }, { r: [3.4, 3.6, 3.8, 4.3] }),
  /** no brackets */
  fourofhim: s4({ shape: 'self', reach: 0, r: 2.2, delay: 0, ...NOBODY, auto: 'self' }),
};
type Change = Partial<ShapeSpec> | ((s: ShapeSpec, v: Readonly<Record<string, number>>) => Partial<ShapeSpec>);
const wider = (k: number): Change => (s) => ({ r: s.r * k });
/** What a form does to the drawing, by its id. Those that are not here leave it alone. v = the form's own numbers. */
const FORM_SHAPES: Record<string, Change> = {
  threeshoots: { fan: [3, 0.3] }, cloudburst: wider(1.2), moregame: { r: 6, most: 3 },
  mirrorsteel: { also: { shape: 'self', reach: 0, r: 5.5, delay: 1.3, ...BOTH } }, dinnerservice: wider(1.5),
  doubleline: { row: [2, 3.2] }, ellipsis: (s) => ({ row: [3, 4], r: s.r * 0.85 }),
  longchain: wider(1.35), reserves: (s) => ({ span: (s.span ?? 0) + 1.7 }),
  /** the ring beside it says which towers it lights */
  beacon: { shape: 'place', reach: 11, r: 7, also: { shape: 'place', reach: 11, r: 9, delay: 0, ...NOBODY } },
  fullnet: { first: undefined, most: 4 }, overlock: (s, v) => ({ most: (s.most === 9 ? v.n4 : v.n) ?? s.most }), drawstring: (s, v) => ({ most: v.n ?? s.most }),
  /** the second tower gets its ring too */ threecorners: { most: 2 }, twoontheanvil: { most: 2 },
  /** two rods, one at each end of the lane across the road */ betweentwo: { also: { shape: 'cross', reach: 9, r: 0.5, span: 6, delay: 0.3, ...BOTH } },
  aftershocks: { also: { shape: 'place', reach: 14, r: 5, delay: 0.8, ...GROUND } }, thunderhead: { also: { shape: 'place', reach: 14, r: 8, delay: 0.6, ...BOTH } },
  bothclaws: { r: 2.5, most: 2 }, icecrown: { end: 3 },
  rightthrough: (s) => ({ also: { shape: 'path', reach: s.reach, r: 1.2, delay: 0, ...BOTH } }), fairtrade: { r: 2.6, most: 7 }, newmoon: wider(1.3),
};
const cache = new Map<string, ShapeSpec>();
/** The row of this rank with the form's changes laid over it. The same object for the same three, do not mutate. Rank 0 gives the row of rank 1, so that a preview can be drawn for an ability one does not have yet. */
export function shapeOf(ability: AbilityId, form: Form, rank: number): ShapeSpec {
  const i = Math.max(1, Math.min(4, rank)) - 1, k = ability + form + i; let s = cache.get(k);
  if (!s) { s = SHAPES[ability][i]; const f = form ? ABILITIES[ability].forms[form - 1] : null, c = f && FORM_SHAPES[f.id]; if (f && c) s = { ...s, ...(typeof c === 'function' ? c(s, f.v) : c) }; cache.set(k, s); }
  return s;
}
/** For the test that counts them. */
export const shapeRows = (): { abilities: readonly string[]; forms: readonly string[] } => ({ abilities: Object.keys(SHAPES), forms: Object.keys(FORM_SHAPES) });
