/**
 * A floating island: everything that hangs under, beside and round a level. Rock, green, crystal, falls and air are ONE mesh each, so a whole island with its islets and the far ones costs five draw calls.
 *
 *   const isle = buildIsland(engine, def, { look: 'loam', crystal: 'aether', water, falls: [{ x: 12, width: 5 }], islets: [{ x: 41, y: -6, z: 12, r: 4, tree: 2 }] });
 *   scene.add(isle.group)                 buildPlinth() does this for every level and passes `island: { … }` on
 *   dress: (k) => { k.crystals.cluster({ … }); k.paint.banner([x, y, z], 3.6); k.paint.ring(…); k.air.halo(…, k.glow) }     more of the same on the ground of the level, in the same meshes: see levels/cove/art.ts
 *
 * The parts are for everyone; use them for towers, shrines and portals too:
 *   Rocks (rock.ts)      shard, ledge, spire: hanging and standing stone        rockMaterial, ROCK_LOOKS
 *   Crystals (crystal.ts) one, cluster: the glowing accent                      crystalMaterial, CRYSTAL_HUES
 *   Paint (paint.ts)     turf, creepers, roots, trees, towers, lanterns, chains  paintMaterial, GOLD_TRIM
 *   Spill (spill.ts)     water over an edge      Air (air.ts)  halos, warm lights, mist, motes      hang.ts  the light all of them stand in
 *
 * Order of work: the edge and its bays (form.ts) → falls → outcrops, 2 to 6 out → broken lip stones in three sizes → flank → belly and the points of the root → islets. Say what you want with outcrops, bays, peaks, falls, veins and islets; what you leave out is worked out from the outline.
 * Measures: the ground of a level is at about y 0, the lip of rock reaches 0.3 to 1.5 outside its bounds and an outcrop up to 6, the keel hangs to `-depth` (default 1.2 of the smaller half width, 12 to 36) and the sea of clouds lies at engine.backdrop.level (-40).
 * Nothing here is measured by engine.fitContent or casts shadows (userData.noFit).
 */
import * as THREE from 'three';
import type { Engine } from '@/render/engine';
import type { LevelDef } from '@/levels/types';
import type { Water } from '@/render/water';
import { clamp01, lerp, noise2, smooth } from '@/core/math';
import { Rng } from '@/core/rng';
import { landOf } from '../terrain/field';
import { Air } from './air';
import { deep, Edge, outcrops, peaks, type Bay, type Outcrop, type Peak } from './form';
import { blaze, bob } from './hang';
import { CRYSTAL_HUES, Crystals, type CrystalHue } from './crystal';
import { Paint } from './paint';
import { ROCK_LOOKS, Rocks, type RockLook, type RockLookName } from './rock';
import { PASSES, Passer, type PasserKind } from './passer';
import { Spill, type Fall } from './spill';
import { trim } from './trim';
export { Air } from './air';
export { Edge, type Bay, type Outcrop, type Peak } from './form';
export { blaze, bob, hangUniforms, HANG_FRAG, HANG_VERT } from './hang';
export { CRYSTAL_HUES, Crystals, crystalMaterial, type CrystalHue } from './crystal';
export { GOLD_TRIM, Paint, paintMaterial } from './paint';
export { ROCK_LOOKS, Rocks, rockMaterial, type Glow, type RockLook, type RockLookName } from './rock';
export { PASSES, Passer, type PasserKind } from './passer';
export { Spill, type Fall } from './spill';

export interface RimFall { /** a place near the edge; the nearest point of the outline is taken */ x: number; z: number; width: number; flow?: number; speed?: number; /** height of the lip, where it is not the level's water */ y?: number; /** where it has become mist */ bottomY?: number }
export interface Islet { x: number; y: number; z: number; r: number; /** arch = a ruined gate on top, twin = two with a bridge between, bare = needles and crystal without green. Default: turf with what you ask for */ kind?: 'arch' | 'twin' | 'bare'; /** which way it is drawn long, radians */ turn?: number; /** 0..1, to float in step with another */ phase?: number; /** how deep its root hangs, default 1.9 r */ depth?: number; /** trees */ tree?: number; crystal?: boolean; lantern?: boolean; /** height of a tower */ tower?: number; roof?: string; fall?: boolean; /** how much it rises and sinks, default 0.25 */ bob?: number; /** a chain of gold to the nearest point of the edge */ chain?: boolean; /** far away: fewer stones, a Hearth that burns on it */ far?: boolean }
export interface IslandOpts {
  look?: RockLookName | RockLook; crystal?: CrystalHue | false;
  /** turf along dry edges and on the islets: [in the shade, in the sun]; false = bare stone */
  turf?: [string, string] | false;
  /** colour of flowers in the creepers */ bloom?: string; /** 0..1: where on the edge turf may grow; default everywhere that is dry */ grown?: (x: number, z: number) => number;
  /** trees on it: two greens, or 'snag' = dead and charred, with embers at the ends. Default: as in Paint.tree */ trees?: [string, string] | 'snag';
  /** how deep the keel reaches below y 0. Default 0.6 of the island's width; the sea of clouds lies 18 under it */ depth?: number;
  /** round bites out of the edge, only where nobody can walk. Needs `trim` */ bays?: Bay[]; /** the meshes of ground and water to cut along the bays, e.g. [land.mesh, water.group] */ trim?: THREE.Object3D[];
  /** where the edge runs out. Leave out for a set worked out from the outline */ outcrops?: Outcrop[]; /** the points of the root: first the keel, then the lesser ones */ peaks?: Peak[]; /** places on the edge under which crystal runs through the rock */ veins?: [number, number][];
  /** false = none, 'auto' = two to five where there is water at the edge */ falls?: RimFall[] | 'auto' | false;
  /** the simulated water the falls are fed by */ water?: Water; /** light, middle, deep, foam (white if left out) */ tones?: [string, string, string, string?];
  /** islets beside it. Leave out for a set worked out from the outline */ islets?: Islet[]; /** extra ones far off, default 5 */ far?: number;
  /** put more into the same five meshes: crystals on the ground, shrines, chains, lanterns. Costs no draw call */ dress?: (kit: IslandKit) => void;
  /** who passes by, far behind and below. Left out: as in PASSES (passer.ts), for most islands nobody: they have built their own */ passer?: PasserKind | false;
  /** y down to which the cut wall of the terrain reaches: the rock starts there */ base?: number;
}
/** how deep the keel of an island of this size hangs, if nobody says otherwise */
export const rootDepth = (hx: number, hz: number): number => Math.round(Math.min(36, Math.max(12, 1.2 * Math.min(hx, hz))));
export interface Island { group: THREE.Group; rocks: number; /** −1 dark … 0 as ever … 1 ablaze: crystals and halos (hang.ts). `answer` 0..1: the far Hearths blink back */ blaze(k: number, answer?: number): void; dispose(): void }
export interface IslandKit { rocks: Rocks; paint: Paint; crystals: Crystals; spill: Spill; air: Air; rng: Rng; /** colour of the crystals' light */ glow: string }
type V3 = [number, number, number];

type Trees = [string, string] | 'snag' | undefined;
const tree = (p: Paint, at: V3, h: number, kind: Trees, lean: [number, number]): void => { if (kind === 'snag') p.snag(at, h * 0.9, { lean }); else p.tree(at, h, kind, { lean }); };
/** a whole small island into the same collectors. No two have the same outline: each is drawn long one way, with a bay or two in it */
export function islet(R: Rng, k: { rocks: Rocks; paint: Paint; crystals: Crystals; spill: Spill; air: Air }, o: Islet, c: { turf: [string, string] | false; glow: string | null; lite: boolean; bloom?: string; trees?: Trees }): void {
  const { rocks, paint, crystals, air } = k, { x, y, z, r } = o, D = o.depth ?? r * 1.9, far = !!o.far, b = bob(o.bob ?? (far ? 0 : 0.25), R.next()), few = far || c.lite, kind = o.kind, turf = kind === 'bare' ? false : c.turf; rocks.mass(y + 0.3, D, b); paint.bob = b; const tip: [number, number] = [R.range(-0.25, 0.25) * r, R.range(-0.25, 0.25) * r];
  if (kind === 'twin') { // two that broke apart, and a bridge that still holds them together
    const a = o.turn ?? R.range(-0.5, 0.5), q = r * 0.60, d = r * 1.16 + q + r * 0.55, dx = Math.cos(a), dz = Math.sin(a), B: Islet = { ...o, kind: undefined, x: x - dx * d * 0.4, z: z - dz * d * 0.4, r: r * 0.86, tree: 1, tower: o.tower }, S: Islet = { ...o, kind: undefined, chain: false, x: x + dx * d * 0.6, y: y - r * 0.12, z: z + dz * d * 0.6, r: q, depth: q * 2.1, tree: 0, tower: undefined, fall: false, crystal: false, lantern: true }; for (const i of [B, S]) islet(R, k, { ...i, bob: o.bob ?? 0.25, phase: b % 1 }, c);
    paint.bob = b; paint.bridge([B.x + dx * B.r * 0.80, B.y + B.r * 0.07, B.z + dz * B.r * 0.80], [S.x - dx * q * 0.74, S.y + q * 0.10, S.z - dz * q * 0.74], r * 0.24); return; }
  if (o.phase !== undefined) { const f = Math.floor(b) + o.phase; paint.bob = f; rocks.mass(y + 0.3, D, f); } const bb = paint.bob;
  // the outline: an egg with noise in it, used by stones and turf alike
  const tu = o.turn ?? R.next() * 3.14, lo = R.range(1.02, 1.30), ph = R.next() * 20, edge = (a: number): number => { const u = Math.cos(a - tu) / lo, v = Math.sin(a - tu) * lo; return (r / Math.hypot(u, v)) * (0.74 + 0.52 * noise2(Math.cos(a) * 1.25 + ph, Math.sin(a) * 1.25 + ph)); };
  rocks.shard({ x, z, top: y - 0.02 * r, r: r * 0.74, depth: D, lean: tip, courses: few ? 1 : 2, girth: 0.60, waist: 0.40, sides: 7, moss: turf ? 0.5 : 0.1, long: lo, turn: tu });
  const n = few ? 5 : Math.round(6 + r * 0.5), a0 = R.next() * 6.283; for (let i = 0; i < n; i++) { const a = a0 + ((i + R.range(-0.25, 0.25)) / n) * 6.283, big = i % 3 === 0, q = r * (big ? R.range(0.44, 0.54) : R.range(0.20, 0.34)), d = edge(a) - q * R.range(0.6, 0.85), dx = Math.cos(a), dz = Math.sin(a); rocks.shard({ x: x + dx * d, z: z + dz * d, top: y - (big ? R.range(0.0, 0.05) : R.range(0.06, 0.20)) * r, r: q, long: R.range(1, 1.5), turn: a + 1.57, depth: D * (big ? R.range(0.52, 0.72) : R.range(0.22, 0.42)), lean: [-dx * d * (big ? 0.55 : 0.3), -dz * d * (big ? 0.55 : 0.3)], courses: 1, moss: turf ? 0.7 : 0.1, sides: 6 }); }
  if (!few) for (let i = 0; i < 2; i++) { const a = R.next() * 6.283, d = r * R.range(0.9, 1.4), q = r * R.range(0.06, 0.13); rocks.mass(y - D * 0.3, r, bob(0.35, R.next())).shard({ x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, top: y - D * R.range(0.25, 0.85), r: q, depth: q * 2.6, sides: 5 }); }
  let G = (px: number, pz: number): number => rocks.top(px, pz) ?? y; if (turf) G = paint.cap({ at: [x, y, z], r, colors: turf, seg: few ? 16 : 26, hang: 0.25 + r * 0.09, out: (a) => (edge(a) / r) * 1.05 });
  const on = (a: number, t: number): V3 => { const d = edge(a) * t, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; return [px, G(px, pz), pz]; };
  if (o.tower) paint.tower(on(tu, 0.12), o.tower, { roof: o.roof });
  if (kind === 'arch') { const h = r * 0.92, p = on(tu + 1.2, 0.10); rocks.mass(y + h, D + h, bb).arch([p[0], p[1] - 0.15, p[2]], h, tu, { whole: 0.7, moss: 0.4 }); for (const t of [0.5, 0.68]) { const q = on(tu + 2.9 + t, t); rocks.block({ at: [q[0], q[1] - 0.1, q[2]], size: [r * 0.16, r * 0.13, r * 0.14], yaw: t * 9, lean: [0.1, 0.2], moss: 0.4 }); } rocks.mass(y + 0.3, D, bb); }
  if (kind === 'bare') for (const [t, e, h] of [[0.0, 0.10, 1.15], [2.2, 0.42, 0.66], [4.1, 0.50, 0.42]]) { const p = on(a0 + t, e); rocks.mass(y + r, D + r, bb).spire({ x: p[0], z: p[2], foot: p[1] - 0.3, r: r * (0.16 + 0.12 * h), h: r * h, lean: [r * 0.10 * h, r * 0.05], moss: 0.15 }); } rocks.mass(y + 0.3, D, bb);
  for (let i = 0; i < (o.tree ?? 0); i++) { const a = a0 + 2.2 + i * 2.5, p = on(a, o.tower || i ? R.range(0.45, 0.62) : 0.25); tree(paint, p, Math.min(4.2, r * (i ? 0.62 : 0.95)) * R.range(0.85, 1.1), c.trees, [Math.cos(a) * 0.18, Math.sin(a) * 0.18]); }
  if (o.lantern) { const p = on(a0 + 0.7, 0.5), h = Math.max(1.1, r * 0.34); paint.lantern(p, h); air.light(p[0], p[1] + h * 0.7, p[2], h * 1.5, '#ffbe62', 0.8, bb); }
  if (turf && !few) paint.tufts(Array.from({ length: Math.round(8 + r * 5) }, (_, i) => on(i * 2.39996, 0.94 * Math.sqrt((i + 0.5) / (8 + r * 5)))), 0.42, turf, ['#ffffff', '#ffe08a', c.bloom ?? '#f2a0c8']);
  if (turf && !far) { const m = Math.round(r * (c.lite ? 1.4 : 2.6)); for (let i = 0; i < m; i++) { const a = R.next() * 6.283, p = on(a, 1.0); paint.vine([p[0], y - 0.15, p[2]], [Math.cos(a), Math.sin(a)], R.range(0.25, 0.75) * r, turf, R.chance(0.35) ? c.bloom : undefined); } for (let i = 0; i < 2; i++) { const a = R.next() * 6.283; paint.root([x + Math.cos(a) * r * 0.6, y - r * 0.5, z + Math.sin(a) * r * 0.6], [Math.cos(a), -1, Math.sin(a)], r * R.range(0.7, 1.2), 0.05 + r * 0.014); } }
  if (c.glow && (o.crystal || kind === 'bare')) for (const [t, e, l] of kind === 'bare' ? [[0.9, 0.42, 0.72], [3.1, 0.55, 0.40]] : [[4, 0.58, 0.50]]) { const a = a0 + t, p = on(a, e); crystals.cluster({ at: p, dir: [Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4], r: r * l * 0.16, len: r * l, n: far ? 3 : 6, bob: bb, on: rocks }); air.halo(p[0], p[1] + r * l * 0.5, p[2], r * l * 1.35, c.glow, 0.9, bb); }
  if (o.fall) { const a = Math.atan2(50 - z, -x) + R.range(-0.5, 0.5), dx = Math.cos(a), dz = Math.sin(a), e = edge(a), w = Math.max(0.8, r * 0.30), f: Fall = { x: x + dx * e, y: y + 0.16, z: z + dz * e, nx: dx, nz: dz, width: w, bottomY: y - D * 1.25, flow: 1.0, speed: 0.9, lead: e * 0.5, bob: bb }; k.spill.fall(f); if (turf) paint.cap({ at: [x + dx * e * 0.42, y + 0.10, z + dz * e * 0.42], r: w * 0.95, colors: ['#2f9fd0', '#58d2e0'], rise: 0.02, hang: 0.01, seg: 12, y: (px, pz) => G(px, pz) + 0.07, hem: () => 0 }); const p = Spill.foot(f, 0.9); for (let i = 0; i < 2; i++) air.mist(p[0], p[1] + i * 0.4, p[2], r * 0.42, 0.55, bb); }
  if (far) air.light(x + Math.cos(tu) * r * 0.1, y + (o.tower ?? r * 0.3) * 0.74, z + Math.sin(tu) * r * 0.1, (o.tower ?? r) * 0.8, '#ffb451', 1, bb);
}

/** everything of an island in its five collectors, before it becomes meshes. No renderer needed: tools and tests can look at the form alone */
export function composeIsland(def: LevelDef, o: IslandOpts = {}, lite = false): { kit: IslandKit; look: RockLook; hue: CrystalHue | null; depth: number; size: number } {
  const R = new Rng(`island ${def.id}`), e = new Edge(def, landOf(def), o.bays), { hx, hz, per, W } = e, N = Math.min(hx, hz), big = clamp01((N - 8) / 14), D = o.depth ?? rootDepth(hx, hz), base = o.base ?? -3;
  const look = typeof o.look === 'object' ? o.look : ROCK_LOOKS[o.look ?? 'loam'], hue = o.crystal === false ? null : (o.crystal ?? 'aether'), glow = hue ? CRYSTAL_HUES[hue].glow : null, turf = o.turf === undefined ? ([look.moss, look.moss2] as [string, string]) : o.turf;
  const rocks = new Rocks(R.fork('rock')), paint = new Paint(R.fork('green')), crystals = new Crystals(R.fork('crystal')), spill = new Spill(R.fork('spill')), air = new Air(), kit: IslandKit = { rocks, paint, crystals, spill, air, rng: R.fork('dress'), glow: glow ?? '#ffffff' };
  const green = (r: { x: number; z: number; y: number }): number => (turf && !e.wet(r) && (W === null || r.y > W + 0.5) ? (o.grown ? o.grown(r.x, r.z) : 1) : 0), rel = (n: readonly [number, number], d: number, along = 0): [number, number] => [-n[0] * d - n[1] * along, -n[1] * d + n[0] * along];

  /** the lowest ground over a stone: nothing of the root may come up through a river bed or the bottom of the sea */
  const bed = (x: number, z: number, r: number): number => { let m = 99; for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (e.sd(x + i * r, z + j * r) < 0) m = Math.min(m, e.land.height(x + i * r, z + j * r)); return m; };

  // --- where water goes over the edge
  const falls: RimFall[] = o.falls === 'auto' || o.falls === undefined ? springs(e, R) : o.falls || [], gaps = falls.map((f) => { const r = e.near(f.x, f.z); return { f, r, s: r.s, w: f.width / 2 }; }), open = (s: number, pad = 0): boolean => gaps.some((g) => e.dist(g.s, s) < g.w + pad);
  for (const g of gaps) {
    const y = g.f.y ?? W ?? g.r.y, F: Fall = { x: g.r.x + g.r.nx * 0.75, y, z: g.r.z + g.r.nz * 0.75, nx: g.r.nx, nz: g.r.nz, width: g.f.width, bottomY: g.f.bottomY ?? y - Math.min(D * 0.5, 8.5 + g.f.width) * R.range(0.92, 1.08), flow: g.f.flow, speed: g.f.speed, lead: 1.5, sea: !!o.water }; spill.fall(F);
    // it ends in its own cloud of mist, which hangs there whatever the sea below does
    const n = Math.max(2, Math.round(1.5 + g.f.width * (lite ? 0.3 : 0.55))); for (let i = 0; i < n; i++) { const p = Spill.foot(F, R.range(0.84, 0.95)), q = (i / (n - 1) - 0.5) * g.f.width * 1.05; air.mist(p[0] - g.r.nz * q + g.r.nx * 0.6, p[1] + 0.6, p[2] + g.r.nx * q + g.r.nz * 0.6, R.range(2.4, 3.4) * (0.75 + 0.07 * g.f.width), 0.9); }
  }

  // --- outcrops: the edge runs out here and draws in there. They come first, everything else keeps clear of them
  rocks.mass(2.5, D + 2.5); const crops = (o.outcrops ?? outcrops(e, R.fork('crops'), gaps.map((g) => [g.s, g.w]))).map((q) => ({ q, s: e.near(q.x, q.z).s, h: q.w * 0.43 })).sort((a, b) => a.s - b.s), onCrop = (s: number, pad = 0): boolean => crops.some((c) => e.dist(c.s, s) < c.h + pad);
  for (const { q, s } of crops) outcrop(q, s);
  function outcrop(q: Outcrop, s: number): void {
    const { r, p, turn, n } = e.frame(s), out = q.out, w = q.w, sg = q.lean ?? R.sign(), y = e.top(r) - (q.drop ?? 0.3), dep = q.depth ?? (4 + 1.15 * out) * R.range(0.75, 1.2), inn = e.wet(r) ? 0.5 : 1.2, grown = q.turf ?? green(r) > 0.4, mark = rocks.count;
    const stone = (u: number, reach: number, half: number, top: number, depth: number, x: { courses?: number; moss?: number; tilt?: number; chisel?: number; sides?: number } = {}): void => { const t = (reach + inn) / 2, [px, pz] = p(u, (reach - inn) / 2); rocks.shard({ x: px, z: pz, top, r: t * 1.06, long: Math.max(0.75, half / t), turn, depth, lean: rel(n, depth * 0.42, R.range(-0.1, 0.1) * depth), waist: 0.3, girth: 0.86, sides: 7, tilt: 0.05, chisel: 0.6, moss: grown ? 0.5 : 0.34, ...x }); };
    stone(0.05 * w * sg, out, 0.38 * w, y, dep, { courses: lite ? 1 : 2 });
    stone(0.40 * w * sg, out * 0.62, 0.19 * w, y - R.range(0.6, 1.3), dep * 0.64); stone(-0.43 * w * sg, out * 0.42, 0.16 * w, y + R.range(0.3, 0.9), dep * 0.52);
    { const [px, pz] = p(-0.15 * w * sg, out * 0.88), t = 0.5 + 0.17 * out; rocks.shard({ x: px, z: pz, top: y - R.range(1.7, 2.9), r: t, long: 1.5, turn, depth: dep * 0.42, lean: rel(n, dep * 0.2), waist: 0.35, girth: 0.8, moss: 0.8, tilt: 0.06 }); }
    for (let i = 0; i < (lite ? 1 : 3); i++) { const [px, pz] = p(w * R.range(0.28, 0.52) * (i % 2 ? sg : -sg), out * R.range(0.25, 0.7)), t = R.range(0.35, 0.65); rocks.shard({ x: px, z: pz, top: y - R.range(0.9, 2.4), r: t, depth: t * R.range(2.4, 4), lean: rel(n, t), moss: 0.5 }); }
    for (let i = 0; i < 2; i++) { const u = w * R.range(-0.45, 0.45), [px, pz] = p(u, out + R.range(0.7, 1.9)), t = R.range(0.22, 0.48); if (open(s + u, 1.2)) continue; rocks.mass(y + 1, 9, bob(0.16, R.next())).shard({ x: px, z: pz, top: y - R.range(1.5, 5), r: t, depth: t * 2.8, sides: 5 }); } rocks.mass(2.5, D + 2.5);
    if (q.spire) for (const [u, v, k, t] of [[-0.10, 0.52, 1, 0.20], [-0.26, 0.38, 0.62, 0.19], [0.06, 0.68, 0.36, 0.22]]) { const [px, pz] = p(u * w * sg, v * out), h = q.spire * k; rocks.spire({ x: px, z: pz, foot: (rocks.top(px, pz, mark) ?? y) - 0.3, r: h * t + 0.15, h, lean: rel(n, -h * 0.14, h * 0.10 * sg), moss: grown ? 0.5 : 0.2 }); }
    // turf from the land out over the stone. It keeps inside the stone, leaves a bare rim here and there, and hangs over where it meets the air
    const inl = (x: number, z: number): number => (x - r.x) * n[0] + (z - r.z) * n[1], stoneTop = (x: number, z: number): number | null => { const t = rocks.top(x, z, mark); return t !== null && t > y - 1.1 && t < y + 0.35 /* higher stones stand beside it: turf on them would be a green fin */ ? t : null; }, ground = (x: number, z: number): number => { const v = inl(x, z), t = stoneTop(x, z), g = e.land.height(x - n[0] * Math.max(0, v + 0.1), z - n[1] * Math.max(0, v + 0.1)) + 0.05; return v <= 0 ? g : lerp(g, (t ?? y) + 0.07, smooth(0, 1.3, v)); };
    let G = (x: number, z: number): number => rocks.top(x, z, mark) ?? y;
    if (grown && turf) {
      const back = 1.5, a = 0.42 * w, b = (out + back) / 2, [cx, cz] = p(0.03 * w * sg, (out - back) / 2), ph = R.next() * 9;
      G = paint.cap({ at: [cx, y, cz], r: b, colors: turf, seg: lite ? 14 : 24, hang: 0.55, y: ground, hem: (an) => (Math.cos(an) * n[0] + Math.sin(an) * n[1] > -0.3 ? 1 : 0), out: (an) => { const dx = Math.cos(an), dz = Math.sin(an), du = dx * n[1] - dz * n[0], dv = dx * n[0] + dz * n[1]; let l = (1 / Math.hypot(du / a, dv / b)) * (0.80 + 0.34 * noise2(du * 2.2 + ph, dv * 2.2 + ph)); while (l > 0.4 && inl(cx + dx * l, cz + dz * l) > 0.1 && stoneTop(cx + dx * (l + 0.12), cz + dz * (l + 0.12)) === null) l -= 0.12; return l / b; } });
      const m = Math.round(w * out * (lite ? 0.35 : 0.85)); paint.tufts(Array.from({ length: m }, (_, i): V3 => { const q1 = Math.sqrt((i + 0.5) / m) * 0.84, an = i * 2.39996, [x, z] = p(0.03 * w * sg + Math.cos(an) * a * q1, (out - back) / 2 + Math.sin(an) * b * q1); return [x, G(x, z), z]; }), 0.42, turf, ['#ffffff', '#ffe08a', o.bloom ?? '#f2a0c8']);
    }
    // a few stones lie about on it, toward the end that is not built on
    for (let i = 0; i < (lite ? 1 : Math.round(w * 0.35)); i++) { const t = R.range(0.22, 0.62) * (i ? 0.8 : 1.25), [x, z] = p(-sg * w * R.range(0.06, 0.40), out * R.range(0.1, 0.72)), h = rocks.top(x, z, mark); if (h !== null && h > y - 0.8) rocks.shard({ x, z, top: h + t * R.range(0.5, 0.9), r: t, long: R.range(1, 1.5), turn: R.next() * 3, depth: t * 2.4, girth: 1.02, waist: 0.5, moss: 0.3, chisel: 0.9, sides: 6, tilt: 0.25 }); }
    if (turf && !grown && !lite) { const spots: V3[] = []; for (let i = 0; i < w * 1.3; i++) { const [x, z] = p(w * R.range(-0.4, 0.4), out * R.range(-0.05, 0.8)), t = rocks.top(x, z, mark); if (t !== null && t > y - 0.8) spots.push([x, t - 0.03, z]); } paint.tufts(spots, 0.44, turf, ['#ffffff', o.bloom ?? '#f2a0c8']); }
    if (turf) { const m = lite ? 2 : Math.round(w * 0.55); for (let i = 0; i < m; i++) { const u = w * (R.chance(0.6) ? R.range(-0.12, 0.10) : R.range(-0.45, 0.45)), from = p(u, out + 1.2), h = rocks.touch([from[0], y - 0.35, from[1]], [-n[0], 0, -n[1]], out + 2); if (h) paint.vine([h[0], h[1], h[2]], n, R.range(0.25, 1) * (grown ? 4.2 : 2.2), turf, R.chance(0.35) ? o.bloom : undefined); } if (!lite) for (let i = 0; i < 2; i++) { const [px, pz] = p(w * R.range(-0.4, 0.4), out * 0.5); paint.root([px, y - 2.2, pz], [n[0] * 0.9, -0.8, n[1] * 0.9], R.range(2.5, 5), R.range(0.10, 0.17)); } }
    const stand = (u: number, v: number): V3 => { const [x, z] = p(u * w * sg, v * out); return [x, G(x, z), z]; };
    if (q.tree) tree(paint, stand(-0.14, 0.42), q.tree, o.trees, [n[0] * 0.28, n[1] * 0.28]);
    if (q.lantern) { const a = stand(0.16, 0.62); paint.lantern(a, q.lantern); air.light(a[0], a[1] + q.lantern * 0.7, a[2], q.lantern * 1.4, '#ffbe62', 0.8); }
    if (q.arch) { const a = stand(0.04, 0.44); rocks.mass(a[1] + q.arch, D + 4).arch([a[0], a[1] - 0.1, a[2]], q.arch, Math.atan2(n[1], n[0]) + 1.1 * sg, { whole: 0.62 }).mass(2.5, D + 2.5); }
    if (q.crystal && glow) { const a = stand(0.20, 0.5); crystals.cluster({ at: a, dir: [n[0] * 0.3, 1, n[1] * 0.3], r: q.crystal * 0.15, len: q.crystal, n: lite ? 4 : 6, on: rocks }); air.halo(a[0], a[1] + q.crystal * 0.4, a[2], q.crystal * 1.0, glow, 0.8); }
  }

  // --- between them the edge draws in: broken stones of three sizes, never two of a size in a row, some above the turf and some below
  const SIZES = [[3.4, 5.0], [1.7, 2.5], [0.8, 1.2]], lips: { s: number; w: number; e: number; y: number }[] = []; let was = 0;
  for (let s = 0; s < per - 0.3; ) {
    const c0 = crops.find((c) => e.dist(c.s, s + 0.05) < c.h - 0.35); if (c0) { s += Math.max(0.1, e.ahead(s, c0.s + c0.h - 0.35)); continue; }
    const g0 = gaps.find((g) => e.dist(g.s, s + 0.05) < g.w), stop = Math.min(per - s + 0.3, ...crops.map((c) => e.ahead(s, c.s - c.h) + 0.35), ...gaps.map((g) => e.ahead(s, g.s - g.w)).filter((d) => d > 0.05)); let kind = weigh(R, [0.34, 0.38, 0.28]); if (kind === was) kind = (kind + 1) % 3; was = kind; let w = R.range(SIZES[kind][0], SIZES[kind][1]) * (lite ? 1.3 : 1);
    if (g0) w = Math.min(R.range(1.4, 2.6), Math.max(0.5, e.ahead(s, g0.s + g0.w))); else if (stop < w + 0.8) w = stop; if (w < 0.3) { s += Math.max(w, 0.1); continue; }
    const m = s + w / 2, { r, p, turn, n } = e.frame(m), wet = e.wet(r) || e.wet(e.at(s)) || e.wet(e.at(s + w)), y0 = e.top(r), tall = Math.max(0, y0 - 4), ex = g0 ? R.range(0.35, 0.6) : [R.range(0.6, 1.5), R.range(0.3, 0.9), R.range(0.5, 1.3)][kind] * (e.corner(r) > 0.2 ? 0.7 : lerp(0.6, 2.0, smooth(0.35, 0.68, noise2(m * 0.085, 21.7)))) /* the shore comes and goes in long waves */, inn = wet ? 0.26 : [R.range(0.9, 1.9), R.range(0.6, 1.3), 0.4][kind], half = (ex + inn) / 2;
    const y = g0 ? (W ?? r.y) - R.range(0.26, 0.4) : wet ? W! + [R.range(0.35, 0.95), R.range(0.12, 0.4), R.range(0.08, 0.3)][kind] : y0 + [R.range(0.0, 0.45), R.range(-0.5, 0.25), -R.range(0.6, 1.5)][kind] - tall * R.range(0.05, 0.25), dep = g0 ? 3 : [R.range(3.4, 6), R.range(2.4, 4.2), R.range(1.3, 2.4)][kind] + tall * 0.7 + (wet ? 0.6 : 0), [x, z] = p(0, ex - half);
    rocks.shard({ x, z, top: y, r: half * 1.08, long: Math.max(0.7, (w * (g0 || stop <= w ? 0.52 : 0.60)) / half), turn: turn + (g0 ? 0 : R.range(-0.16, 0.16)), depth: dep, lean: rel(n, dep * 0.3, R.range(-0.12, 0.12) * dep), courses: kind === 0 && !lite ? 2 : 1, girth: 0.8, waist: 0.4, moss: g0 ? 0 : wet ? R.range(0.28, 0.5) : 0.55 + 0.35 * green(r), sides: 6, tilt: g0 ? 0.03 : 0.12, chisel: g0 ? 0 : 0.9 }); lips.push({ s: m, w, e: ex, y });
    if (!g0 && !lite && kind !== 2 && R.chance(0.55)) { const [px, pz] = p(w * R.range(-0.4, 0.4), ex + R.range(-0.1, 0.35)), t = R.range(0.4, 0.8); rocks.shard({ x: px, z: pz, top: y - R.range(0.8, 2.4), r: t, long: R.range(1, 1.5), turn, depth: t * R.range(2, 3.4), lean: rel(n, t * 0.8), moss: 0.7 }); }
    if (tall > 1 && kind === 0) { const [px, pz] = p(R.range(-1, 1), 0.9), t = R.range(1.4, 2.1); rocks.shard({ x: px, z: pz, top: y0 * R.range(0.42, 0.62), r: t, long: 1.5, turn, depth: y0 * 0.6 + 3, lean: rel(n, 1.5), waist: 0.4, girth: 0.82, moss: 0.9, tilt: 0.06 }); }
    s += g0 ? w : w * R.range(0.84, 0.95);
  }

  // --- the flank: great calm faces with smaller stones in the cracks between them, all leaning in under the island
  const P = o.peaks ?? peaks(hx, hz, D, R.fork('peaks')), flank: number[] = []; was = 1;
  for (let s = 0; s < per - 0.5; ) {
    let kind = weigh(R, [0.46, 0.32, 0.22]); if (kind === was) kind = (kind + 1) % 3; was = kind; const w = [R.range(6.4, 9.4), R.range(3.0, 4.4), R.range(1.5, 2.2)][kind] * (lite ? 1.15 : 1) * (0.5 + 0.5 * big), { r, p, turn, n } = e.frame(s + w / 2), shy = open(s + w / 2, w * 0.5 + 0.2), t0 = [R.range(2.5, 3.3), R.range(1.5, 2.1), R.range(0.8, 1.2)][kind] * (0.6 + 0.4 * big), v0 = (shy ? -0.9 : [R.range(0, 0.7), R.range(0.3, 1.0), R.range(0.5, 1.2)][kind]) - t0, y0 = Math.min(-0.9, e.top(r) - 1.7) - (kind ? R.range(0, 1.4) : 0), low = bed(...p(0, v0), t0) - 0.35,
      // behind a flooded edge there is no room for a thick stone: it is a slab there, and stands further out
      slab = low < y0 && !shy, t = slab ? Math.min(t0, Math.max(0.9, w * 0.19)) : t0, [x, z] = p(0, slab ? t - 0.8 : v0), y = shy ? Math.min(y0, low) : y0, d = Math.max(4, deep(e, P, r.x - r.nx * 3, r.z - r.nz * 3) * [R.range(0.95, 1.25), R.range(0.6, 0.85), R.range(0.42, 0.62)][kind]);
    rocks.shard({ x, z, top: y, r: t, long: (w * 0.56) / t, turn: turn + R.range(-0.10, 0.10), depth: d + y * 0.5, lean: rel(n, d * [0.85, 0.62, 0.5][kind], R.range(-0.14, 0.14) * d), courses: kind === 0 && !lite ? 2 : 1, girth: 0.84, waist: 0.34, moss: kind === 0 ? -0.8 : 0.3, sides: kind === 0 ? 6 : 5 }); if (kind === 0) flank.push(s + w / 2); s += w * 0.9;
  }
  // --- the belly (the wall of kit/plinth is closed underneath, so no sky shows through): two rows that lead down to the peaks, and the peaks themselves
  rocks.plain = lite;
  for (const [inset, gap, t0, t1] of [[6.0, 7.4, 3.0, 4.4], [12, 9, 3.6, 5.2]]) { if (inset > N * 0.8) break; const len = per - 6.283 * inset, m = Math.round(len / (gap * (lite ? 1.3 : 1))); for (let i = 0; i < m; i++) { const u = e.at(((i + R.range(-0.3, 0.3)) / m) * per), x = u.x - u.nx * inset, z = u.z - u.nz * inset, d = deep(e, P, x, z) * R.range(0.9, 1.15); rocks.shard({ x, z, top: Math.min(base, bed(x, z, t0) - 0.5), r: R.range(t0, t1), long: R.range(1, 1.4), turn: R.next() * 3.14, depth: Math.max(3, d + base), lean: rel([u.nx, u.nz], d * 0.6), girth: 0.80, waist: 0.40, moss: -0.5, sides: 6 }); } }
  const tips: { at: V3; h: number; r: number }[] = []; P.forEach((k, i) => {
    const put = (a: number, dist: number, r: number, h: number, pull: number, courses = 1, moss = -0.5): void => { const c = Math.cos(a), q = Math.sin(a); rocks.shard({ x: k.x + c * dist, z: k.z + q * dist, top: Math.min(base, bed(k.x + c * dist, k.z + q * dist, r) - 0.5), r, long: R.range(1, 1.25), turn: a + 1.57, depth: Math.max(3, h + base), lean: [-c * dist * pull, -q * dist * pull], girth: 0.66, waist: 0.44, courses: lite ? 1 : courses, moss, sides: 6 }); }, a0 = R.next() * 6.283;
// one great stone that runs down to a single point, in its own slow taper; the rest lean on it
    const r0 = k.r * 0.36; rocks.shard({ x: k.x, z: k.z, top: Math.min(base, bed(k.x, k.z, r0) - 0.5), r: r0, long: 1.18, turn: R.next() * 3, depth: k.h + base, lean: [R.range(-0.5, 0.5) * r0 * 0.5, R.range(-0.5, 0.5) * r0 * 0.5], girth: 0.56, waist: 0.40, sides: 7, moss: -0.7, cut: glow && i < 2 ? 0.90 : 1 }); tips.push({ at: rocks.tip, h: k.h, r: r0 });
    const n1 = i ? 4 : 5, n2 = i ? 4 : 7; for (let j = 0; j < n1; j++) put(a0 + ((j + R.range(-0.2, 0.2)) / n1) * 6.283, k.r * R.range(0.28, 0.36), k.r * R.range(0.20, 0.27), k.h * (j === 0 ? 0.82 : R.range(0.56, 0.74)), 0.85, 2); for (let j = 0; j < n2; j++) put(a0 + 0.5 + ((j + R.range(-0.25, 0.25)) / n2) * 6.283, k.r * R.range(0.52, 0.68), k.r * R.range(0.16, 0.25), k.h * R.range(0.34, 0.50), 0.62); if (!lite) for (let j = 0; j < n1; j++) put(a0 + 0.9 + ((j + R.range(-0.3, 0.3)) / n1) * 6.283, k.r * R.range(0.34, 0.5), k.r * 0.065, k.h * R.range(0.36, 0.58), 0.6, 1, 0);
  }); rocks.plain = false;

  // --- a few shelves under the bays, with turf and a tree that holds on
  { const m = lite ? 2 : Math.round(4 * big); for (let i = 0; i < m; i++) { let s = ((i + R.range(0.1, 0.9)) / m) * per; for (let t = 0; t < 12 && (open(s, 3.5) || onCrop(s, 1)); t++) s += 1.7; if (open(s, 3) || onCrop(s)) continue; const { r, p, turn, n } = e.frame(s), y = Math.min(-3.4, e.top(r) - 4) - R.range(0, 3.5), t = R.range(1.5, 2.5), [x, z] = p(0, R.range(-0.5, 0.3)); rocks.ledge({ x, z, top: y, r: t, long: R.range(1.5, 2.1), turn, moss: 1 }); if (turf) { const mark = rocks.count - 1, G = paint.cap({ at: [x, y, z], r: t * 1.02, colors: turf, seg: lite ? 10 : 14, hang: 0.5, y: (a, b) => (rocks.top(a, b, mark) ?? y) + 0.07, hem: (an) => (Math.cos(an) * n[0] + Math.sin(an) * n[1] > -0.2 ? 1 : 0), out: (an) => { const dx = Math.cos(an), dz = Math.sin(an); let l = t * 1.5; while (l > 0.5 && rocks.top(x + dx * (l + 0.1), z + dz * (l + 0.1), mark) === null) l -= 0.1; return (l / (t * 1.02)) * (0.84 + 0.2 * noise2(dx * 2 + i, dz * 2)); } }); if (i % 2 === 0 && !lite) { const [a, b] = p(0.3, 1.4); tree(paint, [a, G(a, b), b], R.range(1.6, 2.4), o.trees, [n[0] * 0.4, n[1] * 0.4]); } } } }

  // --- what grows along the bays: turf that hangs over the broken stones in tatters, creepers in bunches
  if (turf) {
    const step = lite ? 0.8 : 0.5, m = Math.round(per / step), line = Array.from({ length: m }, (_, i) => { const s = (i / m) * per, { r, p, n } = e.frame(s), g = onCrop(s, -0.3) || open(s, 0.3) ? 0 : green(r) * smooth(0.46, 0.60, noise2(s * 0.16, 3.3) * 0.7 + noise2(s * 0.5, 8.1) * 0.3); let v = 0, y = r.y; if (g > 0.02) for (v = 1.7; v > 0; v -= 0.15) { const q = p(0, v), t = rocks.top(q[0], q[1]); if (t !== null && t > r.y - 1.0) { y = Math.min(t, r.y + 0.9); break; } } const q = p(0, Math.max(0, v - 0.28)); return { x: q[0], y: y + 0.04, z: q[1], nx: n[0], nz: n[1], w: g }; }); paint.tuft(line, turf, { closed: true, hang: 0.9, over: 0.34 });
    // and grass on the seam between ground and stone, so that no straight line is left of the old edge
    { const spots: V3[] = []; for (let s = 0; s < per; s += lite ? 0.8 : 0.3) { const { r, p } = e.frame(s + R.range(-0.2, 0.2)); if (open(s, 0.4) || green(r) < 0.35) continue; const v = R.range(-0.75, 0.45), q = p(0, v), t = rocks.top(q[0], q[1]), g = e.land.height(q[0], q[1]); if (v > 0.05 && (t === null || t < g - 1)) continue; spots.push([q[0], Math.max(t ?? -99, v < 0.05 ? g : -99), q[1]]); } paint.tufts(spots, 0.5, turf); }
    for (const l of lips) { if (open(l.s, l.w * 0.5 + 0.4)) continue; const { r, p, n } = e.frame(l.s), g = green(r), c = (g > 0.3 ? 0.42 : 0.16) * (lite ? 0.5 : 1); if (!R.chance(c)) continue; const bunch = R.int(2, 4), len = R.range(1.4, g > 0.3 ? 5 : 2.6); for (let i = 0; i < bunch; i++) { const q = p(R.range(-0.5, 0.5) * l.w, l.e + 1.5), h = rocks.touch([q[0], l.y - 0.3, q[1]], [-n[0], 0, -n[1]], 4); if (h) paint.vine(h, n, len * [1, 0.55, 0.8, 0.35][i], turf, i === 0 && R.chance(0.4) ? o.bloom : undefined); } }
    if (!lite) for (const l of lips) { const { r, p } = e.frame(l.s); if (open(l.s) || (!e.wet(r) && green(r) < 0.3)) continue; const spots: V3[] = []; for (let i = 0; i < 2; i++) { const q = p(R.range(-0.36, 0.36) * l.w, l.e * R.range(0.15, 0.7)), y = rocks.top(q[0], q[1]); if (y !== null && y < l.y + 0.5) spots.push([q[0], y - 0.03, q[1]]); } paint.tufts(spots, 0.38, turf, ['#ffffff', o.bloom ?? '#ffe08a']); }
  }

  // --- crystal: the keel ends in one, a lesser point in another; veins run through three of the great faces. Everything else is bare
  if (glow) {
    tips.slice(0, big ? 2 : 1).forEach(({ at: a, h, r }, i) => { const len = h * (i ? 0.17 : 0.15) + 1; crystals.cluster({ at: [a[0], a[1] + len * 0.08, a[2]], dir: [R.range(-0.12, 0.12), -1, R.range(-0.12, 0.12)], r: Math.min(r * 0.30, len * 0.18), len, n: i ? 4 : 5, spread: 0.36, on: rocks, glow: 1.7 }); air.halo(a[0], a[1] - len * 0.3, a[2], len * 1.3, glow, 0.9); });
    const m = Math.min(lite ? 3 : 4, flank.length); for (let i = 0; i < m; i++) { let s = o.veins?.[i] !== undefined ? e.near(...o.veins[i]).s : flank[Math.floor(((i + R.range(0.2, 0.8)) / m) * flank.length)]; for (let t = 0; t < 8 && open(s, 3); t++) s += 2; const { p, n } = e.frame(s), y = -R.range(4.5, 8), q = R.sign(), a = p(-1.9 * q, 7), b = p(1.5 * q, 7), sz = R.range(2.0, 2.9); const c = crystals.vein({ from: [a[0], y, a[1]], to: [b[0], y - R.range(2.4, 4.4), b[1]], into: [-n[0], 0.12, -n[1]], n: 4, len: sz, on: rocks }); if (c) air.halo(c[0] + n[0] * 0.8, c[1], c[2] + n[1] * 0.8, sz * 1.25, glow, 0.8); }
    for (let i = 0; i < (lite ? 12 : 40); i++) { const r = e.at(R.next() * per), d = R.range(-7, 4); air.mote(r.x + r.nx * d, -R.range(9, 22), r.z + r.nz * d, R.range(6, 14), i % 4 ? glow : '#ffe2a0', R.range(0.07, 0.14)); }
  }

  // --- neighbours
  const list = o.islets ?? beside(R.fork('beside'), hx, hz, lite); for (const i of list) { islet(R.fork(`${i.x}`), kit, i, { turf, glow, lite, bloom: o.bloom, trees: o.trees }); if (i.chain) { const r = e.near(i.x, i.z), l = Math.hypot(i.x - r.x, i.z - r.z) || 1, nx = (i.x - r.x) / l, nz = (i.z - r.z) / l; paint.chain([r.x + r.nx * 0.6, e.top(r) - 1.1, r.z + r.nz * 0.6], [i.x - nx * i.r * 0.95, i.y - i.r * 0.22, i.z - nz * i.r * 0.95], { bobB: paint.bob, sag: l * 0.10, link: 0.62 }); } }
  const nf = o.far ?? (lite ? 3 : 6), roofs = ['#3a66b8', '#b0485e', '#3f8f86', '#7a58b4', '#c87a3a', '#3a66b8']; for (let i = 0; i < nf; i++) { const a = [-0.62, 0.66, 2.55, -2.3, 0.12, 3.6][i % 6] + R.range(-0.12, 0.12), d = [150, 190, 170, 205, 245, 140][i % 6], r = [13, 17, 12, 15, 20, 11][i % 6]; islet(R.fork(`far ${i}`), kit, { x: Math.sin(a) * d, y: [4, -8, -6, 8, 16, -12][i % 6], z: -Math.cos(a) * d, r, depth: r * 1.9, far: true, tower: r * [1.1, 0.95, 1.2, 0.9, 1.0, 1.1][i % 6], roof: roofs[i % 6], crystal: i % 2 === 0, tree: lite ? 0 : 1 }, { turf, glow, lite, trees: o.trees }); }
  rocks.mass(3, D + 3); paint.bob = 0; o.dress?.(kit); return { kit, look, hue, depth: D, size: N };
}

export function buildIsland(engine: Engine, def: LevelDef, o: IslandOpts = {}): Island {
  const lite = engine.quality.name === 'low', { kit: { rocks, paint, crystals, spill, air }, look, hue, depth, size } = composeIsland(def, o, lite), group = new THREE.Group(); group.name = 'island'; group.userData.noContact = true; group.userData.noFit = true; if (o.bays?.length && o.trim) trim(o.trim, new Edge(def, landOf(def), o.bays));
  const meshes = [rocks.build(look, crystals.glows, lite ? 9 : 5.5), paint.build(), ...(hue ? [crystals.build(hue)] : []), ...(spill.falls.length ? [spill.build(engine, { water: o.water, tones: o.tones })] : []), air.build()]; group.add(...meshes); const who = o.passer ?? PASSES[def.id], [px, pz] = def.bounds.type === 'rect' ? [def.bounds.hx, def.bounds.hz] : [def.bounds.r, def.bounds.r], passer = who && !lite ? new Passer(who, px, pz) : null; if (passer) group.add(passer.mesh);
  // the sea of clouds lies well below the lowest point, and takes the light of the crystals at night
  const was = engine.backdrop.level; engine.backdrop.level = Math.min(was, -(depth + 18)); const out = hue ? engine.backdrop.glow(0, -depth, 0, 32 + size * 1.3, CRYSTAL_HUES[hue].glow, 1.1) : engine.backdrop.glow(0, 0, 0, 1, '#000000', 0);
  return { group, rocks: rocks.count, blaze, dispose: () => { passer?.dispose(); out(); engine.backdrop.level = was; for (const m of meshes) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } } };
}

/** 0, 1, 2 … by these chances */
const weigh = (R: Rng, w: number[]): number => { let t = R.next() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) { t -= w[i]; if (t < 0) return i; } return w.length - 1; };
/** falls for a level that names none: one to five along every stretch of water that touches the edge */
function springs(e: Edge, R: Rng): RimFall[] {
  const o: RimFall[] = []; if (e.W === null) return o; const runs: [number, number][] = []; let a = -1; for (let s = 0; s <= e.per; s += 0.5) { const w = s < e.per && e.wet(e.at(s)); if (w && a < 0) a = s; if (!w && a >= 0) { runs.push([a, s]); a = -1; } }
  for (const [p, q] of runs) { const l = q - p; if (l < 0.8) continue; const n = l < 9 ? 1 : Math.min(5, Math.round(l / 20) + 1); for (let i = 0; i < n; i++) { const r = e.at(p + (l * (i + 0.5 + (n > 1 ? R.range(-0.2, 0.2) : 0))) / n); o.push({ x: r.x, z: r.z, width: Math.min(l * 0.8, R.range(2.4, 6)) }); } } return o;
}
/** islets that suit any outline: a few close by, lower than the ground so they hide nothing in front, and some far down where the play camera looks past the edge */
function beside(R: Rng, hx: number, hz: number, lite: boolean): Islet[] {
  const l: Islet[] = [{ x: hx + 9, y: -3.5, z: -hz * 0.55, r: 4.4, tree: 2, chain: true }, { x: -hx - 8, y: -5, z: hz * 0.25, r: 3.6, tree: 1, lantern: true, chain: true }, { x: hx * 0.35, y: -4, z: -hz - 10, r: 5.2, tree: 1, tower: 5, fall: true }, { x: -hx * 0.5, y: -14, z: hz + 9, r: 3.6, kind: 'arch' }, { x: hx * 0.78, y: -16, z: hz + 13, r: 3.4, kind: 'bare' }]; if (!lite) l.push({ x: -hx * 0.8, y: -15, z: -hz - 17, r: 6, kind: 'twin', tower: 5.5, roof: '#b0485e' }, { x: hx + 21, y: -17, z: hz * 0.35, r: 5, tree: 2, fall: true }, { x: -hx - 19, y: -18, z: -hz * 0.6, r: 5.2, tree: 1, kind: 'twin' }); for (const i of l) { i.x += R.range(-1.5, 1.5); i.z += R.range(-1.5, 1.5); } return l;
}
