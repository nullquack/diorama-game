/**
 * centipede: the Lindworm. A carved dragon's head with a mane of moss, two front legs, and behind them a walking wall: nine links of slate with light in the joints and standing stones along the back, the last of them a club.
 * It takes the shape of the road its head has already walked. Twenty-one pieces carry the nine links: the sim measures it along those. (The name of the file is older than the monster.)
 */
import { clamp01, lerp } from '@/core/math';
import type { PathSample } from '@/sim/path';
import { chomp, ease, flinch, fract, pulse } from '../anim';
import { dragonHead } from '../dragon';
import { paw, SKY } from '../kit';
import { Leg, type Rig } from '../rig';
import { curve, far, hex, mixc, PAT, prof, Sculpt, ss, vec, type Skin, type V3 } from '../sculpt';
import type { PestModel, PestView, PoseEnv } from '../types';
import { crown, spine } from './parts';
import { crack, falling, glowing, ribbon, rock, slab, STONE } from './stone';

const N = 21, D = 0.40, Z0 = 0.46, H = 0.40, LINKS = 9, TAU = 6.28318;
/* bones: 0 head, 1…21 pieces */ const JAW = 22, LEG = 23 /* 23 24 left, 25 26 right */, MANE = 27 /* left, middle, right */, LIGHT = 30 /* nine, one for every link */, CLUB = 39, NB = 40;
/** the piece that carries link j */ const pieceOf = (j: number): number => 3 + 2 * j;
const zs = Array.from({ length: N }, (_, i) => -(Z0 + i * D));
const PX = new Float32Array(N + 3), PY = new Float32Array(N + 3), PZ = new Float32Array(N + 3), Q: PathSample = { x: 0, z: 0, tx: 0, tz: 0 };
const dist = (k: number): number => (k === 0 ? 0 : Z0 + (k - 1) * D);
/** place bone i so that rest point c lands on (x,y,z) with the given attitude */
function place(r: Rig, i: number, cy: number, cz: number, x: number, y: number, z: number, yaw: number, pitch: number, roll: number, s: number): void { r.root(i, 0, 0, 0, yaw, pitch, roll, s); r.pt(i, 0, cy, cz); const o = r.o + i * 12; r.M[o + 3] = x - r.px; r.M[o + 7] = y - r.py; r.M[o + 11] = z - r.pz; }

/** the tail blow: how far it is bent round (radians over the whole tail) and how high it hangs, by the share of the act. It lands at 0.84, when the sim strikes */
const lash = (p: number): [number, number] => (p < 0.42 ? [-1.25 * ease(p / 0.42), 0.55 * ease(p / 0.42)] : p < 0.84 ? [lerp(-1.25, 4.3, Math.pow((p - 0.42) / 0.42, 1.7)), 0.55 + 0.75 * Math.sin(Math.PI * clamp01((p - 0.42) / 0.42)) - 0.55 * ease((p - 0.60) / 0.24)] : [4.3 - 0.5 * ease((p - 0.84) / 0.16), 0]);
function layout(v: PestView, env: PoseEnv): void {
  const s = v.scale, sy = Math.sin(v.yaw), cy = Math.cos(v.yaw), road = v.road; let ox = 0, oz = 0, use = false;
  if (road) { road.at(Math.max(0, v.s), v.lane, Q); ox = v.x - Q.x; oz = v.z - Q.z; use = Math.hypot(ox, oz) < 4; }
  const curl = v.act === 'curl' ? ease(v.actW) * (1 - ease((v.actP - 0.86) / 0.14) * 0.6) : 0, a0 = v.yaw + Math.PI / 2, R0 = 1.90 * s, cx = v.x - R0 * Math.sin(a0), cz = v.z - R0 * Math.cos(a0); let th = 0;
  const hurry = v.act === 'charge' ? v.actW : 0, rear = (v.act === 'roar' ? v.actW : 0) + (v.act === 'summon' ? 0.6 * v.actW : 0) + 0.20 * v.attack * (0.5 - 0.5 * chomp(v)) + (v.act === 'sweep' ? 0.30 * v.actW : 0), [bend, high] = v.act === 'sweep' ? lash(v.actP) : [0, 0], lw = v.act === 'sweep' ? v.actW : 0; let turn = 0, lx = 0, lz = 0;
  for (let k = 0; k < N + 2; k++) {
    const d = dist(k) * s; let x: number, z: number, tx = sy, tz = cy, y: number, under = 0;
    if (use) { const a = v.s - d; road!.at(Math.max(0, a), v.lane, Q); tx = Q.tx; tz = Q.tz; const f = Math.exp(-d / 2.6); x = Q.x + ox * f; z = Q.z + oz * f; if (a < 0) { const o = Math.min(-a, 0.7); x -= tx * o; z -= tz * o; under = -a; } } else { x = v.x - sy * d; z = v.z - cy * d; }
    y = env.ground(x, z); if (under > 0) y = env.ground(Q.x, Q.z) - Math.max(0, under - 0.35) * 0.95;
    // it swims along the road: a slow S that runs back through the whole body
    const wv = Math.min(1, d / 2) * (0.06 + 0.15 * v.run + 0.03 * hurry) * (1 - v.sleep) * (v.death >= 0 ? Math.max(0, 1 - v.death / 0.8) : 1), w = Math.sin(d * 0.95 - v.walk * 1.25 - v.clock * 0.5) * wv; x += tz * w; z -= tx * w;
    // and it arches: two or three humps travel back along it, the way one draws a worm
    y += Math.pow(Math.max(0, Math.sin(d * 1.45 / s - v.walk * 0.85 - v.clock * 0.35)), 1.4) * (0.10 + 0.30 * v.run) * s * ss(1.0, 2.4, d / s) * (1 - 0.5 * ss(6.5, 8.6, d / s)) * (1 - curl) * (1 - lw) * (1 - v.sleep) * (v.death >= 0 ? Math.max(0, 1 - v.death / 0.6) : 1);
    if (lw > 0.001 && k > 3) { const q = (bend * lw) / (N - 3); turn += q * (0.6 + 0.8 * ((k - 3) / (N - 3))); const h = Math.atan2(tx, tz) + turn, st = D * s; lx -= Math.sin(h) * st; lz -= Math.cos(h) * st; x = lerp(x, lx, lw); z = lerp(z, lz, lw); y += high * lw * s * Math.pow((k - 3) / (N - 3), 1.4); } else { lx = x; lz = z; }
    const L = Math.max(0, 1 - d / (2.8 * s)), lift = Math.pow(L, 1.35) * rear * 1.55 * s; y += lift; if (rear > 0.01) { const back = Math.pow(L, 1.35) * rear * 0.7 * s; x -= tx * back; z -= tz * back; }
    if (curl > 0.001) { if (k > 0) { const R = Math.max(0.62 * s, R0 - (1.15 * s * th) / 6.283); th += ((k === 1 ? Z0 : D) * s) / R; } const R = Math.max(0.62 * s, R0 - (1.15 * s * th) / 6.283), a = a0 + th, gx = cx + R * Math.sin(a), gz = cz + R * Math.cos(a); x = lerp(x, gx, curl); z = lerp(z, gz, curl); y = lerp(y, env.ground(gx, gz) + 0.34 * s * ss(4, 0, k) + 0.25 * s * ss(13, 21, k), curl); }
    PX[k] = x; PY[k] = y; PZ[k] = z;
  }
}
export function centipede(): PestModel {
  const s = new Sculpt(), legs: Leg[] = [], K = 1.98, hide = { lo: hex('#3c4396'), hi: STONE.hi }, bone: Skin = { col: SKY.bone, col2: SKY.boneDeep };
  // ------------------------------------------------ the head: the same skull every dragon has, cut in slate
  const h = dragonHead(s, { at: [0, 0.470, -0.02], k: K, head: 0, jaw: JAW, lo: hide.lo, hi: hide.hi, pale: STONE.dim, ivory: SKY.bone, frill: hex('#8c3350'), frill2: hex('#ff8a5a'), eye: STONE.crack, light: STONE.crack, rim: SKY.gold, under: STONE.lo, fins: false });
  const P = (x: number, y: number, z: number): V3 => [x * K, 0.470 + y * K, -0.02 + z * K];
  // the nose rolls up like the stem of a ship
  { const c: V3 = P(0, 0.150, 0.500), f = curve(Array.from({ length: 13 }, (_, i) => { const t = i / 12, a = -2.05 + 6.9 * t, R = lerp(0.215, 0.050, Math.pow(t, 0.8)); return [0, c[1] + Math.sin(a) * R, c[2] + 0.02 - Math.cos(a) * -R] as V3; })); s.loft({ path: f, up: [1, 0, 0], sec: (t) => { const q = prof([[0, 0.092], [0.4, 0.078], [0.85, 0.046], [1, 0.030]])(t); return [q * 1.15, q]; }, n: 6, m: 15, ts: 'lin' }, { col: SKY.bone, col2: SKY.boneDeep, pat: PAT.stripe, a2: 0.16, uv: (p) => [0, p.v * 6], bone: 0 }); }
  // a spiral of light at either nostril, the sign of this people
  for (const d of [1, -1]) { const c: V3 = P(0.098 * d, 0.030, 0.415), m = far() ? 8 : 14, A: V3[] = [], U: V3[] = []; for (let i = 0; i <= m; i++) { const t = i / m, a = 2.2 + t * 8.6, r = 0.018 + 0.100 * t; A.push([c[0] + (0.022 - 0.02 * t) * d, c[1] + Math.sin(a) * r * 0.86, c[2] + Math.cos(a) * r]); U.push([d, 0.25, 0.1]); } ribbon(s, A, U, (t) => 0.012 + 0.016 * t, { ...glowing(0.18), bone: 0 }); }
  // mane: moss in three locks that swing after the head, roots hanging under it
  const M0: V3 = [0, 0.56, -0.20]; for (let i = 0; i < (far() ? 9 : 15); i++) { const q = far() ? i * 1.75 : i, a = -1.75 + (3.5 * q) / 14, big = i % 3 === 1, l = (big ? 0.78 : i % 3 ? 0.60 : 0.47) * (1 - 0.15 * Math.abs(a) / 1.75), b = a < -0.6 ? MANE + 2 : a > 0.6 ? MANE : MANE + 1, x = Math.sin(a), y = Math.cos(a); s.tuft([x * 0.27, M0[1] + y * 0.20 - 0.04, M0[2] - 0.05 * (i % 2)], [x * 0.95, y * 0.80 + 0.12, -0.85], l, big ? 0.155 : 0.125, [x, y, 0.3], { col: i % 2 ? STONE.mossMid : mixc(STONE.mossMid, STONE.mossLo, 0.5), col2: STONE.moss, bone: b }, { bend: [0, -0.35, -0.1], flat: 0.5 }); }
  for (const [x, l, k] of [[0.20, 0.52, 0.045], [-0.24, 0.42, 0.040], [0.06, 0.34, 0.036], [-0.08, 0.60, 0.046]] as const) s.tube([[x, 0.36, -0.06], [x * 1.3, 0.36 - l * 0.45, -0.16], [x * 1.1 + 0.05, 0.36 - l * 0.62, -0.36]], [k, k * 0.7, 0.006], { col: STONE.earth, col2: STONE.earthLo, pat: PAT.stripe, a2: 0.35, uv: (p) => [0, p.v * 5], bone: x > 0 ? MANE : MANE + 2 }, 4, 4);
  // ------------------------------------------------ what bends: a dark body with fire in it, seen only where the links part
  s.loft({ path: (t) => [0, 0.335, 0.10 - 8.55 * t], sec: (t) => { const q = (1 - 0.48 * ss(0.35, 1, t)) * Math.min(1, 0.55 + t * 9); return [0.400 * q, 0.240 * q, 0.190 * q]; }, n: 8, m: far() ? 21 : 34, ts: 'lin' }, { col: (p) => mixc(mixc(hide.lo, STONE.dim, ss(0.30, 0.12, p.y)), STONE.deep, ss(-0.72, -0.95, p.z)), col2: STONE.crack, pat: PAT.lit, a2: 0.30, uv: (p) => [0, p.z > -0.95 ? 0 : 0.5 + 0.5 * Math.cos(((-p.z - 0.86) / 0.80) * TAU)], bone: spine(zs, 1, 0.5) });
  const WIDE = prof([[0, 0.600], [0.2, 0.730], [0.42, 0.750], [0.7, 0.590], [1, 0.390]]), TALL = prof([[0, 0.530], [0.25, 0.650], [0.45, 0.660], [0.72, 0.510], [1, 0.330]]);
  // ------------------------------------------------ nine links and their standing stones, big and small by turns
  const STAND: [number, number, number, number][] = [[0.34, 0.11, 0.17, -0.05], [0.96, 0.150, 0.290, 0.05], [0.56, 0.120, 0.215, -0.05], [0.30, 0.10, 0.18, 0.06], [0.82, 0.140, 0.260, -0.05], [0.36, 0.10, 0.17, 0.05], [0.64, 0.115, 0.215, 0.03], [0.24, 0.09, 0.14, -0.03], [0.42, 0.090, 0.160, 0.02]];
  for (let j = 0; j < LINKS; j++) {
    const b = pieceOf(j), z = zs[b - 1], t = j / (LINKS - 1), w = WIDE(t), hh = TALL(t), green = j === 2 || j === 5; slab(s, { z, y: 0.065, w, h: hh, f: 0.49, b: 0.46, step: 0.13, thick: 0.085, k: 7, span: 1.52, peak: 0.07, keel: 0.03, from: 0.10, glow: 0.085, lamp: LIGHT + j, bone: b, seed: 30 + j, green: green ? 0.80 : undefined, heat: 0.06 + 0.92 * (1 - t) * 0.95, rim: 0.040, narrow: 0.02, lip: true });
    // ribs: a blade of stone low on either side, pointing out and back. From above they make the outline of the whole worm
    for (const d of [1, -1]) { const a = 1.06, L = lerp(0.40, 0.20, t), q = (k: number, y: number, zz: number): V3 => [d * (Math.sin(a) * w * 0.97 + k), 0.065 + Math.cos(a) * hh + y, z + zz], B = [q(-0.03, 0.05, 0.24), q(-0.03, 0.10, -0.20), q(0.03, -0.14, -0.16), q(0.03, -0.12, 0.18)], tip = q(L, -0.10, -0.34 - 0.3 * L); s.facets([...B, tip], [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]].map((f) => (d > 0 ? f : [f[1], f[0], f[2]])), [0, 0, 0, 0, 1], { col: STONE.mid, col2: STONE.edge, pat: PAT.trim, a2: 0.80, bone: b }); }
    const [l, rx, rz, x] = STAND[j], top = 0.065 + hh * 1.07, sd = j % 2 ? 1 : -1, R = rock(s, [x, top + l * 0.38, z - 0.02 - l * 0.13], [rx, l * 0.62, rz], { seed: 70 + j * 3, n: 0, bone: b, rot: [-0.30 - 0.05 * (j % 3), 0.20 * sd, x * 1.4], cut: [[[1, 0.10, 0.05 * sd], 1], [[-1, 0.14, 0.04], 1], [[0, 0.16, 1], 1], [[0, 0.06, -1], 1], [[0, -1, 0], 1], [[0, 1, 0.55 * sd], 0.80 + 0.03 * (j % 3)], [[0.10, 1, -0.75 * sd], 0.84], ...(far() ? [] : [[[1, 0.1, 0.9], 1.18], [[-1, 0.1, 0.9], 1.22], [[1, 0.05, -0.9], 1.20], [[-1, 0.1, -0.9], 1.16], [[1, 0.9, 0.1], 1.16], [[-1, 0.9, -0.1], 1.20]] as [V3, number][])], rim: 0.024, green: j === 1 || j === 4 ? 0.50 : undefined });
    if (l > 0.4) for (const d of [1, -1]) { const u = rx, g = (y: number, zz: number): V3 => [d * u, y * l * 0.62 - zz * rz * 0.3 * 0, zz * rz - y * l * 0.20], o = { bone: LIGHT + j, mid: 2, lift: 0.010, k: 1 }; crack(s, R, [g(-0.62, -0.08), g(0.66, -0.08)], 0.034, o); if (j % 3 === 1) { crack(s, R, [g(0.62, -0.08), g(0.18, 0.62)], 0.030, o); crack(s, R, [g(0.18, -0.08), g(-0.22, 0.55)], 0.030, o); } else { crack(s, R, [g(0.62, -0.08), g(0.28, 0.58)], 0.030, o); crack(s, R, [g(0.28, 0.58), g(-0.06, -0.08)], 0.030, o); } } // a rune: it says whose it is
    if (green && !far()) for (let i = 0; i < 4; i++) { const a = -0.7 + i * 0.45; s.tuft([Math.sin(a) * w * 1.05, 0.065 + Math.cos(a) * hh * 1.05, z - 0.30 + 0.16 * (i % 2)], [Math.sin(a), 0.9, -0.4], 0.19, 0.050, [0, 0.4, 1], { col: STONE.mossMid, col2: STONE.moss, bone: b }); }
  }
  // ------------------------------------------------ the club
  { const z = zs[N - 1] - 0.16, c: V3 = [0, 0.42, z], R = rock(s, c, [0.450, 0.400, 0.440], { seed: 88, n: 20, bone: N, rough: 0.40, rim: 0.026 }); for (const [x, y, q, l] of [[1, 0.10, 0.05, 0.34], [-1, 0.16, -0.1, 0.30], [0.35, 1, -0.15, 0.36], [-0.45, 0.72, -0.72, 0.30], [0.50, 0.30, -0.95, 0.38], [-0.30, -0.1, -1, 0.26], [-0.55, 0.75, 0.55, 0.24]] as const) { const d = vec.norm([x, y, q]), a = R.at(d, -0.10), X = vec.norm(vec.cross(d, [0.3, 0.2, 0.9])), Y = vec.cross(d, X), n = far() ? 3 : 4, B: V3[] = Array.from({ length: n }, (_, i) => { const e = (i / n) * TAU; return [0, 1, 2].map((m) => a[m] + (X[m] * Math.cos(e) + Y[m] * Math.sin(e)) * 0.150) as V3; }), tip = [0, 1, 2].map((m) => a[m] + d[m] * (l + 0.10)) as V3; s.facets([...B, tip], Array.from({ length: n }, (_, i) => [i, (i + 1) % n, n]), [...Array(n).fill(0), 1], { ...bone, pat: PAT.trim, a2: 2, bone: N }); }
    crack(s, R, [[-0.75, 0.55, 0.45], [-0.25, 0.9, 0.25], [0.15, 0.9, -0.20], [0.70, 0.65, -0.25]], 0.060, { bone: CLUB }); crack(s, R, [[0.10, 0.9, -0.15], [0.05, 0.55, -0.80], [0.25, 0.05, -0.95]], 0.042, { bone: CLUB, mid: 0.2 }); }
  // ------------------------------------------------ two front legs, bowed like a lizard's
  for (const d of [1, -1]) {
    const b = LEG + (d > 0 ? 0 : 2), hip: V3 = [0.40 * d, 0.440, -0.900], knee: V3 = [0.860 * d, 0.600, -1.020], foot: V3 = [0.940 * d, 0, -0.700]; s.limb(hip, knee, 0.185, 0.135, { col: hide.lo, bone: b }, { n: 7, m: 4, belly: 0.1 }); s.limb(knee, [foot[0], 0.13, foot[2] - 0.05], 0.125, 0.100, { col: hide.lo, bone: b + 1 }, { n: 7, m: 4 });
    rock(s, [0.800 * d, 0.640, -1.000], [0.210, 0.165, 0.190], { seed: d > 0 ? 61 : 64, n: 12, bone: b, rough: 0.45, rot: [0, 0, -0.5 * d], rim: 0.022 }); rock(s, [0.930 * d, 0.290, -0.790], [0.135, 0.175, 0.125], { seed: d > 0 ? 66 : 69, n: 10, bone: b + 1, rough: 0.4, rot: [0.35, 0, 0], rim: 0.020 }); paw(s, [foot[0], 0.085, foot[2] + 0.02], [0.18 * d, -0.08, 1], 0.215, { col: hide.lo }, { ...bone, pat: PAT.trim, a2: 2 }, b + 1, { curl: 0.28, spread: 0.55 }); legs.push(new Leg({ hip, knee, foot, bone: b, ph: d > 0 ? 0 : 0.5 }));
  }
  crown(s, [0, h.top[1] + 0.06, 0.10], 0.270, 0); s.paint(0.02, 0.46, 0.55);
  return {
    type: 'centipede', bones: NB, body: s.build(), top: 1.55, head: [0, 0, 0.95, 0.35], foot: [0.95, 1.0], dieDur: 3.6, dust: '#b6b2a6', dust2: '#ffb648', half: 0.7,
    pose(r, v, env) {
      layout(v, env); const s = v.scale, M = (v.mem ??= new Float32Array((N + 1) * 4)), dead = v.death >= 0, t = v.clock, charge = v.act === 'charge' ? v.actW : 0, curl = v.act === 'curl' ? v.actW : 0, roar = (v.act === 'roar' ? v.actW : 0) + (v.act === 'summon' ? 0.6 * v.actW : 0), wind = v.act === 'windup' ? v.actW : 0, sweep = v.act === 'sweep' ? v.actW : 0, c = v.walk / ((v.act === 'charge' ? 1.5 : 1.1) * s), bite = chomp(v) * v.attack, f = Math.max(0, flinch(v));
      /** when the light of link j goes out, and what is left of it */ const out = (j: number): number => 0.25 + j * 0.19, off = (j: number): number => (dead ? 1 - ease((v.death - out(j)) / 0.16) : 1), lie = dead ? ease((v.death - 2.15) / 0.55) : 0;
      for (let k = 0; k <= N; k++) {
        const a = Math.max(0, k - 1), n = k + 1, dx = PX[a] - PX[n], dy = PY[a] - PY[n], dz = PZ[a] - PZ[n]; let yaw = Math.atan2(dx, dz), pitch = -Math.atan2(dy, Math.hypot(dx, dz) + 1e-4), roll = 0, y = PY[k] + H * s; const z = k ? zs[k - 1] : 0;
        if (k === 0) {
          yaw += 0.20 * Math.sin(t * 1.3 + v.seed * 6) * (1 - v.sleep) * (1 - charge) * (dead ? 0 : 1) + 0.12 * Math.sin(v.walk * 1.25 + 1.2) * v.run + v.confuse * 0.5 * Math.sin(t * 3) + 0.10 * Math.sin(t * 31) * roar; roll = 0.10 * Math.sin(t * 1.1 + v.seed * 3) * (1 - v.sleep) + 0.14 * lie;
          pitch = pitch * 0.35 + 0.05 * Math.sin(t * 2.1) - 0.10 + 0.34 * roar * 0.4 - 0.42 * roar * 0.3 + 0.22 * charge + 0.20 * wind - 0.30 * Math.max(0, -bite) + 0.34 * Math.max(0, bite) + 0.24 * v.sleep - 0.18 * f + 0.25 * lie; y += (0.16 - 0.16 * v.sleep - 0.20 * charge - 0.06 * wind + 0.05 * Math.sin(t * 1.7) - 0.24 * lie + 0.10 * Math.max(0, -bite) - 0.10 * Math.max(0, bite)) * s;
        } else {
          // where the road bends, every link lifts its edge a little: stone grates over stone
          const p = Math.max(0, k - 2), q = Math.min(N + 1, k + 2), b = Math.atan2(PX[p] - PX[k], PZ[p] - PZ[k]) - Math.atan2(PX[k] - PX[q], PZ[k] - PZ[q]), turn = Math.atan2(Math.sin(b), Math.cos(b)); pitch -= Math.min(0.20, Math.abs(turn) * 0.16); roll = -turn * 0.16;
          y += Math.sin(c * TAU - k * 0.62) * 0.060 * v.run * s * (1 - curl) - 0.03 * v.sleep * s; roll += Math.sin(v.clock * 5 + k * 0.6) * 0.10 * v.stun; pitch += Math.sin(t * 2.0 - k * 0.45) * 0.014 * (dead ? 0 : 1) + f * 0.10 * Math.sin(k * 1.9);
          if (dead) { const j = (k - 3) / 2, e = ease((v.death - out(j) - 0.05) / 0.28), side = (k >> 1) % 2 ? 1 : -1; roll += side * (0.07 + 0.05 * ((k * 7) % 3)) * e; pitch += 0.05 * side * e; y -= 0.09 * e * s; } // it is only stones now
        }
        place(r, k, H, z, PX[k], y, PZ[k], yaw, pitch, roll, s); M[k * 4] = PX[k]; M[k * 4 + 1] = PY[k]; M[k * 4 + 2] = PZ[k]; M[k * 4 + 3] = yaw;
      }
      for (let j = 0; j < LINKS; j++) if (off(j) > 0.02) r.copy(LIGHT + j, pieceOf(j)); else r.hide(LIGHT + j); if (off(LINKS) > 0.02) r.copy(CLUB, N); else r.hide(CLUB);
      const open = clamp01(0.16 + 0.05 * Math.sin(t * 2.3) + 0.95 * roar * (0.85 + 0.15 * Math.sin(t * 23)) + 0.75 * Math.max(0, -bite) - 0.25 * Math.max(0, bite) + 0.35 * sweep + 0.30 * wind - 0.14 * v.sleep + 0.30 * f) * (1 - 0.9 * charge) * (1 - lie) + (dead ? 0.35 * pulse(v.death / 2.3) : 0); r.joint(JAW, 0, h.hinge[0], h.hinge[1], h.hinge[2], 0.62 * open, 0, 0);
      for (let i = 0; i < 3; i++) { const d = 1 - i; r.joint(MANE + i, 0, 0.18 * d, 0.56, -0.16, -0.22 * v.run - 0.45 * charge + 0.08 * Math.sin(t * 2.6 + i * 1.4) + 0.24 * roar * Math.sin(t * 27 + i), d * (0.12 * v.run + 0.20 * charge - 0.25 * roar) + 0.14 * Math.sin(v.walk * 1.25 - 0.6) * v.run + 0.06 * Math.sin(t * 1.9 + i * 2), d * (-0.12 * roar + 0.15 * lie)); }
      for (let i = 0; i < 2; i++) {
        const l = legs[i], F = l.d.foot, d = i ? -1 : 1, q0 = fract(c + l.d.ph), stride = v.act === 'charge' ? 1.5 : 1.1; let dz: number, up = 0; if (q0 < 0.58) dz = (0.29 - q0) * stride; else { const q = (q0 - 0.58) / 0.42; dz = lerp(-0.29, 0.29, ease(q)) * stride; up = Math.sin(Math.PI * q) * 0.30 * Math.min(1, v.run * 2); } dz *= v.run; if (wind) dz += 0.30 * wind * (i ? 1 : -ease(fract(t * 2))); const raise = roar + 0.4 * sweep;
        r.pt(2, F[0] * (1 - 0.12 * curl) + 0.15 * d * lie, 0, F[2] + dz + 0.15 * raise); const gy = env.ground(r.px, r.pz), claw = raise * (0.55 + 0.20 * Math.sin(t * 9 + i * 2)) * s; r.leg(l, 2, r.px, lerp(Math.min(gy, PY[2] + 0.2 * s), PY[2], clamp01(raise)) + up * s + claw, r.pz, s);
      }
    },
    /* when it dies the dust runs with the light, from the club to the head */ blobs: (v) => (v.death >= 0 && v.mem ? falling(v, [0.9, 1.5], (k) => { const M = v.mem!, j = Math.round((1 - k) * N) * 4; return [M[j], M[j + 1], M[j + 2], M[j + 3]]; }, 6, -0.7) : v.mem),
  };
}
