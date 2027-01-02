/**
 * Thunder Spire (`leyden`): a thin stem of rain-washed stone that carries hoops of copper, each smaller than the one below, and a crystal that hangs in the middle of them. The hoops are the silhouette: seen from above, a cone of rings that turn. Nothing else on the board is made of copper.
 * 1 a stub with a tuning fork and one hoop · 2 a gate, a coil wound round the mast, two hoops, a lightning rod on its left shoulder · 3 a house whose roof has opened in four like a flower, three hoops that float, the crystal between them
 * 4a Stormcaller: a tall mast, five hoops and a small dark cloud that lives on top · 4b Ring of Thunder: broad and low, a wheel lying flat with eight rods that point outward
 * 5a the cloud has grown into a whole thunderhead, as wide as the plot, flat on top like an anvil, and strokes of lightning stand under it; it rains a little · 5b every rod of the wheel carries a stroke that stands still, a crown as wide as the tower, and three small clouds run round the waist. Neither has a crown of gold: the storm is the crown.
 * The roof shuts when it is jammed. The rods of 4b spark the more the longer nobody has come: `ramp`.
 */
import * as THREE from 'three';
import type { Make, V3 } from '../make';
import { cloth, hot, metal, paint, type Surf } from '../paint';
import { Q, R as RB, type TowerFx } from '../fx';
import type { Build, Frame, Rig } from '../rig';
import { hex, mixc, sd, ss, type SdfPrim } from '../../pests/sculpt';
import { TAU, back, boing, clamp01, droop, ease, kick } from './common';
import { COL, _a, _b, _c, on } from './play';
import { AWAKE, GOLD, LIGHT, ROOF, archWindow, beacon, branchOf, breathe, buttress, crystal, face, foot, gate, glaze, lit, out, prism, sculpt, shaft, skystones, skystonesAnim, slab, streamer, tierOf, vein, type Light, type Quarry } from './masonry';

const C = { ...LIGHT.storm, c: new THREE.Color('#9a6cff'), pale: new THREE.Color('#eedfff'), pale2: '#c3a2ff' }, /** a shade more violet than the element itself: in the evening plain storm turns into the blue of the Hearth */ /** the heart: the same light, nearer to white, so that the top of the tower is its brightest spot */ BOLT: Light = { ...C, deep: '#8a70ff', mid: '#cdc2ff', tip: '#f6efff' };
/** stone that has been rained on for a thousand years: pearl grey, deep violet toward the ground */
const RAIN: Quarry = { hi: paint('#f6f3f4'), mid: paint('#d9d5de'), lo: paint('#a29db6'), dark: paint('#3a3466'), foot: paint('#87839d'), foot2: paint('#757190'), glaze: '#413c8c' };
/** copper, and what the weather makes of it */
const COPPER = metal('#d9693c', 0.78), PATINA = '#5fd0ae', CABLE = paint('#a24a34', 0.2), ROYAL = cloth('#3550dc', 0.5), HEM = cloth('#ff9a5c', 0.5);
/** what the view tells an awakened one beside the usual (contracts.md B9): `waking` 1 → 0 while it winds up. `acted` = seconds since the act landed; if nobody says, it is counted from the moment `waking` runs out */
export type Act = Frame & { waking?: number; acted?: number };
/** 0 → 1 while the great act winds up */
export const wound = (f: Act): number => (f.waking && f.waking > 0 ? ease(1 - f.waking) : 0);
const acts = new WeakMap<Rig, { w: number; a: number }>();
/** seconds since the great act landed. Ask once a frame */
export function landed(r: Rig, f: Act): number { let s = acts.get(r); if (!s) { s = { w: 0, a: 99 }; acts.set(r, s); } const w = f.waking ?? 0; if (s.w > 0 && w <= 0) s.a = 0; else s.a += f.dt; s.w = w; return f.acted ?? s.a; }

/** a light in the dark air without an edge: many thin layers whose steps never fall together. a = how strong all of them are at the heart */
const HALO = [1, 0.86, 0.73, 0.61, 0.5, 0.4, 0.31, 0.22];
export function halo(fx: TowerFx, p: V, size: number, c: Light, a: number, lift = -0.4): void { if (a > 0.01) HALO.forEach((k, i) => fx.sprite(Q.GLOW, p, size * k, i > 5 ? c.pale : c.c, a * (0.1 + 0.03 * i), 0, 0, lift + i * 0.015)); }
type V = { x: number; y: number; z: number };
/** what every awakened one has round its foot: torn-off stones and the real light. The crown is its own affair */
export function wake(b: Make, c: Light, R: Quarry, n: number, r: number, y: number, star: string): void { skystones(b, R, 'aw', n, r, y, 0.27, c); b.light = { anchor: star, color: c.lamp, intensity: 6, radius: 8, night: 0.7 }; }
/** … and how it lives: the stones drift, a few round motes climb, a soft light at `star` in the dark. No stars, no rings */
export function wakeAnim(r: Rig, f: Frame, fx: TowerFx | null, c: Light, n: number, star: string, size = 2.2): void { skystonesAnim(r, f, 'aw', n, 0.1); if (!on(r, f, fx)) return; const o = r.root.position, a = 1 - f.dis; r.at(star, _a); halo(fx, _a, size, c, (0.9 * f.night + 0.3 * wound(f)) * a, -1.1); for (let i = 0; i < 5; i++) { const q = f.t * 0.2 + i / 5 + f.seed, u = q % 1, g = i * 2.4 + Math.floor(q) * 1.7, e = 1.5 - u * 0.4; _b.set(o.x + Math.sin(g + u) * e, o.y + 0.2 + u * r.d.height * 0.6, o.z + Math.cos(g + u) * e); fx.sprite(Q.MOTE, _b, 0.07 * Math.sin(u * Math.PI), i % 2 ? c.pale : c.c, a, 0, 0, 0.2); } }

// ------------------------------------------------------------------ parts
/** hoop of copper lying flat round the origin; part of it has gone green. `balls` = knobs it can spark from */
function hoop(b: Make, r: number, w = 0.085, balls = 0): void {
  glaze(b, { lo: PATINA, k: 0.9, dir: [0.9, 0.1, 0.45], pow: 0.34 }, () => { b.lathe(COPPER, [[r - w, -w * 0.62], [r + w * 0.7, -w * 0.62], [r + w, 0], [r + w * 0.7, w * 0.62], [r - w, w * 0.62], [r - w, -w * 0.62]], 0, 0, 0, { seg: r > 1.2 ? 22 : r > 0.8 ? 19 : 15 }); });
  for (let i = 0; i < balls; i++) { const a = (i / balls) * TAU + 0.4; const k = w * 1.5; b.lathe(COPPER, [[0, -k], [k * 0.82, -k * 0.58], [k, 0], [k * 0.82, k * 0.58], [0, k]], Math.sin(a) * (r + w * 0.4), w * 0.2, Math.cos(a) * (r + w * 0.4), { seg: 7 }); }
}
/** hoops on joints h0… from below; [radius, height, width, knobs]. With `spoke` they are held, without they float */
function hoops(b: Make, L: readonly (readonly [number, number, number, number])[], spoke = 0): void { L.forEach(([r, y, w, n], i) => b.at([0, y, 0], () => b.part('h' + i, [0, 0, 0], () => { hoop(b, r, w, n); if (spoke) for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU + i; b.stick(COPPER, 0.07, [Math.sin(a) * spoke, -0.1, Math.cos(a) * spoke], [Math.sin(a) * (r - 0.03), 0, Math.cos(a) * (r - 0.03)], { d: 0.06, edge: false }); } }))); }
/** collar where stone ends and copper begins */
const collar = (b: Make, r: number, y: number, h = 0.16): void => { b.facets(COPPER, 8, [[r, 0, 0.5], [r * 1.16, h * 0.35, 0.5], [r * 1.16, h * 0.75, 0.5], [r * 0.9, h, 0.5]], 0, y, 0); };
/** mast of stone with copper wound round it, from y up */
function wound_(b: Make, y: number, h: number, r0: number, r1: number, turns: number): void { glaze(b, { lo: RAIN.glaze, hi: '#fff4dc', k: 0.4, kh: 0.2 }, () => b.facets(RAIN.mid, 6, [[r0, 0], [r1, h]], 0, y, 0)); if (turns) b.coil(COPPER, (t) => r0 + (r1 - r0) * t + 0.02, 0.045, turns, h * 0.86, 0, y + h * 0.07, 0, { seg: 8 }); }
/** lightning rod on a shoulder of its own, stands on y 0: stone pier, three plates of glazed clay, a knob. Anchor `rod` */
function rod(b: Make, h: number, w = 0.2): void {
  const p = h * 0.56; glaze(b, { lo: RAIN.glaze, k: 0.66 }, () => { b.box(RAIN.foot, w * 2.1, 0.3, w * 2.1, 0, -0.08, 0, { b: 0.04, taper: 0.9 }); b.box(RAIN.mid, w * 1.5, p - 0.2, w * 1.5, 0, 0.2, 0, { b: 0.035, taper: 0.8 }); }); b.box(RAIN.hi, w * 1.62, 0.09, w * 1.62, 0, p - 0.02, 0, { b: 0.025 });
  b.rod(COPPER, 0.05, [0, p, 0], [0, h, 0], { seg: 6 }); for (let i = 0; i < 3; i++) b.lathe(ROOF.royal, [[0.04, 0], [0.19 - i * 0.03, 0.02], [0.19 - i * 0.03, 0.06], [0.05, 0.13]], 0, p + 0.1 + i * 0.15, 0, { seg: 9 }); b.ball(COPPER, 0.14, 0, h + 0.06, 0, { seg: 9 }); b.anchor('rod', 0, h + 0.1, 0);
}
/** cable that sags from a to e */
const cable = (b: Make, a: V3, e: V3, sag = 0.3): void => { const P: V3[] = []; for (let i = 0; i <= 6; i++) { const t = i / 6; P.push([a[0] + (e[0] - a[0]) * t, a[1] + (e[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (e[2] - a[2]) * t]); } b.tube(CABLE, 0.04, P, { raw: true, seg: 5 }); };
/** the crystal on its joint `ball`, middle at the origin */
const heart = (b: Make, h: number, r: number): void => { b.part('ball', [0, 0, 0], () => { crystal(b, BOLT, h, r, { float: true, glow: 0.36, idle: 0.82 }); b.anchor('ball', 0, h * 0.1, 0); b.anchor('muzzle', 0, h * 0.5, 0); }); };
/** two boards of a roof with eight sides, hinged at the eaves: q = which quarter. The hinge is the joint r0…r3, the boards lean to the middle when it is shut */
function petal(b: Make, q: number, r: number, h: number): void {
  const a = ((q + 0.5) / 4) * TAU, ap = r * Math.cos(Math.PI / 8), w = 2 * r * Math.sin(Math.PI / 8), l = Math.hypot(h, ap), lean = Math.atan(ap / h); // the middle of a quarter lies on a corner between two walls
  b.at([Math.sin(a) * r * 0.98, 0, Math.cos(a) * r * 0.98], () => b.part('r' + q, [0, 0, 0], () => b.at([0, 0, -r * 0.98], () => { for (const s of [1, -1]) out(b, [Math.sin((s * TAU) / 16) * ap, 0, Math.cos((s * TAU) / 16) * ap], (s * TAU) / 16, -lean, () => {
    glaze(b, { lo: '#2a1f96', hi: '#8fb6ff', k: 0.5, kh: 0.5 }, () => b.ext(ROOF.royal, [[-w / 2, 0], [w / 2, 0], [w * 0.46, l * 0.4], [s > 0 ? w * 0.16 : w * 0.3, l * 0.84], [s > 0 ? -w * 0.5 : w * 0.5, l * 1.06], [s > 0 ? -w * 0.3 : -w * 0.16, l * 0.84], [-w * 0.46, l * 0.4]], 0.085, { b: 0.025 })); b.box(COPPER, w * 1.06, 0.09, 0.13, 0, -0.045, 0.01, { b: 0.02 }); }); })), [0, a, 0]);
}
/** a small thundercloud, flat below, heaped above, slate on top and deep violet with a light in it underneath. About 1.8 k wide, its flat side at the origin. `anvil` = the grown one: a second storey that spreads out again, flat on top */
function cloud(b: Make, k: number, cell = 0.1, anvil = false): void {
  const H = anvil ? 1.16 : 0.74, top = hex('#a7a0d2'), mid = hex('#4a4189'), low = hex('#2a1e62'), glow = hex('#7c62ff'), skin = { col: (p: { x: number; y: number; z: number }) => { const y = p.y / k; return mixc(mixc(mixc(glow, low, ss(-0.02, 0.1, y)), mid, ss(0.1, anvil ? 0.5 : 0.36, y)), top, ss(anvil ? 0.72 : 0.4, H, y)); } };
  const E = (x: number, y: number, z: number, a: number, h: number, c: number): SdfPrim => ({ d: sd.ell([x * k, y * k, z * k], [a * k, h * k, c * k]), k: 0.03 * k, skin }), P: SdfPrim[] = [];
  if (anvil) P.push(E(0, 0.17, 0, 0.6, 0.18, 0.5), E(-0.5, 0.17, 0.06, 0.32, 0.17, 0.3), E(0.54, 0.16, -0.02, 0.3, 0.15, 0.28), E(-0.24, 0.16, 0.36, 0.26, 0.15, 0.18), E(0.26, 0.15, 0.36, 0.22, 0.14, 0.16), E(0.02, 0.17, -0.36, 0.36, 0.17, 0.2), E(-0.26, 0.42, 0.08, 0.34, 0.26, 0.32), E(0.28, 0.46, 0.02, 0.34, 0.28, 0.32), E(0.02, 0.66, 0.04, 0.38, 0.28, 0.34), E(0.3, 0.82, 0.1, 0.28, 0.2, 0.28), E(-0.22, 0.8, 0.02, 0.28, 0.2, 0.28), E(0.08, 0.96, 0, 0.56, 0.17, 0.42), E(0.62, 0.97, -0.02, 0.32, 0.12, 0.26), E(-0.48, 0.93, 0.04, 0.3, 0.14, 0.28), E(-0.12, 1.07, 0.02, 0.27, 0.17, 0.26), E(0.3, 1.05, 0.12, 0.22, 0.14, 0.2));
  else P.push(E(0, 0.18, 0, 0.62, 0.18, 0.46), E(-0.52, 0.18, 0.08, 0.34, 0.19, 0.3), E(0.56, 0.16, -0.04, 0.3, 0.16, 0.28), E(0.1, 0.44, -0.06, 0.34, 0.36, 0.34), E(-0.3, 0.38, 0.04, 0.27, 0.27, 0.28), E(0.42, 0.32, 0.1, 0.23, 0.22, 0.23), E(0.02, 0.18, 0.36, 0.3, 0.17, 0.19), E(-0.34, 0.17, 0.3, 0.2, 0.15, 0.17), E(0.34, 0.16, 0.3, 0.19, 0.14, 0.15), E(-0.08, 0.2, -0.36, 0.36, 0.2, 0.2), E(0.16, 0.36, 0.24, 0.17, 0.17, 0.14));
  sculpt(b, (s) => { s.sdf(P, cell, [[-1.0 * k, -0.06 * k, -0.68 * k], [1.0 * k, (H + 0.14) * k, 0.66 * k]]); }, 1, hot('#ffffff', 0.22, 0.06));
}
/** a stroke of lightning cut from light, l long, hanging down (-1) or standing (1), w wide. It tapers to a point; the forked one has a twig */
const STROKE: readonly [number, number][] = [[-0.16, 0], [0.2, 0], [0.02, 0.34], [0.24, 0.38], [0.0, 0.68], [0.15, 0.71], [-0.12, 1], [-0.05, 0.78], [-0.2, 0.75], [-0.04, 0.46], [-0.26, 0.42]];
function stroke(b: Make, l: number, w: number, up = 1, S: Surf = lit(C.pale2, 0.42, 0.85)): void { b.ext(S, STROKE.map(([x, y]) => [x * w * up, y * l * up] as [number, number]), 0.09, { b: 0.015, edge: false }); }

// ------------------------------------------------------------------ life
/** hoops breathe: they sink while it draws breath, spring up one after the other when it lets go, and lie askew when it is stuck */
function animHoops(r: Rig, f: Frame, n: number, k = 1): void {
  const d = droop(f), w = wound(f); for (let i = 0; i < n; i++) { const h = r.j('h' + i), s = f.shot - 0.02 - i * 0.035, q = (i + 1) / n; h.ry = f.spin * (0.5 + i * 0.16) * (i % 2 ? -1 : 1); h.rx = (0.05 + 0.02 * i) * Math.sin(f.t * 0.8 + i * 1.9) * k + d * 0.16 * (i % 2 ? 1 : -1); h.rz = 0.05 * Math.cos(f.t * 0.7 + i * 1.3) * k + d * 0.13; h.y = k * 0.03 * Math.sin(f.t * 1.3 + i) - (f.ant * 0.13 + w * 0.2) * q - d * 0.24 * q * k + (s > 0 && s < 1 ? 0.3 * Math.sin(Math.min(1, s / 0.1) * 1.57) * boing(Math.max(0, s - 0.1), 7, 2.6) : 0) * (0.6 + 0.5 * q); h.s = 1 - 0.05 * (f.ant + w) + 0.1 * kick(s, 0.05, 0.12); }
}
/** the crystal: hangs, turns, shakes before it strikes */
function animHeart(r: Rig, f: Frame, k = 1): void { const c = r.j('ball'), d = droop(f), w = wound(f), a = Math.max(f.ant, w); c.ry = f.spin * 0.8; c.y = k * (0.06 * Math.sin(f.t * 1.5) - d * 0.3) + 0.14 * kick(f.shot, 0.04, 0.2); c.s = 1 + 0.16 * kick(f.shot, 0.03, 0.16) - 0.06 * a; c.x = a * 0.03 * Math.sin(f.t * 61); c.z = a * 0.03 * Math.cos(f.t * 53); c.rz = d * 0.25; }
/** four boards of the roof; 0 = shut, 1 = as open as it stands, more when it strikes, shut when it is stuck */
function animRoof(r: Rig, f: Frame, open: number): void { for (let i = 0; i < 4; i++) { const q = r.j('r' + i), s = f.shot - 0.01 - i * 0.012; q.rx = (open * (1 - clamp01(f.dis * 1.15)) + 0.03 * Math.sin(f.t * 1.1 + i * 1.6)) * (1 - 0.3 * Math.max(f.ant, wound(f))) + (s > 0 && s < 1.2 ? 0.5 * boing(s, 6, 3) * Math.min(1, s / 0.03) : 0); } }
/** sparks that jump between the knobs of the copper now and then, all of them together when it strikes */
function crackle(r: Rig, f: Frame, fx: TowerFx | null, tips: readonly string[], k: number): void {
  if (!on(r, f, fx)) return; const w = 1 - f.dis, ch = clamp01(f.shot / Math.max(0.3, f.period)), hit = f.shot < 0.17 ? 1 - f.shot / 0.17 : 0, a = Math.max(f.ant, wound(f)); r.at('ball', _a);
  if (hit > 0) { halo(fx, _a, 1.15 * k * (1.2 - 0.3 * hit), C, 1.3 * hit * w, 0.2); for (let i = 0; i < 7; i++) { const q = i * 0.898 + f.seed * 2, l = (0.7 + 1.0 * (1 - hit)) * k; _b.set(_a.x + Math.sin(q) * l, _a.y + (i % 2 ? 0.35 : -0.15) * l, _a.z + Math.cos(q) * l); fx.ribbon(RB.ARC, _a, _b, null, 0.075 * k, 0.012, i % 2 ? C.pale : C.c, w, i * 0.31, 0.2 * k); } }
  tips.forEach((n, i) => { const tk = Math.floor(f.t * 8 + i * 1.7 + f.seed * 3), h = Math.abs(Math.sin(tk * 127.1 + i * 31.7) * 43758.5) % 1; if (h > 0.1 + 0.16 * ch + 0.7 * a && hit <= 0) return; r.at(n, _b); fx.ribbon(RB.ARC, _a, _b, null, 0.042 * k, 0.03 * k, i % 2 ? C.pale : C.c, w, i * 0.27 + f.seed, 0.15 * k); fx.sprite(Q.MOTE, _b, 0.085 * k, C.pale, w, 0, 0, 0.2); });
  if (a > 0.03) for (let i = 0; i < 6; i++) { const q = i * 1.05 + f.t * 6, u = (f.t * 2.6 + i / 6) % 1, d = (1 - u) * 1.3 * k; _b.set(_a.x + Math.sin(q) * d, _a.y + Math.cos(q * 1.3) * d * 0.5, _a.z + Math.cos(q) * d); fx.sprite(Q.MOTE, _b, 0.075 * k * Math.min(1, a * 2), i % 2 ? C.c : COL.white, w, 0, 0, 0.2); }
}
function wind(r: Rig, f: Frame, name = 'pen0', k = 1): void { const p = r.j(name); p.ry = 0.25 * Math.sin(f.t * 0.9 + k) + kick(f.shot, 0.03, 0.2) * 0.3; p.rz = 0.05 - droop(f) * 1.0 + 0.07 * Math.sin(f.t * 2.1 + k); }
/** the cloud: drifts on its tether, swells and sinks before the great act, flickers when it strikes. Lights from within through the heat of the tower */
function animCloud(r: Rig, f: Act, k: number): number { const c = r.j('cloud'), d = droop(f), w = wound(f), a = landed(r, f), blow = a < 2.2 ? Math.pow(Math.max(0, Math.sin(a * 25.13 + 0.5)), 4) * (1 - a / 2.6) : 0; c.x = 0.07 * k * Math.sin(f.t * 0.6); c.z = 0.05 * k * Math.cos(f.t * 0.47); c.y = 0.05 * k * Math.sin(f.t * 0.9) - d * 0.22 * k - w * 0.3; c.s = (1 - 0.16 * f.dis) * (1 + 0.22 * w + 0.06 * blow + 0.05 * kick(f.shot, 0.03, 0.2)); c.sy = 1 + 0.03 * Math.sin(f.t * 1.4) - 0.1 * f.ant; r.data.heat = Math.max(r.data.heat * 0.08, blow * 0.7, w * 0.6) * (1 - f.dis); flicker(r, f, 'fl', k > 1 ? 5 : 2, Math.max(w, blow, f.ant * 0.6), 0.92 * clamp01(f.night * 1.3)); return a; }
/** strokes of lightning made of light: each there for a blink of its own, all of them when `all` = 1. `rest` = how much of them always stands */
function flicker(r: Rig, f: Frame, name: string, n: number, all: number, rest: number): void { for (let i = 0; i < n; i++) { const tk = Math.floor(f.t * 9 + i * 3.7), h = Math.abs(Math.sin(tk * 78.2 + i * 41.3 + f.seed) * 43758.5) % 1, hit = f.shot < 0.16, go = hit || h < 0.1 + 0.8 * all; r.j(name + i).s = Math.max(0.001, (go ? 1.06 + 0.1 * h : rest) * (1 - f.dis)); } }
/** the great act: eight bolts within two seconds, one after the other, down to `targets`: from the belly of the cloud, or (`from`) each from a rod of its own. Where one lands it runs out over the ground like roots, and the grass stays alight for a moment */
function bolts(r: Rig, f: Frame, fx: TowerFx | null, a: number, from?: readonly string[]): void {
  if (!on(r, f, fx) || a >= 2.5 || !f.nt) return; for (let i = Math.max(0, Math.floor(a * 4) - 2); i <= Math.min(7, Math.floor(a * 4)); i++) {
    const s = a - i * 0.25, g = f.targets[i % f.nt], k = clamp01(1 - s / 0.2) * (1 - f.dis), e = clamp01(1 - s / 0.5) * (1 - f.dis); if (from) r.at(from[(i * 3) % from.length], _a); else { r.at('rain', _a); _a.x += 0.8 * Math.sin(i * 2.4); _a.z += 0.4 * Math.cos(i * 2.4); }
    if (k > 0) { if (from) { _c.set((_a.x + g.x) / 2, Math.max(_a.y, g.y) + 1.6, (_a.z + g.z) / 2); } const c = from ? _c : null; fx.ribbon(RB.ARC, _a, g, c, 0.24, 0.12, C.c, k, i * 0.37 + 0.1, 0.55); fx.ribbon(RB.ARC, _a, g, c, 0.07, 0.04, C.pale, k, i * 0.53 + 0.3, 0.95); halo(fx, _a, 1.1, C, 0.9 * k, 0.2); }
    if (e > 0) { for (let j = 0; j < 6; j++) { const q = j * 1.05 + i * 1.7, l = (0.8 + 0.5 * ((j * 0.618) % 1)) * (1.5 - 0.5 * e); _b.set(g.x + Math.sin(q) * l, g.y - 0.3, g.z + Math.cos(q) * l); _d.set(g.x, g.y - 0.25, g.z); fx.ribbon(RB.ARC, _d, _b, null, 0.11 * e, 0.01, j % 2 ? C.pale : C.c, e, q, 0.22); } for (let j = 0; j < 4; j++) { const q = j * 1.6 + i, u = s * 2.2; _b.set(g.x + Math.sin(q) * u * 0.9, g.y + u * 1.5 - u * u * 1.7, g.z + Math.cos(q) * u * 0.9); fx.sprite(Q.MOTE, _b, 0.09 * e, C.pale, e, 0, 0, 0.2); } }
  }
}
const _d = new THREE.Vector3();
/** a little rain under it, w wide, from y down */
function rain(r: Rig, f: Frame, fx: TowerFx | null, n: number, y: number, w: number, l: number): void { if (!on(r, f, fx)) return; const o = r.root.position; for (let i = 0; i < n; i++) { const q = f.t * 1.35 + i * 0.618, u = q % 1, g = i * 2.4 + Math.floor(q) * 1.9, e = w * Math.sqrt(((i * 0.37 + Math.floor(q) * 0.21) % 1)); _b.set(o.x + Math.sin(g) * e, o.y + y - u * l, o.z + Math.cos(g) * e * 0.7); _c.copy(_b); _c.y -= 0.34; _c.x += 0.05; fx.ribbon(RB.THREAD, _b, _c, null, 0.022, 0.012, C.pale, 0.75 * Math.sin(u * Math.PI) * (1 - f.dis), i); } }

export const leyden: Build = (b, v) => {
  const t = tierOf(v), br = branchOf(v), R = RAIN;
  if (t === 1) {
    const y0 = foot(b, v, R, C, { marks: true, rock: 2.1 }), H = 1.06, top = y0 + H; b.drop(1, () => { shaft(b, R, { y: y0, h: H, r0: 0.68, r1: 0.38, skip: [0, 1, 7] }); face(b, 0.57, 0, y0 + 0.4, () => archWindow(b, 0.25, 0.46, C, R.hi), 0.22); });
    b.drop(2, () => { collar(b, 0.38, top); // a tuning fork: two straight prongs that end in knobs, one longer than the other
      for (const [s, h] of [[1, 0.98], [-1, 1.34]] as const) { b.stick(COPPER, 0.13, [s * 0.12, top + 0.08, 0], [s * 0.46, top + 0.4, 0]); b.stick(COPPER, 0.11, [s * 0.46, top + 0.34, 0], [s * 0.46, top + h, 0]); b.ball(COPPER, 0.155, s * 0.46, top + h + 0.05, 0, { seg: 9 }); b.anchor(s > 0 ? 'k0' : 'k1', s * 0.46, top + h + 0.06, 0); } });
    b.drop(3, () => hoops(b, [[0.74, top + 0.3, 0.085, 3]], 0.36)); b.drop(4, () => b.at([0, top + 0.84, 0], () => heart(b, 0.96, 0.19))); b.light = { anchor: 'ball', color: C.lamp, intensity: 3, radius: 5, night: 1 };
    return (r, f, fx) => { breathe(r, f); animHoops(r, f, 1, 0.5); r.j('h0').rx *= 0.3; animHeart(r, f, 0.7); crackle(r, f, fx, ['k0', 'k1'], 0.8); beacon(r, f, fx, 'ball', C, 1.2); };
  }
  if (t === 2) {
    const y0 = foot(b, v, R, C, { steps: true }), H = 1.66, top = y0 + H, m = 1.1; b.drop(1, () => { shaft(b, R, { y: y0, h: H, r0: 0.8, r1: 0.46, skip: [0, 1, 7] }); face(b, 0.8, 0, y0, () => gate(b, R, C, t)); });
    b.drop(2, () => { collar(b, 0.46, top, 0.2); wound_(b, top + 0.16, m, 0.25, 0.15, 7); }); b.drop(3, () => hoops(b, [[0.92, top + 0.42, 0.1, 4], [0.6, top + 0.94, 0.085, 3]], 0.2)); b.drop(4, () => b.at([0, top + m + 0.56, 0], () => heart(b, 1.0, 0.2)));
    b.drop(3, () => { b.at([-1.08, 0, 0.12], () => rod(b, 1.95)); cable(b, [-1.06, 2.0, 0.1], [-0.46, top + 0.1, 0.04], 0.24); b.at([-1.08, 1.72, 0.12], () => b.part('pen0', [0, 0, 0], () => streamer(b, ROYAL, -1.05, 0.4, HEM))); });
    b.part('spark', [0, 0, 0], () => b.ball(lit(C.tip, 0.5, 0.9), 0.11, 0, 0, 0, { seg: 8 })); b.anchor('k0', 0.9, top + 0.42, 0.2); b.anchor('k1', -0.2, top + 0.94, 0.58); b.light = { anchor: 'ball', color: C.lamp, intensity: 4, radius: 5, night: 1 };
    const Y = [top + 0.42, top + 0.94, top + m + 0.5]; return (r, f, fx) => {
      breathe(r, f); animHoops(r, f, 2, 0.35); animHeart(r, f, 0.7); wind(r, f); crackle(r, f, fx, ['rod', 'k0', 'k1'], 0.9); beacon(r, f, fx, 'ball', C, 1.6);
      // a ball of light climbs from hoop to hoop while it loads, and is in the crystal when it strikes
      const u = f.shot < f.period + 0.5 ? clamp01(f.shot / f.period) : (f.t * 0.35) % 1, q = u * 2, i = Math.min(1, Math.floor(q)), e = ease(q - i), s = r.j('spark'), rad = [0.92, 0.6, 0.02], a = f.spin * 2.2, d = rad[i] + (rad[i + 1] - rad[i]) * e; s.x = Math.sin(a) * d; s.z = Math.cos(a) * d; s.y = Y[i] + (Y[i + 1] - Y[i]) * e + 0.06; s.s = (1 - f.dis) * Math.min(1, u * 9) * (1 - 0.8 * clamp01((u - 0.93) * 14)) + 0.001;
    };
  }
  if (t === 3) {
    const y0 = foot(b, v, R, C, { steps: true }), H = 1.68, top = y0 + H, yr = top + 0.66; b.drop(1, () => { shaft(b, R, { y: y0, h: H, r0: 0.82, r1: 0.6, skip: [0, 1, 7] }); face(b, 0.82, 0, y0, () => gate(b, R, C, t)); });
    b.drop(2, () => { glaze(b, { lo: R.glaze, k: 0.4 }, () => b.facets(R.lo, 8, [[0.58, 0, 0.5], [0.78, 0.2, 0.5]], 0, top - 0.16, 0)); slab(b, R.hi, 8, 0.82, 0.1, top + 0.02); glaze(b, { lo: R.glaze, k: 0.25 }, () => prism(b, R.mid, 8, 0.7, 0.7, 0.62, top + 0.08)); for (const i of [0, 1, 7, 2, 6]) face(b, 0.7, i, top + 0.16, () => archWindow(b, 0.24, 0.42, C, R.hi, false)); b.lathe(lit(C.deep, 0.2, 0.7), [[0, 0], [0.62, 0]], 0, yr + 0.02, 0, { seg: 8, edge: false }); });
    b.at([0, yr, 0], () => b.drop(3, () => { for (let q = 0; q < 4; q++) petal(b, q, 0.86, 0.82); })); b.drop(4, () => hoops(b, [[1.26, yr + 0.3, 0.1, 4], [0.94, yr + 1.16, 0.09, 4], [0.6, yr + 1.66, 0.08, 3]])); b.drop(5, () => b.at([0, yr + 1.16, 0], () => heart(b, 1.7, 0.3)));
    b.drop(3, () => { b.at([-1.14, 0, 0.1], () => rod(b, 2.7, 0.22)); cable(b, [-1.12, 2.74, 0.08], [-0.72, top + 0.56, 0.04], 0.34); b.at([-1.14, 2.3, 0.1], () => b.part('pen0', [0, 0, 0], () => streamer(b, ROYAL, -1.3, 0.46, HEM))); });
    b.anchor('k0', 1.24, yr + 0.3, 0.3); b.anchor('k1', -0.4, yr + 1.16, 0.84); b.anchor('k2', 0.3, yr + 1.66, 0.5); b.light = { anchor: 'ball', color: C.lamp, intensity: 7, radius: 6, night: 0.7 };
    return (r, f, fx) => { breathe(r, f); animHoops(r, f, 3); animHeart(r, f); animRoof(r, f, 0.82); wind(r, f); crackle(r, f, fx, ['rod', 'k0', 'k1', 'k2'], 1); beacon(r, f, fx, 'ball', C, 1.9); };
  }
  const K = t === 5 ? AWAKE : 1;
  if (br === 1) { // ---- Stormcaller
    const y0 = foot(b, v, R, C, { steps: true }), H = 1.86, top = y0 + H, W = t === 5, m = W ? 1.7 : 1.96, yc = top + m + 0.34; b.at([0, 0, 0], () => {
      b.drop(1, () => { shaft(b, R, { y: y0, h: H, r0: 0.82, r1: 0.46, skip: [0, 1, 7], bands: 1 }); face(b, 0.82, 0, y0, () => gate(b, R, C, t)); for (const i of [3, 5]) b.at([Math.sin((i / 8) * TAU) * 0.74, y0, Math.cos((i / 8) * TAU) * 0.74], () => buttress(b, R, 0.28, H * 0.78, 0.36), [0, (i / 8) * TAU, 0]); if (W) for (const i of [1, 6, 7]) vein(b, C, 0.82, 0.46, i, y0 + 0.2, H * 0.78, i); });
      b.drop(2, () => { collar(b, 0.46, top, 0.2); wound_(b, top + 0.16, m - 0.2, 0.27, 0.12, 10); }); b.drop(3, () => hoops(b, W ? [[1.2, top + 0.34, 0.12, 5], [0.92, top + 0.86, 0.1, 4], [0.64, top + 1.34, 0.085, 3]] : [[1.3, top + 0.3, 0.11, 5], [1.08, top + 0.72, 0.1, 4], [0.86, top + 1.12, 0.09, 4], [0.65, top + 1.5, 0.08, 3], [0.46, top + 1.84, 0.07, 3]])); b.drop(4, () => b.at([0, yc - 0.3, 0], () => heart(b, 0.9, 0.2)));
      b.drop(5, () => b.at([0, yc, 0], () => b.part('cloud', [0, 0, 0], () => { b.anchor('rain', 0, 0.05, 0); const k = W ? 1.72 : 1.2; cloud(b, k, W ? 0.16 : 0.115, W);
        for (const [i, [x, y, z, l, q]] of (W ? [[-0.5, 0.42, 0.4, 0.66, 0.5], [0.4, 0.62, 0.34, 0.8, -0.3], [-0.06, 1.0, 0.36, 0.5, 0.2], [0.84, 0.3, 0.16, 0.5, -0.9], [-0.72, 0.4, 0.2, 0.46, 1.1]] : [[-0.3, 0.44, 0.38, 0.56, 0.4], [0.36, 0.42, 0.33, 0.5, -0.4]]).entries()) b.at([x * k, y * k, z * k], () => b.part('fl' + i, [0, 0, 0], () => stroke(b, l, 0.42, -1)), [-0.3, -q * 0.6, q * 0.5]);
        if (W) for (const [i, [a, l, r]] of [[0.62, 1.7, 1.2], [-0.8, 1.35, 1.26], [2.3, 1.3, 1.1], [-2.4, 1.6, 1.1]].entries()) b.at([Math.sin(a) * r, 0.1, Math.cos(a) * r * 0.66], () => b.part('bo' + i, [0, 0, 0], () => stroke(b, l, 0.72, -1)), [0, a * 0.3, a > 0 ? 0.14 : -0.14]); })));
      b.drop(3, () => { b.at([-1.16, 0, 0.1], () => rod(b, 2.5, 0.22)); cable(b, [-1.14, 2.5, 0.08], [-0.46, top + 0.1, 0.04], 0.3); b.at([-1.16, 2.1, 0.1], () => b.part('pen0', [0, 0, 0], () => streamer(b, ROYAL, -1.3, 0.46, HEM))); });
    }, undefined, K); [[1.28, 0.3, 0.3], [-0.5, 0.72, 0.95], [0.3, 1.12, 0.8], [-0.6, 1.5, 0.2]].forEach(([x, y, z], i) => b.anchor('k' + i, x * K, (top + y) * K, z * K));
    if (W) wake(b, C, R, 3, 1.72, 1.2, 'rain'); else b.light = { anchor: 'ball', color: C.lamp, intensity: 7, radius: 7, night: 0.7 };
    return (r, f, fx) => { breathe(r, f, 0.5); animHoops(r, f, W ? 3 : 5); animHeart(r, f, 0.6); const a = animCloud(r, f, W ? 1.5 : 1); wind(r, f); crackle(r, f, fx, ['rod', 'k0', 'k1', 'k2', 'k3'], 1.1); if (W) { flicker(r, f, 'bo', 4, Math.max(wound(f), a < 2 ? 0.8 : 0), 0.9); bolts(r, f, fx, a); rain(r, f, fx, 11, yc * K + 0.05, 1.25, 2.6); wakeAnim(r, f, fx, C, 3, 'rain', 2.6); } else { beacon(r, f, fx, 'ball', C, 1.5); if (on(r, f, fx)) { r.at('rain', _a); _a.y += 0.3; halo(fx, _a, 1.7, C, 0.6 * f.night * (1 - f.dis), -0.9); } } };
  }
  // ---- Ring of Thunder
  const y0 = foot(b, v, R, C, { steps: true }), H = 1.86, top = y0 + H, yw = top + 1.16, N = 8; b.at([0, 0, 0], () => {
    b.drop(1, () => { shaft(b, R, { y: y0, h: H, r0: 0.88, r1: 0.7, skip: [0, 1, 2, 7], bands: 1 }); face(b, 0.88, 0, y0, () => gate(b, R, C, t)); face(b, 0.8, 7, y0 + 1.0, () => archWindow(b, 0.27, 0.52, C, R.hi), 0.1); for (const i of [2, 3, 5, 6]) b.at([Math.sin((i / 8) * TAU) * 0.8, y0, Math.cos((i / 8) * TAU) * 0.8], () => buttress(b, R, 0.28, H * 0.86, 0.34), [0, (i / 8) * TAU, 0]); if (t === 5) for (const i of [1, 4, 7]) vein(b, C, 0.88, 0.7, i, y0 + 0.2, H * 0.78, i); });
    b.drop(2, () => { glaze(b, { lo: R.glaze, k: 0.4 }, () => b.facets(R.lo, 8, [[0.68, 0, 0.5], [1.0, 0.28, 0.5]], 0, top - 0.12, 0)); slab(b, R.hi, 8, 1.06, 0.12, top + 0.14, 0.04); b.facets(GOLD, 8, [[1.06, 0, 0.5], [1.085, 0.015, 0.5], [1.06, 0.045, 0.5]], 0, top + 0.18, 0);
      glaze(b, { lo: '#2a1f96', hi: '#8fb6ff', k: 0.5, kh: 0.5 }, () => b.facets(ROOF.royal, 8, [[1.0, 0, 0.5], [0.72, 0.2, 0.5], [0.42, 0.52, 0.5], [0.27, 0.74, 0.5]], 0, top + 0.26, 0)); b.facets(COPPER, 8, [[1.0, -0.03, 0.5], [1.05, 0, 0.5], [1.0, 0.08, 0.5]], 0, top + 0.26, 0); collar(b, 0.27, top + 0.96, 0.14); });
    b.drop(4, () => b.at([0, yw + 0.5, 0], () => heart(b, t === 5 ? 2.5 : 1.9, t === 5 ? 0.46 : 0.36)));
    b.drop(3, () => b.at([0, yw, 0], () => b.part('wheel', [0, 0, 0], () => { hoop(b, 1.16, 0.13, 0); b.at([0, 0.06, 0], () => b.part('h0', [0, 0, 0], () => hoop(b, 0.74, 0.08, 4)));
      for (let i = 0; i < N; i++) { const a = ((i + 0.5) / N) * TAU, big = i % 2 === 0, l = big ? 0.62 : 0.44; out(b, [Math.sin(a) * 1.16, 0, Math.cos(a) * 1.16], a, 0, () => b.part('p' + i, [0, 0, 0], () => b.at([0, 0, 0], () => { b.facets(COPPER, 6, [[0.13, -0.16], [0.13, 0.1], [0.07, 0.16], [0.06, l]]); b.lathe(ROOF.royal, [[0.06, 0], [0.17, 0.02], [0.17, 0.07], [0.06, 0.12]], 0, 0.2, 0, { seg: 9 }); if (big) b.lathe(ROOF.royal, [[0.06, 0], [0.14, 0.02], [0.14, 0.07], [0.06, 0.12]], 0, 0.37, 0, { seg: 9 }); b.ball(COPPER, big ? 0.16 : 0.13, 0, l + 0.06, 0, { seg: 9 }); b.anchor('k' + i, 0, l + 0.2, 0); }, [1.28, 0, 0])));
        if (t === 5) out(b, [Math.sin(a) * (1.16 + l * 0.9), 0.3, Math.cos(a) * (1.16 + l * 0.9)], a, big ? 0.16 : 0.1, () => b.part('bo' + i, [0, 0, 0], () => stroke(b, big ? 2.0 : 1.15, big ? 0.66 : 0.46))); } }, [0.07, 0, 0.05])));
    b.drop(5, () => b.at([-0.94, top + 0.24, 0.3], () => { b.rod(COPPER, 0.04, [0, 0, 0], [0, 0.5, 0], { seg: 5 }); b.at([0, 0.46, 0], () => b.part('pen0', [0, 0, 0], () => streamer(b, ROYAL, -1.0, 0.36, HEM))); }));
    if (t === 5) b.at([0, top - 0.62, 0], () => b.part('ring', [0, 0, 0], () => { for (const [i, [a, k]] of [[0.9, 0.62], [3.0, 0.5], [-1.2, 0.42]].entries()) b.at([Math.sin(a) * 1.2, 0, Math.cos(a) * 1.2], () => b.part('cl' + i, [0, 0, 0], () => cloud(b, k, 0.085)), [0, a, 0]); b.anchor('rain', 0, 0, 0); }));
  }, undefined, K);
  if (t === 5) wake(b, C, R, 3, 1.72, 1.0, 'ball'); else b.light = { anchor: 'ball', color: C.lamp, intensity: 7, radius: 7, night: 0.7 };
  const tips = Array.from({ length: N }, (_, i) => 'k' + i);
  return (r, f, fx) => {
    breathe(r, f, 0.5); animHoops(r, f, 1); animHeart(r, f); const a = landed(r, f); wind(r, f); const w = r.j('wheel'), d = droop(f), sv = f.tower ? 0.6 * f.ramp * f.ramp : 0.35, g = wound(f); w.ry = f.spin * 0.22 + f.whirl * 0.5; w.y = 0.05 * Math.sin(f.t * 1.1) - d * 0.36 - 0.14 * Math.max(f.ant, g) + (f.shot < 1.2 ? 0.22 * boing(f.shot, 6, 2.6) * Math.min(1, f.shot / 0.04) : 0); w.rx = d * 0.16 + 0.03 * Math.sin(f.t * 0.7); w.rz = d * 0.1;
    for (let i = 0; i < N; i++) { const p = r.j('p' + i); p.rx = 0; p.s = 1 + 0.16 * kick(f.shot - (i % 2) * 0.03, 0.04, 0.14) - 0.06 * f.ant; p.rx = d * 0.3 - 0.12 * Math.max(f.ant, g); }
    crackle(r, f, fx, [], 1.2);
    if (on(r, f, fx)) { // what has been saved runs round the wheel from knob to knob, more of it the longer it has waited; then all of it at once
      const hit = f.shot < 0.2 ? 1 - f.shot / 0.2 : 0, go = Math.max(sv, f.ant, g); for (let i = 0; i < N; i++) { const tk = Math.floor(f.t * 9 + i * 0.37), h = Math.abs(Math.sin(tk * 91.7 + i * 17.3) * 43758.5) % 1; r.at(tips[i], _a); if (h < go * 0.8 || hit > 0) { r.at(tips[(i + 1) % N], _b); fx.ribbon(RB.ARC, _a, _b, null, 0.04, 0.04, i % 2 ? C.pale : C.c, 1 - f.dis, i * 0.3, 0.13); } if (go > 0.3) fx.sprite(Q.MOTE, _a, 0.06 * go + 0.1 * hit, C.pale, 1 - f.dis, 0, 0, 0.25); if (hit > 0) { const o = r.root.position; _b.set(_a.x + (_a.x - o.x) * 0.9 * (1.3 - hit), _a.y - 0.5 * (1.3 - hit), _a.z + (_a.z - o.z) * 0.9 * (1.3 - hit)); fx.ribbon(RB.ARC, _a, _b, null, 0.1, 0.02, C.c, 1, i * 0.7, 0.2); } }
      if (f.shot < 0.45) { const o = r.root.position, u = f.shot / 0.45, q = 1.5 + 3.6 * (1 - (1 - u) ** 2); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + f.seed, e = a + 0.6; _a.set(o.x + Math.sin(a) * q, o.y + 0.16, o.z + Math.cos(a) * q); _b.set(o.x + Math.sin(e) * q * 1.06, o.y + 0.16, o.z + Math.cos(e) * q * 1.06); fx.ribbon(RB.ARC, _a, _b, null, 0.1 * (1 - u) + 0.02, 0.02, i % 2 ? C.pale : C.c, 1 - u * u, i * 0.43, 0.3); } } }
    if (t < 5) { beacon(r, f, fx, 'ball', C, 2.0); return; } // the small clouds run round like dogs; the strokes stand, and when the act comes they leave their rods one after the other
    r.j('ring').ry = -f.spin * 0.24; for (let i = 0; i < 3; i++) { const q = r.j('cl' + i); q.y = 0.09 * Math.sin(f.t * 1.1 + i * 2.2) - d * 0.3 + 0.25 * g; q.sy = 1 + 0.05 * Math.sin(f.t * 1.7 + i); }
    flicker(r, f, 'bo', N, 0, 0.94); for (let i = 0; i < N; i++) { const q = r.j('bo' + i); q.ly = (0.9 + 0.12 * Math.sin(f.t * 3.1 + i * 2.4)) * (1 + 0.45 * g); q.ry = Math.floor(f.t * 7 + i * 0.4) % 2 ? 0.12 : -0.12; if (a < 2.6) for (let j = 0; j < 8; j++) if ((j * 3) % N === i) { const u = a - j * 0.25; if (u > 0) q.s *= clamp01((u - 0.9) * 1.6); } }
    bolts(r, f, fx, a, tips); rain(r, f, fx, 7, (top - 0.6) * K, 1.5, 1.4); wakeAnim(r, f, fx, C, 3, 'ball', 2.8);
  };
};
