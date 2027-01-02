/**
 * What is drawn around the monsters, in four draws at most: `Ground` (contact shade, gold ring of the crowned, shadow and rose ring of whoever flies), `Marks` (health, elements, aim, bubbles, stars, flames, puffs:
 * one ink pen for all of them), `Plumb` (the line from a flyer down to its shadow) and `Ice` (faceted blocks). All of it lives in the FX layer; animation runs on twos (12 drawings a second) where it is a drawing
 * and smoothly where it moves.
 */
import * as THREE from 'three';
import { LAYER, U } from '@/render/shared';

type Quads = { g: THREE.InstancedBufferGeometry; a: THREE.InstancedBufferAttribute[] };
const attrs = (g: THREE.InstancedBufferGeometry, names: string[], cap: number): Quads => { const a = names.map((n) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; }); g.instanceCount = 0; return { g, a }; };
const quad = (names: string[], cap: number): Quads => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return attrs(g, names, cap); };

class Layer {
  n = 0; readonly mesh: THREE.Mesh;
  constructor(protected readonly q: Quads, private readonly cap: number, readonly mat: THREE.ShaderMaterial, order: number, name: string) { this.mesh = new THREE.Mesh(q.g, mat); this.mesh.frustumCulled = false; this.mesh.layers.set(LAYER.FX); this.mesh.renderOrder = order; this.mesh.name = name; }
  begin(): void { this.n = 0; }
  protected row(): number { return this.n < this.cap ? this.n++ * 4 : -1; }
  protected put(k: number, i: number, a: number, b: number, c: number, d: number): void { const A = this.q.a[k].array as Float32Array; A[i] = a; A[i + 1] = b; A[i + 2] = c; A[i + 3] = d; }
  end(): void { this.mesh.visible = this.n > 0; this.q.g.instanceCount = this.n; if (this.n) for (const a of this.q.a) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; } }
  dispose(): void { this.mesh.removeFromParent(); this.q.g.dispose(); this.mat.dispose(); }
}

/** What lies under a flyer: how `Ground.air` says it in one number, 2 + 2 · look + strength. */
const AIR = { ring: 0, filled: 1, broken: 2 } as const; /** from here on it is the cold print of a foot nobody sees */ const COLD = 8;
/** how far the ring of a flyer goes out over its shadow, units */ const RIM = 0.17;
export class Ground extends Layer {
  constructor(cap = 640) {
    super(quad(['iA', 'iB'], cap), cap, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.BackSide /* the quad lies on its back */, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, uniforms: { uTime: U.uTime },
      // iA = xyz, yaw · iB = rx, rz, slope, strength (negative: gold ring of a crowned one · above 2: whoever flies, see AIR; then rx is the radius of the shadow and the ring lies round it)
      vertexShader: /* glsl */`attribute vec4 iA; attribute vec4 iB; varying vec2 vP; flat varying float vA; flat varying float vR; void main(){ float k = iB.w > 2.0 && iB.w < ${COLD}.0 ? 1.0 + ${RIM} / iB.x : 1.0; vR = iB.x; vP = position.xy * k; vA = iB.w; float s = sin(iA.w), c = cos(iA.w); vec2 q = position.xy * iB.xy * k; vec3 w = vec3(iA.x + c * q.x + s * q.y, iA.y - q.y * iB.z + 0.035, iA.z - s * q.x + c * q.y); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
      fragmentShader: /* glsl */`uniform float uTime; varying vec2 vP; flat varying float vA; flat varying float vR; void main(){ float d = length(vP), w = fwidth(d);
        if (vA < 0.0) { float a = atan(vP.x, vP.y) / 6.28318, k = fract(a * 9.0 + uTime * 0.25), e = fwidth(a * 9.0); if (e > 1.0) e = 0.1; float ring = max(abs(d - 0.86) - 0.055, abs(k - 0.5) - 0.34), dot_ = abs(d - 0.70) - 0.022; float m = max(smoothstep(w, -w, ring), smoothstep(w, -w, dot_) * 0.75); if (m < 0.01) discard; gl_FragColor = vec4(vec3(1.0, 0.60, 0.10) * 1.15 * m, m * 0.55) * -vA; return; }
        if (vA > ${COLD}.0) { float b = length(vP * vec2(1.0, 0.80) - vec2(0.0, 0.10 - 0.26 * vP.x * vP.x)), e = clamp(0.5 - (b - 0.74) / max(w, 1e-4), 0.0, 1.0), q = clamp(0.5 - (b - 0.50) / max(w, 1e-4), 0.0, 1.0), s = vA - ${COLD}.0; vec3 c = mix(vec3(0.16, 0.46, 0.95), vec3(0.80, 0.95, 1.0), q); if (e * s < 0.01) discard; gl_FragColor = vec4(c, 1.0) * e * s * 0.9; return; }
        if (vA > 2.0) { /* round and full, however high it flies: here it is, and this is where it would land */
          float look = floor((vA - 2.0) * 0.5 - 1e-4), s = vA - 2.0 - 2.0 * look, r = d * vR, q = max(w * vR, 1e-4), at = vR + 0.055, half_ = max(0.035, 0.9 * q), ring = abs(r - at) - half_, ink = ring - max(0.026, 0.8 * q);
          if (look > 1.5) { float a = abs(fract(atan(vP.x, vP.y) * 0.63662 + 0.5) - 0.5) * 1.5708 * r; /* a tear in each quarter: it is within reach of the ground */ float gap = min(0.17, 0.30 * vR) - a; ring = max(ring, gap); ink = max(ink, gap - 0.026); }
          float body = clamp(0.5 - (r - vR) / q, 0.0, 1.0), core = clamp(0.5 - (r - 0.62 * vR) / q, 0.0, 1.0), I = clamp(0.5 - ink / q, 0.0, 1.0), L = clamp(0.5 - ring / q, 0.0, 1.0);
          vec4 o = vec4(vec3(0.050, 0.020, 0.120), 1.0) * (0.46 * body + 0.22 * core); if (look > 0.5 && look < 1.5) o = mix(o, vec4(vec3(1.0, 0.115, 0.345) * 1.05, 1.0), body * (0.62 + 0.14 * core));
          o = mix(o, vec4(0.055, 0.008, 0.040, 1.0), I * 0.78); o = mix(o, vec4(vec3(1.0, 0.72, 0.84) * 1.1, 1.0), L); if (o.a < 0.01) discard; gl_FragColor = o * s; return; }
        float a = (0.50 * smoothstep(1.0, 1.0 - 2.0 * w - 0.06, d) + 0.95 * smoothstep(0.70, 0.70 - 2.0 * w - 0.05, d)) * min(vA, 0.62); /* two flat tones: a light edge and a firm core right under the body */ if (a < 0.01) discard; gl_FragColor = vec4(vec3(0.050, 0.035, 0.150) * a, a); }`,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    }), -5, 'pest:ground');
  }
  add(x: number, y: number, z: number, yaw: number, rx: number, rz: number, slope: number, a: number): void { const i = this.row(); if (i < 0) return; this.put(0, i, x, y, z, yaw); this.put(1, i, rx, rz, slope, a); }
  /** the frost a hidden one leaves where it trod */ print(x: number, y: number, z: number, yaw: number, rx: number, rz: number, a: number): void { if (a > 0.02) this.add(x, y, z, yaw, rx, rz, 0, COLD + Math.min(1, a)); }
  /** Under somebody who flies: a round shadow of radius r with the rose ring round it. `filled` = the aim has settled on it, `broken` = it is within reach of the ground. a 0..1; yaw and slope: how the ground leans there (yaw points uphill, slope < 0) */
  air(x: number, y: number, z: number, r: number, look: keyof typeof AIR, a = 1, yaw = 0, slope = 0): void { if (a > 0.02) this.add(x, y, z, yaw, r, r, slope, 2 + 2 * AIR[look] + Math.min(1, a)); }
}

/**
 * kinds of marks, and what the four numbers b0..b3 are where there are any:
 *   bar    health, trailing health, shield, 1 = framed in gold (crowned)
 *   puff   rgb, age 0..1
 *   aim    0 white / 1 gold · 0 four corners / 1 the two lower ones, thin / 2 a closed bar below · strength
 *   mark   element 1 fire 2 frost 3 storm 4 wild (ELEMENTS)
 *   knock  age 0..1: something has hit wood
 */
export const MK = { bar: 0, bubble: 1, stars: 2, what: 3, dazzle: 4, flame: 5, poison: 6, glint: 7, puff: 8, heal: 9, aim: 10, mark: 11, foot: 12, knock: 13 } as const;
export class Marks extends Layer {
  readonly px = { value: 1000 };
  constructor(cap = 720) {
    const px = { value: 1000 };
    super(quad(['iA', 'iB', 'iC'], cap), cap, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uTime: U.uTime, uPx: px }, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      // iA = xyz, half width · iB = four numbers (bar: hp, trailing hp, shield; puff: rgb, age) · iC = kind, alpha, seed, how far towards the eye
      vertexShader: /* glsl */`uniform float uPx; attribute vec4 iA; attribute vec4 iB; attribute vec4 iC; varying vec2 vP; varying vec4 vB; flat varying vec3 vK; varying float vW;
        void main(){ vB = iB; vK = iC.xyz; vec4 mv = viewMatrix * vec4(iA.xyz, 1.0); float px = -mv.z / uPx; vec2 hs = vec2(iA.w); if (iC.x < 0.5) { mv.y += 0.50 * iA.w; /* clear of the head, seen from above */ hs.y = max(0.050, 2.3 * px); hs.x = max(hs.x, 9.0 * px); } vW = hs.x / hs.y; vP = position.xy * vec2(vW, 1.0); mv.xy += position.xy * hs; mv.xyz *= 1.0 - iC.w / max(1.0, -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */`uniform float uTime; varying vec2 vP; varying vec4 vB; flat varying vec3 vK; varying float vW;
        const vec3 INK = vec3(0.020, 0.014, 0.045); vec4 acc = vec4(0.0); float W;
        float cv(float d){ return clamp(0.5 - d / W, 0.0, 1.0); }
        void put(vec3 c, float a){ acc = vec4(mix(acc.rgb, c, a), a + acc.a * (1.0 - a)); }
        void blob(float d, vec3 c, float line){ put(INK, cv(d - line)); put(c, cv(d)); }
        float seg(vec2 p, vec2 a, vec2 b){ p -= a; b -= a; return length(p - b * clamp(dot(p, b) / dot(b, b), 0.0, 1.0)); }
        float star5(vec2 p, float r){ float a = atan(p.x, p.y), k = 1.25664; a = mod(a + k * 0.5, k) - k * 0.5; p = length(p) * vec2(sin(abs(a)), cos(a)); return dot(p - vec2(0.0, r), normalize(vec2(0.50, 0.36))) * 0.9; }
        float star4(vec2 p, float r){ p = abs(p) / r; return (pow(p.x, 0.5) + pow(p.y, 0.5) - 1.0) * r * 0.5; }
        float hash(float n){ return fract(sin(n * 91.7) * 4375.85); }
        float tongue(vec2 p, float h, float w, float bend){ float y = p.y / h; p.x -= bend * y * y; float k = w * sqrt(max(0.0, 1.0 - y)) * (0.55 + 0.45 * sin(min(1.0, y * 1.6 + 0.35) * 3.14159)); return max(abs(p.x) - k, max(-p.y, p.y - h)); }
        void main(){ int kind = int(vK.x + 0.5); float al = vK.y, sd = vK.z * 7.0; W = max(fwidth(vP.x), fwidth(vP.y)) * 1.1; vec2 p = vP; float tw = floor(uTime * 12.0) / 12.0;
          if (kind == 0) { /* a slanted slip of paper with ink on it */
            vec2 q = p; q.x -= q.y * 0.55; float hw = vW - 0.62; vec2 a = abs(q) - vec2(hw, 0.98); put(INK, cv(max(a.x, a.y))); if (vB.w > 0.5) { put(vec3(1.0, 0.62, 0.10) * 1.15, cv(max(a.x, a.y) + 0.10)); put(INK, cv(max(a.x, a.y) + 0.34)); } float in_ = cv(max(abs(q.x) - hw + 0.42, abs(q.y) - 0.52)), u = q.x / (hw - 0.42) * 0.5 + 0.5, wu = fwidth(u);
            vec3 f = vB.x > 0.55 ? vec3(0.42, 0.86, 0.10) : vB.x > 0.28 ? vec3(1.0, 0.55, 0.05) : vec3(1.0, 0.11, 0.09); f = mix(f, f * 0.66, cv(q.y + 0.10)); vec3 c = vec3(0.075, 0.055, 0.13); c = mix(c, vec3(1.0, 0.93, 0.80), clamp((vB.y - u) / wu + 0.5, 0.0, 1.0)); c = mix(c, f, clamp((vB.x - u) / wu + 0.5, 0.0, 1.0)); if (vB.z > 0.0) c = mix(c, vec3(0.45, 0.78, 1.0), clamp((vB.z - u) / wu + 0.5, 0.0, 1.0) * cv(-q.y + 0.02)); put(c, in_);
          } else if (kind == 1) { /* a bubble at the nose, breathing */
            float r = 0.46 + 0.34 * sin(uTime * 3.0 + sd); vec2 q = p - vec2(0.10 + r * 0.55, -0.55 + r * 0.72); float d = length(q) - r; put(vec3(0.62, 0.86, 1.0), cv(d) * 0.62); put(INK, cv(abs(d + 0.03) - 0.045)); put(vec3(1.0), cv(length((q + vec2(0.32, -0.34) * r) * vec2(1.0, 0.8)) - 0.20 * r)); put(vec3(0.62, 0.86, 1.0), cv(length(p - vec2(-0.02, -0.55)) - 0.10));
          } else if (kind == 2) { for (int i = 0; i < 3; i++) { float k = uTime * 3.4 + sd + float(i) * 2.0944; vec2 q = vec2(sin(k) * 0.70, -cos(k) * 0.22); float s = 0.82 + 0.22 * cos(k); blob(star5((p - q) / s, 0.25) * s, vec3(1.0, 0.80, 0.16), 0.055); }
          } else if (kind == 3) { /* what? */ p.x += 0.10 * sin(tw * 5.0 + sd); vec2 q = p - vec2(0.0, 0.32); float d = max(abs(length(q) - 0.32) - 0.10, -max(-q.x - 0.02, q.y + 0.02) - 0.02); d = q.x < 0.0 && q.y < 0.0 ? min(length(q - vec2(-0.32, 0.0)) - 0.10, length(q - vec2(0.0, -0.32)) - 0.10) : d; d = min(d, seg(p, vec2(0.0, 0.0), vec2(0.0, -0.20)) - 0.10); d = min(d, length(p - vec2(0.0, -0.56)) - 0.125); blob(d, vec3(1.0, 0.45, 0.80), 0.075);
          } else if (kind == 4) { /* the Lamp in its eyes */ float a = atan(p.x, p.y), k = a * 1.27324, id = floor(k + 0.5), l = 0.60 + 0.25 * hash(id + floor(uTime * 8.0)); float r = length(p), d = max(abs(fract(k + 0.5) - 0.5) * r / 1.27 - 0.055 * (1.2 - r), max(0.40 - r, r - l)); if (p.y < -0.15) d = 1.0; put(vec3(0.62, 0.20, 0.02), cv(d - 0.050)); put(vec3(1.0, 0.86, 0.36) * 1.25, cv(d));
          } else if (kind == 5) { /* three tongues of flame, twelve drawings a second; vB.x = 1: gold instead of orange, where orange means danger */ float au = vB.x;
            p.y += 0.95; float s = floor(uTime * 12.0 + sd); vec2 h = vec2(hash(s), hash(s + 5.0)); float d = min(tongue(p, 1.30 + 0.45 * h.x, 0.34, 0.34 * (h.y - 0.5)), min(tongue(p - vec2(-0.42, 0.0), 0.70 + 0.35 * h.y, 0.24, -0.20 + 0.2 * h.x), tongue(p - vec2(0.42, 0.0), 0.75 + 0.35 * hash(s + 9.0), 0.24, 0.18 - 0.2 * h.x)));
            put(mix(vec3(1.0, 0.14, 0.015) * 1.15, vec3(0.905, 0.456, 0.0), au), cv(d)); put(mix(vec3(1.0, 0.50, 0.035) * 1.3, vec3(1.0, 0.79, 0.10) * 1.1, au), cv(min(tongue(p, 0.92 + 0.3 * h.x, 0.23, 0.2 * (h.y - 0.5)), min(tongue(p - vec2(-0.42, 0.0), 0.45 + 0.2 * h.y, 0.13, -0.08), tongue(p - vec2(0.42, 0.0), 0.45 + 0.2 * h.x, 0.13, 0.08))))); put(mix(vec3(1.0, 0.88, 0.42) * 1.45, vec3(1.0, 0.97, 0.80) * 1.35, au), cv(tongue(p, 0.50 + 0.2 * h.y, 0.12, 0.0))); al *= 0.94;
          } else if (kind == 6) { for (int i = 0; i < 4; i++) { float o = hash(float(i) + sd), k = fract(uTime * (0.55 + 0.25 * o) + o), r = (0.10 + 0.13 * o) * smoothstep(0.0, 0.25, k); vec2 q = p - vec2((o * 2.0 - 1.0) * 0.72 + 0.07 * sin(k * 9.0 + o * 6.0), -0.8 + 1.5 * k); float d = length(q) - r;
              if (k > 0.90) { float a = abs(fract(atan(q.x, q.y) * 0.95493) - 0.5); put(vec3(0.45, 0.90, 0.12), cv(max(abs(length(q) - r * 1.35) - r * 0.30, 0.06 - a * r * 0.5))); } else { put(vec3(0.07, 0.17, 0.02), cv(d - 0.035)); put(vec3(0.36, 0.80, 0.08), cv(d)); put(vec3(0.80, 1.0, 0.45), cv(length(q - vec2(-0.32, 0.34) * r) - 0.30 * r)); } }
          } else if (kind == 7) { for (int i = 0; i < 3; i++) { float c = uTime * 0.8 + float(i) * 0.37 + sd, id = floor(c), k = fract(c); vec2 q = p - (vec2(hash(id + float(i) * 3.1), hash(id + 7.0 + float(i))) * 2.0 - 1.0) * vec2(0.75, 0.70); float r = 0.24 * sin(min(1.0, k * 2.2) * 3.14159); if (r > 0.02) { put(vec3(1.0, 0.66, 0.12) * 1.2, cv(star4(q, r))); put(vec3(1.0, 0.97, 0.80) * 1.4, cv(star4(q, r * 0.55))); } }
          } else if (kind == 8) { /* gone: a drawn puff that opens from within */
            float k = vB.w, o = 1.0 - (1.0 - k) * (1.0 - k) * (1.0 - k), d = 9.0, h = 9.0, li = 9.0; for (int i = 0; i < 7; i++) { float a = float(i) * 0.8976 + sd, q = hash(float(i) + sd); vec2 c = vec2(cos(a), sin(a) * 0.86) * (0.16 + 0.46 * o * (0.75 + 0.4 * q)); float r = (0.20 + 0.12 * q) * (0.55 + 0.6 * o) * (1.0 - 0.55 * k * k); d = min(d, length(p - c) - r); li = min(li, length(p - c - vec2(-0.26, 0.30) * r) - r * 0.86); h = min(h, length(p - c * 0.80 - vec2(0.05, 0.08)) - r * 1.02 * smoothstep(0.30, 1.0, k)); } d = max(min(d, length(p) - 0.42 * (1.0 - k)), -h);
            blob(d, vB.rgb, 0.050 * (1.0 - k)); acc.rgb = mix(acc.rgb, vB.rgb * vec3(0.50, 0.46, 0.72), cv(d) * cv(-li) * step(0.42 * (1.0 - k), length(p)));
          } else if (kind == 9) { for (int i = 0; i < 2; i++) { float o = float(i) * 0.5, k = fract(uTime * 0.9 + o + sd), s = 0.17 * sin(k * 3.14159); vec2 q = abs(p - vec2(o * 1.1 - 0.28, -0.6 + 1.2 * k)); float d = min(max(q.x - s, q.y - s * 0.36), max(q.y - s, q.x - s * 0.36)); blob(d, vec3(0.50, 1.0, 0.30), 0.05); }
          } else if (kind == 10) { /* this one will be hit: corners round it. Gold is not told by colour alone, it has a stroke in the middle of each side */
            vec2 a = abs(p); float b = max(a.x, a.y), c = min(a.x, a.y), m = abs(b - 0.86), low = vB.y > 0.5 && vB.y < 1.5 ? 1.0 : 0.0, h = max(mix(0.065, 0.045, low), 0.75 * W), e = h + max(0.045, 0.8 * W), part = 0.55 - c; if (low > 0.5) part = max(part, p.y); else if (vB.x > 0.5) part = min(part, c - 0.10);
            if (vB.y > 1.5 && p.y < 0.0) part = min(part, a.y > a.x ? -1.0 : part); float line = max(m - h, part), dark = max(m - e, part - (e - h)); vec3 col = vB.x > 0.5 ? vec3(1.0, 0.62, 0.07) * 1.35 : vec3(1.0, 0.965, 0.89) * 1.15; put(INK, cv(dark) * 0.85); put(col, cv(line)); al *= vB.z;
          } else if (kind == 11) { /* the element it wears: a plate in the colour of the element, its sign in the light one. The shape says it, not the colour */
            int el = int(vB.x + 0.5); vec3 c = el == 1 ? vec3(1.0, 0.089, 0.016) : el == 2 ? vec3(0.061, 0.527, 1.0) : el == 3 ? vec3(0.254, 0.202, 1.0) : vec3(0.159, 0.745, 0.102), t = el == 1 ? vec3(1.0, 0.716, 0.195) : el == 2 ? vec3(0.823, 0.991, 1.0) : el == 3 ? vec3(0.871, 0.855, 1.0) : vec3(0.905, 1.0, 0.527); float r = length(p), d = 9.0; put(INK, cv(r - 0.98)); put(c, cv(r - 0.80)); put(c * 0.45, cv(r - 0.80) * cv(0.80 - length(p - vec2(-0.10, 0.14))) * 0.75);
            if (el == 1) { d = min(tongue(p - vec2(0.06, -0.58), 1.20, 0.40, 0.14), tongue(p - vec2(-0.26, -0.58), 0.66, 0.24, -0.12)); d = max(d, -tongue(p - vec2(0.04, -0.62), 0.50, 0.17, 0.04)); }
            else if (el == 2) { float a = mod(atan(p.x, p.y) + 0.5236, 1.0472) - 0.5236; vec2 q = r * vec2(abs(sin(a)), cos(a)); d = min(seg(q, vec2(0.0), vec2(0.0, 0.62)) - 0.075, seg(q, vec2(0.0, 0.34), vec2(0.17, 0.50)) - 0.060); }
            else if (el == 3) { d = min(seg(p, vec2(0.20, 0.60), vec2(-0.16, 0.04)) - 0.13, min(seg(p, vec2(-0.16, 0.04), vec2(0.18, 0.00)) - 0.10, seg(p, vec2(0.18, 0.00), vec2(-0.14, -0.58)) - 0.10 + 0.05 * clamp(-p.y, 0.0, 1.0))); }
            else { vec2 q = vec2(0.766 * p.x - 0.643 * p.y, 0.643 * p.x + 0.766 * p.y); d = length(vec2(abs(q.x) + 0.38, q.y)) - 0.74; d = min(d, seg(q, vec2(0.0, -0.50), vec2(0.0, -0.74)) - 0.06); d = max(d, 0.045 - seg(q, vec2(0.0, -0.60), vec2(0.0, 0.34))); }
            put(t * 1.15, cv(d));
          } else if (kind == 12) { /* a foot on a line (ui/icons/air.ts): everybody can reach it now */
            float d = min(max(abs(p.x + 0.04) - 0.20, abs(p.y - 0.34) - 0.40), max(max(length((p - vec2(0.04, -0.34)) * vec2(0.72, 1.0)) - 0.38, -p.y - 0.34), -0.28 - p.x)); d = min(d, max(abs(p.x) - 0.84, abs(p.y + 0.62) - 0.085)); blob(d, vec3(1.0, 0.77, 0.86) * 1.1, 0.13);
          } else if (kind == 13) { /* caught by the door: a white ring runs out over the wood, and four splinters of it */
            float k = vB.x, o = 1.0 - (1.0 - k) * (1.0 - k), r = length(p), R = 0.24 + 0.58 * o, h = 0.15 * (1.0 - k), d = abs(r - R) - h, a = abs(fract(atan(p.x, p.y) * 0.63662) - 0.5) * 1.5708; d = min(d, max(a * r - 0.07 * (1.0 - k), abs(r - R - 0.12) - 0.16 * (1.0 - k))); put(INK, cv(d - 0.045) * 0.8); put(vec3(1.0, 0.98, 0.93) * 1.35, cv(d)); }
          acc *= al; if (acc.a < 0.01) discard; gl_FragColor = vec4(acc.a > 0.0 ? acc.rgb * acc.a / max(al, 1e-3) : vec3(0.0), acc.a); }`,
    }), 50, 'pest:marks'); this.px = px;
  }
  add(kind: number, x: number, y: number, z: number, half: number, a: number, seed: number, pull: number, b0 = 0, b1 = 0, b2 = 0, b3 = 0): void { const i = this.row(); if (i < 0) return; this.put(0, i, x, y, z, half); this.put(1, i, b0, b1, b2, b3); this.put(2, i, kind, a, seed, pull); }
}

/**
 * The line from whoever flies down to its shadow: how high it is, and where (docs/round4/monsters.md, 12.9). A narrow card that turns about its own length towards the camera. The dashes belong to the ground:
 * they stand still while it rises and sinks. `rope` draws a rope instead, for somebody who is being let down.
 */
export class Plumb extends Layer {
  readonly px: THREE.IUniform<number>;
  constructor(cap = 160) {
    const px = { value: 1000 };
    super(quad(['iA', 'iB'], cap), cap, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uPx: px }, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      // iA = x, z, y at the ground, y at the belly · iB = strength (negative: gold), width, 1 = a rope
      vertexShader: /* glsl */`uniform float uPx; attribute vec4 iA; attribute vec4 iB; varying vec2 vQ; flat varying vec4 vI; void main(){ float y = mix(iA.z, iA.w, position.y * 0.5 + 0.5); vec3 w = vec3(iA.x, y, iA.y), e = cameraPosition - w; float px = length(e) / uPx, h = max(iB.y * 0.5, 0.9 * px), full = h + max(0.026, 1.1 * px); vec2 r = normalize(vec2(e.z, -e.x) + 1e-5); w.xz += r * position.x * full; vQ = vec2(position.x * full, y - iA.z); vI = vec4(iB.x, h, iB.z, full - h); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
      fragmentShader: /* glsl */`varying vec2 vQ; flat varying vec4 vI; void main(){ float w = max(fwidth(vQ.x), fwidth(vQ.y)), d; vec3 c = vI.x < 0.0 ? vec3(1.0, 0.60, 0.10) * 1.2 : vec3(1.0, 0.72, 0.84) * 1.15; float a = abs(vI.x);
        if (vI.z > 0.5) { d = abs(vQ.x) - vI.y; c = mix(vec3(0.72, 0.42, 0.16), vec3(0.34, 0.15, 0.06), smoothstep(-w, w, abs(fract(vQ.y * 4.2 + vQ.x * 7.0) - 0.5) - 0.28)); }
        else d = max(abs(vQ.x) - vI.y, abs(mod(vQ.y, 0.46) - 0.14) - 0.14); /* .28 drawn, .18 not */
        float L = clamp(0.5 - d / w, 0.0, 1.0), I = clamp(0.5 - (d - vI.w * 0.9) / w, 0.0, 1.0); vec4 o = vec4(0.055, 0.008, 0.040, 1.0) * I * 0.8; o = mix(o, vec4(c, 1.0), L) * a; if (o.a < 0.01) discard; gl_FragColor = o; }`,
    }), -4, 'pest:plumb'); this.px = px;
  }
  add(x: number, z: number, y0: number, y1: number, a: number, width = 0.05, rope = false): void { if (y1 - y0 < 0.1) return; const i = this.row(); if (i < 0) return; this.put(0, i, x, z, y0, y1); this.put(1, i, a, width, rope ? 1 : 0, 0); }
}

/** A block of ice: twelve big facets in three flat blues with white edges. */
export class Ice extends Layer {
  constructor(cap = 160) {
    const g = new THREE.InstancedBufferGeometry(), P: number[] = [], N: number[] = [], B: number[] = [], S = 6, ring = (y: number, r: number, o: number): THREE.Vector3[] => Array.from({ length: S }, (_, i) => { const a = ((i + o) / S) * Math.PI * 2, k = r * (1 + 0.10 * Math.sin(i * 2.7 + y * 3)); return new THREE.Vector3(Math.sin(a) * k, y, Math.cos(a) * k); });
    const a = ring(0, 1, 0), b = ring(0.72, 1.06, 0), c = ring(1, 0.68, 0.3), t = new THREE.Vector3(0.05, 1.04, 0); const face = (v: THREE.Vector3[], e: number[]): void => { const n = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).normalize(); v.forEach((p, i) => { P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); B.push(i === 0 || e[0] ? 1 : 0, i === 1 || e[1] ? 1 : 0, i === 2 || e[2] ? 1 : 0, 0); }); }; // e: 1 hides the line opposite that corner
    for (let i = 0; i < S; i++) { const j = (i + 1) % S; face([a[i], a[j], b[i]], [1, 0, 0]); face([a[j], b[j], b[i]], [0, 1, 0]); face([b[i], b[j], c[i]], [1, 0, 0]); face([b[j], c[j], c[i]], [0, 1, 0]); face([c[i], c[j], t], [0, 0, 1]); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3)); g.setAttribute('aEdge', new THREE.BufferAttribute(new Float32Array(B), 4));
    super(attrs(g, ['iA', 'iB'], cap), cap, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uNight: U.uNight }, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      // iA = xyz, yaw · iB = half width, height, half length, strength
      vertexShader: /* glsl */`attribute vec4 iA; attribute vec4 iB; attribute vec4 aEdge; varying vec3 vN; varying vec3 vE; varying vec3 vL; varying float vA; void main(){ vE = aEdge.xyz; vA = iB.w; float s = sin(iA.w), c = cos(iA.w), g = 0.4 + 0.6 * iB.w; vec3 p = position * iB.xyz * g; vL = position; vec3 n = normalize(normal / iB.xyz); vN = vec3(c * n.x + s * n.z, n.y, c * n.z - s * n.x); gl_Position = projectionMatrix * viewMatrix * vec4(iA.x + c * p.x + s * p.z, iA.y + p.y, iA.z - s * p.x + c * p.z, 1.0); }`,
      fragmentShader: /* glsl */`uniform float uNight; varying vec3 vN; varying vec3 vE; varying vec3 vL; varying float vA; void main(){ vec3 n = normalize(vN); float l = n.y * 0.7 + n.x * 0.35 + n.z * 0.15; vec3 c = l > 0.45 ? vec3(0.80, 0.95, 1.0) : l > 0.05 ? vec3(0.42, 0.76, 1.0) : vec3(0.20, 0.48, 0.90); float a = l > 0.45 ? 0.34 : 0.30; vec3 w = max(fwidth(vE), vec3(1e-4)); /* a hidden line does not vary at all */ vec3 q = vE / (w * 1.5); float e = 1.0 - smoothstep(0.5, 1.1, min(q.x, min(q.y, q.z)));
        float s = vL.x * 0.8 + vL.y * 1.1 + vL.z * 0.3, sw = fwidth(s), gl = smoothstep(sw, -sw, abs(s - 0.42) - 0.07) + smoothstep(sw, -sw, abs(s - 0.62) - 0.025); if (l < 0.45) { c = mix(c, vec3(0.92, 0.98, 1.0), gl * 0.8); a = mix(a, 0.72, gl * 0.8); } c = mix(c, vec3(0.95, 0.99, 1.0), e * 0.9); a = mix(a, 0.85, e * 0.8); float ol = 1.0 - smoothstep(0.30, 0.55, min(q.x, min(q.y, q.z))); c = mix(c, vec3(0.10, 0.34, 0.78), ol * 0.8); a *= vA; gl_FragColor = vec4(c * (1.0 - 0.35 * uNight) * a, a); }`,
    }), 20, 'pest:ice');
  }
  add(x: number, y: number, z: number, yaw: number, hx: number, h: number, hz: number, a: number): void { const i = this.row(); if (i < 0) return; this.put(0, i, x, y, z, yaw); this.put(1, i, hx, h, hz, a); }
}
