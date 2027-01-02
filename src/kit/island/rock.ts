/**
 * Hanging rock: tall shards, each a convex stone cut by a few planes, in crowds of big, medium and small ones. Flat facets, bevelled edges that catch the light, courses that step out like worn strata, all in ONE mesh.
 *   const k = new Rocks(rng);
 *   k.shard({ x, z, top, r, depth, courses: 3 })            a stone that hangs from `top` and tapers to a point
 *   k.ledge({ x, z, top, r, h })                            a shelf: flat on top (moss grows there), cut away below
 *   k.spire({ x, z, foot, r, h })                           stands up instead of hanging
 *   k.block({ at, size, yaw })   k.arch([x, y, z], h, yaw)   one dressed stone, a ruined gate of such stones
 *   k.top(x, z)   k.touch(from, dir)                        where the gathered stones lie: set turf, trees and crystals by these, never by guesswork
 *   k.plain = true                                          what follows has no bevels: for what is far away or mostly hidden (a third of the triangles)
 *   k.mass(top, depth, bob)                                 whatever comes next belongs to a body that reaches from top to top - depth (its colours run along that) and floats with this bob
 *   const mesh = k.build(rockLook('loam'), glows);          one draw call
 */
import * as THREE from 'three';
import { clamp01, lerp, smooth } from '@/core/math';
import type { Rng } from '@/core/rng';
import { LAYER } from '@/render/shared';
import { HANG_FRAG, HANG_VERT, hangUniforms } from './hang';

/** colours of a rock from the turf down to the tip: warm where the sun is, cool and deep below. `band` = the darker beds, `moss` what grows on shelves */
export interface RockLook { top: string; mid: string; low: string; band: string; moss: string; moss2: string }
export const ROCK_LOOKS = {
  loam: { top: '#dfccb4', mid: '#a08fb6', low: '#444e9e', band: '#8672a4', moss: '#528a48', moss2: '#84a359' },
  slate: { top: '#c3c2cf', mid: '#8488b0', low: '#474f92', band: '#6a6c98', moss: '#3c744a', moss2: '#649650' },
  sand: { top: '#efc998', mid: '#cf8f7c', low: '#7a5a94', band: '#b06a62', moss: '#9aa84e', moss2: '#d8cc6a' },
  snow: { top: '#d8e2f2', mid: '#8f9fd0', low: '#4b549c', band: '#727eb8', moss: '#eef6ff', moss2: '#ffffff' },
  basalt: { top: '#a8909a', mid: '#6a4c68', low: '#352650', band: '#7c4448', moss: '#5e3440', moss2: '#94504a' },
  jungle: { top: '#d6c8a4', mid: '#8c9a98', low: '#465c8e', band: '#6d7f84', moss: '#33703e', moss2: '#5f963e' },
  coral: { top: '#ffd2bc', mid: '#d88a98', low: '#5c5aa6', band: '#b86a84', moss: '#e8788a', moss2: '#ffb39a' },
  marble: { top: '#eeeaf6', mid: '#a49cc8', low: '#4c4690', band: '#8a80b4', moss: '#b8a05a', moss2: '#ffe08a' },
} satisfies Record<string, RockLook>;
export type RockLookName = keyof typeof ROCK_LOOKS;
/** something that shines on the rock round it */
export interface Glow { x: number; y: number; z: number; r: number; k?: number }

type P3 = [number, number, number];
interface Face { n: P3; p: P3[] }
interface Block { planes: number[]; c: P3; R: number; bevel: number; tone: number; /** how much grows on top; below 0: a calm face, with fewer beds and cracks the closer to -1 */ moss: number; top: number; depth: number; bob: number; rise: number; lid: number }
const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: P3, b: P3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a: P3): P3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix3 = (a: P3, b: P3, t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** the stone that is left when a cube has been cut by every plane */
function hull(b: Block): Face[] {
  const { planes: P, c, R } = b; let F: Face[] = []; for (let a = 0; a < 3; a++) for (const s of [-1, 1]) { const n: P3 = [0, 0, 0]; n[a] = s; const u: P3 = [0, 0, 0], v: P3 = [0, 0, 0]; u[(a + 1) % 3] = s; v[(a + 2) % 3] = 1; F.push({ n, p: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]): P3 => [c[0] + (n[0] + u[0] * i + v[0] * j) * R, c[1] + (n[1] + u[1] * i + v[1] * j) * R, c[2] + (n[2] + u[2] * i + v[2] * j) * R]) }); }
  for (let k = 0; k < P.length; k += 4) {
    const n: P3 = [P[k], P[k + 1], P[k + 2]], d = P[k + 3], next: Face[] = [], rim: P3[] = []; let any = false;
    for (const f of F) { const out: P3[] = [], m = f.p.length; for (let i = 0; i < m; i++) { const a = f.p[i], q = f.p[(i + 1) % m], da = dot(n, a) - d, dq = dot(n, q) - d; if (da <= 1e-6) out.push(a); else any = true; if ((da > 1e-6 && dq < -1e-6) || (da < -1e-6 && dq > 1e-6)) { const x = mix3(a, q, da / (da - dq)); out.push(x); rim.push(x); } else if (Math.abs(da) <= 1e-6) rim.push(a); } if (out.length > 2) next.push({ n: f.n, p: out }); }
    if (!any) continue; F = next; if (rim.length < 3) continue;
    const o = rim.reduce((s, p): P3 => [s[0] + p[0] / rim.length, s[1] + p[1] / rim.length, s[2] + p[2] / rim.length], [0, 0, 0] as P3), u = unit(Math.abs(n[1]) > 0.9 ? cross([1, 0, 0], n) : cross([0, 1, 0], n)), v = cross(n, u);
    const ring = rim.map((p) => ({ p, a: Math.atan2(dot(sub(p, o), v), dot(sub(p, o), u)) })).sort((a, q) => a.a - q.a).map((q) => q.p).filter((p, i, l) => { const q = l[(i + 1) % l.length]; return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 1e-3; }); if (ring.length > 2) F.push({ n, p: ring });
  }
  return F;
}

export class Rocks {
  /** no bevels on what follows */ plain = false; private blocks: Block[] = []; private m = { top: 0, depth: 10, bob: 0 };
  constructor(private R: Rng) {}
  get count(): number { return this.blocks.length; }
  /** the lowest point of the last stone: hang a crystal there */
  get tip(): P3 { let t: P3 = [0, 1e9, 0]; for (const f of hull(this.blocks[this.blocks.length - 1])) for (const p of f.p) if (p[1] < t[1]) t = p; return [t[0], t[1], t[2]]; }
  mass(top: number, depth: number, bob = 0): this { this.m = { top, depth, bob }; return this; }
  private push(planes: number[], c: P3, R: number, r: number, moss: number, tone: number, lid: number, rise = 0): void { this.blocks.push({ lid, planes, c, R, bevel: this.plain ? 0 : Math.min(0.34, 0.035 + r * 0.055), tone, moss, top: this.m.top, depth: this.m.depth, bob: this.m.bob, rise }); }
  /**
   * A hanging stone. r = half width at the top, `long` = how much longer than wide (along `turn`, radians), lean = where the tip ends up from under the middle, waist = how far down (0..1) the sides turn in, girth = width left there,
   * courses = steps the stone is worn into, moss 0..1 = how much grows on what faces up
   */
  shard(o: { x: number; z: number; top: number; r: number; depth: number; long?: number; turn?: number; lean?: [number, number]; waist?: number; girth?: number; courses?: number; moss?: number; sides?: number; tilt?: number; /** 0..1: how much of the top edge has been broken off */ chisel?: number; /** how much of the depth is left when the point has been broken off, default about 0.96 */ cut?: number }): this {
    const R = this.R, n = o.sides ?? R.int(5, 7), a0 = R.next() * 6.283, lean = o.lean ?? [0, 0], waist = (o.waist ?? 0.5) * R.range(0.85, 1.15), girth = o.girth ?? 0.74, long = o.long ?? 1, tu = o.turn ?? 0, cs = Math.cos(tu), sn = Math.sin(tu), hw = o.depth * waist, P: number[] = [];
    const wide = (dx: number, dz: number): number => { const u = dx * cs + dz * sn, v = -dx * sn + dz * cs; return o.r * Math.hypot(u * long, v); };   // support of the ellipse
    const side = (a: number, lower: boolean, j: number): void => { const dx = Math.cos(a), dz = Math.sin(a), w = wide(dx, dz) * j, l = dx * lean[0] + dz * lean[1], s1 = (w * (1 - girth) - l * waist * 0.6) / hw, rw = w - s1 * hw, s2 = (rw - l * 0.9 + o.r * 0.03) / (o.depth - hw), s = lower ? s2 : s1, r0 = lower ? rw : w, y0 = lower ? o.top - hw : o.top, k = 1 / Math.hypot(1, s); P.push(dx * k, -s * k, dz * k, (dx * (o.x + dx * r0) - s * y0 + dz * (o.z + dz * r0)) * k); };
    for (let i = 0; i < n; i++) side(a0 + ((i + R.range(-0.26, 0.26)) / n) * 6.283, false, R.range(0.84, 1.06)); const m = Math.max(4, n - 1); for (let i = 0; i < m; i++) side(a0 + 0.4 + ((i + R.range(-0.3, 0.3)) / m) * 6.283, true, R.range(0.86, 1.08));
    const ti = o.tilt ?? 0.12, tx = R.range(-ti, ti), tz = R.range(-ti, ti), up = unit([tx, 1, tz]), down = unit([R.range(-0.5, 0.5), -1, R.range(-0.5, 0.5)]), tip: P3 = [o.x + lean[0], o.top - o.depth * (o.cut ?? 1) * R.range(0.93, 0.985), o.z + lean[1]]; P.push(...down, dot(down, tip));
    for (let i = 0, m = o.chisel ? 3 : 0; i < m; i++) { const a = a0 + i * 2.1 + R.range(-0.5, 0.5), dx = Math.cos(a), dz = Math.sin(a), w = wide(dx, dz), e = unit([dx, R.range(0.7, 1.9), dz]), cut = o.chisel! * R.range(0.25, 0.8) * w; P.push(...e, dot(e, [o.x + dx * (w - cut), o.top, o.z + dz * (w - cut)])); }
    const tone = R.range(-1, 1), c: P3 = [o.x + lean[0] * 0.4, o.top - o.depth / 2, o.z + lean[1] * 0.4], rad = Math.max(o.r * long * 1.3 + Math.hypot(...lean), o.depth * 0.55) + 1, nc = Math.max(1, o.courses ?? 1); let y = o.top;
    for (let i = 0; i < nc; i++) {
      const last = i === nc - 1, h = last ? 1e3 : (o.depth / nc) * R.range(0.62, 1.05), Q = P.slice(), grow = i ? R.range(-0.10, 0.07) * o.r : 0; for (let k = 0; k < Q.length; k += 4) Q[k + 3] += grow + R.range(-0.03, 0.03) * o.r;
      const lid: P3 = i ? unit([R.range(-0.16, 0.16), 1, R.range(-0.16, 0.16)]) : up; Q.push(...lid, dot(lid, [o.x + lean[0] * (o.top - y) / o.depth, y, o.z + lean[1] * (o.top - y) / o.depth])); if (!last) { const f = unit([R.range(-0.14, 0.14), -1, R.range(-0.14, 0.14)]); Q.push(...f, dot(f, [o.x, y - h, o.z])); }
      this.push(Q, c, rad, o.r, (o.moss ?? 0) * (i ? 0.5 : 1), tone + (i ? R.range(-0.5, 0.5) : 0), y); y -= h * 0.985; if (y < o.top - o.depth * 0.9) break;
    }
    return this;
  }
  /** a shelf: a flat slab that overhangs, for grass, a tree, a lantern */
  ledge(o: { x: number; z: number; top: number; r: number; h?: number; long?: number; turn?: number; moss?: number }): this { const h = o.h ?? o.r * 0.9; return this.shard({ ...o, depth: h * 1.9, waist: 0.24, girth: 0.97, sides: this.R.int(6, 8), moss: o.moss ?? 1, tilt: 0.04, courses: 1 }); }
  /** a standing stone, pointed at the top */
  spire(o: { x: number; z: number; foot: number; r: number; h: number; lean?: [number, number]; moss?: number; sides?: number }): this {
    const R = this.R, n = o.sides ?? R.int(5, 6), a0 = R.next() * 6.283, P: number[] = [], [lx, lz] = o.lean ?? [0, 0], top = o.foot + o.h; for (const k of [0, 1]) for (let i = 0; i < n; i++) { const a = a0 + k * 0.5 + ((i + R.range(-0.25, 0.25)) / n) * 6.283, dx = Math.cos(a), dz = Math.sin(a), w = o.r * R.range(0.85, 1.1), l = dx * lx + dz * lz, s = k ? (w * 0.72 - l * 0.9) / (o.h * 0.48) : (w * 0.28 - l * 0.5) / (o.h * 0.52), y0 = k ? o.foot + o.h * 0.52 : o.foot, r0 = k ? w * 0.72 + l * 0.5 : w, q = 1 / Math.hypot(1, s); P.push(dx * q, s * q, dz * q, (dx * (o.x + dx * r0) + s * y0 + dz * (o.z + dz * r0)) * q); }
    P.push(0, -1, 0, -(o.foot - o.r)); const t = unit([R.range(-0.5, 0.5), 1, R.range(-0.5, 0.5)]); P.push(...t, dot(t, [o.x + lx, top - o.h * 0.04, o.z + lz])); this.push(P, [o.x + lx / 2, o.foot + o.h / 2, o.z + lz / 2], Math.max(o.r * 1.4 + Math.hypot(lx, lz), o.h * 0.6) + o.r + 0.5, o.r, o.moss ?? 0.4, R.range(-0.6, 1), top, 1); return this;
  }

  /** a dressed stone: a box with worn corners. size = half sizes, lean = radians round its own x and z */
  block(o: { at: P3; size: P3; yaw?: number; lean?: [number, number]; moss?: number; tone?: number }): this {
    const R = this.R, [sx, sy, sz] = o.size, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(o.lean?.[0] ?? 0, o.yaw ?? 0, o.lean?.[1] ?? 0, 'YXZ')), v = new THREE.Vector3(), P: number[] = []; for (const [x, y, z, s] of [[1, 0, 0, sx], [-1, 0, 0, sx], [0, 1, 0, sy], [0, -1, 0, sy], [0, 0, 1, sz], [0, 0, -1, sz]]) { v.set(x + R.range(-0.04, 0.04), y + R.range(-0.03, 0.03), z + R.range(-0.04, 0.04)).normalize().applyQuaternion(q); P.push(v.x, v.y, v.z, v.x * o.at[0] + v.y * o.at[1] + v.z * o.at[2] + s); }
    const r = Math.hypot(sx, sy, sz); this.push(P, o.at, r + 0.2, Math.min(sx, sy, sz) * 2, o.moss ?? 0.3, o.tone ?? R.range(-0.5, 1), o.at[1] + sy); return this;
  }
  /** the ruin of a gate: two pillars of blocks and what is left of the bow over them. `at` = on the ground between the pillars, whole 0..1 = how much of the bow still stands */
  arch(at: P3, h: number, yaw = 0, o: { w?: number; whole?: number; moss?: number } = {}): this {
    const R = this.R, w = o.w ?? h * 0.34, b = h * 0.085, c = Math.cos(yaw), s = Math.sin(yaw), P = (u: number, y: number): P3 => [at[0] + c * u, at[1] + y, at[2] - s * u], moss = o.moss ?? 0.5, shoulder = h * 0.60, n = 7, whole = o.whole ?? 0.7;
    for (const k of [-1, 1]) { this.block({ at: P(k * w, b * 0.5), size: [b * 1.7, b * 0.9, b * 1.7], yaw, moss }); let y = b * 1.3; for (let i = 0; y < shoulder - b * 0.5; i++) { const t = b * (i % 2 ? 1.15 : 1.5); this.block({ at: P(k * w + R.range(-0.06, 0.06) * b, y + t), size: [b * (i % 2 ? 1.0 : 1.12), t * 0.97, b * 1.05], yaw: yaw + R.range(-0.05, 0.05), moss: 0 }); y += t * 2; } this.block({ at: P(k * w, shoulder + b * 0.45), size: [b * 1.5, b * 0.45, b * 1.4], yaw, moss }); }
    const y0 = shoulder + b * 0.9, last = Math.round(n * whole); for (let i = 0; i < n; i++) { if (i >= last && i < n - 1) continue; const a = ((i + 0.5) / n) * Math.PI, x = -Math.cos(a) * w, y = y0 + Math.sin(a) * w * 0.9; this.block({ at: P(x, y), size: [b * 1.05, (w * 1.45) / n, b * (i === n >> 1 ? 1.3 : 1.05)], yaw, lean: [0, Math.PI / 2 - a + Math.PI / 2 + R.range(-0.05, 0.05)], moss: i > 1 && i < n - 2 ? moss : 0 }); } return this;
  }
  /** height of the highest stone over (or under) a place, null where there is none. from = look only at the stones pushed since `mark` */
  top(x: number, z: number, from = 0): number | null {
    let best: number | null = null; for (let i = from; i < this.blocks.length; i++) { const b = this.blocks[i]; if (Math.hypot(b.c[0] - x, b.c[2] - z) > b.R * 1.75) continue; let lo = -1e9, hi = 1e9; const P = b.planes; for (let k = 0; k < P.length && lo <= hi; k += 4) { const e = P[k + 3] - P[k] * x - P[k + 2] * z, n = P[k + 1]; if (n > 1e-4) hi = Math.min(hi, e / n); else if (n < -1e-4) lo = Math.max(lo, e / n); else if (e < 0) hi = -1e9; } if (lo <= hi && hi < 1e8 && (best === null || hi > best)) best = hi; } return best;
  }

  /** where a ray first meets the stones gathered so far, or null */
  touch(from: P3, dir: P3, far = 30): P3 | null {
    let t = 0; while (t < far) { const p: P3 = [from[0] + dir[0] * t, from[1] + dir[1] * t, from[2] + dir[2] * t]; let d = 1e9; for (const b of this.blocks) { const e = Math.hypot(b.c[0] - p[0], b.c[1] - p[1], b.c[2] - p[2]) - b.R * 1.7; if (e > d) continue; let m = -1e9; const P = b.planes; for (let k = 0; k < P.length; k += 4) m = Math.max(m, P[k] * p[0] + P[k + 1] * p[1] + P[k + 2] * p[2] - P[k + 3]); d = Math.min(d, m); } if (d < 0.02) return p; t += Math.max(0.05, Math.min(d, 2)); } return null;
  }
  /** cut, bevel, shade and merge. `strip` = longest stretch of a facet without a vertex (the shade is kept in them) */
  build(look: RockLook, glows: Glow[] = [], strip = 2.6): THREE.Mesh {
    const B = this.blocks, pos: number[] = [], nor: number[] = [], rk: number[] = [], ex: number[] = [], idx: number[] = [];
    const reach = (b: Block): number => b.R * 1.05; const near = B.map((b) => B.filter((q) => q !== b && Math.hypot(q.c[0] - b.c[0], q.c[1] - b.c[1], q.c[2] - b.c[2]) < reach(b) + reach(q) + 2.5));
    const out = (b: Block, p: P3, cap: number): number => { let d = -1e9; const P = b.planes; for (let k = 0; k < P.length; k += 4) { const e = P[k] * p[0] + P[k + 1] * p[1] + P[k + 2] * p[2] - P[k + 3]; if (e > d) { d = e; if (d > cap) return d; } } return d; };
    B.forEach((b, bi) => {
      const F = hull(b), N = near[bi], V: P3[] = [], tol = Math.max(0.01, b.bevel * 0.5); const id = (p: P3): number => { for (let i = 0; i < V.length; i++) if (Math.hypot(V[i][0] - p[0], V[i][1] - p[1], V[i][2] - p[2]) < tol) return i; V.push(p); return V.length - 1; };
      type Ring = { n: P3; v: number[]; q: P3[] }; const rings: Ring[] = []; for (const f of F) { const v = f.p.map(id).filter((x, i, l) => x !== l[(i + 1) % l.length]); if (new Set(v).size > 2) rings.push({ n: f.n, v, q: [] }); }
      const edges = new Map<number, [Ring, P3, P3]>(), fans = new Map<number, { n: P3; p: P3 }[]>();
      for (const r of rings) { const m = r.v.length; for (let i = 0; i < m; i++) { const p = V[r.v[i]], a = sub(V[r.v[(i + m - 1) % m]], p), q = sub(V[r.v[(i + 1) % m]], p), la = Math.hypot(...a), lq = Math.hypot(...q), ua = unit(a), uq = unit(q), s = Math.max(0.12, Math.hypot(...cross(ua, uq))), w = Math.min(b.bevel, 0.40 * s * Math.min(la, lq)) / s; r.q.push([p[0] + (ua[0] + uq[0]) * w, p[1] + (ua[1] + uq[1]) * w, p[2] + (ua[2] + uq[2]) * w]); }
        for (let i = 0; i < m; i++) { edges.set(r.v[i] * 4096 + r.v[(i + 1) % m], [r, r.q[i], r.q[(i + 1) % m]]); let f = fans.get(r.v[i]); if (!f) fans.set(r.v[i], (f = [])); f.push({ n: r.n, p: r.q[i] }); } }
      type PV = { p: P3; n: P3 }; const emit = (poly: PV[], edge: number): void => {
        let lo = 1e9, hi = -1e9; for (const v of poly) { lo = Math.min(lo, v.p[1]); hi = Math.max(hi, v.p[1]); } const k0 = Math.floor(lo / strip), k1 = hi - lo < strip * 0.7 ? k0 : Math.floor((hi - 1e-4) / strip);
        for (let k = k0; k <= k1; k++) {
          let q = poly; if (k1 > k0) { for (const [s, y] of [[1, k * strip], [-1, (k + 1) * strip]] as [number, number][]) { if ((s > 0 && k === k0) || (s < 0 && k === k1)) continue; const o: PV[] = []; for (let i = 0; i < q.length; i++) { const a = q[i], c = q[(i + 1) % q.length], da = (a.p[1] - y) * s, dc = (c.p[1] - y) * s; if (da >= 0) o.push(a); if (da > 0 !== dc > 0 && da !== dc) { const t = da / (da - dc); if (t > 0 && t < 1) o.push({ p: mix3(a.p, c.p, t), n: unit(mix3(a.n, c.n, t)) }); } } q = o; } if (q.length < 3) continue; }
          // what lies inside another stone is never seen
          if (N.some((o) => q.every((v) => out(o, v.p, 0) < -0.04))) continue;
          const at = pos.length / 3; for (const v of q) { let occ = 0; for (const [h, w] of [[0.45, 0.30], [1.3, 0.34], [3.2, 0.36]]) { const s: P3 = [v.p[0] + v.n[0] * h, v.p[1] + v.n[1] * h, v.p[2] + v.n[2] * h]; let d = h; for (const o of N) { const e = out(o, s, d); if (e < d) d = e; } occ += w * (1 - clamp01(d / h)); }
            let g = 0; for (const l of glows) { const e = Math.hypot(l.x - v.p[0], l.y - v.p[1], l.z - v.p[2]) / l.r; if (e < 1) g += (1 - e) * (1 - e) * (l.k ?? 1) * (0.80 + 0.20 * clamp01(0.5 - 0.5 * (v.n[0] * (v.p[0] - l.x) + v.n[1] * (v.p[1] - l.y) + v.n[2] * (v.p[2] - l.z)) / Math.max(0.2, e * l.r))); }
            pos.push(...v.p); nor.push(...v.n); rk.push(1 - occ, edge, b.tone, b.rise ? -0.1 * (v.p[1] - b.c[1]) / b.R : clamp01((b.top - v.p[1]) / b.depth)); ex.push(b.bob, b.moss, g, b.lid); }
          for (let i = 1; i < q.length - 1; i++) idx.push(at, at + i, at + i + 1);
        }
      };
      if (!b.bevel) { for (const f of F) emit(f.p.map((p) => ({ p, n: f.n })), 0); return; }
      for (const r of rings) emit(r.q.map((p) => ({ p, n: r.n })), 0);
      for (const [key, [r, a, c]] of edges) { const i = Math.floor(key / 4096), j = key % 4096; if (i > j) continue; const o = edges.get(j * 4096 + i); if (!o) continue; emit([{ p: c, n: r.n }, { p: a, n: r.n }, { p: o[2], n: o[0].n }, { p: o[1], n: o[0].n }], 1); }
      for (const [, f] of fans) { if (f.length < 3) continue; const n = unit(f.reduce((s, q): P3 => [s[0] + q.n[0], s[1] + q.n[1], s[2] + q.n[2]], [0, 0, 0] as P3)), u = unit(Math.abs(n[1]) > 0.9 ? cross([1, 0, 0], n) : cross([0, 1, 0], n)), w = cross(n, u), o = f.reduce((s, q): P3 => [s[0] + q.p[0] / f.length, s[1] + q.p[1] / f.length, s[2] + q.p[2] / f.length], [0, 0, 0] as P3);
        emit(f.map((q) => ({ q, a: Math.atan2(dot(sub(q.p, o), w), dot(sub(q.p, o), u)) })).sort((a, q) => a.a - q.a).map(({ q }) => ({ p: q.p, n: q.n })), 1); }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aRk', new THREE.Float32BufferAttribute(rk, 4)); g.setAttribute('aEx', new THREE.Float32BufferAttribute(ex, 4)); g.setIndex(idx); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, rockMaterial(look)); m.name = 'island-rock'; m.layers.set(LAYER.OPAQUE); m.castShadow = false; m.userData.noFit = true; m.frustumCulled = false; return m;
  }
}

const c3 = (s: string): THREE.Color => new THREE.Color(s);
export function rockMaterial(look: RockLook): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ name: 'island-rock', toneMapped: false, uniforms: hangUniforms({ uTopC: { value: c3(look.top) }, uMidC: { value: c3(look.mid) }, uLowC: { value: c3(look.low) }, uBandC: { value: c3(look.band) }, uMossC: { value: c3(look.moss) }, uMossL: { value: c3(look.moss2) }, uCrystal: CRYSTAL_GLOW }),
    vertexShader: /* glsl */`${HANG_VERT} attribute vec4 aRk, aEx; varying vec3 vW, vP, vN; varying vec4 vRk, vEx; void main(){ vP = position; vN = normal; vRk = aRk; vEx = aEx; vW = (modelMatrix * vec4(hang(position, aEx.x), 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
    fragmentShader: /* glsl */`${HANG_FRAG} uniform vec3 uTopC, uMidC, uLowC, uBandC, uMossC, uMossL, uCrystal; varying vec3 vW, vP, vN; varying vec4 vRk, vEx;
      void main(){
        vec3 N = normalize(vN), V = normalize(uCamPos - vW); float d = vRk.w, px = fwidth(vP.y) + fwidth(vP.x) + fwidth(vP.z); vec2 tn = N.xz / max(length(N.xz), 1e-3); float u = dot(vP.xz, vec2(-tn.y, tn.x)) * smoothstep(0.1, 0.4, length(N.xz)) + vP.x * smoothstep(0.4, 0.1, length(N.xz));
        float flat_ = smoothstep(0.45, 0.60, abs(N.y)); vec4 n1 = mix(texture2D(tNoise, vec2(u * 0.045 + vRk.z * 0.3, vP.y * 0.030)), texture2D(tNoise, vP.xz * 0.050), flat_), n2 = mix(texture2D(tNoise, vec2(u * 0.19, vP.y * 0.017 + vRk.z)), texture2D(tNoise, vP.xz * 0.17), flat_);
        // the beds: each has its own depth of colour, a dark seam below and a pale lip above, both broken. They dip a little, and from stone to stone they are out of step
        float y = vP.y + (texture2D(tNoise, vP.xz * 0.012).r - 0.5) * 4.0 + vRk.z * 0.30 + (n1.g - 0.5) * 0.45, q = y * 0.46 + 0.35 * sin(y * 0.37), id = floor(q), f = q - id, h1 = pkHash(vec2(id, 3.0)), w = 0.02 + px * 0.05, side_ = (1.0 - flat_) * (1.0 - 0.8 * clamp(-vEx.y, 0.0, 1.0));   // a calm face keeps a fifth of its beds and cracks
        vec3 c = mix(uTopC, uMidC, smoothstep(0.03, 0.36, d + (n1.r - 0.5) * 0.14)); c = mix(c, uLowC, smoothstep(0.34, 0.98, d)); c *= 1.0 + 0.09 * vRk.z;
        vec3 bed = mix(uBandC, uLowC * 0.9, smoothstep(0.3, 1.0, d)); c = mix(c, bed, (0.62 * step(0.60, h1) + 0.22 * step(0.34, h1) * step(h1, 0.60)) * side_); c = mix(c, c * 1.13 + 0.02, step(h1, 0.16) * side_);
        float seam = smoothstep(0.050 + w, 0.050, f) * smoothstep(0.40, 0.48, n2.b + 0.05) + smoothstep(0.88 - w, 0.88, f) * -0.55 * smoothstep(0.46, 0.52, n2.g); c *= mix(vec3(1.0), seam > 0.0 ? vec3(0.66, 0.62, 0.78) : vec3(1.24, 1.22, 1.16), abs(seam) * side_ * smoothstep(0.35, 0.12, px));
        // broad strokes downward, as a brush would follow the fall of the stone
        c *= mix(vec3(1.0), vec3(0.88, 0.86, 0.95), smoothstep(0.55, 0.60, n2.r)) * mix(vec3(1.0), vec3(1.07, 1.05, 1.02), smoothstep(0.56, 0.61, n2.g));
        // painted from light to dark down every stone, and a few cracks that start at an edge and die in the face
        c *= mix(vec3(1.07, 1.05, 1.02), vec3(0.80, 0.78, 0.90), smoothstep(0.1, 4.2, vEx.w - vP.y) * side_ * (1.0 - 0.5 * d));
        { float cu = u * 0.30 + vRk.z * 3.1, hh = pkHash(vec2(floor(cu), floor(vRk.z * 40.0))), cy = vEx.w - vP.y, len = mix(1.3, 4.6, fract(hh * 7.3)), zig = (abs(fract(cy * 0.55 + hh) - 0.5) - 0.25) * 0.62 + (abs(fract(cy * 1.57 + hh * 3.0) - 0.5) - 0.25) * 0.26;
          float e = (fract(cu) - 0.5 - zig * 0.30) / 0.30, kw = 0.050 * max(0.0, 1.0 - cy / len) * step(0.52, hh) * side_ * smoothstep(0.22, 0.10, px), ck = kw > 0.001 ? smoothstep(kw + px * 0.35, max(0.0, kw - px * 0.35), abs(e)) : 0.0, lip = kw > 0.001 ? smoothstep(kw + px * 0.35, kw, abs(e - kw * 2.0)) : 0.0; c = mix(c, c * 1.15 + 0.02, lip); c = mix(c, c * vec3(0.50, 0.45, 0.64), ck); }
        // edges are worn pale, not everywhere
        float worn = vRk.y * smoothstep(0.38, 0.46, n1.b + 0.12); c = mix(c, c * 1.28 + vec3(0.07, 0.06, 0.05), worn * (1.0 - 0.45 * d));
        // moss lies on what faces up and runs over the edge
        float fine = texture2D(tNoise, mix(vec2(u * 0.34, vP.y * 0.05), vP.xz * 0.30, flat_)).r, drip = vEx.y > 0.01 ? vEx.y * (N.y * 1.05 + 0.10) + (1.0 - flat_) * (0.42 * smoothstep(1.3, 0.0, vEx.w - vP.y) - 0.30) + (fine - 0.5) * mix(0.9, 0.42, flat_) + (n1.r - 0.5) * 1.5 * flat_ : -1.0, mk = smoothstep(0.50 - w, 0.50 + w, drip); c = mix(c, c * vec3(0.70, 0.72, 0.80), smoothstep(0.40 - w, 0.40 + w, drip)); c = mix(c, mix(uMossC, uMossL, smoothstep(0.50, 0.53, n1.g * 0.8 + n2.g * 0.2 + 0.03 * N.y)), mk);
        float lit, ao = smoothstep(0.05, 0.92, vRk.x); c = hangPaint(c, N, vW, ao, lit);
        // crystals nearby
        float g = vEx.z * (0.85 + 0.15 * sin(uTime * 0.9 + vP.x * 0.3)); c += uCrystal * (mix(0.16, 0.55, uNight) * g * (0.35 + 0.65 * smoothstep(0.12, 0.16, g)));
        // the sky wraps the shady side of the silhouette, the sun the other
        float fr = 1.0 - max(dot(N, V), 0.0); c += celRim(N, V, 0.45, lit) * (0.4 + 0.6 * c) + uPkMid * 0.16 * smoothstep(0.62, 0.72, fr) * (1.0 - lit) * ao;
        gl_FragColor = vec4(max(hangFar(c, vW), vec3(0.0)), celInk(0.36 * (1.0 - 0.9 * pkHaze(distance(vW, uCamPos))), (viewMatrix * vec4(N, 0.0)).xyz)); }` });
}
/** the colour crystals throw on what is near them; shared by every material of the kit, set by crystal.ts */
export const CRYSTAL_GLOW: THREE.IUniform<THREE.Color> = { value: new THREE.Color('#38d8f4') };
