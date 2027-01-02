import type * as THREE from 'three';
import type { L } from '@/core/i18n';
import type { EnemyId, LevelId, TowerId } from '@/sim/types';
import type { P2 } from '@/sim/path';
import type { Rng } from '@/core/rng';

/** ---------- Gameplay half (pure data, used by the headless sim; no three.js VALUE imports in def.ts) ---------- */
export type Bounds = { type: 'rect'; hx: number; hz: number; r: number } | { type: 'circle'; r: number };
export type Collider = { c: [number, number]; r: number } | { c: [number, number]; h: [number, number]; rot: number /* rad */ };
/** Where pests enter: a visible opening at arc length `s` of the path. They are born at s = 0 in the dark behind it and count as EF.INSIDE until they have passed it. */
export interface GateDef { /** arc length of the mouth, 2.5–6 */ s: number; /** see src/kit/gates; the level's art builds it */ style: string; /** opening, units */ w: number; h: number; /** air gates: world height of the middle of the opening; default 2.3 above the ground */ y?: number; /** how far the thing behind the mouth reaches, for gates that stand free on the slab; default: all the way to its edge */ depth?: number; /** pests step out smartly: `mul` times their pace, easing off towards arc length `to`. For a road whose first bend would otherwise decide everything. Bosses take their time */ brisk?: { to: number; mul: number } }
export interface PathDef { pts: P2[]; width: number; /** missing = plain default: mouth at 3 */ gate?: GateDef }
export interface PlotDef { x: number; z: number; rot?: number /* path plots: road heading, 0 = +Z; barricade spans across */; kind: 'std' | 'path'; bonus?: 'high' }
export type MechShape = { x: number; z: number; r: number } | { path: number; from: number; to: number } | 'all';
/** A diorama's toy. `interact`: a hero presses the button within 2.2 u of (x,z). `periodic`: fires by itself every cd seconds during waves. */
export interface MechDef {
  id: string; name: L; desc: L;
  kind: 'interact' | 'periodic';
  x: number; z: number;
  cd: number; warn: number /* telegraph seconds */; dur: number /* active seconds */;
  /** Areas affected while active; several shapes allowed. */
  shapes: MechShape[];
  effect: { dps?: number; burst?: number; stun?: number; slow?: number /* 0..1 speed multiplier */; push?: number /* units/s back along the path */; buffRate?: number /* hero+tower attack speed multiplier */ ; air?: boolean /* default true */ };
}
/** Flavour for the wave composer; the sim generates waves from this unless `waves` is given. */
export interface Roster {
  /** enemies in the order they are introduced, weight 0..1 */
  intro: { enemy: EnemyId; wave: number; weight: number }[];
  miniboss: { enemy: EnemyId; wave: number; count?: number; with?: { enemy: EnemyId; count: number }[] };
  /** `with`: more big names for the last wave, e.g. boss hawkmoth with a spider and a mouse */
  boss: { enemy: EnemyId; count?: number; with?: { enemy: EnemyId; count: number }[] };
  /** 1 = first diorama … 12 = last. The sim turns this into health and head-count. */
  threat: number;
  /** so many of a kind the player already knows, as one group in that wave, outside the budget (docs/round4/monsters.md 9) */
  visit?: { enemy: EnemyId; wave: number; count: number };
  /** never more of a kind than this in one wave here; what is over goes to the others of the wave (the same place) */
  most?: Partial<Record<EnemyId, number>>;
  /** three towers this island suits: they move up in the hand that is suggested (docs/round4/towers.md 3.2). All twelve have theirs (content/rosters.ts); only the testbed and the arenas go without */
  suits?: TowerId[];
}
export interface WaveGroup { enemy: EnemyId; count: number; every: number; at: number; path: number; hp?: number /* health multiplier */; elite?: number /* how many of them are fine specimens */; lane?: number /* u beside the middle of the road, the same for the whole group; missing = each finds its own */ }
export interface LevelDef {
  id: LevelId;
  index: number;                    // 1..12 cabinet order
  name: L; place: L /* e.g. "Fig. 3 — Vestland, 1:87" */; blurb: L /* museum label, 1–3 dry sentences */;
  bounds: Bounds;
  /** Ground height for walking and placing things. Pure and cheap (called thousands of times per frame). Include bridges/decks here. */
  height(x: number, z: number): number;
  /** Still-water surface y, or null. */
  waterY: number | null;
  /** Where heroes may not go besides colliders and out of bounds (e.g. deep water, cliffs). */
  blocked?(x: number, z: number): boolean;
  colliders: Collider[];
  paths: PathDef[];                 // ground roads, spawn → Lamp
  airPaths: PathDef[];              // flyer routes, spawn → Lamp
  plots: PlotDef[];                 // 14–20, of which 2–4 'path'
  lamp: { x: number; z: number; y: number /* world height of the flame */ };
  spawn: { x: number; z: number };  // heroes
  mechs: MechDef[];
  roster: Roster;
  waves?: WaveGroup[][];
  waveCount: number;
  startGold: number;
  camera: { yaw: number /* deg, 0 = looking toward -Z */; pitch: number /* deg down */; dist: number; fov?: number; /** how far the player may turn it to either side, deg (180 = all the way round) */ turn?: number };
}

/** ---------- Art half ---------- */
/** One key of the diorama's day. Interpolated by GameState.day (0..1). */
export interface AtmoKey {
  t: number;
  /** key light: sun by day, moon by night. Azimuth deg (0 = from +Z/camera side, 90 = from +X), elevation deg. */
  sunAz: number; sunEl: number; sunColor: string; sunI: number;
  /** sky dome gradient, used for IBL, reflections and hemisphere light */
  skyTop: string; skyMid: string; skyLow: string; skyI: number;
  /** ground bounce colour for the lower hemisphere */
  bounce: string;
  /** volumetric medium: density at base, base height, falloff height, colour tint, anisotropy, god ray strength */
  fog: { color: string; density: number; y: number; h: number; g?: number; rays?: number; noise?: number };
  exposure: number;
  /** grading */
  grade?: { sat?: number; contrast?: number; tint?: string; lift?: string; vignette?: number; bloom?: number };
  /** 0 day … 1 night: turns on windows, lanterns, stars, fireflies */
  night: number;
  clouds?: number;                  // 0..1 cloud-shadow coverage
  aurora?: number;                  // 0..1 northern lights in the reflected sky (needs night > 0)
  /** backdrop behind the diorama (out-of-focus cabinet interior) */
  back: { top: string; low: string };
}
export interface LevelArt {
  group: THREE.Object3D;
  atmosphere: AtmoKey[];            // sorted by t, first t=0, last t=1
  /** weather particles, if any; intensity can be a function of day */
  weather?: { kind: 'rain' | 'snow' | 'leaves' | 'petals' | 'pollen' | 'ash' | 'sand' | 'bubbles' | 'spores' | 'fireflies' | 'stars'; amount: number | ((day: number) => number); color?: string }[];
  wind?: { dir: number /* deg */; strength: number /* 0..1 */; gust: number };
  wetness?: number | ((day: number) => number);
  update?(dt: number, t: number, day: number, night: number): void;
  /** p: 0..1 telegraph progress, a: 0..1 active progress (or -1 when inactive) */
  onMech?(index: number, phase: 'warn' | 'active' | 'idle', progress: number): void;
  /** Lamp health 0..1 and time since last hit, to animate the flame */
  onLamp?(hp01: number, hitAge: number): void;
  dispose?(): void;
  /** The gates of this diorama (`placeGates` in kit/gates). Missing = the view puts up plain ones where def.ts says. */
  gates?: import('@/kit/gates').GateSet;
  /** Camera shots for menus/photo mode/trailer: position & target */
  beauty?: { pos: [number, number, number]; look: [number, number, number]; fov: number; day: number; focus?: number; aperture?: number }[];
}
export type ArtBuilder = (ctx: ArtContext) => LevelArt | Promise<LevelArt>;
export interface ArtContext { def: LevelDef; rng: Rng; engine: import('@/render/engine').Engine; quality: import('@/render/quality').Quality }
