/**
 * What hangs in the air round an island and turns to face you: halos of crystals, the small warm lights of far Hearths, mist where the falls end, sparks that rise. ONE instanced mesh, one blend mode (light is added, mist lies over).
 *   const a = new Air();  a.halo(x, y, z, size, color, strength);  a.light(...);  a.mist(x, y, z, size, strength);  a.mote(x, y, z, drift, color);   scene.add(a.build())
 */
import * as THREE from 'three';
import { LAYER } from '@/render/shared';
import { PUFF_CELLS } from '@/render/painted';
import { HANG_FRAG, hangUniforms } from './hang';

export class Air {
  private at: number[] = []; private how: number[] = []; private col: number[] = []; private n = 0;
  /** kind 0 halo · 1 a small flame-like star · 2 mist · 3 a mote that drifts up and comes back at the foot */
  put(kind: number, x: number, y: number, z: number, size: number, color: THREE.ColorRepresentation, k: number, bob = 0, extra = 0): this { const c = new THREE.Color(color); this.at.push(x, y, z, size); this.how.push(kind, (this.n++ * 0.6180339) % 1, bob, extra); this.col.push(c.r, c.g, c.b, k); return this; }
  halo(x: number, y: number, z: number, size: number, color: THREE.ColorRepresentation, k = 1, bob = 0): this { return this.put(0, x, y, z, size, color, k, bob); }
  light(x: number, y: number, z: number, size: number, color: THREE.ColorRepresentation = '#ffc46a', k = 1, bob = 0): this { return this.put(1, x, y, z, size, color, k, bob); }
  /** a small cloud out of the same strip as those in the sky, painted in the same way. size = half its height */
  mist(x: number, y: number, z: number, size: number, k = 1, bob = 0): this { const c = PUFF_CELLS[4 + (this.n * 5) % 6]; this.put(2, x, y, z, size, '#ffffff', k, bob, c[4]); this.col.splice(-4, 3, c[0], c[1], c[2]); return this; }
  mote(x: number, y: number, z: number, rise: number, color: THREE.ColorRepresentation, size = 0.09): this { return this.put(3, x, y, z, size, color, 1, 0, rise); }
  get count(): number { return this.n; }
  build(): THREE.Mesh {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(this.at), 4)); g.setAttribute('aHow', new THREE.InstancedBufferAttribute(new Float32Array(this.how), 4)); g.setAttribute('aCol', new THREE.InstancedBufferAttribute(new Float32Array(this.col), 4)); g.instanceCount = this.n;
    const m = new THREE.ShaderMaterial({ name: 'island-air', toneMapped: false, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: hangUniforms(),
      vertexShader: /* glsl */`uniform float uTime; uniform vec3 uCamPos; attribute vec4 aAt, aHow, aCol; varying vec2 vQ; varying vec3 vW; varying vec4 vC; varying vec3 vH;
        void main(){ float kind = aHow.x, s = aHow.y, size = aAt.w, life = 1.0; vec3 c = aAt.xyz; float a = floor(aHow.z) * 0.01, f = fract(aHow.z) * 6.2832; c.y += a * sin(uTime * (0.34 + 0.05 * sin(f * 3.0)) + f);
          if (kind > 2.5) { float t = fract(s * 7.31 + uTime * (0.030 + 0.03 * s)); c += vec3(sin(t * 9.0 + s * 40.0) * 0.5, t * aHow.w, cos(t * 7.0 + s * 23.0) * 0.5); life = smoothstep(0.0, 0.12, t) * smoothstep(1.0, 0.7, t) * (0.55 + 0.45 * sin(uTime * 3.0 + s * 50.0)); }
          else if (kind > 1.5) { float t = fract(s * 3.77 + uTime * (0.035 + 0.02 * s)); c += vec3(sin(s * 50.0) * size * 0.5, -t * size * 0.45, cos(s * 31.0) * size * 0.5); size *= 0.75 + 0.45 * t; life = smoothstep(0.0, 0.3, t) * smoothstep(1.0, 0.55, t); }
          vQ = position.xy; vC = aCol; vH = vec3(kind, s, life); vec3 X = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), Y = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vec3 toEye = normalize(uCamPos - c); vW = c + (X * position.x * (kind > 1.5 && kind < 2.5 ? aHow.w * 0.9 : 1.0) + Y * position.y) * size + toEye * (kind < 1.5 ? size * 0.25 : kind < 2.5 ? size * 1.3 : 0.0); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fragmentShader: /* glsl */`${HANG_FRAG} varying vec2 vQ; varying vec3 vW; varying vec4 vC; varying vec3 vH;
        void main(){ float r = length(vQ), kind = vH.x; if (r > 1.0 && (kind < 1.5 || kind > 2.5)) discard; float hz = pkHaze(distance(vW, uCamPos));
          if (kind > 1.5 && kind < 2.5) { // mist: one of the small clouds of the sky, soft at the foot and never as blue as the sky there: it hangs in front of rock
            vec4 t = texture2D(tPuff, vec2(mix(vC.r, vC.g, vQ.x * 0.5 + 0.5), vC.b + 0.22 * (vQ.y * 0.5 + 0.5))); float a = smoothstep(0.34, 0.66, t.a) * smoothstep(-0.75, 0.15, vQ.y) * vH.z * vC.w; if (a < 0.01) discard; vec3 q = t.rgb / max(t.a, 0.2); vec2 e = q.xy * 2.0 - 1.0; vec3 n = (vec4(e, sqrt(max(0.05, 1.0 - dot(e, e))), 0.0) * viewMatrix).xyz;
            vec3 c = pkCloud(n, normalize(hangLight(vW) * vec3(0.50, 1.0, 0.50) + vec3(0.0, 0.85, 0.0)), clamp(q.z * 2.1 - 0.2, 0.42, 1.3), 1.0); gl_FragColor = vec4(hangFar(c, vW) * a, a); return; }
          float fl = 1.0 - r, k = vC.w * vH.z, night = mix(0.42, 1.0, uNight); float g;
          if (kind < 0.5) { g = fl * fl * (0.55 + 0.45 * smoothstep(0.55, 0.60, fl)) * (0.90 + 0.10 * sin(uTime * 1.1 + vH.y * 20.0)) * 0.42 * mix(night, 1.0, 0.6 * max(uBlaze.x, 0.0)) * (1.0 + uBlaze.x * (uBlaze.x > 0.0 ? 1.1 : 0.95)); }
          else if (kind < 1.5) { vec2 q = abs(vQ); float star = smoothstep(0.30, 0.0, pow(q.x + 1e-4, 0.55) * 0.9 + pow(q.y + 1e-4, 0.55) * 0.9 - 0.52) ; g = (smoothstep(0.10, 0.05, r) * 1.6 + fl * fl * fl * mix(0.35, 0.75, uNight) + 0.35 * star * fl * uNight) * mix(0.75, 1.0, uNight) * (0.92 + 0.08 * sin(uTime * 5.0 + vH.y * 30.0)) * (1.0 - 0.45 * hz) * (1.0 + 2.6 * uBlaze.y * hz * step(0.45, vH.y) * (0.5 - 0.5 * cos(uTime * 7.0 + vH.y * 40.0))); }
          else { g = (smoothstep(0.35, 0.15, r) + 0.5 * fl * fl) * mix(0.55, 1.0, uNight); }
          vec3 c = mix(vC.rgb, vec3(1.0), 0.55 * smoothstep(0.75, 1.0, fl)) * g * k; gl_FragColor = vec4(c, 0.0); }` });
    const mesh = new THREE.Mesh(g, m); mesh.name = 'island-air'; mesh.layers.set(LAYER.FX); mesh.renderOrder = 3; mesh.frustumCulled = false; mesh.castShadow = false; mesh.userData.noFit = true; return mesh;
  }
}
