/**
 * Water that runs over the edge of an island and falls until it is mist. The same strands in flat tones as render/water/waterfall.ts, but all falls of an island are ONE mesh (a Waterfall is three draw calls of its own).
 *   const s = new Spill(rng);
 *   s.fall({ x, y, z, nx, nz, width, bottomY })        y = still water at the lip, n = the way it leaves
 *   scene.add(s.build(engine, { water, tones }));      with `water` (a simulated sea) the lip follows its waves: at ebb the falls run dry, a surge swells them
 */
import * as THREE from 'three';
import type { Rng } from '@/core/rng';
import type { Engine } from '@/render/engine';
import { LAYER } from '@/render/shared';
import type { Water } from '@/render/water';
import { laceTexture } from '@/render/water/lace';
import { HANG_FRAG, HANG_VERT, hangUniforms } from './hang';

export interface Fall { x: number; y: number; z: number; /** the way it leaves the edge */ nx: number; nz: number; width: number; bottomY: number; /** speed over the lip, units/s */ speed?: number; /** 0.4 a veil … 1.3 a torrent */ flow?: number; /** how far inside the edge the sheet begins */ lead?: number; bob?: number; /** fed by the simulated water */ sea?: boolean }
const G = 6.5;
export class Spill {
  readonly falls: Fall[] = []; constructor(private R: Rng) {}
  fall(f: Fall): this { this.falls.push(f); return this; }
  /** where a fall has dissolved */
  static foot(f: Fall, k = 0.8): [number, number, number] { const t = Math.sqrt((2 * (f.y - f.bottomY)) / G) * k, v = f.speed ?? 1.3; return [f.x + f.nx * v * t, f.y - 0.5 * G * t * t, f.z + f.nz * v * t]; }
  build(engine: Engine, o: { water?: Water; /** light, middle, deep, and what it foams in: white if left out */ tones?: [string, string, string, string?] } = {}): THREE.Mesh {
    const lite = engine.quality.name === 'low', pos: number[] = [], nor: number[] = [], af: number[] = [], ag: number[] = [], idx: number[] = [];
    this.falls.forEach((f) => { const layers = lite || f.width < 1 ? 1 : 2, seed = this.R.next();
      for (let L = 0; L < layers; L++) {
        const H = f.y - f.bottomY, tm = Math.sqrt((2 * H) / G), v0 = (f.speed ?? 1.3) * (1 + L * 0.13), nu = Math.max(4, Math.min(lite ? 8 : 16, Math.round(f.width / 0.42))), nv = lite ? 14 : 22, lead = f.lead ?? 0.9, hw = f.width * 0.5 * (L ? 0.9 : 1), k0 = pos.length / 3;
        for (let j = 0; j <= nv; j++) { const e = j / nv, t = e < 0.14 ? -(1 - e / 0.14) * (lead / v0) : Math.pow((e - 0.14) / 0.86, 1.15) * tm, a = Math.max(0, t), h = v0 * t, vy = -G * a, l = Math.hypot(v0, vy);
          for (let i = 0; i <= nu; i++) { const u = (i / nu) * 2 - 1, x = u * hw * (1 - 0.10 * e) , arc = -0.22 * u * u * Math.min(1, a * 1.5), bend = 0.10 * Math.sin(u * 2.3 + seed * 9) * Math.min(1, a * 2); pos.push(f.x + f.nx * (h + arc + bend) - f.nz * x, f.y + 0.03 + L * 0.05 - 0.5 * G * a * a, f.z + f.nz * (h + arc + bend) + f.nx * x); nor.push(f.nx * (-vy / l), v0 / l, f.nz * (-vy / l)); af.push(u * hw, t, L + seed * 0.9, hw); ag.push(tm, f.flow ?? 1, f.bob ?? 0, f.sea ? 1 : 0); } }
        for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = k0 + j * (nu + 1) + i; idx.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2); }
      } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(af, 4)); g.setAttribute('aG', new THREE.Float32BufferAttribute(ag, 4)); g.setIndex(idx); g.computeBoundingSphere();
    const w = o.water?.uniforms, tones = o.tones ?? ['#c9fbea', '#6fdfe0', '#2c9fd6'], flat = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); flat.needsUpdate = true;
    const m = new THREE.ShaderMaterial({ name: 'island-spill', toneMapped: false, transparent: true, depthWrite: true /* clouds and mist are drawn later: what drifts behind a fall must stay behind it */, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, defines: w ? { SEA: 1 } : {},
      uniforms: hangUniforms({ tLace: { value: laceTexture(engine.renderer, lite ? 512 : 1024) }, tSurf: w?.tSurf ?? { value: flat }, uRect: w?.uRect ?? { value: new THREE.Vector4(0, 0, 1, 1) }, uStill: { value: o.water?.level ?? 0 }, uT0: { value: new THREE.Color(tones[0]) }, uT1: { value: new THREE.Color(tones[1]) }, uT2: { value: new THREE.Color(tones[2]) }, uT3: { value: new THREE.Color(tones[3] ?? '#ffffff') }, uOwn: { value: tones[3] ? 1 : 0 } }),
      vertexShader: /* glsl */`${HANG_VERT} uniform sampler2D tLace, tSurf; uniform vec4 uRect; uniform float uStill; attribute vec4 aF, aG; varying vec3 vW, vN; varying vec4 vF; varying vec2 vK;
        void main(){ float t = max(aF.y, 0.0), k = clamp(t / aG.x, 0.0, 1.0), e = uTime - aF.y, flow = aG.y; vec3 p = position;
          #ifdef SEA
            if (aG.w > 0.5) { vec2 uv = clamp((position.xz - uRect.xy) / uRect.zw, vec2(0.004), vec2(0.996)); float s = textureLod(tSurf, uv, 0.0).r - uStill; flow *= smoothstep(-0.42, -0.02, s) * (1.0 + clamp(s, 0.0, 1.2) * 0.7); p.y += clamp(s, -0.4, 1.2) * mix(1.0, 0.6, k); }
          #endif
          float own = fract(aF.z), b = textureLod(tLace, vec2(aF.x * 0.055 + own * 0.37, e * 0.11), 3.0).a - 0.5, b2 = textureLod(tLace, vec2(aF.x * 0.17 + own * 0.21, e * 0.27), 2.0).a - 0.5; p += normal * ((b * 0.5 + b2 * 0.22) * (0.10 + k * 1.2) + 0.05 * floor(aF.z));   // both sheets billow together, or they would cut through each other
          vF = aF; vN = normal; vK = vec2(k, flow); vW = (modelMatrix * vec4(hang(p, aG.z), 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fragmentShader: /* glsl */`${HANG_FRAG} uniform sampler2D tLace; uniform vec3 uT0, uT1, uT2, uT3; uniform float uOwn; varying vec3 vW, vN; varying vec4 vF; varying vec2 vK;
        float band(float e, float x, float w){ return smoothstep(e - w, e + w, x); }
        void main(){ float k = vK.x, flow = vK.y, e = uTime - vF.y, L = vF.z, hw = max(vF.w, 0.3), side = vF.w - abs(vF.x), px = fwidth(vF.x) + 0.004, u = vF.x + (texture2D(tLace, vec2(vF.x * 0.04 + L * 0.2, e * 0.05)).a - 0.5) * 0.9 * k; if (flow < 0.03) discard;
          // strands: noise drawn out along the fall, so they stretch as the water gathers speed
          float n0 = texture2D(tLace, vec2(u * 0.36 + L * 0.31, e * 0.080)).a, n1 = texture2D(tLace, vec2(u * 1.05 + L * 0.53, e * 0.17)).a, d = (n0 - 0.5) * 0.66 + (n1 - 0.5) * 0.58 + 0.5, w = max(fwidth(d) * 0.8, 0.014);
          // it thins out from the sides and is gone before the end: the last quarter is only mist
          float gone = smoothstep(0.66, 0.97, k + (n1 - 0.5) * 0.16), tear = mix(-0.25, 0.34, pow(0.72 * k, 0.8)) + (1.0 - min(flow, 1.3)) * 0.34 + floor(L + 0.05) * 0.17 + gone * 0.34, fray = side - (0.04 + 0.30 * k * vF.w) * (0.3 + 1.3 * n1);
          float cov = band(tear, d, w + gone * 0.10) * smoothstep(-px, px, fray) * smoothstep(-0.85, -0.12, vF.y + (n1 - 0.5) * 0.7) * (1.0 - gone); if (cov < 0.05) discard;
          vec3 N = normalize(vN), V = normalize(uCamPos - vW); if (dot(N, V) < 0.0) N = -N; float lit = celRamp(max(celForm(dot(N, hangLight(vW))), 0.56));
          // a few clear bands of blue that hold from the lip to the mist, and narrow white ribs between them: never more white than a third of the width
          float m = clamp(floor(hw * 0.95 + 0.5), 1.0, 4.0), q = u / hw * 0.5 * m + (texture2D(tLace, vec2(u * 0.10 + L * 0.7, e * 0.031)).a - 0.5) * 0.9 + 0.25 * sin(vF.y * 2.1 + L * 5.0) * k, rib = abs(fract(q) - 0.5) * 2.0;   // 1 on a rib, 0 in the middle of a band
          float white = smoothstep(0.50, 1.0, rib) * (0.34 + 0.20 * k) + (n1 - 0.5) * 0.62 + (n0 - 0.5) * 0.22;
          vec3 foam = vec3(0.97, 0.985, 1.0); foam = mix(foam, uT3, uOwn); vec3 c = mix(uT2, uT1, smoothstep(0.02, 0.45, k + (n0 - 0.5) * 0.4)); c = mix(c, mix(uT2, uT1, 0.25), 0.55 * band(0.30, 1.0 - rib, 0.05) * smoothstep(0.9, 0.2, k)); c = mix(c, uT0, band(0.21, white, w) * 0.85); c = mix(c, foam, band(0.36, white, w)); c = mix(c, foam, smoothstep(px * 2.5, px * 0.5, fray) * 0.6);
          c = mix(c, foam, 0.5 * smoothstep(0.55, 0.85, k)); c = mix(celShade(c, 1.0), c * uCelKey, lit); c = mix(c, mix(uPkShade, uPkLit, 0.35 + 0.65 * lit), 0.6 * smoothstep(0.62, 0.95, k)); c += uT1 * uNight * (0.10 + 0.34 * band(0.21, white, w));   // at night the water keeps a little light of its own
          gl_FragColor = vec4(hangFar(c, vW) * cov, cov); }` });
    const mesh = new THREE.Mesh(g, m); mesh.name = 'island-spill'; mesh.layers.set(LAYER.REFRACT); mesh.renderOrder = 6; mesh.frustumCulled = false; mesh.castShadow = false; mesh.userData.noFit = true; return mesh;
  }
}
