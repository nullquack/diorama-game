/**
 * Pixie Tree (`pixie`): the one tower nobody built. It grew, and the builders put a gate between its roots and moved in with the small ones. The only round crown among the towers, and the only one that blossoms.
 * 1 a young tree in a bowl of old stone, mint leaves with the first buds, three lights · 2 a thick crooked trunk with a gate, a deck one can stand on and a bough to one side, half of it in flower · 3 a cloud of pink; one root has pulled a stone out of the ground and holds it up
 * 4a Stingers: it has grown thorns. Two boughs like antlers, a crown like a thistle, yellow eyes in the hollow and six needles of light between the horns · 4b Fairy Dance: a hanging garden, five small crowns on five heights with bridges between them, and eighteen lights
 * 5 the tree has a face. It sleeps, white blossom falls from it all the time, and it smiles when everybody comes out (`Frame.waking`, `acted`).
 *
 * For others: `bark` (a trunk with roots that flare and ridges that turn), `cloud` (a crown of leaves), `hollow` (a lit hole in wood).
 */
import { detail } from '@/core/detail';
import * as THREE from 'three';
import type { Make, V2, V3 } from '../make';
import { cloth, hot, paint, type Surf } from '../paint';
import type { Build, Frame, Rig } from '../rig';
import { hex, mixc, onSkin, prof, sd, ss, type Col, type SdfPrim } from '../../pests/sculpt';
import { Q, type TowerFx } from '../fx';
import { TAU, back, boing, clamp01, droop, ease } from './common';
import { _a, on } from './play';
import { AWAKE, BEAM, GOLD, LIGHT, ROCK, TIMBER, awaken, awakenAnim, beacon, branchOf, breathe, foot, gate, glaze, lit, out, probe, sculpt, skystone, slab, tierOf, type Light } from './masonry';

const R = ROCK.moss, W = LIGHT.wild;
/** the great act, as the view tells it: `waking` runs 1 → 0 while the tower draws breath (0 = it does not), `acted` (or `woke`) = seconds since it went off. Here: wake 0 → 1 = how far the breath is drawn */
export const great = (f: Frame): { wake: number; acted: number } => { const w = clamp01(f.waking); return { wake: w > 0 ? ease((1 - w) * 1.15) : 0, acted: Math.min(f.woke, f.acted) }; };

/** what mastery hangs on it (`Frame.gold`): joint `name` is there or it is not */
export const regalia = (r: Rig, f: Frame, name = 'gold'): void => { r.j(name).s = f.gold ? 1 : 0.001; };
/** small gold lanterns on cords, all in the joint `gold` */
function goldLamps(b: Make, P: readonly V3[]): void { b.part('gold', [0, 0, 0], () => { for (const [x, y, z] of P) b.at([x, y, z], () => { b.stick(BEAM, 0.03, [0, 0.2, 0], [0, 0, 0], { edge: false }); b.facets(GOLD, 5, [[0.03, -0.28], [0.11, -0.2], [0.1, -0.06], [0.03, 0.01]]); b.facets(lit(W.tip, 0.4, 0.8), 5, [[0.112, -0.17], [0.108, -0.09]]); }); }); }

// ------------------------------------------------------------------ wood
export interface Bark { lo: string; mid: string; hi: string }
export const BARK: Bark = { lo: '#4b2c58', mid: '#96615f', hi: '#d9a888' }, DARKBARK: Bark = { lo: '#2f1a42', mid: '#6c4459', hi: '#b0808a' };
/** a limb of living wood through the points, radius r [t, r]. `ridge` = how deep the ridges go, `roots` = how much deeper at the foot, `turn` = how far they wind round it */
export function bark(b: Make, C: Bark, pts: V3[], r: [number, number][], o: { m?: number; lobes?: number; ridge?: number; roots?: number; turn?: number; /** turns the ridges, so that no root lies before a door */ phase?: number; moss?: string } = {}): void {
  const rr = prof(r), L = o.lobes ?? 5, tw = o.turn ?? 2.2, k = o.ridge ?? 0.09, k0 = o.roots ?? 0, ph = (o.phase ?? 0) + Math.PI * (1 - L), lo = hex(C.lo), mid = hex(C.mid), hi = hex(C.hi), moss = o.moss ? hex(o.moss) : null, wave = (t: number, a: number): number => Math.cos(L * (a + Math.PI / 2) + ph + tw * t * TAU * 0.5), P = pts.length > 2 ? new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal') : null, v = new THREE.Vector3();
  sculpt(b, (s) => s.loft({ path: P ? (t) => { P.getPoint(Math.min(1, Math.max(0, t)), v); return [v.x, v.y, v.z]; } : pts, sec: (t) => { const q = rr(t); return [q, q]; }, n: -4 * L, m: o.m ?? 9, ts: 'lin', up: [0, 0, 1], disp: (t, a) => rr(t) * (k + k0 * Math.pow(1 - t, 7)) * wave(t, a) }, { col: (p) => { const a = p.u * TAU - Math.PI / 2, w = wave(p.v, a), c = mixc(mixc(lo, mid, ss(-0.9, 0.15, w)), hi, ss(0.45, 0.95, w) * 0.7); return moss && p.v < 0.3 ? mixc(c, moss, ss(0.3, 0, p.v) * 0.45 * ss(0.1, 0.8, w)) : c; } }));
}
/** a plain bough or root: round, tapering to r1 */
export function bough(b: Make, C: Bark, pts: V3[], r0: number, r1: number, o: { n?: number; seg?: number } = {}): void { const S = paint(C.mid); glaze(b, { lo: C.lo, hi: C.hi, k: 0.5, kh: 0.35 }, () => b.tube(S, (t) => r0 + (r1 - r0) * Math.pow(t, 0.8), pts, { seg: o.seg ?? 7, n: o.n })); }
/** an opening in wood, pointed above and below like an eye, with light behind it. Stands on a surface, looks toward +Z */
export function hollow(b: Make, w: number, h: number, c: Light, C: Bark = BARK, glow = 0.24): void {
  const o = (k: number): V2[] => { const q: V2[] = []; for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; q.push([Math.sin(a) * (w / 2) * k * (1 - 0.18 * Math.cos(a)), Math.cos(a) * (h / 2) * (k + (1 - k) * 0.2)]); } return q; };
  b.ext(paint(C.lo), o(1.06), 0.1, { b: 0 }); glaze(b, { lo: c.deep, hi: c.tip, k: 0.5, kh: 0.75 }, () => b.at([0, 0, 0.03], () => b.ext(hot(c.mid, glow, 0.8), o(0.86), 0.06, { b: 0 }))); glaze(b, { lo: C.mid, hi: C.hi, k: 0.5, kh: 0.5 }, () => b.tube(paint(C.mid), 0.05 + 0.03 * Math.min(1, w), o(1.06).map(([x, y]) => [x, y, 0.06] as V3), { closed: true, raw: true, seg: 5 }));
}

// ------------------------------------------------------------------ leaves
export interface Leafage { lo: string; mid: string; hi: string; /** single leaves at the edge */ leaf: string; /** flowers that lie on it */ bloom?: string }
export const LEAF = {
  mint: { lo: '#14707e', mid: '#37bd92', hi: '#c6f58e', leaf: '#7fdc8a', bloom: '#ffa4d8' }, pink: { lo: '#8d4cc4', mid: '#f490c8', hi: '#ffe3f2', leaf: '#ffb4da', bloom: '#fff6ea' }, rose: { lo: '#7c34b0', mid: '#ea64b0', hi: '#ffc2e2', leaf: '#ff8cc6', bloom: '#ffeaf0' },
  lilac: { lo: '#5a3cae', mid: '#b880ea', hi: '#f3d6ff', leaf: '#d2a4f4', bloom: '#fff6ea' }, /** in full bloom: nearly white on top only, so that the form stays in the morning sun */ bloom: { lo: '#8a55c8', mid: '#f29ccc', hi: '#ffe9ee', leaf: '#ffc6de', bloom: '#ffe08a' }, thorn: { lo: '#33104e', mid: '#a31d6c', hi: '#ff5f8a', leaf: '#d83a7c' },
} satisfies Record<string, Leafage>;
/** middle and radius of a clump, and its own colours if it has any */
export type Puff = readonly [x: number, y: number, z: number, r: number, C?: Leafage];
const _n = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), _q = new THREE.Quaternion(), _e = new THREE.Euler();
/** turn so that +Z looks along n, then spin about it */
const toward = (n: V3, spin: number): V3 => { _q.setFromUnitVectors(Z, _n.set(...n)); _q.multiply(new THREE.Quaternion().setFromAxisAngle(Z, spin)); _e.setFromQuaternion(_q); return [_e.x, _e.y, _e.z]; };
/** a crown: round clumps that flow into each other, dark and cool below, bright above, with single leaves standing out of its edge and flowers on top. `cell` = how fine (0.13), `leaves` and `blooms` = how many */
export function cloud(b: Make, P: readonly Puff[], C: Leafage, o: { cell?: number; leaves?: number; blooms?: number; size?: number; seed?: number; /** how deep the clumps are cut apart */ k?: number } = {}): void {
  const sd0 = o.seed ?? 0, prims: SdfPrim[] = P.map(([x, y, z, r, own]) => { const D = own ?? C, lo = hex(D.lo), mid = hex(D.mid), hi = hex(D.hi); return ({ d: sd.ell([x, y, z], [r, r * 0.86, r]), k: o.k ?? 0.05, skin: { col: (p): Col => { const q = (p.y - y) / r + 0.16 * Math.sin(p.x * 7.3 + p.z * 5.1 + sd0); return mixc(mixc(lo, mid, ss(-0.8, 0.06, q)), hi, ss(0.16, 0.86, q)); } } }); });
  let a = [1e9, 1e9, 1e9], z = [-1e9, -1e9, -1e9]; for (const [x, y, w, r] of P) { const q = [x, y, w]; a = a.map((v, i) => Math.min(v, q[i] - r - 0.16)); z = z.map((v, i) => Math.max(v, q[i] + r + 0.16)); }
  sculpt(b, (s) => s.sdf(prims, (o.cell ?? 0.13) * (detail.name === 'low' ? 1.28 : 1), [a as V3, z as V3], (x, y, w) => 0.04 * Math.sin(x * 7.9 + sd0) * Math.sin(y * 8.3 + 1 + sd0) * Math.sin(w * 7.7 + 2)));
  // leaves (three in a tuft) and flowers sit on the skin and take its light
  const g = b.rng, L = o.size ?? 0.3, n = o.leaves ?? 0, m = o.blooms ?? 0;
  for (let i = 0; i < n + m; i++) {
    const p = P[i % P.length], D = p[4] ?? C, fl = i >= n, t = i * 2.39996 + g.range(-0.3, 0.3), u = fl ? g.range(0.15, 0.95) : 0.92 - 1.5 * ((i * 0.618) % 1), q = Math.sqrt(1 - u * u), d: V3 = [Math.sin(t) * q, u, Math.cos(t) * q], h = onSkin(prims, [p[0] + d[0] * 3, p[1] + d[1] * 3, p[2] + d[2] * 3], [p[0], p[1], p[2]]), v0 = b.solid.count;
    b.at([h.p[0] - h.n[0] * 0.03, h.p[1] - h.n[1] * 0.03, h.p[2] - h.n[2] * 0.03], () => {
      if (fl) { flower(b, paint(D.bloom ?? '#fff6ea'), L * g.range(0.5, 0.72)); return; } const s = L * g.range(0.8, 1.25), S = cloth(u < -0.1 ? D.mid : u > 0.55 ? D.hi : D.leaf, 0.4); for (let j = -1; j < 2; j++) { const e = j * 0.85, c = Math.cos(e), w = Math.sin(e), l = s * (j ? 0.8 : 1.1); b.sheet(S, 1, 2, (x, y): V3 => { const X = (x - 0.5) * l * 0.62 * Math.sin(y * Math.PI), Y = y * l; return [X * c + Y * w, Y * c - X * w, 0.03 + 0.42 * l * y * y + 0.02 * j]; }, { fl: (_x, y) => y * 0.12, len: [s, s] }); }
    }, toward(h.n, fl ? g.range(0, 6) : Math.PI + g.range(-0.5, 0.5)));
    paintNormals(b, v0, h.n);
  }
}
function paintNormals(b: Make, v0: number, n: V3): void { const S = b.solid, st = S.v.n / S.count, d = probeDir(b, n); for (let i = v0; i < S.count; i++) for (let j = 0; j < 3; j++) S.v.a[i * st + 3 + j] = d[j]; }
function probeDir(b: Make, n: V3): V3 { const o = probe(b, 0, 0, 0), q = probe(b, n[0], n[1], n[2]).sub(o).normalize(); return [q.x, q.y, q.z]; }
/** five petals seen from above, looking toward +Z */
export function flower(b: Make, S: Surf, s: number, eye: Surf = GOLDDUST): void { const C: V2[] = []; for (let i = 0; i < 5; i++) for (const [e, r] of [[-0.63, 0.4], [-0.38, 0.86], [0, 1.06], [0.38, 0.86]]) { const a = (i / 5) * TAU + e; C.push([Math.sin(a) * r * s, Math.cos(a) * r * s]); } b.sheet(S, 20, 1, (u, v): V3 => { const p = C[Math.round(u * 20) % 20]; return [p[0] * v, p[1] * v, 0.07 - 0.02 * v]; }, { two: false, len: [s, s] }); b.at([0, 0, 0.06], () => b.facets(eye, 5, [[s * 0.28, 0], [0.01, s * 0.2]]), [Math.PI / 2, 0, 0]); }
const GOLDDUST = paint('#ffc94a');

// ------------------------------------------------------------------ the small ones
const OWNER = new THREE.Color();
const WINGS = cloth('#f2ffd8', 0.9), BODY = hot('#eaffa0', 0.5, 0.95);
/** a pixie: a spark with four wings, one joint `name`, made at the origin and looking toward +Z. `sharp` = one that stings: long and thin */
function pixie(b: Make, name: string, k = 1, sharp = false, plain = false): void {
  b.part(name, [0, 0, 0], () => {
    if (sharp) { b.at([0, 0, 0], () => glaze(b, { lo: '#ffb52e', hi: '#fffbe0', k: 0.6, kh: 0.6 }, () => b.facets(hot('#ffe45a', 0.55, 0.95), 4, [[0.01, -0.34 * k], [0.075 * k, -0.02], [0.05 * k, 0.3 * k], [0.006, 0.86 * k]])), [Math.PI / 2, 0, 0]); }
    else b.facets(BODY, plain ? 4 : 5, [[0.01, -0.13 * k], [0.085 * k, 0], [0.06 * k, 0.1 * k], [0.01, 0.2 * k]]);
    for (const s of [1, -1]) for (const [l, w, a] of (plain ? [[0.36, 0.2, 0.3]] : [[0.34, 0.15, 0.5], [0.22, 0.11, -0.35]])) b.sheet(WINGS, 1, 2, (u, v): V3 => { const q = (u - 0.5) * w * k * Math.sin(0.5 + v * 2.2); return [s * (v * l * Math.cos(a) * k - q * Math.sin(a)), v * l * Math.sin(a) * k + q * Math.cos(a) + 0.04 * k, -0.05 * k - v * 0.08 * k]; }, { len: [0.1, 0.3] });
  });
}
interface Swarm { n: number; /** middle of the dance */ c: V3; r: number; /** how far up and down */ h: number; /** they fly apart when they are let go */ out?: number; speed?: number; name?: string; k?: number }
/** n of them circling; a shot takes them all along, and they come home one by one */
function swarm(r: Rig, f: Frame, S: Swarm): void {
  const nm = S.name ?? 'p', d = droop(f), s = f.shot, go = s < 0.24 ? ease(s / 0.24) : 0, far = S.out ?? 1.6 /* from there they are missiles of their own */, ax = Math.sin(f.aim), az = Math.cos(f.aim), A = f.ant * (1 - go), g = great(f), up = g.wake, gone = g.acted < 2.6;
  for (let i = 0; i < S.n; i++) {
    const q = r.j(nm + i), w = (S.speed ?? 0.55) * (i % 2 ? 1 : -0.82), a = (i / S.n) * TAU + f.spin * w + 0.5 * Math.sin(f.t * 0.7 + i), rr = S.r * (0.86 + 0.24 * Math.sin(f.t * 0.9 + i * 2.4)), y = S.h * Math.sin(f.t * (0.8 + 0.07 * (i % 5)) + i * 1.9);
    let x = Math.sin(a) * rr, z = Math.cos(a) * rr, h = y, k = 1;
    // drawing breath: they draw together on the side where the trouble is
    if (A > 0) { const e = ease(A) * 0.85, b = (i / S.n) * TAU + f.t * 5; x += (ax * S.r * 0.95 + Math.cos(b) * 0.24 * az - x) * e; z += (az * S.r * 0.95 - Math.cos(b) * 0.24 * ax - z) * e; h += (0.2 + Math.sin(b) * 0.24 - h) * e; k = 1 + 0.35 * A; }
    if (go > 0) { const b = (i / S.n - 0.5) * 1.6; x = Math.sin(f.aim + b * (1 - go * 0.6)) * (S.r + go * far); z = Math.cos(f.aim + b * (1 - go * 0.6)) * (S.r + go * far); h = 0.35 * Math.sin(i * 2.1) + go * (0.5 - go) * 1.6; k = 1.3 * (1 - go * go); }
    else if (s < 1.6) { const u = (s - 0.42 - (i / S.n) * Math.min(0.5, f.period * 0.3)) / 0.3; k = u <= 0 ? 0.001 : back(u, 2); const e = 1 - ease(u); x *= 1 - e * 0.7; z *= 1 - e * 0.7; h *= 1 - e; }
    if (up > 0) { const b = (i / S.n) * TAU + f.t * 7, e = up; x += (Math.sin(b) * S.r * 0.72 - x) * e; z += (Math.cos(b) * S.r * 0.72 - z) * e; h += (S.h * 0.5 + 0.34 * (i % 4) - h) * e; k *= 1 + 0.4 * e; } if (gone) { const u = g.acted / 2.6, b = (i / S.n) * TAU * 3 + g.acted * 4; x = Math.sin(b) * (S.r + u * 2.4); z = Math.cos(b) * (S.r + u * 2.4); h = 0.4 + Math.sin(u * 3 + i) * 0.5; k = 1.2 * (1 - u * u * u); }
    q.x = x; q.z = z; q.y = h - d * (S.h + 0.5) * 0.6; q.ry = a + Math.PI / 2 * Math.sign(w); q.rz = 0.2 * Math.sin(f.t * 9 + i); q.s = (S.k ?? 1) * k * (1 - 0.6 * f.dis); q.sy = 1 + 0.16 * Math.sin(f.t * 21 + i * 2);
  }
}
/** the crown breathes, holds its breath, and springs when they leave it */
function sway(r: Rig, f: Frame, names: readonly string[]): void {
  regalia(r, f); const d = droop(f), k = f.shot < 1.2 ? boing(f.shot, 5, 3.2) : 0, g = great(f); names.forEach((n, i) => { const q = r.j(n); q.rz = 0.022 * Math.sin(f.t * 1.05 + i * 1.3) + 0.03 * k * (i % 2 ? 1 : -1) + d * 0.07 * (i % 2 ? 1 : -1); q.rx = 0.018 * Math.sin(f.t * 0.83 + i * 2.1) + d * 0.06 - f.ant * 0.02; q.sy = 1 + 0.012 * Math.sin(f.t * 1.5 + i) - 0.07 * f.ant + 0.1 * k - 0.1 * d - 0.1 * g.wake + (g.acted < 1.4 ? 0.14 * boing(g.acted, 4, 2.6) : 0); });
}
/** petals that let go; n at a time, from height y over radius rad. They are gone before they land */
function petals(r: Rig, f: Frame, fx: TowerFx | null, n: number, y: number, rad: number, col: THREE.Color, col2: THREE.Color, speed = 0.16, size = 0.13): void {
  if (!on(r, f, fx)) return; const o = r.root.position; for (let i = 0; i < n; i++) { const q = f.t * speed + i / n + f.seed * 0.17, u = q % 1, a = Math.floor(q) * 2.4 + i * 2.1 + u * 1.9, d = rad * (0.55 + 0.45 * ((i * 0.618) % 1)) + u * 0.7; _a.set(o.x + Math.sin(a) * d, o.y + y * (1 - u * 0.86) + 0.1 * Math.sin(u * 14 + i), o.z + Math.cos(a) * d); fx.sprite(Q.PETAL, _a, size * Math.min(1, u * 8) * Math.min(1, (1 - u) * 3.5), i % 2 ? col : col2, 1 - f.dis, 0, u * 8 + i, 0.05); }
  if (f.shot < 0.8) { const u = f.shot / 0.8; for (let i = 0; i < 9; i++) { const a = f.aim + (i - 4) * 0.34, d = rad * 0.8 + u * 1.7; _a.set(o.x + Math.sin(a + r.root.rotation.y) * d, o.y + y + 0.2 * Math.sin(i * 2) - u * u * 0.9, o.z + Math.cos(a + r.root.rotation.y) * d); fx.sprite(Q.PETAL, _a, size * 1.3 * (1 - u), i % 2 ? col : col2, 1, 0, u * 9 + i, 0.05); } }
}
const PINK = new THREE.Color('#ffa6d6'), PALE = new THREE.Color('#ffe3e6'), SNOW = new THREE.Color('#fffaf2'), MINT = new THREE.Color('#a8f0a0');
/** a soft light round every second pixie in the dark, a spark by day */
function glows(r: Rig, f: Frame, fx: TowerFx | null, n: number, name = 'p', size = 0.5): void { if (!on(r, f, fx)) return; const a = (0.08 + 0.2 * f.night) * (1 - f.dis); for (let i = 0; i < n; i++) { r.at(name + i, _a); const s = clamp01(r.j(name + i).s); fx.sprite(Q.GLOW, _a, size * (1 + 0.12 * Math.sin(f.t * 5 + i * 2)), i % 2 ? W.c : W.pale, a * s, 0, 0, 0.1); if (f.gold && s > 0.2) fx.sprite(Q.MOTE, _a, 0.1 * s, OWNER.setHex(f.color), 1 - f.dis, 0, 0, 0.14); } } // in regalia each has its owner's colour at the core

// ------------------------------------------------------------------ carpentry
/** round deck of planks about a trunk: radius r, hole r0, rail with posts between the angles that are not in `open` */
function platform(b: Make, r: number, r0: number, o: { rail?: boolean; open?: [number, number]; n?: number } = {}): void {
  const n = o.n ?? 8; slab(b, BEAM, n, r * 1.02, 0.1, -0.1, 0.02); slab(b, TIMBER, n, r, 0.06, 0, 0.02); for (let i = 0; i < n; i += 2) { const a = ((i + 0.5) / n) * TAU; b.stick(BEAM, 0.1, [Math.sin(a) * r0 * 0.8, -0.5, Math.cos(a) * r0 * 0.8], [Math.sin(a) * r * 0.84, -0.06, Math.cos(a) * r * 0.84]); }
  if (o.rail) for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * TAU, e = ((i + 1.5) / n) * TAU, P = (q: number, h: number): V3 => [Math.sin(q) * r * 0.93, h, Math.cos(q) * r * 0.93], mid = (((a + e) / 2 + Math.PI) % TAU) - Math.PI; b.stick(BEAM, 0.08, P(a, 0.02), P(a, 0.4)); if (!o.open || mid < o.open[0] || mid > o.open[1]) b.stick(TIMBER, 0.06, P(a, 0.34), P(e, 0.34), { edge: false }); }
}
/** a lantern on a cord from the origin downward */
function lantern(b: Make, name: string, l: number, c: Light, k = 1): void { b.part(name, [0, 0, 0], () => { b.stick(BEAM, 0.035, [0, 0, 0], [0, -l, 0], { edge: false }); b.at([0, -l - 0.3 * k, 0], () => { b.facets(BEAM, 6, [[0.16 * k, 0.24 * k], [0.03, 0.36 * k]]); glaze(b, { lo: c.mid, hi: c.tip, k: 0.5, kh: 0.5 }, () => b.facets(lit(c.mid, 0.34, 0.85), 6, [[0.08 * k, 0], [0.13 * k, 0.07 * k], [0.12 * k, 0.24 * k]])); }); }); }

export const pixieTree: Build = (b, v) => {
  const t = tierOf(v), br = branchOf(v);
  if (t === 1) {
    const y0 = foot(b, v, R, W, { marks: true, rock: 2.0 });
    b.drop(1, () => { glaze(b, { lo: R.glaze, k: 0.5 }, () => b.facets(R.mid, 8, [[0.46, 0, 0.5], [0.5, 0.1, 0.5], [0.64, 0.42, 0.5]], 0, y0, 0)); slab(b, R.hi, 8, 0.72, 0.12, y0 + 0.4, 0.03); b.facets(paint('#4d8a52'), 9, [[0.58, 0], [0.44, 0.1], [0.01, 0.16]], 0, y0 + 0.5, 0, 0.1); });
    b.drop(2, () => { bark(b, BARK, [[0, y0 + 0.5, 0], [0.1, y0 + 0.95, 0.02], [-0.06, y0 + 1.4, 0], [0.04, y0 + 1.85, 0]], [[0, 0.34], [0.14, 0.2], [0.5, 0.14], [1, 0.1]], { m: 8, roots: 0.35, lobes: 4, turn: 2 }); bough(b, BARK, [[0, y0 + 1.2, 0], [0.3, y0 + 1.45, 0.06], [0.5, y0 + 1.75, 0.08]], 0.09, 0.04, { n: 4, seg: 5 });
      for (const a of [0.5, 2.4, -1.3]) bough(b, BARK, [[Math.sin(a) * 0.16, y0 + 0.68, Math.cos(a) * 0.16], [Math.sin(a) * 0.6, y0 + 0.62, Math.cos(a) * 0.6], [Math.sin(a) * 0.86, y0 + 0.44, Math.cos(a) * 0.86], [Math.sin(a + 0.1) * 0.84, y0 + 0.1, Math.cos(a + 0.1) * 0.84]], 0.1, 0.03, { n: 5, seg: 5 }); });
    const cy = y0 + 2.0; b.drop(3, () => b.at([0, cy - 0.4, 0], () => b.part('top', [0, 0, 0], () => { cloud(b, [[0, 0.56, 0, 0.66], [0.62, 0.32, 0.12, 0.44], [-0.6, 0.24, 0.16, 0.42], [0.05, 0.16, 0.52, 0.36], [-0.1, 0.36, -0.46, 0.4]], LEAF.mint, { leaves: 24, blooms: 11, cell: 0.12 }); goldLamps(b, [[0.52, -0.2, 0.3], [-0.46, -0.2, 0.34]]); })));
    b.at([0, cy, 0], () => b.drop(4, () => { for (let i = 0; i < 3; i++) pixie(b, 'p' + i, 1.1); })); b.anchor('tip', 0, cy, 0.3); for (let i = 0; i < 3; i++) at(b, 'p' + i);
    return (r, f, fx) => { breathe(r, f); sway(r, f, ['top']); swarm(r, f, { n: 3, c: [0, cy, 0], r: 1.0, h: 0.28 }); beacon(r, f, fx, 'tip', W, 0.9); glows(r, f, fx, 3); petals(r, f, fx, 1, cy, 0.7, PINK, MINT); };
  }
  if (t === 2) {
    const y0 = foot(b, v, R, W, { steps: true }), cy = y0 + 2.9;
    b.drop(1, () => { bark(b, BARK, [[0, y0 - 0.3, 0], [0.04, y0 + 0.7, -0.06], [-0.14, y0 + 1.4, -0.05], [0.14, y0 + 2.5, 0]], [[0, 0.92], [0.12, 0.7], [0.35, 0.54], [0.7, 0.36], [1, 0.27]], { m: 12, roots: 0.24, lobes: 5, turn: 1.2, moss: '#6fa04e' }); b.at([0, y0, 0.5], () => gate(b, R, W, t, { d: 0.42 })); out(b, [0.34, y0 + 1.5, 0.31], 0.85, -0.1, () => hollow(b, 0.3, 0.46, W)); });
    b.drop(2, () => b.at([-0.02, y0 + 1.98, 0], () => platform(b, 0.74, 0.34, { rail: true, open: [-0.5, 0.5] })));
    b.drop(2, () => { bough(b, BARK, [[-0.12, y0 + 1.25, 0.02], [-0.6, y0 + 1.5, 0.12], [-1.0, y0 + 1.72, 0.16], [-1.16, y0 + 2.1, 0.14]], 0.2, 0.08, { n: 6 }); b.at([-1.18, y0 + 2.36, 0.14], () => b.part('side', [0, 0, 0], () => cloud(b, [[0, 0, 0, 0.44, LEAF.pink], [0.2, -0.1, 0.24, 0.27], [-0.25, -0.1, 0.1, 0.27]], LEAF.mint, { leaves: 8, blooms: 3, cell: 0.14 }))); b.at([-0.92, y0 + 1.66, 0.2], () => lantern(b, 'lan0', 0.34, W)); });
    b.drop(3, () => b.at([0.16, cy - 0.5, 0], () => b.part('top', [0, 0, 0], () => { cloud(b, [[0, 0.6, 0, 0.76], [0.62, 0.34, 0.16, 0.48, LEAF.pink], [-0.52, 0.3, 0.3, 0.44], [0.1, 0.16, 0.6, 0.42], [-0.16, 0.44, -0.55, 0.46, LEAF.pink], [0.1, 0.98, 0.16, 0.46, LEAF.pink]], LEAF.mint, { leaves: 24, blooms: 10, cell: 0.16 }); goldLamps(b, [[0.66, -0.3, 0.34], [-0.5, -0.3, 0.5], [0.1, -0.42, 0.72]]); })));
    b.at([0.14, cy, 0], () => b.drop(4, () => { for (let i = 0; i < 5; i++) pixie(b, 'p' + i, 1.1); })); for (let i = 0; i < 5; i++) at(b, 'p' + i); b.anchor('tip', 0.14, cy, 0.4); b.light = { anchor: 'tip', color: W.lamp, intensity: 4, radius: 5, night: 1 };
    return (r, f, fx) => { breathe(r, f); sway(r, f, ['top', 'side']); swing(r, f, 1); swarm(r, f, { n: 5, c: [0, cy, 0], r: 1.15, h: 0.34 }); beacon(r, f, fx, 'tip', W, 1.1); glows(r, f, fx, 5); petals(r, f, fx, 2, cy, 0.9, PINK, MINT); };
  }
  if (t === 3) {
    const y0 = foot(b, v, R, W, { steps: true }), cy = y0 + 3.4;
    b.drop(1, () => { bark(b, BARK, [[0, y0 - 0.34, 0], [-0.06, y0 + 0.8, -0.08], [0.16, y0 + 1.7, -0.06], [-0.06, y0 + 2.9, 0]], [[0, 1.0], [0.1, 0.78], [0.3, 0.6], [0.7, 0.42], [1, 0.3]], { m: 13, roots: 0.24, lobes: 5, turn: 1.1, moss: '#6fa04e' }); b.at([0, y0, 0.64], () => gate(b, R, W, t, { d: 0.42 })); out(b, [0.1, y0 + 1.98, 0.4], 0.06, -0.16, () => hollow(b, 0.38, 0.58, W)); out(b, [-0.44, y0 + 1.3, 0.34], -0.9, -0.1, () => hollow(b, 0.26, 0.42, W)); });
    b.drop(2, () => { bough(b, BARK, [[-0.05, y0 + 1.7, 0.02], [-0.55, y0 + 1.95, 0.14], [-1.05, y0 + 2.1, 0.2], [-1.3, y0 + 2.5, 0.16]], 0.24, 0.09, { n: 7 }); b.at([-1.3, y0 + 2.78, 0.16], () => b.part('side', [0, 0, 0], () => cloud(b, [[0, 0, 0, 0.5], [0.24, -0.1, 0.28, 0.32, LEAF.rose], [-0.3, -0.12, 0.08, 0.32]], LEAF.pink, { leaves: 8, blooms: 4, cell: 0.17 }))); b.at([-0.94, y0 + 2.03, 0.24], () => lantern(b, 'lan0', 0.42, W, 1.1)); });
    // one root has pulled a stone out of the ground and holds it up
    b.drop(3, () => { bough(b, BARK, [[0.4, y0 + 0.7, 0.05], [0.85, y0 + 1.25, 0.1], [1.3, y0 + 1.42, 0.12], [1.62, y0 + 1.1, 0.14], [1.52, y0 + 0.72, 0.2]], 0.22, 0.05, { n: 9 }); bough(b, BARK, [[1.16, y0 + 1.4, 0.12], [1.3, y0 + 1.1, 0.42], [1.26, y0 + 0.72, 0.4]], 0.09, 0.03, { n: 5, seg: 5 }); bough(b, BARK, [[1.2, y0 + 1.42, 0.1], [1.36, y0 + 1.15, -0.2], [1.3, y0 + 0.74, -0.16]], 0.09, 0.03, { n: 5, seg: 5 }); b.at([1.3, y0 + 0.82, 0.13], () => b.part('st0', [0, 0, 0], () => skystone(b, R, 0.36, W))); });
    b.drop(4, () => b.at([-0.04, cy - 0.6, 0], () => b.part('top', [0, 0, 0], () => { cloud(b, [[0, 0.72, 0, 0.9], [0.78, 0.36, 0.2, 0.56, LEAF.rose], [-0.62, 0.34, 0.42, 0.52], [0.16, 0.14, 0.78, 0.48, LEAF.rose], [-0.2, 0.5, -0.7, 0.56, LEAF.rose], [0.2, 1.24, 0.12, 0.52], [0.66, 0.66, -0.4, 0.5]], LEAF.pink, { leaves: 28, blooms: 12, cell: 0.18, size: 0.34 }); goldLamps(b, [[0.92, -0.34, 0.4], [-0.6, -0.34, 0.66], [0.3, -0.48, 0.98]]); })));
    b.at([0, cy, 0], () => b.drop(5, () => { for (let i = 0; i < 9; i++) pixie(b, 'p' + i, 1.15); })); for (let i = 0; i < 9; i++) at(b, 'p' + i); b.anchor('tip', 0, cy, 0.5); b.light = { anchor: 'tip', color: W.lamp, intensity: 6, radius: 6, night: 0.8 };
    return (r, f, fx) => { breathe(r, f); sway(r, f, ['top', 'side']); swing(r, f, 1); loose(r, f, 1); swarm(r, f, { n: 9, c: [0, cy, 0], r: 1.35, h: 0.42 }); beacon(r, f, fx, 'tip', W, 1.3); glows(r, f, fx, 9); petals(r, f, fx, 4, cy, 1.1, PINK, PALE); };
  }
  const K = t === 5 ? AWAKE : 1, y0 = foot(b, v, R, W, t === 5 ? { marks: true } : { steps: true });
  if (br === 1) { // ---- Stingers
    const cy = y0 + 3.15, qy = y0 + 4.05, T = t === 5 ? PALETHORN : THORN; b.at([0, 0, 0], () => {
      b.drop(1, () => { bark(b, DARKBARK, [[0, y0 - 0.34, 0], [0.1, y0 + 0.8, -0.1], [-0.08, y0 + 1.7, 0.02], [0.02, y0 + 2.7, -0.08]], [[0, 1.04], [0.1, 0.82], [0.3, 0.68], [0.66, 0.58], [1, 0.42]], { m: 13, roots: 0.26, lobes: 5, turn: 1.1, ridge: 0.12, moss: '#5f7f52' }); if (t < 5) b.at([0, y0, 0.58], () => gate(b, R, W, t, { d: 0.42 })); });
      if (t < 5) b.drop(2, () => b.at([-0.02, y0 + 2.02, 0.5], () => lair(b), [-0.16, 0, 0])); else b.drop(2, () => b.at([0, y0 + 1.25, 0.56], () => sleeper(b, DARKBARK, '#ffd21a', true)));
      b.drop(2, () => { for (const [a, y, r, l, u] of [[1.0, 1.1, 0.66, 0.5, 0.5], [1.5, 1.75, 0.6, 0.56, 0.7], [0.85, 2.35, 0.54, 0.42, 0.5], [-1.1, 1.0, 0.64, 0.46, 0.45], [-1.45, 1.6, 0.6, 0.6, 0.6], [2.6, 1.5, 0.62, 0.5, 0.6], [-2.5, 1.9, 0.6, 0.5, 0.6], [2.2, 0.7, 0.72, 0.5, 0.35]] as const) thorn(b, [Math.sin(a) * r, y0 + y, Math.cos(a) * r - 0.04], [Math.sin(a) * l, u * l, Math.cos(a) * l], 0.1); });
      // two boughs like antlers: the left one long, the right one short
      b.drop(3, () => { bough(b, DARKBARK, [[-0.2, y0 + 2.2, 0], [-0.86, y0 + 2.5, 0.1], [-1.42, y0 + 3.1, 0.14], [-1.5, y0 + 3.9, 0.1], [-1.12, y0 + 4.66, 0.06]], 0.24, 0.02, { n: 9 }); for (const [p, d] of [[[-1.3, 2.92, 0.14], [-0.5, 0.26, 0.1]], [[-1.52, 3.5, 0.14], [-0.44, 0.44, 0.06]], [[-1.44, 4.08, 0.1], [0.34, 0.16, 0.16]], [[-0.9, 2.56, 0.16], [-0.12, -0.34, 0.24]]] as [V3, V3][]) thorn(b, [p[0], y0 + p[1], p[2]], d, 0.085);
        bough(b, DARKBARK, [[0.2, y0 + 2.2, 0], [0.8, y0 + 2.4, 0.12], [1.24, y0 + 2.9, 0.16], [1.28, y0 + 3.5, 0.12], [1.0, y0 + 4.0, 0.08]], 0.2, 0.02, { n: 8 }); for (const [p, d] of [[[1.14, 2.72, 0.16], [0.46, 0.14, 0.12]], [[1.3, 3.2, 0.14], [0.4, 0.36, 0.06]]] as [V3, V3][]) thorn(b, [p[0], y0 + p[1], p[2]], d, 0.08); });
      b.at([0, cy, -0.06], () => b.drop(4, () => b.part('top', [0, -0.3, 0], () => thistle(b, T, t === 5 ? LEAF.rose : LEAF.thorn, t === 5 ? 1.22 : 1))));
      b.at([0, qy, 0.1], () => b.drop(5, () => b.part('quiver', [0, 0, 0], () => { for (let i = 0; i < 6; i++) b.at([(i - 2.5) * 0.3, 0.5 - 0.085 * (i - 2.5) * (i - 2.5), 0.1], () => pixie(b, 'p' + i, 1.15, true)); }))); for (let i = 0; i < 6; i++) at(b, 'p' + i); goldLamps(b, [[-1.3, y0 + 2.7, 0.2], [1.16, y0 + 2.5, 0.22]]); b.anchor('tip', 0, qy + 0.35, 1.0); b.anchor('muz', 0, qy + 0.42, 1.0); b.anchor('eyes', 0, y0 + 2.0, 0.9);
    }, undefined, K);
    if (t === 5) awaken(b, W, R, { y: (y0 + 5.15) * K, r: 0.66, waist: 2.0, wr: 1.9, crown: sprig(b) }); else b.light = { anchor: 'eyes', color: '#ffd84a', intensity: 5, radius: 5, night: 1 };
    return (r, f, fx) => { breathe(r, f); sway(r, f, ['top']); needles(r, f); if (t < 5) beacon(r, f, fx, 'eyes', W, 0.8); /* the awakened one has its crown to light it */ glows(r, f, fx, 6, 'p', 0.42); petals(r, f, fx, t === 5 ? 16 : 3, cy * K, 1.3 * K, t === 5 ? SNOW : PINK, t === 5 ? PALE : PINK, 0.15, t === 5 ? 0.17 : 0.13); lids(r, f); if (t === 5) { awakenAnim(r, f, fx, W); } };
  }
  // ---- Fairy Dance
  const C5: readonly (readonly [number, number, number, number, Leafage])[] = t === 5 ? [[-0.05, 4.5, 0, 0.78, LEAF.bloom], [1.18, 3.3, 0.14, 0.58, LEAF.lilac], [-1.22, 2.86, 0.2, 0.6, LEAF.bloom], [1.0, 2.0, 0.62, 0.4, LEAF.rose], [-0.72, 3.66, -0.72, 0.5, LEAF.lilac]] : [[-0.05, 4.4, 0, 0.66, LEAF.pink], [1.18, 3.24, 0.14, 0.5, LEAF.lilac], [-1.22, 2.8, 0.2, 0.52, LEAF.rose], [1.0, 1.98, 0.62, 0.38, LEAF.mint], [-0.72, 3.6, -0.72, 0.44, LEAF.lilac]];
  b.at([0, 0, 0], () => {
    b.drop(1, () => { bark(b, BARK, [[0, y0 - 0.34, 0], [0.16, y0 + 0.9, -0.1], [-0.16, y0 + 1.9, -0.02], [0.14, y0 + 3.0, 0], [-0.05, y0 + 4.0, 0]], [[0, 1.0], [0.08, 0.78], [0.25, 0.54], [0.5, 0.36], [0.8, 0.22], [1, 0.16]], { m: 16, roots: 0.26, lobes: 5, turn: 2, moss: '#6fa04e' }); if (t < 5) { b.at([0, y0, 0.54], () => gate(b, R, W, t, { d: 0.42 })); out(b, [0.02, y0 + 1.95, 0.28], 0, -0.1, () => hollow(b, 0.3, 0.5, W)); } });
    if (t === 5) b.drop(2, () => b.at([0, y0 + 1.25, 0.5], () => sleeper(b, BARK, '#d8ff8a')));
    b.drop(2, () => { bough(b, BARK, [[-0.14, y0 + 1.75, 0], [-0.6, y0 + 1.95, 0.12], [-1.1, y0 + 2.1, 0.2], [-1.24, y0 + 2.5, 0.2]], 0.19, 0.08, { n: 6 }); bough(b, BARK, [[0.1, y0 + 2.5, 0], [0.55, y0 + 2.66, 0.08], [1.0, y0 + 2.7, 0.12], [1.18, y0 + 2.98, 0.14]], 0.16, 0.07, { n: 6 }); bough(b, BARK, [[0.06, y0 + 1.15, 0.1], [0.52, y0 + 1.3, 0.38], [0.9, y0 + 1.42, 0.58], [1.0, y0 + 1.76, 0.62]], 0.15, 0.06, { n: 6, seg: 6 }); bough(b, BARK, [[0, y0 + 2.9, -0.05], [-0.36, y0 + 3.0, -0.4], [-0.7, y0 + 3.3, -0.7]], 0.13, 0.05, { n: 4, seg: 6 }); });
    // two hanging bridges and the decks they hang between
    b.drop(3, () => { b.at([-1.12, y0 + 2.2, 0.28], () => slab(b, TIMBER, 7, 0.38, 0.07)); b.at([0.98, y0 + 2.76, 0.2], () => slab(b, TIMBER, 7, 0.36, 0.07)); bridge(b, [-0.82, y0 + 2.24, 0.4], [0.68, y0 + 2.8, 0.34], 6); bridge(b, [1.02, y0 + 2.76, 0.42], [1.02, y0 + 1.66, 0.9], 0); });
    C5.forEach(([x, y, z, q, L], i) => b.drop(3 + (i % 3), () => b.at([x, y0 + y, z], () => b.part('c' + i, [0, 0, 0], () => cloud(b, [[0, q * 0.1, 0, q * 0.9], [q * 0.74, -q * 0.2, q * 0.4, q * 0.56], [-q * 0.76, -q * 0.12, q * 0.2, q * 0.62], [q * 0.12, -q * 0.3, q * 0.74, q * 0.42]], L, { leaves: i ? 4 : 8, blooms: i ? 2 : 5, cell: t === 5 ? 0.262 : i ? 0.22 : 0.225, size: 0.3, seed: i })))));
    b.at([-0.94, y0 + 2.04, 0.3], () => lantern(b, 'lan0', 0.3, W)); b.at([0.84, y0 + 2.66, 0.2], () => lantern(b, 'lan1', 0.26, W));
    b.at([0, y0 + 3.1, 0], () => b.drop(5, () => { for (let i = 0; i < 18; i++) pixie(b, 'p' + i, i % 3 ? 0.85 : 1.1, false, true); })); for (let i = 0; i < 18; i++) at(b, 'p' + i); goldLamps(b, [[-0.5, y0 + 1.84, 0.16], [0.5, y0 + 2.5, 0.14]]); b.anchor('tip', 0, y0 + 3.4, 0.6);
  }, undefined, K);
  if (t === 5) awaken(b, W, R, { y: (y0 + 5.5) * K, r: 0.62, waist: 1.72, wr: 1.9, crown: sprig(b) }); else b.light = { anchor: 'tip', color: W.lamp, intensity: 7, radius: 7, night: 0.7 };
  return (r, f, fx) => { breathe(r, f); sway(r, f, ['c0', 'c1', 'c2', 'c3', 'c4']); swing(r, f, 2); lids(r, f); swarm(r, f, { n: 18, c: [0, 0, 0], r: 1.72, h: 1.25, speed: 0.42, out: 1.3 }); beacon(r, f, fx, 'tip', W, 0.9); glows(r, f, fx, 18, 'p', 0.4); petals(r, f, fx, t === 5 ? 16 : 5, (y0 + 4) * K, 1.3 * K, t === 5 ? SNOW : PINK, PALE, 0.15, t === 5 ? 0.17 : 0.13); if (t === 5) awakenAnim(r, f, fx, W); };
};
const THORN: Light = { deep: '#33104e', mid: '#b81f74', tip: '#ff8fa0', c: new THREE.Color('#ff5f9a'), pale: new THREE.Color('#ffc0cc'), lamp: '#ff8ab0' }, PALETHORN: Light = { ...THORN, deep: '#6a1f86', mid: '#e0599c', tip: '#ffeef0' };
/** a thorn as long as an arm: dark at the root, bone at the point. From p along d */
export function thorn(b: Make, p: V3, d: V3, r: number, lo = '#3a1c4c', hi = '#fbe6c4'): void { const e: V3 = [p[0] + d[0], p[1] + d[1], p[2] + d[2]], A = probe(b, ...p), B = probe(b, ...e), D = B.clone().sub(A).normalize(); glaze(b, { lo, hi, k: 0.8, kh: 0.9, pow: 1.3, dir: [D.x, D.y, D.z] }, () => b.span(p, e, (l) => b.facets(paint('#8a5468'), 5, [[r * 1.25, -0.03], [r * 0.72, l * 0.3], [r * 0.34, l * 0.68], [0.008, l]]))); }
/** a crown like a thistle: a dark core and long blades of leaf that all strive up and out */
function thistle(b: Make, T: Light, C: Leafage, k: number): void {
  cloud(b, [[0, 0.3, 0, 0.66 * k], [0.5 * k, 0.16, 0.1, 0.42 * k], [-0.5 * k, 0.18, 0.12, 0.44 * k]], C, { cell: 0.16, leaves: t0(k) }); const S = cloth(T.mid, 0.4), n = 30;
  for (let i = 0; i < n; i++) { const u = 1 - (i + 0.5) / n * 1.16, a = i * 2.39996, q = Math.sqrt(Math.max(0, 1 - u * u)), l = (0.62 + 0.4 * ((i * 0.618) % 1)) * k * (u > 0.75 ? 0.8 : 1), r0 = 0.42 * k; b.at([Math.sin(a) * q * r0 * 1.5, 0.3 + u * r0 * 0.9, Math.cos(a) * q * r0], () => b.at([0, 0, 0], () => blade(b, T, S, l, 0.15 * k), [Math.cos(a) * q * 1.15, 0, -Math.sin(a) * q * 1.15])); }
}
const t0 = (k: number): number => (k > 1 ? 14 : 0);
function blade(b: Make, T: Light, S: Surf, l: number, r: number): void { const P = probe(b, 0, 0, 0), D = probe(b, 0, 1, 0).sub(P).normalize(); glaze(b, { lo: T.deep, hi: T.tip, k: 0.85, kh: 0.85, pow: 1.5, dir: [D.x, D.y, D.z] }, () => b.facets(S, 4, [[r * 0.8, 0], [r, l * 0.34], [r * 0.6, l * 0.7], [0.01, l]])); }
/** a hole in the trunk with something in it that watches the road */
function lair(b: Make): void {
  const o = (k: number): V2[] => Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * TAU; return [Math.sin(a) * 0.4 * k, Math.cos(a) * 0.34 * k * (Math.cos(a) > 0 ? 1.1 : 0.86)] as V2; }); b.ext(paint('#1d0b2e'), o(1), 0.12, { b: 0, edge: false }); glaze(b, { lo: DARKBARK.mid, hi: DARKBARK.hi, k: 0.5, kh: 0.5 }, () => b.tube(paint(DARKBARK.mid), 0.1, o(1.06).map(([x, y]) => [x, y, 0.07] as V3), { closed: true, raw: true, seg: 6 }));
  b.part('eyes', [0, 0.02, 0.09], () => { for (const s of [1, -1]) { b.ext(hot('#ffcf1a', 0.42, 0.95), ([[0.05, -0.05], [0.12, -0.1], [0.24, -0.05], [0.3, 0.1], [0.16, 0.06]] as V2[]).map(([x, y]) => [x * s, y] as V2), 0.05, { b: 0 }); b.box(paint('#1d0b2e'), 0.035, 0.13, 0.03, s * 0.165, -0.08, 0.025, { edge: false }); } }); for (const [x, d] of [[-0.24, -1], [-0.02, -1], [0.2, -1], [-0.14, 1], [0.1, 1]] as const) thorn(b, [x, -d * 0.36, 0.12], [0.02, d * 0.2, 0.02], 0.05);
}
/** six needles between the horns, all pointing at the same one */
function needles(r: Rig, f: Frame): void {
  const d = droop(f), s = f.shot, g = great(f); r.j('quiver').ry = f.aim; r.j('quiver').y = 0.05 * Math.sin(f.t * 1.2) - d * 0.6;
  for (let i = 0; i < 6; i++) { const q = r.j('p' + i), o = Math.abs(i - 2.5), u = s - 0.02 * i; q.z = -0.42 * ease(f.ant) + 0.04 * Math.sin(f.t * 2 + i); q.y = 0.06 * Math.sin(f.t * 1.7 + i * 1.3) + 0.06 * f.ant; q.rx = -f.pitch - 0.2 + d * 1.5 + 0.25 * f.ant; q.ry = (i - 2.5) * -0.05 * (1 + f.ant); q.s = 1 + 0.15 * f.ant; q.sy = 1;
    if (u < 0.12) { const e = Math.max(0, u) / 0.12; q.z += e * e * 2.2; q.s = 1.2 * (1 - e * 0.9); } else if (u < 1.2) { const w = (u - 0.45 - o * 0.07) / 0.28; q.s = w <= 0 ? 0.001 : back(w, 2); q.y -= (1 - ease(w)) * 0.9; }
    if (g.acted < 2.6) { q.s = 0.5 + 0.5 * Math.abs(Math.sin(g.acted * 9 + i)); q.z += ((g.acted * 3 + i * 0.3) % 1) * 2.5; } }
}
/** planks on two ropes from p to e, sagging. n planks, 0 = a ladder of rope */
function bridge(b: Make, p: V3, e: V3, n: number): void {
  const L = Math.hypot(e[0] - p[0], e[2] - p[2]) || 1, nx = -(e[2] - p[2]) / L, nz = (e[0] - p[0]) / L, w = n ? 0.15 : 0.12, sag = n ? 0.2 : 0.04, P = (t: number, s: number, h: number): V3 => [p[0] + (e[0] - p[0]) * t + nx * s * w, p[1] + (e[1] - p[1]) * t - Math.sin(t * Math.PI) * sag + h, p[2] + (e[2] - p[2]) * t + nz * s * w];
  for (const s of [1, -1]) { b.tube(BEAM, 0.022, [0, 0.25, 0.5, 0.75, 1].map((t) => P(t, s, n ? 0.24 : 0)), { raw: true, seg: 4 }); } const m = n || 6; for (let i = 0; i < m; i++) { const t = (i + 0.5) / m, A = P(t, 1.1, 0), B = P(t, -1.1, 0); b.stick(TIMBER, n ? 0.12 : 0.05, A, B, { d: 0.05, edge: false }); if (n && i % 3 === 1) for (const s of [1, -1]) b.stick(BEAM, 0.03, P(t, s, 0), P(t, s, 0.24), { edge: false }); }
}
/** the face of an old one, asleep. Origin between the eyes, looks toward +Z; about 1.3 wide. Joints: lid0/1 (eyelids), eye0/1 (open, hidden), mou (asleep), smi (the smile, hidden) */
export function sleeper(b: Make, C: Bark, eye: string, wild = false): void {
  const lo = hex(C.lo), mid = hex(C.mid), hi = hex(C.hi), skin = { col: (p: { x: number; y: number; z: number }): Col => mixc(mixc(lo, mid, ss(-0.05, 0.12, p.z)), hi, ss(0.12, 0.36, p.z + p.y * 0.16)) }, D = paint('#24102e'), rosy = wild ? skin : { col: (p: { x: number; y: number; z: number }): Col => mixc(skin.col(p), hex('#e8788a'), ss(0.1, 0.24, p.z) * 0.55) };
  // brows like two sleepy caterpillars of moss, a nose like a knot, round cheeks, a chin with a beard of roots
  const P: SdfPrim[] = [{ d: sd.ell([0, 0.06, -0.06], [0.58, 0.46, 0.2]), skin }, { d: sd.ell([0, -0.04, 0.24], [0.17, 0.15, 0.2]), k: 0.05, skin }, { d: sd.cone([0, 0.34, 0.1], [0, 0.06, 0.2], 0.09, 0.11), k: 0.08, skin }, { d: sd.mirror(sd.ell([0.42, -0.2, 0.05], [0.25, 0.2, 0.21])), k: 0.05, skin: rosy }, { d: sd.ell([0, -0.5, 0.02], [0.36, 0.2, 0.2]), k: 0.08, skin }];
  sculpt(b, (s) => s.sdf(P, 0.125, [[-0.86, -0.9, -0.2], [0.86, 0.66, 0.6]]));
  for (const s of [1, -1]) { const i = s > 0 ? 0 : 1; for (let j = 0; j < 4; j++) { const q = 0.12 + j * 0.13, d: V3 = wild ? [s * (0.2 + j * 0.1), 0.34 - j * 0.03, 0.14] : [s * (0.24 + j * 0.03), 0.14 - j * 0.11, 0.06]; b.span([s * q, 0.4 + 0.05 * Math.sin(j) - 0.03 * j * +!wild, 0.13 - j * 0.035], [s * q + d[0], 0.4 - 0.03 * j * +!wild + d[1], 0.13 - j * 0.035 + d[2]], (l) => glaze(b, wild ? { lo: C.lo, hi: '#fbe6c4', k: 0.7, kh: 0.8 } : { lo: '#3f8f5c', hi: '#c6ee86', k: 0.7, kh: 0.6 }, () => b.facets(paint(wild ? '#8a5468' : '#74bf62'), 4, [[0.06, 0], [0.085, l * 0.34], [0.05, l * 0.7], [0.008, l]]))); }
    b.at([s * 0.33, 0.13, 0.1], () => { b.part('lid' + i, [0, 0, 0], () => { glaze(b, { lo: C.mid, hi: C.hi, k: 0.3, kh: 0.8 }, () => b.ball(paint(C.hi), [0.2, 0.16, 0.12], 0, 0, 0, { seg: 7 })); b.tube(D, 0.034, [[-0.2, 0.0, 0.06], [-0.11, -0.1, 0.12], [0, -0.13, 0.135], [0.11, -0.1, 0.12], [0.2, 0.0, 0.06]], { raw: true, seg: 4 }); if (wild) b.at([0, 0, -0.015], () => b.tube(hot(eye, 0.45, 0.9), 0.03, [[-0.16, -0.06, 0.09], [-0.08, -0.14, 0.12], [0.08, -0.14, 0.12], [0.16, -0.06, 0.09]], { raw: true, seg: 4 })); for (const q of [0.24, 0.13]) b.stick(D, 0.04, [s * (q - 0.06), -0.07, 0.1], [s * (q + 0.03), -0.16, 0.1], { edge: false }); });
      b.part('eye' + i, [0, 0, 0.1], () => {
        if (!wild) { b.tube(D, 0.05, [[-0.2, -0.07, 0.03], [-0.12, 0.05, 0.06], [0, 0.1, 0.075], [0.12, 0.05, 0.06], [0.2, -0.07, 0.03]], { raw: true, seg: 5 }); b.at([0, -0.02, -0.04], () => b.ball(paint(C.hi), [0.18, 0.13, 0.08], 0, 0, 0, { seg: 7 })); return; } // the friendly one smiles with its eyes shut
        b.ball(D, [0.21, 0.18, 0.06], 0, 0, 0, { seg: 8 }); b.ball(hot(eye, 0.4, 0.95), [0.165, 0.14, 0.05], 0, -0.01, 0.03, { seg: 8 }); b.ball(D, [0.045, 0.11, 0.03], 0, -0.02, 0.065, { seg: 6 }); glaze(b, { lo: C.mid, hi: C.hi, k: 0.3, kh: 0.8 }, () => b.at([0, 0.11, -0.02], () => b.ball(paint(C.hi), [0.23, 0.1, 0.12], 0, 0, 0, { seg: 7 }), [0.15, 0, s * -0.28])); b.tube(D, 0.026, [[-0.22, 0.0 + s * 0.06, 0.04], [-0.11, 0.06 + s * 0.03, 0.09], [0, 0.07, 0.1], [0.11, 0.06 - s * 0.03, 0.09], [0.22, 0.0 - s * 0.06, 0.04]], { raw: true, seg: 4 }); }); }); }
  b.part('mou', [0, -0.34, 0.2], () => b.tube(D, 0.035, [[-0.2, 0.05, 0.0], [-0.1, -0.02, 0.05], [0, -0.035, 0.07], [0.1, -0.02, 0.05], [0.2, 0.05, 0.0]], { raw: true, seg: 4 })); b.part('smi', [0, -0.28, 0.25], () => { b.ext(D, [[-0.4, 0.06], [-0.24, -0.03], [0, -0.06], [0.24, -0.03], [0.4, 0.06], [0.27, -0.18], [0, -0.28], [-0.27, -0.18]], 0.07, { b: 0 }); b.at([0, -0.02, 0.03], () => b.ext(hot(eye, 0.3, 0.9), [[-0.2, -0.07], [0, -0.1], [0.2, -0.07], [0.12, -0.17], [0, -0.21], [-0.12, -0.17]], 0.03, { b: 0 })); });
  for (const [x, l, q] of [[-0.34, 0.26, -0.2], [-0.17, 0.42, -0.08], [0.02, 0.52, 0.0], [0.2, 0.4, 0.1], [0.36, 0.26, 0.2]] as const) b.at([x, -0.58, 0.1], () => glaze(b, { lo: '#5f9f52', hi: C.hi, k: 0.75, kh: 0.2 }, () => b.facets(paint(C.mid), 4, [[0.012, -l], [0.06, -l * 0.5], [0.09, 0]])), [-0.2, 0, q]);
}
/** asleep: slow breath, now and then a twitch. `waking` opens the eyes, and then it smiles for as long as the small ones are out */
export function lids(r: Rig, f: Frame): void {
  if (!r.has('mou')) { const e = r.j('eyes'), u = (f.t * 0.23 + f.seed * 0.3) % 1, bl = u > 0.97 ? 0.1 : 1; e.ly = bl * (1 - 0.92 * f.dis) * (1 - 0.35 * f.ant) * (f.shot < 0.3 ? 1.35 : 1); e.x = 0.05 * Math.sin(f.aim) * +(f.ant > 0.01) + 0.03 * Math.sin(f.t * 0.6); return; }
  const g = great(f), open = Math.max(ease(g.wake * 1.6), g.acted < 2.8 ? 1 - ease((g.acted - 2.2) / 0.6) : 0) * (1 - f.dis), br = Math.sin(f.t * 1.1); for (const i of [0, 1]) { const l = r.j('lid' + i), e = r.j('eye' + i); l.s = Math.max(0.001, 1 - open * 1.1); l.ly = 1 + 0.05 * br; e.s = open < 0.05 ? 0.001 : open; e.ly = f.shot < 0.3 ? 0.7 : 1; }
  const smile = g.acted < 2.9 ? back(Math.min(1, g.acted / 0.3), 2) * (1 - ease((g.acted - 2.5) / 0.4)) : open * 0.6 * g.wake; r.j('mou').s = Math.max(0.001, (1 + 0.25 * br) * (1 - Math.min(1, smile * 1.5))); r.j('smi').s = smile < 0.04 ? 0.001 : smile;
}
/** what the crown of an awakened one is made of: shoots with two leaves and a bud of light */
const sprig = (b: Make) => (i: number, big: boolean): void => { const k = big ? 1 : 0.68, S = cloth(i % 4 ? '#8fe08a' : '#ffb6cc', 0.5); b.stick(TIMBER, 0.05 * k, [0, -0.06, 0], [0, 0.26 * k, 0.03], { edge: false }); for (const s of [1, -1]) b.sheet(S, 1, 2, (u, v): V3 => [s * v * 0.3 * k, 0.08 + 0.3 * k * v + (u - 0.5) * 0.2 * k * Math.sin(v * Math.PI), 0.02 + 0.1 * v * v], { fl: (_u, v) => v * 0.12, len: [0.2, 0.3] }); b.at([0, 0.28 * k, 0.03], () => glaze(b, { lo: W.mid, hi: W.tip, k: 0.6, kh: 0.6 }, () => b.facets(lit(W.mid, 0.3, 0.85), 5, [[0.02, 0], [0.085 * k, 0.1 * k], [0.06 * k, 0.24 * k], [0.008, 0.4 * k]]))); };
/** lanterns on their cords, and stones that roots hold up */
function swing(r: Rig, f: Frame, n: number): void { for (let i = 0; i < n; i++) { const q = r.j('lan' + i); q.rz = 0.12 * Math.sin(f.t * 1.6 + i * 1.7) + 0.2 * (f.shot < 1.5 ? boing(f.shot, 3, 1.4) : 0); q.rx = 0.08 * Math.sin(f.t * 1.2 + i); } }
function loose(r: Rig, f: Frame, n: number): void { for (let i = 0; i < n; i++) { const q = r.j('st' + i); q.y = 0.05 * Math.sin(f.t * 1.1 + i * 2) - droop(f) * 0.12; q.rz = 0.07 * Math.sin(f.t * 0.8 + i); q.ry = 0.2 * Math.sin(f.t * 0.4 + i); } }
/** an anchor in the middle of a joint */
function at(b: Make, joint: string): void { const i = b.joints.findIndex((j) => j.name === joint); b.anchors[joint] = { joint: i, pos: new THREE.Vector3() }; }
export { pixieTree as pixie };
