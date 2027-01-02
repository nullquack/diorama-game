/**
 * Sun Obelisk (`lens`): a needle of sandstone with the sun in its eye, and a steep stair of stone that climbs to it on one side, as in the old observatories: the whole tower is a sundial. A saffron cloth hangs over the wall of the stair.
 * The gauge: four grooves run up the needle and fill with light from below as the beam grows hot. The head turns toward whoever is burning.
 * 1 a stub with the eye already in it, its point broken off · 2 a whole needle on a temple gate, a wheel of rays round the eye · 3 the point has torn itself loose and hangs over a bare sun
 * 4a Prism Crown: three long crystals lean out round a prism, each with a beam of its own · 4b Sun Mirror: a great dish on one side of the needle, with its lens in front · 5 awakened: there is a second, small sun now. 5a: the crown has opened like a flower, and the sun lies in it · 5b: the dish has caught it, and is a sun itself with long rays. In the act it lets go of the sun, which rises and grows, and it is noon.
 */
import * as THREE from 'three';
import type { Make, V2, V3 } from '../make';
import { flag, metal, paint, type Surf } from '../paint';
import { Q, R as RB, type TowerFx } from '../fx';
import type { Build, Frame, Rig } from '../rig';
import { TAU, back, clamp01, droop, ease, kick, wob } from './common';
import { _a, _b, _c, glint, on } from './play';
import { AWAKE, CLOTH, GOLD, ROCK, awakenAnim, beacon, branchOf, breathe, crystal, foot, gate, glaze, goldRing, lit, out, skystones, tierOf, vein, type Light } from './masonry';

const R = ROCK.sun;
/** noon: lemon and white where the amber of the windows is orange */
export const SUN: Light = { deep: '#ff7a1c', mid: '#ffd23c', tip: '#fffce4', c: new THREE.Color('#ffd23c'), pale: new THREE.Color('#fffce4'), lamp: '#ffe29a' };
const HEAT = new THREE.Color('#ff8a24'), WHITE = new THREE.Color('#ffffff'), IVORY: Surf = { ...R.hi, c: [1, 0.965, 0.83] }, GROOVE: Surf = { ...R.dark, c: [0.46, 0.25, 0.27] };
/** a ray of sun. The core of a beam is white, and white turns blue in the light of evening: that colour is the Hearth's. So a thread of gold-white, hotter than any paint, lies in it */
const CREAM = new THREE.Color().setRGB(1.6, 1.42, 0.92);
function ray(fx: TowerFx, wide: boolean, a: THREE.Vector3, b: THREE.Vector3, w0: number, w1: number, rim: THREE.Color, k: number, seed: number): void { fx.ribbon(wide ? RB.WIDEBEAM : RB.BEAM, a, b, null, w0, w1, rim, k, seed); const q = wide ? 0.54 : 0.48; fx.ribbon(RB.THREAD, a, b, null, w0 * q, w1 * q, CREAM, k, seed, 0); }
/** the long blades of the sun wheel: crimson at the root, saffron at the point, as the cloth. Gold on sandstone is not seen from afar */
const BLADE = paint('#f2603c', 0.35);
const CORE = lit(SUN.tip, 0.5, 0.8), MID = lit(SUN.mid, 0.3, 0.75), RIM = lit(SUN.deep, 0.22, 0.75);
/** how long a great act winds up, seconds (towers.md 2) */
export const WIND = 1.2;
/** Where the great act is, seconds since it began to gather, whatever its wind-up really lasts: below WIND it winds up, from there on it has struck; 99 = not now */
export const actOf = (f: Frame): number => (f.waking > 0 ? WIND * (1 - f.waking) : f.acted < 12 ? WIND + f.acted : 99);
/** the gold of somebody who has mastered this tower lies in the joint `gold` and is there only for him. What is made of `flag()` in it has his colour */
export const gilt = (r: Rig, f: Frame): void => { r.j('gold').s = f.gold ? 1 : 0.001; };
/** his sun: a small gold disc with rays, his colour in the middle. Looks toward +Z */
function disc(b: Make, k = 1): void { b.ext(GOLD, Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * TAU, e = k * (i % 2 ? 0.14 : 0.23); return [Math.sin(a) * e, Math.cos(a) * e] as V2; }), 0.04, { b: 0 }); b.at([0, 0, 0.02], () => b.cyl(flag(CLOTH.cream), 0.115 * k, 0.1 * k, 0.05, 0, 0, 0, { seg: 12, edge: false }), [Math.PI / 2, 0, 0]); }

/** four-sided stone that tapers, its flat sides to the front; r = half its width at the bottom and the top */
const block = (b: Make, S: Surf, r0: number, r1: number, h: number, y = 0, jit = 0): void => { b.facets(S, 4, [[r0 * Math.SQRT2, 0, 0.5], [r1 * Math.SQRT2, h, 0.5]], 0, y, 0, jit); };
/** run f on side i of a four-sided stone */
const side = (b: Make, i: number, r: number, y: number, lean: number, f: () => void): void => { const a = (i * TAU) / 4; out(b, [Math.sin(a) * r, y, Math.cos(a) * r], a, -lean, f); };
/** the shaft of the needle with its four grooves. Joints gv0..3 stretch along the wall: that is the gauge. Half widths r0 → r1 */
function needle(b: Make, y: number, h: number, r0: number, r1: number, skip: readonly number[] = [], cap = true): void {
  const lean = Math.atan((r0 - r1) / h), n = Math.max(2, Math.round(h / 0.85));
  glaze(b, { lo: R.glaze, hi: '#fff6d8', k: 0.5, kh: 0.5, pow: 0.7, strata: true }, () => { for (let i = 0; i < n; i++) { const t = i / n, u = (i + 1) / n, a = r0 + (r1 - r0) * t, z = r0 + (r1 - r0) * u; b.facets(i % 2 ? R.hi : R.mid, 4, [[a * Math.SQRT2, 0, 0.5], [(z + 0.004) * Math.SQRT2, h / n - 0.035, 0.5], [(z - 0.022) * Math.SQRT2, h / n - 0.018, 0.5], [z * Math.SQRT2, h / n, 0.5]], 0, y + t * h, 0); } });
  for (let i = 0; i < 4; i++) { if (skip.includes(i)) continue; side(b, i, r0, y + 0.16, lean, () => { const l = h - 0.3; b.box(GROOVE, 0.17, l, 0.05, 0, 0, -0.01, { edge: false }); b.part('gv' + i, [0, 0.03, 0.02], () => glaze(b, { lo: SUN.deep, hi: SUN.tip, k: 0.55, kh: 0.9 }, () => b.box(lit(SUN.mid, 0.42, 0.85), 0.085, l - 0.06, 0.05, 0, 0, 0, { edge: false }))); }); }
  b.facets(R.lo, 4, [[r1 * Math.SQRT2, -0.03, 0.5], [0.001, -0.01, 0.5]], 0, y + h, 0); if (cap) b.facets(GOLD, 4, [[r1 * Math.SQRT2, 0, 0.5], [(r1 + 0.035) * Math.SQRT2, 0.012, 0.5], [(r1 + 0.035) * Math.SQRT2, 0.05, 0.5], [r1 * Math.SQRT2, 0.07, 0.5]], 0, y + h - 0.05, 0);
}
/** the eye of the needle: an eight-sided stone with a hole in it and a thin line of gold, standing on y 0 in the XY plane. `e` = radius of the hole, `d` = how thick */
function eyeStone(b: Make, e: number, d: number): void {
  const o = e + 0.19, c = eyeY(e), ring = (r: number, n: number, tw: number): V2[] => Array.from({ length: n }, (_, i) => { const a = ((i + tw) / n) * TAU; return [Math.sin(a) * r, c + Math.cos(a) * r] as V2; });
  glaze(b, { lo: '#d49a66', hi: '#fffae4', k: 0.45, kh: 0.6 }, () => b.ext(R.hi, ring(o / Math.cos(Math.PI / 8), 8, 0.5), d, { b: 0.05, holes: [ring(e, 16, 0)] })); b.at([0, c, 0], () => b.torus(GOLD, e * 0.985, 0.03, 0, 0, 0, { seg: 18, ry: d * 0.5 + 0.03 }), [Math.PI / 2, 0, 0]);
}
const eyeY = (e: number): number => e + 0.16;
/** the point of the needle: four sides and a small pyramid on top. Half widths r0 → r1 */
function point(b: Make, r0: number, r1: number, h: number, y = 0, live = true): void { const k = Math.SQRT2; glaze(b, { lo: '#e0a070', hi: '#fffdf0', k: 0.3, kh: 0.75 }, () => { b.facets(R.hi, 4, [[r0 * k, 0, 0.5], [r1 * k, h - r1 * 1.7, 0.5]], 0, y, 0); b.facets(live ? lit('#ffe9a6', 0.2, 0.7) : IVORY, 4, [[(r1 + 0.03) * k, 0, 0.5], [(r1 + 0.03) * k, 0.05, 0.5], [0.012, r1 * 1.9, 0.5]], 0, y + h - r1 * 1.75, 0); }); b.facets(GOLD, 4, [[(r1 + 0.005) * k, 0, 0.5], [(r1 + 0.045) * k, 0.01, 0.5], [(r1 + 0.03) * k, 0.045, 0.5]], 0, y + h - r1 * 1.75 - 0.03, 0);
  if (live) b.part('gold', [0, y + h - r1 * 1.75, 0], () => { const q = r1 + 0.05; b.facets(GOLD, 4, [[q * k, -0.01, 0.5], [q * k, 0.07, 0.5], [0.001, r1 * 1.9 + 0.1, 0.5]]); b.at([0, -r1 * 0.9, r1 + 0.05], () => disc(b)); });
}
/** the light in the eye: a cut lens, facets round a white table, the same from both sides */
function sunLens(b: Make, r: number, d = r * 0.42): void {
  const v = b.vary; b.vary = 0; for (const s of [1, -1]) b.at([0, 0, 0], () => b.at([0, 0, 0], () => { glaze(b, { lo: SUN.deep, hi: SUN.mid, k: 0.85, kh: 0.5, facet: 0.16 }, () => b.facets(lit(SUN.mid, 0.28, 0.75), 10, [[r, -0.005, 0.25], [r * 0.58, d * 0.8, 0.75]])); b.facets(CORE, 10, [[r * 0.58, d * 0.8, 0.75], [0.001, d, 0.75]]); }, [(s * Math.PI) / 2, 0, 0])); b.vary = v;
}
/** a bare sun: a ball that burns, orange below and white on top, with loops of fire standing on it */
function sunBall(b: Make, r: number, n = 7, crown = 0): void {
  const v = b.vary; b.vary = 0; glaze(b, { lo: '#ff7a14', hi: '#fff6b0', k: 0.95, kh: 0.62, pow: 0.85 }, () => b.ball(lit('#ffcf1c', 0.5, 0.9), r, 0, 0, 0, { seg: 18 }));
  for (let i = 0; i < n; i++) { const a = i * 2.4, e = Math.asin(1 - (2 * (i + 0.5)) / n) * 0.9, q = r * (0.2 + 0.09 * (i % 3)); b.at([Math.sin(a) * Math.cos(e) * r * 0.97, Math.sin(e) * r * 0.97, Math.cos(a) * Math.cos(e) * r * 0.97], () => b.at([0, 0, 0], () => b.at([0, 0, 0], () => b.torus(i % 2 ? RIM : lit('#ffa62c', 0.3, 0.75), q, r * 0.07, 0, 0, 0, { seg: 7, a0: -Math.PI / 2, a1: Math.PI / 2 }), [0, 0, i * 1.1]), [-e, 0, 0]), [0, a, 0]); } b.vary = v;
}
/** flames round an awakened sun, in the plane that looks toward +Z: each leans the same way, so that one sees it turn */
function flames(b: Make, r: number, n = 12): void { const S = lit('#ff9a24', 0.4, 0.85), v = b.vary; b.vary = 0; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, l = r * (i % 2 ? 0.36 : 0.6), w = r * 0.25; b.at([Math.sin(a) * r * 0.93, Math.cos(a) * r * 0.93, 0], () => glaze(b, { lo: '#ffc22c', hi: '#ff4a1c', k: 0.5, kh: 0.85, dir: [Math.sin(a), Math.cos(a), 0] }, () => b.ext(S, [[-w, 0], [w, 0], [w * 0.62, l * 0.5], [w * 0.7, l], [-w * 0.3, l * 0.6]], 0.09, { b: 0 })), [0, 0, -a]); } b.vary = v; }
/** wheel of rays in the XY plane: a thin line of gold and blades of pale stone, long and short in turn */
function rays(b: Make, r: number, n: number, l: number, w: number, S: Surf = BLADE, S2: Surf = IVORY): void {
  b.at([0, 0, 0], () => b.torus(GOLD, r, 0.03, 0, 0, 0, { seg: 28 }), [Math.PI / 2, 0, 0]);
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, big = i % 2 === 0, q = big ? l : l * 0.58, z = big ? w : w * 0.8; b.at([Math.sin(a) * (r + 0.05), Math.cos(a) * (r + 0.05), 0], () => glaze(b, { lo: big ? '#c21f4c' : SUN.deep, hi: big ? '#ffb04a' : '#ffffff', k: big ? 0.6 : 0.15, kh: big ? 0.45 : 0.2, dir: [0, 1, 0] }, () => b.ext(big ? S : S2, [[-z * 0.5, 0], [0, q * 0.18], [z * 0.5, 0], [z * 0.34, q * 0.45], [0, q], [-z * 0.34, q * 0.45]], 0.07, { b: 0.015 })), [0, 0, -a]); }
}
/** the saffron cloth over the wall of the stair: its upper edge follows the parapet, its lower edge runs out in points. Origin as the ramp's; `z` = the wall it lies on */
function drape(b: Make, x0: number, h: number, l: number, z: number, s: number): void {
  const land = 0.28, top = (x: number): number => h + 0.17 - Math.max(0, x - x0 - land) * ((h + 0.03) / (l + 0.12 - land)), xa = x0 + 0.16, xb = x0 + l * 0.82, P = (u: number, v: number): V3 => { const x = xa + (xb - xa) * u, k = Math.abs(((u * 3) % 1) - 0.5) * 2, len = (0.74 - 0.5 * u) * h * (1 - 0.24 * k); return [x, top(x) + 0.02 - v * len, z + s * (0.03 + 0.03 * Math.sin(u * 9) * v)]; };
  glaze(b, { lo: '#c81f5a', k: 0.72, pow: 0.9 }, () => b.sheet(SAFFRON, 9, 4, P, { S2: (_u, v) => (v < 0.16 ? CLOTH.cream : SAFFRON), fl: (_u, v) => v * v * 0.4, len: [xb - xa, h * 0.6] })); b.at([x0 + 0.56, top(x0 + 0.56) - 0.3 * h, z + s * 0.065], () => b.ext(CLOTH.cream, Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * TAU, q = h * (i % 2 ? 0.1 : 0.17); return [Math.sin(a) * q, Math.cos(a) * q] as V2; }), 0.03, { b: 0 }));
}
/** The ramp on one side, as in an old observatory: a steep wedge of stone with real steps on its back, up to a landing by the needle. Seen from above it is the pointer of a sundial. It reaches toward +X; `x0` = where it meets the needle, `h` its height there */
function ramp(b: Make, x0: number, h: number, l: number, w = 0.5): void {
  const n = Math.round(h / 0.15), x1 = x0 + l, land = 0.28, run = (l - land) / n;
  glaze(b, { lo: R.glaze, hi: '#fff2cc', k: 0.72, kh: 0.35, pow: 0.75 }, () => { for (const s of [1, -1]) b.at([0, 0, s * (w / 2)], () => b.ext(R.mid, [[x0, -0.15], [x1 + 0.12, -0.15], [x1 + 0.12, 0.13], [x0 + land, h + 0.16], [x0, h + 0.16]], 0.13, { b: 0.04, holes: h > 1 ? [[[x0 + 0.16, 0.08], [x0 + 0.52, 0.08], [x0 + 0.52, h * 0.34], [x0 + 0.34, h * 0.5], [x0 + 0.16, h * 0.34]]] : undefined })); });
  glaze(b, { lo: R.glaze, k: 0.5 }, () => { b.box(R.lo, land + 0.04, h + 0.12, w - 0.1, x0 + land / 2, -0.12, 0, { b: 0.02 }); for (let i = 0; i < n; i++) b.box(i % 2 ? R.hi : R.mid, run + 0.03, 0.2, w - 0.1, x0 + land + (i + 0.5) * run, h - ((i + 1) * h) / n - 0.14, 0, { b: 0.02 }); }); b.drop(4, () => { for (const s of [1, -1]) drape(b, x0, h, l, s * (w / 2 + 0.065), s); });
}
// ------------------------------------------------------------------ light
/** light round a point that fades without a step one can see: many thin layers, never one thick disc */
function halo(fx: TowerFx, p: THREE.Vector3, size: number, c: THREE.Color, k: number, z = -0.4): void { for (let i = 0; i < 6; i++) fx.sprite(Q.GLOW, p, size * (1 - i * 0.135), c, 0.24 * k, 0, 0, z + i * 0.02); }
/** a flare without a star: tongues of flame from one point, and a heart of cream. The white heart of BURST and FLARE turns blue in the evening, and a blue-white star is the Hearth's */
function flare(fx: TowerFx, p: THREE.Vector3, k: number, t: number, n: number, seed: number): void { const q0 = Math.floor(t * 12) * 0.7 + seed; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + q0, l = k * ([1, 0.62, 0.82][i % 3]), e = 0.35 + 0.3 * (i % 2); _d.set(p.x + Math.sin(a) * l * 0.85, p.y + l * e, p.z + Math.cos(a) * l * 0.85); fx.ribbon(RB.THREAD, p, _d, null, 0.3 * k, 0.01, i % 2 ? HEAT : SUN.c, 1, i * 0.3, 0); } for (let i = 0; i < 3; i++) { const a = i * 1.047 + q0, c = Math.cos(a) * k * 0.3, s = Math.sin(a) * k * 0.3; _d.set(p.x + c, p.y + 0.08 * k + s * 0.7, p.z + 0.1 * k); _e.set(p.x - c, p.y + 0.08 * k - s * 0.7, p.z + 0.1 * k); fx.ribbon(RB.THREAD, _d, _e, null, 0.2 * k, 0.2 * k, CREAM, 1, i * 0.3, 0); } }
const _d = new THREE.Vector3(), _e = new THREE.Vector3();
/** where a beam lands */
function scorch(fx: TowerFx, t: THREE.Vector3, k: number, f: Frame, i: number): void { halo(fx, t, 1.3 * k, HEAT, 0.5 + 0.3 * f.night, 0.3); flare(fx, t, 0.72 * k, f.t, 9, i * 1.3 + f.seed); for (let n = 0; n < 4; n++) { const q = f.t * 2.1 + n / 4 + i * 0.13, u = q % 1, a = Math.floor(q) * 2.4 + n * 1.7; _d.set(t.x + Math.sin(a) * u * 0.7 * k, t.y + (1.5 * u - 0.7 * u * u) * k, t.z + Math.cos(a) * u * 0.7 * k); fx.sprite(Q.MOTE, _d, 0.085 * (1 - u) * k, SUN.c, 1, 0, 0, 0.3); } }
/** the beam: drawn from the eye to whoever burns. It starts as a thin line and becomes a shaft; `from` = where beam i leaves */
function beams(r: Rig, f: Frame, fx: TowerFx | null, w: number, from: (i: number) => string, wide = false): void {
  if (!on(r, f, fx)) return; const a = 1 - f.dis, e = 0.3 + 0.7 * f.ramp; if (!f.nt) { if (f.ant > 0.02) { r.at(from(0), _a); for (let i = 0; i < 5; i++) { const u = 1 - f.ant, q = i * 1.257 + f.t * 2; _b.set(_a.x + Math.sin(q) * (0.3 + u), _a.y + Math.cos(q * 1.3) * (0.3 + u) * 0.6, _a.z + Math.cos(q) * (0.3 + u)); fx.sprite(Q.MOTE, _b, 0.09 * f.ant, SUN.c, 1, 0, 0, 0.3); } } return; }
  /* never more than it has crystals: at noon everybody else is the business of the sun up there */ for (let i = 0; i < Math.min(wide ? 1 : 3, f.nt, f.targets.length); i++) { const t = f.targets[i], j = 1 + 0.06 * Math.sin(f.t * 31 + i * 2); r.at(from(i), _a); ray(fx, wide, _a, t, w * (0.5 + 0.5 * e) * j, w * (0.3 + 0.55 * e) * j, f.ramp > 0.72 ? HEAT : SUN.c, a * (0.6 + 0.4 * f.ramp), f.seed + i * 0.37);
    scorch(fx, t, (wide ? 1.3 : 0.75) + 0.5 * f.ramp, f, i); if (i < 3) { halo(fx, _a, w * (2.6 + 1.6 * f.ramp) * j, f.ramp > 0.72 ? HEAT : SUN.c, a * (0.35 + 0.4 * f.night), 0.4); if (a > 0.5) flare(fx, _a, w * (1.1 + 0.35 * f.ramp) * j, f.t, 7, i); } }
}
/** the grooves fill from below with the heat; a little light always stands in the bottom of them, and it breathes */
function gauge(r: Rig, f: Frame, n = 4): void { const idle = 0.16 + 0.05 * Math.sin(f.t * 1.3 + f.seed), q = Math.max(0.02, (idle + (1 - idle) * ease(f.ramp)) * (1 - f.dis)); for (let i = 0; i < n; i++) r.j('gv' + i).ly = q; }
/** how the head turns: after its target, or slowly round after the sun */
const turn = (r: Rig, f: Frame): void => { r.j('turret').ry = f.nt || f.ant > 0.05 || f.live ? f.aim + f.dis * wob(f.t, 1.5) * 0.3 + (f.nt ? 0 : 0.14 * Math.sin(f.t * 0.45 + f.seed)) : f.aim; };

export const lens: Build = (b, v) => {
  const t = tierOf(v), br = branchOf(v);
  if (t === 1) {
    const y0 = foot(b, v, R, SUN, { marks: true, rock: 1.75 }), H = 1.25, top = y0 + H, e = 0.37; b.drop(1, () => { glaze(b, { lo: R.glaze, k: 0.6 }, () => block(b, R.lo, 0.6, 0.52, 0.2, y0 - 0.02)); needle(b, y0 + 0.14, H - 0.14, 0.43, 0.33); });
    b.drop(2, () => b.at([1.02, 0.13, 0.28], () => b.at([0, 0, 0], () => point(b, 0.27, 0.2, 1.05, -0.3, false), [0, 0, -1.28]), [0, 0.45, 0]));
    b.at([0, top, 0], () => b.drop(3, () => b.part('turret', [0, 0, 0], () => { b.at([0, 0, 0], () => { eyeStone(b, e, 0.44); glaze(b, { lo: '#c98a5e', k: 0.4 }, () => b.facets(R.mid, 4, [[0.4, -0.06, 0.5], [0.34, 0.14, 0.5]])); }); glaze(b, { lo: '#e0a070', k: 0.3 }, () => b.facets(R.hi, 4, [[0.36, 0, 0.5], [0.34, 0.2, 0.5], [0.001, 0.27, 0.5]], 0.0, eyeY(e) + e + 0.16, 0, 0.5)); b.part('eye', [0, eyeY(e) + 0.02, 0], () => { sunLens(b, e); b.anchor('eye', 0, 0, 0.2); }); b.at([0, eyeY(e) + e + 0.3, 0], () => b.part('gold', [0, 0, 0], () => { b.facets(GOLD, 4, [[0.52, -0.16, 0.5], [0.54, -0.14, 0.5], [0.52, -0.08, 0.5]]); b.at([0, -0.02, 0.28], () => disc(b, 0.85), [-0.1, 0, 0]); })); })));
    return (r, f, fx) => { breathe(r, f); gilt(r, f); gauge(r, f); turn(r, f); r.j('eye').s = 1 + 0.06 * f.ramp + 0.03 * Math.sin(f.t * 1.9) - 0.25 * f.dis; r.j('turret').y = -droop(f) * 0.06; beacon(r, f, fx, 'eye', SUN, 1.3); beams(r, f, fx, 0.15, () => 'eye'); };
  }
  if (t === 2) {
    const y0 = foot(b, v, R, SUN, { steps: true }), H = 1.85, top = y0 + H, e = 0.38; b.drop(1, () => { needle(b, y0, H, 0.5, 0.31, [0, 3]); b.at([0, y0, 0.42], () => gate(b, R, SUN, t, { w: 0.54, h: 1.02, d: 0.36 })); });
    b.drop(2, () => b.at([0, 0, -0.12], () => ramp(b, 0.36, y0 + 0.92, 1.28), [0, Math.PI + 0.12, 0]));
    b.at([0, top, 0], () => b.drop(3, () => b.part('turret', [0, 0, 0], () => { b.at([0, 0, 0], () => { eyeStone(b, e, 0.42); glaze(b, { lo: '#c98a5e', k: 0.4 }, () => b.facets(R.mid, 4, [[0.38, -0.06, 0.5], [0.32, 0.14, 0.5]])); }); b.drop(4, () => point(b, 0.25, 0.18, 1.12, eyeY(e) + e + 0.15)); b.at([0, eyeY(e) + 0.04, -0.36], () => b.part('wheel', [0, 0, 0], () => rays(b, 0.76, 16, 0.52, 0.27)), [-0.16, 0, 0]); b.part('eye', [0, eyeY(e) + 0.02, 0], () => { sunLens(b, e); b.anchor('eye', 0, 0, 0.22); }); })));
    b.light = { anchor: 'eye', color: SUN.lamp, intensity: 5, radius: 5, night: 0.5 };
    return (r, f, fx) => { breathe(r, f); gilt(r, f); gauge(r, f); turn(r, f); r.j('wheel').rz = f.spin * 0.16 + f.heat * 1.1; r.j('wheel').s = 1 + 0.1 * f.ramp - 0.12 * f.dis; r.j('eye').s = 1 + 0.07 * f.ramp + 0.03 * Math.sin(f.t * 1.9) - 0.25 * f.dis; beacon(r, f, fx, 'eye', SUN, 1.7); beams(r, f, fx, 0.19, () => 'eye'); glint(r, f, fx, 'eye', 0.3, 3.3, WHITE); };
  }
  if (t === 3) {
    const y0 = foot(b, v, R, SUN, { steps: true }), H = 2.3, top = y0 + H, ys = top + 0.62; b.drop(1, () => { needle(b, y0, H, 0.54, 0.33, [0, 3], false); b.at([0, y0, 0.46], () => gate(b, R, SUN, t, { w: 0.56, h: 1.1, d: 0.38 })); stump(b, 0.33, 0.3, top, 1); });
    b.drop(2, () => b.at([0, 0, -0.14], () => ramp(b, 0.38, y0 + 1.16, 1.4, 0.54), [0, Math.PI + 0.12, 0]));
    b.drop(3, () => b.part('sun', [0, ys, 0], () => { sunBall(b, 0.4); b.anchor('eye', 0, 0, 0); }));
    b.drop(4, () => b.part('tip', [0, ys + 0.56, 0], () => { point(b, 0.3, 0.18, 1.62, 0.02); stump(b, 0.3, 0.26, 0.03, -1); })); b.at([0, ys, 0], () => { b.drop(5, () => b.at([0, 0, 0], () => b.part('wheel', [0, 0, 0], () => rays(b, 0.78, 16, 0.5, 0.27)), [-0.5, 0, 0.12])); b.drop(5, () => b.part('ringA', [0, 0, 0], () => goldRing(b, 1.16, 0.028, 6, SUN), [0.34, 0, 0.3])); });
    b.light = { anchor: 'eye', color: SUN.lamp, intensity: 7, radius: 6, night: 0.5 };
    return (r, f, fx) => {
      breathe(r, f); gilt(r, f); gauge(r, f); const d = droop(f), h = f.ramp, S = r.j('sun'), T = r.j('tip'), w = r.j('wheel'); S.s = 1 + 0.14 * h + 0.035 * Math.sin(f.t * 2.1) - 0.45 * f.dis; S.ry = f.spin * 0.3; T.y = 0.07 * Math.sin(f.t * 1.1) + 0.16 * h - 0.42 * d; T.ry = f.aim * 0.5 + f.spin * 0.12 + f.heat * 0.5; T.rz = 0.03 * Math.sin(f.t * 0.8) + 0.07 * d; w.rz = f.spin * 0.16 + f.heat * 1.1; w.s = 1 + 0.14 * h - 0.16 * f.dis; w.y = -0.3 * d; const A = r.j('ringA'); A.ry = -f.spin * 0.3 - f.heat * 1.4; A.y = -0.3 * d;
      beacon(r, f, fx, 'eye', SUN, 2); beams(r, f, fx, 0.24, () => 'eye'); glint(r, f, fx, 'eye', 0.34, 3.3, WHITE);
    };
  }
  const K = t === 5 ? AWAKE : 1;
  if (br === 1) { // ---- Prism Crown
    const y0 = foot(b, v, R, SUN, { steps: true }), H = 2.35, top = y0 + H, yc = top + 0.62, HUE: Light[] = [{ ...SUN, deep: '#f0501c', mid: '#ff9a34', tip: '#ffeec0' }, { ...SUN, deep: '#ffa21c', mid: '#ffd83c', tip: '#fffce4' }, { ...SUN, deep: '#e01f5a', mid: '#ff5a6e', tip: '#ffd9c4' }];
    b.at([0, 0, 0], () => {
      b.drop(1, () => { needle(b, y0, H, 0.56, 0.36, [0, 3]); b.at([0, y0, 0.48], () => gate(b, R, SUN, t, { w: 0.56, h: 1.1, d: 0.38 })); if (t === 5) for (const i of [1, 2]) side(b, i, 0.56, y0 + 0.2, 0.09, () => vein(b, SUN, 0.02, 0.02, 0, 0, H * 0.7, i)); });
      b.drop(2, () => b.at([0, 0, -0.14], () => ramp(b, 0.4, y0 + 1.1, t === 5 ? 1.14 : 1.36, 0.54), [0, Math.PI + 0.12, 0]));
      b.drop(2, () => { for (let i = 0; i < 3; i++) b.at([0, top - 0.06, 0], () => { b.ext(GOLD, arm(0.02), 0.11, { b: 0 }); glaze(b, { lo: '#c88a5e', hi: '#fff6dc', k: 0.5, kh: 0.5 }, () => b.ext(R.hi, arm(0), 0.2, { b: 0.045 })); }, [0, LEAN[i] - Math.PI / 2, 0]); glaze(b, { lo: '#c88a5e', k: 0.4 }, () => b.facets(R.hi, 6, [[0.34, -0.1, 0.5], [0.44, 0.06, 0.5], [0.36, 0.2, 0.5], [0.01, 0.24, 0.5]], 0, top, 0)); });
      if (t === 5) { b.drop(3, () => b.part('star', [0, yc + 0.84, 0.12], () => { sunBall(b, 0.6, 0); flames(b, 0.6); b.anchor('star', 0, 0, 0); b.anchor('eye', 0, 0, 0); })); } else b.drop(3, () => b.part('prism', [0, yc + 0.55, 0], () => { const q = b.vary; b.vary = 0; glaze(b, { lo: '#ffab2c', hi: '#ffffff', k: 0.9, kh: 0.7, facet: 0.2 }, () => b.facets(lit('#ffeeb0', 0.3, 0.8), 3, [[0.001, -0.72], [0.34, -0.3], [0.34, 0.62], [0.001, 1.3]])); b.at([0, 0, 0], () => b.torus(GOLD, 0.34, 0.03, 0, -0.02, 0, { seg: 3, ry: 0.05 })); b.vary = q; b.anchor('eye', 0, 0.1, 0); }));
      b.at([0, top + 0.02, 0], () => b.part('gold', [0, 0, 0], () => { b.facets(GOLD, 6, [[0.43, 0.02, 0.5], [0.48, 0.03, 0.5], [0.46, 0.09, 0.5], [0.4, 0.1, 0.5]]); b.at([0, -0.34, 0.47], () => disc(b, 1.1), [-0.1, 0, 0]); }));
      b.at([0, yc, 0], () => b.part('frame', [0, 0, 0], () => { /* open: two short petals more in front, and the three lean farther out */ if (t === 5) for (const [i, a] of [[1, 0.72], [2, -0.72]] as const) b.at([0, 0, 0], () => b.at([0, -0.08, 0.5], () => b.part('q' + i, [0, 0, 0], () => crystal(b, HUE[i === 1 ? 2 : 1], 1.3, 0.24, { n: 6, glow: 0.2, idle: 0.7 })), [1.02, 0, 0]), [0, a, 0]); for (let i = 0; i < 3; i++) b.drop(4 + (i >> 1), () => b.at([0, 0, 0], () => b.at([0, 0.02, 0.62], () => b.part('c' + i, [0, 0, 0], () => b.at([0, 0.8, 0], () => { crystal(b, HUE[i], [2.2, 1.9, 2.05][i] * (t === 5 ? 1.3 : 1), t === 5 ? 0.38 : 0.3, { float: true, n: 6, glow: 0.2, idle: 0.7, tw: 0 }); b.anchor('l' + i, 0, [1.25, 1.08, 1.17][i] * (t === 5 ? 1.3 : 1), 0); })), [[0.34, 0.5, 0.58][i] + (t === 5 ? 0.12 : 0), 0, 0]), [0, LEAN[i], 0])); }));
      if (t < 5) b.at([0, yc + 0.42, 0], () => b.drop(5, () => b.part('ringA', [0, 0, 0], () => goldRing(b, 0.74, 0.03, 3, SUN), [0.1, 0, 0.06])));
    }, undefined, K);
    if (t === 5) noon(b); else b.light = { anchor: 'eye', color: SUN.lamp, intensity: 8, radius: 7, night: 0.5 };
    return (r, f, fx) => {
      breathe(r, f); gilt(r, f); gauge(r, f); const d = droop(f), h = f.ramp, P = r.j('prism'), F = r.j('frame'); P.ry = f.spin * 0.7 + f.heat * 2; P.y = 0.08 * Math.sin(f.t * 1.2) - 0.5 * d + 0.12 * h; P.rz = 0.14 * d; F.ry = 0.3 * Math.sin(f.t * 0.3 + f.seed); const who = share(r, f, F.ry); r.j('ringA').ry = -f.spin * 0.5; r.j('ringA').y = -0.4 * d;
      for (let i = 0; i < 3; i++) { const c = r.j('c' + i), on1 = +who.includes(i) * h; c.rx = 0.06 * Math.sin(f.t * 0.9 + i * 2.1) + 0.5 * d - 0.1 * on1; c.y = 0.05 * Math.sin(f.t * 1.3 + i * 2.1) - f.ant * 0.12 + 0.1 * on1; c.s = 1 + 0.08 * on1; }
      beacon(r, f, fx, 'eye', SUN, 2.1); if (on(r, f, fx)) { const q = 1 - f.dis; r.at('eye', _a); for (let i = 0; i < 3; i++) { r.at('l' + i, _b); fx.ribbon(RB.RAINBOW, _a, _b, null, 0.03, 0.15 + 0.1 * h, SUN.c, (0.5 + 0.4 * h) * q, i); } }
      beams(r, f, fx, 0.17, (i) => 'l' + (who[i] ?? i % 3)); if (t === 5) { for (const i of [1, 2]) r.j('q' + i).rx = 0.05 * Math.sin(f.t * 0.8 + i * 2) + 0.2 * clamp01(sunrise(r, f, fx, 0.95, 2.1, 0.75)); }
    };
  }
  // ---- Sun Mirror: the needle goes on up past the dish, which hangs on one side of it and turns round it
  const y0 = foot(b, v, R, SUN, { steps: true }), H = 2.55, top = y0 + H, ym = top + 0.72;
  b.at([0, 0, 0], () => {
    b.drop(1, () => { needle(b, y0, H, 0.54, 0.34, [0, 3]); b.at([0, y0, 0.46], () => gate(b, R, SUN, t, { w: 0.56, h: 1.1, d: 0.38 })); if (t === 5) for (const i of [1, 2]) side(b, i, 0.54, y0 + 0.2, 0.08, () => vein(b, SUN, 0.02, 0.02, 0, 0, H * 0.7, i)); });
    b.drop(2, () => b.at([0, 0, -0.14], () => ramp(b, 0.38, y0 + 1.1, t === 5 ? 1.14 : 1.36, 0.54), [0, Math.PI + 0.12, 0])); b.drop(3, () => point(b, 0.3, 0.16, 2.35, top + 0.05));
    b.at([0, ym, 0], () => b.drop(4, () => b.part('turret', [0, 0, 0], () => {
      b.facets(R.hi, 8, [[0.4, -0.2, 0.5], [0.5, -0.16, 0.5], [0.5, 0.12, 0.5], [0.4, 0.16, 0.5]]); b.facets(GOLD, 8, [[0.5, 0, 0.5], [0.535, 0.01, 0.5], [0.5, 0.05, 0.5]], 0, -0.05, 0); b.at([0, -0.02, 0.62], () => b.box(R.mid, 0.26, 0.26, 0.5, 0, -0.13, 0, { b: 0.04 }));
      glaze(b, { lo: R.glaze, k: 0.5 }, () => b.box(R.mid, 0.3, 0.3, 0.62, 0, -0.17, -0.62, { b: 0.04 })); b.at([0, 0, -1.0], () => { b.facets(R.lo, 6, [[0.01, -0.34, 0.5], [0.3, -0.16, 0.5], [0.3, 0.18, 0.5], [0.01, 0.34, 0.5]]); });
      b.part('dish', [0, 0, 0.86], () => dish(b, t === 5 ? 1.08 : 1.16, t === 5));
    })));
  }, undefined, K);
  if (t === 5) noon(b); else b.light = { anchor: 'eye', color: SUN.lamp, intensity: 8, radius: 7, night: 0.5 };
  return (r, f, fx) => {
    breathe(r, f); gilt(r, f); gauge(r, f); const d = droop(f), h = f.ramp, D = r.j('dish'), e = clamp01(Math.max(f.ant, f.nt ? f.ramp * 3 + 0.3 : 0)); r.j('turret').ry = f.aim + (f.nt ? 0 : 0.22 * Math.sin(f.t * 0.35 + f.seed)) + f.dis * wob(f.t, 1.5) * 0.3; D.rx = -0.62 * (1 - e) + (0.34 - f.pitch) * e + 0.9 * d + 0.03 * Math.sin(f.t * 0.9); r.j('petals').rz = f.spin * 0.12 + f.heat * 0.8; r.j('focus').s = 1 + 0.25 * h + 0.05 * Math.sin(f.t * 2.3) - 0.5 * f.dis;
    beacon(r, f, fx, 'eye', SUN, 2.2); beams(r, f, fx, 0.55, () => 'eye', true); glint(r, f, fx, 'gl', 0.5, 2.4, WHITE); if (t === 5) sunrise(r, f, fx, 1.2, 2.0, 0);
  };
};

/** a broken end of a four-sided stone, half width r: teeth of uneven height round a core that still glows. `up` 1 = they stand up, -1 = they hang down */
function stump(b: Make, r: number, h: number, y: number, up: 1 | -1): void {
  b.at([0, y, 0], () => { glaze(b, { lo: R.glaze, hi: '#fff4cc', k: 0.2, kh: 0.5 }, () => { for (const [x, z, q, w] of [[-0.55, 0.52, 1, 0.9], [0.5, 0.56, 0.5, 1], [0.55, -0.5, 0.85, 0.9], [-0.5, -0.55, 0.45, 1], [0, 0.66, 0.3, 0.8]] as const) b.at([x * r, -0.05, z * r], () => b.facets(R.hi, 4, [[r * 0.66 * w, 0, 0.5], [r * 0.54 * w, h * q * 0.8, 0.5], [r * 0.1, h * q * 1.15, 0.6]], 0, 0, 0, 0.1)); }); b.facets(lit(SUN.mid, 0.45, 0.8), 4, [[r * 0.9, -0.04, 0.5], [r * 0.5, h * 0.3, 0.5], [0.01, h * 0.42, 0.5]]); }, up < 0 ? [Math.PI, 0, 0] : undefined);
}
/** where the three crystals of the crown lean: back, right, left. The front stays open, so that one sees the prism */
const LEAN = [Math.PI, 1.75, -1.75];
/** each target gets the crystal that leans toward it, and nobody gets two: then the beams never cross */
function share(r: Rig, f: Frame, yaw: number): number[] { const o: number[] = [], p = r.root.position, y0 = r.root.rotation.y + yaw; for (let i = 0; i < Math.min(3, f.nt, f.targets.length); i++) { const t = f.targets[i], a = Math.atan2(t.x - p.x, t.z - p.z); let best = -1, q = -9; for (let k = 0; k < 3; k++) { const c = Math.cos(a - y0 - LEAN[k]); if (!o.includes(k) && c > q) { q = c; best = k; } } o.push(best); } return o; }
/** a bracket of the crown, seen from its side: short, straight, leaning as the crystal over it. +X outward */
const arm = (g: number): V2[] => [[0.06, -0.3 - g], [0.4, -0.12 - g], [0.66 + g, 0.2], [0.66 + g, 0.34 + g], [0.5 - g, 0.38 + g], [0.06, 0.16 + g]];
/** the cloth of this tower */
const SAFFRON = CLOTH.gold;
/** the great mirror: a hollow dish of polished petals that looks toward +Z, deep orange in the middle and pale at the rim, two glints lying across it that stand still while the petals turn, blades round the rim, and the lens it gathers the light in */
function dish(b: Make, r: number, awake = false): void {
  const A = metal('#ffedb4', 0.95), B = metal('#ffc04a', 0.9), P: [number, number][] = [[0, 0], [0.42, 0.05], [0.78, 0.2], [1, 0.38]], depth = (q: number): number => { for (let i = 1; i < 4; i++) if (q <= P[i][0]) { const t = (q - P[i - 1][0]) / (P[i][0] - P[i - 1][0]); return P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t; } return 0.38; };
  glaze(b, { lo: '#8a3a2c', k: 0.5, dir: [0, 0, 1] }, () => b.at([0, 0, -0.03], () => b.lathe(R.mid, [[0, -0.12], [r * 0.44, -0.08], [r * 0.82, 0.12], [r + 0.05, 0.36]], 0, 0, 0, { seg: 20 }), [Math.PI / 2, 0, 0]));
  b.part('petals', [0, 0, 0], () => glaze(b, { lo: SUN.deep, hi: '#fffdf0', k: 1, kh: 0.35, dir: [0, 0, 1], pow: 0.62 }, () => b.at([0, 0, 0], () => b.lathe(A, P.map(([x, y]) => [x * r, y] as V2).reverse(), 0, 0, 0, { seg: 32, S2: (u) => (Math.floor(u * 16) % 2 ? A : B), edge: false }), [Math.PI / 2, 0, 0])));
  const v = b.vary; b.vary = 0; for (const [s0, s1, e] of [[0.2, 0.42, 0.88], [0.5, 0.58, 0.8]] as const) b.sheet(lit('#ffffff', 0.3, 0.7), 1, 8, (u, w) => { const s = s0 + (s1 - s0) * u, m = Math.sqrt(Math.max(0, e * e - s * s)), q = (w * 2 - 1) * m, x = (-s + q) * 0.7071, y = (s + q) * 0.7071; return [x * r, y * r, depth(Math.hypot(x, y)) + 0.022]; }, { edge: false, two: true }); b.vary = v;
  b.at([0, 0, 0.38], () => b.at([0, 0, 0], () => b.torus(GOLD, r + 0.02, 0.045, 0, 0, 0, { seg: 30 }), [Math.PI / 2, 0, 0])); b.at([0, 0, 0.33], () => rays(b, r + 0.02, awake ? 14 : 16, awake ? 0.84 : 0.36, awake ? 0.42 : 0.28));
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + Math.PI; b.rod(GOLD, 0.03, [Math.sin(a) * r * 0.94, Math.cos(a) * r * 0.94, 0.34], [Math.sin(a) * 0.2, Math.cos(a) * 0.2, 0.92], { seg: 5 }); }
  if (awake) b.part('star', [0, 0, 0.8], () => { sunBall(b, 0.46, 0); flames(b, 0.46); b.anchor('star', 0, 0, 0); }); else b.part('focus', [0, 0, 0.96], () => { sunLens(b, 0.27, 0.16); b.at([0, 0, 0], () => b.torus(GOLD, 0.28, 0.03, 0, 0, 0, { seg: 14 }), [Math.PI / 2, 0, 0]); }); b.anchor('eye', 0, 0, 1.05); b.anchor('gl', -r * 0.6, r * 0.55, 0.34);
}
// ------------------------------------------------------------------ awake: noon
/** what every awakened tower has: the wide ring and the torn-off stones. The second sun itself is part of the crown or of the dish */
function noon(b: Make): void { b.at([0, 1.9, 0], () => b.part('waist', [0, 0, 0], () => goldRing(b, 1.85, 0.032, 6, SUN, GOLD, 0.05), [0.16, 0, 0.1])); skystones(b, R, 'aw', 5, 1.9, 1.6, 0.24, SUN); b.light = { anchor: 'star', color: SUN.lamp, intensity: 7, radius: 9, night: 0.7 }; }
/** High Noon: 1.2 s in which the sun draws itself together, then it leaves its place, `lift` u up, and grows by `big`; five seconds of midday, then it comes home. Returns how far it is up, 0..1 */
function sunrise(r: Rig, f: Frame, fx: TowerFx | null, big: number, lift: number, tilt: number): number {
  awakenAnim(r, f, fx, SUN); const a = actOf(f), g = a < 1.2 ? ease(a / 1.2) : 0, up = a >= 1.2 && a < 7.2 ? back((a - 1.2) / 0.35, 2.4) * (1 - ease((a - 6.2) / 0.9)) : 0, S = r.j('star'); S.rx = -tilt; S.ry = 0; S.rz = -f.t * 0.3; S.s = (1 - 0.34 * g + big * up) * (1 + 0.03 * Math.sin(f.t * 2.2) + 0.03 * up * Math.sin(f.t * 17)) * (1 - 0.35 * f.dis); S.y = 0.05 * Math.sin(f.t * 1.1) - 0.3 * droop(f) + lift * up;
  if (!on(r, f, fx)) return up; r.at('star', _a); if (f.night > 0.05) halo(fx, _a, 2.6, SUN.c, 0.5 * f.night * (1 - f.dis)); if (a > 7.2) return up; if (g > 0) for (let i = 0; i < 12; i++) { const u = (f.t * 1.6 + i / 12) % 1, q = i * 2.4, e = (1 - u) * 2.6; _b.set(_a.x + Math.sin(q) * e, _a.y + Math.cos(q * 1.7) * e * 0.5, _a.z + Math.cos(q) * e); _c.lerpVectors(_b, _a, 0.22); fx.ribbon(RB.THREAD, _b, _c, null, 0.01, 0.06 * u, SUN.c, g, i, 0); }
  if (up > 0) {
    halo(fx, _a, 5.2 * up, SUN.c, 0.6 * up, -1.4);
    // the corona: tongues of fire all round, long and short, as one sees it from above
    for (let i = 0; i < 14; i++) { const q = (i / 14) * TAU + f.t * 0.25, l = ([3.3, 2.1, 2.7, 1.9][i % 4]) * up * (1 + 0.06 * Math.sin(f.t * 9 + i * 2)); _b.set(_a.x + Math.sin(q) * 0.95 * up, _a.y, _a.z + Math.cos(q) * 0.95 * up); _c.set(_a.x + Math.sin(q + 0.12) * l, _a.y - 0.15, _a.z + Math.cos(q + 0.12) * l); fx.ribbon(RB.THREAD, _b, _c, null, i % 2 ? 0.22 : 0.36, 0.01, i % 2 ? HEAT : SUN.c, 0.95 * up, i * 0.3, 0); }
    const o = r.root.position, u = clamp01((a - 1.2) / 0.5); if (u < 1) { _b.set(o.x, o.y + 0.1, o.z); fx.sprite(Q.RING, _b, 1.5 + 9 * u, SUN.c, 1 - u, 0, 0, 0.25 * (1 - u)); } for (let i = 0; i < f.nt; i++) { const t = f.targets[i]; if (!t) break; ray(fx, true, _a, t, 0.34, 0.26, SUN.c, 1, i * 0.37); scorch(fx, t, 1.25, f, i); }
  } return up;
}
