/**
 * What a level stands on: the body of a floating island. The cut side of the ground is a plain wall of the same rock, and round and under it hang the stone, green, crystals, falls and islets of kit/island.
 *   group.add(buildPlinth(engine, def, { strata: 'loam' }).group)                                 colours, turf and crystals follow from the strata
 *   buildPlinth(engine, def, { strata: [...], island: { crystal: 'ember', depth: 24, falls: [...] } })   or say what you want (see kit/island)
 *   buildPlinth(engine, def, { strata: [...], island: false })                                    only the cut wall with its painted beds (strata.ts), for a model that stands by itself
 * The first child is always the wall ('strata'); the hanging parts are children of a group named 'embeds' (the arenas of Night Horde leave both out while the camera cannot see past the edge).
 */
import * as THREE from 'three';
import type { Engine } from '@/render/engine';
import type { LevelDef } from '@/levels/types';
import { landOf } from '../terrain/field';
import { rimOf } from '../terrain/mesh';
import { boundsHalf, outlineSdf } from '../terrain/outline';
import { buildIsland, Edge, rockMaterial, rootDepth, ROCK_LOOKS, type CrystalHue, type IslandOpts, type RockLook, type RockLookName } from '../island';
import type { Rim } from '../terrain/mesh';
import { LAYER } from '@/render/shared';
import { lerp, noise2, smooth } from '@/core/math';
import { buildStrata, STRATA, type StrataName, type Stratum } from './strata';
export { STRATA, STRATA_ROWS, type Stratum, type StrataName } from './strata';

export type WoodName = 'walnut' | 'oak' | 'ebony' | 'mahogany' | 'ash' | 'painted';
export interface PlinthOpts {
  /** named recipe or your own list from the surface down (max 5) */
  strata?: StrataName | Stratum[];
  /** how much of the cut wall shows below the lowest front edge, units. Default 2.4. Only without an island */
  depth?: number;
  /** strength of the carved relief on the cut side, default 1 */
  relief?: number;
  /** the body of the island; false = only the wall */
  island?: IslandOpts | false;
  /** @deprecated of the wooden days: taken and not used */
  wood?: WoodName; /** @deprecated */ paint?: THREE.ColorRepresentation; /** @deprecated */ metal?: 'brass' | 'silver' | 'copper'; /** @deprecated */ plate?: boolean; /** @deprecated */ embed?: object | false;
}
export interface Plinth { group: THREE.Group; /** lower edge of the cut wall: the hanging rock begins here */ baseY: number; /** a few units further down. There was a table here once; put nothing on it */ tableY: number; /** how far the lip of rock reaches outside the outline */ reach: number; dispose(): void }

/** rock, turf and light that suit a list of strata */
function suits(strata: Stratum[]): IslandOpts {
  const first = strata[0].tex, last = strata[strata.length - 1].tex, has = (n: string): boolean => strata.some((s) => s.tex === n), green = ['grass', 'moss', 'jungle', 'dryGrass'].includes(first), look: RockLookName = has('basalt') ? 'basalt' : first === 'snow' ? 'snow' : first === 'jungle' ? 'jungle' : first === 'moss' ? 'slate' : ['sand', 'coralSand'].includes(first) || last === 'sandstone' ? 'sand' : 'loam', hue: CrystalHue = ({ basalt: 'ember', snow: 'frost', jungle: 'verdant', sand: 'dusk', slate: 'aether', loam: 'aether' } as const)[look];
  return { look, crystal: hue, ...(look === 'basalt' ? { trees: 'snag' as const } : {}), turf: green ? (first === 'jungle' ? ['#2f6c39', '#5a9040'] : ['#4f8a46', '#84a359']) : first === 'snow' ? ['#c8d8f2', '#ffffff'] : look === 'basalt' ? false : ['#6b8444', '#98a452'] };
}
export function buildPlinth(engine: Engine, def: LevelDef, o: PlinthOpts = {}): Plinth {
  const f = landOf(def), rim = rimOf(f), g = new THREE.Group(); let lo = 1e9, front = 0, nf = 0; const [hx, hz] = boundsHalf(def.bounds); for (let x = -hx; x <= hx; x += 1.5) for (let z = -hz; z <= hz; z += 1.5) if (outlineSdf(def.bounds, x, z) < -1) lo = Math.min(lo, f.height(x, z)); /* a hollow in the middle counts as well */ for (const r of rim) { lo = Math.min(lo, r.y); if (r.nz > 0.7) { front += r.y; nf++; } } front = nf ? front / nf : lo;
  const low = Math.min(lo - 0.7, front - (o.depth ?? 2.4)), baseY = o.island === false ? low : lo - 0.7 /* only as deep as the ground itself needs: what is below belongs to the rock */, strata: Stratum[] = typeof o.strata === 'object' ? o.strata : STRATA[o.strata ?? 'loam'];
  const io: IslandOpts | null = o.island === false ? null : { ...suits(strata), base: baseY, ...o.island }, wall = io ? cliff(io.bays ? new Edge(def, f, io.bays).rim : rim, baseY, typeof io.look === 'object' ? io.look : ROCK_LOOKS[io.look ?? 'loam'], io.depth ?? rootDepth(hx, hz), def.waterY) : buildStrata(engine, f, rim, baseY, strata, o.relief ?? (o.strata === 'wood' ? 0.1 : 1)); g.add(wall); g.userData.noContact = true;
  const isle = io && buildIsland(engine, def, io); if (isle) { isle.group.name = 'embeds'; g.add(isle.group); }
  return { group: g, baseY, tableY: low - 4.4, reach: 1.76, dispose: () => { wall.geometry.dispose(); (wall.material as THREE.Material).dispose(); isle?.dispose(); } };
}
/**
 * The side of the ground in the colours of the hanging rock: it meets the turf (or still water) at the top and draws in below, behind the stones of the lip, and it is closed underneath, so that no sky shows between the stones.
 * No beds of earth: nothing may be seen there but more of the same mountain.
 */
function cliff(rim: Rim[], baseY: number, look: RockLook, depth: number, water: number | null): THREE.Mesh {
  const step = rim.length > 1 && rim[1].s - rim[0].s < 0.3 ? 2 : 1, R = rim.filter((_, i) => i % step === 0), n = R.length, rows = 5, foot = baseY - 0.1, pos: number[] = [], nor: number[] = [], rk: number[] = [], ex: number[] = [], idx: number[] = [], dark = Math.min(1, Math.max(0, (3 - foot) / (depth + 3)));
  for (const r of R) { const top = Math.max(r.y, (water ?? -99) - 0.06), wet = top > r.y + 0.1; for (let j = 0; j < rows; j++) {
    // over a flooded edge it stands outside the bed of the sea and only then draws in
    const y = j === 0 ? top : j === 1 ? (wet ? r.y - 0.12 : top - 0.4) : lerp(wet ? r.y - 0.12 : top - 0.4, foot, (j - 1) / (rows - 2)), k = smooth(0, 1, (j - 1) / (rows - 2)), v = noise2(r.x * 0.5 + 7, r.z * 0.5 + y * 0.6) - 0.5, ou = (j < 2 ? 0.05 : 0.05 - 1.5 * k) + (j > 1 ? v * 0.5 : 0); pos.push(r.x + r.nx * ou, y, r.z + r.nz * ou); nor.push(r.nx * 0.97, -0.24, r.nz * 0.97); rk.push(j ? 0.42 : 0.6, 0, v, Math.min(1, Math.max(0, (3 - y) / (depth + 3)))); ex.push(0, j > 1 ? -0.4 : 0.3, 0, top); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < rows - 1; j++) { const a = i * rows + j, b = ((i + 1) % n) * rows + j; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const c = n * rows; pos.push(0, foot - 1.5, 0); nor.push(0, -1, 0); rk.push(0.2, 0, 0, dark); ex.push(0, -1, 0, foot); for (const r of R) { pos.push(r.x - r.nx * 1.45, foot + 0.02, r.z - r.nz * 1.45); nor.push(0, -1, 0); rk.push(0.3, 0, 0, dark); ex.push(0, -1, 0, foot); } for (let i = 0; i < n; i++) idx.push(c, c + 1 + ((i + 1) % n), c + 1 + i);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aRk', new THREE.Float32BufferAttribute(rk, 4)); g.setAttribute('aEx', new THREE.Float32BufferAttribute(ex, 4)); g.setIndex(idx); g.computeBoundingSphere();
  const m = new THREE.Mesh(g, rockMaterial(look)); m.name = 'strata'; m.layers.set(LAYER.OPAQUE); return m;
}
