/** Who goes round the Cinders: a young firedrake, out looking for the one who left. Crimson above, warm sand below, fire behind the teeth; the wings are skin between long fingers, dark at the bone and gold where the light comes through at the edge. She glides, and now and then she beats. */
import { Batch, ball, cyl, sheet, tube, type V3 } from '@/kit';
import { clamp01, lerp, smooth } from '@/core/math';
import { horn } from './nest';

const BODY: V3[] = [[0, 1.62, 5.9], [0, 1.42, 4.7], [0, 0.72, 3.2], [0, 0.12, 1.5], [0, 0.05, -0.4], [0, 0.22, -2.4], [0.05, 0.36, -4.3], [0.30, 0.30, -6.3], [-0.22, 0.20, -8.3], [0.18, 0.42, -10.2], [0, 0.95, -12.0]];
const girth = (t: number): number => 0.05 + (t < 0.30 ? lerp(0.40, 1.02, smooth(0.06, 0.30, t)) : lerp(1.02, 0.70, smooth(0.30, 0.50, t))) * (1 - 0.97 * smooth(0.46, 1.0, t) ** 0.8);
const spineY = (z: number): number => { for (let i = 1; i < BODY.length; i++) if (z >= BODY[i][2]) { const a = BODY[i - 1], b = BODY[i]; return lerp(b[1], a[1], clamp01((z - b[2]) / (a[2] - b[2]))); } return BODY[BODY.length - 1][1]; };
const mix = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const RED: V3 = [0.56, 0.055, 0.075], DEEP: V3 = [0.20, 0.018, 0.075], SAND: V3 = [0.95, 0.56, 0.24], GOLD: V3 = [1.0, 0.62, 0.16], FIRE: V3 = [0.84, 0.17, 0.045];

export function firedrake(b: Batch): void {
  const SKIN = ['matte', { ink: 0.5 }] as never, o = { color: '#ffffff', top: 'none', jitter: 0 } as const, bone = { ...o, color: '#ffdca8' }, dark = { ...o, color: '#6c1730' };
  b.add(tube(BODY, girth, { around: 12, seg: 44 }).paint((_x, y, z) => { const t = clamp01((5.9 - z) / 17.9), d = (y - spineY(z)) / girth(t); return mix(mix(SAND, RED, smooth(-0.62, -0.40, d)), DEEP, smooth(0.30, 0.95, d) * 0.85); }), SKIN, o);
  // the head: a wedge with a heavy brow, the jaw a little open, and what she keeps behind her teeth
  const face = (x: number, y: number, z: number): V3 => mix(RED, DEEP, smooth(1.75, 2.15, y) * 0.8 * smooth(7.6, 6.2, z) + 0 * x);
  b.add(ball(0.66, 10, 0.80).scale(0.92, 1, 1.35).move(0, 1.72, 6.25).paint(face), SKIN, o); b.add(tube([[0, 1.74, 6.5], [0, 1.68, 7.2], [0, 1.60, 7.95]], (t) => lerp(0.50, 0.27, t ** 0.8), { around: 9, seg: 7 }).paint(face), SKIN, o); b.add(ball(0.275, 9).scale(1, 1, 1.15).move(0, 1.60, 7.93).paint(face), SKIN, o); b.add(ball(0.172, 8).scale(1, 1, 1.2), SKIN, { ...o, at: [0, 1.10, 7.63], color: '#e89a5c' });
  b.add(tube([[0, 1.36, 6.1], [0, 1.16, 6.9], [0, 1.10, 7.65]], (t) => lerp(0.36, 0.17, t), { around: 8, seg: 6 }), SKIN, { ...o, color: '#e89a5c' }); b.add(ball(0.24, 7, 0.55).scale(1, 1, 2.1), 'glow.always', { at: [0, 1.40, 7.15], color: '#ffb040', top: 'none' });
  for (const s of [-1, 1]) {
    b.add(ball(0.075, 6), SKIN, { ...dark, at: [s * 0.14, 1.79, 8.02] }); for (let i = 0; i < 4; i++) b.add(cyl(0.055, 0.005, 0.17, 4).rot(Math.PI, 0, 0), SKIN, { ...bone, at: [s * (0.26 - 0.03 * i), 1.52 - 0.02 * i, 6.95 + 0.26 * i] });
    b.add(ball(0.13, 7), 'glow.always', { at: [s * 0.52, 1.86, 6.72], color: '#ffe070', top: 'none' }); b.add(tube([[s * 0.62, 1.96, 6.25], [s * 0.60, 2.06, 6.68], [s * 0.36, 1.94, 7.15]], (t) => 0.05 + 0.10 * Math.sin(Math.PI * t), { around: 6, seg: 7 }), SKIN, dark);
    b.add(horn([[s * 0.34, 2.05, 6.0], [s * 0.66, 2.55, 5.1], [s * 0.78, 2.78, 4.0], [s * 0.66, 3.10, 3.1]], 0.20, { around: 7, seg: 10 }), SKIN, bone); b.add(horn([[s * 0.55, 1.45, 6.0], [s * 0.88, 1.38, 5.4], [s * 1.0, 1.52, 4.8]], 0.12, { around: 5, seg: 6 }), SKIN, bone);
    // arms and legs drawn up under her
    b.add(tube([[s * 0.66, -0.25, 1.9], [s * 1.02, -0.85, 1.1], [s * 0.78, -1.05, 0.1], [s * 0.72, -1.22, -0.35]], (t) => lerp(0.34, 0.13, t), { around: 7, seg: 9 }), SKIN, { ...o, color: '#b02c34' }); b.add(tube([[s * 0.34, 0.05, -2.2], [s * 0.96, -0.42, -2.8], [s * 0.82, -0.62, -4.1], [s * 0.70, -0.85, -4.7]], (t) => lerp(0.50, 0.14, smooth(0, 0.9, t)), { around: 7, seg: 9 }), SKIN, { ...o, color: '#b02c34' });
    for (const [x, y, z] of [[0.72, -1.22, -0.35], [0.70, -0.85, -4.7]]) for (const k of [-1, 0, 1]) b.add(horn([[s * x + k * 0.10, y, z], [s * x + k * 0.17, y - 0.10, z - 0.26], [s * x + k * 0.18, y - 0.30, z - 0.40]], 0.065, { around: 4, seg: 4 }), SKIN, bone);
    // the wing
    const at: V3 = [s * 0.62, 0.72, 1.75]; b.node(s < 0 ? 'wingL' : 'wingR', at, 0, (g) => {
      const S: V3 = [0, 0, 0], E: V3 = [2.5, 0.75, -0.55], W: V3 = [4.5, 1.05, 1.35], T: V3[] = [[10.4, 0.55, -1.4], [9.0, 0.10, -4.5], [6.5, -0.20, -6.3], [3.4, -0.30, -6.5]], R: V3 = [0.0, -0.30, -5.2], m = (p: V3): V3 => [s * p[0], p[1], p[2]];
      const panel = (A0: V3, A1: V3, B0: V3, B1: V3): void => { g.add(sheet(8, 8, (q, v) => { const u = s > 0 ? q : 1 - q, a = Math.sin(Math.PI * u), k = v * (1 - 0.17 * a), p = mix(mix(A0, A1, k), mix(B0, B1, k), u); return m([p[0], p[1] - 0.45 * a * Math.sin(Math.PI * Math.min(1, v * 0.9)), p[2]]); }, { thick: 0.05 }).paint((x, _y, z) => { const X = Math.abs(x), far = clamp01(Math.hypot(X - W[0], z - W[2]) / 7.4), in_ = smooth(2.6, 0.2, X) * 0.5; const c = far < 0.5 ? mix(DEEP, FIRE, smooth(0.05, 0.5, far)) : mix(FIRE, GOLD, smooth(0.5, 1.02, far)); return mix(c, DEEP, in_ * 0.7); }), SKIN, o); };
      for (let i = 0; i < 3; i++) panel(W, T[i], W, T[i + 1]); panel(W, T[3], S, R); const arm = (P: V3[], r0: number, r1: number): void => { g.add(tube(P.map(m), (t) => lerp(r0, r1, t), { around: 6, seg: 10 }), SKIN, dark); };
      g.add(ball(0.46, 9).scale(0.9, 0.9, 1.25), SKIN, { ...o, color: '#8a1c2c' });      arm([S, mix(S, E, 0.5), E], 0.34, 0.24); arm([E, mix(E, W, 0.5), W], 0.25, 0.17); for (const tip of T) { const h = mix(W, tip, 0.5); arm([W, [h[0], h[1] + 0.22, h[2] + 0.25], [tip[0], tip[1], tip[2]]], 0.13, 0.03); } g.add(horn([m(W), m([4.9, 1.35, 1.9]), m([5.0, 1.25, 2.5])], 0.15, { around: 5, seg: 5 }), SKIN, bone);
    }, (n, t) => { const beat = 0.14 + 0.34 * smooth(0.1, 0.9, Math.sin(t * 0.31)), a = Math.sin(t * 2.1); n.rotation.z = s * (0.13 + beat * a); n.rotation.y = s * -0.08 * beat * Math.cos(t * 2.1); });
  }
  // the comb down her back, and the tail's end, which has never quite gone out
  for (let i = 0; i < 19; i++) { const z = 5.3 - i * 0.84, t = clamp01((5.9 - z) / 17.9), h = (0.62 - 0.30 * Math.abs(i / 18 - 0.35)) * (i % 2 ? 0.72 : 1); b.add(cyl(h * 0.52, 0.01, h, 4).scale(0.30, 1, 1), SKIN, { ...o, at: [0, spineY(z) + girth(t) - 0.06, z], rot: [-0.55, 0, 0], color: i % 2 ? '#ff9a3c' : '#ffb84e' }); }
  b.add(sheet(6, 9, (u, v) => { const w = 1.05 * Math.sin(Math.PI * clamp01(v) ** 0.62) * (1 - 0.35 * v); return [(u - 0.5) * 2 * w, 0.95 + 0.55 * v + 0.16 * Math.abs(u - 0.5), -11.8 - 2.6 * v]; }, { thick: 0.06 }).paint((_x, _y, z) => mix(FIRE, GOLD, smooth(-12, -14.2, z))), SKIN, o); for (let i = 0; i < 3; i++) b.add(ball(0.20 - 0.05 * i, 6), 'glow.always', { at: [0.12 * (i - 1), 1.55 + 0.14 * i, -14.3 - 0.75 * i], color: ['#ffd060', '#ff9a40', '#ff7a30'][i], top: 'none' });
}
