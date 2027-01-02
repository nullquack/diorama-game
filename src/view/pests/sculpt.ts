/**
 * Procedural sculpting toolkit for the pests. A `Sculpt` collects closed surfaces (lofts, thick sheets, tubes, SDF blobs), tufts and drawn patches
 * (eyes, mouths) into one indexed geometry whose vertices know their two flat colours, gloss, bone(s) and pattern.
 *
 * Attributes:  position f32x3 · normal i8x4n · aGloss i8x4n (x = gloss, or the slant of an eye) · aCol u8x4n (rgb = sqrt(linear), a = painted shade: 1 = none)
 *              aCol2 u8x4n (second colour, a = pattern parameter) · aBone u8x4 (bone0, bone1, weight1*255, pattern id) · aUv f32x2 (pattern space)
 */
import * as THREE from 'three';
import { clamp, clamp01, lerp } from '@/core/math';

export type V3 = [number, number, number];
export type Col = [number, number, number];
const tc = new THREE.Color();
const colCache = new Map<string, Col>();
/** sRGB hex → linear rgb */
export const hex = (h: string): Col => { let c = colCache.get(h); if (!c) { tc.set(h); c = [tc.r, tc.g, tc.b]; colCache.set(h, c); } return c; };
export const mixc = (a: Col, b: Col, t: number): Col => { t = clamp01(t); return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; };
export const mulc = (a: Col, k: number): Col => [a[0] * k, a[1] * k, a[2] * k];
export const ss = (a: number, b: number, x: number): number => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Drawn patterns, all flat colours with clean edges (see shader.ts). `col` is the ground, `col2` the figure, `a2` the parameter. */
export const PAT = {
  plain: 0, /** bands across uv.y, a2 = share of col2 */ stripe: 1, /** staggered dots, a2 = radius */ dots: 2, /** planar uv -1..1 */ carpet: 3, /** uv.x round, uv.y along 0..1 */ knit: 4,
  /** uv -1..1 on a lens; col iris, col2 lid, a2 darkness of the white, gloss = slant */ eye: 5, /** same, dark all over */ bead: 6, /** same, a lamp behind a slit */ lamp: 7, /** uv -1..1, col skin, col2 fang side */ mouth: 8,
  wingArgyle: 9, wingGlass: 10, hawkFore: 11, hawkHind: 12, /** planar uv -1..1 */ skull: 13, wallpaper: 14, /** lantern cap: uv.x round, uv.y rim 0 → top 1 */ cap: 15, auger: 16, /** uv.y 0 front → 1 hem, col2 trim, a2 how late it glows */ plate: 17,
  /** uv.x 0 root → 1 tip */ tuft: 18, crown: 19, /** gives light of its own */ glow: 20, /** planar uv: a robber's mask */ mask: 21, /** trim where uv.y > a2 */ trim: 22, /** disc with four holes, uv -1..1 */ button: 23, coin: 24, /** planar uv */ damask: 25,
  // ---- Skyhearth (how to fill them in: kit.ts, which has a ready skin for each)
  /** looked into: col body, col2 deep, uv = height and size of the star inside, gloss = its hue, a2 = .5 if small ones circle it + how much individuals differ */ jelly: 26,
  /** uv.x 0..1 from finger to finger, uv.y 0 arm → 1 hem; col arm, col2 hem, a2 light that comes through */ membrane: 27,
  /** uv in scales; a2 = share of scales picked out in col2 */ scales: 28, /** a square lens (n -4): col cloth, col2 thread */ patch: 29,
  /** uv.x in stitches, uv.y 0 hem → 1; hem of width a2 in col2 */ cloth: 30, /** uv.y 0 root → 1 tip; col hot, col2 outer; redrawn eight times a second, gives light */ flame: 31,
  /** an eye with a slit: col iris, col2 lid */ slit: 32, /** two-tone mirror: col lit, col2 deep */ metal: 33, /** facets with a light inside: col light, col2 deep, uv.y 0 root → 1 tip, a2 glow */ crystal: 34,
  /** a hood or cap seen from above: uv.x round (0.5 = along the top), uv.y 0 brim → 1 tip; col cloth, col2 the light seam on the ridge, a2 how wide */ hood: 36,
  /** uv.y 0..1: a light under the skin (throat, belly) in col2 where uv.y > a2; uv.x counts windows along it, 0 = one piece */ lit: 35,
  /** the skin of a toad: col × the colour of whoever it was (S6.w), blotches of col2 on the upper side, belly where a2 > .5 */ toad: 37,
} as const;
/** patterns that are eyes, for portraits and faces */
export const isEye = (pat: number): boolean => pat === PAT.eye || pat === PAT.bead || pat === PAT.lamp || pat === PAT.slit;

export interface Pt { x: number; y: number; z: number; u: number; v: number }
export type BoneW = [number, number, number];
export interface Skin {
  col: Col | ((p: Pt) => Col); col2?: Col | ((p: Pt) => Col); /** pattern parameter 0..1 */ a2?: number | ((p: Pt) => number);
  /** strength of the hard highlight 0..1. NEGATIVE on anything that is no face: dyed cloth, so much of its colour (0..1) changes from one to the next (as painted, darker and cooler, lighter and warmer) */ gloss?: number;
  pat?: number; /** pattern space, default the surface's own u,v */ uv?: (p: Pt) => [number, number];
  /** painted shade, 1 = none */ shade?: number | ((p: Pt) => number);
  bone?: number | ((p: Pt) => BoneW);
}
/** Piecewise profile through [t, value] knots, monotone-ish smooth. */
export function prof(k: [number, number][]): (t: number) => number {
  return (t) => {
    let i = 0; while (i < k.length - 2 && k[i + 1][0] <= t) i++;
    const a = k[Math.max(0, i - 1)], b = k[i], c = k[i + 1], d = k[Math.min(k.length - 1, i + 2)];
    const h = c[0] - b[0] || 1e-6, f = clamp01((t - b[0]) / h);
    const s1 = (c[1] - b[1]) / h;
    let m0 = i > 0 ? (c[1] - a[1]) / (c[0] - a[0]) : s1 * 1.5, m1 = i < k.length - 2 ? (d[1] - b[1]) / (d[0] - b[0]) : s1 * 1.5;
    if (s1 === 0) { m0 = 0; m1 = 0; } else { m0 = clamp(m0 / s1, 0, 3) * s1; m1 = clamp(m1 / s1, 0, 3) * s1; }
    const f2 = f * f, f3 = f2 * f;
    return (2 * f3 - 3 * f2 + 1) * b[1] + (f3 - 2 * f2 + f) * h * m0 + (-2 * f3 + 3 * f2) * c[1] + (f3 - f2) * h * m1;
  };
}
/** Catmull-Rom through points, t in 0..1 */
export function curve(p: V3[]): (t: number) => V3 {
  const n = p.length - 1;
  return (t) => {
    const f = clamp(t, 0, 1) * n, i = Math.min(n - 1, Math.floor(f)), k = f - i;
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(n, i + 2)];
    const o: V3 = [0, 0, 0];
    for (let j = 0; j < 3; j++) o[j] = 0.5 * (2 * b[j] + (c[j] - a[j]) * k + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * k * k + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * k * k * k);
    return o;
  };
}
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const vec = { sub, cross, dot, norm };

/** Mesh density while sculpting. pestModel() lowers it for the version seen from the play camera. */
export const DETAIL = { q: 1, tuft: 1, /** one of hundreds */ crowd: false };
/** sculpting for the crowds of Night Horde: leave out what nobody sees at forty pixels (fingers, toes, teeth, the far side of things). Never leave out a bone */
export const far = (): boolean => DETAIL.crowd;
/** negative = exactly so many */ const around = (n: number): number => (n < 0 ? -n : n <= 5 && DETAIL.q < 1.3 ? n : Math.max(5, Math.round(n * DETAIL.q))), along = (m: number): number => (m < 0 ? -m : m <= 3 && DETAIL.q < 1.3 ? m : Math.max(3, Math.round(m * DETAIL.q)));

export interface LoftOpts {
  /** centre line */
  path: ((t: number) => V3) | V3[];
  /** half width, half height above, half height below (default = above) */
  sec: (t: number) => [number, number] | [number, number, number];
  n?: number; m?: number;
  /** superellipse exponent, 2 = round, 3+ = boxier */
  e?: number;
  /** cross-section up hint */
  up?: V3;
  /** 'cos' concentrates rings at both ends (round caps) */
  ts?: 'cos' | 'lin';
  /** radial displacement in units */
  disp?: (t: number, a: number, p: V3) => number;
  /** turn the lower half into the inside of a shell of this thickness */
  shell?: number;
}
export interface SdfPrim { d: (x: number, y: number, z: number) => number; k?: number; skin: Skin; cut?: boolean }

/** the field of several shapes flowing into each other (k = how softly) */
export const union = (prims: SdfPrim[]) => (x: number, y: number, z: number): number => {
  let d = 1e9;
  for (const p of prims) { const q = p.d(x, y, z), k = p.k ?? 0.1; if (p.cut) { const h = clamp01(0.5 - (0.5 * (d + q)) / k); d = lerp(d, -q, h) + k * h * (1 - h); } else { if (q - d > k) continue; const h = clamp01(0.5 + (0.5 * (d - q)) / k); d = lerp(d, q, h) - k * h * (1 - h); } }
  return d;
};
/** where the skin of such a body lies on the way from `from` towards `to`, and which way it faces: for eyes, patches and crystals that sit on it */
export function onSkin(prims: SdfPrim[], from: V3, to: V3): { p: V3; n: V3; yaw: number; pitch: number } {
  const f = union(prims), d = norm(sub(to, from)); let t = 0; for (let i = 0; i < 80; i++) { const q = f(from[0] + d[0] * t, from[1] + d[1] * t, from[2] + d[2] * t); if (q < 1e-4) break; t += q * 0.8; }
  const p: V3 = [from[0] + d[0] * t, from[1] + d[1] * t, from[2] + d[2] * t], e = 2e-3, n = norm([f(p[0] + e, p[1], p[2]) - f(p[0] - e, p[1], p[2]), f(p[0], p[1] + e, p[2]) - f(p[0], p[1] - e, p[2]), f(p[0], p[1], p[2] + e) - f(p[0], p[1], p[2] - e)]);
  return { p, n, yaw: Math.atan2(n[0], n[2]), pitch: Math.asin(clamp(n[1], -1, 1)) };
}

export class Sculpt {
  pos: number[] = []; nrm: number[] = []; col: number[] = []; col2: number[] = []; gloss: number[] = []; bone: number[] = []; uv: number[] = []; idx: number[] = [];
  /** default bone for surfaces that do not say */
  cur = 0;
  get count(): number { return this.pos.length / 3; }

  private push(p: V3, u: number, v: number, s: Skin): number {
    const q: Pt = { x: p[0], y: p[1], z: p[2], u, v };
    const c = typeof s.col === 'function' ? s.col(q) : s.col, c2 = s.col2 === undefined ? c : typeof s.col2 === 'function' ? s.col2(q) : s.col2;
    const b = typeof s.bone === 'function' ? s.bone(q) : ([s.bone ?? this.cur, 0, 0] as BoneW), w = s.uv ? s.uv(q) : null;
    this.pos.push(p[0], p[1], p[2]); this.nrm.push(0, 0, 0); this.uv.push(w ? w[0] : u, w ? w[1] : v);
    this.col.push(c[0], c[1], c[2], typeof s.shade === 'function' ? s.shade(q) : s.shade ?? 1); this.col2.push(c2[0], c2[1], c2[2], typeof s.a2 === 'function' ? s.a2(q) : s.a2 ?? 0);
    this.gloss.push(s.gloss ?? 0); this.bone.push(b[0], b[1], b[2], s.pat ?? 0);
    return this.count - 1;
  }
  /** recompute smooth normals for vertices from v0 on, welding coincident positions */
  private smooth(v0: number, i0: number): void {
    const { pos, nrm, idx } = this; const map = new Map<string, number>(); const rep = new Int32Array(this.count - v0);
    for (let i = v0; i < this.count; i++) { const k = `${Math.round(pos[i * 3] * 5e3)},${Math.round(pos[i * 3 + 1] * 5e3)},${Math.round(pos[i * 3 + 2] * 5e3)}`; let r = map.get(k); if (r === undefined) { r = i; map.set(k, i); } rep[i - v0] = r; }
    const acc = new Float64Array((this.count - v0) * 3);
    for (let t = i0; t < idx.length; t += 3) {
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const i of [idx[t], idx[t + 1], idx[t + 2]]) { const r = (rep[i - v0] - v0) * 3; acc[r] += nx; acc[r + 1] += ny; acc[r + 2] += nz; }
    }
    for (let i = v0; i < this.count; i++) { const r = (rep[i - v0] - v0) * 3; const l = Math.hypot(acc[r], acc[r + 1], acc[r + 2]) || 1; nrm[i * 3] = acc[r] / l; nrm[i * 3 + 1] = acc[r + 1] / l; nrm[i * 3 + 2] = acc[r + 2] / l; }
  }

  loft(o: LoftOpts, s: Skin): this {
    const f = typeof o.path === 'function' ? o.path : curve(o.path), n = around(o.n ?? 12), m = along(o.m ?? 12), e = 2 / (o.e ?? 2), v0 = this.count, i0 = this.idx.length;
    let up: V3 = o.up ?? [0, 1, 0];
    const rows: number[][] = [];
    for (let j = 0; j <= m; j++) {
      const lin = j / m, t = o.ts === 'lin' ? lin : 0.5 - 0.5 * Math.cos(Math.PI * lin);
      const c = f(t), d = 0.004; const T = norm(sub(f(Math.min(1, t + d)), f(Math.max(0, t - d))));
      let X = cross(up, T); if (Math.hypot(...X) < 1e-4) X = cross([0, 0, 1], T); X = norm(X); const Y = cross(T, X);
      if (o.up === undefined) up = Y; // parallel transport
      const [w, h, hb = h] = o.sec(t);
      if (Math.max(w, h) < 1e-4) { rows.push([this.push(c, 0.5, t, s)]); continue; }
      const row: number[] = [];
      for (let i = 0; i <= n; i++) { // seam sits under the belly, duplicated so uv stays continuous
        const a = (i / n) * Math.PI * 2 - Math.PI / 2; let ca = Math.cos(a), sa = Math.sin(a);
        const px = Math.sign(ca) * Math.pow(Math.abs(ca), e), py = Math.sign(sa) * Math.pow(Math.abs(sa), e);
        let lx = px * w, ly = sa >= 0 ? py * h : py * hb;
        if (o.shell !== undefined && sa < 0) { const th = o.shell; lx = px * Math.max(0.01, w - th * 0.6); ly = Math.max(-0.02, -py * (h - th)); }
        const p: V3 = [c[0] + X[0] * lx + Y[0] * ly, c[1] + X[1] * lx + Y[1] * ly, c[2] + X[2] * lx + Y[2] * ly];
        if (o.disp && !(o.shell !== undefined && sa < 0)) { const k = o.disp(t, a, p), l = Math.hypot(lx, ly) || 1; ca = lx / l; sa = ly / l; for (let q = 0; q < 3; q++) p[q] += (X[q] * ca + Y[q] * sa) * k; }
        row.push(this.push(p, i / n, t, s));
      }
      rows.push(row);
    }
    // caps
    if (rows[0].length > 1) rows.unshift([this.push(f(0), 0.5, 0, s)]);
    if (rows[rows.length - 1].length > 1) rows.push([this.push(f(1), 0.5, 1, s)]);
    for (let j = 0; j < rows.length - 1; j++) {
      const A = rows[j], B = rows[j + 1];
      for (let i = 0; i < n; i++) {
        const k = i + 1;
        if (A.length === 1 && B.length === 1) continue;
        if (A.length === 1) this.idx.push(A[0], B[k], B[i]);
        else if (B.length === 1) this.idx.push(A[i], A[k], B[0]);
        else this.idx.push(A[i], A[k], B[i], A[k], B[k], B[i]);
      }
    }
    this.smooth(v0, i0); return this;
  }
  /** Round tube through points with per-knot radii. */
  tube(pts: V3[], r: number | number[], s: Skin, n = 7, m = 0, flat = 1): this {
    const rr = typeof r === 'number' ? () => r : ((k) => (t: number) => { const f = t * (k.length - 1), i = Math.min(k.length - 2, Math.floor(f)); const u = f - i; return lerp(k[i], k[i + 1], u * u * (3 - 2 * u)); })(r);
    return this.loft({ path: pts, sec: (t) => { const q = rr(t); return [q, q * flat]; }, n, m: m || Math.max(3, (pts.length - 1) * 3), ts: 'lin' }, s);
  }
  /** Tapered limb segment with round ends; `belly` swells the middle. */
  limb(a: V3, b: V3, ra: number, rb: number, s: Skin, o: { n?: number; m?: number; belly?: number; bow?: V3; flat?: number } = {}): this {
    const bow = o.bow ?? [0, 0, 0], L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), d = norm(sub(b, a));
    const e0 = ra / (L + ra + rb), e1 = rb / (L + ra + rb);
    const A: V3 = [a[0] - d[0] * ra, a[1] - d[1] * ra, a[2] - d[2] * ra], B: V3 = [b[0] + d[0] * rb, b[1] + d[1] * rb, b[2] + d[2] * rb];
    return this.loft({
      path: (t) => { const q = 4 * t * (1 - t); return [lerp(A[0], B[0], t) + bow[0] * q, lerp(A[1], B[1], t) + bow[1] * q, lerp(A[2], B[2], t) + bow[2] * q]; },
      sec: (t) => {
        let r = lerp(ra, rb, t) + (o.belly ?? 0) * Math.sin(Math.PI * clamp01(t)) ** 1.5;
        if (t < e0) { const q = 1 - t / e0; r = ra * Math.sqrt(Math.max(0, 1 - q * q)); } else if (t > 1 - e1) { const q = 1 - (1 - t) / e1; r = rb * Math.sqrt(Math.max(0, 1 - q * q)); }
        return [r, r * (o.flat ?? 1)];
      }, n: o.n ?? 7, m: o.m ?? 7,
    }, s);
  }
  ball(c: V3, r: number | V3, s: Skin, n = 12, m = 8, disp?: LoftOpts['disp'], rot?: THREE.Euler): this {
    const R: V3 = typeof r === 'number' ? [r, r, r] : r, v0 = this.count;
    this.loft({ path: (t) => [c[0], c[1], c[2] - R[2] + 2 * R[2] * t], sec: (t) => { const q = Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)); return [R[0] * q, R[1] * q]; }, n, m, up: [0, 1, 0], disp }, s);
    if (rot) this.spin(v0, c, rot);
    return this;
  }
  /** Rotate every vertex from v0 on about c. */
  spin(v0: number, c: V3, rot: THREE.Euler, scale = 1): this {
    const m = new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(rot)), v = new THREE.Vector3();
    for (let i = v0; i < this.count; i++) {
      v.set(this.pos[i * 3] - c[0], this.pos[i * 3 + 1] - c[1], this.pos[i * 3 + 2] - c[2]).applyMatrix3(m).multiplyScalar(scale); this.pos[i * 3] = v.x + c[0]; this.pos[i * 3 + 1] = v.y + c[1]; this.pos[i * 3 + 2] = v.z + c[2];
      v.set(this.nrm[i * 3], this.nrm[i * 3 + 1], this.nrm[i * 3 + 2]).applyMatrix3(m); this.nrm[i * 3] = v.x; this.nrm[i * 3 + 1] = v.y; this.nrm[i * 3 + 2] = v.z;
    }
    return this;
  }
  move(v0: number, d: V3): this { for (let i = v0; i < this.count; i++) for (let k = 0; k < 3; k++) this.pos[i * 3 + k] += d[k]; return this; }
  /** Thick parametric sheet: outer surface f(u,v), inner = f - n*th. Rounded rim. `flip` when f's u×v normal points inwards. */
  sheet(f: (u: number, v: number) => V3, nu: number, nv: number, th: number | ((u: number, v: number) => number), s: Skin, flip = false, inner?: Skin): this {
    nu = around(nu); nv = along(nv); const v0 = this.count, i0 = this.idx.length; const T = typeof th === 'number' ? () => th : th;
    const P: V3[] = [], N: V3[] = []; const h = 1e-3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = f(u, v); P.push(p);
      const du = sub(f(Math.min(1, u + h), v), f(Math.max(0, u - h), v)), dv = sub(f(u, Math.min(1, v + h)), f(u, Math.max(0, v - h)));
      let q = cross(du, dv); if (Math.hypot(...q) < 1e-12) { const e = 0.02, uu = clamp(u, e, 1 - e), vv = clamp(v, e, 1 - e); q = cross(sub(f(uu + h, vv), f(uu - h, vv)), sub(f(uu, vv + h), f(uu, vv - h))); }
      N.push(flip ? norm([-q[0], -q[1], -q[2]]) : norm(q));
    }
    const W = nu + 1, a: number[] = [], b: number[] = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) a.push(this.push(P[j * W + i], i / nu, j / nv, s));
    const ins = inner ?? s;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const k = j * W + i, t = T(i / nu, j / nv); b.push(this.push([P[k][0] - N[k][0] * t, P[k][1] - N[k][1] * t, P[k][2] - N[k][2] * t], i / nu, j / nv, ins)); }
    const quad = (p: number, q: number, r: number, t: number): void => { if (flip) this.idx.push(p, r, q, q, r, t); else this.idx.push(p, q, r, q, t, r); };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * W + i; quad(a[k], a[k + 1], a[k + W], a[k + W + 1]); quad(b[k + 1], b[k], b[k + W + 1], b[k + W]); }
    for (let i = 0; i < nu; i++) { quad(b[i], b[i + 1], a[i], a[i + 1]); const k = nv * W + i; quad(a[k], a[k + 1], b[k], b[k + 1]); }
    for (let j = 0; j < nv; j++) { const k = j * W; quad(b[k], a[k], b[k + W], a[k + W]); const q = k + nu; quad(a[q], b[q], a[q + W], b[q + W]); }
    this.smooth(v0, i0); return this;
  }
  /** Single-layer film (wings). f's u x v normal faces up. */
  film(f: (u: number, v: number) => V3, nu: number, nv: number, s: Skin, flip = false): this {
    nu = around(nu); nv = along(nv); const v0 = this.count, i0 = this.idx.length, W = nu + 1; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) this.push(f(i / nu, j / nv), i / nu, j / nv, s);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = v0 + j * W + i, b = a + 1, c = a + W, d = c + 1; if (flip) this.idx.push(a, c, b, b, c, d); else this.idx.push(a, b, c, b, d, c); }
    this.smooth(v0, i0); return this;
  }
  /** A ring round the z axis (collars, cuffs). u runs round it. */
  ring(c: V3, R: number, r: number, s: Skin, n = 14, m = 6): this {
    n = around(n); m = around(m); const v0 = this.count, i0 = this.idx.length; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, b = (j / m) * Math.PI * 2, q = R + r * Math.cos(b); this.push([c[0] + Math.cos(a) * q, c[1] + Math.sin(a) * q, c[2] + r * Math.sin(b)], i / n, j / m, s); }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = v0 + j * (n + 1) + i, b = a + 1, d = a + n + 1; this.idx.push(a, b, d, b, d + 1, d); } this.smooth(v0, i0); return this;
  }
  /** Flat cut faces (crystals, chipped stone): points and polygons, counter-clockwise from outside. uv.y comes from `v`, one number per point. */
  facets(pts: V3[], faces: number[][], v: number[], s: Skin): this {
    for (const f of faces) { const n = norm(cross(sub(pts[f[1]], pts[f[0]]), sub(pts[f[2]], pts[f[0]]))), v0 = this.count; for (const i of f) { const k = this.push(pts[i], 0, v[i], s) * 3; this.nrm[k] = n[0]; this.nrm[k + 1] = n[1]; this.nrm[k + 2] = n[2]; } for (let i = 2; i < f.length; i++) this.idx.push(v0, v0 + i - 1, v0 + i); } return this;
  }
  /** Append a three geometry (torus, box...) */
  geo(g: THREE.BufferGeometry, m: THREE.Matrix4, s: Skin): this {
    const h = g.clone().applyMatrix4(m); if (!h.index) h.setIndex([...Array(h.attributes.position.count).keys()]);
    const p = h.attributes.position, n = h.attributes.normal, u = h.attributes.uv, v0 = this.count;
    for (let i = 0; i < p.count; i++) { this.push([p.getX(i), p.getY(i), p.getZ(i)], u ? u.getX(i) : 0, u ? u.getY(i) : 0, s); const k = (v0 + i) * 3; this.nrm[k] = n.getX(i); this.nrm[k + 1] = n.getY(i); this.nrm[k + 2] = n.getZ(i); }
    const ix = h.index!; for (let i = 0; i < ix.count; i++) this.idx.push(v0 + ix.getX(i)); return this;
  }
  /** Smooth-blended implicit sculpture, meshed with surface nets. Colours, surface and bones follow the blend weights. */
  sdf(prims: SdfPrim[], cell: number, box: [V3, V3], disp?: (x: number, y: number, z: number) => number): this {
    cell /= DETAIL.q; const [lo, hi] = box, nx = Math.ceil((hi[0] - lo[0]) / cell) + 1, ny = Math.ceil((hi[1] - lo[1]) / cell) + 1, nz = Math.ceil((hi[2] - lo[2]) / cell) + 1;
    const body = union(prims), ev = disp ? (x: number, y: number, z: number): number => body(x, y, z) - disp(x, y, z) : body;
    const F = new Float32Array(nx * ny * nz); let q = 0;
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[q++] = ev(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
    const v0 = this.count, i0 = this.idx.length, V = new Int32Array(nx * ny * nz).fill(-1), sx = 1, sy = nx, sz = nx * ny;
    const grad = (x: number, y: number, z: number): V3 => { const e = cell * 0.25; return norm([ev(x + e, y, z) - ev(x - e, y, z), ev(x, y + e, z) - ev(x, y - e, z), ev(x, y, z + e) - ev(x, y, z - e)]); };
    const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    const nr: V3[] = [];
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const o = i + j * sy + k * sz; let mask = 0; for (let c = 0; c < 8; c++) if (F[o + C[c][0] * sx + C[c][1] * sy + C[c][2] * sz] < 0) mask |= 1 << c;
      if (mask === 0 || mask === 255) continue;
      let x = 0, y = 0, z = 0, n = 0;
      for (const [a, b] of E) { if (((mask >> a) & 1) === ((mask >> b) & 1)) continue; const A = C[a], B = C[b], fa = F[o + A[0] * sx + A[1] * sy + A[2] * sz], fb = F[o + B[0] * sx + B[1] * sy + B[2] * sz], t = fa / (fa - fb); x += A[0] + (B[0] - A[0]) * t; y += A[1] + (B[1] - A[1]) * t; z += A[2] + (B[2] - A[2]) * t; n++; }
      let p: V3 = [lo[0] + (i + x / n) * cell, lo[1] + (j + y / n) * cell, lo[2] + (k + z / n) * cell]; let g = grad(...p);
      for (let it = 0; it < 2; it++) { const d = clamp(ev(...p), -cell * 0.5, cell * 0.5); p = [p[0] - g[0] * d, p[1] - g[1] * d, p[2] - g[2] * d]; g = grad(...p); }
      V[o] = this.pushBlend(p, prims); nr.push(g);
    }
    const face = (a: number, b: number, c: number, d: number, fl: boolean): void => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (fl) this.idx.push(a, c, b, b, c, d); else this.idx.push(a, b, c, b, d, c); };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const o = i + j * sy + k * sz, s = F[o] < 0;
      if (s !== F[o + sx] < 0) face(V[o - sy - sz], V[o - sz], V[o - sy], V[o], !s);
      if (s !== F[o + sy] < 0) face(V[o - sx - sz], V[o - sx], V[o - sz], V[o], !s);
      if (s !== F[o + sz] < 0) face(V[o - sx - sy], V[o - sy], V[o - sx], V[o], !s);
    }
    for (let i = 0; i < nr.length; i++) for (let c = 0; c < 3; c++) this.nrm[(v0 + i) * 3 + c] = nr[i][c];
    void i0; return this;
  }
  private pushBlend(p: V3, prims: SdfPrim[]): number {
    // bones blend over the seam; colours do not: a drawn figure has edges
    const bw = new Map<number, number>(); let best = -1e9, sk: Skin | null = null;
    const q: Pt = { x: p[0], y: p[1], z: p[2], u: Math.atan2(p[0], p[1]) / (Math.PI * 2) + 0.5, v: p[2] };
    let dmin = 1e9; const ds = prims.map((r) => { const d = r.cut ? 1e9 : r.d(...p); dmin = Math.min(dmin, d); return d; });
    prims.forEach((r, i) => {
      if (r.cut) return; const k = Math.max(0.02, r.k ?? 0.1), w = Math.exp(-Math.max(0, ds[i] - dmin) / (k * 0.45)); if (w < 0.02) return; if (w > best) { best = w; sk = r.skin; }
      const b = typeof r.skin.bone === 'function' ? r.skin.bone(q) : ([r.skin.bone ?? this.cur, 0, 0] as BoneW);
      bw.set(b[0], (bw.get(b[0]) ?? 0) + w * (1 - b[2])); if (b[2] > 0) bw.set(b[1], (bw.get(b[1]) ?? 0) + w * b[2]);
    });
    const bs = [...bw].sort((a, b) => b[1] - a[1]); const b0 = bs[0], b1 = bs[1] ?? [0, 0];
    return this.push(p, q.u, q.v, { ...(sk as Skin | null)!, bone: () => [b0[0], b1[0], b1[1] / (b0[1] + b1[1])] });
  }

  /** Drawn features sit on small lenses. `yaw` turns outwards (+x side), `pitch` looks up. uv = -1..1 across the lens, u to the pest's left (+x). */
  lens(c: V3, r: [number, number, number], yaw: number, pitch: number, s: Skin, n = 12, m = 2, roll = 0): this {
    n = around(n); if (DETAIL.q < 0.75) m = Math.max(1, m - 1); if (DETAIL.q > 1.3) m++; const v0 = this.count, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const F: V3 = [sy * cp, sp, cy * cp], X0: V3 = [cy, 0, -sy], Y0: V3 = [-sy * sp, cp, -cy * sp], cr = Math.cos(roll), sr = Math.sin(roll);
    const X: V3 = [X0[0] * cr + Y0[0] * sr, X0[1] * cr + Y0[1] * sr, X0[2] * cr + Y0[2] * sr], Y: V3 = [Y0[0] * cr - X0[0] * sr, Y0[1] * cr - X0[1] * sr, Y0[2] * cr - X0[2] * sr];
    const put = (q: number, a: number): void => {
      const x = q * Math.cos(a), y = q * Math.sin(a), h = Math.sqrt(Math.max(0, 1 - q * q)), p = [0, 1, 2].map((k) => c[k] + X[k] * x * r[0] + Y[k] * y * r[1] + F[k] * h * r[2]) as V3, i = this.push(p, x, y, s);
      const nn = norm([0, 1, 2].map((k) => (X[k] * x) / r[0] + (Y[k] * y) / r[1] + (F[k] * h) / r[2]) as V3); this.nrm[i * 3] = nn[0]; this.nrm[i * 3 + 1] = nn[1]; this.nrm[i * 3 + 2] = nn[2];
    };
    put(0, 0); for (let j = 1; j <= m; j++) for (let i = 0; i < n; i++) put(Math.sin((j / m) * Math.PI * 0.5), (i / n) * Math.PI * 2);
    for (let i = 0; i < n; i++) { const k = (i + 1) % n; this.idx.push(v0, v0 + 1 + i, v0 + 1 + k); for (let j = 1; j < m; j++) { const A = v0 + 1 + (j - 1) * n, B = A + n; this.idx.push(A + i, B + i, A + k, B + i, B + k, A + k); } } return this;
  }
  /** One lock of fluff: a flattened, bent spike that shades like the body it grows from (normal nn). */
  tuft(c: V3, dir: V3, len: number, w: number, nn: V3, s: Skin, o: { bend?: V3; flat?: number; sides?: number; roll?: number } = {}): this {
    const n = o.sides ?? (DETAIL.q > 1.3 ? 4 : 3), d = norm(dir); let X = cross(d, nn); if (Math.hypot(...X) < 0.1) X = cross(d, [0.3, 0.2, 1]); X = norm(X); let Y = cross(X, d);
    if (o.roll) { const a = Math.cos(o.roll), b = Math.sin(o.roll), P = X, Q = Y; X = [P[0] * a + Q[0] * b, P[1] * a + Q[1] * b, P[2] * a + Q[2] * b]; Y = [Q[0] * a - P[0] * b, Q[1] * a - P[1] * b, Q[2] * a - P[2] * b]; }
    const v0 = this.count, B = o.bend ?? [0, 0, 0], f = o.flat ?? 0.6, at = (t: number): V3 => [0, 1, 2].map((k) => c[k] + d[k] * len * t + B[k] * len * t * t) as V3;
    const N = norm([nn[0] + d[0] * 0.35, nn[1] + d[1] * 0.35, nn[2] + d[2] * 0.35]); const put = (p: V3, t: number, k: number): void => { const i = this.push(p, t, k, { ...s, pat: s.pat ?? PAT.tuft }); this.nrm[i * 3] = N[0]; this.nrm[i * 3 + 1] = N[1]; this.nrm[i * 3 + 2] = N[2]; };
    for (const [t, q] of [[0, 0.86], [0.42, 1]]) { const p = at(t); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + Math.PI / 2; put([0, 1, 2].map((k) => p[k] + (X[k] * Math.cos(a) + Y[k] * Math.sin(a) * f) * w * q) as V3, t, i / n); } } put(at(1), 1, 0.5);
    for (let i = 0; i < n; i++) { const k = (i + 1) % n; this.idx.push(v0 + i, v0 + k, v0 + n + i, v0 + k, v0 + n + k, v0 + n + i, v0 + n + i, v0 + n + k, v0 + 2 * n); } return this;
  }
  /** Fluff all over an ellipsoid: a few big locks, evenly spread. `skip` leaves faces free. */
  fluff(c: V3, R: V3, count: number, len: number, w: number, s: Skin, o: { comb?: V3; skip?: (d: V3) => boolean; vary?: number; bend?: V3; flat?: number; lenAt?: (d: V3) => number; seed?: number } = {}): this {
    count = Math.round(count * DETAIL.tuft); w /= Math.sqrt(DETAIL.tuft); const comb = o.comb ?? [0, 0.1, -0.35], h = (i: number, k: number): number => { const x = Math.sin((i + 1) * 12.9898 + k * 78.233 + (o.seed ?? 0) * 3.7) * 43758.5453; return x - Math.floor(x); };
    for (let i = 0; i < count; i++) {
      const y = 1 - ((i + 0.5) / count) * 2, q = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.399963 + (o.seed ?? 0), d: V3 = [Math.cos(a) * q, y, Math.sin(a) * q]; if (o.skip?.(d)) continue;
      const nn = norm([d[0] / R[0], d[1] / R[1], d[2] / R[2]]), v = 1 + (h(i, 1) - 0.5) * 2 * (o.vary ?? 0.3), L = len * v * (o.lenAt ? o.lenAt(d) : 1); if (L < 1e-3) continue;
      this.tuft([c[0] + d[0] * R[0] * 0.93, c[1] + d[1] * R[1] * 0.93, c[2] + d[2] * R[2] * 0.93], [nn[0] + comb[0], nn[1] + comb[1], nn[2] + comb[2]], L, w * (0.75 + 0.5 * h(i, 2)), nn, s, { bend: o.bend ?? [0, -0.25, 0], flat: o.flat, roll: (h(i, 3) - 0.5) * 0.8 });
    }
    return this;
  }
  /** Painted light: everything below y0 is `lo`, above y1 untouched. */
  paint(y0: number, y1: number, lo = 0.62, v0 = 0): this { for (let i = v0; i < this.count; i++) this.col[i * 4 + 3] *= lerp(lo, 1, ss(y0, y1, this.pos[i * 3 + 1])); return this; }
  build(): THREE.BufferGeometry { return pack(this); }
}
function pack({ pos, nrm, col, col2, gloss, bone, uv, idx }: Sculpt): THREE.BufferGeometry {
  const g = new THREE.InstancedBufferGeometry(), n = pos.length / 3; const G = new Int8Array(n * 4), N = new Int8Array(n * 4), C = new Uint8Array(n * 4), S = new Uint8Array(n * 4), B = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) { N[i * 4 + k] = Math.round(clamp(nrm[i * 3 + k], -1, 1) * 127); C[i * 4 + k] = Math.round(Math.sqrt(clamp01(col[i * 4 + k])) * 255); S[i * 4 + k] = Math.round(Math.sqrt(clamp01(col2[i * 4 + k])) * 255); }
    G[i * 4] = Math.round(clamp(gloss[i], -1, 1) * 127); C[i * 4 + 3] = Math.round(clamp01(col[i * 4 + 3]) * 255); S[i * 4 + 3] = Math.round(clamp01(col2[i * 4 + 3]) * 255);
    B[i * 4] = bone[i * 4]; B[i * 4 + 1] = bone[i * 4 + 1]; B[i * 4 + 2] = Math.round(clamp01(bone[i * 4 + 2]) * 255); B[i * 4 + 3] = bone[i * 4 + 3];
  }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('aGloss', new THREE.BufferAttribute(G, 4, true));
  g.setAttribute('aCol', new THREE.BufferAttribute(C, 4, true)); g.setAttribute('aCol2', new THREE.BufferAttribute(S, 4, true)); g.setAttribute('aBone', new THREE.BufferAttribute(B, 4, false));
  g.setAttribute('aUv', new THREE.BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(n > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1));
  return g;
}
// ---- SDF primitives ----
export const sd = {
  ball: (c: V3, r: number) => (x: number, y: number, z: number): number => Math.hypot(x - c[0], y - c[1], z - c[2]) - r,
  ell: (c: V3, r: V3, ry = 0, rx = 0) => {
    const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx), m = Math.min(...r);
    return (x: number, y: number, z: number): number => { x -= c[0]; y -= c[1]; z -= c[2]; const X = x * cy - z * sy, Z0 = x * sy + z * cy, Y = y * cx + Z0 * sx, Z = -y * sx + Z0 * cx; const a = X / r[0], b = Y / r[1], d = Z / r[2], k0 = Math.sqrt(a * a + b * b + d * d); if (k0 < 1e-5) return -m; const e = X / (r[0] * r[0]), f = Y / (r[1] * r[1]), g = Z / (r[2] * r[2]); return (k0 * (k0 - 1)) / Math.sqrt(e * e + f * f + g * g); };
  },
  cone: (a: V3, b: V3, ra: number, rb: number) => {
    const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
    return (x: number, y: number, z: number): number => { const t = clamp01(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / l2); return Math.hypot(x - a[0] - d[0] * t, y - a[1] - d[1] * t, z - a[2] - d[2] * t) - lerp(ra, rb, t); };
  },
  mirror: (f: (x: number, y: number, z: number) => number) => (x: number, y: number, z: number): number => f(Math.abs(x), y, z),
};
