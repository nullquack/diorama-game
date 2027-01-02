/**
 * Who draws what: every Warden and every tower has a file of its own in ./looks, and vfx.ts, projectiles.ts and zones.ts ask there first. What nobody has taken over is drawn as before.
 * Nothing in a look may make a material, a light or a texture: small drawings (`cells`) and small bodies (`solids`) are handed in here and made behind the loading page, with everything else.
 * A look draws with what Core has: sprites, light, rich, decals, ribbons, arcs, debris, flash, bolt, trail, later.
 * A look takes `cell` and `solid` from here, and may ask for its numbers in its first lines. Everybody else goes through LOOKS or lookOf, never straight to a file in ./looks: that one would then be read before this one is ready for it.
 */
import type { HeroId, BurstKind, GameState, Hero, Projectile, ProjectileKind, SimEvent, Tower, TowerId, Zone, ZoneKind } from '@/sim/types';
import { HERO_IDS, TOWER_IDS } from '@/sim/types';
import type { Track } from '../projectiles';
import type { ViewCtx } from '../types';
import { cell, type Pen } from './atlas';
import type { Core } from './core';
import { solid } from './shapes';
import type { ShapeBuilder } from './solids';
import { look as linnea } from './looks/linnea';
import { look as saga } from './looks/saga';
import { look as rune } from './looks/rune';
import { look as tinn } from './looks/tinn';
import { look as flint } from './looks/flint';
import { look as naal } from './looks/naal';
import { look as tora } from './looks/tora';
import { look as embla } from './looks/embla';
import { look as ylva } from './looks/ylva';
import { look as ravn } from './looks/ravn';
import { look as watch } from './looks/watch';
import { look as thimble } from './looks/thimble';
import { look as globe } from './looks/globe';
import { look as lens } from './looks/lens';
import { look as leyden } from './looks/leyden';
import { look as lavender } from './looks/lavender';
import { look as toybox } from './looks/toybox';
import { look as musicbox } from './looks/musicbox';
import { look as moneybox } from './looks/moneybox';
import { look as pins } from './looks/pins';
import { look as falcon } from './looks/falcon';
import { look as roost } from './looks/roost';
import { look as brazier } from './looks/brazier';
import { look as wind } from './looks/wind';
import { look as titan } from './looks/titan';
import { look as runes } from './looks/runes';
import { look as orrery } from './looks/orrery';
import { look as moonwell } from './looks/moonwell';
import { look as souls } from './looks/souls';
import { look as portal } from './looks/portal';
import { look as pixie } from './looks/pixie';
import { look as pylon } from './looks/pylon';
import { look as hex } from './looks/hex';
import { look as mortar } from './looks/mortar';

export { cell, solid, type Pen, type Track };
/** one event of the simulation by its name */
export type Ev<K extends SimEvent['e']> = Extract<SimEvent, { e: K }>;

export interface Look {
  /** the ability goes off, also the second press. loud: 1 = mine, .55 = a friend's */ cast?(c: Core, e: Ev<'cast'>, v: ViewCtx, loud: number): void;
  /** the wind-up of an awakened tower; the blow is drawn by `after: e.t` */ wake?(c: Core, e: Ev<'wake'>, v: ViewCtx): void;
  tower?(c: Core, e: Ev<'tower'>, v: ViewCtx): void;
  /** lightning that jumps from one to the next */ chain?(c: Core, e: Ev<'chain'>, v: ViewCtx): void;
  /** everybody within r at once */ pulse?(c: Core, e: Ev<'pulse'>, v: ViewCtx): void;
  /** each frame, in place of today's drawing of a shot of this one's. `t` is where it is in this frame */ shots?: Partial<Record<ProjectileKind, (c: Core, p: Projectile, t: Track, v: ViewCtx) => void>>;
  /** each frame, k = 0..1 of its time */ zones?: Partial<Record<ZoneKind, (c: Core, z: Zone, k: number, v: ViewCtx) => void>>;
  bursts?: Partial<Record<BurstKind, (c: Core, e: Ev<'burst'>, v: ViewCtx, loud: number) => void>>;
  /** a shot has arrived. The event does not say whose it was, so only for kinds that are this one's alone */ lands?: Partial<Record<ProjectileKind, (c: Core, e: Ev<'impact'>, v: ViewCtx) => void>>;
  /** each frame for every one that stands: beams, threads, moons */ each?(c: Core, v: ViewCtx, x: Hero | Tower): void;
  /** small flat drawings for the sheet, 128 × 128, made while loading. Name → pen; `cell('hoof')` gives the frame for a SpriteDef. The sheet has 24 free cells for all looks together: at most 2 a file. First try the 40 of today (FL) */ cells?: Record<string, (g: Pen) => void>;
  /** small bodies, made while loading. Name → builder; `solid('hammer')` gives the number for c.light.push, `solid('hammer', true)` the one for c.rich.push: better there above 160 triangles, since a batch draws everything in it with the corners of its largest. `tris`: no more than so many */ solids?: Record<string, { tris: number; make(b: ShapeBuilder): void }>;
}

export const LOOKS: Readonly<Record<HeroId | TowerId, Look>> = {
  linnea, saga, rune, tinn, flint, naal, tora, embla, ylva, ravn,
  watch, thimble, globe, lens, leyden, lavender, toybox, musicbox, moneybox, pins, falcon, roost, brazier, wind, titan, runes, orrery, moonwell, souls, portal, pixie, pylon, hex, mortar,
};
/** the order of the lists: numbers of cells and bodies are given out in it */
const IDS: readonly (HeroId | TowerId)[] = [...HERO_IDS, ...TOWER_IDS];

/** Every small drawing and every small body somebody has handed in. */
export const cellsOf = (): [string, (g: Pen) => void][] => IDS.flatMap((id) => Object.entries(LOOKS[id].cells ?? {}));
export const solidsOf = (): [string, { tris: number; make(b: ShapeBuilder): void }][] => IDS.flatMap((id) => Object.entries(LOOKS[id].solids ?? {}));

/** towers that have been asked for, per run: what a tower has left lying about goes on looking like it when the tower is sold */
const known = new WeakMap<ViewCtx, Map<number, TowerId>>();
/** Whose it is: a Warden by seat, or a tower by 100 + its id, as the simulation writes `owner` and `by`. */
export function lookOf(v: ViewCtx, owner: number): Look | undefined {
  if (owner < 0) return undefined; const s: GameState = v.state; if (owner < 100) { const h = s.heroes[owner]; return h && LOOKS[h.hero]; }
  let m = known.get(v); if (!m) known.set(v, m = new Map()); let type = m.get(owner); if (!type) { type = s.towers.find((q) => q.id === owner - 100)?.type; if (type) m.set(owner, type); } return type && LOOKS[type];
}

/** For what today's code has no drawing of: whoever has one, if the owner does not. */
type Part = 'shots' | 'zones' | 'bursts' | 'lands';
const first: Partial<Record<string, Look | null>> = {};
function anybody(part: Part, kind: string): Look | undefined { const k = part + kind; let l = first[k]; if (l === undefined) { const id = IDS.find((i) => (LOOKS[i][part] as Record<string, unknown> | undefined)?.[kind]); first[k] = l = id ? LOOKS[id] : null; } return l ?? undefined; }
export const shotBy = (kind: ProjectileKind): NonNullable<Look['shots']>[ProjectileKind] => anybody('shots', kind)?.shots?.[kind];
export const zoneBy = (kind: ZoneKind): NonNullable<Look['zones']>[ZoneKind] => anybody('zones', kind)?.zones?.[kind];
export const burstBy = (kind: BurstKind): NonNullable<Look['bursts']>[BurstKind] => anybody('bursts', kind)?.bursts?.[kind];
export const landBy = (kind: ProjectileKind): NonNullable<Look['lands']>[ProjectileKind] => anybody('lands', kind)?.lands?.[kind];
