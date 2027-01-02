/**
 * What the stone folk are made of: chipped rock in large flat planes with a worn light edge, moss on whatever faces up, and amber light in the cracks.
 *
 *   const R = rock(s, [0, 0.9, 0], [0.5, 0.45, 0.45], { seed: 3, n: 18, bone: 2 });      a boulder, convex, few planes
 *   moss(s, R, { bone: 2, reach: 1.0, toward: [0.2, 1, -0.3] });                          a soft cap that hangs over its edges in tatters
 *   crack(s, R, [[0.4, 0.7, 0.5], [0, 0.9, 0.3], [-0.3, 0.8, 0.6]], 0.06, { bone: 2 });   the light inside: directions from the middle of the rock
 *   slab(…)                                                                               one piece of a shell, arched over a body
 *
 * The planes are cut with a knife, so the outline has corners; the trim along each edge is drawn by the shader and costs nothing.
 */
import { Euler, Matrix3, Matrix4, Vector3 } from 'three';
import { clamp, lerp } from '@/core/math';
import { DETAIL, far, hex, mixc, mulc, PAT, type Col, type Sculpt, type Skin, ss, type V3, vec } from '../sculpt';

/** slate that leans to blue (the plots on the ground are grey lilac: these must not look like them), moss that leans to yellow, and the light */
export const STONE = { hi: hex('#9db4f4'), mid: hex('#6a80d2'), lo: hex('#34367f'), edge: hex('#dbe6ff'), dim: hex('#8c9ee2'), deep: hex('#201c4e'), crack: hex('#ffae2e'), moss: hex('#a8e04a'), mossMid: hex('#62bb46'), mossLo: hex('#25753f'), earth: hex('#a8683e'), earthLo: hex('#5a3040') } as const;
/** the skin of light in a crack: dark lips, amber, a hot middle. Give it uv.y = 1 in the middle and 0 at the edge */
export const glowing = (a2 = 0.34): Skin => ({ col: STONE.deep, col2: STONE.crack, pat: PAT.lit, a2 });
const h1 = (n: number): number => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

export interface Rock { c: V3; /** how far out its skin lies in a direction (need not be of length 1): the point */ at(d: V3, lift?: number): V3; /** the plane that is hit there */ out(d: V3): V3 }
export interface RockOpts { seed: number; /** how many planes */ n?: number; bone: Skin['bone']; /** how unequal the planes are, 0…1 */ rough?: number; rot?: V3; /** more planes: normal (in the space of the rock before it is turned), distance 0…1 */ cut?: [V3, number][]; hi?: Col; mid?: Col; lo?: Col; edge?: Col; /** width of the worn edge in units */ rim?: number; /** planes that face up more than this are moss (only paint, costs nothing) */ green?: number; shade?: Skin['shade']; /** only the planes, no worn edges: a third fewer triangles */ plain?: boolean }
/** A convex boulder: a ball cut by planes. About 6 n triangles. */
export function rock(s: Sculpt, c: V3, r: V3 | number, o: RockOpts): Rock {
  const R: V3 = typeof r === 'number' ? [r, r, r] : r, n0 = o.n ?? 14, n = !n0 ? 0 : far() ? Math.max(7, Math.round(n0 * 0.62)) : DETAIL.q > 1.3 ? n0 : n0, N: V3[] = [], H: number[] = [], k = o.rough ?? 0.5, sd = o.seed * 7.13;
  for (let i = 0; i < n; i++) { const y = 1 - ((i + 0.5) / n) * 2, a = i * 2.399963 + sd, q = Math.sqrt(1 - y * y), j = (b: number): number => (h1(sd + i * 3.7 + b) - 0.5) * k * 0.9; N.push(vec.norm([Math.cos(a) * q + j(1), y + j(2), Math.sin(a) * q + j(3)])); H.push(1 - k * 0.22 * h1(sd + i * 1.9 + 5)); }
  for (const [d, h] of o.cut ?? []) { N.push(vec.norm(d)); H.push(h); }
  const e = o.rot ?? [0, 0, 0], m = new Matrix3().setFromMatrix4(new Matrix4().makeRotationFromEuler(new Euler(e[0], e[1], e[2]))), w = new Vector3(), put = (p: V3): V3 => { w.set(p[0] * R[0], p[1] * R[1], p[2] * R[2]).applyMatrix3(m); return [w.x + c[0], w.y + c[1], w.z + c[2]]; }, back = m.clone().transpose();
  const hi = o.hi ?? STONE.hi, mid = o.mid ?? STONE.mid, lo = o.lo ?? STONE.lo, edge = o.edge ?? STONE.edge, rim = o.rim ?? 0.022;
  for (let i = 0; i < N.length; i++) {
    const a = N[i], X = vec.norm(vec.cross(Math.abs(a[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], a)), Y = vec.cross(a, X); let P: V3[] = [[3, 3], [-3, 3], [-3, -3], [3, -3]].map(([x, y]) => [0, 1, 2].map((q) => a[q] * H[i] + X[q] * x + Y[q] * y) as V3);
    for (let j = 0; j < N.length && P.length > 2; j++) { if (j === i) continue; const Q: V3[] = []; for (let q = 0; q < P.length; q++) { const A = P[q], B = P[(q + 1) % P.length], da = vec.dot(A, N[j]) - H[j], db = vec.dot(B, N[j]) - H[j]; if (da <= 1e-7) Q.push(A); if ((da < -1e-7 && db > 1e-7) || (da > 1e-7 && db < -1e-7)) { const t = da / (da - db); Q.push([0, 1, 2].map((z) => lerp(A[z], B[z], t)) as V3); } } P = Q; }
    if (P.length < 3) continue; const W = P.map(put), mc: V3 = [0, 0, 0]; for (const p of W) for (let q = 0; q < 3; q++) mc[q] += p[q] / W.length;
    let inr = 1e9, area = 0; for (let q = 0; q < W.length; q++) { const A = W[q], B = W[(q + 1) % W.length], ab = vec.sub(B, A), x = vec.cross(ab, vec.sub(mc, A)), l = Math.hypot(...ab) || 1e-6; area += Math.hypot(...x); if (l > 0.02) inr = Math.min(inr, Math.hypot(...x) / l); } if (area < 2e-5) continue;
    const f = vec.norm(vec.cross(vec.sub(W[1], W[0]), vec.sub(W[2], W[0]))), up = f[1], v = 0.92 + 0.16 * h1(sd + i * 9.1), green = o.green !== undefined && up > o.green, col = green ? mulc(mixc(STONE.mossMid, STONE.moss, ss(0.2, 0.9, up)), v) : mulc(up > 0 ? mixc(mid, hi, ss(0.0, 0.85, up)) : mixc(mid, lo, ss(0.0, 0.75, -up)), v);
    if (o.plain || (far() && Math.max(R[0], R[1], R[2]) < 0.205)) { s.facets(W, [W.map((_, q) => q)], W.map(() => 0), { col, bone: o.bone, shade: o.shade }); continue; }
    // the worn edge is a brush stroke: widest on the corners the light meets first, gone on those that lie in the lee. All the way round it would look like a net
    const a2 = clamp(1 - rim / Math.max(inr, rim * 1.6), 0.4, 0.985), L = W.map((p) => p[0] * -0.34 + p[1] * 0.78 + p[2] * 0.52), l0 = Math.min(...L), l1 = Math.max(...L);
    s.facets([...W, mc], W.map((_, q) => [q, (q + 1) % W.length, W.length]), [...L.map((l) => lerp(a2, 1, ss(0.10, 0.72, (l - l0) / (l1 - l0 || 1)))), 0], { col, col2: green ? mulc(STONE.moss, 1.08) : mixc(mulc(col, 1.25), edge, ss(-0.25, 0.55, up + 0.25 * f[2])), pat: PAT.trim, a2, bone: o.bone, shade: o.shade });
  }
  const local = (d: V3): V3 => { w.set(d[0], d[1], d[2]).applyMatrix3(back); return [w.x / R[0], w.y / R[1], w.z / R[2]]; };
  return {
    c, at: (d, lift = 0) => { const q = local(d); let t = 1e9; for (let i = 0; i < N.length; i++) { const a = vec.dot(N[i], q); if (a > 1e-6) t = Math.min(t, H[i] / a); } const l = Math.hypot(...d) || 1, k2 = t + lift / l; return [c[0] + d[0] * k2, c[1] + d[1] * k2, c[2] + d[2] * k2]; },
    out: (d) => { const q = local(d); let t = 1e9, b = 0; for (let i = 0; i < N.length; i++) { const a = vec.dot(N[i], q); if (a > 1e-6 && H[i] / a < t) { t = H[i] / a; b = i; } } w.set(N[b][0] / R[0], N[b][1] / R[1], N[b][2] / R[2]).applyMatrix3(m); return vec.norm([w.x, w.y, w.z]); },
  };
}
/** A squared stone with worn corners (knuckles, paving, steps): the same as a rock, but cut by a mason. */
export const block = (s: Sculpt, c: V3, r: V3, o: RockOpts & { /** how much of the corners is gone, 0…1 */ worn?: number }): Rock => { const q = 2 - (o.worn ?? 0.3), e = (a: V3, k: number): [V3, number] => [a, (q - 0.10 * h1(o.seed * 3.1 + k)) / Math.SQRT2]; return rock(s, c, r, { ...o, n: 0, cut: [[[1, 0, 0], 1], [[-1, 0, 0], 1], [[0, 0, 1], 1], [[0, 0, -1], 1], [[0, 1, 0], 1], [[0, -1, 0], 1], e([0, 1, 1], 1), e([1, 1, 0], 2), e([-1, 1, 0], 3), ...(far() ? [] : [e([1, 0, 1], 4), e([-1, 0, 1], 5), e([0, 1, -1], 6)]), ...(o.cut ?? [])] }); };
/** A soft green cap over a rock. `reach` = how far down it hangs, in radians from `toward`. */
export function moss(s: Sculpt, R: Rock, o: { bone: Skin['bone']; reach: number; toward?: V3; seed?: number; thick?: number; n?: number; m?: number; /** tufts of grass round and on it */ tufts?: number; len?: number }): void {
  const T = vec.norm(o.toward ?? [0, 1, 0]), X = vec.norm(vec.cross(Math.abs(T[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0], T)), Y = vec.cross(T, X), sd = (o.seed ?? 1) * 5.3, th = o.thick ?? 0.035, n = far() ? 7 : o.n ?? 12, m = far() ? 2 : o.m ?? 4;
  const edge = (u: number): number => { const a = u * 6.28318; return o.reach * (0.80 + 0.16 * Math.sin(a * 2 + sd) + 0.15 * Math.sin(a * 5 + sd * 2.1) + 0.07 * Math.sin(a * 9 + sd)); };
  const dir = (u: number, q: number): V3 => { const a = u * 6.28318, c = Math.cos(q), k = Math.sin(q); return [0, 1, 2].map((i) => T[i] * c + (X[i] * Math.cos(a) + Y[i] * Math.sin(a)) * k) as V3; };
  /* rounder than what lies under it: the skin is asked at three places */ const on = (u: number, v: number): V3 => { const q = edge(u) * v, d = dir(u, q), l = th * (v > 0.9 ? 0.55 : 1) + 0.012; return R.at(d, l); };
  s.film((u, v) => on(u, v), -n, -m, { col: (p) => mixc(STONE.moss, STONE.mossMid, ss(0.25, 0.85, p.v)), col2: STONE.mossLo, pat: PAT.trim, a2: 0.86, uv: (p) => [p.u, p.v], bone: o.bone }, true);
  if (!far()) s.film((u, v) => { const q = edge(u) * (1 - 0.02 * v); return R.at(dir(u, q), lerp(th * 0.55 + 0.012, -0.02, v)); }, -n, -1, { col: STONE.mossLo, bone: o.bone, shade: 0.75 }, true);
  for (let i = 0; i < Math.round((o.tufts ?? 0) * (far() ? 0.4 : 1)); i++) { const u = h1(sd + i * 2.3), d = dir(u, edge(u) * (0.25 + 0.65 * h1(sd + i * 5.1))), p = R.at(d, 0.01), f = vec.norm(d); s.tuft(p, [f[0] * 0.7, f[1] * 0.5 + 0.8, f[2] * 0.7], (o.len ?? 0.13) * (0.7 + 0.6 * h1(sd + i)), (o.len ?? 0.13) * 0.24, f, { col: STONE.mossMid, col2: STONE.moss, bone: o.bone }, { bend: [0, -0.3, 0] }); }
}
/** Light in a crack along a row of directions from the middle of a rock. Widest in the middle, pointed at both ends. */
export function crack(s: Sculpt, R: Rock, D: V3[], w: number, o: { bone: Skin['bone']; lift?: number; /** rings per piece */ k?: number; /** where it is widest, 0…1; 2 = the same all along */ mid?: number; a2?: number }): void {
  const K = (D.length - 1) * (far() ? 1 : o.k ?? 2), P: V3[] = [], N: V3[] = [], lift = o.lift ?? 0.012; for (let i = 0; i <= K; i++) { const f = (i / K) * (D.length - 1), a = Math.min(D.length - 2, Math.floor(f)), t = f - a, d = [0, 1, 2].map((q) => lerp(D[a][q], D[a + 1][q], t)) as V3; P.push(R.at(d, lift)); N.push(vec.norm([0, 1, 2].map((q) => R.out(d)[q] + 0.6 * vec.norm(d)[q]) as V3)); }
  ribbon(s, P, N, (t) => w * (o.mid === 2 ? 1 : Math.pow(Math.sin(Math.PI * clamp(t <= (o.mid ?? 0.5) ? (t / (o.mid ?? 0.5)) * 0.5 : 0.5 + ((t - (o.mid ?? 0.5)) / (1 - (o.mid ?? 0.5))) * 0.5, 0.02, 0.98)), 0.7)), { ...glowing(o.a2), bone: o.bone });
}
/** a strip through points, lying across the given normals. uv.y: 1 in the middle, 0 at both edges */
export function ribbon(s: Sculpt, P: V3[], N: V3[], w: (t: number) => number, skin: Skin): void {
  const K = P.length - 1, f = (u: number, v: number): V3 => { const i = Math.round(v * K), p = P[i], t = vec.norm(vec.sub(P[Math.min(K, i + 1)], P[Math.max(0, i - 1)])), x = vec.norm(vec.cross(t, N[i])), q = (u - 0.5) * 2 * w(i / K); return [p[0] + x[0] * q, p[1] + x[1] * q, p[2] + x[2] * q]; };
  s.film(f, -2, -K, { ...skin, uv: (p) => [0, 1 - Math.abs(p.u - 0.5) * 2] });
}
/**
 * One slab of a shell: an arch of `k` flat pieces over a body that runs along z. Front edge at z + f, rear edge at z - b, the rear standing `step` higher and coming to a point of `peak` over the spine. Light shines out under the slab before it.
 * `from` = where the slab before it ends (share of its length from the front): the light begins there.
 */
export function slab(s: Sculpt, o: { z: number; y: number; w: number; h: number; f: number; b: number; step: number; thick: number; k?: number; span?: number; peak?: number; keel?: number; from?: number; glow?: number; bone: Skin['bone']; seed: number; green?: number; hi?: Col; narrow?: number; taper?: number; /** width of the worn edge at the rear */ rim?: number; /** close the front with a dark lip: where the slab before it is lower */ lip?: boolean; /** colour of the part that lies under the slab before it. Dark by nature; where much of it shows it must be stone, or the back is striped like a wasp */ sill?: Col; /** heats up with the phases of a boss: how late, 0…1 (PAT.plate) */ heat?: number; /** the light on a bone of its own, so that it can go out */ lamp?: number }): void {
  const S = o.span ?? 1.5, sd0 = o.seed * 2.9, BR = (o.k ?? 5) === 5 || far() ? [-S, -S * 0.64, -0.25, 0.25, S * 0.64, S] : [-S, -S * 0.70, -S * 0.42, -0.24, 0.24, S * 0.42, S * 0.70, S], k = BR.length - 1, cutAt = (i: number): number => (i === 0 || i === k || Math.abs(BR[i]) < 0.3 ? BR[i] : BR[i] + 0.16 * (h1(sd0 + i) - 0.5)), L = o.f + o.b, t1 = o.from ?? 0.38, t2 = t1 + (o.glow ?? 0) / L, sd = o.seed * 3.7;
  const ring = (a: number, t: number, out: number): V3 => { const c = Math.cos(a), mid = Math.max(0, 1 - Math.abs(a) / 0.55), kl = (o.keel ?? 0) * mid, g = (1 + o.step * t) * (1 - (o.taper ?? 0) * t * t) , W = (o.w * g + out) * (1 - (1 - t) * (o.narrow ?? 0)), H = (o.h * g + out + kl) * (1 - (1 - t) * (o.narrow ?? 0)); return [Math.sin(a) * W, o.y + Math.pow(Math.max(0, c), 0.92) * H - (c < 0 ? 0.02 : 0), o.z + o.f - L * t - (o.peak ?? 0) * t * mid]; };
  for (let i = 0; i < k; i++) {
    const a0 = cutAt(i), a1 = cutAt(i + 1), am = (a0 + a1) / 2, up = Math.cos(am), v = 0.88 + 0.24 * h1(sd + i * 3.3), j = 0.012 * (h1(sd + i) - 0.5), green = o.green !== undefined && up > o.green, base = green ? mixc(STONE.mossMid, STONE.moss, 0.35 + 0.65 * up) : mulc(mixc(STONE.lo, mixc(STONE.mid, o.hi ?? STONE.hi, ss(0.55, 1, up)), ss(-0.1, 0.75, up)), v), edge = green ? STONE.moss : mixc(STONE.dim, STONE.edge, ss(0.2, 0.9, up));
    const q = (t: number, out = 0): [V3, V3] => [ring(a0, t, out), ring(a1, t, out)], [A, B] = q(t1 - 0.06), [C, D] = q(t2), [E, F] = q(1, j), [G, H] = q(1, j - o.thick);
    if (o.lamp !== undefined) { s.facets([A, B, D, C], [[0, 1, 2, 3]], [0, 0, 0, 0], { col: STONE.deep, bone: o.bone }); const [A2, B2] = q(t1 - 0.06, 0.010), [C2, D2] = q(t2, 0.006); s.facets([A2, B2, D2, C2], [[0, 1, 2, 3]], [1, 1, 0, 0], { col: hex('#7a2a2a'), col2: STONE.crack, pat: PAT.lit, a2: 0.12, bone: o.lamp }); } else if ((o.glow ?? 0) > 0) s.facets([A, B, D, C], [[0, 1, 2, 3]], [1, 1, 0.0, 0.0], { col: hex('#7a2a2a'), col2: STONE.crack, pat: PAT.lit, a2: 0.12, bone: o.bone }); else s.facets([A, B, D, C], [[0, 1, 2, 3]], [0, 0, 0, 0], { col: mulc(base, 0.55), bone: o.bone });
    const M = [0, 1, 2].map((z) => (C[z] + D[z] + E[z] + F[z]) / 4) as V3, wide = Math.hypot(...vec.sub(D, C)), len = Math.hypot(...vec.sub(E, C)); s.facets([C, D, F, E, M], [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]], o.heat !== undefined ? [1 - (0.24 * len) / (o.rim ?? 0.026), 1 - (0.24 * len) / (o.rim ?? 0.026), 1, 1, 1 - (0.12 * len) / (o.rim ?? 0.026)] : [i === k - 1 ? 0.75 : 0, i === 0 ? 0.75 : 0, 1, 1, 0.5], { col: base, col2: edge, pat: o.heat !== undefined ? PAT.plate : PAT.trim, a2: o.heat ?? clamp(1 - (o.rim ?? 0.026) / len, 0.6, 0.95), bone: o.bone }); void wide;
    s.facets([E, F, H, G], [[0, 1, 2, 3]], [0, 0, 1, 1], { col: green ? STONE.mossLo : mixc(STONE.lo, STONE.mid, 0.35), bone: o.bone });
    if (green && !far()) { // it grows over its edges: tatters over the rear face and out on the stone beside it
      const T = (p: V3, q2: V3, tip: V3, c: Col): void => void s.facets([p, q2, tip], [[0, 1, 2]], [0, 0, 0], { col: c, bone: o.bone }), w = a1 - a0, hang = o.thick;
      for (let n = 0; n < 2; n++) { const x0 = a0 + w * (n * 0.5 + 0.04), x1 = a0 + w * (n * 0.5 + 0.48), l = 0.7 + 0.9 * h1(sd + i * 5 + n * 1.7), p = ring(x0, 1, 0.004), q2 = ring(x1, 1, 0.004), m = ring((x0 + x1) / 2, 1, 0.004 - hang * l); m[2] -= 0.022; p[2] -= 0.004; q2[2] -= 0.004; T(p, q2, m, n ? STONE.mossMid : mixc(STONE.mossMid, STONE.moss, 0.5)); }
      for (const d of [-1, 1]) { const nb = i + d, own = nb >= 0 && nb < k && o.green !== undefined && Math.cos((cutAt(nb) + cutAt(nb + 1)) / 2) > o.green; if (own || nb < 0 || nb >= k) continue; const a = d > 0 ? a1 : a0; for (let n = 0; n < 2; n++) { const u0 = lerp(t2, 1, n * 0.5 + 0.02), u1 = lerp(t2, 1, n * 0.5 + 0.50), l = (0.10 + 0.16 * h1(sd + i * 7 + n * 2.3 + d)) * d, p = ring(a, u0, 0.006), q2 = ring(a, u1, 0.006), m = ring(a + l, (u0 + u1) / 2 + 0.06, 0.008); if (d > 0) T(p, m, q2, STONE.mossMid); else T(p, q2, m, STONE.mossMid); } }
    }
  }
  if (t1 > 0.12) for (let i = 0; i < k; i++) { const a0 = cutAt(i), a1 = cutAt(i + 1); if (o.lip) s.facets([ring(a0, 0, -0.10), ring(a1, 0, -0.10), ring(a1, 0, 0), ring(a0, 0, 0)], [[0, 1, 2, 3]], [0, 0, 0, 0], { col: o.sill ?? STONE.deep, bone: o.bone }); if (!far()) s.facets([ring(a0, 0, 0), ring(a1, 0, 0), ring(a1, t1 - 0.06, 0), ring(a0, t1 - 0.06, 0)], [[0, 1, 2, 3]], [0, 0, 0, 0], { col: o.sill ?? STONE.deep, bone: o.bone }); }
}

const FALLS = new WeakMap<object, Float32Array>();
/**
 * Where the dust goes when a giant falls: 13 rows of x, y, z, yaw for `PestModel.blobs`. The view spreads its seven puffs over the even rows and lays contact shadows at the odd ones. Six puffs burst out to the sides
 * and behind (behind = away from the camera, which looks along -z), so that they frame the body and hide nothing; the seventh comes last, when the body goes, and covers it. `at(k)` = the middle of the body, k = 0
 * the first to get its dust … 1 the last; `spread` = how far out [x, z]; `shadows` = how many contact shadows; `cover` = height of the last puff.
 */
export function falling(v: { scale: number }, spread: [number, number], at: (k: number) => [number, number, number, number], shadows: number, cover: number): Float32Array {
  let M = FALLS.get(v); if (!M) FALLS.set(v, (M = new Float32Array(52))); const s = v.scale;
  for (let i = 0; i < 13; i++) {
    const n = i >> 1, q = at(i % 2 ? n / 5 : Math.min(1, i / 10)); if (i % 2) { if (n >= shadows) q[1] -= 60; } else if (i < 12) { q[0] += spread[0] * (n % 2 ? 1 : -1) * (1 - 0.14 * (n >> 1)) * s; q[2] -= spread[1] * (0.35 + 0.45 * (n >> 1)) * s; } else q[1] += cover * s; M.set(q, i * 4);
  }
  return M;
}
