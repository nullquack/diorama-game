/**
 * The island under the reef: a plug of old coral that was torn out of a sea bed with its sea still on it. Pure numbers and no renderer (see kit/island).
 * The composition: the drop of water is the round thing, so the rock is all broken ledges round its foot; the keel hangs under the palace, a second point low on the left where the whale comes by. Three threads of water find their way over the edge, no more: this sea has decided to stay.
 */
import type { V3 } from '@/kit/geo';
import type { IslandKit, IslandOpts } from '@/kit/island';
import { height } from './land';
import { roofY } from './dome';

export const ISLE: IslandOpts = {
  look: { top: '#ffd2bc', mid: '#d88a98', low: '#5c5aa6', band: '#b86a84', moss: '#e8788a', moss2: '#ffb39a' }, crystal: 'aether', bloom: '#ffe08a', depth: 36, trees: ['#b8437c', '#ffb3a4'], tones: ['#c9fbff', '#62dcf0', '#2a9cd8'],
  // a fang with a broken neighbour, the whale's corner on the left, two splinters
  peaks: [{ x: 5, z: -4, h: 36, r: 20 }, { x: 14.5, z: 2.5, h: 25, r: 9 }, { x: -17, z: 5, h: 23, r: 13 }, { x: -24, z: -13, h: 15, r: 8 }, { x: 23, z: 11, h: 14, r: 8 }],
  outcrops: [
    // in front, all low: two broken steps and between them nothing but the curve of the water
    { x: -15, z: 26, w: 13, out: 4.6, drop: 0.5, lean: 1, crystal: 1.5 }, { x: 1.5, z: 26, w: 7, out: 2.8, drop: 1.3, lean: -1, turf: false }, { x: 20, z: 26, w: 10, out: 4.2, drop: 0.7, lean: -1 },
    { x: 30, z: 17, w: 10, out: 5.2, drop: 0.5, crystal: 2.1, lean: 1 }, { x: 30, z: 3.5, w: 7, out: 3.2, drop: 0.9, lean: -1 }, { x: 30, z: -11, w: 9, out: 5.0, drop: 0.6, lean: 1, spire: 2.4, turf: false },
    { x: 20.5, z: -26, w: 11, out: 5.4, drop: 0.6, spire: 4.6, turf: false, lean: 1 }, { x: 2, z: -26, w: 12, out: 4.6, drop: 0.8, lean: -1 }, { x: -18, z: -26, w: 13, out: 5.6, drop: 0.4, spire: 5.4, turf: false, lean: 1 },
    { x: -30, z: -17, w: 10, out: 4.6, drop: 0.6, lean: -1, crystal: 2.4 }, { x: -30, z: -3, w: 11, out: 6.0, drop: 0.5, arch: 3.4, lean: 1 }, { x: -30, z: 20.5, w: 8, out: 3.6, drop: 0.7, lean: 1 },
  ],
  falls: [{ x: 30, z: -4, width: 1.6 }, { x: -30, z: 12.5, width: 1.6 }, { x: 10, z: 26, width: 2.4 }], veins: [[-20, 26], [24, 26], [30, 8], [-30, -10]],
  islets: [
    { x: -48, y: -5, z: 8, r: 4.6, depth: 9.5, crystal: true, fall: true }, { x: -41, y: 7.5, z: -21, r: 3.0, depth: 6.5, lantern: true, chain: true }, { x: 47, y: -8, z: 14, r: 5.0, depth: 10, kind: 'bare', crystal: true }, { x: 44, y: 6, z: -24, r: 3.8, depth: 8, kind: 'arch', chain: true }, { x: 15, y: -12, z: 43, r: 2.9, depth: 6, crystal: true },
  ],
};
/** what has come up through the sea floor */
export function grow(k: IslandKit): void {
  const up = (x: number, z: number, len: number, lean: V3 = [0, 1, 0], n = 6): void => { const y = height(x, z); k.crystals.cluster({ at: [x, y - 0.1, z], dir: lean, r: len * 0.15, len, n, spread: 0.6 }); k.air.halo(x, y + len * 0.45, z, len * 1.05, k.glow, roofY(x, z) > y ? 0.45 : 0.7); };
  up(19.5, 8, 1.3, [0.12, 1, 0.1], 6);   // a splinter of a star, still warm
  up(-6.9, -23.6, 2.6, [-0.3, 1, 0.2], 7); up(7.9, -23.9, 2.0, [0.35, 1, 0.1]); up(-27.4, -16.6, 1.9, [-0.2, 1, 0.3]); up(28.2, -9.6, 1.7, [0.3, 1, 0.2]); up(26.9, 23.4, 1.8, [0.3, 1, 0.2], 6); up(-26.8, 23.8, 1.5, [-0.3, 1, 0.2], 5);
  // where the rises of the reef run out over the edge the land would end in a cut, as straight as cake: it goes down in broken steps instead, each with its own turf, and something hangs from it or grows on it
  const R = k.rng, TURF: [string, string] = ['#cf6f92', '#ffbfae'], HUE: [string, string][] = [['#e8456a', '#ffc2a6'], ['#8a4fd6', '#f2c4ff'], ['#2fb3b4', '#dcfff2'], ['#ff8f3e', '#fff0b4']];
  const coral = (x: number, y: number, z: number, h: number, c: [string, string]): void => { const n = R.int(3, 5), a0 = R.next() * 6.28; for (let i = 0; i < n; i++) { const a = a0 + (i / n) * 6.28, o = h * (i ? 0.42 : 0.08), q = h * (i ? R.range(0.6, 0.85) : 1), m: V3 = [x + Math.cos(a) * o * 0.5, y + q * 0.5, z + Math.sin(a) * o * 0.5]; k.paint.tube([[x, y - 0.1, z], m, [x + Math.cos(a) * o, y + q, z + Math.sin(a) * o]], h * 0.11, h * 0.07, c[0], { sides: 5, end: c[1] }); k.paint.tube([m, [m[0] + Math.sin(a) * h * 0.16, m[1] + q * 0.22, m[2] - Math.cos(a) * h * 0.16], [m[0] + Math.sin(a) * h * 0.22, m[1] + q * 0.42, m[2] - Math.cos(a) * h * 0.22]], h * 0.075, h * 0.055, c[0], { sides: 5, end: c[1] }); } };
  /** a run of steps along one side. nx, nz = the way out; list: along the side, size, how far under the land, how deep */
  const steps = (at: (t: number) => [number, number], nx: number, nz: number, list: [number, number, number, number][], hue: number): void => list.forEach(([t, r, drop, d], i) => { const [ex, ez] = at(t), land = height(ex - nx * 0.3, ez - nz * 0.3), top = land - drop, x = ex + nx * r * 0.52, z = ez + nz * r * 0.52;
    k.rocks.mass(land, 14).shard({ x, z, top, r, depth: d, moss: i % 3 === 1 ? 0.35 : 0.9, chisel: 0.3, tilt: 0.10, lean: [nx * 0.3, nz * 0.3], sides: 7, courses: d > 5 ? 2 : 1, turn: R.next() * 3, long: 1.15 });
    k.rocks.ledge({ x: x + nx * r * 0.75 + nz * R.range(-0.5, 0.5), z: z + nz * r * 0.75 + nx * R.range(-0.5, 0.5), top: top - R.range(1.0, 1.9), r: r * R.range(0.52, 0.68), moss: 1 });
    const e = (a: number, q: number): V3 => { const c = Math.cos(a), s = Math.sin(a), px = x + (nx * c - nz * s) * r * q, pz = z + (nz * c + nx * s) * r * q; return [px, (k.rocks.top(px, pz) ?? top) + 0.02, pz]; };
    if (i % 2 === 0) for (const a of [-0.5, 0.05, 0.6]) { const v = e(a, 0.86); k.paint.vine(v, [nx * Math.cos(a) - nz * Math.sin(a), nz * Math.cos(a) + nx * Math.sin(a)], R.range(1.2, 2.8), ['#c04a7c', '#ffab9a'], '#ffe08a'); }
    if (i % 3 !== 2) { const q = e(R.range(-0.7, 0.7), 0.42); coral(q[0], q[1], q[2], R.range(0.6, 1.1), HUE[(hue + i) % HUE.length]); } k.paint.tufts([e(1.0, 0.55), e(-0.9, 0.5), e(0.2, 0.7)], 0.42, TURF, ['#ffe08a', '#fff0dc']); });
  steps((t) => [-30, t], -1, 0, [[-12.6, 1.6, 0.5, 6], [-10.5, 1.4, 0.3, 4], [-8.6, 1.5, 0.35, 5], [-6.0, 1.9, 0.15, 7], [-1.1, 1.6, 0.45, 6], [1.0, 1.7, 0.1, 5], [3.0, 1.5, -1.5, 7], [4.9, 1.7, -1.9, 6], [6.8, 1.6, 0.2, 7], [8.9, 1.6, 0.5, 5], [10.6, 1.1, 0.3, 4], [14.6, 1.5, 0.35, 5], [16.6, 1.3, 0.6, 4]], 0);
  steps((t) => [30, t], 1, 0, [[-24.2, 1.8, 0.3, 7], [-21.9, 1.6, 0.1, 5], [-20.0, 1.5, -2.0, 7], [-18.0, 1.7, -1.7, 6], [-15.9, 1.5, 0.3, 7], [-6.8, 1.5, 0.6, 5], [-0.6, 1.4, 0.5, 5], [8.6, 1.4, 0.4, 4], [10.6, 1.6, 0.5, 6]], 1);
  steps((t) => [t, -26], 0, -1, [[28.6, 1.9, 0.4, 7], [26.1, 1.5, 0.5, 5], [-27.6, 1.8, 0.4, 6], [-25.2, 1.5, 0.5, 5], [11.6, 1.7, 0.4, 6], [9.2, 1.5, 0.8, 7], [-8.6, 1.9, 0.5, 7], [-6.0, 1.4, 1.0, 5], [-3.4, 1.7, 1.2, 6], [-12.6, 1.7, 0.9, 6], [24.0, 1.4, 1.1, 6]], 2);
}
