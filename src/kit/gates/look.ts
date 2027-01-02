/** Colours and materials of a gate. A level overrides what it wants; the rest comes from its diorama's own set. */
import type { LevelId } from '@/sim/types';
import type { TopKind } from '../materials';
import type { Batch } from '../batch';
import type { Rng } from '@/core/rng';
import type { DarkTube, MouthKind, Outline } from './shapes';
import type { V3 } from '../geo';
import type * as THREE from 'three';

export interface GateLook {
  /** the big mass */ rock: string; /** dressed stones, lighter */ stone: string; wood: string; /** the one strong colour */ accent: string; metal: string; leaf: string;
  /** what lies on top */ top: TopKind;
  /** just inside the mouth, and the deepest dark (never black: a colour) */ tone: string; dark: string;
  /** light that wakes in there */ glow: string;
  /** which side the sign stands on, seen from outside: 1 right, −1 left, 0 none */ sign: 1 | 0 | -1; /** move the sign, units: to the right, up, outward */ signAt?: V3;
  /** roads: how much wider and taller than the opening the mass is, units */ bulk?: [number, number];
  /** air gates: false = hangs on something the level has built (a gable, a branch), no post; 'roof' = sits on a roof as a dormer (loft): body and gable, no post */ stand: boolean | 'roof';
  /** the dark behind the mouth, where it must stay lower than a thin wall in front of it */ tube?: Partial<DarkTube>;
  /** a lantern that burns at night */ lamp: boolean;
  seed: number;
}
const BASE: GateLook = { rock: '#8f979c', stone: '#b9b4a6', wood: '#8a6a4a', accent: '#d8482f', metal: '#5a5c66', leaf: '#7f9a46', top: 'moss', tone: '#5a4a66', dark: '#1c1436', glow: '#ff9d42', sign: 1, stand: true, lamp: true, seed: 1 };
const SETS: Partial<Record<LevelId, Partial<GateLook>>> = {
  cove: { rock: '#94a0a6', stone: '#b6beb9', wood: '#9a8264', accent: '#e8b11f', top: 'grass', tone: '#4f5678', dark: '#171a3c' },
  mill: { rock: '#a08a62', stone: '#cdbf9c', wood: '#94693f', accent: '#d6452c', top: 'grass', tone: '#6a4a52', dark: '#26163a' },
  stave: { rock: '#7d8580', stone: '#98a294', wood: '#4a3222', accent: '#d63a2a', top: 'moss', tone: '#3f5a56', dark: '#0f2236' },
  aurora: { rock: '#a9cde4', stone: '#d6ecf6', wood: '#6f5a4c', accent: '#d8364a', top: 'snow', tone: '#4a86b8', dark: '#122a5c', glow: '#6fe0d0' },
  garden: { rock: '#8d9488', stone: '#b9bdb0', wood: '#8c5a3a', accent: '#e0452e', leaf: '#6f9a4a', top: 'moss', tone: '#4a4a76', dark: '#1a1646' },
  temple: { rock: '#b9b48e', stone: '#d3cfa6', wood: '#6a4c34', accent: '#d8429a', leaf: '#4f9a4e', top: 'moss', tone: '#3a6a5c', dark: '#0c2a38', glow: '#5fe6c0' },
  oasis: { rock: '#dca871', stone: '#ecc794', wood: '#96683e', accent: '#2f5fc0', top: 'sand', tone: '#8a4a4a', dark: '#3a183c' },
  raincity: { rock: '#6f7684', stone: '#9aa2ac', wood: '#4d3a36', accent: '#d23a34', top: 'none', tone: '#3c4a70', dark: '#10163a' },
  forge: { rock: '#57505e', stone: '#7b7480', wood: '#5f4433', accent: '#3fae98', metal: '#4a4652', top: 'ash', tone: '#6a2c34', dark: '#240c24', glow: '#ff6a24' },
  aquarium: { rock: '#d9b8a0', stone: '#f0dcc0', wood: '#6a7a62', accent: '#ff6a5c', leaf: '#3fae7c', top: 'sand', tone: '#2a7a90', dark: '#0a2a58', glow: '#7af0e0' },
  clouds: { rock: '#cfd6e6', stone: '#f0e6da', wood: '#b98a56', accent: '#ff7a5c', metal: '#c8a050', top: 'none', tone: '#8a84c0', dark: '#3a3478', glow: '#ffd08a' },
  workshop: { rock: '#a88a62', stone: '#e8dcc0', wood: '#7a4a2e', accent: '#2f5fd0', metal: '#b8934f', top: 'none', tone: '#6a4a44', dark: '#24142c' },
};
export const lookOf = (id: LevelId, over: Partial<GateLook> = {}): GateLook => ({ ...BASE, ...SETS[id], ...over });

/** What a style builder works with. Frame: +Z is the way out; roads: origin on the threshold; air: origin in the middle of the opening, the ground at y = −stand. */
export interface Raise {
  b: Batch; w: number; h: number; /** back to the edge of the slab */ depth: number; look: GateLook; rng: Rng;
  /** height of the opening's middle above the ground */ stand: number;
  /** height of the ground at a local point */ ground(x: number, z: number): number;
  hole(kind: MouthKind, o?: { n?: number; rag?: number; sink?: number; w?: number; h?: number }): Outline;
  /** a moving part with its own hinge: `set(o, k, t)` with k = 0 shut … 1 thrown open */ door(at: V3, rot: V3 | number, fn: (b: Batch) => void, set: (o: THREE.Group, k: number, t: number) => void): void;
}
export interface Raised {
  tube: DarkTube;
  /** where crumbs and dust fall from when something stirs */ crumbs: V3[];
  /** foot of the sign (roads) or where it hangs (air) */ sign: V3;
  /** what flies out with the first of a group */ debris?: 'dust' | 'leaves' | 'snow' | 'bubbles' | 'feathers' | 'paper' | 'sparks' | 'sand' | 'spray';
}
