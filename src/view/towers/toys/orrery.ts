/**
 * Orrery (`orrery`): a striped planet in a wide flat ring, on the pillar of an observatory. Small cold moons go round the tower out over the road, and whoever crosses their way is hit.
 * 1 the planet lies on its pillar · 2 a gate, star charts let into the wall, a second ring · 3 the planet has left the pillar and floats; a small dome with a telescope hangs on one side
 * 4a Comets: a heavy planet, and a long arm on each side that points at its comet · 4b Belt of Stars: eight ribs round the planet open and close like a flower, as the belt goes out and in · 5 awakened. 5a: the planet has grown, and its shell has cracked open like an egg: night sky with real constellations inside, and a young planet in it · 5b: the ribs have become eight petals of night sky, which close round the planet and open to the belt.
 *
 * The moons themselves are a second little rig with a joint for each (`MoonRing`): one draw call more, hung under the tower the first time it is posed, as the dragon is in drake.ts.
 * In play they are where the simulation has them, and with Inner Ring there is one more close in: see `Orbit`.
 */
import * as THREE from 'three';
import { Make, type V2, type V3 } from '../make';
import { flag, gloss, paint, type Surf } from '../paint';
import { Q, R as RB, type TowerFx } from '../fx';
import { Rig, finish, type Build, type Frame, type Variant } from '../rig';
import { TAU, back, clamp01, droop, ease, kick } from './common';
import { _a, _b, _c, on } from './play';
import type { Tower } from '@/sim/types';
import { TOWERS, towerStats } from '@/content/towers';
import { wayOf } from '@/content/towers/def';
import { actOf, gilt, WIND } from './lens';
import { AWAKE, CLOTH, GOLD, IVORY, LIGHT, ROCK, archWindow, awakenAnim, banner, beacon, branchOf, breathe, buttress, crystal, face, foot, gate, glaze, goldRing, lit, shaft, skystones, slab, tierOf, vein } from './masonry';

const R = ROCK.moon, F = LIGHT.frost;
/** midnight: the cloth, the domes and the sky of this tower. Nobody else is as dark */
const NIGHT = paint('#2b2f8c', 0.25), NIGHT2 = gloss('#3946b4', 0.5), DEEP = gloss('#232672', 0.5), VELVET: Surf = { ...CLOTH.royal, c: [0.2, 0.22, 0.62] };
const ICE = lit('#dffcff', 0.2, 0.7), TEAL = lit(F.mid, 0.2, 0.7), STAR = lit('#f2fbff', 0.42, 0.9), ROYAL = gloss('#3f5be0', 0.5), ICY = new THREE.Color('#bff3ff'), PALE = new THREE.Color('#f2fdff'), AZURE = new THREE.Color('#58c4ff');

/** Where the moons of a tower are. One has to see them where they hit, so in play this is reckoned as the simulation does (moonsOf in sim/towers/orrery.ts); in the laboratory they follow the clock of the tower. `f.orbit` on the frame goes before both */
export interface Orbit { /** angle of the first one in the world, radians, 0 = +Z, + toward +X */ a: number; /** radius of the ring, u */ r: number; /** how many */ n: number; /** height of each above the foot of the tower; default .9 */ y?: ArrayLike<number>; /** radius of the one moon of Inner Ring, 0 = none */ inner?: number }
const RING: Record<number, [number, number, number]> = { 1: [3, 5, 2.2], 2: [4, 5.3, 2.1], 3: [5, 5.6, 2], 4: [2, 8, 1.4], 5: [8, 6.5, 1.7] };
/** The same numbers as MOON and moonsOf() there. That file cannot be asked from here: it and the list of all towers need each other, and whoever comes in from this side finds the one without the other */
function where(t: Tower, time: number): Orbit { const R0 = Math.round(t.range * 64) / 64, B = Math.round(t.boost * 256) / 256; return { a: (t.ramp + (11 / Math.max(1, R0)) * B * time) % TAU, n: towerStats(t.type, t.level, t.branch, t.craft).count, r: t.branch === 'b' ? 2 + (R0 - 2) * breath(time) : R0, inner: wayOf(t.craft) & 1 ? R0 * TOWERS.orrery.ways[0].v.ring : 0 }; }
/** the belt goes out and in, once in ten seconds: 0 in, 1 out */
const breath = (t: number): number => 0.5 - 0.5 * Math.cos((t / 10) * TAU);

// ------------------------------------------------------------------ things in the sky
/** the planet: bands of midnight, royal and ice round a tilted axis, and a storm so that one sees it turn */
function planet(b: Make, r: number, spot = true): void {
  const v = b.vary; b.vary = 0; const B: [number, number, Surf][] = [[0, 0.16, DEEP], [0.16, 0.32, ROYAL], [0.32, 0.37, ICE], [0.37, 0.52, TEAL], [0.52, 0.56, ICE], [0.56, 0.68, ROYAL], [0.68, 0.72, TEAL], [0.72, 1, DEEP]];
  for (const [y0, y1, S] of B) b.ball(S, r, 0, 0, 0, { seg: 18, yr: [y0, y1] }); if (spot) for (const [a, e, s] of [[0.5, -0.12, 1], [3.4, 0.34, 0.7]] as const) { const q = r * 0.93, c = Math.cos(e); b.at([Math.sin(a) * q * c, Math.sin(e) * q, Math.cos(a) * q * c], () => b.at([0, 0, 0], () => { b.ball(ICE, [r * 0.42 * s, r * 0.2 * s, r * 0.09], 0, 0, 0, { seg: 12, edge: false }); b.ball(ROYAL, [r * 0.3 * s, r * 0.12 * s, r * 0.115], r * 0.02, 0, 0, { seg: 10, edge: false }); }, [-e, 0, 0.12]), [0, a, 0]); } b.vary = v;
  b.part('gold', [0, 0, 0], () => b.lathe(GOLD, [[r * 1.1, -0.02], [r * 1.16, -0.02], [r * 1.16, 0.03], [r * 1.1, 0.03], [r * 1.1, -0.02]], 0, r * 0.06, 0, { seg: 22, edge: false }));
}
/** the wide flat ring, like a drawn planet has: two pale bands with a dark line between them, a thin edge of gold */
function saturn(b: Make, r0: number, r1: number): void {
  const n = 26, band = (S: Surf, a: number, z: number, h: number): void => { b.lathe(S, [[a, -h], [z, -h], [z, h], [a, h], [a, -h + 0.001]], 0, 0, 0, { seg: n, edge: false }); }, w = r1 - r0; b.vary = 0; band(ICE, r0, r0 + w * 0.44, 0.022); band(NIGHT2, r0 + w * 0.42, r0 + w * 0.58, 0.016); band(lit('#9fe6f2', 0.14, 0.7), r0 + w * 0.56, r1, 0.022); b.vary = 0.05; b.torus(GOLD, r1 + 0.015, 0.03, 0, 0, 0, { seg: 26 });
}
/** a line of stars on a dark ground: dots and strokes between them, in the XY plane. p = points in units */
function constellation(b: Make, p: readonly V2[], s = 0.05, links: readonly (readonly [number, number])[] = p.slice(1).map((_, i) => [i, i + 1] as const)): void { for (const [i, j] of links) b.stick(ICE, 0.024, [p[i][0], p[i][1], 0], [p[j][0], p[j][1], 0], { d: 0.02, edge: false }); p.forEach(([x, y], i) => { const q = s * (i % 3 === 0 ? 1.35 : 0.9); b.ext(STAR, [[x, y - q], [x + q * 0.8, y], [x, y + q], [x - q * 0.8, y]], 0.04, { b: 0 }); }); }
const CHART: V2[][] = [[[-0.1, 0.1], [0.06, 0.28], [-0.05, 0.5], [0.1, 0.72], [0.02, 0.94]], [[0.1, 0.12], [-0.08, 0.3], [0.08, 0.5], [0.1, 0.78], [-0.1, 0.9]], [[0, 0.1], [0, 0.36], [-0.11, 0.56], [0.11, 0.6], [0, 0.84]]];
/** a star chart let into the wall: a tall plate of midnight in a pale frame. Origin at its foot on the wall */
function chart(b: Make, h: number, i: number, w = 0.34): void { const o = (g: number): V2[] => [[-w / 2 - g, -g], [w / 2 + g, -g], [w / 2 + g, h - w * 0.4], [0, h + g * 1.4], [-w / 2 - g, h - w * 0.4]]; b.ext(R.hi, o(0.05), 0.08, { b: 0.02, holes: [o(0)] }); b.ext(NIGHT, o(0.01), 0.05, { b: 0 }); b.at([0, 0, 0.04], () => constellation(b, CHART[i % 3].map(([x, y]) => [x, y * h * 0.92] as V2), 0.048)); }
/** the little observatory on one side: a round house on a bracket, a dark dome with a slit, and a telescope that looks about. Origin on the wall at its floor, +Z outward */
function observatory(b: Make, k: number): void {
  b.at([0, 0, 0.2 * k], () => {
    glaze(b, { lo: R.glaze, k: 0.6 }, () => b.facets(R.lo, 8, [[0.06 * k, -0.6 * k, 0.5], [0.2 * k, -0.28 * k, 0.5], [0.36 * k, 0, 0.5]])); glaze(b, { lo: R.glaze, k: 0.25 }, () => b.facets(R.mid, 8, [[0.34 * k, 0, 0.5], [0.34 * k, 0.4 * k, 0.5]])); b.facets(R.hi, 8, [[0.36 * k, 0, 0.5], [0.4 * k, 0.03, 0.5], [0.36 * k, 0.08, 0.5]], 0, -0.02, 0); for (const i of [0, 1, 7]) face(b, 0.345 * k, i, 0.06 * k, () => archWindow(b, 0.13 * k, 0.26 * k, F, R.hi, false));
    b.at([0, 0.4 * k, 0], () => b.part('dome', [0, 0, 0], () => {
      b.lathe(GOLD, [[0.34 * k, 0], [0.41 * k, 0.005], [0.41 * k, 0.045], [0.34 * k, 0.05]], 0, 0, 0, { seg: 16, edge: false }); glaze(b, { lo: '#171a5c', hi: '#6a86ff', k: 0.5, kh: 0.45 }, () => b.ball(NIGHT, [0.385 * k, 0.42 * k, 0.385 * k], 0, 0.03, 0, { seg: 16, yr: [0.5, 1] }));
      b.tube(ICE, 0.05 * k, [[0, 0.06, 0.36 * k], [0, 0.26 * k, 0.325 * k], [0, 0.43 * k, 0.15 * k], [0, 0.46 * k, -0.06 * k]], { raw: true, seg: 4, flat: 1.5 });
      b.at([0, 0.3 * k, 0.16 * k], () => b.part('scope', [0, 0, 0], () => b.at([0, 0, 0], () => { const q = k; b.lathe(NIGHT2, [[0, 0], [0.08 * q, 0], [0.08 * q, 0.36 * q], [0.1 * q, 0.36 * q], [0.115 * q, 0.68 * q], [0, 0.68 * q]], 0, -0.1, 0, { seg: 9 }); for (const [y, r] of [[0.24, 0.1], [0.55, 0.135]] as const) b.lathe(GOLD, [[0.06 * q, 0], [r * q, 0], [r * q, 0.05], [0.06 * q, 0.05]], 0, y * q, 0, { seg: 9, edge: false }); b.ball(STAR, [0.095 * q, 0.03, 0.095 * q], 0, 0.58 * q, 0, { seg: 9 }); }, [0.85, 0, 0])));
    }));
  });
}
/** a comet lying along +X, which is the way it flies: a head of ice, and a tail of three flat tongues behind it */
function comet(b: Make, r: number, l: number): void {
  b.at([0, 0, 0], () => crystal(b, { ...F, deep: '#4f8cf0', mid: '#aef4ff', tip: '#ffffff' }, r * 2.7, r, { float: true, n: 6, glow: 0.4, idle: 0.85, jit: 0.1 }), [0, 0, -Math.PI / 2]); const S = lit('#8fe9f4', 0.3, 0.8);
  b.at([-r * 0.2, 0, 0], () => b.ball(lit('#8fe9f4', 0.26, 0.8), [r * 0.95, r * 0.8, r * 0.8], 0, 0, 0, { seg: 7, edge: false })); /* one long tail and one short that has come off it: three alike are the arms of a squid */ for (const [a, q, w, z] of [[0, 1, 1.25, 0], [0, 0.92, 1.15, 1], [0.42, 0.5, 0.7, 0]] as const) glaze(b, { lo: '#3348c8', hi: '#f2feff', k: 0.75, kh: 0.5, dir: [1, 0, 0] }, () => b.at([-r * 0.3, 0, 0], () => b.ext(S, [[0, -r * 0.62 * w], [-l * q * 0.4, -r * 0.5 * w], [-l * q, 0], [-l * q * 0.4, r * 0.5 * w], [0, r * 0.62 * w]], 0.05, { b: 0 }), [z ? Math.PI / 2 : 0, a, 0]));
}
/** a small moon: pale stone with craters, and ice that has grown out behind it in the wind of its flight */
function moon(b: Make, r: number, i: number): void { const v = b.vary; b.vary = 0.02; glaze(b, { lo: '#7a6cc0', hi: '#fffaf0', k: 0.75, kh: 0.5, dir: [-0.5, 0.8, 0] }, () => b.ball(R.hi, r, 0, 0, 0, { seg: 12 })); for (const [a, e, s] of [[0.5, 0.7, 0.3], [1.9, 0.35, 0.22], [-0.7, 0.15, 0.24], [3.1, 0.8, 0.26]] as const) { const q = r * 0.97, A = a + i * 1.3; b.at([Math.sin(A) * Math.cos(e) * q, Math.sin(e) * q, Math.cos(A) * Math.cos(e) * q], () => b.at([0, 0, 0], () => b.ball(R.lo, [r * s, r * s, r * 0.09], 0, 0, 0, { seg: 8 }), [-e, 0, 0]), [0, A, 0]); }
  for (const [y, z, h, l] of [[0, 0, 1.5, 0], [0.45, 0.2, 1.0, 0.45], [-0.35, 0.4, 0.95, -0.4], [0.05, -0.5, 1.05, 0.1]] as const) b.at([-r * 0.62, r * y * 0.9, r * z * 0.9], () => crystal(b, F, r * h, r * 0.34, { n: 5, glow: 0.24 }), [z * 0.9, 0, Math.PI / 2 - l]); b.vary = v; }

// ------------------------------------------------------------------ the moons over the road
const bodies = new Map<number, ReturnType<typeof finish>>();
const body = (k: number): ReturnType<typeof finish> => { let d = bodies.get(k); if (!d) { const b = new Make('moons' + k); b.ball(R.hi, 0.001, 0, 0, 0, { seg: 4 }); for (let i = 0; i < (k === 4 ? 2 : k === 5 ? 8 : 5); i++) b.part('m' + i, [0, 0, 0], () => { if (!i) b.part('sash', [0, 0, 0], () => b.at([0, 0, 0], () => { const q = [0.37, 0.6, 0.3][k > 3 ? k - 3 : 0]; b.ball(flag(CLOTH.cream), q, 0, 0, 0, { seg: 12, yr: [0.34, 0.66], edge: false }); for (const y of [-1, 1]) b.torus(GOLD, q * 0.95, 0.022, 0, y * q * 0.32, 0, { seg: 12, edge: false }); }, k === 4 ? [0, 0, Math.PI / 2] : [0.3, 0, 0.35])); if (k === 4) comet(b, 0.52, 2.1); else if (k === 5) { crystal(b, F, 0.95, 0.24, { float: true, n: 5, glow: 0.26 }); b.at([0, 0, 0], () => goldRing(b, 0.36, 0.024, 1, undefined, GOLD, 0.03), [0.4, 0, 0.3]); } else moon(b, 0.34, i); }); b.part('inner', [0, 0, 0], () => moon(b, 0.27, 2)); bodies.set(k, (d = finish(b, 'moons' + k, 'orrery', 1 as Variant, () => { /* posed by MoonRing */ }))); } return d; };
/** the moons of one tower */
export class MoonRing {
  readonly rig: Rig; private y: number[] = []; /** places in the frame of the tower, for the trails */ readonly p: THREE.Vector3[] = [];
  constructor(r: Rig, readonly k: number) { this.rig = new Rig(body(k)); this.rig.root.userData.rig = this.rig; this.rig.solid.frustumCulled = false; r.root.add(this.rig.root); r.root.addEventListener('removed', () => this.rig.dispose()); }
  /** yaw = how the tower is turned; line 0..1 = they gather on one line; grow 0..1 */
  pose(f: Frame, o: Orbit, yaw: number, line: number, grow: number): void {
    const q = this.rig, J = this.k === 4 ? 2 : this.k === 5 ? 8 : 5, n = Math.min(o.n, J); q.resetPose(); q.data.dis = f.dis; q.data.charge = 0.6 * (1 - f.dis); q.j('sash').s = f.gold ? 1 : 0.001;
    for (let i = 0; i < J; i++) { const m = q.j('m' + i), p = (this.p[i] ??= new THREE.Vector3()); if (i >= n) { m.s = 0.001; continue; } const step = (i / n) * TAU, a = o.a - yaw + step * (1 - line) + (this.k === 4 ? step * line : 0), rr = o.r * (1 - line + (line * (i + 1.4)) / (n + 0.4)), h = (o.y?.[i] ?? 0.9) + 0.07 * Math.sin(f.t * 1.7 + i * 2.1) - 0.45 * f.dis; this.y[i] = (this.y[i] ?? h) + (h - (this.y[i] ?? h)) * (1 - Math.exp(-7 * f.dt)); m.x = p.x = Math.sin(a) * rr; m.y = p.y = f.dt ? this.y[i] : h; m.z = p.z = Math.cos(a) * rr; m.ry = a; m.s = Math.max(0.001, grow); if (this.k === 4) m.rx = 0.1 * Math.sin(f.t * 3); else { m.rz = this.k === 5 ? 0.3 : 0.2 * Math.sin(f.t + i); m.rx = this.k === 5 ? f.spin * 2.1 : 0; } }
    const I = q.j('inner'), w = o.inner ?? 0; if (w > 0) { const a = o.a - yaw; I.x = Math.sin(a) * w; I.y = 1.05 + 0.07 * Math.sin(f.t * 1.7 + 9) - 0.45 * f.dis; I.z = Math.cos(a) * w; I.ry = a; I.s = Math.max(0.001, grow); } else I.s = 0.001; q.update();
  }
}
/** every look ends with this: the ring out there, its trails, and where they stand in line for the act */
function moons(r: Rig, f: Frame, fx: TowerFx | null, v: number, line = 0, pace = 0): Orbit {
  const k = v > 5 ? v - 2 : v, [n, rad, w] = RING[k], T = f.tower, at = T ? T.shotT + f.shot : 0, o: Orbit = (f as Frame & { orbit?: Orbit }).orbit ?? (T && Number.isFinite(at) ? where(T, at) : null) ?? { a: (f.spin + pace) * w, r: k === 5 ? 2 + 4.5 * breath(f.spin) : rad, n }; if (!f.live || f.seed === -1) return o;
  const U = r.root.userData, M = (U.moons ??= new MoonRing(r, k <= 3 ? 1 : k)) as MoonRing, yaw = r.root.rotation.y, grow = r.gone >= 0 ? 1 - ease(r.gone / 0.3) : r.age < 90 ? back(clamp01((r.age - 0.5) / 0.4), 2) : 1; M.rig.data.owner = r.data.owner; M.rig.data.gold = r.data.gold; M.rig.data.hush = r.data.hush; M.pose(f, o, yaw, line, grow); M.rig.root.updateMatrixWorld(true);
  if (!on(r, f, fx) || f.dis > 0.6 || line > 0.1) return o; const R0 = r.root.position, l = Math.min(1.5, (k === 4 ? 3 : k === 5 ? 1.3 : 1.7) / o.r), P = (a: number, q: number, y: number, t: THREE.Vector3): THREE.Vector3 => t.set(R0.x + Math.sin(a) * q, R0.y + y, R0.z + Math.cos(a) * q);
  for (let i = 0; i < n; i++) { const a = o.a + (i / n) * TAU, y = M.p[i].y, off = k === 4 ? 0.1 : 0.05; P(a - off, o.r, y, _a); P(a - l - off, o.r, y, _b); P(a - l / 2 - off, o.r / Math.cos(l / 2), y, _c); fx.ribbon(RB.THREAD, _a, _b, _c, k === 4 ? 0.2 : 0.17, 0.01, ICY, 0.62 * (1 - f.dis), i, 0); }
  return o;
}
/** the rings that are part of the tower */
function gyre(r: Rig, f: Frame, line: number): void { const d = droop(f); r.data.heat = 0; /* Tower.ramp of this one is an angle, not a glow */ for (const [n, s, x, z] of [['ring', 0.22, 0.34, 0.16], ['ringA', -0.5, 0.62, -0.42], ['ringB', 0.42, -0.5, 0.7]] as const) { const q = r.j(n), k = 1 - line; q.ry = f.spin * s; q.rx = (x + 0.05 * Math.sin(f.t * 0.7 + s * 9)) * k + 0.3 * d; q.rz = z * k - 0.2 * d; q.y = -0.34 * d; } const P = r.j('planet'), h = kick(f.shot, 0.03, 0.16); P.ry = -f.spin * 0.4; P.y = 0.06 * Math.sin(f.t * 1.2) - 0.34 * d; P.s = 1 + 0.07 * h; r.j('dome').ry = 0.7 * Math.sin(f.t * 0.27 + f.seed); r.j('scope').rx = 0.22 * Math.sin(f.t * 0.4 + 1) + 0.9 * f.dis; }

export const orrery: Build = (b, v) => {
  const t = tierOf(v), br = branchOf(v), K = t === 5 ? AWAKE : 1;
  const H = [1.5, 1.95, 2.15, 2.15, 2.15][t - 1], r0 = [0.58, 0.72, 0.74, 0.76, 0.76][t - 1], r1 = [0.4, 0.42, 0.44, 0.48, 0.48][t - 1], rp = t === 1 ? 0.5 : t === 2 ? 0.56 : t === 3 ? 0.66 : br === 1 ? 0.84 : 0.62; let y0 = 0, top = 0, yp = 0;
  const pillar = (): void => {
    y0 = foot(b, v, R, F, { steps: t > 1, marks: t === 1, rock: -1.9 }); top = y0 + H; const lean = Math.atan((r0 - r1) / H), wall = (q: number): number => r0 + (r1 - r0) * q;
    b.drop(1, () => { shaft(b, R, { y: y0, h: H, r0, r1, skip: [0, 1, 2, 6, 7] }); if (t === 1) for (const i of [0, 2]) face(b, wall(0.3), i, y0 + 0.44, () => chart(b, 0.84, i, 0.28), lean); else { face(b, r0, 0, y0, () => gate(b, R, F, t, { w: 0.56, h: 1.12 })); for (const i of t === 2 ? [7, 1] : [1]) face(b, wall(0.42), i, y0 + 0.82, () => chart(b, 0.96, i), lean); if (t > 2) for (const i of [3, 5]) b.at([Math.sin((i / 8) * TAU) * r0 * 0.9, y0, Math.cos((i / 8) * TAU) * r0 * 0.9], () => buttress(b, R, 0.26, H * 0.6, 0.3), [0, (i / 8) * TAU, 0]); } if (t === 5) for (const i of [1, 3, 6]) vein(b, F, r0, r1, i, y0 + 0.2, H * 0.75, i); });
    // the capital: dark, with a line of gold, and a hollow in which the planet lay
    b.drop(2, () => { glaze(b, { lo: '#1a1d66', k: 0.4 }, () => b.facets(NIGHT, 8, [[r1, -0.02, 0.5], [r1 + 0.16, 0.16, 0.5], [r1 + 0.16, 0.26, 0.5]], 0, top - 0.08, 0)); slab(b, R.hi, 8, r1 + 0.2, 0.1, top + 0.16, 0.03); b.facets(GOLD, 8, [[r1 + 0.16, 0, 0.5], [r1 + 0.19, 0.012, 0.5], [r1 + 0.16, 0.045, 0.5]], 0, top + 0.09, 0); slab(b, lit(F.deep, 0.1), 8, r1 * 0.9, 0.05, top + 0.235, 0.01); });
    if (t > 2) b.drop(3, () => face(b, 0.6, 6, y0 + 1.06, () => observatory(b, 1.42))); if (t > 1) face(b, r1 + 0.17, t === 2 ? 2 : 1, top + 0.18, () => b.drop(3, () => banner(b, VELVET, 0.44, t === 2 ? 1.05 : 0.9, { sign: 'moon', lo: '#141452', trim: CLOTH.cream, lift: 0.05 })));
  };
  if (t <= 3) {
    pillar(); yp = top + 0.26 + rp * (t === 3 ? 1.5 : 0.82);
    b.at([0, yp, 0], () => { b.drop(3, () => b.at([0, 0, 0], () => b.part('planet', [0, 0, 0], () => planet(b, rp)), [-0.62, 0, -0.34])); b.drop(4, () => b.part('ring', [0, 0, 0], () => saturn(b, rp * 1.42, rp * [1.95, 2.1, 2.2][t - 1]))); if (t > 1) b.drop(5, () => b.part('ringA', [0, 0, 0], () => goldRing(b, rp * (t === 2 ? 1.75 : 1.7), 0.032, t === 2 ? 2 : 3, F))); if (t === 3) b.drop(5, () => b.part('ringB', [0, 0, 0], () => goldRing(b, rp * 2.3, 0.03, 4, F))); });
    b.anchor('core', 0, yp, 0); if (t > 1) b.light = { anchor: 'core', color: F.lamp, intensity: t === 2 ? 4 : 7, radius: 6, night: 0.7 };
    return (r, f, fx) => { breathe(r, f); gilt(r, f); gyre(r, f, 0); moons(r, f, fx, v); beacon(r, f, fx, 'core', F, 1.4 + 0.3 * t); hit(r, f, fx, rp); };
  }
  if (br === 1 && t === 5) { // ---- Comets, awake: one great cracked globe in its ring
    const q = 1.16, ry = 0.54; yp = top; b.at([0, 0, 0], () => {
      pillar(); yp = top + 0.62 + q; b.drop(3, () => cracked(b, q, yp)); b.at([0, yp + 0.02, 0.16], () => b.drop(4, () => b.at([0, 0, 0], () => b.part('planet', [0, 0, 0], () => planet(b, ry)), [-0.62, 0, -0.34]))); b.at([0, yp, 0], () => b.drop(4, () => b.part('ring', [0, 0, 0], () => saturn(b, q * 1.13, q * 1.56))));
    }, undefined, K); awake(b, yp * K, ry * K);
    return (r, f, fx) => { breathe(r, f); gilt(r, f); const a = actOf(f); gyre(r, f, inLine(a)); { /* this ring lies flatter, so that the broken edge of the shell stands up over it */ const g = r.j('ring'), k = 1 - inLine(a); g.ry = 0; g.rx = (-0.22 + 0.06 * Math.sin(f.t * 0.7 + 2)) * k + 0.3 * droop(f); g.rz = (0.26 + 0.05 * Math.sin(f.t * 0.43)) * k - 0.2 * droop(f); } moons(r, f, fx, v, gather(a)); r.j('planet').s *= 1 + 0.25 * inLine(a); beacon(r, f, fx, 'core', F, 2.6); hit(r, f, fx, ry); line(r, f, fx, a); };
  }
  if (br === 1) { // ---- Comets
    b.at([0, 0, 0], () => {
      pillar(); yp = top + 0.3 + rp * 1.12; b.at([0, yp, 0], () => { b.drop(3, () => b.at([0, 0, 0], () => b.part('planet', [0, 0, 0], () => planet(b, rp)), [-0.62, 0, -0.34])); b.drop(4, () => b.part('ring', [0, 0, 0], () => saturn(b, rp * 1.34, rp * 1.86))); });
      // the arms turn with the comets out there, and carry a small one each
      b.at([0, top + 0.3, 0], () => b.drop(5, () => b.part('arms', [0, 0, 0], () => { b.facets(GOLD, 8, [[0.5, 0, 0.5], [0.54, 0.02, 0.5], [0.5, 0.08, 0.5]], 0, -0.03, 0); for (const s of [0, Math.PI]) b.at([0, 0, 0], () => { const o = (g: number): V2[] => [[0.2, -0.08 - g], [0.9, 0.02 - g], [1.56, 0.42 - g], [1.9 + g, 1.02], [1.84, 1.1 + g], [1.44, 0.62 + g], [0.84, 0.24 + g], [0.2, 0.12 + g]]; b.at([0, 0, 0], () => { b.ext(GOLD, o(0.022), 0.05, { b: 0 }); glaze(b, { lo: '#3a2f8c', hi: '#ffffff', k: 0.55, kh: 0.4, dir: [0, 1, 0] }, () => b.ext(IVORY, o(0), 0.13, { b: 0.03 })); }, [0, -Math.PI / 2, 0]); b.at([0, 1.22, 1.92], () => b.part(s ? 'cb' : 'ca', [0, 0, 0], () => comet(b, 0.3, 1.25))); }, [0, s, 0]); })));
    }); place(b, yp, rp);
    return (r, f, fx) => { breathe(r, f); gilt(r, f); const d = droop(f); gyre(r, f, 0); const o = moons(r, f, fx, v), A = r.j('arms'); A.ry = o.a - r.root.rotation.y; A.y = -0.2 * d + 0.04 * Math.sin(f.t); for (const n of ['ca', 'cb']) { r.j(n).y = 0.06 * Math.sin(f.t * 1.5 + +(n === 'cb') * 2) - 0.5 * d; r.j(n).rx = f.spin * 0.8; } beacon(r, f, fx, 'core', F, 2.2); hit(r, f, fx, rp); };
  }
  // ---- Belt of Stars
  const N = 8; b.at([0, 0, 0], () => {
    pillar(); yp = top + 0.34 + rp * 1.5; b.at([0, yp, 0], () => b.drop(3, () => b.at([0, 0, 0], () => b.part('planet', [0, 0, 0], () => planet(b, rp)), [-0.62, 0, -0.34])));
    b.at([0, top + 0.34, 0], () => b.drop(4, () => b.part('flower', [0, 0, 0], () => { goldRing(b, 0.3, 0.05, 1); for (let i = 0; i < N; i++) { const q = rp * (i % 2 ? 1.5 : 1.72) , big = i % 2 === 0; b.at([0, 0, 0], () => b.part('p' + i, [0, 0, 0.26], () => { if (K > 1) { petal(b, big ? 1.42 : 1.16, big ? 2.05 : 1.75, big ? 0.98 : 0.72, i); return; } const p: V3[] = [], a1 = big ? 2.5 : 2.2, m = 9; for (let j = 0; j <= m; j++) { const a = 0.18 + (a1 * j) / m; p.push([0, q - Math.cos(a) * q, Math.sin(a) * q - 0.2]); } b.tube(GOLD, 0.03, p, { raw: true, seg: 4 }); glaze(b, { lo: '#2b2f8c', hi: '#dffcff', k: 0.8, kh: 0.7 }, () => b.tube(lit(F.mid, 0.16, 0.7), (u) => 0.022 + 0.05 * Math.sin(Math.min(1, u * 1.1) * Math.PI), p.map(([x, y, z]) => [x, y, z - 0.035] as V3), { raw: true, seg: 4, flat: 2.6 })); const e = p[m]; b.at(e, () => crystal(b, F, big ? 0.52 : 0.36, big ? 0.13 : 0.1, { float: true, n: 5, glow: 0.3 })); }), [0, (i / N) * TAU, 0]); } })));
  }, undefined, K); if (t === 5) awake(b, yp * K, rp * K); else place(b, yp, rp);
  return (r, f, fx) => { breathe(r, f); gilt(r, f); const a = actOf(f), L = t === 5 ? inLine(a) : 0, d = droop(f); gyre(r, f, L); const o = moons(r, f, fx, v, t === 5 ? gather(a) : 0), w = (o.r - 2) / 4.5; r.j('flower').ry = o.a - r.root.rotation.y; r.j('flower').y = -0.12 * d; for (let i = 0; i < N; i++) { const p = r.j('p' + i); p.rx = ((t === 5 ? 0.16 + 0.62 * w : -0.1 + 0.85 * w) + 0.04 * Math.sin(f.t * 1.3 + i * 1.7)) * (1 - L) + (t === 5 ? 1.12 : 0) * L + 0.75 * d; } beacon(r, f, fx, 'core', F, 2.1); hit(r, f, fx, rp); if (t === 5) line(r, f, fx, a); };
};
/** anchors and the light of a branch */
function place(b: Make, yp: number, rp: number): void { b.anchor('core', 0, yp, 0); b.light = { anchor: 'core', color: F.lamp, intensity: 8, radius: 7, night: 0.6 }; void rp; }
/** what every awakened tower has: the wide ring and the torn-off stones; here in ice, so that gold stays a thin line on the planet */
function awake(b: Make, y: number, rp: number): void { b.anchor('core', 0, y, 0); b.anchor('star', 0, y + rp * 1.1, 0); b.at([0, 1.9, 0], () => b.part('waist', [0, 0, 0], () => goldRing(b, 1.85, 0.032, 6, F, GOLD, 0.05), [0.16, 0, 0.1])); skystones(b, R, 'aw', 5, 1.9, 1.6, 0.24, F); b.light = { anchor: 'core', color: F.lamp, intensity: 7, radius: 9, night: 0.7 }; }
const LINES = lit('#9fdcff', 0.3, 0.8);
/** a petal of night sky, hinged at the origin, bent up and in round the planet: midnight with a border of ice, a few stars joined by lines on its inner side. q = radius of its bend, a1 = how far round, w = width */
function petal(b: Make, q: number, a1: number, w: number, i: number): void {
  const X = [-0.5, -0.39, 0, 0.39, 0.5], xs = (u: number): number => { const i = Math.min(3, Math.floor(u * 4)); return X[i] + (X[i + 1] - X[i]) * (u * 4 - i); }, C = (v: number): V3 => { const a = 0.16 + a1 * v; return [0, q - Math.cos(a) * q, Math.sin(a) * q - 0.2]; }, W = (v: number): number => w * Math.max(0.02, Math.sin(Math.PI * Math.min(1, 0.1 + 0.9 * v) ** 1.15) ** 0.8), P = (x: number, v: number, off: number): V3 => { const [, y, z] = C(v), a = 0.16 + a1 * v, k = off + 0.5 * x * x * W(v); return [x * W(v), y + Math.cos(a) * k, z - Math.sin(a) * k]; };
  const S2 = (u: number): Surf => (u < 0.25 || u > 0.75 ? ICE : DEEP); for (const s of [1, -1]) glaze(b, s > 0 ? { lo: '#10124a', hi: '#7a5ae0', k: 0.5, kh: 0.5 } : { lo: '#1a1c58', hi: '#5a78f0', k: 0.4, kh: 0.5 }, () => b.sheet(DEEP, 4, 5, (u, v) => P(xs(s > 0 ? 1 - u : u), v, s * 0.03), { S2: (u) => S2(u), edge: false, two: false }));
  const p: V3[] = (i % 2 ? [[-0.12, 0.42], [0.16, 0.62]] : [[-0.2, 0.32], [0.1, 0.46], [-0.08, 0.64], [0.16, 0.78]]).map(([x, v]) => P(x, v, 0.07)); p.forEach((e, j) => { b.ball(STAR, j % 2 ? 0.05 : 0.075, ...e, { seg: 5, edge: false }); if (j) b.stick(LINES, 0.028, p[j - 1], e, { edge: false }); }); b.at(C(1), () => crystal(b, F, i % 2 ? 0.34 : 0.5, i % 2 ? 0.1 : 0.13, { float: true, n: 5, glow: 0.3 }));
}
/** the shell of the great planet, cracked open toward whoever looks: outside it has the planet's bands, inside it is night with the Plough, the crooked chair and the hunter's belt. Light stands in the crack, and three splinters have not fallen yet */
function cracked(b: Make, q: number, y: number): void {
  const N = 24, J = [-0.1, 0.12, -0.12, 0.2, 0, 0.62, 0.14, 0.86, 0.22, 0.5, -0.1, 0.16], jag = (u: number): number => { const s = (((u % 1) + 1) % 1) * 12, i = Math.floor(s) % 12, k = s - Math.floor(s); return Math.PI / 2 + (J[i] + (J[(i + 1) % 12] - J[i]) * k) * 0.9; }, P = (u: number, v: number, r: number): V3 => { const a = u * TAU, e = jag(u) * v; return [Math.sin(a) * Math.sin(e) * r, -Math.cos(e) * r, Math.cos(a) * Math.sin(e) * r]; };
  b.at([0, y, 0], () => b.part('shell', [0, 0, 0], () => {
    const o = b.vary; b.vary = 0; const band = (v: number): Surf => (v < 0.3 ? DEEP : v < 0.5 ? ROYAL : v < 0.66 ? TEAL : v < 0.84 ? ROYAL : DEEP);
    b.sheet(ROYAL, 6, N, (u, v) => P(1 - v, u, q), { S2: (u) => band(u), edge: false, two: false }); glaze(b, { lo: '#10124a', hi: '#6a4fd0', k: 0.7, kh: 0.55, dir: [0, 1, 0] }, () => b.sheet(paint('#262a86'), N, 5, (u, v) => P(1 - u, v, q - 0.08), { edge: false, two: false })); b.vary = o;
    b.tube(ICE, 0.055, Array.from({ length: N + 1 }, (_, i) => P(i / N, 1, q - 0.04)), { raw: true, seg: 4 });
    const S = (a: number, e: number): V3 => { const c = Math.sin(e), w = q - 0.12; return [Math.sin(a) * c * w, -Math.cos(e) * w, Math.cos(a) * c * w]; }, draw = (p: [number, number][], links: [number, number][]): void => { for (const [i, j] of links) b.stick(LINES, 0.03, S(...p[i]), S(...p[j]), { edge: false }); p.forEach(([a, e], i) => b.at(S(a, e), () => b.ball(STAR, i % 3 ? 0.055 : 0.085, 0, 0, 0, { seg: 5, edge: false }))); };
    draw([[2.2, 1.35], [2.45, 1.2], [2.65, 1.02], [2.9, 0.86], [3.5, 0.8], [3.75, 1.1], [3.3, 1.2]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]]); draw([[4.35, 1.3], [4.5, 1.06], [4.85, 1.2], [5.05, 0.96], [5.45, 1.14]], [[0, 1], [1, 2], [2, 3], [3, 4]]); draw([[1.0, 1.3], [1.35, 1.06], [1.75, 0.9], [0.7, 1.0]], [[0, 1], [1, 2], [3, 1]]);
    for (const [a, e, k] of [[2.55, 2.28, 1], [3.5, 2.2, 0.7], [3.98, 2.42, 0.5]] as const) b.at([Math.sin(a) * Math.sin(e) * q * 1.06, -Math.cos(e) * q * 1.06, Math.cos(a) * Math.sin(e) * q * 1.06], () => glaze(b, { lo: '#1a1c58', hi: '#6a86ff', k: 0.5, kh: 0.5 }, () => b.ext(NIGHT2, [[-0.24 * k, -0.1 * k], [0.02, -0.3 * k], [0.26 * k, 0.02], [0.05 * k, 0.34 * k]], 0.09, { b: 0.02 })), [0.5, a, 0.3]);
  }, [0.72, 0, 0]));
}
/** somebody ran into a moon: the planet answers */
function hit(r: Rig, f: Frame, fx: TowerFx | null, k: number): void { if (!on(r, f, fx) || f.shot > 0.35) return; r.at('core', _a); const u = f.shot / 0.35; fx.sprite(Q.GLOW, _a, k * (1.7 + u), ICY, 0.5 * (1 - u), 0, 0, -0.2); }
/** All in Line, for the moons: they gather on one line while it winds up, and are on their way again as soon as it has struck, because from then on they hit */
const gather = (a: number): number => (a < 0 || a > WIND + 0.55 ? 0 : a < WIND ? ease(a / 0.9) : 1 - ease((a - WIND - 0.15) / 0.4));
/** and for what stands on the tower: it stays flat as long as comets fall */
const inLine = (a: number): number => (a < 0 || a > 4.1 ? 0 : a < WIND ? ease(a / 1.1) : a < 3.3 ? 1 : 1 - ease((a - 3.3) / 0.8));
/** then the sky opens and six comets fall, three tenths of a second apart. Here only for the laboratory: on `f.targets` in turn, or round about */
function line(r: Rig, f: Frame, fx: TowerFx | null, a: number): void {
  awakenAnim(r, f, fx, F); const S = r.j('shell'), L = inLine(a), d = droop(f), q = a > WIND && a < WIND + 1.8 ? kick((a - WIND) % 0.3, 0.03, 0.1) : 0; S.rx = 0.05 * Math.sin(f.t * 0.5) + 0.3 * d; S.rz = 0.04 * Math.sin(f.t * 0.37); S.y = 0.06 * Math.sin(f.t * 0.9) - 0.5 * d; S.s = 1 + 0.06 * L + 0.07 * q; r.data.charge = Math.max(r.data.charge, L * 0.9 + q * 0.3);
  if (!on(r, f, fx) || a > 4.1) return; r.at('core', _a); const o = r.root.position; if (a < WIND + 0.4) { const l = ease((a - 0.3) / 0.6) * (1 - ease((a - WIND - 0.15) / 0.25)), M = r.root.userData.moons as MoonRing | undefined; if (M && l > 0) { _b.copy(M.p[Math.min(M.p.length, RING[M.k === 1 ? 3 : M.k][0]) - 1]).applyMatrix4(r.root.matrixWorld); _c.set(o.x * 2 - _b.x, _b.y, o.z * 2 - _b.z); _c.y = _b.y; fx.ribbon(RB.ARC, _b, _c, null, 0.16 * l, 0.16 * l, ICY, 1, 1, 0); } }
  if (f.tower) return; /* in play they are shots of the simulation (`star`), and whoever draws shots draws them */
  for (let i = 0; i < 6; i++) { const u = (a - WIND - i * 0.3) / 0.45; if (u < 0 || u > 1.5) continue; const t = f.nt ? f.targets[i % Math.max(1, f.nt)] : null, A = i * 2.4 + 0.6; if (t) _b.copy(t); else _b.set(o.x + Math.sin(A) * 5, o.y + 0.2, o.z + Math.cos(A) * 5); if (u < 1) { const e = u * u, h = 9 * (1 - e); _a.set(_b.x - h * 0.45, _b.y + h, _b.z - h * 0.3); _c.set(_b.x - (h + 2.6) * 0.45, _b.y + h + 2.6, _b.z - (h + 2.6) * 0.3); fx.ribbon(RB.THREAD, _a, _c, null, 0.62, 0.02, AZURE, 0.9, i, 0); _c.lerp(_a, 0.45); fx.ribbon(RB.ARC, _a, _c, null, 0.4, 0.02, ICY, 1, i, 0); _c.subVectors(_a, _c).multiplyScalar(0.45).add(_a); fx.ribbon(RB.THREAD, _a, _c, null, 0.5, 0.01, PALE, 1, i, 0); } else { const w = (u - 1) / 0.5; for (let j = 0; j < 7; j++) { const g = j * 0.9 + i * 2, e = 0.5 + 1.5 * w; _c.set(_b.x + Math.sin(g) * e, _b.y + (1.5 - 0.5 * (j % 3)) * (1 - w * w), _b.z + Math.cos(g) * e); fx.ribbon(RB.THREAD, _b, _c, null, 0.3 * (1 - w), 0.01, j % 2 ? ICY : AZURE, 1, j * 0.3, 0); } for (let j = 0; j < 6; j++) { const g = j * 1.05 + i, e = 0.3 + 1.5 * w; _c.set(_b.x + Math.sin(g) * e, _b.y + 0.2 + 1.3 * w - 1.5 * w * w, _b.z + Math.cos(g) * e); fx.sprite(Q.FLAKE, _c, 0.42 * (1 - 0.6 * w), j % 2 ? PALE : ICY, 1 - w * w, j, w * 4 + j, 0.45); } _b.y = o.y + 0.1; fx.sprite(Q.RING, _b, 0.6 + 1.9 * w, ICY, 1 - w, 0, 0, 0.3 * (1 - w)); } }
}
