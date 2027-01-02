/** Sparks and the ring of dust that eleven tonnes make. Fixed pools, one draw call each, nothing allocated while they fly. */
import * as THREE from 'three';
import type { Engine } from '@/render/engine';
import { LAYER, U, setLayer } from '@/render/shared';
import { PUFF_GLSL } from '@/render/water/puffs';

const SLOTS = 4;
/** the flame behind the star: size of its sheet and height of its middle */
export const THROAT = { w: 4.3, h: 3.5, y: 1.6 };
const f = (x: number): string => x.toFixed(3);
export const PREMULTIPLIED: Partial<THREE.ShaderMaterialParameters> = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
const KIND = { eye: 0, throat: 1, blow: 2, dust: 3, sparks: 4 } as const;
const HEAT_V = /* glsl */`attribute vec4 aR; uniform int uKind; uniform float uTime, uFill, uT, uR, uN; uniform vec3 uO; uniform vec4 uAt[${SLOTS}], uPw[${SLOTS}]; varying vec4 vA; varying vec3 vB;
  vec4 h4(float n){ vec4 p = fract(vec4(n)*vec4(.1031,.1030,.0973,.1099)); p += dot(p, p.wzxy + 33.33); return fract((p.xxyz + p.yzzw)*p.zywx); }
  void sparks(){ int s = gl_InstanceID % ${SLOTS}; vec4 A = uAt[s], P = uPw[s]; float t = uTime - A.w; vec4 r = h4(float(gl_InstanceID)*1.713 + fract(A.w)*91.0), r2 = h4(float(gl_InstanceID)*3.31 + 7.0 + fract(A.w)*53.0); float life = mix(0.35, 1.7, r.x*r.x)*mix(0.45, 1.0, P.x);
          if (t < 0.0 || t > life || r2.w > 0.15 + 0.85*P.x) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          float a = r.y*6.2832; float sp = mix(2.0, 11.5, r.z*r.z)*mix(0.4, 1.0, P.x); vec3 v = vec3(cos(a)*sp, mix(0.6, 7.2, r.w*r.w)*mix(0.45, 1.0, P.x), sin(a)*sp*0.85 + 1.2); float dr = 0.9; float e = (1.0 - exp(-dr*t))/dr;
          vec3 p = A.xyz + vec3(cos(a), 0.0, sin(a))*vec3(1.15, 0.0, 0.7) + v*e - vec3(0.0, 4.9*t*t, 0.0); vec3 w = v*exp(-dr*t) - vec3(0.0, 9.8*t, 0.0); float fl = P.y + 0.06; if (p.y < fl){ p.y = fl + abs(sin(t*9.0 + r.y*20.0))*0.18*(1.0 - t/life); w.y = 0.0; w *= 0.3; }
          vec4 m = viewMatrix*vec4(p, 1.0); vec3 vw = (viewMatrix*vec4(w, 0.0)).xyz; vec2 d = length(vw.xy) > 0.05 ? normalize(vw.xy) : vec2(0.0, 1.0); float size = 0.034 + 0.040*r2.x; float st = 1.4 + min(6.0, length(vw.xy)*0.5); m.xy += (d*position.y*st + vec2(d.y, -d.x)*position.x)*size;
          gl_Position = projectionMatrix*m; vA.xy = position.xy; float k = 1.0 - t/life; vB = mix(vec3(3.0, 0.35, 0.03), vec3(16.0, 9.5, 3.6), k*k)*smoothstep(0.0, 0.2, k)*(0.7 + 0.6*r2.y); }
  void dust(){  float t = uTime - uT, id = float(gl_InstanceID); vec3 r = fract(sin(vec3(id, id + 17.0, id + 41.0)*12.9898)*43758.5453); float life = 1.1 + 0.9*r.x; if (t > life || t < 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } float a = (id + r.x)/uN*6.2832; float R = 1.4 + (uR - 1.4)*(1.0 - exp(-t*3.4))*(0.78 + 0.28*r.y);
        vec3 p = uO + vec3(cos(a)*R, 0.25 + 0.5*t*r.z, sin(a)*R*0.9); vec4 m = viewMatrix*vec4(p, 1.0); float s = (0.45 + 0.55*r.z)*(0.6 + 0.8*(1.0 - exp(-t*3.0))); m.xy += position.xy*vec2(1.2, 0.95)*s; m.z += 0.3; gl_Position = projectionMatrix*m; vA = vec4(position.xy, t/life, fract(r.y*7.13)); }
  void main(){ vA = vec4(position, 0.0); vB = vec3(0.0);
    if (uKind == 4) sparks(); else if (uKind == 3) dust(); else { gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.0); if (uKind == 2) { vA = aR; if (uFill < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); } } }`;
const HEAT_F = /* glsl */`${PUFF_GLSL} varying vec4 vA; varying vec3 vB; uniform int uKind; uniform sampler2D tN; uniform vec2 uLook; uniform vec3 uSky; uniform float uTime, uHeat, uAng, uWake, uK, uFill, uSurge, uFlame, uP;
  void eye(){ vec2 q = vA.xy;  float r = length(q)/0.62; vec2 p = q - uLook*0.17; float a = atan(p.y, p.x), fl = 0.92 + 0.08*sin(uTime*5.0 + q.y*6.0);
        vec3 c = mix(vec3(4.2, 2.3, 0.45), vec3(2.3, 0.62, 0.06), smoothstep(0.12, 0.85, length(p)/0.62 + 0.05*sin(a*13.0))); c = mix(c, vec3(0.8, 0.10, 0.03), smoothstep(0.80, 0.86, r)); c = mix(c, vec3(3.0, 0.3, 0.04), uAng*0.6); c *= fl*uHeat*(1.0 + 1.1*uWake);
        float w = 0.20 - 0.11*uWake, slit = abs(p.x)/max(0.001, w*(1.0 - pow(min(1.0, abs(p.y)/0.50), 1.6))); c = mix(c, vec3(5.5, 4.0, 1.7)*uHeat, smoothstep(1.55, 1.35, slit)*step(abs(p.y), 0.50)*0.8); c = mix(c, vec3(0.02, 0.006, 0.008), smoothstep(1.06, 0.94, slit)*step(abs(p.y), 0.50)); c += vec3(1.1)*smoothstep(0.085, 0.06, length(q - vec2(-0.20, 0.24))); gl_FragColor = vec4(c, 1.0); }
  void throat(){ vec2 vUv = vec2(vA.x/${f(THROAT.w)} + 0.5, (vA.y - ${f(THROAT.y)})/${f(THROAT.h)} + 0.5);  vec2 p = vec2(vUv.x*2.0 - 1.0, vUv.y); float n = texture2D(tN, vec2(p.x*0.16 + 0.2, p.y*0.14 - uTime*0.13)).r, n2 = texture2D(tN, vec2(p.x*0.34 - 0.4, p.y*0.26 - uTime*0.30)).g; p.x += (n - 0.5)*0.5*p.y;
        float e = 1.0 - abs(p.x), h = p.y*(1.25 - 0.35*uK) + (n2 - 0.5)*0.85 + (n - 0.5)*0.45 + 0.5*p.x*p.x, f = smoothstep(0.0, 0.25, e); float a = f*(1.0 - smoothstep(0.80, 0.86, h)); if (a < 0.004) discard; vec3 c = mix(vec3(5.2, 2.6, 0.55), vec3(3.2, 0.72, 0.08), smoothstep(0.34, 0.40, h)); c = mix(c, vec3(1.5, 0.18, 0.04), smoothstep(0.62, 0.68, h))*(0.55 + 0.45*uK); gl_FragColor = vec4(c*a, a*0.9); }
  void blow(){ vec4 vR = vA;  float t = vR.y, on = smoothstep(t - 0.005, t + 0.03, uFill * 1.04); if (on < 0.01) discard; vec3 c; float a;
      if (vR.z > 4.0) { float u = vR.w, h = (0.30 + 0.34 * (0.5 + 0.5 * sin(u * 2.3 + 1.7 * sin(u * 1.1 + uTime * 2.6))) + 0.30 * pow(0.5 + 0.5 * sin(u * 5.3 - uTime * 4.1), 2.0)) * uFlame, k = vR.x / max(h, 0.001), px = fwidth(k) * 1.2; if (k > 1.0 || h < 0.02) discard; c = mix(vec3(1.9, 1.05, 0.30), vec3(1.7, 0.42, 0.06), smoothstep(0.36 - px, 0.36 + px, k)); c = mix(c, vec3(0.95, 0.12, 0.04), smoothstep(0.70 - px, 0.70 + px, k)); a = 0.86 * (1.0 - smoothstep(1.0 - 2.0 * px, 1.0, k)); }
      else { float e = abs(vR.x), px = fwidth(vR.x) * 1.2, heart = smoothstep(0.50 + px, 0.50 - px, e), front = smoothstep(0.14, 0.0, uFill * 1.04 - t) * step(uFill, 0.999); c = mix(vec3(1.0, 0.16, 0.03), vec3(1.55, 0.72, 0.14), heart) * (1.0 + 0.9 * uSurge + 1.1 * front); a = smoothstep(1.0, 1.0 - px, e) * 0.97; }
      gl_FragColor = vec4(c * a * on, a * on); }
  void dust(){ vec2 q = vA.xy; float vK = vA.z, vS = vA.w;  vec2 p = puffShape(q*1.05, vS, vK, 1.0/max(length(fwidth(q)), 1e-4), vec2(0.35, 0.94)); if (p.x < 0.01) discard; float aa = 1.5*fwidth(q.x); p.y = smoothstep(-aa, aa, dot(q, vec2(0.27, 0.96)) + 0.34 + 0.24*(p.y - 0.5) + 0.06*sin(q.x*7.0 + vS*6.0)); /* one shade along the foot of the whole puff: a shade for every lobe made stripes where many lie over each other */ vec3 lit = uSky*0.75 + vec3(0.36, 0.30, 0.30), sh = mix(vec3(1.5, 0.52, 0.16), uSky*0.6 + vec3(0.12, 0.10, 0.16), smoothstep(0.05, 0.35, vK)); gl_FragColor = vec4(mix(sh, lit, p.y), p.x*0.88*uP*(1.0 - smoothstep(0.75, 1.0, vK))); }
  void sparks(){ vec2 q = vA.xy;  float w = abs(q.x)/(0.30 + 0.70*smoothstep(-1.0, 0.7, q.y)), r = max(w, abs(q.y)); if (w*w + max(0.0, q.y - 0.5)*max(0.0, q.y - 0.5)*4.0 > 1.0) discard; gl_FragColor = vec4(vB*(r < 0.55 ? 1.0 : 0.42), 0.0); }
  void main(){ if (uKind == 0) eye(); else if (uKind == 1) throat(); else if (uKind == 2) blow(); else if (uKind == 3) dust(); else sparks(); }`;
/** The small fires of the forge: the eyes of the dragon, the flame in its throat, the fringe the hammer leaves, its dust and its sparks. Five drawings, ONE shader program: what it draws is a number (uKind). Same side, same opacity class and no normals in the geometry, or it becomes a second one. */
export function heat(kind: keyof typeof KIND, uniforms: Record<string, THREE.IUniform>, look: Partial<THREE.ShaderMaterialParameters> = {}): THREE.ShaderMaterial {
  const none = (): THREE.IUniform => ({ value: 0 }), v4 = (): THREE.Vector4[] => Array.from({ length: SLOTS }, () => new THREE.Vector4());
  return new THREE.ShaderMaterial({ name: 'forge-heat', transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: HEAT_V, fragmentShader: HEAT_F, ...look, uniforms: { uTime: U.uTime, uSky: U.uSkyMid, tN: U.tNoise, uO: { value: new THREE.Vector3() }, uLook: { value: new THREE.Vector2() }, uAt: { value: v4() }, uPw: { value: v4() }, uFill: none(), uT: none(), uR: none(), uN: { value: 1 }, uHeat: none(), uAng: none(), uWake: none(), uK: none(), uSurge: none(), uFlame: none(), uP: none(), ...uniforms, uKind: { value: KIND[kind] } } });
}
export class Sparks {
  readonly object: THREE.Mesh; private mat: THREE.ShaderMaterial; private at: THREE.Vector4[]; private pw: THREE.Vector4[]; private i = 0; private g: THREE.InstancedBufferGeometry;
  constructor(engine: Engine, per = 130) {
    const n = Math.round(per * Math.max(0.4, engine.quality.particles)); const g = (this.g = new THREE.InstancedBufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n * SLOTS; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 80);
    this.at = Array.from({ length: SLOTS }, () => new THREE.Vector4(0, -50, 0, -99)); this.pw = Array.from({ length: SLOTS }, () => new THREE.Vector4(1, 0, 0, 0));
    this.mat = heat('sparks', { uAt: { value: this.at }, uPw: { value: this.pw } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    this.object = new THREE.Mesh(g, this.mat); this.object.frustumCulled = false; this.object.userData.noFit = true; setLayer(this.object, LAYER.FX);
  }
  /** power 0..1, floor = height the sparks bounce on */
  burst(x: number, y: number, z: number, power: number, floor: number): void { this.at[this.i].set(x, y, z, U.uTime.value); this.pw[this.i].set(power, floor, 0, 0); this.i = (this.i + 1) % SLOTS; }
  dispose(): void { this.g.dispose(); this.mat.dispose(); }
}

/** Dust leaving the anvil in a ring: drawn puffs, orange underneath for a moment, then the colour of the air. */
export class DustRing {
  readonly object: THREE.Mesh; private mat: THREE.ShaderMaterial; private g: THREE.InstancedBufferGeometry; private uT = { value: -99 }; private uP = { value: 1 };
  constructor(engine: Engine, at: [number, number, number], radius: number, n = 40) {
    const g = (this.g = new THREE.InstancedBufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = Math.round(n * Math.max(0.6, engine.quality.particles));
    this.mat = heat('dust', { uT: this.uT, uP: this.uP, uO: { value: new THREE.Vector3(...at) }, uR: { value: radius }, uN: { value: g.instanceCount } });
    this.object = new THREE.Mesh(g, this.mat); this.object.frustumCulled = false; this.object.userData.noFit = true; setLayer(this.object, LAYER.FX);
  }
  go(power = 1): void { this.uT.value = U.uTime.value; this.uP.value = power; }
  dispose(): void { this.g.dispose(); this.mat.dispose(); }
}
