/**
 * Glowing crystal, the accent of light of the whole world: six-sided, pointed, one clear colour with a white-hot edge, dark at the foot and bright at the tip. All clusters of an island are ONE mesh.
 *   const k = new Crystals(rng);
 *   k.cluster({ at: [x, y, z], dir: [0, -1, 0], r: 0.4, len: 3, n: 5, on: rocks })   one great one and its lesser kin, rooted in the stone
 *   k.vein({ from, to, into, n: 7, len: 2, on: rocks })                     a crack full of them
 *   const mesh = k.build('aether');  k.glows → light for Rocks.build, halos for Air
 */
import * as THREE from 'three';
import type { Rng } from '@/core/rng';
import { LAYER } from '@/render/shared';
import { HANG_FRAG, HANG_VERT, hangUniforms } from './hang';
import { CRYSTAL_GLOW, type Glow, type Rocks } from './rock';

type V3 = [number, number, number];

/** deep = body in the shade, body, tip, glow = what it throws on its surroundings */
export const CRYSTAL_HUES = {
  aether: { deep: '#1a62c4', body: '#27b9ea', tip: '#b8fff4', glow: '#30d4f6' },
  dusk: { deep: '#4a2fb4', body: '#9a5cf0', tip: '#f2ccff', glow: '#a468ff' },
  ember: { deep: '#a02a1c', body: '#ff7a2c', tip: '#fff0a8', glow: '#ff8a3a' },
  verdant: { deep: '#0f7a62', body: '#38d68a', tip: '#e6ffc0', glow: '#4ce896' },
  rose: { deep: '#a02a6a', body: '#f47ab4', tip: '#ffe6f2', glow: '#ff8ac0' },
  gold: { deep: '#b05a10', body: '#ffb92e', tip: '#fff6c8', glow: '#ffcf5a' },
  frost: { deep: '#4a78d8', body: '#9cd4ff', tip: '#ffffff', glow: '#8cc8ff' },
} satisfies Record<string, { deep: string; body: string; tip: string; glow: string }>;
export type CrystalHue = keyof typeof CRYSTAL_HUES;

export class Crystals {
  readonly glows: Glow[] = []; private pos: number[] = []; private nor: number[] = []; private cr: number[] = []; private idx: number[] = [];
  constructor(private R: Rng) {}
  /** one crystal from its foot along dir: a six-sided shaft that narrows a little, then a long point, never blunt. hot = how much it shines */
  one(at: V3, dir: V3, r: number, len: number, bob = 0, hot = 1): this {
    const R = this.R, w = new THREE.Vector3(...dir).normalize(), u = new THREE.Vector3(Math.abs(w.y) > 0.9 ? 1 : 0, Math.abs(w.y) > 0.9 ? 0 : 1, 0).cross(w).normalize(), v = new THREE.Vector3().crossVectors(w, u), a0 = R.next() * 6.283, rr = Array.from({ length: 6 }, () => r * R.range(0.84, 1.10)), sh = len * R.range(0.54, 0.64), off = Array.from({ length: 6 }, () => R.range(-0.06, 0.06) * len);
    const p = (i: number, k: number, y: number): THREE.Vector3 => { const a = a0 + (i % 6) * 1.0472, q = rr[i % 6] * k; return new THREE.Vector3(...at).addScaledVector(w, y).addScaledVector(u, Math.cos(a) * q).addScaledVector(v, Math.sin(a) * q); }, top = new THREE.Vector3(...at).addScaledVector(w, len).addScaledVector(u, R.range(-0.25, 0.25) * r).addScaledVector(v, R.range(-0.25, 0.25) * r);
    for (let i = 0; i < 6; i++) {
      const A = p(i, 1.0, 0), B = p(i + 1, 1.0, 0), C = p(i + 1, 0.84, sh + off[(i + 1) % 6]), D = p(i, 0.84, sh + off[i]), face = R.next();
      const poly = (q: THREE.Vector3[], e: number[], t: number[]): void => { const n = new THREE.Vector3().subVectors(q[1], q[0]).cross(new THREE.Vector3().subVectors(q[2], q[0])).normalize(), k = this.pos.length / 3; q.forEach((x, j) => { this.pos.push(x.x, x.y, x.z); this.nor.push(n.x, n.y, n.z); this.cr.push(t[j], face, bob, e[j] + 2 * Math.round(hot * 50)); }); for (let j = 1; j < q.length - 1; j++) this.idx.push(k, k + j, k + j + 1); };
      const M = A.clone().lerp(B, 0.5), N = D.clone().lerp(C, 0.5); poly([A, M, N, D], [1, 0, 0, 1], [0, 0, 0.60, 0.60]); poly([M, B, C, N], [0, 1, 1, 0], [0, 0, 0.60, 0.60]); poly([D, N, top], [1, 0, 1], [0.60, 0.60, 1]); poly([N, C, top], [0, 1, 1], [0.60, 0.60, 1]);
    }
    return this;
  }
  /** set a crystal so that a third of it is inside the stone. from = a place outside, dir = the way it points. False where there is no stone to hold it */
  seat(on: Rocks, from: V3, dir: V3, r: number, len: number, bob = 0, hot = 1, far = 12): V3 | null { const h = on.touch(from, [-dir[0], -dir[1], -dir[2]], far); if (!h) return null; this.one([h[0] - dir[0] * len * 0.34, h[1] - dir[1] * len * 0.34, h[2] - dir[2] * len * 0.34], dir, r, len, bob, hot); return h; }
  /**
   * A family that grows from one place: a leader, at least 1.6 times as long as the next, and lesser ones at uneven angles round it. `at` = where it breaks out of the stone; every root goes a third of its length in.
   * on = the stones it grows from: each of the lesser ones is then seated on the real surface, or left out. glow = reach of its light as a multiple of len, 0 = none
   */
  cluster(o: { at: V3; dir?: V3; r: number; len: number; n?: number; spread?: number; bob?: number; glow?: number; on?: Rocks }): this {
    const R = this.R, d = new THREE.Vector3(...(o.dir ?? [0, 1, 0])).normalize(), n = o.n ?? 5, sp = o.spread ?? 0.6, L = o.len * 1.34; this.one([o.at[0] - d.x * L * 0.30, o.at[1] - d.y * L * 0.30, o.at[2] - d.z * L * 0.30], [d.x, d.y, d.z], o.r, L, o.bob);
    const u = new THREE.Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(), v = new THREE.Vector3().crossVectors(d, u), a0 = R.next() * 6.283; let a = a0;
    for (let i = 1; i < n; i++) {
      a += R.range(1.3, 2.9); const k = [0.60, 0.46, 0.34, 0.27, 0.22][Math.min(4, i - 1)] * R.range(0.88, 1.08), s = sp * R.range(0.45, 1.5) * (i > 2 ? 1.25 : 1), x = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)), e = d.clone().addScaledVector(x, s).normalize(), l = L * k, r = o.r * (0.40 + k * 0.55), q = new THREE.Vector3(...o.at).addScaledVector(x, o.r * R.range(0.55, 1.15));
      if (o.on) { const b = q.clone().addScaledVector(d, -o.len * R.range(0, 0.25)).addScaledVector(e, l * 1.1); if (this.seat(o.on, [b.x, b.y, b.z], [e.x, e.y, e.z], r, l, o.bob, 0.8, l * 2.2)) continue; }
      q.addScaledVector(e, -l * 0.34); this.one([q.x, q.y, q.z], [e.x, e.y, e.z], r, l, o.bob, 0.8);
    }
    if (o.glow !== 0) this.glows.push({ x: o.at[0] + d.x * o.len * 0.45, y: o.at[1] + d.y * o.len * 0.45, z: o.at[2] + d.z * o.len * 0.45, r: o.len * (o.glow ?? 2.1) + 0.6 }); return this;
  }
  /** a vein: crystals that break out along a crack. from, to = the two ends, in the open air before the stone; into = the way to the stone. The leader stands a third along it. Returns the place of the leader */
  vein(o: { from: V3; to: V3; into: V3; n: number; len: number; on: Rocks; bob?: number; glow?: number }): V3 | null {
    const R = this.R, d = new THREE.Vector3(...o.into).normalize(), t = new THREE.Vector3(o.to[0] - o.from[0], o.to[1] - o.from[1], o.to[2] - o.from[2]).normalize(); let lead: V3 | null = null;
    for (let i = 0; i < o.n; i++) { const f = [0.36, 0.52, 0.16, 0.82, 1.0, 0.0][i % 6] + R.range(-0.05, 0.05), k = [1, 0.52, 0.36, 0.28, 0.2, 0.2][i % 6] * R.range(0.9, 1.1), l = o.len * k, p: V3 = [o.from[0] + (o.to[0] - o.from[0]) * f, o.from[1] + (o.to[1] - o.from[1]) * f, o.from[2] + (o.to[2] - o.from[2]) * f], h = o.on.touch(p, [d.x, d.y, d.z], 16); if (!h) continue;
      const e = d.clone().multiplyScalar(-1).addScaledVector(t, (f - 0.36) * 1.1 + R.range(-0.3, 0.3)).add(new THREE.Vector3(R.range(-0.25, 0.25), -R.range(0.0, 0.5), R.range(-0.25, 0.25))).normalize(); this.one([h[0] - e.x * l * 0.34, h[1] - e.y * l * 0.34, h[2] - e.z * l * 0.34], [e.x, e.y, e.z], l * (0.13 + 0.03 * R.next()) + 0.04, l * 1.3, o.bob, i ? 0.85 : 1); if (i === 0) lead = h; else if (!lead) lead = h; }
    if (lead && o.glow !== 0) this.glows.push({ x: lead[0] - d.x * o.len * 0.3, y: lead[1] - d.y * o.len * 0.3, z: lead[2] - d.z * o.len * 0.3, r: o.len * (o.glow ?? 1.9) + 0.8 }); return lead;
  }
  build(hue: CrystalHue = 'aether'): THREE.Mesh {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('aCr', new THREE.Float32BufferAttribute(this.cr, 4)); g.setIndex(this.idx); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, crystalMaterial(hue)); m.name = 'island-crystal'; m.layers.set(LAYER.OPAQUE); m.castShadow = false; m.userData.noFit = true; m.frustumCulled = false; return m;
  }
}
/** attributes: position, normal, aCr = (0 foot .. 1 tip, a number per facet, bob, 0 middle of a facet .. 1 its edge + 2 x heat in fiftieths) */
export function crystalMaterial(hue: CrystalHue = 'aether'): THREE.ShaderMaterial {
  const h = CRYSTAL_HUES[hue], c = (s: string): THREE.IUniform => ({ value: new THREE.Color(s) }); CRYSTAL_GLOW.value.set(h.glow);
  return new THREE.ShaderMaterial({ name: 'island-crystal', toneMapped: false, side: THREE.DoubleSide, uniforms: hangUniforms({ uDeepC: c(h.deep), uBodyC: c(h.body), uTipC: c(h.tip), uGlowC: c(h.glow) }),
    vertexShader: /* glsl */`${HANG_VERT} attribute vec4 aCr; varying vec3 vW, vN; varying vec4 vC; varying float vHot; void main(){ vN = normal; float e = mod(aCr.w, 2.0); vC = vec4(aCr.xyz, e); vHot = (aCr.w - e) * 0.01; vW = (modelMatrix * vec4(hang(position, aCr.z), 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
    fragmentShader: /* glsl */`${HANG_FRAG} uniform vec3 uDeepC, uBodyC, uTipC, uGlowC; varying vec3 vW, vN; varying vec4 vC; varying float vHot;
      void main(){ vec3 N = normalize(vN), V = normalize(uCamPos - vW); if (dot(N, V) < 0.0) N = -N; float t = vC.x, px = fwidth(vC.w) + 0.004, nv = dot(N, V);
        // each facet is one flat tone of a clear body, chosen by how it stands to the light and to the eye
        float k = 0.55 * dot(N, hangLight(vW)) + 0.35 * nv + (vC.y - 0.5) * 0.55, a = smoothstep(0.18, 0.22, k), b = smoothstep(0.52, 0.56, k); vec3 body = mix(uBodyC * vec3(0.62, 0.72, 0.88), uBodyC, a); body = mix(body, mix(uBodyC, uTipC, 0.55), b);
        vec3 c = mix(uDeepC, body, smoothstep(0.02, 0.42, t + 0.10 * (vC.y - 0.5))); c = mix(c, uTipC, 0.80 * smoothstep(0.70, 1.0, t));
        // a slanted cut of light inside, sliding as the eye moves
        float s = fract(t * 1.3 + vC.y * 3.0 + dot(V.xz, vec2(0.9, -0.6))), cut = smoothstep(0.42, 0.44, s) * smoothstep(0.58, 0.56, s); c = mix(c, uTipC, 0.35 * cut * smoothstep(0.1, 0.4, t));
        float rim = smoothstep(0.86 - px, 0.90 + px * 0.5, vC.w); c = mix(c, uTipC * 1.05, 0.85 * rim * smoothstep(0.0, 0.3, t)); c += uTipC * 0.25 * smoothstep(0.55, 0.75, 1.0 - nv);
        float pulse = 0.88 + 0.12 * sin(uTime * 1.1 - t * 2.4 + vC.y * 1.5); float day = dot(uPkLit, vec3(0.3333)); c *= (mix(0.92, 0.42, uNight) * day + mix(0.10, 0.62, uNight) * (0.5 + t)) * pulse * mix(0.8, 1.06, vHot); c *= 1.0 + 0.72 * min(uBlaze.x, 0.0); c = mix(c, uTipC, 0.5 * max(uBlaze.x, 0.0) * smoothstep(0.1, 0.9, t)) * (1.0 + 0.55 * max(uBlaze.x, 0.0));
        gl_FragColor = vec4(max(hangFar(c, vW), vec3(0.0)), celInk(0.30 * (1.0 - pkHaze(distance(vW, uCamPos))), (viewMatrix * vec4(N, 0.0)).xyz)); }` });
}
