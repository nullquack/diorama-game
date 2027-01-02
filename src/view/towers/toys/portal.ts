/**
 * Portal Arch (`portal`): a round gate of rose porphyry across the road, and in it a skin of light that turns like water running out. The stones of the ring carry one rune each: as many burn as it can still send back.
 * Local X runs across the road, Z along it; both sides look alike. Nothing of it stands on the lane but a flat sill.
 * The black shape: a round arch with ONE tall lantern pillar on its left; the right one broke long ago.
 * 1 old stones, one broken, a thin skin · 2 the pillar, ribbons are sucked toward the opening · 3 the stones at the top have let go and float, gold lines the opening
 * 4a The Long Way Round: a second gate, half as large, has pulled itself loose over the right shoulder · 4b The Cold Between: an iceberg has grown over the left shoulder, the light is winter
 * 5a awakened (Glutton): every stone has grown a tooth, and over the mouth sits an eye in a crown of stone thorns · 5b the gate itself is the eye: a pupil as tall as a man in the whirl, icicles for lashes, the iceberg has become a mountain. It shuts when it swallows.
 * The view gives: `ramp` = share of its charges that are ready, `shot` = seconds since it last sent somebody, `targets[0]` = where that one came out (nt 1). waking as in leyden.ts.
 */
import type { Make, V2, V3 } from '../make';
import { cloth, paint, type Surf } from '../paint';
import { glassS } from '../glass';
import { Q, R as RB, type TowerFx } from '../fx';
import type { Build, Frame, Rig } from '../rig';
import { TAU, boing, clamp01, droop, ease, kick } from './common';
import { COL, _a, _b, _c, on } from './play';
import { halo, landed, wake, wakeAnim, wound, type Act } from './leyden';
import { AWAKE, GOLD, IVORY, LIGHT, boulder, branchOf, breathe, cluster, crystal, glaze, goldRing, lit, marks, streamer, tierOf, type Light, type Quarry } from './masonry';

/** porphyry: dusty rose, plum toward the ground */
const PORPHYRY: Quarry = { hi: paint('#ffe2d6'), mid: paint('#ecb6b4'), lo: paint('#b4809a'), dark: paint('#4a2450'), foot: paint('#8e6480'), foot2: paint('#7c5474'), glaze: '#54207a' };
const SILK = cloth('#cf2a70', 0.5), SEAM = cloth('#ffd9b8', 0.5), SNOW = paint('#f4fbff'), N = 13, GAP = 0.02;
/** the ring: middle, inner and outer radius, depth, half the angle it goes round */
interface Ring { y: number; ri: number; ro: number; d: number; end: number }
const mid = (o: Ring, i: number, n = N): number => -o.end + ((i + 0.5) / n) * 2 * o.end;

/** the signs of this gate are its own, made up, and say where one may end up: a path that turns in on itself, a house, water, stairs, an hourglass, two roads. (No old letters: several of those mean something ugly outside the game) */
const SIGNS: readonly (readonly (readonly [number, number, number, number])[])[] = [
  [[-0.7, -0.8, 0.7, -0.8], [0.7, -0.8, 0.7, 0.8], [0.7, 0.8, -0.6, 0.8], [-0.6, 0.8, -0.6, -0.2], [-0.6, -0.2, 0.1, -0.2]], [[-0.6, -0.9, -0.6, 0.2], [0.6, -0.9, 0.6, 0.2], [-0.75, 0.1, 0, 1], [0.75, 0.1, 0, 1]], [[-0.8, 0.1, -0.3, 0.8], [-0.3, 0.8, 0.25, 0.1], [0.25, 0.1, 0.8, 0.8], [-0.7, -0.7, 0.7, -0.7]],
  [[-0.8, -0.8, -0.2, -0.8], [-0.25, -0.8, -0.25, 0], [-0.25, 0, 0.35, 0], [0.3, 0, 0.3, 0.8], [0.3, 0.8, 0.85, 0.8]], [[-0.6, 0.9, 0.6, 0.9], [-0.55, 0.9, 0.55, -0.9], [0.55, 0.9, -0.55, -0.9], [-0.6, -0.9, 0.6, -0.9]], [[0, -1, 0, -0.1], [0, -0.1, -0.65, 0.8], [0, -0.1, 0.65, 0.8], [-0.5, -0.75, 0.5, -0.75]],
];
const sign = (b: Make, S: Surf, i: number, s: number): void => { for (const [x0, y0, x1, y1] of SIGNS[((i % SIGNS.length) + SIGNS.length) % SIGNS.length]) b.stick(S, s * 0.34, [x0 * s, y0 * s, 0], [x1 * s, y1 * s, 0], { d: 0.05, edge: false }); };

// ------------------------------------------------------------------ parts
/** outline of one stone of a ring, seen from in front, +Y away from the middle of the ring; its own middle is the origin */
function wedge(ri: number, ro: number, half: number, lop = 0): V2[] { const m = (ri + ro) / 2, g = half - GAP, p: V2[] = [], P = (a: number, r: number): void => { p.push([Math.sin(a) * r, Math.cos(a) * r - m]); }; P(-g, ri); P(0, ri - 0.004); P(g, ri); P(g, ro - Math.max(0, lop)); P(0, ro + 0.012 - Math.abs(lop) * 0.5); P(-g, ro + Math.min(0, lop)); return p; }
/** the stones v0… of the ring, each on a joint of its own that points outward, each with its rune q0… on both faces */
function ring(b: Make, R: Quarry, c: Light, o: Ring, x: { broken?: number; tooth?: (i: number, s: number) => void; coat?: (i: number) => void; loose?: boolean }): void {
  const h = o.end / N, m = (o.ri + o.ro) / 2, lt = lit(c.tip, 0.34, 0.9), C = (N - 1) / 2; for (let g = 0; g < 4; g++) b.drop(1 + g, () => { for (let i = 0; i < N; i++) { if (Math.round((1 - Math.abs(i - C) / C) * 3) !== g) continue;
    const a = mid(o, i), e = Math.abs(i - (N - 1) / 2) / ((N - 1) / 2), cap = i === (N - 1) / 2, d = o.d * (cap ? 1.22 : 0.94 + 0.12 * b.rng.next()), ro = o.ro + (cap ? 0.12 : (b.rng.next() - 0.5) * 0.09), br = i === x.broken;
    b.part('v' + i, [Math.sin(a) * m, o.y + Math.cos(a) * m, 0], () => {
      glaze(b, { lo: R.glaze, k: 0.62 * ease(e) + 0.1, dir: [-Math.sin(a) * -1, Math.cos(a), 0] as V3 }, () => b.ext(cap ? R.hi : i % 2 ? R.mid : R.hi, wedge(o.ri, br ? ro - 0.2 : ro, h, br ? 0.14 : 0), d, { b: 0.045 }));
      if (!br) b.part('q' + i, [0, 0, 0], () => { for (const s of [1, -1]) b.at([0, 0.01, (s * d) / 2], () => sign(b, lt, i * 5 + (s < 0 ? 2 : 0), (o.ro - o.ri) * 0.25), [0, s < 0 ? Math.PI : 0, 0]); });
      x.tooth?.(i, d); x.coat?.(i);
    }, [0, 0, -a]);
  } });
}
/** stroke of light in the whirl: starts at radius r, runs `turn` radians round and `deep` (0..1) of the way in, widest in its first third, a point at both ends */
function arm(b: Make, S: Surf, r: number, turn: number, w: number, d: number, deep = 0.94): void { const n = Math.max(5, Math.round(turn * 3.2)), A: V2[] = [], B: V2[] = []; for (let j = 0; j <= n; j++) { const t = j / n, a = t * turn, q = r * (1 - deep * Math.pow(t, 0.86)), k = w * Math.pow(Math.sin(Math.pow(0.02 + t * 0.97, 0.62) * Math.PI), 0.8); A.push([Math.sin(a) * (q + k * 0.5), Math.cos(a) * (q + k * 0.5)]); B.push([Math.sin(a) * (q - k * 0.5), Math.cos(a) * (q - k * 0.5)]); } b.ext(S, [...A, ...B.reverse()], d, { b: 0, edge: false }); }
/** the skin: a pane of deep light that bends what lies behind, strokes that run round and in like water down a drain, a bright rim. Joints skin, whirl */
function skin(b: Make, c: Light, y: number, r: number, arms: number, name = '', w = 0.2, deep = 0.94): void { b.part('skin' + name, [0, y, 0], () => {
  b.glass(() => b.ball(glassS(c.deep, 1, 0.9, 0.9, 0.9), [r, r, 0.045], 0, 0, 0, { unit: true, seg: r > 1 ? 20 : 13 })); const L = lit(c.tip, 0.5, 0.92), M = lit(c.mid, 0.3, 0.8);
  b.part('whirl' + name, [0, 0, 0], () => { for (let i = 0; i < arms; i++) { const a = (i / arms) * TAU; b.at([0, 0, 0], () => arm(b, L, r * 0.9, deep < 0.9 ? 2.6 : 4.4, w, 0.12, deep), [0, 0, a]); b.at([0, 0, 0], () => arm(b, M, r * 0.86, 2.1, w * 0.7, 0.1, 0.42), [0, 0, a - 0.5]); b.at([0, 0, 0], () => arm(b, i % 2 ? M : L, r * 0.95, 1.0, w * 0.5, 0.1, 0.1), [0, 0, a - 1.5]); } if (deep > 0.9) b.ball(L, [r * 0.07, r * 0.07, 0.1], 0, 0, 0, { seg: 9, edge: false }); });
  b.at([0, 0, 0], () => b.lathe(L, [[r, -0.05], [r * 0.965, 0], [r, 0.05]], 0, 0, 0, { seg: r > 1 ? 26 : 16, edge: false }), [Math.PI / 2, 0, 0]); b.anchor('core' + name, 0, 0, 0.1); }); }
/** pillar with a lantern of crystal, h high, at x. One of them has lost its head */
function pillar(b: Make, R: Quarry, c: Light, x: number, h: number, w: number, o: { broken?: boolean; snow?: boolean } = {}): void { b.at([x, 0, 0], () => {
  glaze(b, { lo: R.glaze, k: 0.7 }, () => { b.box(R.lo, w * 1.36, 0.3, w * 1.9, 0, 0.3, 0, { b: 0.04 }); b.box(R.mid, w, h - 0.66, w * 1.25, 0, 0.58, 0, { b: 0.05, taper: 0.9 }); }); for (const y of [h * 0.52]) b.box(GOLD, w * 1.05, 0.05, w * 1.3, 0, y, 0, { b: 0.012 });
  if (o.broken) glaze(b, { lo: R.glaze, k: 0.2 }, () => b.facets(R.hi, 4, [[w * 0.62, 0, 0.5], [w * 0.55, 0.1, 0.5], [0.05, 0.26, 0.5]], 0, h - 0.1, 0, 0.14));
  else { b.box(R.hi, w * 1.34, 0.12, w * 1.66, 0, h - 0.1, 0, { b: 0.03 }); b.at([0, h + 0.02, 0], () => { for (const s of [1, -1]) b.box(R.mid, 0.08, 0.34, w * 1.1, s * w * 0.46, 0, 0, { b: 0.02 }); crystal(b, c, 0.34, 0.13, { float: true, n: 4, glow: 0.3, idle: 0.8 }); b.facets(R.hi, 4, [[w * 0.98, 0, 0.5], [w * 0.9, 0.09, 0.5], [0.04, 0.42, 0.5]], 0, 0.34, 0); if (o.snow) b.facets(SNOW, 4, [[w * 0.86, 0, 0.5], [w * 0.7, 0.16, 0.5], [0.03, 0.38, 0.5]], 0, 0.44, 0); }); }
}); }
/** silk tied round a pillar, its two tails drawn toward the opening. Joint `name` */
function silk(b: Make, name: string, x: number, y: number, w: number, l: number, s: number): void { b.at([x, y, 0], () => { b.box(SILK, w * 1.2, 0.16, w * 1.5, 0, -0.08, 0, { b: 0.04 }); for (const q of [1, -1]) { b.ball(SILK, [0.1, 0.12, 0.08], -s * w * 0.1, 0, q * w * 0.8, { seg: 7 }); b.at([-s * w * 0.2, 0.04, q * w * 0.84], () => b.part(name + (q > 0 ? 'f' : 'b'), [0, 0, 0], () => streamer(b, SILK, l * (q > 0 ? 1 : 0.8), 0.28, SEAM, x + q)), [0, s > 0 ? Math.PI + q * 0.5 : -q * 0.5, 0]); } }); }
/** foot on both verges, sill on the lane */
function footing(b: Make, v: number, R: Quarry, c: Light, big: boolean): void {
  const k = big ? 0.95 : 0.9; for (const s of [1, -1]) b.at([s * 1.47, 0, 0], () => { glaze(b, { lo: R.glaze, k: 0.5 }, () => { b.box(R.foot, 0.7, 0.22, 1.14 * k, 0, -0.04, 0, { b: 0.05 }); b.box(R.lo, 0.58, 0.2, 0.94 * k, 0.02 * s, 0.17, 0, { b: 0.05 }); }); if (big) b.box(GOLD, 0.6, 0.03, 0.965 * k, 0.02 * s, 0.305, 0, { b: 0.01 }); for (const q of [1, -1]) if (s > 0) b.at([0, 0.07, q * 0.575 * k], () => marks(b, R, c, tierOf(v), 0.058), [0, q < 0 ? Math.PI : 0, 0]); });
  glaze(b, { lo: R.glaze, k: 0.2, dir: [0, 0, 1] }, () => { for (let i = -2; i <= 2; i++) b.box(i % 2 ? R.foot : R.foot2, 0.44, 0.05, 0.62 + 0.14 * b.rng.next(), i * 0.45, 0, 0.03 * i, { b: 0.02 }); });
}
/** small ring over the big one: seven stones with air between them, and a pane or an eye inside. Joint `moon`, middle at y */
function moon(b: Make, R: Quarry, c: Light, y: number, r: number, inside: () => void, x = 0, thorn = 0): void { b.part('moon', [x, y, 0], () => { const n = thorn ? 9 : 7, D = r > 0.66 ? 0.38 : 0.3, o: Ring = { y: 0, ri: r, ro: r + (r > 0.66 ? 0.32 : 0.24), d: D, end: Math.PI }; b.part('moons', [0, 0, 0], () => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU; const m = (o.ri + o.ro) / 2, W = wedge(o.ri, o.ro, Math.PI / n - 0.06), up = thorn * [1, 0.66, 0.34, 0, 0, 0, 0, 0.34, 0.66][i]; b.at([Math.sin(a) * m, Math.cos(a) * m, 0], () => glaze(b, { lo: R.glaze, k: 0.4 }, () => b.ext(i % 2 ? R.mid : R.hi, up ? [W[0], W[1], W[2], [W[3][0] * 0.94, W[3][1] * 0.7], [W[3][0] * 0.4, W[3][1] + up * 0.42], [0.03, W[3][1] + up], [-W[3][0] * 0.5, W[3][1] + up * 0.34], [W[5][0] * 0.94, W[5][1] * 0.7]] : W, D, { b: 0.035 })), [0, 0, -a]); } }); b.at([0, 0, 0], () => goldRing(b, r - 0.01, 0.03, 7, c, GOLD, 0.1), [Math.PI / 2, 0, 0]); inside(); }); }
/** the eye of the awakened: ball with a slit, two lids of stone that close on it. Joints eye, lidu, lidd */
function eye(b: Make, R: Quarry, c: Light, r: number): void {
  b.part('eye', [0, 0, 0], () => { for (const s of [1, -1]) b.at([0, 0, 0], () => { b.ball(lit('#fff4ee', 0.12, 0.5), [r, r, r * 0.62], 0, 0, 0, { seg: 14, arc: [0, TAU] } as never);  }, [0, s < 0 ? Math.PI : 0, 0]);
    for (const s of [1, -1]) { b.at([0, 0, s * r * 0.57], () => { glaze(b, { lo: c.deep, k: 0.7, dir: [0, 1, 0] }, () => b.facets(lit(c.mid, 0.07, 0.5), 12, [[r * 0.62, 0], [r * 0.56, 0.045], [0.01, 0.06]])); }, [(s * Math.PI) / 2, 0, 0]); b.ext(R.dark, [[0, -r * 0.5], [r * 0.12, 0], [0, r * 0.5], [-r * 0.12, 0]], 0.03, { b: 0, edge: false }); b.at([0, 0, s * (r * 0.57 + 0.055)], () => b.ext(paint('#2a0a30'), [[0, -r * 0.52], [r * 0.14, 0], [0, r * 0.52], [-r * 0.14, 0]], 0.03, { b: 0 })); b.ball(lit('#ffffff', 0.4, 1), r * 0.09, -r * 0.2 * s, r * 0.24, s * (r * 0.57 + 0.06), { seg: 6, edge: false }); } });
  for (const u of [1, -1]) b.part(u > 0 ? 'lidu' : 'lidd', [0, 0, 0], () => glaze(b, { lo: R.glaze, k: 0.5 }, () => b.at([0, 0, 0], () => b.ball(R.lo, [r * 1.1, r * 1.1, r * 1.04], 0, 0, 0, { seg: 14, yr: [0.47, 1] }), [u > 0 ? 0 : Math.PI, 0, 0])));
}

/** the gate that is an eye: on both faces an iris with rays round a pupil as tall as a man, and a light in it. Joints gaze (moves), pupil (narrows) */
function gaze(b: Make, c: Light, y: number, r: number): void { b.part('gaze', [0, y, 0], () => { for (const s of [1, -1]) b.at([0, 0, 0], () => {
  b.at([0, 0, 0.08], () => { const A = lit(c.mid, 0.12, 0.6), B = lit(c.tip, 0.34, 0.8), D = paint('#123a8c'); b.at([0, 0, 0], () => glaze(b, { lo: c.deep, k: 0.75, dir: [0, 1, 0] }, () => b.facets(A, 18, [[r, 0], [r * 0.96, 0.03], [0.01, 0.05]])), [Math.PI / 2, 0, 0]); b.at([0, 0, 0], () => b.lathe(D, [[r, -0.02], [r * 1.07, 0.02], [r, 0.045]], 0, 0, 0, { seg: 20, edge: false }), [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU + 0.2, l = r * (i % 2 ? 0.44 : 0.3); b.at([Math.sin(a) * r * 0.9, Math.cos(a) * r * 0.9, 0.055], () => b.ext(B, [[-0.05, 0], [0.05, 0], [0, -l]], 0.02, { b: 0, edge: false }), [0, 0, -a]); } });
  b.part(s > 0 ? 'pupil' : 'pupilb', [0, 0, 0.16], () => b.ext(paint('#0b1440'), [[0, -r * 0.94], [r * 0.2, -r * 0.34], [r * 0.25, 0], [r * 0.2, r * 0.34], [0, r * 0.94], [-r * 0.2, r * 0.34], [-r * 0.25, 0], [-r * 0.2, -r * 0.34]], 0.04, { b: 0, edge: false })); b.ball(lit('#ffffff', 0.4, 1), [r * 0.13, r * 0.17, 0.05], -r * 0.36, r * 0.42, 0.17, { seg: 8, edge: false });
}, [0, s < 0 ? Math.PI : 0, 0]); }); }

// ------------------------------------------------------------------ life
/** the ring breathes. `k` out (+) or in (-) for all, `loose` how many at the top float free, `fill` how many runes burn */
function animRing(r: Rig, f: Frame, o: Ring, loose: number, k: number, open = 0): void {
  const d = droop(f), fill = f.tower || f.ramp > 0 ? f.ramp : 1, C = (N - 1) / 2; for (let i = 0; i < N; i++) {
    const v = r.j('v' + i), e = Math.abs(i - C), fl = loose > 0 ? clamp01((loose + 1 - e) / loose) : 0, s = f.shot - 0.012 * e, w = Math.sin(f.t * 1.2 + i * 1.3);
    v.y = k + fl * (0.2 + 0.055 * w) * (1 - d) + (s > 0 && s < 1 ? 0.1 * boing(s, 7, 2.4) * (1 - e / N) : 0) - 0.05 * f.ant + open * (0.6 + 0.4 * fl); v.x = -fl * d * 0.03 * (i < C ? -1 : 1); v.rz = fl * 0.06 * Math.sin(f.t * 0.9 + i * 2.1) + d * 0.07 * Math.sin(i * 7.7); v.rx = fl * 0.07 * Math.sin(f.t * 0.7 + i) + d * 0.1 * Math.sin(i * 4.1); v.z = d * 0.06 * Math.sin(i * 5.3);
    const q = r.j('q' + i), on1 = clamp01(fill * N - i); q.s = Math.max(0.001, on1 * (1 - f.dis) * (1 + 0.25 * kick(f.shot - 0.03 * e, 0.04, 0.2)));
  }
}
function animSkin(r: Rig, f: Frame, name = '', dir = 1, suck = 0, wide = 1): void { const s = r.j('skin' + name), k = wide * (1 - f.dis) * (1 + 0.012 * Math.sin(f.t * 2.3) - 0.1 * f.ant + 0.1 * kick(f.shot, 0.05, 0.25)); s.s = Math.max(0.001, k); r.j('whirl' + name).rz = dir * (f.spin * 1.1 + suck * 6 - 2.2 * Math.exp(-f.shot * 3)); }
/** the tails of silk: pulled toward the opening, hard when somebody goes through */
function animSilk(r: Rig, f: Frame, name: string, s: number, pull: number): void { const d = droop(f), k = kick(f.shot, 0.05, 0.3) + pull; for (const q of ['f', 'b']) { const p = r.j(name + q), e = q === 'f' ? 1 : -1; p.ry = s * e * (0.12 * Math.sin(f.t * 1.3 + e) + k * 0.3); p.rz = (0.1 + 0.09 * Math.sin(f.t * 1.9 + e * 2)) * (1 - d) - d * 1.15 + k * 0.2; } }
/** motes that are drawn into the opening from both sides; the flash and the ripple when somebody is sent back; the arch of light where that one comes out */
function pull(r: Rig, f: Frame, fx: TowerFx | null, c: Light, y: number, rad: number, n: number, long: boolean, suck: number): void {
  if (!on(r, f, fx)) return; const w = 1 - f.dis, o = r.root, yaw = o.rotation.y, cs = Math.cos(yaw), sn = Math.sin(yaw), P = (v: typeof _a, x: number, h: number, z: number): void => { v.set(o.position.x + x * cs + z * sn, o.position.y + h, o.position.z - x * sn + z * cs); };
  for (let i = 0; i < n; i++) { const q = f.t * (0.5 + suck * 1.2) + i * 0.618, u = q % 1, a = i * 2.4 + Math.floor(q) * 1.9, s = i % 2 ? 1 : -1, e = (1 - u) ** 1.4, R1 = rad * (0.15 + 0.95 * e), z = s * (0.15 + (1.5 + suck * 2.4) * e); P(_b, Math.sin(a + u * 2.6) * R1, Math.max(0.1, y + Math.cos(a + u * 2.6) * R1), z); fx.sprite(Q.MOTE, _b, (i % 3 ? 0.065 : 0.1) * (1 + 0.6 * suck) * Math.sin(Math.min(1, u * 1.3) * Math.PI), i % 2 ? c.pale : c.c, w, 0, 0, 0.15); if (i % 4 === 0 || suck > 0.1) { P(_c, Math.sin(a + u * 2.6 + 0.5) * R1 * 0.86, Math.max(0.1, y + Math.cos(a + u * 2.6 + 0.5) * R1 * 0.86), z * 0.72); fx.ribbon(RB.THREAD, _b, _c, null, 0.03, 0.01, c.pale, 0.8 * w * Math.sin(u * Math.PI), i); } }
  if (f.shot < 0.5) { const u = f.shot / 0.5, g = ease(u); P(_a, 0, y, 0.2); halo(fx, _a, rad * 1.15, c, 1.1 * (1 - u) * w, 0.5); for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, a = i * 0.5236 + 0.3, R1 = rad * (1.5 - 1.25 * g) * (0.8 + 0.35 * ((i * 0.618) % 1)), R2 = R1 * 0.45 * (1 - g * 0.6), q = (1 - g) * 1.5; // everything round it is torn in along with the one who went
    P(_a, Math.sin(a) * R1, Math.max(0.1, y + Math.cos(a) * R1), s * (0.3 + q)); P(_b, Math.sin(a + 0.9) * R2, y + Math.cos(a + 0.9) * R2, s * 0.24); P(_c, Math.sin(a + 0.4) * R1 * 0.9, Math.max(0.1, y + Math.cos(a + 0.4) * R1 * 0.9), s * (0.3 + q * 0.4)); fx.ribbon(RB.THREAD, _a, _b, _c, 0.015, 0.1 * (1 - u), i % 3 ? c.pale : c.c, (1 - u * u) * w, i); } }
  const age = f.shot, life = long ? 1.7 : 0.8; if (f.nt > 0 && age < life) { // where that one comes out: the air splits from the ground up, a rift with a white heart, and shuts again
    const t = f.targets[0], u = age / life, o1 = Math.min(1, age / 0.09), sh = clamp01((u - 0.55) / 0.45), I = w, h = (long ? 3.0 : 2.3) * o1, wd = (long ? 0.66 : 0.5) * o1 * (1 - ease(sh)) * (1 + 0.08 * Math.sin(age * 40)), G = t.y - 0.4, A = (v: typeof _a, x: number, q: number): typeof _a => v.set(t.x + x * cs, G + q, t.z - x * sn);
    if (wd > 0.02) { for (const [k, cl, e] of [[1, c.c, 0], [0.55, c.pale, 0.05]] as const) { fx.ribbon(RB.THREAD, A(_a, 0, h * 0.46), A(_b, 0.06, h * (1 - e)), A(_c, -0.04, h * 0.7), wd * k, 0.01, cl, I, k); fx.ribbon(RB.THREAD, A(_a, 0, h * 0.47), A(_b, -0.04, h * e), A(_c, 0.03, h * 0.2), wd * k, 0.01, cl, I, k); } }
    for (let i = 0; i < 7; i++) { const q = i * 0.9 + 0.3, e = 1 - (1 - Math.min(1, u * 1.5)) ** 2, l = (long ? 1.7 : 1.2) * e; _a.set(t.x + Math.sin(q) * l * 0.55, G + 0.12, t.z + Math.cos(q) * l * 0.55); _b.set(t.x + Math.sin(q) * l, G + 0.12 + 0.5 * Math.sin(e * Math.PI), t.z + Math.cos(q) * l); fx.ribbon(RB.THREAD, _a, _b, null, 0.012, 0.075 * (1 - u), i % 2 ? c.pale : c.c, (1 - u) * I, i); }
    for (let i = 0; i < 5; i++) { const q = age * 3 + i * 1.26, v = (age * 1.3 + i * 0.2) % 1, e = (0.3 + 0.4 * v) * (1 - sh); _b.set(t.x + Math.sin(q) * e, G + v * h * 0.9, t.z + Math.cos(q) * e); fx.sprite(Q.MOTE, _b, 0.085 * Math.sin(v * Math.PI), i % 2 ? c.pale : c.c, I * (1 - sh), 0, 0, 0.2); }
  }
}
/** the deep breath of the awakened one: long bands of air, grass-high at their far end, wind in from both sides of the road and down the throat. k = 0..1 how hard it pulls */
function inhale(r: Rig, f: Frame, fx: TowerFx | null, c: Light, y: number, rad: number, k: number): void {
  if (!on(r, f, fx) || k < 0.03) return; const o = r.root, yaw = o.rotation.y, cs = Math.cos(yaw), sn = Math.sin(yaw), P = (v: typeof _a, x: number, h: number, z: number): void => { v.set(o.position.x + x * cs + z * sn, o.position.y + h, o.position.z - x * sn + z * cs); };
  for (let i = 0; i < 14; i++) { const s = i % 2 ? 1 : -1, q = f.t * 1.9 + i * 0.618, u = q % 1, a = i * 2.4 + Math.floor(q) * 1.3, z0 = (1 - u) * 5.2 + 0.25, z1 = Math.max(0.2, z0 - 1.9), R0 = rad * (0.25 + 0.2 * z0), R1 = rad * (0.16 + 0.2 * z1), e = a + u * 2.4, h = (x: number, R2: number): number => Math.max(0.14, y * (x > 2.5 ? 0.6 : 1) + Math.cos(e) * R2); P(_a, Math.sin(e) * R0, h(z0, R0), s * z0); P(_b, Math.sin(e + 0.8) * R1, h(z1, R1), s * z1); P(_c, Math.sin(e + 0.3) * R0 * 1.05, h((z0 + z1) / 2, R0), (s * (z0 + z1)) / 2); fx.ribbon(RB.THREAD, _a, _b, _c, 0.012, (i % 3 ? 0.085 : 0.14) * k, i % 3 ? c.pale : c.c, 0.9 * k * Math.sin(Math.min(1, u * 1.15) * Math.PI), i); }
}
const glow = (r: Rig, f: Frame, fx: TowerFx | null, c: Light, y: number, rad: number): void => { if (!on(r, f, fx) || f.night < 0.05) return; _a.set(r.root.position.x, r.root.position.y + y, r.root.position.z); halo(fx, _a, rad * 1.5, c, 0.8 * f.night * (1 - f.dis), -0.6); };

export const portal: Build = (b, v) => {
  const t = tierOf(v), br = branchOf(v), R = PORPHYRY, cold = br === 2, C = cold ? LIGHT.frost : LIGHT.rose, big = t >= 4;
  const o: Ring = t === 1 ? { y: 0.96, ri: 1.18, ro: 1.56, d: 0.5, end: 2.2 } : t === 2 ? { y: 1.18, ri: 1.26, ro: 1.68, d: 0.56, end: 2.28 } : t === 3 ? { y: 1.34, ri: 1.3, ro: 1.76, d: 0.6, end: 2.34 } : { y: 1.4, ri: 1.34, ro: 1.84, d: 0.66, end: 2.36 };
  const tooth = t === 5 ? (i: number, d: number): void => { const m = (o.ro - o.ri) / 2; if (i < 1 || i > N - 2) return; for (const s of [1, -1]) b.at([((i % 2) - 0.5) * 0.12, -m + 0.02, s * d * 0.28], () => glaze(b, { lo: cold ? '#58c8ff' : '#c04a86', k: 0.75, dir: [-Math.sin(mid(o, i)), -Math.cos(mid(o, i)), 0], pow: 0.3 }, () => b.facets(cold ? lit(C.tip, 0.05, 0.3) : IVORY, 5, i % 2 ? [[0.01, -0.62], [0.1, -0.28], [0.17, 0.06]] : [[0.01, -0.38], [0.08, -0.16], [0.14, 0.06]])), [s * 0.14, 0, 0]); } : undefined;
  const ice = lit(C.mid, 0.07, 0.35), coat = cold ? (i: number): void => { const m = (o.ro - o.ri) / 2, g = i - (N - 1) / 2; b.at([0, m - 0.03, 0], () => { glaze(b, { lo: '#9fdcff', k: 0.5 }, () => b.ext(SNOW, wedge(o.ro - 0.06, o.ro + 0.09 + 0.06 * b.rng.next(), o.end / N + 0.012).map(([x, y]) => [x, y] as V2), o.d * 1.08, { b: t === 5 ? 0 : 0.05 })); if (i >= 7 && i <= 9 && i % 2 === 1) cluster(b, C, 2, 0.44, 0.12, { a0: i, lean: 0.5, glow: 0.16 }); }); if (Math.abs(g) < 5) for (let k = 0; k < 2; k++) b.facets(ice, 4, [[0.01, -0.16 - 0.24 * b.rng.next()], [0.06, 0.02]], (k - 0.5) * 0.24, -m + 0.02, (k ? 1 : -1) * 0.14); } : undefined;
  const K = t === 5 ? AWAKE * 0.875 : 1, W = [0, 0, 1.64, 1.68, 1.7, 1.64][t], top = o.y + o.ro, my = top + 1.12;
  const build = (): void => {
    b.drop(0, () => footing(b, v, R, C, t > 2)); ring(b, R, C, o, { broken: t === 1 ? 9 : undefined, tooth: t === 5 ? tooth : undefined, coat });
    b.drop(5, () => skin(b, C, o.y, o.ri - 0.015, t === 1 ? 2 : t === 5 && cold ? 4 : 3, '', t === 1 ? 0.15 : 0.19, t === 5 && cold ? 0.4 : 0.94));
    if (t === 1) b.drop(0, () => { boulder(b, R, 0.28, -1.5, 0.02, 0.52); boulder(b, R, 0.2, -1.26, 0, 0.78); boulder(b, R, 0.25, 1.54, 0.02, -0.46); boulder(b, R, 0.17, 1.44, 0, 0.72); });
    if (t > 1) { const hl = [0, 0, 3.6, 4.1, 4.5, 4.7][t], hr = [0, 0, 1.5, 1.9, 2.2, 2.3][t]; b.drop(2, () => { pillar(b, R, C, -W, hl, 0.36, { snow: cold }); pillar(b, R, C, W, hr, 0.36, { broken: true }); }); b.drop(4, () => { silk(b, 'sl', -W, hl * 0.72, 0.36, t === 2 ? 1.1 : 1.4, -1); silk(b, 'sr', W, hr * 0.72, 0.36, t === 2 ? 0.7 : 0.9, 1); }); }
    if (t > 2) b.drop(4, () => b.part('lip', [0, o.y, 0], () => { for (const s of [1, -1]) b.at([0, 0, s * o.d * 0.36], () => goldRing(b, o.ri - 0.035, 0.03, 10, undefined, GOLD, 0.05), [Math.PI / 2, 0, 0]); }));
    if (t === 3) b.drop(5, () => { b.at([0, top + 0.86, 0], () => b.part('moon', [0, 0, 0], () => crystal(b, C, 1.05, 0.23, { float: true, glow: 0.34, idle: 0.7 }))); });
    if (t === 4 && !cold) b.drop(5, () => moon(b, R, C, top + 0.9, 0.78, () => skin(b, C, 0, 0.76, 2, '2', 0.14), 0.86));
    if (cold) b.drop(5, () => b.at([-0.62, top - 0.34, 0], () => b.part('moon', [0, 0, 0], () => { const k = t === 5 ? 1.36 : 1; for (const [x, z, h, a, q] of [[0.02, 0, 2.3, 0.1, 0], [-0.3, 0.12, 1.7, 0.36, 0.14], [0.4, 0.08, 1.45, -0.2, 0.12], [-0.42, -0.05, 1.0, 0.6, 0], [0.74, 0, 0.9, -0.44, 0.1], [0.1, 0.24, 0.8, 0.14, 0.5], [0.2, -0.22, 1.2, 0, -0.4], [-0.24, -0.22, 0.9, 0.3, -0.5]] as const) b.at([x * k, 0, z * k], () => crystal(b, C, h * k, (0.13 + h * 0.085) * k, { glow: 0.14, idle: 0.45 }), [q, 0, a]); })));
    if (t === 5 && !cold) { b.drop(5, () => { moon(b, R, C, my, 0.72, () => eye(b, R, C, 0.68), 0, 1.3); b.at([0, my + 1.95, -0.85], () => b.part('ember', [0, 0, 0], () => crystal(b, C, 0.8, 0.18, { float: true, glow: 0.4, idle: 0.9 }))); }); } if (t === 5 && cold) b.drop(5, () => gaze(b, C, o.y, 0.8));
  };
  b.at([0, 0, 0], build, undefined, K); b.anchor('muzzle', 0, o.y * K, 0); b.anchor('high', cold ? -0.5 * K : 0, (cold ? top + 1.7 : my + 2.3) * K, 0);
  if (t === 5) wake(b, C, R, 0, 1, 1, 'high'); else b.light = { anchor: 'core', color: C.lamp, intensity: [0, 4, 5, 7, 8][t], radius: 6, night: 0.8 };
  return (r, f: Act, fx) => {
    breathe(r, f, 0.5); const d = droop(f), w = wound(f), a = landed(r, f), gulp = a < 1.6 ? kick(a, 0.07, 0.22) : 0, br1 = t === 5 ? 0.05 * Math.sin(f.t * 1.25) + 0.05 : 0, suck = Math.max(w, a < 0.5 ? 1 : 0); r.data.heat = Math.max(r.data.heat * 0.3, (w * 0.8 + gulp + kick(f.shot, 0.03, 0.22)) * (1 - f.dis));
    animRing(r, f, o, t === 3 ? 1.4 : t >= 4 ? 2 : 0, br1, 0.3 * w - 0.3 * gulp + (a < 1.6 && a > 0.3 ? 0.09 * boing(a - 0.3, 5, 3) : 0)); animSkin(r, f, '', 1, suck * 0.3 * w, 1 + 0.2 * w - 0.3 * gulp); r.j('lip').s = 1 + (0.3 * w - 0.3 * gulp + br1) / o.ri;
    if (t > 1) { animSilk(r, f, 'sl', -1, suck * 0.8); animSilk(r, f, 'sr', 1, suck * 0.8); } 
    if (t > 2 && (t < 5 || cold)) { const m = r.j('moon'); m.y = 0.07 * Math.sin(f.t * 1.2) - d * (t === 3 ? 0.4 : 0.3) + 0.14 * kick(f.shot, 0.05, 0.3) + 0.1 * w; if (cold) { m.y *= 0.15; m.s = 1 + 0.06 * kick(f.shot, 0.05, 0.3) + 0.05 * w - 0.05 * gulp; } else if (t === 3) m.ry = f.spin * 0.8; else if (br === 1 && t === 4) { m.ry = 0.5 * Math.sin(f.t * 0.45); m.rx = -0.38; r.j('moons').rz = -f.spin * 0.25; animSkin(r, f, '2', -1); } }
    if (t === 5 && cold) { // the gate looks about by itself; the pupil is thin by day, wide before it swallows; then it shuts
      const g = r.j('gaze'), bl = (f.t * 0.19 + f.seed * 0.37) % 1, shut = Math.max(bl < 0.05 && w < 0.02 ? Math.sin((bl / 0.05) * Math.PI) : 0, gulp, f.dis); g.x = (0.2 * Math.sin(f.t * 0.41 + Math.sin(f.t * 0.9))) * (1 - w); g.y = (0.1 * Math.sin(f.t * 0.67) + 0.06) * (1 - w) - d * 0.1; g.ly = Math.max(0.02, 1 - shut); g.s = (1 + 0.16 * w + 0.07 * kick(f.shot, 0.05, 0.3)) * (1 - 0.999 * clamp01(f.dis * 1.2 - 0.2)); for (const q of ['pupil', 'pupilb']) r.j(q).s = 0.86 + 0.06 * Math.sin(f.t * 1.3) + 0.4 * w + 0.14 * f.night;
    }
    if (t === 5 && !cold) { // the eye: looks about, follows the road, shuts for a moment every now and then, wide open before it gulps, tight shut while it does
      const m = r.j('moon'), e = r.j('eye'), bl = (f.t * 0.23 + f.seed * 0.37) % 1, blink = Math.max(bl < 0.045 && w < 0.02 ? Math.sin((bl / 0.045) * Math.PI) : 0, gulp, f.dis * 0.92), open = clamp01(0.72 + 0.4 * w * (1 - f.dis) - blink) * 1.2; m.rx = -0.42 + 0.05 * Math.sin(f.t * 0.8); r.j('moons').rz = 0.1 * Math.sin(f.t * 0.5) + 0.25 * kick(f.shot, 0.06, 0.4); r.j('moons').s = 1 + 0.07 * w + 0.03 * Math.sin(f.t * 1.25); e.ry = 0.34 * Math.sin(f.t * 0.37 + Math.sin(f.t * 0.9)); e.rx = -0.2 + 0.14 * Math.sin(f.t * 0.61); e.s = 1 + 0.06 * w; for (const s of [1, -1]) { const q = r.j(s > 0 ? 'lidu' : 'lidd'); q.rx = open * (s > 0 ? -0.66 : 0.5); q.s = 1 - 0.02 * open; q.rz = s > 0 ? 0.06 * open : 0; }
      const k = r.j('ember'); k.ry = -f.spin * 0.9; k.y = 0.1 * Math.sin(f.t * 1.3) - d * 0.7; k.s = 1 + 0.25 * kick(f.shot, 0.05, 0.3) + 0.3 * w; }
    if (t === 5) inhale(r, f, fx, C, o.y * K, o.ri * K, (w > 0 ? 0.35 + 0.65 * w : a < 0.3 ? 1 - a / 0.3 : 0) * (1 - f.dis));
    if (t === 5) wakeAnim(r, f, fx, C, 0, 'high', 2.2);
    pull(r, f, fx, C, o.y * K, o.ri * K, t === 1 ? 5 : t < 4 ? 9 : 14, t >= 4 && br === 1, suck); glow(r, f, fx, C, o.y * K, o.ri);
    if (cold && on(r, f, fx)) for (let i = 0; i < 6; i++) { // cold air creeps out over the sill in torn strips
      const yaw = r.root.rotation.y, cs = Math.cos(yaw), sn = Math.sin(yaw), q = f.t * 0.26 + i * 0.37, u = q % 1, s = i % 2 ? 1 : -1, x = -1 + ((i * 0.618 + Math.floor(q) * 0.37) % 1) * 2, l = 0.5 + 1.1 * u, P = (v: typeof _a, X: number, y: number, Z: number): typeof _a => v.set(r.root.position.x + X * cs + Z * sn, r.root.position.y + y, r.root.position.z - X * sn + Z * cs); fx.ribbon(RB.SMOKE, P(_a, x, 0.14, s * (0.3 + 0.3 * u)), P(_b, x * 1.15, 0.2, s * (0.3 + l)), null, 0.1, 0.24 * (0.5 + u), COL.ice, 0.75 * Math.sin(u * Math.PI) * (1 - f.dis), i * 0.13, 0.2); }
  };
};
