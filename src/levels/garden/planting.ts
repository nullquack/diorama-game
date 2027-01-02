/** What grows where. Asymmetry on purpose: everything comes in threes, fives and sevens, and nothing is in the middle. */
import type * as THREE from 'three';
import type { ArtContext } from '../types';
import { plant } from '@/kit/flora';
import { buildGrass } from '@/kit/grass';
import { mask as m, scatter, type Mask, type Spot, type Terrain } from '@/kit/terrain';
import { CHERRIES, COURT, MOMIJI, NIWAKI, PINES, WATER_Y, ground, height, inland, roadA, roadB, terraceD } from './land';
import { BELLPINE, GATE_ROW, SPIRIT, open } from './places';
import { BELLPINE_K } from './wonders';
import './trees';

const S = (x: number, z: number, scale = 1, rot = 0, y = ground(x, z)): Spot => ({ x, y, z, rot, scale, nx: 0, ny: 1, nz: 0, r: Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1 });

export function planting({ def, engine, rng, quality }: ArtContext, land: Terrain, parent: THREE.Object3D, rim: (x: number, z: number) => number): void {
  const lite = quality.name === 'low', T = { terrain: land }, tree = { ...T, lod: (lite ? 2 : quality.name === 'medium' ? 1 : 0) as 0 | 1 | 2 }, add = (...o: THREE.Object3D[]): void => { parent.add(...o); };
  // everything keeps inside the edge with its bays, and off the things in places.ts
  const kept = (l: Spot[], edge = 0.35, pad = 0): Spot[] => l.filter((q) => rim(q.x, q.z) > edge && open(q.x, q.z, pad));
  // --- trees that carry the picture
  const [w, ...rest] = CHERRIES; add(plant(engine, 'shidare', [S(w.x, w.z, w.s, w.rot)], tree), plant(engine, 'cherry', rest.map((c) => S(c.x, c.z, c.s, c.rot)), { ...tree, leaf: '#f08fb2', leaf2: '#fdcbdb' }));
  add(plant(engine, 'niwaki', [...NIWAKI.map((a) => S(...a)), S(BELLPINE.x, BELLPINE.z, BELLPINE_K, 0)], tree));
  // the white one behind the house: the oldest tree on the island, and the only one whose petals fall upward
  add(plant(engine, 'shidare', [S(SPIRIT.x, SPIRIT.z, 1.62, 2.6)], { ...tree, seed: 'spirit', leaf: '#dfe4ff', leaf2: '#ffffff', bark: '#b9b4d6' }));
  add(plant(engine, 'momiji', MOMIJI.map(([x, z, k, r]) => S(x, z, Math.hypot(x - GATE_ROW.x, z - GATE_ROW.z) < 4.5 && z > GATE_ROW.z ? k * 0.62 : k, r)) /* the one in front of the five gates is kept small, so that they are seen from below */, tree));
  add(plant(engine, 'pine', PINES.map((a) => S(...a)), tree));
  const grove: Mask = m.any(m.box(25.0, -2.0, 3.6, 7.0, 0, 0.6) /* the hollow plum tree behind it stays in sight */, m.box(17.6, -24.0, 5.0, 1.4, -0.3, 0.6), m.disc(-17.6, -20.4, 2.4, 0.8), m.disc(-23.2, -16.6, 1.0, 0.6)); const bam = scatter({ def, rng: rng.fork('bamboo'), count: 44, radius: 1.12, avoid: { road: 1.0, plot: 1.0, edge: 0.7, collider: 0.7 }, mask: grove, scale: [0.72, 1.08], slope: 1.2, area: { x0: 10, z0: -28, x1: 29, z1: 8 } }); add(plant(engine, 'bamboo', kept(bam, 0.6, 0.3), { ...T, lod: lite ? 2 : 1, leaf: '#4f9a58', leaf2: '#a8d06a' }));
  // --- clipped cushions: waves along the hill's foot, along the lower road, round the mounds
  const domes: Spot[] = []; const wave = (x: number, z: number, n: number, dir: number, s0 = 1): void => { const R = rng.fork('wave' + x); n = Math.ceil(n * 0.72); for (let i = 0; i < n; i++) { const t = i - (n - 1) / 2, k = s0 * R.range(0.95, 1.65) * (1 - 0.1 * Math.abs(t)), d = 1.45 * s0, px = x + Math.cos(dir) * t * d + (i % 2 ? 1 : -1) * 0.28 * s0, pz = z - Math.sin(dir) * t * d + R.range(-0.25, 0.25); if (inland(px, pz) < 0.35) continue; domes.push({ ...S(px, pz, k, R.next() * 6), y: ground(px, pz) - 0.06 }); } };
  wave(-3.4, -12.2, 5, 0.5, 1.1); wave(-17.9, -10.2, 3, 1.4); wave(4.2, -9.9, 5, 0.7, 1.05); wave(11.0, -9.2, 3, -0.8, 0.9); wave(-0.9, 21.6, 5, -0.5, 1.0); wave(4.8, 23.9, 7, 0.05, 1.15); wave(12.6, 21.3, 5, 0.6, 0.95); wave(18.2, 15.3, 3, 0.7, 0.95); wave(24.2, 9.4, 5, 1.2, 1.0); wave(6.4, 11.9, 3, 0.2, 0.75); wave(-0.9, 11.2, 3, 0.9, 0.8); wave(5.2, -2.8, 2, 0.4, 0.7); wave(-20.4, 16.4, 4, 0.9, 1.0); wave(-22.0, 5.4, 4, 1.2, 0.9); wave(-16.6, -14.9, 3, 0.2, 0.9);
  // a cushion hangs over the edge of the road a little, but does not stand in it
  for (const d of domes) for (const p of [roadA, roadB]) { const q = p.nearest(d.x, d.z), over = p.width / 2 + 0.6 * d.scale - q.d; if (over > 0 && q.d > 0.2) { const c = p.at(q.s), k = over / q.d; d.x += (d.x - c.x) * k; d.z += (d.z - c.z) * k; d.y = ground(d.x, d.z) - 0.06; } }
  const clear = domes.filter((d) => rim(d.x, d.z) > 1.2 && open(d.x, d.z, 0.55 * d.scale) && def.plots.every((p) => p.kind === 'path' || Math.hypot(p.x - d.x, p.z - d.z) > 1.55 + 0.75 * d.scale)); add(plant(engine, 'karikomi', clear, { ...T, lod: lite ? 2 : clear.length > 30 ? 1 : 0, variants: 3 }));
  // --- the wet edge: irises at the zigzag bridge, lotus in the bay, lilies where the fish want shade
  const wet: Mask = (x, z) => (height(x, z) - ground(x, z) > 0.1 ? 0 : 1); add(plant(engine, 'iris', scatter({ def, rng: rng.fork('iris'), count: 46, radius: 0.6, avoid: { road: 0.05, plot: 0.3, edge: 0.4 }, mask: m.all(wet, m.any(m.disc(-15.6, 13.4, 3.4, 1), m.disc(-7.4, 13.6, 3.0, 1), m.disc(-15.2, 18.6, 2.0, 0.6))), water: [-0.42, 0.3], scale: [1.25, 1.7], slope: 2 }), { ...T, flower: '#5a4ad0', flower2: '#ffd95a', variants: 3, bend: false }));
  add(plant(engine, 'iris', scatter({ def, rng: rng.fork('iris2'), count: 12, radius: 0.6, avoid: { road: 0.05, plot: 0.3, edge: 0.4 }, mask: m.all(wet, m.any(m.disc(-13.6, 11.2, 1.8, 0.6), m.disc(-6.2, 16.6, 1.8, 0.6))), water: [-0.42, 0.3], scale: [1.25, 1.6], slope: 2 }), { ...T, flower: '#e9e6fb', flower2: '#ffe27a', variants: 1, bend: false }));
  const pad = (x: number, z: number, s: number, r: number): Spot => S(x, z, s, r, WATER_Y + 0.01); add(plant(engine, 'lotus', [pad(-4.6, 7.3, 1.05, 0.2), pad(-5.3, 8.6, 0.95, 2.2), pad(-6.3, 9.4, 1.0, 4.0), pad(-4.4, 8.7, 0.85, 5.1), pad(-7.3, 10.0, 0.8, 1.1)], { variants: 3, lod: 0 }));
  add(plant(engine, 'waterLily', [pad(-15.4, 3.4, 0.95, 0.4), pad(-8.6, 9.0, 0.9, 2.4), pad(-13.4, 18.2, 1.05, 3.3), pad(-13.7, 21.2, 0.9, 5.2), pad(-6.9, -6.4, 0.85, 1.7)], { variants: 2 }), plant(engine, 'lilyPads', [pad(-14.6, 2.5, 0.9, 1.4), pad(-15.7, 4.6, 0.85, 2.7), pad(-12.6, 16.9, 1.0, 0.7), pad(-12.4, 22.4, 0.95, 4.1), pad(-13.2, 23.4, 0.9, 2.2), pad(-12.2, -8.4, 0.8, 3.2), pad(-6.6, 8.1, 0.8, 5.4)], { variants: 3 }));
  // --- shade and stone
  add(plant(engine, 'fern', kept(scatter({ def, rng: rng.fork('fern'), count: lite ? 24 : 44, radius: 0.75, avoid: { road: 0.35, plot: 0.5, collider: 0.15, edge: 0.4 }, mask: m.any(m.disc(-9, -15, 5.2, 1.5), m.disc(2, -18, 4, 1.5), m.box(23.6, -4, 3.2, 9, 0, 1), m.disc(9, -12.4, 2.6, 0.8)), cluster: { freq: 0.25, amount: 0.8 }, scale: [1.0, 1.5], slope: 1.6 })), { ...T, variants: 3, lod: 2, bend: false }));
  add(plant(engine, 'mossCushion', kept(scatter({ def, rng: rng.fork('cushion'), count: lite ? 12 : 26, radius: 0.9, avoid: { road: 0.15, plot: 0.2, collider: 0.1, edge: 0.3 }, mask: m.all((x, z) => (Math.hypot(x - COURT.x, z - COURT.z) > COURT.r + 1 ? 1 : 0), m.patches(0.2, 0.4, 0.1, 3)), scale: [1.3, 2.3] })), { ...T, variants: 2, lod: 2 }));
  add(plant(engine, 'petals', CHERRIES.flatMap((c, i) => scatter({ def, rng: rng.fork('petal' + i), count: lite ? 16 : 34, radius: 0.42, avoid: { road: -0.8, plot: -99, collider: -99, edge: 0.2 }, mask: m.all(m.disc(c.x, c.z, 3.1 * c.s, 1.2), wet), scale: [0.8, 1.3], area: { x0: c.x - 5, z0: c.z - 5, x1: c.x + 5, z1: c.z + 5 } })), { flower: '#fbc4d6', variants: 3, lod: 2, castShadow: false }));
  // --- a mown strip here and there
  add(buildGrass(engine, def, { kind: 'lawn', on: ['grass'], thin: ['moss'], height: 0.62, density: lite ? 0.6 : 0.8, root: '#4a8a4c', tip: '#a4cf62', dry: '#cfd87a', dryness: 0.08, flowers: { colors: ['#fff8f2', '#c8b8f4'], amount: 0.3 }, mask: (x, z) => (terraceD(x, z) > -0.3 || rim(x, z) < 0.25 ? 0 : 1) }).group);
  // the stand-ins that cast the shadows wear the same tints as the plants they stand in for: nobody sees them, but without them the shadow pass needs a second set of shaders
  parent.traverse((o) => { const m = o as THREE.InstancedMesh; if (!m.isInstancedMesh || m.instanceColor || !m.name.endsWith('-shadow')) return; const twin = m.parent?.children.find((c) => c.name === m.name.slice(0, -7)) as THREE.InstancedMesh | undefined; if (twin?.instanceColor && twin.count === m.count) m.instanceColor = twin.instanceColor; });
}
