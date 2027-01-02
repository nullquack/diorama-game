/**
 * Titan's Fist (`titan`): nobody built this one. Somebody very large sleeps under the island, and one arm of his has come up through the floor. The first builders laid a ring of stones round it, and a bracelet, and hoped for the best.
 * 1 a fist on a wrist, grass on the knuckles · 2 a forearm with a bracelet of carved stones, light in its cracks · 3 the whole arm in a crater of broken floor, stones that hang round the fist and fall with it
 * 4a Mountain King: a fist as wide as a house with a crown of rock on its knuckles · 4b Shock Waves: an open hand with rings of light in the palm, and the same rings in the ground · 5 awakened: half a face has come up beside the arm, one eye that is mostly shut, a birch on its nose.
 * He strikes forward, the same place every time, so nothing stands there: way-stones and fins are moved behind him. Joints: arm (elbow, under the floor) → hand → fg0-3, th · head → lid, birch.
 * The great act: `f.waking` 1 → 0 while he winds up, `f.woke` = seconds since the blow (see `deed`).
 */
import * as THREE from 'three';
import type { Make, V2, V3 } from '../make';
import { paint, type Surf } from '../paint';
import { Q, type TowerFx } from '../fx';
import type { Build, Frame, Rig } from '../rig';
import { TAU, boing, clamp01, droop, ease, kick } from './common';
import { COL, _a, _b, on } from './play';
import { AWAKE, GOLD, LIGHT, awakenAnim, beacon, boulder, branchOf, course, crystal, face, fin, glaze, goldRing, lit, marks, out, prism, rune, skystones, skystonesAnim, slab, tierOf, waystone, type Quarry } from './masonry';

const A = LIGHT.amber;
/** cold slate that has lain under a mountain: blue-green-grey, so that the honey in its cracks burns. Nobody else has it */
const G: Quarry = { hi: paint('#b6c9c4'), mid: paint('#869f9f'), lo: paint('#667e88'), dark: paint('#3a4a68'), foot: paint('#576b7c'), foot2: paint('#495b72'), glaze: '#24366a' };
const MOSS = [paint('#5f8a34'), paint('#6f9a3a'), paint('#86a848')], BARK = paint('#f6efe2'), LEAF = [paint('#a8c83e'), paint('#c6d84a'), paint('#8ab63a')], HONEY = lit('#ffb03a', 0.34, 0.5);

// ------------------------------------------------------------------ the great act
/** how far the wind-up of the great act has come (0..1), and seconds since its blow. The view feeds them (contracts.md B9); without it there is none */
export const deed = (f: Frame): { up: number; since: number; near: number } => { const q = f as Frame & { act?: number; waking?: number; woke?: number }; return { up: q.waking ? 1 - q.waking : 0, since: q.woke ?? 99, near: q.act ?? 0 }; };

// ------------------------------------------------------------------ smoke and dust of all three towers
const WARM = [new THREE.Color('#d8cfc4'), new THREE.Color('#a79fae')] as const, BIG = [1, 0.7, 0.84, 0.5, 0.6], WHERE = [0.2, 1.15, -0.95, 2.05, -1.8];
/** One low cloud, not a ring of balls: at most five puffs that lie over each other, no two alike, gone in .6 s. `s` = seconds since it was torn up, `yaw` = the way it is pushed, `k` = its size */
export function cloud(fx: TowerFx, x: number, y: number, z: number, yaw: number, s: number, k: number, n = 5, rise = 0.3): void { const u = s / 0.6; if (u < 0 || u >= 1) return; const e = 1 - (1 - u) ** 3; for (let i = 0; i < n; i++) { const a = yaw + WHERE[i], d = (0.3 + 0.75 * e) * k * (i ? 1 : 0.6); _b.set(x + Math.sin(a) * d, y + (0.1 + rise * e * (i % 2 ? 1 : 0.6)) * k, z + Math.cos(a) * d); fx.sprite(Q.PUFF, _b, (0.5 + 0.34 * e) * BIG[i] * k, WARM[+(i > 2)], 0.55 * (1 - u) ** 0.8, i * 0.17, a + u * 0.6, 0.05 + i * 0.01); } }

// ------------------------------------------------------------------ stone that grew
/** side view (x = forward, y = up) hewn `w` wide */
const hew = (b: Make, S: Surf, p: V2[], w: number, x = 0, bev = 0.045): void => { b.at([x, 0, 0], () => b.ext(S, p, w, { b: bev }), [0, -Math.PI / 2, 0]); };
/** a cushion of moss with a few blades in it */
function moss(b: Make, x: number, y: number, z: number, r: number, h = 0.09, n = 3, k = 1): void { b.facets(MOSS[1], 7, [[r * 0.94, -h * 0.9], [r, 0], [r * 0.66, h * 0.8], [0.01, h]], x, y, z, 0.2); blades(b, x, y + h * 0.5, z, n, r * 0.35, k); }
/** blades of grass that the wind takes hold of */
function blades(b: Make, x: number, y: number, z: number, n: number, r: number, k = 1): void { const g = b.rng; for (let i = 0; i < Math.ceil(n / 2); i++) { const a = i * 2.4 + g.next() * 1.5, l = (0.22 + 0.2 * g.next()) * k, e = 0.13 * k; b.at([x + Math.sin(a) * r, y, z + Math.cos(a) * r], () => b.sheet(MOSS[(i + 1) % 3], 1, 3, (u, v) => [(u - 0.5) * 0.17 * k * (1 - v * v), v * l, e * v * v], { fl: (_u, v) => v * v * 0.35, len: [0.1, l] }), [0.12, a, 0]); } }
/** light in a crack: through the points, thick in the middle */
const crack = (b: Make, p: V3[], r = 0.032, S: Surf = HONEY): void => { b.tube(S, (t) => r * (0.3 + 1.1 * Math.sin(Math.PI * Math.min(0.96, t * 0.9 + 0.08))), p, { raw: true, seg: 4, edge: false }); };
/** the arm from the floor to the wrist: a seven-sided shaft with muscle in it, plates of stone that have slid over each other, and cracks between them */
function forearm(b: Make, h: number, r0: number, r1: number, o: { cracks?: number; plates?: number } = {}): void {
  const R = (t: number): number => r0 + (r1 - r0) * t + Math.sin(Math.min(1, t * 1.5) * Math.PI) * 0.1 * r0; glaze(b, { lo: G.glaze, hi: '#eef6ee', k: 0.66, kh: 0.14, pow: 0.7 }, () => { b.facets(G.mid, 7, [[R(0), -0.5, 0.5], [R(0.1), h * 0.1, 0.5], [R(0.4), h * 0.4, 0.46], [R(0.72), h * 0.72, 0.5], [R(1), h, 0.52]], 0, 0, 0, 0.07);
    const P: [number, number, number, number, number][] = [[0.5, 0.1, 0.62, 0.52, 1], [2.1, 0.26, 0.66, 0.5, 0], [-0.75, 0.3, 0.58, 0.46, 0], [-2.0, 0.08, 0.6, 0.56, 1], [3.4, 0.4, 0.5, 0.44, 0]]; for (const [a, y, l, w, c] of P.slice(0, o.plates ?? 5)) { const q = R(y + l * 0.3) - 0.06; out(b, [Math.sin(a) * q, h * y, Math.cos(a) * q], a, -Math.atan((R(y) - R(Math.min(1, y + l))) / (h * l)) * 0.8, () => b.ext(c ? G.hi : G.lo, [[-w * 0.42, 0], [w * 0.3, 0.03], [w * 0.5, h * l * 0.3], [w * 0.44, h * l * 0.82], [w * 0.1, h * l], [-w * 0.36, h * l * 0.9], [-w * 0.52, h * l * 0.45]], 0.16, { b: 0.05 })); } });
  const C: [number, number, number][] = [[-0.12, 0.06, 0.8], [1.35, 0.1, 0.7], [-1.35, 0.05, 0.66], [2.75, 0.1, 0.72]]; for (const [a, y, l] of C.slice(0, o.cracks ?? 0)) { const p: V3[] = []; for (let i = 0; i <= 6; i++) { const t = y + (l * i) / 6, e = a + (i % 2 ? 0.13 : -0.11), q = R(t) * 0.965 + 0.03; p.push([Math.sin(e) * q, h * t, Math.cos(e) * q]); } crack(b, p, 0.042); const m = p[3], e = a + 0.34, q = R(y + l * 0.68) * 0.965 + 0.02; crack(b, [m, [Math.sin(e) * q, h * (y + l * 0.68), Math.cos(e) * q]], 0.03); }
}
/** stones the first builders carved, strung round the wrist: letters on them, and from level 3 a thin line of gold */
function bracelet(b: Make, y: number, r: number, h: number, gold: boolean, n = 9): void {
  b.at([0, y, 0], () => { b.facets(G.dark, 9, [[r - 0.04, h * 0.12, 0], [r - 0.02, h * 0.88, 0]]); for (let i = 0; i < n; i++) { const a = (i / n) * TAU, w = ((r * TAU) / n) * 0.86; out(b, [Math.sin(a) * (r + 0.02), 0, Math.cos(a) * (r + 0.02)], a, 0.03 * ((i * 7) % 3) - 0.03, () => { b.ext(i % 3 === 1 ? G.mid : G.hi, [[-w / 2, 0.02], [w / 2, 0], [w * 0.52, h * 0.9], [w * 0.3, h], [-w * 0.34, h * 1.02], [-w / 2, h * 0.9]], 0.2, { b: 0.04 }); if (Math.cos(a) > -0.3) b.at([0, h * 0.5, 0.105], () => rune(b, HONEY, i * 2 + 1, h * 0.27, 0.36, 0.04)); }); }
    if (gold) for (const q of [-0.03, h + 0.02]) b.torus(GOLD, r + 0.045, 0.034, 0, q, 0, { seg: 18 }); });
}

// ------------------------------------------------------------------ hands. Origin = the wrist, +Y along the arm, +Z = where the fingers close and where he strikes; the thumb is on +X
/** outlines of a closed finger seen from the side */
const TOP: V2[] = [[-0.33, 0.62], [0.3, 0.6], [0.42, 0.72], [0.4, 0.88], [0.22, 1.0], [-0.2, 1.03], [-0.36, 0.9]], FRONT: V2[] = [[0.1, 0.24], [0.4, 0.21], [0.53, 0.32], [0.56, 0.56], [0.45, 0.7], [0.12, 0.68]], TUCK: V2[] = [[-0.1, 0.06], [0.28, 0.05], [0.39, 0.13], [0.34, 0.25], [-0.08, 0.3]];
/** how high each finger stands, the little one first: a hand is never a wall. `TIP` = the same over the whole width, for the moss */
const STAND = [0.7, 0.86, 1.0, 0.92], COAT: V2[] = [[-0.44, 0.74], [-0.38, 0.98], [-0.16, 1.1], [0.2, 1.08], [0.42, 0.95], [0.53, 0.74], [0.6, 0.5], [0.62, 0.3]];
/** one coat of moss over three knuckles: it follows them up and down, and hangs over the edge in uneven tongues */
function coat(b: Make, fw: number): void { const T = [0.5, 0.64, 0.56, 0.78, 0.6, 0.52, 0.7, 0.54, 0.6, 0.44], n = T.length - 1; glaze(b, { lo: '#56812f', hi: '#b2cb62', k: 0.35, kh: 0.6 }, () => { for (const o of [0.03, -0.045]) b.sheet(MOSS[1], n, 6, (u, v) => { const i = Math.min(n, Math.round(u * n)), x = (u * 2.96 - 1.98) * fw, e = Math.min(3, Math.max(0, x / fw + 1.5)), j = Math.min(2, Math.floor(e)), q = e - j, m = q * q * (3 - 2 * q), sy = STAND[j] + (STAND[j + 1] - STAND[j]) * m - 0.34 * Math.sin(Math.PI * q) ** 6, w = v * T[i] * 7, a = Math.min(6, Math.floor(w)), t = w - a, p = COAT[a], r = COAT[a + 1]; return [x, (p[1] + (r[1] - p[1]) * t) * sy + o * (1 - 0.6 * v), p[0] + (r[0] - p[0]) * t + o * 0.7 * v]; }, { two: true, len: [3 * fw, 1.4] }); }); }
/** a closed fist, about 1.3 wide, 1.05 high and 1.1 deep at k = 1, far wider than the wrist it sits on; `wide` stretches it. Four fingers of four heights with air between the knuckles, the thumb stands out at the side. It is turned a little, so that one never meets it flat. `grass` = it has a coat of moss */
function fist(b: Make, k: number, o: { wide?: number; grass?: boolean; cracks?: number; turn?: number } = {}): void {
  const W = (o.wide ?? 1) * 1.1, fw = 0.3 * W; b.at([0, 0, 0], () => {
    glaze(b, { lo: '#34496e', hi: '#fbfff4', k: 0.5, kh: 0.2, pow: 0.9 }, () => {
      hew(b, G.lo, [[-0.3, -0.16], [0.14, -0.16], [0.22, 0.16], [0.16, 0.56], [-0.3, 0.6], [-0.46, 0.42], [-0.42, 0.1]], 1.0 * W); b.at([0, 0, -0.44], () => b.ext(G.mid, [[-0.3 * W, -0.1], [0.3 * W, -0.1], [0.5 * W, 0.34], [0.52 * W, 0.66], [0.2 * W, 0.78], [-0.34 * W, 0.56], [-0.54 * W, 0.44], [-0.5 * W, 0.2]], 0.26, { b: 0.06 }), [-0.14, 0, 0]);
      for (let i = 0; i < 4; i++) { const x = (i - 1.5) * fw, dz = [-0.08, 0.02, 0.08, 0.04][i], q = fw - [0.1, 0.11, 0.12, 0.11][i] * (o.wide ? 1.2 : 1); b.at([x, 0.84, -0.24], () => b.part('fg' + i, [0, 0, 0], () => b.at([0, -0.84, 0.24 + dz], () => { hew(b, G.hi, TOP, q, 0, 0.06); hew(b, G.mid, FRONT, q * 1.03, 0, 0.05); hew(b, G.lo, TUCK, q); }, undefined, [1, STAND[i] * 1.04, 1]), [0, 0, (i - 1.5) * -0.12])); }
      b.at([0.5 * W, 0.2, 0.05], () => b.part('th', [0, 0, 0], () => b.at([-0.5 * W, -0.2, -0.05], () => { b.at([0, 0, 0.16], () => b.ext(G.mid, [[0.32 * W, -0.14], [0.66 * W, -0.06], [0.68 * W + 0.24, 0.2], [0.66 * W + 0.26, 0.44], [0.6 * W + 0.1, 0.56], [0.4 * W, 0.3]], 0.5, { b: 0.08 }), [0.08, 0, 0]); b.at([0, 0.02, 0.56], () => { b.ext(G.hi, [[0.26 * W, 0.04], [0.62 * W, 0.08], [0.66 * W + 0.17, 0.3], [0.6 * W + 0.06, 0.48], [0.3 * W, 0.42], [0.16 * W, 0.2]], 0.3, { b: 0.07 }); b.at([0, 0, 0.02], () => b.ext(G.hi, [[-0.16 * W, 0.14], [0.12 * W, 0.06], [0.2 * W, 0.22], [0.14 * W, 0.42], [-0.1 * W, 0.4], [-0.22 * W, 0.28]], 0.26, { b: 0.07 }), [0, -0.1, 0.05]); }); })));
    });
    if (o.cracks) { const w = o.cracks; for (const i of [0, 1, 2]) { const x = (i - 1) * fw, h = Math.min(STAND[i], STAND[i + 1]); crack(b, [[x, 0.84 * h, -0.34], [x + 0.01, 0.9 * h, 0.05], [x - 0.01, 0.8 * h, 0.34], [x, 0.56 * h, 0.44], [x + 0.01, 0.3 * h, 0.42]], w); } crack(b, [[-0.34 * W, 0.16, -0.57], [-0.1 * W, 0.3, -0.6], [-0.2 * W, 0.46, -0.62], [0.1 * W, 0.66, -0.63], [0.3 * W, 0.56, -0.62]], w); crack(b, [[-0.1 * W, 0.3, -0.6], [0.2 * W, 0.2, -0.59], [0.36 * W, 0.3, -0.58]], w * 0.8); }
    if (o.grass) { coat(b, fw); blades(b, 0.5 * fw, 1.04, -0.08, 2, 0.1, 0.6); blades(b, -0.5 * fw, 0.92, -0.1, 4, 0.14, 0.7); }
    b.anchor('lamp', 0, 0.75, 0.5);
  }, [0, -(o.turn ?? 0.4), 0.14], k);
}
/** an open hand that says stop: palm to the front, rings of light in it */
function palm(b: Make, k: number): void {
  b.at([0, 0, 0], () => {
    glaze(b, { lo: '#3c5278', hi: '#fbfff4', k: 0.46, kh: 0.3, pow: 0.9 }, () => {
      b.ext(G.lo, [[-0.36, -0.12], [0.38, -0.12], [0.5, 0.2], [0.55, 0.62], [0.5, 1.0], [0.2, 1.08], [-0.26, 1.06], [-0.52, 0.94], [-0.56, 0.5], [-0.46, 0.14]], 0.4, { b: 0.07 }); for (const [p, z] of [[[[-0.5, 0.2], [-0.3, 0.1], [-0.2, 0.36], [-0.3, 0.66], [-0.5, 0.62]], 0.2], [[[0.24, 0.0], [0.44, 0.1], [0.52, 0.46], [0.36, 0.6], [0.18, 0.3]], 0.22], [[[-0.48, 0.78], [0.46, 0.8], [0.44, 1.0], [0.0, 1.04], [-0.44, 0.96]], 0.19]] as [V2[], number][]) b.at([0, 0, z], () => b.ext(G.mid, p, 0.16, { b: 0.05 })); b.at([0.02, 0, -0.22], () => b.ext(G.mid, [[-0.44, 0.2], [0.4, 0.16], [0.46, 0.66], [0.3, 0.96], [-0.34, 0.94], [-0.5, 0.6]], 0.16, { b: 0.05 }));
      const F: [number, number, number, number, number][] = [[-0.41, 0.94, 0.27, 0.44, 0.36], [-0.14, 1.05, 0.09, 0.6, 0.44], [0.145, 1.06, -0.07, 0.64, 0.48], [0.42, 0.97, -0.24, 0.56, 0.42]]; // pinky first: x, y, lean, two lengths
      F.forEach(([x, y, a, l, m], i) => b.at([x, y - 0.06, 0], () => b.part('fg' + i, [0, 0, 0], () => { const w = i ? 0.265 : 0.23; b.ext(i % 2 ? G.hi : G.mid, [[-w * 0.44, 0], [w * 0.44, 0], [w * 0.52, l * 0.4], [w * 0.46, l], [-w * 0.46, l], [-w * 0.52, l * 0.5]], 0.27, { b: 0.05 }); b.at([0, l - 0.01, 0], () => b.part('tp' + i, [0, 0, 0], () => b.ext(i % 2 ? G.mid : G.hi, [[-w * 0.43, 0], [w * 0.43, 0], [w * 0.46, m * 0.55], [w * 0.28, m * 0.94], [-w * 0.24, m], [-w * 0.46, m * 0.6]], 0.24, { b: 0.05 })), [0.16, 0, 0]); }), [0, 0, a]));
      b.at([0.42, 0.18, 0.08], () => b.part('th', [0, 0, 0], () => { b.ext(G.mid, [[-0.15, -0.06], [0.14, -0.02], [0.17, 0.3], [0.13, 0.5], [-0.12, 0.5], [-0.17, 0.2]], 0.3, { b: 0.05 }); b.at([0, 0.48, 0], () => b.ext(G.hi, [[-0.12, 0], [0.12, 0], [0.13, 0.22], [0.05, 0.4], [-0.08, 0.38], [-0.14, 0.2]], 0.26, { b: 0.05 }), [0.1, 0, 0.3]); }), [0.14, 0, -0.92]);
    });
    b.anchor('lamp', -0.02, 0.56, 0.5); // the sign of the waves: three rings, drawn into the palm
    b.at([-0.02, 0.56, 0.295], () => b.at([0, 0, 0], () => { b.cyl(HONEY, 0.06, 0.05, 0.05, 0, 0, 0, { seg: 8, edge: false }); for (const [r, a] of [[0.16, 0.5], [0.285, 2.2]] as const) b.torus(HONEY, r, 0.032, 0, 0, 0, { seg: 16, a0: a, a1: a + 5.4 }); }, [Math.PI / 2, 0, 0]));
    crack(b, [[-0.18, 0.3, -0.31], [0.02, 0.52, -0.32], [-0.1, 0.7, -0.32], [0.08, 0.98, -0.3]], 0.04); moss(b, -0.44, 1.0, -0.16, 0.2, 0.09, 2); moss(b, 0.3, 1.02, -0.2, 0.22, 0.09, 3); moss(b, 0.52, 0.28, -0.1, 0.2, 0.09, 3);
  }, undefined, k);
}
/** the crown of the Mountain King: five peaks on a thin band of gold, grown out of the knuckles, and honey light between them */
function crown(b: Make, w: number, d: number, h: number): void {
  const P: [number, number, number][] = [[-1, 0.58, 0.3], [-0.52, 0.8, 0.38], [0.02, 1.1, 0.48], [0.54, 0.86, 0.4], [1, 0.56, 0.3]]; for (const [x, q, r] of P) b.at([x * w * 0.46, -0.12, -0.06 - Math.abs(x) * 0.08], () => glaze(b, { lo: '#48608a', hi: '#ffffff', k: 0.75, kh: 0.8, pow: 1.3 }, () => b.facets(G.hi, 5, [[r * 0.8, 0, 0.5], [r * 0.84, h * q * 0.2, 0.5], [r * 0.5, h * q * 0.62, 0.56], [0.014, h * q, 0.5]], 0, 0, 0, 0.16)), [0.06, 0, -x * 0.45]);
  for (const x of [-0.76, -0.25, 0.28, 0.78]) b.at([x * w * 0.48, -0.05, 0.22], () => crystal(b, A, h * 0.4, 0.13, { n: 5, glow: 0.22, idle: 0.75 }), [0.34, 0, -x * 0.4]); const p: V3[] = []; for (let i = 0; i <= 16; i++) { const a = 0.62 + (i / 16) * (TAU - 0.5); p.push([Math.sin(a) * w * 0.62, 0.0 + 0.03 * Math.cos(a * 2), Math.cos(a) * d * 0.9 - 0.04]); } b.tube(GOLD, 0.058, p, { n: 18, seg: 5 });
}

// ------------------------------------------------------------------ what he came up through
/** The ring the builders laid, and how it broke. The shape says the level as under every tower, but everything that stands up stands behind him */
function seat(b: Make, v: number): number {
  const t = tierOf(v), y = [0.24, 0.34, 0.4, 0.46, 0.46][t - 1], r = [1.0, 1.04, 1.08, 1.12, 1.12][t - 1];
  glaze(b, { lo: G.glaze, k: 0.6, from: -0.14, to: y + 0.1 }, () => { prism(b, G.foot2, 8, r * 0.95, r * 0.84, y + 0.1, -0.2); course(b, { ...G, hi: G.lo, mid: G.foot, lo: G.foot2 }, { r: r * 1.03, inner: r * 0.55, y: -0.2, h: 0.2 + y * 0.72, n: 9, open: t === 1 ? [[1.5, 2.6]] : [] }); if (t > 1) course(b, { ...G, hi: G.lo, mid: G.foot, lo: G.foot2 }, { r: r * 0.92, inner: r * 0.5, y: 0, h: y, n: 8, rough: 0.7 }); }); slab(b, G.dark, 8, r * 0.82, 0.05, y - 0.06, 0.02);
  // flags that were pushed up and out as he broke through: higher behind than in front, where the blow lands
  // No two alike: none where the blow lands, two that are missing, two that lie flat, and a great one on the side of the thumb
  const L = [0.46, 0.56, 0.74, 0.8, 0.8][t - 1]; for (const [i, a, m, flat] of [[0, 1.12, 1.5, 0], [1, 1.95, 0.8, 1], [2, 2.6, 1.05, 0], [3, -2.95, 1.25, 0], [4, -1.95, 0.9, 0], [5, -1.2, 0.85, 1]] as const) { if (t === 1 && i === 4) continue; const l = L * m, w = (0.46 + 0.06 * t) * (m > 1.3 ? 1.35 : 0.8 + 0.2 * m); out(b, [Math.sin(a) * (0.7 + 0.05 * t), y - 0.1, Math.cos(a) * (0.7 + 0.05 * t)], a, flat ? 1.5 : 0.74 + 0.1 * (i % 3), () => glaze(b, { lo: G.glaze, k: 0.6 }, () => b.ext(flat ? G.foot : m > 1.2 ? G.mid : G.lo, [[-w * 0.4, -0.1], [w * 0.42, -0.1], [w * 0.52, l * 0.5], [w * 0.24, l], [-w * 0.12, l * 0.84], [-w * 0.46, l * 0.94], [-w * 0.52, l * 0.4]], 0.17, { b: 0.05 }))); if (t > 1 && (i === 1 || i === 3)) moss(b, Math.sin(a) * 1.1, y + 0.02 + (flat ? 0 : l * 0.3), Math.cos(a) * 1.1, 0.18, 0.08, 2); }
  if (t === 1) for (const [a, q, s] of [[2.0, 1.02, 0.36], [1.55, 1.12, 0.22], [2.5, 1.1, 0.26]] as const) boulder(b, { ...G, mid: G.foot, lo: G.foot2 }, s, Math.sin(a) * q, 0, Math.cos(a) * q, 0.8);
  if (t > 2) for (const s of [1, -1]) b.at([Math.sin(s * 1.72) * 1.26, 0, Math.cos(1.72) * 1.26], () => waystone(b, G, A, t === 3 ? 0.72 : 0.86, 0.15, s > 0 ? 1 : 5), [0.05, s * 0.7, -s * 0.06]);
  if (t > 3) { b.facets(GOLD, 8, [[r * 0.9, 0, 0.5], [r * 0.91 + 0.018, 0.012, 0.5], [r * 0.91 + 0.016, 0.04, 0.5], [r * 0.89, 0.05, 0.5]], 0, y * 0.5, 0); for (const [i, a] of [[0, 2.2], [1, -2.2], [2, 2.84], [3, -2.84]]) out(b, [Math.sin(a) * 1.12, 0, Math.cos(a) * 1.12], a, 0.26, () => fin(b, G, A, t === 5 ? 1.16 : 1.04, i * 2 + 1)); }
  b.at([0, y * 0.5, r * 1.02], () => marks(b, G, A, t, 0.085), [-0.5, 0, 0]); return y;
}

// ------------------------------------------------------------------ the face
/** half a face that lies in the ground and looks up: a brow, a nose, one large eye, a cheek; the other half is still asleep under moss. Origin where it breaks the ground, +Z = the way it looks, +Y toward the hair. Joints lid, birch */
function visage(b: Make): void {
  glaze(b, { lo: '#34496e', hi: '#fbfff4', k: 0.5, kh: 0.2 }, () => {
    b.at([0, 0, 0], () => b.facets(G.mid, 9, [[0.96, -0.8, 0.5], [0.95, -0.2, 0.5], [0.8, 0.08, 0.5], [0.01, 0.14, 0.5]], 0, 0, 0, 0.08), [Math.PI / 2, 0, 0]);
    b.at([0.2, 0, 0.2], () => b.ext(G.hi, [[-0.5, 0.42], [-0.24, 0.32], [0.1, 0.4], [0.46, 0.34], [0.64, 0.24], [0.76, 0.42], [0.62, 0.66], [0.2, 0.78], [-0.3, 0.72], [-0.56, 0.62]], 0.56, { b: 0.09 }), [-0.12, 0, -0.04]); // the brow
    b.at([-0.3, 0, 0], () => { b.ext(G.mid, [[-0.17, 0.5], [0.17, 0.5], [0.25, -0.1], [0.2, -0.3], [-0.24, -0.3], [-0.25, -0.1]], 0.6, { b: 0.08 }); hew(b, G.hi, [[0.1, 0.5], [0.36, 0.46], [0.56, 0.04], [0.72, -0.28], [0.62, -0.5], [0.1, -0.54]], 0.34, 0, 0.08); for (const s of [1, -1]) b.at([s * 0.2, -0.38, 0.26], () => b.facets(G.mid, 6, [[0.01, -0.2], [0.19, -0.14], [0.22, 0.04], [0.14, 0.17], [0.01, 0.2]], 0, 0, 0, 0.1)); });
    b.at([0.42, -0.42, 0.14], () => b.ext(G.mid, [[-0.34, -0.3], [0.2, -0.32], [0.46, -0.04], [0.42, 0.16], [0.1, 0.22], [-0.3, 0.12]], 0.34, { b: 0.09 }), [0.12, 0.2, 0]); b.at([-0.7, -0.1, 0.06], () => b.ext(G.lo, [[-0.2, -0.5], [0.2, -0.54], [0.26, 0.2], [0.1, 0.5], [-0.24, 0.3]], 0.3, { b: 0.08 }), [0.1, -0.3, 0]);
  });
  // the eye: wide, honey-brown, with a round dark middle, and a heavy lid of stone that opens
  b.at([0.33, 0.06, 0.12], () => { b.ball(paint('#241c3c'), [0.37, 0.31, 0.13], 0, 0, 0, { seg: 12 }); b.ball(lit('#fff0c4', 0.14, 0.6), [0.32, 0.27, 0.19], 0, 0, 0.03, { seg: 14 }); b.ball(lit('#ffa01e', 0.3, 0.66), [0.19, 0.2, 0.08], -0.02, -0.02, 0.17, { seg: 12 }); b.ball(paint('#2a1230'), [0.085, 0.11, 0.05], -0.02, -0.02, 0.235, { seg: 8 }); b.ball(paint('#ffffff'), 0.04, 0.055, 0.07, 0.275, { seg: 6 });
    b.part('lid', [0, 0, 0], () => glaze(b, { lo: '#34496e', k: 0.3 }, () => b.at([0, 0, 0.02], () => b.ball(G.mid, [0.36, 0.32, 0.33], 0, 0, 0, { seg: 12, yr: [0.5, 1] })))); });
  for (const [x, y, r] of [[-0.72, 0.42, 0.28], [-0.42, 0.66, 0.26], [0.06, 0.82, 0.24], [0.56, 0.72, 0.24], [-0.86, 0.0, 0.2]] as const) b.at([x, y, 0.24], () => b.at([0, 0, 0], () => moss(b, 0, 0, 0, r, 0.14, 4, 1.25), [0.9, 0, 0])); crack(b, [[0.74, -0.1, 0.16], [0.56, -0.22, 0.34], [0.5, -0.36, 0.35], [0.3, -0.44, 0.36]], 0.036); crack(b, [[0.5, 0.62, 0.5], [0.42, 0.52, 0.52], [0.5, 0.44, 0.51], [0.4, 0.36, 0.46]], 0.034);
  // a birch has found room on his brow
  b.at([-0.42, 0.62, 0.36], () => b.at([0, 0, 0], () => { moss(b, 0, 0, 0, 0.16, 0.08, 2); b.part('birch', [0, 0, 0], () => { b.tube(BARK, (t) => 0.056 - 0.024 * t, [[0, -0.05, 0], [-0.03, 0.3, 0], [0.01, 0.58, 0], [-0.05, 0.86, 0]], { n: 5, seg: 6 }); for (const [y, a] of [[0.14, 0.2], [0.27, 5.9], [0.42, 0.4]]) b.at([-0.01, y, 0], () => b.box(paint('#3c3550'), 0.055, 0.024, 0.03, 0, 0, 0.044, { edge: false }), [0, a, 0]); glaze(b, { lo: '#4f8a34', hi: '#c6d466', k: 0.5, kh: 0.5 }, () => b.facets(LEAF[2], 7, [[0.01, -0.3], [0.32, -0.16], [0.4, 0.06], [0.27, 0.28], [0.01, 0.38]], -0.04, 0.96, 0, 0.16)); }); }, [0.45, 0, 0.1]));
}

// ------------------------------------------------------------------ how he moves
interface Arm { /** how far up he draws it, how deep it goes */ lift: number; sink: number; /** lean of the arm and bend of the wrist when it lands */ lean: number; bend: number; open?: boolean; /** which way he strikes, radians from the front; he turns toward the enemy by at most 40 degrees */ way?: number; coat?: boolean }
const bent = (f: Frame, w = 0): number => w + Math.max(w ? -0.35 : -0.7, Math.min(w ? 0.35 : 0.7, Math.atan2(Math.sin(f.aim - w), Math.cos(f.aim - w)))) * clamp01(1 - f.dis);
/** up with a breath, down like a mountain, still for a moment, and slowly back */
function strike(r: Rig, f: Frame, o: Arm): number {
  const D = deed(f), s = Math.min(f.shot, D.since), great = D.since < 3 && D.since <= f.shot, u = ease(Math.max(f.ant, D.up)) * (s < 0.1 ? 1 : 1), d = s < 0.085 ? (s / 0.085) ** 2 : s < 0.34 ? 1 : 1 - ease((s - 0.34) / (great ? 1.5 : 0.75)), sg = droop(f) * (1 - d), big = great || D.up > 0 ? 1.3 : 1, sh = s > 0.085 && s < 0.5 ? Math.sin(s * 90) * 0.03 * (0.5 - s) * 2 : 0;
  const a = r.j('arm'), h = r.j('hand'), breath = Math.sin(f.t * 0.9 + f.seed) * (1 - f.dis); const w = bent(f, o.way), W = r.root.userData as { way?: number }; if (d < 0.05 || W.way === undefined) W.way = W.way === undefined || !f.dt ? w : W.way + (w - W.way) * (1 - Math.exp(-f.dt * 7)); r.j('way').ry = W.way * (o.way ? Math.max(d, u * 0.6) : 1);
  a.y = o.lift * u * big * (1 - d) - o.sink * d + breath * 0.03 - sg * 0.5 + sh; a.rx = -0.16 * u * (1 - d) * big + o.lean * d + sg * 0.16; a.rz = 0.03 * Math.sin(f.t * 0.53 + f.seed) * (1 - d) + sg * 0.1; h.rx = -0.3 * u * (1 - d) * big + o.bend * d + sg * (o.open ? 0.9 : 0.6) + 0.025 * breath; h.rz = 0.03 * Math.sin(f.t * 0.7 + 1) * (1 - d); h.s = 1 + 0.05 * u * (1 - d) + 0.05 * kick(s - 0.085, 0.02, 0.1); h.ly = 1;
  // once in a while he drums with his fingers
  const q = (f.t * 0.16 + f.seed * 0.3) % 1, play = q < 0.22 && u < 0.05 && d < 0.05 ? 1 - f.dis : 0; for (let i = 0; i < 4; i++) { const e = Math.max(0, Math.sin(((q / 0.22) * 2.2 - (3 - i) * 0.17) * TAU)) * play * Math.sin((q / 0.22) * Math.PI), F = r.j('fg' + i), T = r.j('tp' + i); if (o.open) { F.rx = -0.14 * u + 0.1 * d + 0.3 * e + sg * 0.5 + 0.03 * Math.sin(f.t * 1.1 + i); T.rx = -0.1 * u + 0.5 * e - 0.12 * d + sg * 0.5; F.rz = (1.5 - i) * 0.05 * u; } else F.rx = -0.1 * e + 0.03 * u - sg * 0.06; } r.j('th').rx = o.open ? sg * 0.4 : -0.06 * Math.max(0, breath) + sg * 0.1; if (o.open) r.j('th').rz = -0.1 * u;
  r.data.charge = clamp01((0.18 + 0.1 * breath + 0.1 * D.near + 0.8 * u + 0.9 * kick(f.shot, 0.02, 0.5)) * (1 - f.dis)); return d;
}
/** dust in front and to the sides where it lands; `z` = how far in front. The wave that runs out to where it hurts, the cracks and the flying stones belong to src/view/fx/looks/titan.ts */
function dust(r: Rig, f: Frame, fx: TowerFx | null, k: number, z: number): void { if (!on(r, f, fx)) return; const o = r.root.position, yw = r.root.rotation.y + ((r.root.userData as { way?: number }).way ?? 0), s = Math.min(f.shot, deed(f).since) - 0.075; cloud(fx, o.x + Math.sin(yw) * z, o.y, o.z + Math.cos(yw) * z, yw, s, k * 1.15, 5, 0.22); }
/** stones that hang round the hand: up with the breath, down with the blow */
function hang(r: Rig, f: Frame, n: number, d: number, drop: number): void { skystonesAnim(r, f, 'fl', n, 0.1, 2.4); const u = Math.max(f.ant, deed(f).up); for (let i = 0; i < n; i++) { const q = r.j('fl' + i); q.y += 0.35 * u * (1 - d) - drop * d * (0.8 + 0.4 * ((i * 0.618) % 1)) + 0.25 * (f.shot > 0.085 && f.shot < 0.8 ? boing(f.shot - 0.085, 6, 2.4) - 1 : 0) * d; } }

export const titan: Build = (b, v) => {
  const t = tierOf(v), br = branchOf(v);
  if (t <= 3) {
    const y0 = seat(b, v), H = [0.94, 1.56, 2.16][t - 1], k = [1.2, 1.3, 1.46][t - 1], r0 = [0.46, 0.54, 0.62][t - 1], r1 = [0.34, 0.36, 0.4][t - 1], tilt: V3 = [[0.02, 0.14, -0.1], [-0.02, -0.08, 0.1], [-0.03, 0.1, -0.1]][t - 1] as V3, arm: Arm = [{ lift: 0.34, sink: 0.46, lean: 0.52, bend: 0.9 }, { lift: 0.4, sink: 0.86, lean: 0.62, bend: 0.94 }, { lift: 0.5, sink: 1.36, lean: 0.64, bend: 0.94 }][t - 1];
    b.part('way', [0, 0, 0], () => b.at([0, y0 - 0.06, 0], () => b.part('arm', [0, 0, 0], () => {
      b.drop(1, () => { forearm(b, H, r0, r1, { cracks: t === 1 ? 0 : t, plates: [3, 4, 5][t - 1] }); if (t === 1) moss(b, 0.42, 0.12, 0.3, 0.2, 0.1, 3); });
      if (t > 1) b.drop(2, () => bracelet(b, H * (t === 2 ? 0.46 : 0.5), r1 + 0.14, 0.34, t === 3));
      b.at([0, H, 0], () => b.part('hand', [0, 0, 0], () => b.drop(3, () => fist(b, k, { grass: true, cracks: [0.034, 0.046, 0.052][t - 1] })), [0, 0, [0.06, -0.08, 0.08][t - 1]])); }, tilt)));
    if (t === 3) b.drop(4, () => skystones(b, G, 'fl', 6, 1.36, y0 + H + 0.6, 0.19, A, 0.1)); b.light = { anchor: 'lamp', color: A.lamp, intensity: [1.6, 3, 4.5][t - 1], radius: 2.8, night: 1 };
    return (r, f, fx) => { const d = strike(r, f, arm); if (t === 3) hang(r, f, 6, d, 2.2); dust(r, f, fx, [0.9, 1, 1.15][t - 1], [0.9, 1.15, 1.35][t - 1]); beacon(r, f, fx, 'lamp', A, [0.5, 0.65, 0.8][t - 1]); };
  }
  const K = t === 5 ? AWAKE : 1, way = t === 5 ? 0.95 : 0, y0 = seat(b, v);
  const head = (): void => { if (t < 5) return; b.at([-0.67, 0.8, 0.6], () => b.part('head', [0, 0, 0], () => visage(b), [-0.5, -0.26, 0.1]), undefined, 1.02); };
  const E = t === 5 ? 1 : 0, at: V3 = [E * 0.66, y0 - 0.06, E * -0.6];
  if (br === 1) { // ---- Mountain King
    const H = 1.66 + 0.5 * E, k = 1.6, W = 1.36, arm: Arm = { lift: 0.5, sink: 1.2 + 0.5 * E, lean: 0.6, bend: 0.96, way };
    b.at([0, 0, 0], () => b.part('way', [0, 0, 0], () => b.at(at, () => b.part('arm', [0, 0, 0], () => { b.drop(1, () => forearm(b, H, 0.8, 0.6, { cracks: 4 })); b.drop(2, () => bracelet(b, H * 0.42, 0.8, 0.38, true, 11)); b.at([0, H, 0], () => b.part('hand', [0, 0, 0], () => { b.drop(3, () => fist(b, k, { wide: W, cracks: 0.055, turn: 0.3 })); b.drop(4, () => b.at([0, 0, 0], () => b.at([0, 0.93 * k, -0.1 * k], () => crown(b, 1.5 * k * 0.9, 0.5 * k, 1.5), [0, 0, 0.1]), [0, -0.3, 0.14])); })); }, [0, 0.05, 0.03]))), undefined, K); b.drop(4, () => skystones(b, G, 'fl', E ? 3 : 6, (1.78 + 0.3 * E) * K, (y0 + H + 0.5) * K, 0.22, A, 0.1)); head();
    b.light = { anchor: 'lamp', color: A.lamp, intensity: 6, radius: 3.6, night: 0.9 };
    return (r, f, fx) => { const d = strike(r, f, arm); hang(r, f, E ? 3 : 6, d, 2.3); dust(r, f, fx, 1.5 * K, 1.3 * K); beacon(r, f, fx, 'lamp', A, 1); if (E) { wake(r, f, fx); awakenAnim(r, f, fx, A, 0); still(r, f); } };
  }
  // ---- Shock Waves
  const H = 1.36 + 0.7 * E, k = 1.5 + 0.1 * E, arm: Arm = { lift: 0.46, sink: 1.02 + 0.6 * E, lean: 0.34, bend: 1.24, open: true, way };
  b.at([0, 0, 0], () => b.part('way', [0, 0, 0], () => b.at(at, () => b.part('arm', [0, 0, 0], () => { b.drop(1, () => forearm(b, H, 0.72, 0.5, { cracks: 4 })); b.drop(2, () => bracelet(b, H * 0.56, 0.64, 0.38, true)); b.at([0, H, 0], () => b.part('hand', [0, 0, 0], () => b.drop(3, () => palm(b, k)))); }, [-0.05, 0.05, 0.05]))), undefined, K); b.drop(4, () => skystones(b, G, 'fl', E ? 3 : 5, (1.62 + 0.3 * E) * K, (y0 + H + 0.9) * K, 0.19, A, 0.12)); head();
  b.light = { anchor: 'lamp', color: A.lamp, intensity: 6, radius: 3.4, night: 0.9 };
  return (r, f, fx) => {
    const d = strike(r, f, arm); hang(r, f, E ? 3 : 5, d, 2.5); dust(r, f, fx, 1.35 * K, 1.5 * K); beacon(r, f, fx, 'lamp', A, 0.9); if (on(r, f, fx)) { const o = r.root.position, s = f.shot; _a.set(o.x, o.y + 0.05, o.z); for (let i = 0; i < 3; i++) { const R0 = 1.5 + i * 0.44, q = clamp01((s - 0.085 - i * 0.05) / 0.38), far = f.tower?.range ?? 5.8, run = s > 0.085 + i * 0.05 && s < 0.6 ? 1 : 0, back = run ? 1 : ease(clamp01((s - 0.6) / 0.7)); // at rest they lie round his foot; the blow sends them out to where it hurts
      const size = run ? R0 + (far - R0) * (1 - (1 - q) ** 2) : R0; fx.sprite(Q.RING, _a, size, A.c, (run ? (1 - q) * 0.95 : (s < 0.085 ? 1 : back) * (0.3 + 0.06 * Math.sin(f.t * 1.4 - i * 0.9) + 0.25 * f.ant)) * (1 - f.dis), 0, 0, run ? 0.05 * (1 - q) + 0.014 : 0.035); } } if (E) { wake(r, f, fx); awakenAnim(r, f, fx, A, 0); still(r, f); }
  };
};
/** three stones, and none of them ever before his face: they sway instead of going round */
function still(r: Rig, f: Frame): void { r.j('fl').ry = 0.55 + 0.16 * Math.sin(f.t * 0.5 + f.seed); }
/** the sleeper: he snores, now and then he squints, and in the great act he looks */
function wake(r: Rig, f: Frame, fx: TowerFx | null): void {
  const D = deed(f), s = D.since, up = ease(D.up), look = clamp01(Math.max(up * 1.25, s < 2.2 ? 1 - ease((s - 1.0) / 1.2) : 0)), br = Math.sin(f.t * 0.8), q = (f.t * 0.11 + f.seed * 0.37) % 1, peek = q < 0.1 ? Math.sin((q / 0.1) * Math.PI) * 0.3 : 0, hit = kick(s, 0.03, 0.3), h = r.j('head'); h.y = 0.035 * br + 0.3 * up + (s < 2.5 ? 0.3 * (1 - ease(s / 2.5)) : 0) - 0.2 * hit - droop(f) * 0.15; h.rx = 0.02 * br - 0.1 * up; h.rz = 0.03 * Math.sin(up * 20) * up * (1 - up); h.s = 1 + 0.03 * up;
  r.j('lid').rx = -(0.56 + 0.05 * br + peek + look * 0.8) * (1 - f.dis); r.j('birch').rz = 0.05 * Math.sin(f.t * 1.3) + 0.35 * Math.sin(f.t * 22) * Math.max(up * 0.3, hit); r.j('birch').rx = 0.06 * Math.sin(f.t * 0.9 + 1) + 0.3 * hit;
  if (!on(r, f, fx) || f.dis > 0.5) return; const u = (f.t * 0.8 / TAU + 0.5) % 1; if (u < 0.5 && look < 0.1) { const o = r.root.position; for (let i = 0; i < 2; i++) { const e = clamp01(u * 2 - i * 0.16); _b.set(o.x - 1.75 - e * 0.5 + i * 0.1, o.y + 0.7 + e * 0.6, o.z + 1.1 + e * 0.2); fx.sprite(Q.PUFF, _b, 0.12 + 0.2 * e, WARM[0], 0.5 * (1 - e), i * 0.3, e, 0.2); } }
}
