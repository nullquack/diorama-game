/**
 * How the small pests move, worked out once. Each kind is posed by the rig of the tower game (src/view/pests/models) at the origin, some forty phases of its walk and a few short scenes
 * (bite, sleep, stun, fall, its own moves), and the bones go into one texture that never changes. An individual only says which frame it wears, so 450 of them cost no posing at all.
 * Loops close by themselves: the last third of a clip fades over into the one before its beginning.
 */
import * as THREE from 'three';
import { smooth } from '@/core/math';
import type { EnemyId } from '@/sim/types';
import { pestModel } from '@/view/pests';
import { Rig } from '@/view/pests/rig';
import { BAT_ROUND } from '@/view/pests/models/bats';
import { WYVERN_ROUND } from '@/view/pests/models/wyvern';
import { PestView, type PestModel, type PoseEnv } from '@/view/pests/types';

/** width of the texture, a power of two */ export const SHEET_W = 1024;
export type SmallId = Exclude<EnemyId, 'spider' | 'centipede' | 'mouse' | 'hawkmoth' | 'dragon'>;
export const SMALL: SmallId[] = ['silverfish', 'beetle', 'ant', 'earwig', 'weevil', 'stag', 'dustbunny', 'dustling', 'larva', 'mold', 'pillbug', 'woodworm', 'moth', 'hornet', 'spiderling', 'bats', 'balloon', 'wyvern', 'knight', 'shade', 'sapper'];
export const isSmall = (t: EnemyId): t is SmallId => (SMALL as string[]).includes(t);

/** `len` > 0: goes by the way covered (rest units per round); else by the clock (`dur` seconds per round). `once`: does not begin again */
export interface Clip { at: number; n: number; dur: number; len: number; once: boolean }
export type ClipName = 'walk' | 'bite' | 'sleep' | 'stun' | 'dead' | 'wind' | 'charge' | 'spit' | 'curl' | 'roll' | 'burrow' | 'cast' | 'sit';
export type Clips = Record<'walk' | 'bite' | 'sleep' | 'stun' | 'dead', Clip> & Partial<Record<ClipName, Clip>>;
export interface Sheet { model: PestModel; /** texels per frame */ step: number; /** a set per look: what an ant carries, whether the larva still wears its jumper */ looks: Clips[] }

/** rest units and seconds per round of the walk, chosen so that spine, feet, wings and drill all come out even */
const WALK: Record<SmallId, { len: number; dur: number; n: number }> = {
  silverfish: { len: 3.1, dur: 1.6, n: 56 }, beetle: { len: 1.6, dur: 0.95, n: 36 }, ant: { len: 1.9, dur: 1.1, n: 40 }, earwig: { len: 1.76, dur: 1.0, n: 40 }, weevil: { len: 1.6, dur: 1.0, n: 36 }, stag: { len: 2.8, dur: 1.6, n: 44 }, dustbunny: { len: 2.1, dur: 1.2, n: 40 }, dustling: { len: 1.44, dur: 0.9, n: 36 },
  larva: { len: 1.32, dur: 1.0, n: 32 }, mold: { len: 1.6, dur: 1.2, n: 36 }, pillbug: { len: 1.26, dur: 0.9, n: 32 }, woodworm: { len: 1.32, dur: 0.6623, n: 32 }, moth: { len: 0, dur: 2.0106, n: 48 }, hornet: { len: 0, dur: 1.0927, n: 48 }, spiderling: { len: 1.1, dur: 0.6, n: 32 },
  bats: { len: 0, dur: BAT_ROUND, n: 24 }, balloon: { len: 0, dur: 4, n: 20 }, wyvern: { len: 0, dur: WYVERN_ROUND, n: 24 }, knight: { len: 1.4, dur: 1.1, n: 24 }, shade: { len: 1.6, dur: 0.9, n: 20 }, sapper: { len: 1, dur: 0.6, n: 20 },
};
/** seeds of the looks (the models read them) */
const LOOKS: Partial<Record<SmallId, number[]>> = { dustbunny: [0.005, 0.015, 0.025], ant: [0.2, 0.5, 0.7, 0.9], larva: [0.3, 0.3] };
/** larva: the first look is dressed */ const clad = (t: SmallId, look: number): boolean => t === 'larva' && look === 0;

/** how high those who fly hang over the ground while they are drawn: ropes, claws and legs reach down to it */ const HANG: Partial<Record<SmallId, number>> = { bats: 1, balloon: 2.1, wyvern: 2 };
type Set = (v: PestView, k: number) => void;
const FLAT: PoseEnv = { ground: () => 0, time: 0 };

export class Library {
  readonly sheets = {} as Record<SmallId, Sheet>; readonly tex: THREE.DataTexture; private data = new Float32Array(SHEET_W * 64 * 4); private cur = 0; private rig = new Rig(); private A = new Float32Array(12 * 96); private B = new Float32Array(12 * 96);
  constructor() {
    for (const t of SMALL) this.bake(t);
    const h = Math.ceil(this.cur / SHEET_W); this.tex = new THREE.DataTexture(this.data.slice(0, h * SHEET_W * 4), SHEET_W, h, THREE.RGBAFormat, THREE.FloatType); this.tex.magFilter = this.tex.minFilter = THREE.NearestFilter; this.tex.generateMipmaps = false; this.tex.needsUpdate = true; this.data = this.A = this.B = new Float32Array(0);
  }
  private bake(t: SmallId): void {
    const m = pestModel(t, 'crowd'), w = WALK[t], looks: Clips[] = []; (LOOKS[t] ?? [0.37]).forEach((seed, look) => {
      const clip = (n: number, dur: number, len: number, once: boolean, set: Set): Clip => {
        const at = this.cur, k3 = m.bones * 12, c0 = seed * 40;
        const pose = (to: Float32Array, k: number): void => { const v = new PestView(); v.model = m; v.type = t; v.seed = seed; v.age = 9; v.speed = 2; v.deathDir = 1; v.walk = k * len; v.clock = c0 + k * dur; v.dt = 1 / 60; v.alt = HANG[t] ?? 0; v.guard = 1; /* the door is up */ set(v, k); if (clad(t, look)) v.shield = 1; m.pose(this.rig.at(to, 0), v, FLAT); };
        for (let i = 0; i < n; i++) {
          const k = once ? i / Math.max(1, n - 1) : i / n, f = once ? 0 : smooth(0.64, 1, k); pose(this.A, k); if (f > 0) { pose(this.B, k - 1); for (let j = 0; j < k3; j++) this.A[j] += (this.B[j] - this.A[j]) * f; }
          if ((this.cur + m.bones * 3) * 4 > this.data.length) { const o = this.data; this.data = new Float32Array(o.length * 2); this.data.set(o); } for (let j = 0; j < k3; j++) this.data[this.cur * 4 + j] = this.A[j]; this.cur += m.bones * 3;
        } return { at, n, dur, len, once };
      };
      const run: Set = (v) => { v.run = 1; }, L = w.len, c: Clips = {
        walk: clip(w.n, w.dur, L, false, run), bite: clip(12, 1 / 1.9, L * 0.5, false, (v) => { v.run = 0.45; v.attack = 1; }), sleep: clip(10, 2.0944, 0, false, (v) => { v.sleep = 1; v.guard = 0; }), stun: clip(12, 1.0472, 0, false, (v) => { v.stun = 1; v.guard = 0; }), dead: clip(6, 0.2, 0, true, (v, k) => { v.death = 0.02 + k * 0.17; v.run = 0.5; }),
      };
      const act = (a: PestView['act'], run_ = 0): Set => (v) => { v.act = a; v.actW = 1; v.actP = 0.6; v.run = run_; };
      if (t === 'stag') { c.wind = clip(8, 0.41888, 0, false, act('windup')); c.charge = clip(20, 0.5, 1.4, false, act('charge', 1)); }
      if (t === 'hornet') { c.wind = clip(24, 0.5464, 0, false, act('windup')); c.charge = clip(24, 0.5464, 0, false, act('windup', 1)); }
      if (t === 'earwig') c.wind = clip(12, 0.9, 0, false, act('windup'));
      if (t === 'weevil') c.spit = clip(18, 0.8, 0, true, (v, k) => { v.act = 'spit'; v.actW = 1; v.actP = k; });
      if (t === 'pillbug') { c.curl = clip(10, 0.35, 0, true, (v, k) => { v.curl = k; v.run = 1 - k; }); c.roll = clip(24, 1, 3.33, false, (v) => { v.curl = 1; v.run = 1; }); }
      if (t === 'woodworm') c.burrow = clip(14, 0.6, 0.6, true, (v, k) => { v.burrow = k; v.run = 1; });
      if (t === 'wyvern') { // draws itself up, goes down like a spear, and has to sit
        c.wind = clip(10, 0.8, 0, true, (v, k) => { v.act = 'windup'; v.actW = Math.min(1, k * 4); v.actP = k; }); c.charge = clip(12, 0.5, 0, true, (v, k) => { v.act = 'dive'; v.actW = Math.min(1, k * 5); v.actP = k; v.run = 1; }); c.sit = clip(10, 0.4, 0, true, (v, k) => { v.act = 'sit' as PestView['act']; v.actW = k; v.alt = 0.015; v.run = 0.3 * (1 - k); });
      }
      if (t === 'balloon') c.cast = clip(20, 0.9, 0, true, (v, k) => { v.act = 'summon'; v.actW = Math.min(1, k * 5, (1 - k) * 12); v.actP = k; v.mem = null; });
      if (t === 'sapper') c.wind = clip(14, 0.75, 0, true, (v, k) => { v.act = 'windup'; v.actW = Math.min(1, k * 5); v.actP = k; });
      if (t === 'mold') c.cast = clip(14, 0.7854, 0, false, (v) => { v.heal = 1; });
      looks.push(c);
    });
    this.sheets[t] = { model: m, step: m.bones * 3, looks };
  }
  dispose(): void { this.tex.dispose(); }
}
/** which texel a clip begins at, `p` rounds (or 0..1 for those that run once) into it */
export function frameOf(c: Clip, step: number, p: number): number { let i: number; if (c.once) i = p <= 0 ? 0 : p >= 1 ? c.n - 1 : Math.round(p * (c.n - 1)); else { i = Math.floor((p - Math.floor(p)) * c.n); if (i >= c.n) i = c.n - 1; } return c.at + i * step; }
