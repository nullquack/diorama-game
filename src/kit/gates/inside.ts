/** The painted dark behind every mouth, the light that wakes in it and the eyes that look out. One draw call for all gates of a diorama, one more while there are eyes. */
import * as THREE from 'three';
import { U } from '@/render/shared';
import { MAX_GATES } from '@/view/gates-emerge';

const v4 = (): THREE.Vector4[] => Array.from({ length: MAX_GATES }, () => new THREE.Vector4());
/** steps shared by the walls of the dark and whatever stands in it */
const DARK_FRAG = /* glsl */`
  varying vec4 vD; varying vec3 vP; uniform vec4 uTone[${MAX_GATES}], uDeep[${MAX_GATES}], uGlow[${MAX_GATES}]; uniform float uNight;
  float st(float e, float d, float w){ return 1.0 - smoothstep(e - w, e + w, d); }
  void main(){
    int g = int(vD.z + 0.5); float nt = mix(1.0, 0.5, uNight); vec3 tone = uTone[g].rgb * 0.46 * nt, deep = uDeep[g].rgb * nt; float L = uDeep[g].w, k = uTone[g].w;
    float wob = 0.09 * sin(vP.y * 4.7 + vP.x * 2.3 + vP.z * 1.9) + 0.05 * sin(vP.y * 10.3 - vP.x * 6.1 + vP.z * 5.3), d = (vD.x + wob) / k + 0.34 * vD.w; if (vD.w < 0.01 && vD.x < 0.34 + 1.6 * wob) discard; /* the road runs in under a ragged shadow */ float w = fwidth(d) * 0.8 + 0.002;
    vec3 c = mix(deep, mix(deep, tone, 0.24), st(1.45, d, w)); c = mix(c, mix(deep, tone, 0.55), st(0.86, d, w)); c = mix(c, tone, st(0.40, d, w));
    float e = max(0.0, L - vD.x) * 0.62 + vD.y * 0.95 + wob * 0.8, q = uGlow[g].w, we = fwidth(e) * 0.8 + 0.002; vec3 gl = uGlow[g].rgb; /* light at the far end, in rings */
    if (q > 0.004) { c = mix(c, mix(c, gl, 0.22), st(q * 1.55, e, we)); c = mix(c, gl * 0.55, st(q * 0.98, e, we)); c = mix(c, gl * 1.15, st(q * 0.52, e, we)); }
    gl_FragColor = vec4(c, 1.0);
  }`;
export class Inside {
  readonly mesh: THREE.Mesh; readonly eyes: THREE.Mesh;
  readonly u = { uTone: { value: v4() }, uDeep: { value: v4() }, uGlow: { value: v4().map((q) => q.setW(0)) }, uNight: U.uNight };
  /** per gate: x how many are awake 0..3 (fraction = one opening its eyes), y how far they have come 0..1, z size, w shape */
  readonly look = { value: v4() }; readonly tint = { value: v4() };
  constructor(pos: number[], dat: number[], idx: number[], seats: { gate: number; at: THREE.Vector3; out: THREE.Vector3; seed: number; rank: number }[]) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aDark', new THREE.Float32BufferAttribute(dat, 4)); g.setIndex(idx); g.computeBoundingSphere();
    const m = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: /* glsl */`attribute vec4 aDark; varying vec4 vD; varying vec3 vP; void main(){ vD = aDark; vP = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`, fragmentShader: DARK_FRAG, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    m.userData.ink = 0; this.mesh = new THREE.Mesh(g, m); this.mesh.name = 'gates:dark';
    const n = seats.length, q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-1, -0.6, 0, 1, -0.6, 0, 1, 0.6, 0, -1, 0.6, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]);
    const A = new Float32Array(n * 4), B = new Float32Array(n * 4); seats.forEach((s, i) => { A.set([s.at.x, s.at.y, s.at.z, s.gate], i * 4); B.set([s.out.x, s.out.z, s.rank, s.seed], i * 4); });
    q.setAttribute('iAt', new THREE.InstancedBufferAttribute(A, 4)); q.setAttribute('iOut', new THREE.InstancedBufferAttribute(B, 4)); q.instanceCount = n;
    const e = new THREE.ShaderMaterial({
      uniforms: { uTime: U.uTime, uLook: this.look, uTint: this.tint },
      vertexShader: /* glsl */`attribute vec4 iAt, iOut; uniform vec4 uLook[${MAX_GATES}], uTint[${MAX_GATES}]; uniform float uTime; varying vec2 vQ; flat varying vec4 vE; flat varying vec3 vC;
        float h1(float n){ return fract(sin(n * 91.7) * 4375.5); }
        void main(){
          int g = int(iAt.w + 0.5); vec4 L = uLook[g]; float up = clamp(L.x - iOut.z, 0.0, 1.0), s = iOut.w * 17.0, t = uTime;
          /* a blink every few seconds, now and then a double one */ float per = 2.6 + 2.3 * h1(s), q = mod(t + s, per), n = floor((t + s) / per), bl = 1.0 - smoothstep(0.0, 0.07, q) * 1.0; bl = max(1.0 - smoothstep(0.05, 0.08, abs(q - 0.09)), h1(n + s) > 0.7 ? 1.0 - smoothstep(0.05, 0.08, abs(q - 0.36)) : 0.0);
          float look = floor((t + s * 3.0) / 1.7); vE = vec4(up * (1.0 - bl), L.w, (h1(look + s) - 0.5) * 0.22, s); vC = uTint[g].rgb; vQ = position.xy;
          vec3 c = iAt.xyz + vec3(iOut.x, 0.0, iOut.y) * L.y; c.y += 0.035 * sin(t * 1.3 + s); float sz = L.z * (0.86 + 0.28 * h1(s + 2.0)) * (up > 0.0 ? 1.0 : 0.0);
          vec4 v = viewMatrix * vec4(c, 1.0); v.xy += position.xy * vec2(sz, sz); gl_Position = projectionMatrix * v; }`,
      fragmentShader: /* glsl */`varying vec2 vQ; flat varying vec4 vE; flat varying vec3 vC;
        void main(){
          float open = vE.x; if (open < 0.04) discard; vec2 p = vQ; float k = vE.y, d; p.x = abs(p.x) - 0.42; vec2 o = p; float side = sign(vQ.x);
          if (k < 0.5) { /* round and curious */ d = length(p / vec2(0.30, 0.34 * open)) - 1.0; }
          else if (k < 1.5) { /* slanted and cross */ float r = length(p / vec2(0.34, 0.27 * open)) - 1.0; d = max(r, (p.y + p.x * -0.55 - 0.10) * 4.0); }
          else if (k < 2.5) { /* a cluster of eight */ d = length((p - vec2(-0.12, -0.04)) / vec2(0.21, 0.23 * open)) - 1.0; d = min(d, length((p - vec2(0.24, 0.08)) / vec2(0.13, 0.14 * open)) - 1.0); d = min(d, length((p - vec2(0.02, 0.32)) / vec2(0.09, 0.09 * open)) - 1.0); d = min(d, length((p - vec2(0.38, 0.30)) / vec2(0.07, 0.07 * open)) - 1.0); }
          else { /* small beads */ d = length(p / vec2(0.17, 0.19 * open)) - 1.0; }
          float w = fwidth(d); if (d > w) discard; vec3 c = vC * 1.5; vec2 pu = o - vec2(vE.z * side * side, -0.02); if (k < 1.5) { float pp = length(pu / vec2(k < 0.5 ? 0.11 : 0.06, 0.22 * open)) - 1.0; c = mix(c, vC * 0.10, 1.0 - smoothstep(-fwidth(pp), fwidth(pp), pp)); }
          vec2 hl = vec2(vQ.x - side * 0.42, vQ.y) - vec2(-0.09, 0.12 * open); float hh = length(hl) - 0.055; if (k < 1.5) c = mix(c, vec3(2.0), 1.0 - smoothstep(-fwidth(hh), fwidth(hh), hh)); c = mix(vC * 0.45, c, 1.0 - smoothstep(-0.30 - w, -0.30 + w, d));
          gl_FragColor = vec4(c, 1.0); }`,
    }); e.userData.ink = 0;
    this.eyes = new THREE.Mesh(q, e); this.eyes.frustumCulled = false; this.eyes.name = 'gates:eyes'; this.eyes.visible = false;
  }
  dispose(): void { for (const m of [this.mesh, this.eyes]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }
}
