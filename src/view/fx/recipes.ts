/**
 * What things look like when they happen, drawn the way an animator would: one clear shape for the blow, a few balls of smoke, a handful of things that fly off.
 * Short, hard-edged, two or three tones. Readable beats rich: a blow is one star, not a cloud.
 * `P` = particle drawings, `T` = things that bounce, functions = events. `k` / `quiet` = how loud (an ally's blow is quieter than your own).
 */
import * as THREE from 'three';
import { PLAYER_COLORS } from '@/core/palette';
import { BRANCH_LEVEL, type EnemyId, type HeroId } from '@/sim/types';
import { FL } from './atlas';
import { col, rnd, len2 } from './common';
import type { Core } from './core';
import type { DebrisDef } from './debris';
import { D } from './decals';
import { G, M, type SpriteDef } from './sprites';
import { RS, SH } from './shapes';
import { ENEMIES } from '@/content/enemies';
import { perHero, perPest } from '@/content/standins';

export const P = {
  // ---------- smoke: solid cel balls, few, short, gone by falling apart
  /** dry dust kicked off the ground */ dust: { mode: M.SMOKE, life: [0.4, 0.75], size: [0.2, 0.36], grow: 1.7, drag: 4, gravity: -0.3, wind: 0.3, ground: G.SLIDE },
  /** low, wide dust that runs along the ground */ skirt: { mode: M.SMOKE, life: [0.42, 0.8], size: [0.2, 0.42], grow: 1.5, drag: 3.4, gravity: -0.1, wind: 0.2, ground: G.SLIDE },
  smoke: { mode: M.SMOKE, life: [0.8, 1.3], size: [0.28, 0.48], grow: 1.8, drag: 2, gravity: -1.3, wind: 0.8, turb: 0.1, color: '#8d8594', color2: '#5a5266' },
  soot: { mode: M.SMOKE, life: [0.65, 1.15], size: [0.34, 0.6], grow: 1.8, drag: 2.2, gravity: -1.9, wind: 0.8, turb: 0.1, color: '#8a7f8e', color2: '#5b5068', glow: 0.36 },
  steam: { mode: M.SMOKE, life: [0.5, 0.95], size: [0.26, 0.46], grow: 1.9, drag: 2.4, gravity: -2.4, wind: 0.7, turb: 0.1, color: '#ffffff', color2: '#c3d2ea' },
  mist: { mode: M.SMOKE, life: [0.6, 1.1], size: [0.28, 0.5], grow: 1.6, drag: 2.8, gravity: 0.1, opacity: 0.85, wind: 0.3, ground: G.SLIDE, color: '#f3faff', color2: '#a9cdf2' },
  wisp: { mode: M.SMOKE, life: [0.5, 0.95], size: [0.1, 0.18], grow: 2, drag: 1.7, gravity: -1.4, wind: 0.8, turb: 0.08, color: '#e6e0ea', color2: '#a79db4' },
  sulphur: { mode: M.SMOKE, life: [0.5, 0.9], size: [0.2, 0.34], grow: 1.8, drag: 2.4, gravity: -1.5, wind: 0.6, turb: 0.1, color: '#fff3c4', color2: '#d8b25a' },
  lavender: { mode: M.SMOKE, life: [0.9, 1.6], size: [0.34, 0.56], grow: 1.5, drag: 1.6, gravity: -0.1, opacity: 0.86, wind: 0.25, turb: 0.15, ground: G.SLIDE, color: '#c9a6ff', color2: '#8a5fd0' },
  // ---------- cut-outs
  powder: { mode: M.CARD, frames: [FL.POWDER], life: [0.6, 1.2], size: [0.2, 0.38], grow: 1.4, drag: 2.6, gravity: 0.5, wind: 0.5, turb: 0.15, spin: 1.5, color: '#fff2d2', color2: '#e0bd74' },
  lint: { mode: M.CARD, frames: [FL.LINT, FL.LINT2, FL.LINT], life: [1, 1.9], size: [0.15, 0.3], drag: 2.6, gravity: 1.7, wind: 0.6, turb: 0.28, spin: 2.2, ground: G.LIE, color: '#e2dbd2', color2: '#a89db0' },
  fibre: { mode: M.CARD, frames: [FL.FIBRE, FL.CURL, FL.FIBRE], life: [1, 2], size: [0.17, 0.3], drag: 3, gravity: 1.5, wind: 0.6, turb: 0.3, spin: 3, ground: G.LIE, color: '#efe7da' },
  scale: { mode: M.CARD, frames: [FL.SCALE, FL.SCALE2], life: [1, 2.1], size: [0.09, 0.17], drag: 2.8, gravity: 1.5, wind: 0.5, turb: 0.4, spin: 6, ground: G.LIE, color: '#ecd08e', color2: '#9a6a34' },
  sawdust: { mode: M.CARD, frames: [FL.PAPER, FL.TRI, FL.FOIL], life: [0.6, 1.2], size: [0.05, 0.1], drag: 1.6, gravity: 5, wind: 0.2, turb: 0.08, spin: 8, ground: G.LIE, color: '#f2d29a', color2: '#d09a58' },
  curl: { mode: M.CARD, frames: [FL.SHAVING], life: [1.2, 2.2], size: [0.16, 0.28], drag: 1.2, gravity: 5, wind: 0.2, turb: 0.1, spin: 6, ground: G.LIE, color: '#f4d6a0', color2: '#c89658' },
  paper: { mode: M.CARD, frames: [FL.PAPER, FL.TRI], life: [1.4, 2.8], size: [0.11, 0.2], drag: 2.2, gravity: 2, wind: 0.5, turb: 0.45, spin: 4, ground: G.LIE, color: '#fff6e0', color2: '#8a6a4a' },
  foil: { mode: M.CARD, frames: [FL.FOIL], life: [0.6, 1.3], size: [0.07, 0.13], drag: 1.8, gravity: 2.6, wind: 0.3, turb: 0.3, spin: 11, ground: G.LIE, color: '#ffd45e', color2: '#e8a02c', glow: 0.95 },
  petal: { mode: M.CARD, frames: [FL.PETAL, FL.PETAL2], life: [1.6, 3.2], size: [0.13, 0.22], drag: 2.4, gravity: 1.7, wind: 0.6, turb: 0.5, spin: 4, ground: G.LIE, color: '#ffdfe9', color2: '#f58fb0' },
  leaf: { mode: M.CARD, frames: [FL.BIRCH, FL.OAK, FL.WILLOW], life: [1.3, 2.6], size: [0.16, 0.27], drag: 2, gravity: 2.2, wind: 0.6, turb: 0.5, spin: 5, ground: G.LIE, color: '#f0b13c', color2: '#c46a22' },
  /** snow stars, three sizes */ rime: { mode: M.CARD, frames: [FL.SNOW, FL.FLAKE, FL.HEXDOT], life: [0.7, 1.4], size: [0.09, 0.2], drag: 2.2, gravity: 1.9, wind: 0.4, turb: 0.35, spin: 3, color: '#ffffff', color2: '#bfe0ff', glow: 0.95 },
  note: { mode: M.SPRITE, frames: [FL.NOTE, FL.NOTE, FL.NOTES], life: [0.9, 1.5], size: [0.26, 0.38], drag: 1.6, gravity: -0.5, turb: 0.22, wind: 0.3, spin: 0.35, color: '#7a86d8', glow: 1 },
  noteBrass: { mode: M.SPRITE, frames: [FL.NOTE, FL.NOTES], life: [0.9, 1.5], size: [0.26, 0.38], drag: 1.6, gravity: -0.7, turb: 0.3, wind: 0.3, spin: 0.35, color: '#ffc93c', glow: 1 },
  drop: { mode: M.SPRITE, frames: [FL.DROP], life: [0.4, 0.75], size: [0.06, 0.12], gravity: 13, ground: G.BOUNCE, color: '#d9f1ff', color2: '#ffffff', glow: 0.95 },
  /** a splash in three drawings */ crown: { mode: M.SPRITE, frames: [FL.CROWN, FL.CROWN2, FL.CROWN3], play: true, life: [0.3, 0.38], size: [0.32, 0.42], grow: 1.5, color: '#e8f8ff', glow: 0.98 },
  foam: { mode: M.CARD, frames: [FL.CLUMP], life: [0.4, 0.8], size: [0.12, 0.22], drag: 1.2, gravity: 9, spin: 3, ground: G.LIE, color: '#ffffff' },
  // ---------- drawn light
  spark: { mode: M.SPARK, life: [0.22, 0.5], size: [0.035, 0.06], gravity: 13, ground: G.BOUNCE, stretch: 0.07, color: '#ffd24a', color2: '#ff5a1c', glow: 1 },
  finespark: { mode: M.SPARK, life: [0.12, 0.24], size: [0.03, 0.048], gravity: 6, drag: 3, stretch: 0.075, color: '#fff0b0', color2: '#ff9a2e', glow: 1 },
  cold: { mode: M.SPARK, life: [0.12, 0.26], size: [0.03, 0.05], gravity: 5, drag: 3.5, stretch: 0.08, color: '#dcecff', color2: '#4a8cff', glow: 1 },
  ember: { mode: M.SPARK, life: [0.7, 1.5], size: [0.03, 0.055], gravity: -1.7, drag: 1.5, turb: 0.35, wind: 1, stretch: 0.03, color: '#ffc24a', color2: '#ff4a10', glow: 1 },
  /** white-hot heart of a blast, one drawing long */ flare: { mode: M.STAR, life: [0.1, 0.13], size: [0.5, 0.7], grow: 1.25, color: '#ffe08a', color2: '#ff8a2a', form: [10, 0.55, 0, 0] },
  /** flat glow that hangs a little */ halo: { mode: M.GLOW, life: [0.35, 0.5], size: [0.8, 1.1], grow: 1.3, color: '#ffd68a', color2: '#ffa030', opacity: 0.8, glow: 1 },
  glint: { mode: M.SPRITE, frames: [FL.GLINT], life: [0.25, 0.42], size: [0.22, 0.4], color: '#fff0b8', glow: 1 },
  needles: { mode: M.SPRITE, frames: [FL.NEEDLES], life: [0.14, 0.2], size: [0.4, 0.55], grow: 1.4, color: '#ffe27a', glow: 1 },
  flame: { mode: M.FLAME, life: [0.4, 0.7], size: [0.3, 0.5], grow: 0.8, gravity: -1.2, drag: 1.5, turb: 0.05, wind: 0.3, stretch: 0.74, color: '#ff9a1f', color2: '#ea3a12', glow: 1 },
  firefly: { mode: M.GLOW, life: [0.7, 1.3], size: [0.1, 0.17], gravity: -0.5, drag: 1, turb: 0.4, color: '#fff2a0', color2: '#ffc93c', glow: 1 },
  // ---------- blows
  /** any clean hit */ star: { mode: M.STAR, life: [0.17, 0.22], size: [0.46, 0.58], grow: 1.3, color: '#ffe06a', color2: '#ff7a1e', form: [7, 0.3, 0.75, 0.035] },
  /** a hit that counts double: bigger, more points, held for a moment */ crit: { mode: M.STAR, life: [0.36, 0.4], size: [0.92, 1.05], grow: 1.25, color: '#ffd83c', color2: '#e8321e', form: [9, 0.32, 0.6, 0.085] },
  /** armour: four long points, cold */ clang: { mode: M.STAR, life: [0.17, 0.21], size: [0.46, 0.56], grow: 1.3, color: '#dfeeff', color2: '#4f7fc4', form: [4, 0.16, 0, 0.05] },
  /** something soft: round lobes instead of points */ thud: { mode: M.STAR, life: [0.17, 0.22], size: [0.36, 0.46], grow: 1.3, color: '#fff3d6', color2: '#d99a5a', form: [6, 0.66, 0.2, 0.03] },
  ice6: { mode: M.STAR, life: [0.2, 0.26], size: [0.42, 0.54], grow: 1.25, color: '#eaf8ff', color2: '#4aa8f0', form: [6, 0.2, 0, 0.04] },
  zap: { mode: M.STAR, life: [0.13, 0.17], size: [0.5, 0.66], grow: 1.2, color: '#e6f0ff', color2: '#3f7dff', form: [5, 0.18, 0, 0.03] },
  slash: { mode: M.SLASH, life: [0.24, 0.28], size: [0.8, 0.95], grow: 1.15, color: '#ffffff', color2: '#8fb4e8', form: [1.25, 0.34, 0, 0] },
  /** short lines running out of a hit */ rays: { mode: M.RAYS, life: [0.22, 0.28], size: [1.1, 1.3], grow: 1.35, color: '#fff2c0', form: [16, 0.42, 0.6, 0] },
  pop: { mode: M.RING, life: [0.22, 0.28], size: [0.4, 0.5], grow: 2, color: '#ffffff', color2: '#ffd27a', form: [1, 0.26, 0, 0] },
} satisfies Record<string, SpriteDef>;

export const T = {
  chip: { shape: SH.CHIP, size: [0.16, 0.3], rest: 0.05, bounce: 0.4, life: [1.3, 2.6] },
  splinter: { shape: SH.SPLINTER, size: [0.28, 0.58], rest: 0.05, bounce: 0.36, life: [1.6, 3], aspect: [0.8, 0.8, 1] },
  sliver: { shape: SH.SPLINTER, size: [0.16, 0.3], rest: 0.05, bounce: 0.3, life: [0.9, 1.8], aspect: [0.7, 0.7, 1] },
  shaving: { shape: SH.SHAVING, size: [0.24, 0.4], rest: 0.2, bounce: 0.25, drag: 0.8, life: [1.6, 3] },
  bead: { shape: SH.BEAD, size: [0.15, 0.21], rest: 0.5, bounce: 0.62, life: [1.6, 3] },
  button: { shape: RS.NBUTTON, rich: true, size: [0.18, 0.26], rest: 0.17, bounce: 0.5, life: [2, 3.6] },
  brass: { shape: RS.BUTTON, rich: true, size: [0.17, 0.23], rest: 0.17, bounce: 0.5, life: [1.8, 3.2] },
  coin: { shape: SH.COINLET, size: [0.15, 0.19], rest: 0.16, bounce: 0.5, life: [1.2, 1.8] },
  sequin: { shape: SH.SEQUIN, size: [0.12, 0.18], rest: 0.08, bounce: 0.35, drag: 1.4, life: [1.3, 2.4] },
  ice: { shape: SH.ICE, size: [0.2, 0.38], rest: 0.12, bounce: 0.45, life: [0.9, 1.7] },
  pebble: { shape: SH.PEBBLE, size: [0.11, 0.24], rest: 0.34, bounce: 0.34, life: [1.2, 2.4] },
  pin: { shape: SH.PIN, size: [0.5, 0.65], rest: 0.08, bounce: 0.45, life: [1.8, 3.2] },
  scrap: { shape: SH.SCRAP, size: [0.2, 0.36], rest: 0.06, bounce: 0.05, drag: 2.4, gravity: 9, spin: 8, life: [1.6, 3] },
  patch: { shape: RS.PATCH, rich: true, size: [0.4, 0.55], rest: 0.08, bounce: 0.08, drag: 2, gravity: 9, spin: 7, life: [2.2, 3.4] },
} satisfies Record<string, DebrisDef>;

export const PLAYER = PLAYER_COLORS;
export const BUTTONS = ['#c8432f', '#e9dcc0', '#2f6f8f', '#e0a83c', '#4f7a52', '#7b3f5c'];
export const BRASS = '#f0b23c', BRASS_DEEP = '#c47f22', ENAMEL = '#ff3b2a', /** a mechanism about to strike the pests: never the red of a threat to the Lamp or a tower */ MACHINE = '#ff9a1f', GOOD = '#ffc93c', THREAD = '#e0263c', MUSIC = '#ffd45a';
/** colour sets for toss() */
const set = (a: readonly string[]): THREE.Color[] => a.map((x) => new THREE.Color(x));
export const C_BUTTONS = set(BUTTONS), C_BEADS = set(['#c8432f', '#3b7fa0', '#e6b84a', '#f1e8d4', '#5f8a4a', '#7b3f5c']);

/** What each monster leaves behind. Each of the five families falls apart in its own way: goblins drop what they had stolen, slimes splash, stone breaks, the gloom goes up in smoke, wings lose feathers and dust. */
interface Remains { chip: string; chip2: string; lint: string; lint2: string; scale?: [string, string]; chips: number; lints: number; scales: number; smoke: string; /** drops of slime */ drops?: number; /** wisps that rise */ wisps?: number; thing?: DebrisDef; n?: number; tint?: [string, string]; size: number }
const goblin = { chip: '#9a6b3f', chip2: '#6f5b3c', lint: '#b4472e', lint2: '#e0b15a', chips: 3, lints: 1, scales: 0, smoke: '#9db06f' }, slime = { chip: '#8fe6ee', chip2: '#d9fff4', lint: '#8fe6ee', lint2: '#d9fff4', chips: 0, lints: 0, scales: 0, smoke: '#bff2f2' };
const stone = { chip: '#a5a3b4', chip2: '#7b7990', lint: '#7fae5c', lint2: '#4c7f4a', chips: 2, lints: 1, scales: 0, smoke: '#b6b2a6' }, gloom = { chip: '#3a2f6e', chip2: '#6b55c4', lint: '#6b55c4', lint2: '#2a2450', chips: 0, lints: 0, scales: 0, smoke: '#6b55c4' }, wings = { chip: '#f0b2c6', chip2: '#ffffff', lint: '#f6d3de', lint2: '#c98aa4', scale: ['#ffe3ee', '#f0b2c6'] as [string, string], chips: 0, lints: 2, scales: 6, smoke: '#f0b2c6' };
export const PEST: Record<EnemyId, Remains> = perPest({
  beetle: { ...goblin, thing: T.splinter, n: 2, tint: ['#c99457', '#8a5f35'], size: 1 },
  ant: { ...goblin, chips: 1, thing: T.splinter, n: 2, tint: ['#a8b0bd', '#d43d2f'], size: 0.75 },
  earwig: { ...goblin, lint: '#4a4466', lint2: '#d8b06a', chips: 1, lints: 3, size: 1 },
  larva: { ...goblin, chips: 2, thing: T.splinter, n: 5, tint: ['#a9713d', '#6e4526'], size: 1.05 },
  weevil: { ...goblin, chips: 1, drops: 6, chip: '#1d1a26', chip2: '#4a4458', size: 1.1 },
  mold: { ...goblin, smoke: '#8ff0a8', lint: '#e9e1c8', lint2: '#5b7f5a', lints: 6, wisps: 2, thing: T.splinter, n: 3, tint: ['#7c5a3a', '#a8703a'], size: 1.7 },
  knight: { ...goblin, chips: 3, thing: T.splinter, n: 7, tint: ['#8a5a34', '#4b5163'], size: 1.3 },
  sapper: { ...goblin, chips: 1, thing: T.splinter, n: 4, tint: ['#7a3326', '#d8a13a'], size: 1 },
  dustbunny: { ...slime, drops: 12, size: 1.4 }, dustling: { ...slime, drops: 5, size: 0.8 },
  pillbug: { ...stone, thing: T.pebble, n: 5, tint: ['#b6b2a6', '#7b7990'], size: 1.15 }, woodworm: { ...stone, chips: 1, lints: 0, thing: T.pebble, n: 3, tint: ['#9a8f9c', '#6a5f78'], size: 1 },
  stag: { ...stone, chips: 8, lints: 5, thing: T.pebble, n: 10, tint: ['#b6b2a6', '#7b7990'], size: 1.9 }, centipede: { ...stone, chips: 20, lints: 14, thing: T.pebble, n: 16, tint: ['#b6b2a6', '#ffb648'], size: 2.6 },
  silverfish: { ...gloom, wisps: 3, size: 0.7 }, spiderling: { ...gloom, wisps: 2, size: 0.65 }, shade: { ...gloom, wisps: 5, scale: ['#dff2ff', '#8fb4ff'], scales: 3, size: 1.1 }, spider: { ...gloom, lint: '#f0ede6', lint2: '#b9a7ff', lints: 20, wisps: 16, size: 3 },
  moth: { ...wings, chip: '#ff8a3c', chip2: '#5a2430', lint: '#6a4a52', lint2: '#33222e', scale: ['#ffc24a', '#ff6a1e'], smoke: '#8a7f8e', lints: 2, size: 0.95 }, bats: { ...wings, lints: 1, scales: 4, size: 0.7 },
  hornet: { ...wings, chip: '#e09a1e', chip2: '#2a1a10', chips: 4, lints: 1, scale: ['#ffe9b0', '#c9a050'], scales: 5, smoke: '#f0c48a', size: 1.15 },
  balloon: { ...wings, lint: '#e9ddc4', lint2: '#b4472e', lints: 3, scales: 0, thing: T.scrap, n: 6, tint: ['#e9ddc4', '#6f8fb0'], smoke: '#e9ddc4', size: 1.5 },
  wyvern: { ...wings, scale: ['#8f7ac0', '#5d4a86'], scales: 12, lints: 2, size: 1.5 },
  mouse: { ...goblin, chip: '#8a9a78', chip2: '#b7bd94', lint: '#7b2f45', lint2: '#4b1f30', chips: 6, lints: 26, thing: { shape: RS.NBUTTON, rich: true, size: [0.18, 0.28], rest: 0.17, bounce: 0.5, life: [2.4, 4] }, n: 14, size: 3.6 },
  hawkmoth: { ...wings, chip: '#3b2f5e', chip2: '#ffd76a', lint: '#cfc4e6', lint2: '#574a7c', scale: ['#f0c766', '#4a3a6e'], lints: 20, scales: 50, size: 3 },
  dragon: { ...wings, chip: '#e9e6ee', chip2: '#4a4458', lint: '#d6d3de', lint2: '#6a6478', scale: ['#ffffff', '#8a8498'], chips: 14, lints: 24, scales: 30, smoke: '#b9b5c6', size: 3.4 },
});

const WHITE = col('#ffffff');
/** who rings when struck: stone, and the door with its irons */
const HARD: Partial<Record<EnemyId, true>> = { pillbug: true, woodworm: true, stag: true, centipede: true, knight: true };
/** direction of the blow for the drawings below; set by whoever knows it, zero = unknown */
export const BLOW = { x: 0, y: 0, z: 0 };
/** the stroke that has just landed was the heavy one */
export const BLADE = { heavy: false };
const blow = (c: Core, d: SpriteDef, x: number, y: number, z: number, size = 1, c1?: THREE.Color | null, c2?: THREE.Color | null, delay = 0): void => c.sprites.emit(d, x, y, z, BLOW.x, BLOW.y, BLOW.z, size, c1, c2, delay);
/** things thrown on along the blow, in a cone */
function spray(c: Core, d: SpriteDef, n: number, x: number, y: number, z: number, v: number, size = 1, c1?: THREE.Color | null, c2?: THREE.Color | null): void {
  const l = len2(BLOW.x, BLOW.z), ux = l ? BLOW.x / l : 0, uz = l ? BLOW.z / l : 0; if (!l) { c.puff(d, n, x, y, z, v, v * 0.7, 0.05, size, c1, c2); return; }
  for (let i = c.sprites.count(n); i > 0; i--) { const s = rnd(-0.75, 0.75), k = v * rnd(0.5, 1.1); c.sprites.emit(d, x, y, z, (ux - uz * s) * k, rnd(0.05, 0.75) * v, (uz + ux * s) * k, size, c1, c2); }
}

// ---------------------------------------------------------------- hits
/** r = what it hits, few = a crowded moment: only the one shape that says "hit" */
export function hit(c: Core, src: string, x: number, y: number, z: number, crit: boolean, r: Remains | undefined, few: boolean, hard = false): void {
  const chip = r ? col(Math.random() < 0.6 ? r.chip : r.chip2) : col('#7a5a3c'), s = 0.85 + Math.min(0.5, (r?.size ?? 1) * 0.16), q = few ? 0.8 : 1;
  if (crit) { // one big star that stands still for a moment, and lines running away from it
    blow(c, P.crit, x, y, z, s * q, src === 'spark' ? col('#e6f0ff') : src === 'frost' ? col('#eaf8ff') : null, src === 'spark' ? col('#2f62ff') : src === 'frost' ? col('#2f8fe8') : null); if (!few) { blow(c, P.rays, x, y, z, s); spray(c, P.spark, 4, x, y, z, 6); if (r?.chips) c.toss(T.chip, 2, x, y, z, 3, 4, chip, chip, 0.8 * s); c.flash(x, y + 0.2, z, '#ffcf80', 3.5, 4, 0.12); } return;
  }
  switch (src) {
    case 'arrow': case 'bolt': case 'needle': {
      const needle = src === 'needle', k = (src === 'bolt' ? 1.2 : needle ? 0.78 : 0.95) * s * q;
      if (hard) { blow(c, P.clang, x, y, z, k); if (!few) spray(c, P.finespark, 3, x, y, z, 6, 1, col('#ffffff'), col('#7fb0f0')); }
      else { blow(c, P.star, x, y, z, k, needle ? col('#ffd9dc') : null, needle ? col('#d8263c') : null); if (!few && r && !r.chips) spray(c, P.lint, 1.5, x, y, z, 2.2, 0.8, col(r.lint), col(r.lint2)); }
      if (!few && r?.chips && Math.random() < 0.6) c.toss(T.chip, 1, x, y, z, 2.2, 3, chip, chip, 0.62 * s); break; }
    case 'fire': if (Math.random() < 0.45) c.puff(P.flame, 1, x, y + 0.1, z, 0.2, 0.6, 0.2, 0.75 * q); if (!few) c.puff(P.ember, 0.6, x, y + 0.2, z, 0.5, 1.2, 0.2, 0.9); break;
    case 'blast': blow(c, P.thud, x, y, z, s * q, col('#fff0c0'), col('#ff8a2a')); if (!few && r?.chips) c.toss(T.chip, 1, x, y, z, 2.6, 3.6, chip, chip, 0.7 * s); break;
    case 'frost': blow(c, P.ice6, x, y, z, s * q); if (!few) c.puff(P.rime, 1.5, x, y, z, 1.4, 1.6, 0.15, 0.9); break;
    case 'beam': if (Math.random() < 0.5) blow(c, P.star, x, y, z, 0.62 * s * q, col('#fff6b0'), col('#ffae1e')); else if (!few) c.puff(P.finespark, 1.2, x, y, z, 3.4, 2.6, 0.04, 0.9); break;
    case 'spark': blow(c, P.zap, x, y, z, s * q); if (!few) c.puff(P.cold, 3, x, y, z, 5, 3, 0.05); break;
    case 'smoke': if (Math.random() < 0.2 * q) c.puff(P.lavender, 1, x, y, z, 0.4, 0.4, 0.2, 0.5, null, null, 0, 0.6); break;
    case 'melee': blow(c, P.slash, x, y, z, s * q); if (!few) { blow(c, hard ? P.clang : P.star, x, y, z, 0.6 * s); if (r?.chips) c.toss(T.chip, 1, x, y, z, 2, 2.6, chip, chip, 0.6 * s); } break;
    case 'blade': blow(c, P.slash, x, y, z, (BLADE.heavy ? 1.9 : 1.35) * s * q, WHITE, col('#ffb930')); if (BLADE.heavy) blow(c, P.thud, x, y, z, 1.35 * s * q, col('#fff6da'), col('#ffb02e')); if (!few) { if (!BLADE.heavy) blow(c, hard ? P.clang : P.star, x, y, z, 0.72 * s); spray(c, P.finespark, BLADE.heavy ? 5 : 2, x, y, z, 7, 1.1); if (r?.chips) c.toss(T.chip, BLADE.heavy ? 2 : 1, x, y, z, 2.6, 3.4, chip, chip, 0.7 * s); } break;
    case 'ink': if (Math.random() < (few ? 0.4 : 0.8)) blow(c, P.thud, x, y, z, 0.8 * s * q, col('#b48aff'), col('#3a1f9e')); break;
    case 'thorn': blow(c, P.slash, x, y, z, 0.7 * s * q, col('#fff0d0'), col('#a8642a')); break;
    case 'mech': blow(c, P.thud, x, y, z, 1.25 * s * q); if (!few && r?.chips) c.toss(T.chip, 1, x, y, z, 3, 4, chip, chip, 0.7 * s); break;
  }
}

/** Seconds from the `die` event to the moment the body bursts: a little before `dieDur` of each (view/pests draws the fall and the puff). */
const POP = 0.22, LATER: Partial<Record<EnemyId, number>> = { stag: 0.38, hornet: 0.46, balloon: 0.9, wyvern: 0.92, hawkmoth: 2.2, spider: 2.9, centipede: 3.3, mouse: 3.6, dragon: 3.6 };
/** … and until the first of the bosses has gone down: whoever wants it to the point asks `fallOf` */
export const FALL = 2.3;
export const fallOf = (type: EnemyId): number => LATER[type] ?? POP;
/** those who fly and take their time go to pieces on the ground */
const FELL: Partial<Record<EnemyId, true>> = { hornet: true, balloon: true, wyvern: true };
/** what a monster was made of flies off, at the moment it bursts */
export function death(c: Core, type: EnemyId, x: number, y: number, z: number, scale: number, few: boolean): void {
  const r = PEST[type], s = r.size * scale, t = fallOf(type), g = FELL[type] ? Math.min(y, c.y(x, z)) : y; if (ENEMIES[type].boss) { c.later(t, () => { parts(c, type, r, x, g, z, s, 1, 0); bossFall(c, r, x, g + 0.3 * s, z, s); }); return; }
  parts(c, type, r, x, g, z, s, few ? 0.5 : 1, t); if (scale > 1.25) { c.puff(P.foil, 9, x, g + 0.5 * s, z, 1.8, 3.2, 0.2, 1.3, null, null, t); c.sprites.emit(P.pop, x, g + 0.5 * s, z, 0, 0, 0, 1.3 + 0.3 * s, WHITE, col('#ffc93c'), t); } // a crown falls
}
const INK_STAR = col('#fff3b8'), MINT = col('#9dffd8');
function parts(c: Core, type: EnemyId, r: Remains, x: number, y: number, z: number, s: number, k: number, t: number): void {
  const h = y + 0.3 * s, a = col(r.chip), b = col(r.chip2), kin = ENEMIES[type].kin, big = s > 2.2;
  c.puff(P.dust, big ? 12 : 1.6 * k, x, y + 0.1, z, 2 + s * 0.6, 0.5 + s * 0.3, 0.16 * s, 0.5 + 0.3 * s, col(r.smoke), null, t, big ? 1.4 : 0.85);
  if (r.chips) c.toss(T.chip, r.chips * 0.7 * k, x, h, z, 2 + s * 0.7, 3.6 + s * 0.6, a, b, 0.95 + s * 0.2, t);
  if (r.lints) c.puff(P.lint, r.lints * 0.5 * k, x, h, z, 2.6 + s * 0.4, 2.2 + s * 0.4, 0.2 * s, 0.85 + s * 0.2, col(r.lint), col(r.lint2), t);
  if (r.scale) c.puff(P.scale, r.scales * 0.5 * k, x, h, z, 2.6 + s * 0.3, 2.4 + s * 0.3, 0.2 * s, 0.9 + s * 0.2, col(r.scale[0]), col(r.scale[1]), t);
  if (r.drops) { c.puff(P.drop, r.drops * k, x, h, z, 2.4 + s * 0.5, 3.4, 0.16 * s, 1.5, a, b, t); if (kin === 'slime') c.sprites.emit(P.crown, x, y + 0.12, z, 0, 0, 0, 0.9 * s + 0.4, b, a, t); }
  if (r.wisps) c.puff(P.wisp, r.wisps * k, x, h, z, 0.7 + s * 0.2, 0.9, 0.24 * s, 1.2 + s * 0.2, col(r.smoke), col(r.lint2), t);
  if (r.thing) c.toss(r.thing, (r.n ?? 3) * k, x, h, z, 2.4 + s * 0.4, 4 + s * 0.4, type === 'mouse' ? C_BUTTONS : col(r.tint![0]), type === 'mouse' ? undefined : col(r.tint![1]), 1, t);
  if (kin === 'goblin' && !big && k >= 1) c.puff(P.glint, 2, x, h + 0.2, z, 1.1, 1.3, 0.25 * s, 0.9, INK_STAR, null, t); // two stars before its eyes
  if (kin === 'gloom' && !big && k >= 1) c.puff(P.firefly, 2, x, h + 0.2, z, 0.25, 0.3, 0.1, 0.9, MINT, null, t); // the eyes go last
  if (type === 'spider' || type === 'spiderling') c.puff(WEBLET, type === 'spider' ? 8 : 1, x, h, z, 2.4, 2, 0.3, 1.5, WHITE, null, t);
}
const WEBLET: SpriteDef = { ...P.lint, frames: [FL.WEB] };
/** the big one: a star over half the road, three rings, then it rains brass for a second */
function bossFall(c: Core, r: Remains, x: number, y: number, z: number, s: number): void {
  c.sprites.emit(P.crit, x, y + 0.5, z, 0, 0, 0, 2.6 + s * 0.4, null, null, 0, 1.5); c.sprites.emit(P.rays, x, y + 0.5, z, 0, 0, 0, 3.4 + s * 0.4, null, null, 0.06, 1.8); c.decals.add(D.BURST, x, z, 8 + s, col('#fff0c8'), 0.6, { p: 1, alpha: 0.85 }); c.overlay.tone(x, y, z, '#35204a', 0.42, 0, 7 + s);
  c.flash(x, y + 1, z, '#ffdca8', 26, 13, 0.5); groundWave(c, x, z, 6 + s, c.dust, 1); c.decals.add(D.RING, x, z, 9 + s, col('#ffd98a'), 0.9, { p: 1, delay: 0.12 });
  for (let i = 0; i < 6; i++) c.later(0.12 + i * 0.15, () => { const a = Math.random() * 6.28, d = Math.random() * s * 0.6, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; c.sprites.emit(P.star, px, y + rnd(0, s * 0.5), pz, 0, 0, 0, 1.5); c.puff(P.dust, 3, px, y, pz, 2.4, 2, 0.3, 1.6, col(r.smoke), null, 0, 1.2); c.puff(P.lint, 3, px, y, pz, 3, 3, 0.4, 1.3, col(r.lint), col(r.lint2)); c.toss(T.brass, 3, px, y, pz, 3, 6, col(BRASS)); c.toss(T.button, 2, px, y, pz, 3, 6, C_BUTTONS); });
  c.later(0.35, () => c.puff(P.petal, 26, x, y + 2.5, z, 3.5, 4, 1.5, 1.3));
}

// ---------------------------------------------------------------- blasts
/** a ring over the ground with balls of dust running behind it: the backbone of every heavy hit */
export function groundWave(c: Core, x: number, z: number, r: number, color: THREE.Color, k = 1): void {
  c.wheel(P.skirt, (4 + r * 1.7) * k, x, z, Math.min(0.5, r * 0.2), 0.16, r * 3.1, 0.35, 0, 0.8 + r * 0.13, color, null, 0, 1);
  c.decals.add(D.RING, x, z, r * 1.12, color, 0.45 + r * 0.04);
}
export function mortar(c: Core, x: number, y: number, z: number, r: number, bead: boolean): void {
  const q = Math.max(0.6, r / 2.4); groundWave(c, x, z, r, c.dust, bead ? 0.6 : 1); c.sprites.emit(P.flare, x, y + 0.45, z, 0, 1, 0, 2 * q); c.decals.add(D.RING, x, z, r * 0.95, col('#ffb03a'), 0.3, { p: 1 });
  c.puff(P.soot, bead ? 2 : 4, x, y + 0.35, z, 1.5 * q, 3 * q, 0.3, (bead ? 0.95 : 1.3) * q); c.puff(P.dust, bead ? 2 : 3, x, y + 0.2, z, 1.8 * q, 2.6 * q, 0.3, 1.3 * q, c.dust);
  if (bead) c.toss(T.bead, 6, x, y + 0.2, z, 4.2 * q, 5.4, C_BEADS, undefined, 0.95); else { c.toss(T.button, 5, x, y + 0.2, z, 4 * q, 6.4, C_BUTTONS); c.toss(T.brass, 2, x, y + 0.2, z, 3.4 * q, 6, col(BRASS)); }
  c.puff(P.spark, 5, x, y + 0.2, z, 5 * q, 5, 0.1); c.decals.add(D.SCORCH, x, z, r * 0.62, c.dustDark, 4, { alpha: bead ? 0.6 : 0.85, p: 1 }); c.flash(x, y + 0.9, z, '#ffb566', 9 * q, 5 + r, 0.2);
}
export function ironSlam(c: Core, x: number, y: number, z: number, r: number): void {
  c.decals.add(D.CRACK, x, z, r * 1.05, c.dustDark, 5.5); c.decals.add(D.BURST, x, z, r * 1.5, col('#fff4d8'), 0.4, { p: 1, alpha: 0.9 }); c.sprites.emit(P.star, x, y + 0.5, z, 0, 1, 0, 3.2, null, null, 0, 1.2); groundWave(c, x, z, r, c.dust, 1.2); c.decals.add(D.RING, x, z, r * 0.8, col('#ffc24a'), 0.4, { p: 1, delay: 0.05 });
  c.wheel(P.steam, 7, x, z, 0.75, 0.2, 4, 1.7, 0, 1.15); c.toss(T.pebble, 12, x, y + 0.15, z, 5, 7, c.dustDark, c.dust, 1.2); c.toss(T.splinter, 4, x, y + 0.15, z, 4, 6, col('#d9a868'), col('#9a6434')); c.puff(P.spark, 10, x, y + 0.2, z, 7, 5, 0.3, 1.1); c.flash(x, y + 1, z, '#ffc98a', 12, 9, 0.22);
}
/** flames roll outward from a centre (Bonfire, Last Match) */
export function bonfire(c: Core, x: number, z: number, r: number): void {
  const y = c.y(x, z); c.flash(x, y + 1.6, z, '#ff9a3c', 50, r * 2.3, 0.75, 0.15); c.decals.add(D.SCORCH, x, z, r * 0.95, col('#6a4030'), 7, { p: 1 }); c.decals.add(D.RING, x, z, r * 1.1, col('#ff7a1e'), 0.55, { p: 1 }); c.decals.add(D.RING, x, z, r * 0.8, col('#ffd23c'), 0.5, { p: 1, delay: 0.08 }); c.decals.add(D.BURST, x, z, r * 1.3, col('#ffcf5a'), 0.5, { p: 1 });
  for (let i = 0; i < 4; i++) c.later(i * 0.06, () => { const n = c.sprites.count(5 + i * 2), o = Math.random() * 6.28; for (let j = 0; j < n; j++) { // a wall of tongues runs outward, tall ones between short ones
    const a = o + (j + rnd(-0.25, 0.25)) / n * 6.2832, d = 0.5 + i * r * 0.25, v = r * 0.75, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; c.sprites.emit(P.flame, px, c.y(px, pz), pz, Math.cos(a) * v, 1.2, Math.sin(a) * v, j % 2 ? 2.5 - i * 0.15 : 1.5, null, null, 0, 1.1); } });
  c.wheel(P.flame, 5, x, z, 1.5, 0.1, 0.9, 2, 0, 2.6, null, null, 0, 1.1); c.wheel(P.soot, 4, x, z, r * 0.7, 0.8, r * 0.6, 2.4, 0.4, 1.4, null, null, 0.18); c.puff(P.ember, 14, x, y + 0.4, z, r * 0.95, 4.2, 1, 1.15); c.puff(P.spark, 16, x, y + 0.5, z, r * 1.5, 6.5, 0.4, 1.2);
}
export function frostPulse(c: Core, x: number, z: number, r: number): void {
  const y = c.y(x, z); c.decals.add(D.FROSTRING, x, z, r, col('#bfe2ff'), 0.75, { alpha: 0.92 }); c.decals.add(D.RING, x, z, r * 1.06, col('#bfe6ff'), 0.45, { p: 1 }); c.wheel(P.mist, 4 + r, x, z, 0.8, 0.2, r * 2.1, 0.2, 0.5, 0.95 + r * 0.05); c.wheel(P.rime, 5 + r * 1.3, x, z, 0.8, 0.5, r * 1.6, 1.5, 1.2, 1.15); c.puff(P.rime, 3, x, y + 2.4, z, 1.6, 1.6, 0.6, 1.3); c.flash(x, y + 1.6, z, '#a9d2ff', 5, r + 2, 0.35);
}
/** staff lines run out over the ground, a few notes ride along */
export function musicPulse(c: Core, x: number, z: number, r: number, lullaby: boolean): void {
  c.decals.add(D.STAVES, x, z, r, col(lullaby ? '#aab8ff' : '#ffd45a'), 1.3, { alpha: 0.95 }); c.wheel(lullaby ? P.note : P.noteBrass, 3.4, x, z, 0.7, 2, 1.7, 1.5, 0.9, 1);
}
export function splash(c: Core, x: number, y: number, z: number, s: number): void {
  const f = c.plop(x, z, 0.35 + s * 0.4, Math.min(5, s * 1.1)), q = f === 'water' ? 0.8 : 1; // the solver makes the waves, the crown is drawn
  if (f === 'lava') { c.puff(P.spark, 6 * s, x, y + 0.05, z, 2.4 * s, 4 * Math.sqrt(s), 0.05, 1.2); c.puff(P.flame, 2, x, y, z, 0.4, 0.8, 0.1, 1.1 * s); c.puff(P.soot, 1, x, y + 0.2, z, 0.3, 1, 0.1, 0.6 * s); return; }
  c.sprites.emit(P.crown, x, y + 0.36 * s * q, z, 0, 0.2, 0, 1.25 * s * q); c.puff(P.drop, 4 * q, x, y + 0.05, z, 1.8 * s, 3.4 * Math.sqrt(s), 0.05, s); if (f !== 'water') c.decals.add(D.RIPPLE, x, z, 1.1 * s, col('#e6f3f8'), 0.8, { p: 0.4 }).y = y;
}

// ---------------------------------------------------------------- building
export function build(c: Core, x: number, z: number, big: boolean): void {
  const y = c.y(x, z); groundWave(c, x, z, 2.2, c.dust, 1.1); c.decals.add(D.BURST, x, z, 3, col('#fff2cc'), 0.45, { p: 1 });
  for (let i = 0; i < (big ? 5 : 4); i++) c.later(i * 0.13, () => { // hammer knocks around the frame
    const a = i * 2.1 + Math.random(), px = x + Math.cos(a) * 0.95, pz = z + Math.sin(a) * 0.95, py = y + 0.4 + i * 0.45; c.sprites.emit(P.star, px, py, pz, 0, 0, 0, 1.05); c.puff(P.sawdust, 6, px, py, pz, 1.8, 2, 0.1); c.toss(T.sliver, 1, px, py, pz, 2, 3, col('#f0ca90'), col('#b8884a')); c.puff(P.curl, 1, px, py, pz, 1.3, 2.2, 0.1); if (!i) c.toss(T.pin, 2, px, py, pz, 1.8, 4, C_BUTTONS); });
}
export function upgrade(c: Core, x: number, z: number, level: number): void {
  const y = c.y(x, z), top = level >= BRANCH_LEVEL, k = top ? 1.5 : 1; c.decals.add(D.RING, x, z, top ? 4.4 : 3, col('#ffc93c'), 0.55, { p: 1 }); c.decals.add(D.BURST, x, z, top ? 5.5 : 3.8, col('#ffe9a0'), 0.55, { p: 1 }); c.wheel(P.foil, 12 * k, x, z, 1.25, 0.25, 0.6, 4.4, 2.6, 1.15); c.toss(T.sequin, 5 * k, x, y + 1.2, z, 2.2, 5, col(BRASS), col(BRASS));
  c.sprites.emit(P.rays, x, y + 1.8, z, 0, 0, 0, top ? 2.6 : 1.9, col('#ffe27a'), null, 0, 1.3); c.wheel(P.glint, 4 * k, x, z, 0.9, 1.6, 0.4, 1.2, 0.6, 1.1, null, null, 0.2); c.flash(x, y + 2.2, z, '#ffd98a', 9 * k, 7, 0.45);
  if (top) { c.toss(T.brass, 5, x, y + 2, z, 2.6, 6, col(BRASS)); c.later(0.16, () => c.decals.add(D.RING, x, z, 3, col('#fff0b0'), 0.55, { p: 1 })); }
}
export function sell(c: Core, x: number, z: number, gold: number): void {
  const y = c.y(x, z); c.sprites.emit(P.pop, x, y + 1, z, 0, 0, 0, 2.2); c.wheel(P.skirt, 7, x, z, 0.8, 0.15, 3.4, 0.6, 0, 1.2, c.dust); c.toss(T.splinter, 6, x, y + 1.2, z, 3, 4.6, col('#d9a868'), col('#9a6434')); c.puff(P.sawdust, 8, x, y + 1, z, 2.4, 2.4, 0.6); c.toss(T.coin, Math.min(14, 4 + gold / 12), x, y + 1, z, 2.2, 6.5, col(BRASS));
}
export function broke(c: Core, x: number, z: number): void {
  const y = c.y(x, z); c.sprites.emit(P.crit, x, y + 0.7, z, 0, 0, 0, 1.4); groundWave(c, x, z, 2.6, c.dust, 1.3); c.toss(T.splinter, 12, x, y + 0.5, z, 4.4, 5.6, col('#c99a62'), col('#8a5a33'), 1.15); c.toss(T.pin, 6, x, y + 0.6, z, 4, 6, C_BUTTONS); c.puff(P.sawdust, 12, x, y + 0.5, z, 3.4, 3, 0.4);
}
export function web(c: Core, x: number, z: number, r: number, dur: number): void {
  const y = c.y(x, z); c.decals.add(D.WEB, x, z, r, WHITE, dur, { alpha: 0.95 }); c.sprites.emit(P.pop, x, y + 0.6, z, 0, 0, 0, 1.6); c.puff(WEBLET, 3, x, y + 1, z, 1.4, 1.4, 0.5, 1.8, WHITE); c.puff(P.fibre, 4, x, y + 1, z, 2, 1.6, 0.4, 1.2, WHITE);
}
/** what holds a tower still, drawn differently for each reason */
export function jam(c: Core, kind: string, x: number, z: number, dur: number): void {
  const y = c.y(x, z);
  if (kind === 'web') web(c, x, z, 1.9, dur);
  else if (kind === 'sting') { c.sprites.emit(P.crit, x, y + 1.8, z, 0, -1, 0, 1.1, col('#f4ff9a'), col('#7fae1e')); c.decals.add(D.STATIC, x, z, 1.8, col('#c8e04a'), dur, { alpha: 0.9 }); }
  else if (kind === 'dust') { c.decals.add(D.DUST, x, z, 2, c.dust, dur); c.wheel(P.skirt, 6, x, z, 0.6, 0.6, 1.6, 1.2, 1.4, 1.3, c.dust); }
  else if (kind === 'knock') { c.sprites.emit(P.crit, x, y + 1.2, z, 0, 0, 0, 1.5); c.decals.add(D.CRACK, x, z, 2.2, c.dustDark, dur); groundWave(c, x, z, 2.2, c.dust, 1); }
  else { c.decals.add(D.STICKY, x, z, 1.8, col('#d9a02c'), dur); c.puff(P.drop, 6, x, y + 1, z, 1.8, 2.4, 0.5, 1.4, col('#f0b83c'), WHITE); }
}
/** works again */
export function free(c: Core, x: number, z: number): void { const y = c.y(x, z); c.sprites.emit(P.pop, x, y + 1.4, z, 0, 0, 0, 2.2, WHITE, col('#8fe0a0')); c.sprites.emit(P.rays, x, y + 1.4, z, 0, 0, 0, 1.6, col('#e8ffe0')); c.wheel(P.glint, 4, x, z, 0.8, 1.4, 0.8, 1.6, 0.6, 1); c.decals.add(D.RING, x, z, 2.4, col('#a8f0b4'), 0.45, { p: 1 }); }
/** coins or notes jump from a till and are collected in mid-air */
export function income(c: Core, x: number, z: number, value: number): void {
  const y = c.y(x, z) + 1.7, n = Math.min(10, 3 + Math.round(value / 7)); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28; const id = c.debris.spawn(TILL[i], x, y, z, Math.cos(a) * rnd(0.7, 2.2), rnd(5, 7.6), Math.sin(a) * rnd(0.7, 2.2), col(BRASS), col(BRASS), 1.15, i * 0.05); c.debris.collect(id, x, y + 2.6, z); }
  c.sprites.emit(P.pop, x, y + 0.2, z, 0, 0, 0, 1.3, WHITE, col('#ffc93c')); c.puff(P.foil, 5, x, y, z, 1.4, 4, 0.2); c.puff(P.glint, 2, x, y + 1.6, z, 0.4, 0.4, 0.5, 1.1, null, null, 0.8); c.flash(x, y + 0.8, z, '#ffd98a', 4, 4.5, 0.4);
}
const TILL: readonly DebrisDef[] = Array.from({ length: 10 }, (_, i) => ({ ...T.coin, life: [0.95 + i * 0.05, 1.1 + i * 0.05] as const }));
export function pickup(c: Core, kind: string, x: number, y: number, z: number): void {
  if (kind === 'oil') { c.sprites.emit(P.pop, x, y, z, 0, 0, 0, 1.2, WHITE, col('#7fd0ff')); c.puff(P.drop, 4, x, y, z, 1.6, 2.4, 0.2, 1.1, col('#7fd0ff'), col('#dff4ff')); c.puff(P.firefly, 4, x, y, z, 0.8, 1.4, 0.3, 0.9); return; }
  if (kind === 'spark') { c.sprites.emit(P.zap, x, y, z, 0, 0, 0, 1.1); c.puff(P.cold, 5, x, y, z, 3.4, 2.6, 0.1); return; }
  const big = kind === 'bigcoin'; c.sprites.emit(P.glint, x + rnd(-0.15, 0.15), y + rnd(-0.1, 0.2), z, 0, 0.8, 0, big ? 1.7 : 0.95); if (big) { c.sprites.emit(P.pop, x, y, z, 0, 0, 0, 1.4, WHITE, col('#ffc93c')); c.puff(P.foil, 7, x, y, z, 1.5, 2.2, 0.15, 1.1); }
}

// ---------------------------------------------------------------- the Lamp, waves
/** the one hit that matters: a shock at the Lamp that can be seen from anywhere (the edge of the picture is done by the overlay) */
export function lampHit(c: Core, lx: number, ly: number, lz: number, x: number, z: number, dmg: number): void {
  const k = Math.min(1.6, 0.8 + dmg * 0.08), dx = lx - x, dz = lz - z, l = len2(dx, dz) || 1; c.flash(lx, ly, lz, '#ff7a4a', 30 * k, 15, 0.5); c.sprites.emit(P.crit, lx, ly, lz, dx / l, 0, dz / l, 2 * k, col('#fff0c0'), col('#ff2f1e'), 0, 1.15); c.sprites.emit(P.rays, lx, ly, lz, 0, 0, 0, 3 * k, col('#ff5a3c'), null, 0.04, 1.3);
  c.decals.add(D.RING, lx, lz, 7 * k, col('#ff4a2e'), 0.6, { p: 1 }); c.decals.add(D.RING, lx, lz, 4.4 * k, col('#ffb04a'), 0.5, { p: 1, delay: 0.09 }); c.decals.add(D.BURST, lx, lz, 8 * k, col('#ff6a44'), 0.5, { p: 1, alpha: 0.9 }); c.puff(P.spark, 10 * k, lx, ly, lz, 6, 4.5, 0.3, 1.2); c.toss(T.ice, 4, lx, ly, lz, 3, 4, col('#ffe6b0'), WHITE, 0.8);
  c.sprites.emit(P.star, x, c.y(x, z) + 0.6, z, dx / l, 0.2, dz / l, 1.2);
}
/** the gate wakes: rings hum out of it, dust falls from the lintel */
export function horn(c: Core, x: number, z: number, dx: number, dz: number, big: boolean): void {
  const px = x + dx * 1.6, pz = z + dz * 1.6, y = c.y(px, pz); c.decals.add(D.RIPPLE, px, pz, big ? 7 : 4.6, big ? col('#ff8a5a') : col('#fff0c8'), 1.1, { p: 0.4 }); for (let i = c.sprites.count(big ? 12 : 7); i > 0; i--) { const s = rnd(-1.4, 1.4), v = rnd(1.5, big ? 6 : 4.4); c.sprites.emit(P.skirt, x + dx * rnd(0.6, 2) - dz * s, y + 0.2, z + dz * rnd(0.6, 2) + dx * s, dx * v, 0.3, dz * v, big ? 1.5 : 1.15, c.dust, null, Math.random() * 0.3); }
  c.puff(P.paper, 2, px, y + 0.4, pz, 2, 2.4, 1);
}
const CONFETTI = set(['#fff4dc', '#e8443a', '#ffc93c', '#2f8fd0', '#ff9ab8']);
export function waveClear(c: Core, lx: number, ly: number, lz: number, perfect: boolean): void {
  const g = col('#ffd45a'); c.decals.add(D.RING, lx, lz, 10, g, 0.9, { p: 1 }); if (perfect) c.decals.add(D.RING, lx, lz, 7, col('#fff6d0'), 0.8, { p: 1, delay: 0.12 }); c.decals.add(D.BURST, lx, lz, perfect ? 10 : 7.5, col('#ffe9a0'), 0.7, { p: 1, alpha: 0.9 }); c.sprites.emit(P.rays, lx, ly + 0.5, lz, 0, 0, 0, 3.2, g, null, 0, 1.8);
  const n = (perfect ? 34 : 20) * Math.min(1, c.sprites.k); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = rnd(1.5, 5); c.sprites.emit(i % 3 ? P.paper : P.foil, lx, ly + 0.5, lz, Math.cos(a) * v, rnd(4, 8.5), Math.sin(a) * v, 1.2, i % 3 ? CONFETTI[i % 5] : null, null, Math.random() * 0.2, 1.3); } c.flash(lx, ly + 0.6, lz, '#ffd08a', 20, 13, 0.9);
}
/** a boss steps out: three steps that shake dust from the shelf, and the room darkens around it */
export function bossEntrance(c: Core, x: number, z: number): void {
  const y = c.y(x, z); c.overlay.tone(x, y + 1, z, '#2a1838', 0.42, 0, 6.5); c.decals.add(D.BURST, x, z, 9, col('#ff6a44'), 0.8, { p: 1, alpha: 0.9 });
  for (let i = 0; i < 3; i++) c.later(i * 0.42, () => { groundWave(c, x + rnd(-0.5, 0.5), z + rnd(-0.5, 0.5), 4.5 + i * 1.6, c.dust, 1); c.toss(T.pebble, 7, x, y + 0.1, z, 4, 6, c.dustDark, c.dust, 1.2); }); c.flash(x, y + 2, z, '#ffd9b0', 8, 10, 0.4);
  for (let i = 0; i < 20 * c.sprites.k; i++) c.sprites.emit(i % 4 ? P.paper : P.lint, x + rnd(-9, 9), y + rnd(7, 11), z + rnd(-7, 7), 0, -0.6, 0, 0.9, c.dust, c.dustDark, Math.random() * 1.2, 1.5);
}

// ---------------------------------------------------------------- heroes
export function dash(c: Core, x: number, z: number, dir: number): void {
  const sx = Math.sin(dir), sz = Math.cos(dir), y = c.y(x, z); c.sprites.emit(DASHLINES, x + sx * 0.4, y + 0.8, z + sz * 0.4, sx, 0, sz, 1); for (let i = c.sprites.count(4); i > 0; i--) { const s = rnd(-1, 1), v = rnd(1, 3.4); c.sprites.emit(P.dust, x - sx * 0.2, y + 0.12, z - sz * 0.2, -sx * v + sz * s * 1.1, rnd(0.3, 1.3), -sz * v - sx * s * 1.1, 1, c.dust, null, 0, 0.8); }
}
const DASHLINES: SpriteDef = { ...P.rays, form: [22, 0.5, 1, 0], color: '#ffffff', size: [1.2, 1.3] };
export function heroQ(c: Core, h: HeroId, x: number, z: number, dir: number, reach: number, loud = 1): void {
  const sx = Math.sin(dir), sz = Math.cos(dir), y = c.y(x, z), mine = loud > 0.9;
  if (h === 'linnea') { // arrows go up as one sheaf of lines
    c.decals.add(D.BURST, x, z, 2.6, col('#e6ffb0'), 0.4, { p: 1 }); c.sprites.emit(P.pop, x, y + 1.7, z, 0, 0, 0, 1.5, WHITE, col('#9ad04a')); c.puff(P.leaf, 7, x, y + 1.6, z, 1.8, 4.6, 0.3, 1.1, col('#b4d84e'), col('#6a9a2c')); for (let i = 0; i < 11; i++) c.sprites.emit(SHEAF, x + rnd(-0.3, 0.3), y + 1.7, z + rnd(-0.3, 0.3), sx * rnd(0, 3) + rnd(-1, 1), rnd(17, 23), sz * rnd(0, 3) + rnd(-1, 1), 1, null, null, i * 0.022);
  } else if (h === 'tinn') { // one line through everything: a gouge, a white-hot streak, rings where it breaks the air
    const L = reach; c.decals.add(D.LINE, x + sx * L / 2, z + sz * L / 2, 1.9, c.dust, 1.1, { rot: dir, hz: L / 2 }); c.later(0, () => c.streak(x + sx * 0.6, y + 1.1, z + sz * 0.6, x + sx * L, c.y(x + sx * L, z + sz * L) + 1, z + sz * L, 0.42, col('#ffb52e'), 0.26)); c.sprites.emit(P.crit, x + sx * 1.1, y + 1.1, z + sz * 1.1, sx, 0, sz, 1.5); if (mine) c.sprites.emit(P.rays, x + sx, y + 1.1, z + sz, sx, 0, sz, 2.4, col('#ffe9a8'));
    for (let i = 1; i < 5; i++) { const px = x + sx * L * i / 5, pz = z + sz * L * i / 5; c.sprites.emit(P.pop, px, c.y(px, pz) + 1.1, pz, 0, 0, 0, 1.4, WHITE, col('#ffc24a'), i * 0.03); } for (let i = c.sprites.count(14); i > 0; i--) { const t = Math.random(), s = i % 2 ? -1 : 1, px = x + sx * L * t, pz = z + sz * L * t, v = rnd(1.6, 4); c.sprites.emit(P.skirt, px, c.y(px, pz) + 0.18, pz, sz * s * v + sx * 2, rnd(0.3, 1.4), -sx * s * v + sz * 2, 1.15, c.dust, null, t * 0.1); }
    BLOW.x = sx; BLOW.y = 0; BLOW.z = sz; spray(c, P.spark, 9, x + sx, y + 1.1, z + sz, 11, 1.2); BLOW.x = BLOW.z = 0; c.flash(x + sx, y + 1.3, z + sz, '#ffd08a', 16, 9, 0.18);
  } else if (h === 'flint') { // struck along the ground: a brush of fire with sparks off the end
    const L = reach < 12 ? reach : 7.5; c.stroke(x, y + 0.35, z, x + sx * L, c.y(x + sx * L, z + sz * L) + 0.35, z + sz * L, 0.62, col('#ff7a1e'), 0.5); c.sprites.emit(P.crit, x, y + 0.7, z, -sx, 0.2, -sz, 1.3, col('#ffe27a'), col('#ff4a10')); for (let i = 0; i < 9; i++) { const t = i / 8, px = x + sx * L * t, pz = z + sz * L * t; c.sprites.emit(P.flame, px, c.y(px, pz), pz, sx * 1.5, 0.8, sz * 1.5, 2 - t * 0.6, null, null, t * 0.16, 1.1); }
    BLOW.x = -sx; BLOW.y = 0; BLOW.z = -sz; spray(c, P.spark, 12, x, y + 0.2, z, 7, 1.2); BLOW.x = BLOW.z = 0; c.puff(P.sulphur, 2, x, y + 0.5, z, 1.4, 1.2, 0.3, 1.2); c.flash(x, y + 1, z, '#ffb050', 22, 9, 0.3);
  } else { // a stitch: red slashes crossing, thread flying
    c.sprites.emit(P.slash, x, y + 1.2, z, sx, 0.4, sz, 1.6, WHITE, col('#e0263c')); c.sprites.emit(P.slash, x, y + 1.2, z, -sx, 0.4, -sz, 1.4, WHITE, col('#e0263c'), 0.06); c.puff(P.fibre, 7, x, y + 1.3, z, 2.8, 2.8, 0.2, 1.4, col('#e0263c')); c.decals.add(D.RING, x, z, 3.4, col('#ff5a6a'), 0.45, { p: 1 });
  }
}
const SHEAF: SpriteDef = { ...P.spark, life: [0.3, 0.38], size: [0.085, 0.11], gravity: 0, drag: 0.5, stretch: 0.15, ground: G.NONE, color: '#fffbe0', color2: '#a8d84a' };
/** a hero's great moment: tone of the room, colour of the speed lines */
const MOMENT: Record<HeroId, readonly [string, string]> = perHero({ linnea: ['#123f36', '#d8ffa0'], tinn: ['#1b2c5c', '#ffe0a0'], flint: ['#7a4208', '#ffd24a'], naal: ['#3a2560', '#e8d6ff'], saga: ['#1d3a5f', '#ffe9b0'], rune: ['#241a5e', '#b9a8ff'] });
export function heroR(c: Core, h: HeroId, x: number, z: number, dir: number, r: number, loud = 1): void {
  const y = c.y(x, z), mine = loud > 0.9, k = mine ? 1 : 0.4;
  // one beat in the hero's own colour, only for the one who did it; a friend's is a ring on the ground. Red belongs to the Lamp in trouble.
  if (mine) { const m = MOMENT[h]; c.overlay.tone(x, y + 1, z, m[0], 0.5, 0, h === 'flint' ? r * 1.05 : 5.5); c.overlay.lines(x, y + 1, z, m[1], 0.9, 0.35); }
  if (h === 'linnea') { // the forest answers: dusk-green, a ring of leaves, then the stag
    c.decals.add(D.RIPPLE, x, z, 7.5, col('#d4ff8a'), 1.2, { p: 0.5 }); if (mine) c.decals.add(D.BURST, x, z, 6, col('#e6ffb0'), 0.4, { p: 1 }); c.wheel(P.leaf, 20 * k, x, z, 1.2, 0.2, 2.6, 5, 4, 1.25, col('#c6ee5a'), col('#6aa02c')); c.wheel(P.firefly, 12 * k, x, z, 1, 0.6, 1.8, 2.6, 2.4, 1.3, col('#f0ffb0'), col('#a4e84a')); c.flash(x, y + 1.6, z, '#dcf0a0', 16, 11, 0.8);
  } else if (h === 'tinn') { // four banners slam down one after the other, red strokes run between them
    if (mine) { groundWave(c, x, z, 5, c.dust, 1); c.decals.add(D.BURST, x, z, 6, col('#ffe2b0'), 0.4, { p: 1 }); } c.decals.add(D.RING, x, z, 6.2, col('#ffc24a'), 0.7, { p: 1 }); for (let n = 0; n < 4; n++) { const a = dir + Math.PI / 4 + n * Math.PI / 2, b = a + Math.PI / 2, x0 = x + Math.sin(a) * 2.7, z0 = z + Math.cos(a) * 2.7, x1 = x + Math.sin(b) * 2.7, z1 = z + Math.cos(b) * 2.7; c.later(0.18 + n * 0.09, () => { c.sprites.emit(P.star, x0, c.y(x0, z0) + 0.4, z0, 0, 1, 0, 1.8); c.stroke(x0, c.y(x0, z0) + 0.5, z0, x1, c.y(x1, z1) + 0.5, z1, 0.4, col('#ffc24a'), 0.7); }); } c.toss(T.brass, 5, x, y + 1, z, 3, 6, col(BRASS)); c.flash(x, y + 2, z, '#fff0d0', 10, 9, 0.5);
  } else if (h === 'flint') { c.sprites.emit(P.crit, x, y + 1.4, z, 0, 1, 0, 3.4, null, null, 0, 1.2); bonfire(c, x, z, r); }
  else if (h === 'saga') { c.decals.add(D.RING, x, z, 3.2, col('#ffe9b0'), 0.4, { p: 1 }); c.wheel(P.glint, 8 * k, x, z, 1.6, 0.8, -3, 0.6, 1.4, 1.2, WHITE); c.flash(x, y + 1.4, z, '#ffe9b0', 9, 7, 0.35); } // a breath in; she breaks a moment later (fx/dolls)
  else if (h === 'rune') { /* the pages and the ink are in fx/dolls */ }
  else { // the great patchwork: cloth after cloth pops up across the field, stitches running along the edges
    const R = mine ? 13 : 9; c.decals.add(D.QUILT, x, z, R, col('#d8283a'), 2.6, { p: 1, color2: col('#2f7fb8'), alpha: mine ? 0.95 : 0.7 }); c.decals.add(D.RING, x, z, R * 1.05, col('#fff0d8'), 0.75, { p: 1 }); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28, v = rnd(3.4, 6.4); c.debris.spawn(T.patch, x, y + 1.2, z, Math.cos(a) * v, rnd(5, 8), Math.sin(a) * v, CONFETTI[i % 5], WHITE); } for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + dir; c.stroke(x + Math.cos(a) * 1, y + 1, z + Math.sin(a) * 1, x + Math.cos(a + 0.5) * R * 0.8, c.y(x + Math.cos(a + 0.5) * R * 0.8, z + Math.sin(a + 0.5) * R * 0.8) + 0.5, z + Math.sin(a + 0.5) * R * 0.8, 0.13, col('#ff3a4e'), 0.7); } c.puff(P.fibre, 8, x, y + 1.4, z, 3.4, 3.6, 0.3, 1.5, col('#ff5a6a')); c.flash(x, y + 1.8, z, '#ffd9c0', 10, 9, 0.6);
  }
}
/** the wake of the great stag, called every frame it runs: hoof prints of light, leaves, and lesser deer of light beside it */
export function stagWake(c: Core, x: number, z: number, sx: number, sz: number, dt: number, step: boolean): void {
  const y = c.y(x, z); for (let i = c.sprites.count(26 * dt); i > 0; i--) { const l = rnd(-1, 1); c.sprites.emit(i % 2 ? P.leaf : P.firefly, x + sz * l * 1.1, y + rnd(0.1, 2), z - sx * l * 1.1, -sx * rnd(0, 3) + sz * l * 2.4, rnd(0.6, 3), -sz * rnd(0, 3) - sx * l * 2.4, 1.15, i % 2 ? col('#c6ee5a') : col('#f0ffb0'), i % 2 ? col('#6aa02c') : col('#a4e84a')); }
  if (step) { c.decals.add(D.RING, x, z, 2.2, col('#d4ff8a'), 0.4, { p: 1 }); c.puff(P.skirt, 2, x, y + 0.15, z, 2.4, 0.6, 0.6, 1.3, c.dust); }
}
/** a square of cloth is sewn onto the Lamp */
export function mend(c: Core, x: number, y: number, z: number, big: boolean): void {
  const n = big ? 5 : 3; for (let i = 0; i < n; i++) { const a = i / n * 6.28 + 0.4; c.debris.spawn(T.patch, x + Math.cos(a) * 0.7, y + 2.3 + i * 0.12, z + Math.sin(a) * 0.7, Math.cos(a) * 0.5, 0.4, Math.sin(a) * 0.5, CONFETTI[i % 5], WHITE, 0.85, i * 0.06); } c.wheel(P.glint, 3, x, z, 0.5, 1, 0.1, 1.4, 0.8, 1, WHITE, null, 0.3);
}
export function charm(c: Core, x: number, z: number, rarity: number): void {
  const y = c.y(x, z), cc = rarity > 1 ? '#ff5a4a' : rarity ? '#ffc93c' : '#fff6e0'; c.decals.add(D.BURST, x, z, 3, col(cc), 0.5, { p: 1 }); c.sprites.emit(P.rays, x, y + 1.2, z, 0, 0, 0, 1.6, col(cc), null, 0, 1.4); c.wheel(rarity ? P.foil : P.paper, 9 + rarity * 5, x, z, 0.9, 0.3, 0.1, 3.4, 3, 1.1, col(cc)); c.wheel(P.glint, 3 + rarity * 2, x, z, 0.6, 1.2, 0.2, 1, 0.9, 1, null, null, 0.25); c.flash(x, y + 1.6, z, '#ffe2b0', 6 + rarity * 4, 6, 0.6);
}
export function charmFx(c: Core, id: string, x: number, z: number, r: number): void {
  const y = c.y(x, z), R = Math.max(1, r);
  if (id === 'powderkegs') { mortar(c, x, y, z, R, false); c.sprites.emit(P.crit, x, y + 0.8, z, 0, 1, 0, 1.8, null, col('#ff4a10')); }
  else if (id === 'midsummer') { c.sprites.emit(P.crit, x, y + 0.8, z, 0, 0, 0, 1.3, col('#fff0a0'), col('#ff7a1e')); c.puff(P.spark, 14, x, y + 0.7, z, R * 2.4, 5, 0.1, 1.2); c.puff(P.flame, 3, x, y + 0.2, z, 0.8, 1, 0.3, 1.4); c.decals.add(D.RING, x, z, R, col('#ffb03a'), 0.4, { p: 1 }); }
  else if (/match|sulphur|pennies|fire|ember/.test(id)) { if (R > 3) bonfire(c, x, z, R); else { c.sprites.emit(P.star, x, y + 0.7, z, 0, 1, 0, 1.3, null, col('#ff4a10')); c.puff(P.flame, 3, x, y + 0.2, z, 0.6, 1, 0.2, 1.2); } }
  else if (/snow|cold|frost|ice/.test(id)) { c.decals.add(D.FROSTRING, x, z, Math.max(1.4, R), col('#bfe2ff'), 0.8, { alpha: 0.9 }); c.puff(P.rime, 6, x, y + 0.6, z, 2, 2, 0.3); c.toss(T.ice, 3, x, y + 0.5, z, 2, 3.4, col('#d8efff'), WHITE, 0.8); }
  else if (/button|bead/.test(id)) { c.sprites.emit(P.star, x, y + 0.5, z, 0, 1, 0, 1.3); c.decals.add(D.RING, x, z, R, c.dust, 0.4); c.toss(T.button, 3, x, y + 0.4, z, 2.6, 4, C_BUTTONS); }
  else if (/sock|spark|static|wire/.test(id)) { c.sprites.emit(P.zap, x, y + 0.8, z, 0, 0, 0, 1.5); c.puff(P.cold, 7, x, y + 0.8, z, 5, 3, 0.1); c.flash(x, y + 1, z, '#9cc4ff', 8, 6, 0.15); }
  else if (/lavender|perfume/.test(id)) { c.wheel(P.lavender, 7, x, z, 0.5, 0.3, R * 1.5, 0.4, 0, 1.1); c.puff(P.petal, 5, x, y + 0.8, z, 2, 2.6, 0.3, 0.8, col('#d9b8ff'), col('#8a5fd0')); c.decals.add(D.RING, x, z, R, col('#c9a6ff'), 0.45, { p: 1 }); }
  else if (/thorn/.test(id)) { c.sprites.emit(P.star, x, y + 0.8, z, 0, 0, 0, 1.2, col('#fff0d0'), col('#a8642a')); c.toss(T.sliver, 5, x, y + 0.8, z, 4, 2.4, col('#a86e40'), col('#dcb47c'), 1.2); }
  else if (/key|clock|baton|curtain|encore|echo/.test(id)) { c.decals.add(D.STAVES, x, z, Math.max(2.5, R), col('#ffd45a'), 1); c.wheel(P.foil, 7, x, z, 0.8, 0.8, 1, 2.6, 2); }
  else { c.decals.add(D.RING, x, z, Math.max(1.4, R), col('#ffc93c'), 0.5, { p: 1 }); c.puff(P.foil, 5, x, y + 1, z, 2, 2.6, 0.2); c.sprites.emit(P.pop, x, y + 1, z, 0, 0, 0, 1.2, WHITE, col('#ffc93c')); }
}
export const isHard = (t: EnemyId | undefined): boolean => !!t && !!HARD[t];
