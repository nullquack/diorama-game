/**
 * Ylva — spear rider from the northernmost island. Three shapes that can be told apart from far off: hair like frost, combed up and back into a tail as thick as a wolf's; an ash grey pelt open at the throat; and a cape in her colour. Under the hair a red stripe straight across two very pale eyes.
 * The spear is longer than she is, and its blade is ice that has never melted. Her wolf is in `view/companions/grim.ts`.
 * What others need from here:
 *   ylva            her HeroSpec. Performances: a (the leap: her own arc is in it, 1.1 figure units high), b (points him at somebody), c (the howl), r (Fimbulwinter: the spear into the ground), ride, land, cheer, hello, victory, defeat, mend
 *   AIR, LANDS      seconds into `a` at which she leaves the ground and comes down · into `r` at which the spear strikes
 *   BESIDE, HEEL    where Grim stands while she rests (and how far he is turned), and where he trots when she walks: her own frame, figure units
 *   handOn(f, p, w) her left hand on a point of the world (the top of Grim's head), 0..1. Call it every frame she stands beside him
 *   seatOn(f, h, d) how high the saddle is over the ground where she is placed (figure units) and the way he faces, while `ride` is held. Every frame
 */
import * as THREE from 'three';
import { clamp, clamp01, damp, lerp, smooth, TAU } from '@/core/math';
import { mix, spike } from '../companions/grim';
import { FigureBuilder, M, ball, geo, lathe, link, lock, loft, rod, sheet, tube, type P3, type PartOpts, type Ring, type Skin } from './builder';
import type { ChainDef } from './chain';
import { brush, type FaceStyle } from './face';
import { NO_BOW, type Dims, type FigInput, type HeroFigure, type HeroSpec, type WeaponDef } from './figure';
import { boot, hand, head, limb, props, ribbon, type LockDef } from './parts';
import { ease, ring, track, type Pose } from './pose';
import type { BoneDef } from './rig';

const { sin, cos, abs, max, min, pow, PI } = Math, V3 = THREE.Vector3;
const D: Dims = { hipY: 0.575, hipW: 0.076, legU: 0.235, legL: 0.235, ankleY: 0.088, waistY: 0.632, neckY: 0.950, shoulderY: 0.872, shoulderW: 0.135, armU: 0.184, armL: 0.192, eyeY: 0.226, topY: 0.540 };
/** slighter in the head and longer in the leg than most */ const SIZE = { head: 0.79, leg: 1.37, arm: 1.13 };
/** the length of an arm as poses count it */ const ARM = (D.armU + D.armL) * SIZE.arm;
/** the spear: butt, where the ice begins, point; the hands slide along it (pose channels g0 right, g1 left) */
const BUTT = -0.74, ICE = 0.90, TIP = 1.42; let who: HeroFigure | null = null; type At = [number, number, number]; const RH: At = [0, 0, 0], LH: At = [0, 0, 0.34];
const W: WeaponDef = { kind: 'staff', ...NO_BOW, get trigger(): At { RH[2] = who ? who.pose.g0 : 0; return RH; }, get fore(): At { LH[2] = who ? who.pose.g1 : 0.34; return LH; }, root: [0, 0, 0.62], tip: [0, 0, TIP] };
export const AIR = { a: 0.05 } as const, LANDS = { a: 0.345, r: 0.42 } as const;

/** palette: the slots an outfit may change */
const PAL = { main: '#34425f', deep: '#222b45', fur: '#8c9ab5', furD: '#323c59', shade: '#68768f', hide: '#8d6144', hideD: '#4a3029', boot: '#5b3d31', metal: '#c3ccd8', hair: '#e9f0fb', hairS: '#a6c4ee', hairT: '#62a9ee', stub: '#455880', red: '#cf2531', ice: '#a8ecff', core: '#f2feff', ash: '#c9a878' };
const SKIN = '#e9bfa2';
const FACE: FaceStyle = {
  eye: { x: 0.097, w: 0.061, h: 0.045, inner: -0.018, outer: 0.020, peak: 0.44, square: 2.5, lash: 0.0180, wing: [0.026, 0.017], crease: 0.011, colour: '#171a30' },
  iris: { w: 0.036, h: 0.047, top: '#4b93cc', mid: '#9adcf6', low: '#f0ffff', ring: '#22507c', pupil: '#14304e', glow: 0.26 },
  brow: { y: 0.086, w: 0.055, t: 0.0135, arch: 0.011, colour: '#a9bbd3', block: 0.15 }, mouth: { y: -0.112, w: 0.043, line: '#8f4442', fang: true },
  skin: { base: SKIN, shade: '#cf9780', line: '#a8644f', blush: '#e8735f' },
  marks(g, s) {
    brush(g, (t) => [0.003 + 0.005 * t, -0.048 - 0.018 * t], (t) => 0.0060 * sin(PI * (0.2 + 0.7 * t)), s.line, 8); // nose
    // one stripe, drawn with two fingers in one movement: across both eyes, dry where it ends
    brush(g, (t) => [lerp(-0.222, 0.216, t), -0.004 - 0.016 * pow(t * 2 - 1, 2) + 0.004 * t], (t) => 0.056 * min(1, pow(sin(PI * clamp01(0.03 + 0.95 * t)), 0.35)) * (1 - 0.10 * t), PAL.red, 48);
    for (const [x0, x1, y, w] of [[0.196, 0.244, 0.010, 0.0085], [0.190, 0.236, -0.010, 0.0100], [0.192, 0.248, -0.028, 0.0070], [-0.200, -0.240, -0.006, 0.0085], [-0.196, -0.232, -0.030, 0.0080]] as const) brush(g, (t) => [lerp(x0, x1, t), y - 0.006 * t], (t) => w * (1 - 0.8 * t), PAL.red, 8);
    g.globalAlpha = 0.30; brush(g, (t) => [lerp(-0.170, 0.170, t), 0.006 - 0.012 * pow(t * 2 - 1, 2)], (t) => 0.007 * sin(PI * t), '#ff7a6e', 24); g.globalAlpha = 1;
  },
};

// ------------------------------------------------------------------------------------------------ the spear
/** flat faces with their own light: a stone cut by nobody. Quads and triangles as corner lists; `c` = a point inside */
function cut(faces: P3[][], c: P3): THREE.BufferGeometry {
  const P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = [], a = new V3(), b = new V3(), d = new V3(), n = new V3(), m = new V3(); for (const f of faces) { a.set(...f[0]); b.set(...f[1]).sub(a); d.set(...f[2]).sub(a); n.crossVectors(b, d).normalize(); m.set(0, 0, 0); for (const p of f) m.add(a.set(...p)); m.divideScalar(f.length).sub(a.set(...c)); const s = m.dot(n) < 0 ? -1 : 1, q = P.length / 3; n.multiplyScalar(s); f.forEach((p, i) => { P.push(...p); N.push(n.x, n.y, n.z); U.push(i === 0 || i === 3 ? 0 : 1, i < 2 ? 0 : 1); }); for (let i = 1; i < f.length - 1; i++) if (s > 0) I.push(q, q + i, q + i + 1); else I.push(q, q + i + 1, q + i); } return geo(P, N, U, I);
}
/** the outline of one half of the blade: across, along; the ridge runs down the middle */
const EDGE: [number, number][] = [[0.022, 0.880], [0.132, 0.775], [0.100, 0.905], [0.062, 0.975], [0.084, 1.060], [0.076, 1.150], [0.044, 1.300], [0, TIP]];
function spear(b: FigureBuilder): void {
  const S = { bone: 'bow', ao: '' }, half = (s: number, k: number, th: number): P3[][] => [1, -1].flatMap((y) => EDGE.slice(0, -1).map(([x, z], i): P3[] => { const [x1, z1] = EDGE[i + 1], r = (q: number): P3 => [0, y * th * (1 - smooth(1.05, TIP, q)) * 1, max(ICE - 0.04, q)], e = (q: number, w: number): P3 => [0, s * q * k, w]; const A = e(x, z), B = e(x1, z1), R0 = r(z), R1 = r(z1), sw = (p: P3): P3 => [p[1], p[0], p[2]]; return i === EDGE.length - 2 ? [A, B, sw(R0)] : [A, B, sw(R1), sw(R0)]; }));
  // the blade stands upright in her hands: edges up and down, so that the thrust is seen from the side as well as from above
  const blade = (k: number, th: number): P3[][] => [...half(1, k, th), ...half(-1, k, th)]; b.add(cut(blade(1, 0.026), [0, 0, 1.05]), { ...S, mat: M.crystal, color: (p) => mix(PAL.ice, '#4fb4f0', smooth(0.030, 0.110, abs(p.y)) * 0.55), ink: 0.9 });
  for (const s of [1, -1]) { const q = (x: number, z: number): P3 => [s * (0.0285 - 0.022 * smooth(0.95, 1.38, z)), x, z]; b.add(cut([[q(0, 0.900), q(0.015, 0.985), q(0, 1.370), q(-0.015, 0.985)]], [0, 0, 1.0]), { ...S, mat: M.glow, color: PAL.core, glow: 1 }); }
  b.add(cut(blade(1.07, 0.036), [0, 0, 1.05]).translate(0, 0, -1.100), { bone: 'shine', ao: '', mat: M.glow, color: '#eefaff', glow: 1.0, ink: 0, fine: true });
  // ash, black binding where the hands go, red where the blade is tied on, a collar of fur
  b.add(rod(0.0165, 0.0175, BUTT + 0.02, ICE, 7, 0).rotateX(PI / 2), { ...S, mat: M.birch, color: PAL.ash }); b.add(rod(0.0215, 0.0215, -0.15, 0.10, 7, 0.004).rotateX(PI / 2), { ...S, mat: M.thread, color: PAL.red, along: 9 }); b.add(rod(0.0210, 0.0210, 0.26, 0.48, 7, 0.004).rotateX(PI / 2), { ...S, mat: M.thread, color: PAL.hideD, along: 9 }); b.add(rod(0.0250, 0.0290, 0.745, 0.885, 7, 0.006).rotateX(PI / 2), { ...S, mat: M.thread, color: PAL.red, along: 6 });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, x = cos(a), y = sin(a); b.add(spike([[x * 0.022, y * 0.022, 0.755], [x * 0.044, y * 0.044, 0.725], [x * 0.054, y * 0.054, 0.690], [x * 0.050, y * 0.050, 0.640]], 0.022, { th: 0.5, up: new V3(x, y, 0.2).normalize(), calm: 0.5, steps: 2 }), { ...S, mat: M.felt, color: PAL.fur, ink: 0.6, fine: i % 2 > 0 }); }
  b.add(rod(0.0005, 0.022, BUTT - 0.045, BUTT + 0.055, 6, 0).rotateX(PI / 2), { ...S, mat: M.steel, color: PAL.metal });
}

// ------------------------------------------------------------------------------------------------ her
const L = (p: P3): P3 => [p[0], p[1] + D.neckY, p[2]];
const TOR: Ring[] = [{ y: 0.545, w: 0.114, f: 0.100 }, { y: 0.632, w: 0.090, f: 0.080 }, { y: 0.705, w: 0.102, f: 0.100, b: 0.088 }, { y: 0.785, w: 0.124, f: 0.130, b: 0.100 }, { y: 0.845, w: 0.126, f: 0.104, b: 0.100 }, { y: 0.890, w: 0.096, f: 0.078 }, { y: 0.925, w: 0.056, f: 0.056 }];
/** a point on her tunic: angle a from the front, height y, how far above it */
const torso = (a: number, y: number, off: number): P3 => { let i = 0; while (i < TOR.length - 2 && TOR[i + 1].y < y) i++; const A = TOR[i], B = TOR[i + 1], t = (y - A.y) / (B.y - A.y), c = cos(a); return [sin(a) * (lerp(A.w, B.w, t) + off), y, c * (lerp(A.f ?? A.w, B.f ?? B.w, t) + off)]; };
const TAIL: P3[] = [[0.010, 0.520, -0.160], [0.018, 0.690, -0.255], [0.022, 0.715, -0.430], [0.020, 0.530, -0.575], [0.012, 0.270, -0.615], [0.002, -0.010, -0.560]];
const BRAID: P3[] = [[-0.212, 0.235, 0.110], [-0.248, 0.090, 0.135], [-0.236, -0.055, 0.168], [-0.208, -0.200, 0.182]];
const CAPE: P3[] = [[0.010, 0.870, -0.150], [0.022, 0.690, -0.245], [0.036, 0.500, -0.300], [0.050, 0.300, -0.335]], TABF: P3[] = [[0, 0.600, 0.108], [0, 0.440, 0.170], [0, 0.260, 0.198]];
const RIB: P3[] = [[0, -0.020, 0.755], [0.006, -0.115, 0.735], [0.012, -0.205, 0.720], [0.018, -0.285, 0.710]], RIB2: P3[] = [[0, -0.018, 0.765], [-0.010, -0.110, 0.750], [-0.020, -0.200, 0.740]], onBow = (p: P3): P3 => [p[0], 1 + p[1], p[2]];
const CHAINS: ChainDef[] = [
  { name: 'tail', parent: 'head', pts: TAIL.map(L), hz: 1.35, damp: 0.26, lag: 0.050, max: 0.80, hang: 0.36, soft: 0.92, wave: 0.045 }, { name: 'braid', parent: 'head', pts: BRAID.map(L), hz: 2.3, damp: 0.30, lag: 0.022, max: 0.50, hang: 0.55 }, { name: 'lock', parent: 'head', pts: [L([0.000, 0.468, 0.170]), L([-0.100, 0.415, 0.225]), L([-0.190, 0.315, 0.190])], hz: 4.6, damp: 0.40, lag: 0.006, max: 0.11 },
  { name: 'cape', parent: 'chest', pts: CAPE, hz: 1.35, damp: 0.34, lag: 0.060, max: 1.0, hang: 0.22, wave: 0.036, soft: 0.90 }, { name: 'tabf', parent: 'hips', pts: TABF, hz: 2.1, damp: 0.42, lag: 0.022, max: 0.55, hang: 0.25, wave: 0.016 },
  { name: 'rib', parent: 'bow', pts: RIB.map(onBow), hz: 1.6, damp: 0.20, lag: 0.065, max: 1.9, hang: 0.85, wave: 0.060, soft: 0.88 }, { name: 'rit', parent: 'bow', pts: RIB2.map(onBow), hz: 2.0, damp: 0.20, lag: 0.055, max: 1.9, hang: 0.85, wave: 0.060, soft: 0.88 },
];
/** the pelt stands up at its edges when she falls, and when winter comes: left, right and back of it turn about the collar */
const FUR: BoneDef[] = [{ name: 'furL', parent: 'chest', at: [0.060, 0.920, 0] }, { name: 'furR', parent: 'chest', at: [-0.060, 0.920, 0] }, { name: 'furB', parent: 'chest', at: [0, 0.920, -0.060] }, /* the blade gone white: nothing, until winter comes out of it */ { name: 'shine', parent: 'bow', at: [0, 1, 1.100] }];
/** the pelt on her shoulders: how far out at angle a (0 = in front, + = her left), at height k 0 (neck) … 1 (edge). It is open in front: GAP */
const MY = [0.952, 0.918, 0.868, 0.810], MX = [0.086, 0.170, 0.228, 0.236], MF = [0.090, 0.124, 0.142, 0.138], MB = [0.096, 0.144, 0.178, 0.182], GAP = (k: number): number => lerp(0.52, 0.98, k);
const pick = (A: number[], k: number): number => { const q = clamp(k, 0, 0.9999) * 3, i = Math.floor(q); return lerp(A[i], A[i + 1], q - i); };
function pelt(a: number, k: number, off: number, o: THREE.Vector3): THREE.Vector3 { const c = cos(a); return o.set(sin(a) * (pick(MX, k) + off), pick(MY, k) - (c > 0.4 ? (c - 0.4) * 0.05 * k : 0), c * (pick(c > 0 ? MF : MB, k) + off)); }
/** the pelt goes up with the arms */
const shrug = (p: THREE.Vector3): Skin => ['chest', p.x > 0 ? 'armUL' : 'armUR', smooth(0.085, 0.215, abs(p.x)) * 0.50];
/** the cape: x −1..1, v 0 (shoulders) … 1 (hem) */
function cape(x: number, v: number, off: number, o: THREE.Vector3): THREE.Vector3 { const w = lerp(0.150, 0.236, pow(v, 0.8)), y = lerp(0.885, 0.298 + 0.060 * abs(x) * v, v); return o.set(x * w + 0.045 * v, y, -lerp(0.150, 0.335, pow(v, 0.72)) + 0.105 * x * x * (1 - 0.35 * v) - off - 0.014 * v * cos(x * 7.5)); }
/** the skirt: a round her, v 0 (belt) … 1 (hem) */
function skirt(a: number, v: number, off: number, o: THREE.Vector3): THREE.Vector3 { const k = pow(v, 0.9), q = 1 + 0.085 * k * k * (sin(a * 6) + 0.25 * sin(a * 11 + 1.3)), r = lerp(0.104, 0.182, k) * q + off; return o.set(sin(a) * r, 0.600 - v * 0.215, cos(a) * r * lerp(0.92, 0.90, k)); }
/** her skull where hair lies on it: azimuth (0 = the face, + = her left), height over the neck, how far above it */
const scalp = (az: number, y: number, off: number): P3 => { const r = Math.sqrt(max(0, 1 - ((y - 0.280) / 0.272) ** 2)), k = 1 + off / 0.25; return [sin(az) * r * 0.252 * k, 0.280 + (y - 0.280) * k, -0.020 + cos(az) * r * 0.236 * k]; };
/** where her hair begins on the other side, in the same way */
const LINE = track([0.095, 2.02], [0.165, 1.90], [0.235, 1.74], [0.290, 1.24], [0.330, 0.98], [0.390, 0.72], [0.440, 0.44], [0.540, 0.20]);
/** the edge of what is shaved: how far forward it comes at height y, and how far down at azimuth az. As straight as a razor makes it */
const FRONT = track([0.16, 1.30], [0.245, 1.20], [0.300, 0.99], [0.370, 0.86], [0.470, 0.60], [0.52, 0.45]), UNDER = track([1.24, 0.165], [1.40, 0.262], [1.76, 0.262], [1.92, 0.140], [2.9, 0.095]);
const P0 = new V3(), P1 = new V3(), P2 = new V3();
/** white, with the blue of ice in its strokes and at its ends. `tip`: how blue the end is, from `at` on */
const frost = (tip = 0, at = 0.55, root = 0) => (_p: THREE.Vector3, _u: number, v: number): string => mix(mix(PAL.hair, PAL.hairS, root * (1 - smooth(0, 0.35, v))), PAL.hairT, tip * smooth(at, 1, v));
/** locks on her head, as `hair` in parts.ts, drawn with ice-blue strokes and a softer light band */
function mane(b: FigureBuilder, locks: LockDef[], d: Dims, color: PartOpts['color'], band: number): void { const c: P3 = [0, d.eyeY + 0.03, -0.01]; locks.forEach((l, n) => b.add(lock(l.pts.map(L), { w: l.w, th: l.th ?? 0.42, root: l.root, belly: l.belly, from: L(c), seg: l.seg ?? 5, steps: l.steps ?? 5 }), { bone: 'head', abs: true, skin: l.chain ? (_u, v): Skin => { const k = link(l.chain![0], l.chain![1], clamp01((v - 0.18) / 0.82)); return ['head', 'head', 0, k[0], k[1], k[2], smooth(0.10, 0.42, v)]; } : undefined, mat: M.hair, color, ao: 'head', aoMul: 0.8, crown: L(c), band, pat: 'wood', pal: 'frost', uv: (_p, u, v) => [u * 0.60, v], fine: n % 3 === 1 })); }

function build(b: FigureBuilder, d: Dims): void {
  head(b, d, { skin: SKIN, skull: 0.238, neck: 0.049, ears: false }); const F = { mat: M.felt, ao: '', ink: 0.65 } as const;
  // ---- hair. Shaved on her left, with three braids laid tight along the head; everything else is combed up and back and tied high
  b.add(sheet((u, v, o) => { const yb = UNDER(lerp(1.24, 2.67, u)), y = lerp(0.546, yb, v); o.set(...scalp(lerp(FRONT(y), 2.67, u), y, 0.011)); }, 9, 5, { single: true }), { bone: 'head', mat: M.felt, color: PAL.stub, ao: 'head', aoMul: 0.5, ink: 0.8 });
  for (const [y0, y1, a0, r] of [[0.446, 0.492, 0.68, 0.0265], [0.372, 0.462, 0.90, 0.0265], [0.300, 0.430, 1.04, 0.0250]] as const) plait(b, (t) => scalp(lerp(a0, 2.72, t), lerp(y0, y1, smooth(0.15, 1, t)), 0.016), '', 0, 0, 7, r, 4, 1);
  // what lies under the locks: from the nape behind her shaved side round to the temple on her right, where her hair really begins
  b.add(sheet((u, v, o) => { const a = lerp(2.66, TAU - 0.30, u), y = lerp(0.546, 0.095, v), e = TAU - LINE(y), k = smooth(0.62, 1, u); o.set(...scalp(lerp(a, lerp(2.66, e, u), k), y, 0.004)); }, 11, 6, { single: true }), { bone: 'head', mat: M.hair, color: (_p, _u, v) => mix(PAL.hair, PAL.hairS, 0.55 + 0.45 * v), ao: 'head', aoMul: 0.7, uv: (_p, u) => [0.9, u], along: 1 });
  const K: P3 = [0.008, 0.505, -0.150], on = (p: P3, off: number): P3 => { const x = p[0] / 0.252, y = (p[1] - 0.280) / 0.272, z = (p[2] + 0.020) / 0.236, k = (1 + off / 0.25) / Math.hypot(x, y, z); return [x * k * 0.252, 0.280 + y * k * 0.272, -0.020 + z * k * 0.236]; }, back = (x: number, y: number, z: number, w: number, h = 0): LockDef => { const at = (t: number, off: number): P3 => on([lerp(x, K[0], t), lerp(y, K[1], t), lerp(z, K[2], t)], off); return { pts: [at(0, -0.008), at(0.26, 0.016 + h), at(0.62, 0.020 + h * 0.95), at(0.97, 0.030)], w, th: 0.34 + h * 3.5, root: 0.58, belly: 0.35, seg: 4, steps: 4 }; };
  mane(b, [back(0.084, 0.440, 0.168, 0.050, 0.020), back(0.024, 0.436, 0.190, 0.056, 0.054), back(-0.050, 0.430, 0.190, 0.056, 0.062), back(-0.124, 0.398, 0.170, 0.056, 0.044), back(-0.190, 0.336, 0.122, 0.056, 0.022), back(-0.236, 0.255, 0.040, 0.058, 0.006), back(-0.222, 0.180, -0.075, 0.058), back(-0.140, 0.112, -0.185, 0.058), back(-0.030, 0.090, -0.225, 0.058), { pts: ([[0.100, 0.095, -0.190], [0.124, 0.240, -0.196], [0.100, 0.400, -0.170], [0.034, 0.490, -0.140]] as P3[]).map((p, i) => on(p, [0.002, 0.014, 0.018, 0.028][i])), w: 0.062, th: 0.30, root: 0.62, belly: 0.35, seg: 4, steps: 4 }], d, frost(0.55, 0.60), 0.50);
  // what falls over her brow goes to her right and ends above the eye: the red stripe is always seen
  mane(b, [{ pts: [[0.046, 0.474, 0.160], [-0.024, 0.444, 0.222], [-0.094, 0.390, 0.232], [-0.150, 0.334, 0.206]], w: 0.046, root: 0.6, belly: 0.45, chain: ['lock', 2] }, { pts: [[-0.026, 0.474, 0.156], [-0.108, 0.436, 0.204], [-0.178, 0.374, 0.196], [-0.224, 0.298, 0.156]], w: 0.046, root: 0.6, belly: 0.45, chain: ['lock', 2] }, { pts: [[-0.090, 0.462, 0.132], [-0.180, 0.416, 0.164], [-0.240, 0.338, 0.136], [-0.258, 0.244, 0.096]], w: 0.046, root: 0.6, belly: 0.45, chain: ['lock', 2] },
    // on her left one short lock lies along the edge of what is shaved
    { pts: [[0.022, 0.474, 0.160], [0.080, 0.440, 0.206], [0.144, 0.388, 0.196], [0.196, 0.326, 0.152]], w: 0.040, root: 0.6, belly: 0.45, seg: 4, steps: 4 }], d, frost(0.75, 0.45), 0.42);
  { // the tail: as thick as a wolf's, cut by nobody, blue where it ends, and two thin braids that go with it
    const c = new THREE.CatmullRomCurve3(TAIL.map((p) => new V3(...L(p))), false, 'centripetal'), T = new V3(), at = (t: number, x: number, o: number): P3 => { c.getPoint(t, P0); c.getTangent(t, T); return [P0.x + x, P0.y + T.z * o * -1, P0.z + T.y * o]; };
    for (const [x, o, l, w, e, f] of [[0, 0.060, 1, 0.096, 0.03, 0], [0.078, 0.026, 0.84, 0.086, 0.13, 0], [-0.080, 0.026, 0.91, 0.086, -0.11, 0], [0.040, -0.044, 0.74, 0.078, 0.07, 0], [-0.046, -0.044, 0.80, 0.078, -0.05, 0], [0.114, -0.006, 0.60, 0.050, 0.20, 1], [-0.116, 0.000, 0.55, 0.050, -0.19, 1]] as const) b.add(lock([at(0.01, x * 0.25, o * 0.3), at(l * 0.20, x * 0.95, o), at(l * 0.45, x * 1.25, o * 1.2), at(l * 0.72, x * 1.1, o * 0.9), at(l, x + e, 0)], { w, th: 0.60, root: 0.40, belly: 0.45, from: L([x * 0.2, 0.120, -0.215]), seg: f || o < 0 ? 4 : 5, steps: f ? 5 : 6 }), { bone: 'tail0', abs: true, skin: (_u, v) => link('tail', 5, v * l), mat: M.hair, color: (p, u, v) => (o < 0 || abs(x) > 0.1 ? mix(PAL.hairS, PAL.hairT, smooth(0.4, 0.9, v)) : frost(1, 0.48)(p, u, v)), ao: '', uv: (_p, u, v) => [u * 0.60, 0.34 + v * 0.60], along: 0.5, fine: !!f, pat: 'wood', pal: 'frost' });
    plait(b, (t) => at(0.05 + t * 0.80, 0.150 * sin(0.3 + t * PI * 0.60), 0.014), 'tail', 5, 0.85, 5, 0.0330); plait(b, (t) => at(0.05 + t * 0.88, -0.155 * sin(0.3 + t * PI * 0.60), 0.020), 'tail', 5, 0.93, 6, 0.0330);
    for (const [y, r, m] of [[0.010, 0.076, 0], [0.050, 0.070, 1]] as const) b.add(loft([{ y: y - 0.021, w: r - 0.014 }, { y: y - 0.016, w: r }, { y: y + 0.014, w: r }, { y: y + 0.019, w: r - 0.014 }], { seg: 8, sub: 1 }), { bone: 'head', at: [0.010, 0.512, -0.154], rot: [-0.72, 0, 0], mat: M.cloth, tint: true, ao: '', fine: !!m });
  }
  { const c = new THREE.CatmullRomCurve3(BRAID.map((p) => new V3(...L(p)))); plait(b, (t) => { c.getPoint(t * 0.94, P0); return [P0.x, P0.y, P0.z]; }, 'braid', 3, 0.94, 5, 0.0350, 4); const e = L(BRAID[3]); b.add(tooth(0.022, 0.080), { bone: 'braid2', abs: true, at: [e[0], e[1] - 0.016, e[2]], mat: M.glow, color: PAL.ice, glow: 0.55, ao: '' }); b.add(rod(0.026, 0.026, -0.016, 0.016, 7, 0.003), { bone: 'braid2', abs: true, at: [e[0], e[1] + 0.006, e[2]], mat: M.cloth, tint: true, ao: '' }); }
  b.both((s) => { b.add(ball(0.043, 8, 1.35, 0.60), { bone: 'head', at: [s * 0.222, d.eyeY - 0.030, -0.010], rot: [-0.12, s * -0.55, s * -0.20], mat: M.skin, color: SKIN, ao: '' }); b.add(tooth(0.014, 0.054), { bone: 'head', at: [s * 0.226, d.eyeY - 0.080, 0.002], mat: M.glow, color: PAL.ice, glow: 0.5, ao: '', fine: true }); });
  // ---- body: a dark tunic with a broad strip of her colour from the throat to the knee
  const waist = (_u: number, _v: number, p: THREE.Vector3): Skin => ['chest', 'hips', 1 - smooth(0.570, 0.650, p.y)], thigh = (p: THREE.Vector3, k = 0.66): Skin => ['hips', p.x > 0 ? 'legUL' : 'legUR', smooth(0.57, 0.38, p.y) * k * clamp01(abs(p.x) / 0.07)];
  b.add(loft(TOR, { seg: 15, sub: 1 }), { bone: 'chest', abs: true, skin: waist, mat: M.wool, color: PAL.main, ao: 'body' });
  b.add(sheet((u, v, o) => { o.set(...torso((u - 0.5) * lerp(1.5, 1.05, v), lerp(0.915, 0.625, v), 0.005)); }, 4, 5, { single: true }), { bone: 'chest', abs: true, skin: waist, mat: M.cloth, tint: true, ao: 'body', aoMul: 0.6, ink: 0.7 });
  // crossed straps of hide, tight over the chest
  for (const s of [1, -1]) b.add(tube(([[0.905, 0.75], [0.845, 0.55], [0.770, 0.14], [0.700, -0.45], [0.645, -1.05]] as const).map(([y, a]): P3 => torso(s * a, y, 0.012)), 0.0165, 4, 5, 0.40, [0, 0, 1]), { bone: 'chest', abs: true, skin: waist, mat: M.leather, color: PAL.hideD, ao: '', fine: true });
  b.add(sheet((u, v, o) => skirt(u * TAU + PI, v, 0, o), 18, 2, { thick: 0.010 }), { bone: 'hips', abs: true, mat: M.wool, color: PAL.main, ao: 'body', aoMul: 0.6, skin: (_u, _v, p) => thigh(p) }); b.add(sheet((u, v, o) => skirt(u * TAU + PI, 0.80 + 0.215 * v, 0.006, o), 18, 1, { thick: 0.014 }), { bone: 'hips', abs: true, mat: M.cloth, tint: true, ao: '', skin: (_u, _v, p) => thigh(p), pat: 'zigzag', pal: 'cream', uv: (_p, u, v) => [u * 2.2, 0.10 + v * 0.42] });
  ribbon(b, 'tabf', 2, TABF, (t) => lerp(0.064, 0.088, t), { mat: M.cloth, tint: true, ao: '', cut: -0.10, nv: 7, thick: 0.012, pat: 'weave', pal: 'cream', uv: (_p, u, v) => [u * 0.335, (1 - v) * 1.45] });
  { const band = (y0: number, y1: number, r: number, o: Partial<PartOpts>): void => { b.add(loft([{ y: y0, w: r - 0.010, f: r - 0.020 }, { y: y0 + 0.005, w: r, f: r - 0.010 }, { y: y1 - 0.005, w: r, f: r - 0.010 }, { y: y1, w: r - 0.012, f: r - 0.022 }], { seg: 16, sub: 1 }), { bone: 'chest', abs: true, skin: () => ['chest', 'hips', 0.7], mat: M.leather, ao: '', ...o }); }; band(0.572, 0.630, 0.122, { color: PAL.hideD });
    b.add(ball(0.030, 7, 0.7, 0.5), { bone: 'chest', abs: true, at: [0, 0.602, 0.118], skin: () => ['chest', 'hips', 0.7], mat: M.steel, color: PAL.metal, ao: '' }); for (let i = -4; i <= 4; i++) if (i) { const a = i * 0.34, l = 0.062 + 0.012 * (i % 2); b.add(tooth(0.0155, l), { bone: 'hips', abs: true, at: [sin(a) * 0.132, 0.578, cos(a) * 0.124], rot: [-0.16 * cos(a), 0, 0.16 * sin(a)], mat: M.glow, color: PAL.ice, glow: 0.42, ao: '', ink: 0.6, skin: () => thigh(P1.set(sin(a) * 0.13, 0.52, 0), 0.5) }); } }
  // ---- the pelt: a smooth lining, and wreaths of tufts that grow longer toward the edge and dark at their ends
  const all = (a: number, k: number): number => lerp(GAP(k), TAU - GAP(k), a); b.add(sheet((u, v, o) => pelt(all(u, v), v, 0, o), 14, 3, { single: true }), { bone: 'chest', abs: true, skin: (_u, _v, p) => shrug(p), mat: M.felt, color: PAL.shade, ao: 'body', aoMul: 0.5 });
  let nf = 0; const tuft = (at: (o: THREE.Vector3, k: number) => THREE.Vector3, n: THREE.Vector3, g: THREE.Vector3, l: number, w: number, skin: (p: THREE.Vector3) => Skin, steps: number, dark: number, out = 0.30): void => { const p = at(new V3(), 0), q = (k: number, h: number): P3 => [p.x + g.x * k * l + n.x * h * l, p.y + g.y * k * l + n.y * h * l, p.z + g.z * k * l + n.z * h * l], sk = skin(p), lift = sk.length === 3 && sk[0] === 'chest'; const fb = abs(p.x) * 0.9 < -p.z ? 'furB' : p.x > 0 ? 'furL' : 'furR'; b.add(spike([q(-0.16, -0.10), q(0.25, out * 0.7), q(0.62, out), q(1, out * 0.66)], w, { th: 0.5, up: n, calm: 0.60, steps, root: !dark || l < 0.13 ? 0.15 : undefined }), { ...F, bone: 'chest', abs: true, skin: lift ? (_u, v): Skin => [sk[0], sk[1], sk[2], fb, fb, 0, 0.95 * smooth(0, 0.8, v)] : () => sk, fine: nf++ % 2 > 0 || l < 0.149 || steps < 3, color: (_p, _u, v) => mix(mix(PAL.shade, PAL.fur, smooth(0.05, 0.45, v)), PAL.furD, dark * smooth(0.50, 0.95, v)) }); };
  const wreath = (k: number, n: number, l: number, w: number, ph: number, dn: number, steps: number, dark: number): void => { for (let i = 0; i < n; i++) { const a = all((i + ph) / (n - 1 + 2 * ph), k), c = cos(a), nn = new V3(sin(a), 0.42, c).normalize(), g = new V3(sin(a) * (1 - dn), -dn, c * (1 - dn)).normalize(), L1 = l * (1 + 0.24 * (((i * 7) % 3) - 1) * 0.5) * (1 + 0.34 * abs(sin(a))); tuft((o) => pelt(a, k, 0, o), nn, g, L1, w * (1 + 0.16 * abs(sin(a))), shrug, steps, dark); } };
  wreath(0.86, 12, 0.160, 0.066, 0, 0.72, 3, 1); wreath(0.50, 10, 0.150, 0.062, 0.3, 0.56, 2, 0.35); wreath(0.08, 7, 0.125, 0.060, 0.8, 0.14, 2, 0);
  // the two edges in front: fur that lies along them, and what holds them together, a cord with a tooth of ice
  for (const s of [1, -1]) for (const [k, l] of [[0.14, 0.115], [0.47, 0.129], [0.80, 0.150]] as const) tuft((o) => pelt(s * (GAP(k) + 0.04), k, 0.004, o), new V3(s * 0.25, 0.25, 1).normalize(), new V3(-s * 0.34, -0.9, 0.10).normalize(), l, 0.050, shrug, 2, k * 1.1);
  b.add(tube([[-0.066, 0.872, 0.122], [0, 0.846, 0.150], [0.066, 0.872, 0.122]], 0.010, 4, 4), { bone: 'chest', abs: true, mat: M.leather, color: PAL.hide, ao: '', fine: true }); b.add(tooth(0.030, 0.100), { bone: 'chest', abs: true, at: [0, 0.846, 0.158], rot: [-0.10, 0, 0], mat: M.glow, color: PAL.ice, glow: 0.55, ao: '' }); b.add(ball(0.026, 6, 0.7, 0.7), { bone: 'chest', abs: true, at: [0, 0.852, 0.154], mat: M.steel, color: PAL.metal, ao: '' });
  // ---- the cape: one large surface in her colour with a woven border, and a strip of the same fur along the hem
  const cs = (_u: number, v: number): Skin => { const k = link('cape', 3, v); return v < 0.12 ? ['chest', k[0], v / 0.12] : k; };
  b.add(sheet((u, v, o) => cape(u * 2 - 1, v, 0, o), 6, 6, { thick: 0.012, flip: true }), { bone: 'cape0', abs: true, skin: cs, mat: M.cloth, tint: true, ao: '', pat: 'weave', pal: 'cream', fold: 5, uv: (_p, u, v) => [u * 0.9, (1 - v) * 1.35 - 0.10] });
  for (const [v, n, l, w, e] of [[0.14, 5, 0.150, 0.064, 0], [0.985, 7, 0.120, 0.056, 0]] as const) for (let i = 0; i < n; i++) { const x = ((i + 0.5 + (e - 0.25) * 0.6) / n) * 2 - 1, k = cs(0, v); cape(x, v - 0.03, 0, P1); cape(x, v, 0, P2); const g = P2.clone().sub(P1).normalize().addScaledVector(new V3(x, 0, 0), 0.30).normalize(), nn = new V3(x * 0.45, 0.25, -1).normalize(); tuft((o) => cape(x, v, 0.004, o), nn, g, l * (1 + 0.14 * (((i * 5) % 3) - 1)), w, () => k, 2, v > 0.5 ? 1 : 0.35, 0.22); }
  // ---- arms: bare down to the elbow, then strips of hide, and fur where the strips begin
  b.both((s, t) => {
    limb(b, d, 'arm', s, [[-0.07, 0.034], [0.02, 0.050], [0.18, 0.048], [0.36, 0.041], [0.48, 0.036], [0.60, 0.038], [0.74, 0.034], [0.93, 0.027]], { mat: M.skin, color: SKIN, ao: '', seg: 7 }); const A = 'armL' + t;
    b.add(loft([{ y: -0.172, w: 0.031 }, { y: -0.166, w: 0.036 }, { y: -0.120, w: 0.039 }, { y: -0.062, w: 0.046 }, { y: -0.026, w: 0.047 }, { y: -0.018, w: 0.042 }], { seg: 10, sub: 1 }), { bone: A, mat: M.thread, color: PAL.hide, along: (_p, _u, v) => v * 5, ao: '' }); b.add(rod(0.0485, 0.0485, -0.054, -0.030, 9, 0.004), { bone: A, mat: M.cloth, tint: true, ao: '' });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, x = sin(a), z = cos(a); b.add(spike([[x * 0.036, -0.016, z * 0.036], [x * 0.056, -0.006, z * 0.056], [x * 0.066, 0.018, z * 0.066], [x * 0.064, 0.048, z * 0.064]], 0.028, { th: 0.5, up: new V3(x, 0.1, z).normalize(), calm: 0.5, steps: 2 }), { ...F, bone: A, color: PAL.fur, fine: i % 2 > 0 }); }
    /* the fur goes a hand's breadth down the arm: what comes through the pelt when she reaches out is fur too */ b.add(loft([{ y: -0.118, w: 0.047 }, { y: -0.112, w: 0.054 }, { y: -0.040, w: 0.056 }, { y: 0, w: 0.046 }], { seg: 9, sub: 1 }), { bone: 'armU' + t, mat: M.felt, color: PAL.fur, ao: '' }); hand(b, s, 1.18, SKIN);
  });
  // ---- legs: dark wool, boots of dark hide laced with a lighter one, an edge of fur
  b.both((s, t) => {
    limb(b, d, 'leg', s, [[-0.08, 0.062], [0.05, 0.075], [0.26, 0.070], [0.46, 0.055], [0.60, 0.054], [0.74, 0.044]], { mat: M.wool, color: PAL.deep, ao: '', seg: 7 }); boot(b, d, s, { color: PAL.boot, mat: M.leather, shaft: 0.150, w: 0.050, len: 0.150, ankle: 0.046, top: 0.060, heel: 0.018, toe: 0.010, point: 0.18, crease: 0.9, soleColor: '#2a1d22' });
    const B = 'legL' + t, y = d.ankleY + d.legL, top = 0.240 - y; for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * TAU, x = sin(a), z = cos(a), r = 0.056; b.add(spike([[x * (r - 0.008), top + 0.006, z * (r - 0.008)], [x * (r + 0.024), top - 0.006, z * (r + 0.024)], [x * (r + 0.032), top - 0.042, z * (r + 0.032)], [x * (r + 0.024), top - 0.088, z * (r + 0.024)]], 0.036, { th: 0.5, up: new V3(x, 0.2, z).normalize(), calm: 0.6, steps: 2 }), { ...F, bone: B, color: PAL.fur, fine: i % 4 > 0 }); }
    for (const [h, r] of [[0.114, 0.0520], [0.146, 0.0545]] as const) b.add(loft([{ y: -0.008, w: r - 0.006 }, { y: -0.005, w: r + 0.002 }, { y: 0.005, w: r + 0.002 }, { y: 0.008, w: r - 0.006 }], { seg: 7, sub: 1 }), { bone: B, at: [0, h - y, 0], rot: [0.20, 0, s * 0.14], mat: M.leather, color: '#b98a5e', ao: '', fine: true });
  });
  // ---- what she carries
  spear(b); ribbon(b, 'rib', 3, RIB.map(onBow), (t) => 0.019 + 0.014 * t, { mat: M.cloth, tint: true, ao: '', nv: 6, thick: 0.008, cut: 0.22, side: [0.3, 0, 1] }); ribbon(b, 'rit', 2, RIB2.map(onBow), (t) => 0.016 + 0.010 * t, { mat: M.cloth, color: PAL.red, ao: '', nv: 5, thick: 0.008, cut: 0.22, side: [-0.3, 0, 1] });
  props(b, d);
}
/** a tooth of ice hanging by its root: four faces, point down */
function tooth(r: number, l: number): THREE.BufferGeometry { const q: P3[] = [[r, -l * 0.28, 0], [0, -l * 0.28, r], [-r, -l * 0.28, 0], [0, -l * 0.28, -r]]; return cut([0, 1, 2, 3].flatMap((i): P3[][] => [[q[i], q[(i + 1) % 4], [0, -l, 0]], [q[i], q[(i + 1) % 4], [0, 0, 0]]]), [0, -l * 0.3, 0]); }
/** a thin braid: a cord that leans left and right in turn and is pinched between, wound with red thread in two places. Without a chain it lies on her head and leans up and down instead */
function plait(b: FigureBuilder, f: (t: number) => P3, chain: string, links: number, reach: number, n: number, r: number, seg = 4, ax: 0 | 1 = 0): void {
  const pts = Array.from({ length: n * 2 + 1 }, (_, i): P3 => { const p = f(i / (n * 2)), k = i % 2 ? (i % 4 === 1 ? 1 : -1) * r * (ax ? 0.16 : 0.20) : 0; return ax ? L([p[0], p[1] + k, p[2]]) : [p[0] + k, p[1], p[2]]; }), R = (t: number): number => r * (1 - (ax ? 0.16 : 0.36) * t) * (ax && (t > 0.98 || t < 0.01) ? 0.02 : t > 0.97 || t < 0.02 ? 0.3 : ax ? 0.66 + 0.34 * abs(sin(t * n * PI)) : 0.74 + 0.26 * abs(sin(t * n * PI)));
  b.add(tube(pts, R, seg, n * 2, 0.9, [0, 0, 1]), { bone: chain ? chain + '0' : 'head', abs: true, mat: M.hair, color: (_p, _u, v) => mix(PAL.hair, PAL.hairS, pow(1 - abs(sin(v * n * PI)), 0.8)), ao: '', uv: () => [0.5, 0.52], along: 0.4, fine: !chain, skin: chain ? (_u, v) => link(chain, links, v * reach) : undefined });
  if (chain) for (const t of [0.46, 0.86]) { const p = f(t), q = f(t + 0.02); b.add(rod(r * (1.10 - 0.36 * t), r * (1.06 - 0.36 * t), -0.020, 0.020, 5, 0), { bone: chain + '0', abs: true, at: p, rot: [-Math.atan2(q[2] - p[2], p[1] - q[1]), 0, Math.atan2(q[0] - p[0], p[1] - q[1])], mat: M.thread, color: PAL.red, along: 4, ao: '', skin: () => link(chain, links, t * reach), fine: true }); }
}

// ------------------------------------------------------------------------------------------------ how she moves
/** puts the right hand at x, y, z (arm lengths, upper frame) with the spear through it: pitch (− = up), yaw, where the two hands hold */
function take(p: Pose, x: number, y: number, z: number, bp: number, bw = 0, g0 = 0, g1 = 0.34): void { const k = g0 / ARM, c = cos(bp); p.bx = x - k * sin(bw) * c; p.by = y + k * sin(bp); p.bz = z - k * cos(bw) * c; p.bp = bp; p.bw = bw; p.br = 0; p.g0 = g0; p.g1 = g1; p.rn = 1; p.dr = p.ar = 0; }
/** The spear stands on the ground beside her; `lean`: how far it tips outward, `sink`: how far she has gone down (her hand slides down the shaft by as much), `far` 1: at arm's length */
function planted(p: Pose, lean = 0.06, sink = 0, far = 0): void { take(p, lerp(-0.90, -1.12, far), lerp(-0.33, -0.20, far), lerp(0.40, 0.36, far), -PI / 2 + 0.03, 0, 0.13 + 0.055 * far - sink, 0.34); p.bz += 0.01; p.bx -= lean * 0.6; p.br = 0; p.bw = -lean; p.er = 0.15; }
/** the left hand does what it likes */
const free = (p: Pose, x: number, y: number, z: number, el = 0.1): void => { p.lb = 0; p.lx = x; p.ly = y; p.lz = z; p.el = el; };
/** what a stroke looks like: 0 drawn back … 1 stretched out */
const THRUST = track([0, 0.25], [0.055, 1, 'out'], [0.150, 0.97], [0.34, 0.42, 'io'], [0.46, 0.34]);

const PERF: HeroSpec['perf'] = {
  /** Leap. Down into the knees, up and over with the spear above her head, and then all of it comes down on one point */
  a: { dur: 0.66, in: 0.03, out: 0.20, wait: 0.05, run(p, t, f) {
    const ar = f.arNow, c = smooth(0, 0.05, t) * (1 - smooth(0.05, 0.10, t)), u = clamp01((t - AIR.a) / (LANDS.a - AIR.a)), air = t > AIR.a && t < LANDS.a ? 1 : 0, arc = 4 * u * (1 - u), dive = smooth(0.42, 0.95, u), hit = smooth(LANDS.a - 0.01, LANDS.a + 0.02, t), up = smooth(0.50, 0.66, t), k = hit * (1 - up), rise = smooth(0.05, 0.13, t) * (1 - dive);
    p.uy = ar; p.cy = ar - 0.55 * rise - 0.25 * k; p.ny = ar; p.hyw = 0; p.cr = 0; p.nr = 0; p.lift = 1.10 * arc * air; p.cp = 0.50 * c - 0.50 * rise + 0.95 * dive * (1 - hit) + 0.62 * k; p.hp = -0.20 * rise + 0.55 * dive * (1 - hit) + 0.20 * k; p.np = -0.10 * c - 0.05 * rise - 0.10 * dive * (1 - hit) - 0.42 * k + 0.25 * dive * (1 - hit);
    p.hy += -0.20 * c - 0.30 * k + 0.05 * rise; p.hz += 0.08 * k;
    // the spear: back over the shoulder like a javelin, the free hand on the prey; then both hands, point first
    const x = lerp(lerp(-0.40, -0.68, rise), lerp(-0.56, -0.44, hit), dive), y = lerp(lerp(-0.10, 0.86, smooth(0.03, 0.13, t)), lerp(0.50, 0.16, hit), dive), z = lerp(lerp(-0.25, -0.34, rise), lerp(0.66, 0.70, hit), dive), bp = lerp(lerp(-0.25, 0.10, rise), lerp(0.95, 0.98, hit), dive); take(p, x, y, z, bp, lerp(0, 0.10, rise), lerp(0.02, 0.10, dive), lerp(0.36, 0.44, dive)); p.er = 0.8; p.el = 0.5; free(p, 0.30, lerp(-0.2, 0.22, rise), 0.92, 0.5); p.lb = max(dive, hit, 1 - smooth(0.02, 0.10, t)); p.gl = -0.5 * rise;
    p.flx = 0.01; p.frx = -0.01; p.flw = 0.05; p.frw = -0.10; p.flz = 0.16 * c + 0.20 * rise - 0.10 * dive * (1 - hit) + 0.26 * k; p.fly = (0.34 * rise + 0.16 * dive) * air; p.flp = (0.35 * rise + 0.9 * dive) * air; p.frz = -0.12 * c - 0.34 * rise - 0.34 * dive * (1 - hit) - 0.26 * k; p.fry = (0.20 * rise + 0.34 * dive) * air + 0.03 * k; p.frp = 0.5 * c + 1.1 * air + 1.15 * k;
    f.rush = air * (0.60 * (1 - smooth(0.05, 0.28, u)) + 0.80 * smooth(0.80, 0.97, u)); f.rushDir = ar; if (air && u > 0.35) { f.long = 1 + 0.22 * dive; f.wide = 0.85; } f.want = t < 0.12 ? 'determined' : 'shout'; if (k > 0.5 && t > 0.44) f.want = 'determined'; if (f.cue(AIR.a)) f.kick(3.2); if (f.cue(LANDS.a)) f.kick(-3.4); } },
  /** Hold It. The spear goes out like a finger, and one word goes with it */
  b: { dur: 0.46, in: 0.03, out: 0.17, wait: 0.08, run(p, t, f) {
    const ar = f.arNow, w = smooth(0, 0.08, t) * (1 - smooth(0.08, 0.14, t)), o = ease.out(clamp01((t - 0.08) / 0.08)), r = t > 0.15 ? ring(t - 0.15, 7, 16) * 0.05 : 0; p.uy = ar; p.cy = ar - 0.80 * w + 0.72 * o; p.ny = ar; p.np = 0.02 - 0.10 * o; p.cp = -0.12 * w + 0.20 * o; p.hy -= 0.05 * w + 0.07 * o; p.hz += -0.05 * w + 0.09 * o; take(p, lerp(-0.72, -0.20, o), lerp(0.20, 0.06, o) + r, lerp(-0.42, 0.94, o), lerp(-0.60, -0.05, o) - r * 2, lerp(0.30, 0.03, o), 0.05, 0.34); p.er = 0.6;
    free(p, lerp(0.50, 0.62, o), lerp(0.05, -0.52, o), lerp(0.62, -0.42, o), 0.5); p.gl = 0.7; p.flz += 0.16 * o; p.frz -= 0.15 * o; p.frp += 0.35 * o; f.long = 1 + 0.16 * smooth(0.08, 0.12, t) * (1 - smooth(0.14, 0.22, t)); f.want = o > 0.2 ? 'shout' : 'determined'; if (f.cue(0.12)) f.kick(1.6); } },
  /** Howl. First down to where the breath is, then the whole of her is a throat */
  c: { dur: 0.95, in: 0.05, out: 0.22, wait: 0.12, run(p, t, f) {
    const c = smooth(0, 0.12, t) * (1 - smooth(0.13, 0.26, t)), h = smooth(0.13, 0.30, t), v = sin(f.t * 44) * 0.008 * h; planted(p, 0.18, 0.18 * c + 0.05 * h); p.uy = 0; p.hy += -0.15 * c - 0.03 * h; p.hz += 0.03 * c + 0.05 * h; p.cp = 0.46 * c - 0.48 * h + v; p.hp = -0.10 * h; p.cy = 0.20 * h; p.np = 0.40 * c - 1.16 * h + v; p.ny = 0.10 * h; p.nr = 0; p.cr = 0;
    p.bx = lerp(p.bx, p.bx - 0.16, h); free(p, lerp(0.30, 0.96, h), lerp(-0.45, -0.12, h), lerp(0.55, -0.10, h), lerp(0.2, 0.6, h)); p.gl = lerp(0.8, -0.75, h); p.wl = -0.35 * h; p.flz += 0.10 * h; p.frz -= 0.10 * h; p.flx += 0.03 * h; f.want = t > 0.14 ? 'dizzy' : 'determined'; f.wink = 0; if (f.cue(0.15)) f.kick(3.0); if (f.cue(0.34)) f.kick(0.6); } },
  /** Fimbulwinter. The spear turns over in the air, she comes down on it with both hands, and winter starts there */
  r: { dur: 1.86, in: 0.05, out: 0.26, wait: 0.22, run(p, t, f) {
    const ar = f.arNow, up = smooth(0.02, 0.22, t), hop = sin(clamp01((t - 0.22) / 0.20) * PI), /* her feet stay on the ground for as long as the player aims */ off = smooth(0.214, 0.26, t), dn = ease.in(clamp01((t - 0.30) / 0.12)), k = smooth(0.38, 0.44, t) * (1 - smooth(1.60, 1.84, t)), see = smooth(0.58, 0.78, t), tr = k * sin(f.t * 52) * 0.006 * (1 - see); f.st.winter = smooth(0.40, 0.46, t) * (1 - smooth(1.44, 1.74, t));
    p.uy = ar; p.cy = ar; p.ny = ar; p.cr = p.nr = 0; p.hyw = 0; p.lift = 0.30 * hop * (1 - dn); p.hy += 0.03 * up * (1 - dn) - 0.31 * k; p.hz += 0.02 * k; p.cp = -0.30 * up * (1 - dn) + 0.50 * k - 0.16 * see * k; p.hp = 0.12 * k; p.np = lerp(-0.45 * up, lerp(0.50, -0.42, see), smooth(0.36, 0.44, t));
    // the spear turns beside her, never through her; then point down, both hands at the top of the shaft; the ground decides how high they end
    const y = lerp(lerp(-0.20, 0.80, up), 0.20 - 0.02 * see, dn) + tr, z = lerp(lerp(0.50, 0.68, up), 0.76, dn); take(p, lerp(lerp(-0.86, -0.36, smooth(0.09, 0.22, t)), -0.62, dn), y, z, lerp(lerp(0.4, PI / 2 - 0.05, smooth(0, 0.16, t)), PI / 2 - 0.10, dn), 0.16 * dn, lerp(0.10, 0.32, dn), lerp(0.30, 0.16, dn)); p.lb = smooth(0.11, 0.20, t); p.er = 0.75; p.el = 0.75;
    p.flz = 0.04 * up + 0.28 * k; p.frz = -0.06 * up - 0.24 * k; p.fry = 0.05 * off * (1 - dn) + 0.02 * k; p.frp = (0.14 * up + 0.56 * off) * (1 - dn) + 1.15 * k; p.flp = 0.5 * off * (1 - dn) * (1 - k); p.fly = 0.04 * off * (1 - dn); p.flx = 0.02; p.frx = -0.02;
    f.want = t < 0.30 ? 'determined' : t < 0.70 ? 'effort' : t < 1.45 ? 'shout' : 'determined'; f.rush = 0.35 * (t > 0.30 && t < 0.42 ? 1 : 0); f.rushDir = ar; if (f.cue(0.24)) f.kick(2.4); if (f.cue(LANDS.r)) f.kick(-4.2); } },
  /** On his back: low over his neck, one hand in the fur, the spear level along his side. She rises and sinks with his stride (f.st.beat, set by whoever steers him) */
  ride: { dur: 9, hold: true, in: 0.16, run(p, t, f) {
    const s = f.st; if (s.dir !== undefined) f.hipYaw = f.object.rotation.y = s.dir; const b = s.beat ?? sin(f.t * 15), fast = clamp01(s.gallop ?? 1), H = (s.seat ?? 0.72) - D.hipY - (f.grow.leg - 1) * (D.legU + D.legL); p.lift = 0; p.hx = 0; p.hyw = 0; p.hr = 0; p.hz = -0.06; p.hp = 0.34 * fast - 0.06 * b; p.hy = H + 0.078 + 0.022 * b * fast; p.cp = lerp(0.10, 0.74, fast) - 0.07 * b * fast; p.cy = -0.14; p.cr = 0; p.uy = 0; p.np = lerp(-0.02, -0.34, fast) + 0.05 * b * fast; p.ny = 0; p.nr = 0;
    const fy = (s.seat ?? 0.72) - 0.42; p.flx = 0.090; p.frx = -0.090; p.fly = p.fry = fy; p.flz = p.frz = -0.05 - 0.05 * fast; p.flp = p.frp = 0.15; p.flw = 0.30; p.frw = -0.30; take(p, -0.62, -0.56 + 0.03 * b, 0.20, 0.04 + 0.03 * b, 0.05, 0, 0.34); p.er = 0.3; free(p, 0.20, -0.58, 0.72, 0.3); p.gl = 0.8; f.want = fast > 0.5 ? 'smirk' : 'neutral'; } },
  land: { dur: 0.48, in: 0.01, out: 0.24, run(p, t, f) { const d = 1 - smooth(0.12, 0.42, t); p.hy -= 0.27 * d; p.cp += 0.50 * d; p.np -= 0.34 * d; p.flz += 0.22 * d; p.frz -= 0.22 * d; p.frp += 1.1 * d; take(p, -0.62, lerp(-0.60, -0.30, 1 - d), lerp(0.10, 0.40, 1 - d), lerp(-0.25, -PI / 2, 1 - d), 0, 0, 0.34); free(p, 0.34, -0.96, 0.62, 0.2); f.want = 'determined'; if (f.cue(0.001)) f.kick(-3.0); } },
  cheer: { dur: 1.25, in: 0.06, out: 0.24, run(p, t, f) { const c = smooth(0, 0.12, t) * (1 - smooth(0.12, 0.20, t)), o = smooth(0.13, 0.26, t) * (1 - smooth(0.92, 1.2, t)), j = sin(clamp01((t - 0.13) / 0.34) * PI); p.hy -= 0.12 * c; p.lift = 0.22 * j; p.uy = 0; p.cy = -0.20 * o; p.cp = 0.20 * c - 0.14 * o; p.np = 0.10 * c - 0.30 * o; p.cr = -0.10 * o; take(p, lerp(-0.70, -0.62, o), lerp(-0.25, 0.92, o) + 0.03 * sin(t * 26) * o, lerp(0.35, 0.16, o), -PI / 2 + 0.28 * o, -0.35 * o, 0.13, 0.34); p.er = 0.6 * o; free(p, lerp(0.5, 0.46, o), lerp(-0.7, 0.02, o), lerp(0.1, 0.42, o), 0.3); p.gl = 1; p.fly = 0.16 * j; p.flp = 0.7 * j; p.fry = 0.05 * j; p.frp = 0.8 * j; p.flz = 0.10 * j; f.want = t > 0.12 ? 'shout' : 'smirk'; if (t > 0.55) f.want = 'smirk'; if (f.cue(0.13)) f.kick(2.6); if (f.cue(0.47)) f.kick(-2.0); } },
  /** two fingers from the brow; she does not wave */
  hello: { dur: 1.3, in: 0.14, out: 0.28, run(p, t, f) { const o = smooth(0.34, 0.50, t); planted(p, 0.10); p.uy = p.cy = 0.12; p.nr = -0.10; p.np = 0.05 - 0.10 * o; free(p, lerp(0.34, 0.66, o), lerp(0.52, 0.56, o), lerp(0.50, 0.62, o), 0.7); p.pl = 1; p.gl = 0.5; p.hr = -0.05; p.hx = -0.03; f.want = 'smirk'; f.gaze = [0, 0.3]; if (f.cue(0.40)) f.kick(0.8); } },
  mend: { dur: 1.0, in: 0.10, out: 0.24, run(p, t, f) { const h = smooth(0.06, 0.20, t) * (1 - smooth(0.78, 0.98, t)), s = sin(t * 30) * 0.02 * h; planted(p, 0.06, 0.24 * h); p.hy -= 0.22 * h; p.cp = 0.36 * h; p.np = 0.22 * h; p.flz += 0.14 * h; p.frz -= 0.14 * h; p.frp += 0.9 * h; free(p, 0.16 + s, -0.34 + s, 0.86, 0.4); p.gl = -0.3; p.ny = p.cy = p.uy = 0; f.want = t > 0.7 ? 'smirk' : 'focused'; } },
  /** the spear to the sky and one howl; then it is just another evening */
  victory: { dur: 9, hold: true, in: 0.10, run(p, t, f) {
    const c = smooth(0, 0.12, t) * (1 - smooth(0.13, 0.22, t)), j = sin(clamp01((t - 0.14) / 0.42) * PI), o = smooth(0.14, 0.30, t) * (1 - smooth(1.45, 1.85, t)), w = smooth(1.45, 1.95, t), br = sin(f.t * 1.9); p.lift = 0.34 * j; p.uy = 0;
    if (w < 1) { p.hy += -0.13 * c; p.cp = 0.24 * c - 0.26 * o; p.np = 0.14 * c - 0.56 * o; p.cy = -0.16 * o; p.cr = -0.10 * o; take(p, lerp(-0.72, -0.57, o), lerp(-0.30, 0.98, o), lerp(0.40, 0.10, o), -PI / 2 + 0.16 * o, -0.22 * o, 0.13, 0.34); p.er = 0.5 * o; free(p, lerp(0.5, 0.80, o), lerp(-0.7, 0.20, o), lerp(0.1, 0.10, o), 0.6); p.gl = -0.5; p.fly = 0.18 * j; p.flp = 0.7 * j; p.fry = 0.06 * j; p.frp = 0.8 * j; }
    if (w > 0) { const q = PQ.copy(p); planted(q, 0.16); q.hx = -0.055; q.hr = -0.11; q.hy = -0.018 + 0.004 * br; q.hyw = 0.10; q.cr = 0.10; q.cp = -0.05 + 0.02 * br; q.cy = q.uy = 0.14; q.np = -0.06; q.ny = -0.05; q.nr = -0.10; q.flx = 0.085; q.flz = 0.08; q.flw = 0.55; q.frx = 0.02; q.frw = -0.10; free(q, 0.60, -0.72, 0.10, 0.9); q.wl = 0.6; q.gl = 0.3; p.mix(q, w); }
    f.want = t > 0.18 && t < 1.5 ? 'dizzy' : t < 3.6 ? 'happy' : 'smirk'; if (f.cue(0.14)) f.kick(3.0); if (f.cue(0.56)) f.kick(-2.4); } },
  /** down on one knee, holding on to the spear */
  defeat: { dur: 9, hold: true, in: 0.45, run(p, t, f) { const s = ease.io(clamp01(t / 0.8)), br = sin(f.t * 2.2); p.hx = 0; p.hr = 0; p.hyw = 0; p.hy = -0.30 * s + 0.006 * br; p.hz = -0.02; p.cp = 0.40 * s + 0.03 * br; p.np = 0.52 * s; p.ny = -0.08; p.nr = 0.08; p.cy = p.uy = 0; p.flz = 0.24 * s; p.frz = -0.22 * s; p.frp = 1.15 * s; p.fry = 0.02 * s; take(p, -0.10, 0.20, 0.86, -PI / 2, 0, 0.17 - 0.12 * s, 0.02 - 0.12 * s); p.lb = 1; p.er = p.el = 0.5; f.want = 'sad'; } },
};
const PQ = new (class { /* a second pose to blend toward, made on first use */ private p: Pose | null = null; copy(o: Pose): Pose { this.p ??= new (o.constructor as new () => Pose)(); return this.p.copy(o); } })();

/** Where Grim stands beside her while she rests, in her own frame (+x = her left, figure units), and which way he looks compared with her: his head under her hand, his rump out to the side, so that from behind they are two shapes. And where he trots when she walks. */
export const BESIDE = { x: 0.92, z: -0.46, turn: -0.62 } as const, HEEL = { x: 0.80, z: -0.55, turn: 0 } as const;
/** Her left hand lies on a point of the world: the top of the wolf's head. w 0..1 */
export function handOn(f: HeroFigure, at: THREE.Vector3, w: number): void { const s = f.st; s.px = at.x; s.py = at.y; s.pz = at.z; s.pat = w; }
/** How high the saddle is over her own ground (figure units) while `ride` is held, and the way he faces (world): she sits on him, so her hips turn when he does. beat −1..1 = where he is in his stride, gallop 0..1 = how low she lies */
export function seatOn(f: HeroFigure, h: number, dir: number, beat = 0, gallop = 1): void { const s = f.st; s.seat = h; s.dir = dir; s.beat = beat; s.gallop = gallop; }

export const ylva: HeroSpec = {
  id: 'ylva', name: 'Ylva', dims: D, weapon: W, face: FACE, side: 0.55, grow: SIZE,
  style: { cycle: 2.0, stride: 0.56, lift: 0.20, bounce: 0.030, lean: 0.34, width: 0.85, sway: 0.9, stance: 0.10 },
  stand: { side: -1, hip: 0.15, step: 1.5, out: 1.0, turn: 0.60, elbows: [0.9, 0.5] }, bones: FUR, chains: CHAINS, balls: [{ bone: 'chest', at: [0, 0.80, -0.03], r: 0.175 }],
  build, perf: PERF,
  idle(p, t, f) {
    // all her weight on the right leg, the other one put out with its toes turned; the spear at arm's length, and the left hand on him, or on her hip when he is not there
    who = f; const br = sin(f.t * 1.9), pat = f.st.pat ?? 0; planted(p, 0.10 + 0.01 * br, 0.018, 1); p.hx -= 0.045; p.uy = p.cy = 0.12 + 0.4 * p.cy; p.cp -= 0.05; p.np -= 0.09;
    free(p, 0.37, -0.66 + 0.01 * br, 0.06, 1.0); p.gl = -0.15; p.wl = 0.5;
    if (pat > 0.01) { const q = smooth(2.2, 3.4, t % 11) * (1 - smooth(7.2, 8.4, t % 11)); p.ny = lerp(p.ny, 0.56, q); /* she looks down at him with her eyes, not with her whole head: seen from above there must be a face */ p.np = lerp(p.np, -0.06, q); p.nr = lerp(p.nr, 0.12, q); p.cr += 0.04 * q; p.cp += 0.05 * q; free(p, 0.80, -0.30, 0.44, 0.45); p.wl = 0; p.gl = -0.45 + 0.25 * sin(f.t * 5.2); if (q > 0.5) { f.want = 'happy'; f.gaze = [0.7, -0.5]; } }
    else if (t > 5) { const k = (t - 5) % 12, w = smooth(0, 0.5, k) * (1 - smooth(3.4, 4.0, k)); if (w > 0) { p.nr = lerp(p.nr, 0.12, w); p.ny = lerp(p.ny, sin(k * 1.3) * 0.7, w); p.np = lerp(p.np, -0.12, w); f.want = 'smirk'; } }
  },
  /** level at the hip, point forward: she runs like somebody who is already there */
  carry(p, _t, f) { const b = sin(f.phase * 2 * TAU), s = sin(f.phase * TAU); take(p, -0.60, -0.62 + 0.03 * b, 0.10 + 0.08 * s, 0.07 + 0.03 * b, 0.10 + 0.03 * s, 0, 0.34); p.er = 0.25; p.lb = 0; p.lx = 0.42; p.ly = -0.60 + 0.14 * max(0, -s); p.lz = 0.05 - 0.62 * s; p.el = 0.15; p.gl = 0.5; },
  attack(p, i: FigInput, ar, f) {
    const s = f.st, T = max(0.24, i.shotPeriod), age = i.shotAge; if (age < (s.age ?? 99) - 1e-4) { s.n = ((s.n ?? -1) + 1) % 3; s.hot = 1; } s.age = age; const n = s.n ?? 0, live = age < T + 0.5, coil = live && i.hasTarget ? smooth(T * 0.58, T * 0.97, age) : 0, h = live ? THRUST(age / min(1, T / 0.62)) : 0.34, out = smooth(0.42, 1, h), gone = live ? 0 : 1, still = 1 - f.mv, up = i.up ? 1 : 0, pk = live ? smooth(0, 0.03, age) * (1 - smooth(0.09, 0.17, age)) : 0;
    p.uy = ar; p.lb = 1; p.ny = ar; p.nr = -0.06; p.np = 0.05 - 0.10 * out - 0.30 * up * out; const z = lerp(lerp(0.02, -0.46, coil), 0.96, out), pitch = -0.72 * up * (0.5 + 0.5 * out);
    if (n === 0) { p.cy = ar + lerp(lerp(-0.72, -1.15, coil), 0.42, out); p.cp += lerp(0.06 - 0.06 * coil, 0.30, out); take(p, lerp(-0.34, -0.10, out), lerp(lerp(-0.42, -0.50, coil), -0.14, out) + 0.35 * up * out, z, -0.03 - 0.04 * coil + pitch, lerp(0.10, 0.02, out), 0, lerp(0.38, 0.20, out)); }
    else if (n === 1) { p.cy = ar + lerp(lerp(-0.70, -1.05, coil), 0.50, out); p.cp += lerp(0.02 - 0.14 * coil, 0.36, out); p.er = 0.9; take(p, lerp(-0.42, -0.14, out), lerp(lerp(0.02, 0.34, coil), 0.20, out) + 0.25 * up * out, z - 0.04, lerp(0.06 + 0.06 * coil, 0.13, out) + pitch, lerp(0.12, 0.02, out), 0, lerp(0.38, 0.22, out)); }
    else { p.cy = ar + lerp(lerp(-0.80, -1.35, coil), 0.86, out); p.cp += lerp(0.10, 0.44, out); take(p, lerp(-0.40, -0.04, out), lerp(lerp(-0.34, -0.44, coil), -0.06, out) + 0.35 * up * out, z + 0.10 * out, -0.02 + pitch, lerp(0.12, 0.0, out), lerp(0, -0.10, out), lerp(0.38, 0.30, out)); p.lb = 1 - smooth(0.5, 0.75, h); p.lx = 0.55; p.ly = 0.12; p.lz = -0.72; p.el = 0.7; p.gl = -0.7; }
    p.el = max(p.el, 0.25); const lu = (n === 2 ? 1.25 : 1) * out * still; p.hy += -0.055 * still - 0.10 * lu - 0.03 * coil * still; p.hz += 0.15 * lu - 0.07 * coil * still; p.flz += still * (0.05 + 0.20 * out * (n === 2 ? 1.2 : 1)); p.frz -= still * (0.06 + 0.17 * out); p.frp += 0.65 * lu; p.hp += 0.10 * lu; p.cr += 0.05; p.lift += up * 0.34 * sin(clamp01(age / 0.30) * PI) * (live ? 1 : 0);
    f.long = 1 + pk * (n === 2 ? 0.40 : 0.32); f.wide = 1 - 0.25 * pk; f.rush = max(f.rush, 0.45 * pk * still); f.rushDir = ar; if (s.hot && age > 0.045 && live) { s.hot = 0; f.kick(1.3); } f.want = live && age < 0.16 ? (n === 2 ? 'shout' : 'determined') : gone ? 'smirk' : 'focused';
  },
  /** low as the wolf beside her, one hand almost on the ground */
  dash(p, f) { p.cp = 0.94; p.hp = 0.50; p.np = -0.44; p.hy = -0.20; p.hz = 0.04; p.cy = -0.20; p.uy = 0; take(p, -0.66, -0.10, -0.30, 0.18, 0.10, 0, 0.34); p.er = 0.5; free(p, 0.30, -1.02, 0.62, 0.3); p.gl = -0.5; p.flz = -0.46; p.fly = 0.16; p.flp = 1.3; p.frz = 0.34; p.fry = 0.06; p.frp = -0.15; f.want = 'shout'; },
  /** the spear goes to the left hand while the right one is busy */
  offhand(p) { const r = [p.rx, p.ry, p.rz, p.er, p.gr]; take(p, 0.82, -0.36, 0.34, -PI / 2, 0.10, 0, 0.10); p.g1 = 0; p.lb = 1; p.rn = 0; [p.rx, p.ry, p.rz, p.er, p.gr] = r; },
  early(f, dt) {
    const s = f.st, R = f.rig, I = f.bi;
    // the pelt: stands up when she falls and when winter comes, lies down when she rises, and trembles a little while she runs
    { const l = f.pose.lift, v = (l - (s.lft ?? l)) / dt; s.lft = l; s.cold = damp(s.cold ?? 0, s.winter ?? 0, (s.winter ?? 0) > (s.cold ?? 0) ? 9 : 4, dt); s.winter = 0; s.fur = damp(s.fur ?? 0, clamp(-v * 0.16, -0.20, 0.75) + 0.85 * s.cold + 0.16 * f.dashW + 0.05 * f.mv, 13, dt); const a = s.fur + 0.020 * sin(f.t * 1.9) + (0.05 * f.mv + 0.07 * s.cold) * sin(f.t * 23); R.fk(R.index('furL'), 0, 0, a); R.fk(R.index('furR'), 0, 0, -a); R.fk(R.index('furB'), a * 1.1, 0, 0); R.fk(R.index('shine'), 0, 0, 0, max(0.001, smooth(0.15, 0.75, s.cold) * (1 + 0.05 * sin(f.t * 31)))); f.glow = 1 + 3.0 * s.cold + 0.10 * sin(f.t * 2.3); }
    // the hand on the wolf: wherever he holds his head, it lies there
    const want = (s.pat ?? 0) * (1 - smooth(0.05, 0.4, f.mv)) * (f.aimW > 0.25 || f.perf || f.dashW > 0.1 ? 0 : 1); s.pk = damp(s.pk ?? 0, want, want ? 7 : 16, dt); s.pat = 0; if (s.pk < 0.01) return; const r = f.rig, B = f.bi, g = f.grow.arm;
    P0.set(s.px ?? 0, s.py ?? 0, s.pz ?? 0).applyMatrix4(IM.copy(f.pivot.matrixWorld).invert()); P0.y += 0.040; P0.z += 0.014 * sin(f.t * 5.2); r.anchor(B.armUL, P1); const l = P0.distanceTo(P1), k = s.pk * (1 - smooth(1.02, 1.25, l / ((D.armU + D.armL) * g))); if (k < 0.01) return; P0.lerpVectors(r.pos[B.handL], P0, k); POLE.set(0.75, -0.35, -0.60).applyQuaternion(r.quat[B.chest]); r.limb(B.armUL, B.armLL, P1, P0, D.armU, D.armL, POLE, -1, P2, 1, g); r.fk(B.handL, -0.10 * k, 0, -0.22 * k); for (const n of ['pointL', 'gripL', 'pointL2', 'gripL2'] as const) r.fk(B[n], 0, 0, -(0.16 + 0.10 * sin(f.t * 5.2)));
  },
  /** when winter starts in her, everything loose on her blows upward */
  late(f) {
    f.object.userData.fig = f; /* view/pets.ts lays her hand on the wolf */ const k = f.st.cold ?? 0; if (k < 0.01) return; const r = f.rig;
    GALE.forEach(([c, x, y, z], n) => { for (let i = 0; i < c.pts.length - 1; i++) { const b = r.index(c.name + i), a = c.pts[i], e = c.pts[i + 1], w = sin(f.t * 11 - i * 1.15 + n * 2); D0.set(e[0] - a[0], e[1] - a[1], e[2] - a[2]).normalize().applyQuaternion(r.quat[b]); D1.set(x + 0.28 * w, y, z + 0.16 * sin(f.t * 8.3 - i + n)).normalize().lerp(D0, 1 - k * (i ? 0.92 : 0.70)).normalize(); QA.setFromUnitVectors(D0, D1).multiply(QB.copy(r.quat[b])); r.anchor(b, P0); r.set(b, P0, QA, r.scale[b]); } });
  },
};
const IM = new THREE.Matrix4(), POLE = new V3(), QA = new THREE.Quaternion(), QB = new THREE.Quaternion(), UPY = new V3(0, 1, 0), D0 = new V3(), D1 = new V3();
/** where the cold blows each of them: across, up, forward */
const GALE = ([['tail', 0.10, 1, -0.25], ['braid', -0.55, 1, 0.15], ['cape', 0.25, 0.85, -0.80], ['tabf', 0.10, 0.35, 1]] as const).map(([n, x, y, z]) => [CHAINS.find((c) => c.name === n)!, x, y, z] as const);
