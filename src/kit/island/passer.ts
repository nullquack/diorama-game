/**
 * Something passes by: one slow traveller far behind the island and below it, one mesh, one draw call, moved by the graphics card alone. It never crosses the land (what flies over an island is a monster or yours), throws no shadow and is not there on low quality.
 *   const p = new Passer('whale', hx, hz); scene.add(p.mesh); … p.dispose();        buildIsland does it for the islands in PASSES; most others have built their own traveller (levels/*, swarm/stages/*)
 * World: docs/round4/world.md 3.3 and 4.1.
 */
import * as THREE from 'three';
import { LAYER } from '@/render/shared';
import { HANG_FRAG, hangUniforms } from './hang';

export type PasserKind = 'whale' | 'firedrake';
/** who passes where nobody else has been built for it */
export const PASSES: Partial<Record<string, PasserKind>> = { cove: 'whale', forge: 'firedrake' };
type P3 = [number, number, number];
/** [z along the body, half width, height over and under the axis, the axis itself] */
type Ring = [number, number, number, number, number];
const WHALE: Ring[] = [[6.9, 0.2, 0.15, 0.2, -0.3], [6.5, 1.0, 0.55, 0.8, -0.3], [5.4, 1.55, 1.0, 1.3, -0.25], [3.6, 1.9, 1.35, 1.6, -0.1], [1.6, 1.9, 1.45, 1.6, 0], [-0.6, 1.55, 1.3, 1.25, 0.1], [-2.8, 1.05, 0.95, 0.8, 0.22], [-4.8, 0.55, 0.6, 0.45, 0.35], [-6.4, 0.22, 0.32, 0.25, 0.45]];
const DRAKE: Ring[] = [[3.5, 0.06, 0.08, 0.06, 0.34], [3.1, 0.24, 0.20, 0.16, 0.38], [2.6, 0.32, 0.30, 0.24, 0.44], [2.1, 0.20, 0.24, 0.20, 0.38], [1.3, 0.24, 0.26, 0.24, 0.14], [0.5, 0.52, 0.44, 0.48, 0], [-0.5, 0.48, 0.42, 0.46, 0], [-1.4, 0.28, 0.28, 0.28, 0.02], [-2.6, 0.15, 0.17, 0.15, 0.06], [-4.0, 0.07, 0.09, 0.07, 0.05], [-5.2, 0.02, 0.02, 0.02, 0.05]];

export class Passer {
  readonly mesh: THREE.Mesh; readonly tris: number;
  constructor(kind: PasserKind, hx: number, hz: number) {
    const pos: number[] = [], col: number[] = [], how: number[] = [], idx: number[] = [], whale = kind === 'whale';
    /** how: x = how far out on a wing or fin, y = glow, z = 1 a puff of its breath or a spark of its tail, w = which one */
    const v = (p: P3, c: string, fin = 0, glow = 0, loose = 0, n = 0): number => { const q = new THREE.Color(c); pos.push(...p); col.push(q.r, q.g, q.b); how.push(fin, glow, loose, n); return pos.length / 3 - 1; };
    const tri = (a: number, b: number, c: number): void => { idx.push(a, b, c); };
    const B = whale ? WHALE : DRAKE, N = whale ? 14 : 9, back = whale ? '#2f5fae' : '#4a2438', side = whale ? '#4a86cc' : '#7c3446', belly = whale ? '#eaf2f6' : '#ff9a48';
    const rows = B.map(([z, w, up, lo, y]) => Array.from({ length: N }, (_, i) => { const a = (i / N) * Math.PI * 2, s = Math.sin(a), q = Math.cos(a); return v([s * w, y + (q > 0 ? q * up : q * lo), z], q < -0.3 ? belly : q > 0.45 ? back : side, 0, !whale && q < -0.3 ? 0.5 : 0); }));
    for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i < N; i++) { const k = (i + 1) % N; tri(rows[r][i], rows[r + 1][i], rows[r][k]); tri(rows[r][k], rows[r + 1][i], rows[r + 1][k]); }
    /** a flat blade: front edge and back edge from the root to the tip */
    const blade = (fore: P3[], aft: P3[], c: string, c1: string, span: number, glow = 0): void => { const q = fore.map((f, i) => { const u = i / (fore.length - 1); return [v(f, c, u * span, 0), v(aft[i], c1, u * span, glow)]; }); for (let i = 0; i + 1 < q.length; i++) { tri(q[i][0], q[i][1], q[i + 1][0]); tri(q[i + 1][0], q[i][1], q[i + 1][1]); } };
    /** a small round thing of eight faces */
    const ball = (p: P3, r: number, c: string, glow: number, loose: number, n: number): void => { const a = ([[r, 0, 0], [-r, 0, 0], [0, r, 0], [0, -r, 0], [0, 0, r], [0, 0, -r]] as P3[]).map((q) => v([p[0] + q[0], p[1] + q[1], p[2] + q[2]], c, 0, glow, loose, n)); for (const [x, y, z] of [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5]]) tri(a[x], a[y], a[z]); };
    for (const s of [-1, 1]) {
      if (whale) {
        blade([[s * 1.5, -0.8, 3.6], [s * 2.9, -1.3, 2.9], [s * 4.3, -1.5, 1.5], [s * 5.2, -1.5, -0.1]], [[s * 1.5, -0.9, 1.9], [s * 2.7, -1.4, 1.2], [s * 3.9, -1.6, 0.3], [s * 5.2, -1.5, -0.2]], '#3a6cb8', '#dfeaf2', 1);
        blade([[0, 0.5, -5.8], [s * 1.2, 0.56, -6.4], [s * 2.3, 0.64, -7.3], [s * 3.1, 0.7, -8.4]], [[0, 0.5, -7.0], [s * 1.0, 0.56, -7.8], [s * 2.1, 0.64, -8.3], [s * 3.1, 0.7, -8.5]], '#3a6cb8', '#7fb0dc', 0);
        ball([s * 1.42, -0.15, 5.3], 0.15, '#101a38', 0, 0, 0); for (let i = 0; i < 6; i++) ball([s * (1.84 - 0.22 * Math.abs(i - 1.2)), 0.42, 3.6 - i * 1.25], 0.15, '#9ff2ff', 1, 0, 0);
      } else {
        blade([[s * 0.35, 0.28, 0.9], [s * 1.5, 0.62, 1.5], [s * 2.9, 0.66, 1.1], [s * 4.5, 0.34, -0.3]], [[s * 0.35, 0.22, -0.9], [s * 1.5, 0.42, -0.9], [s * 2.8, 0.42, -0.9], [s * 4.5, 0.34, -0.4]], '#5a2840', '#ff8a3c', 1, 0.7);
        blade([[s * 0.16, 0.62, 2.7], [s * 0.30, 0.92, 2.1]], [[s * 0.16, 0.56, 2.45], [s * 0.30, 0.92, 2.05]], '#f0d0a0', '#f0d0a0', 0); ball([s * 0.24, 0.52, 2.95], 0.07, '#ffe27a', 1, 0, 0);
        blade([[0, 0.05, -4.6], [s * 0.55, 0.05, -5.3]], [[0, 0.05, -6.0], [s * 0.5, 0.05, -5.5]], '#ff8a3c', '#ffc25a', 0, 0.9);
      }
    }
    if (whale) for (let i = 0; i < 9; i++) ball([0, 1.2, 3.9], 0.36 + 0.10 * (i % 3), '#f6fbff', 0.25, 1, i); else for (let i = 0; i < 16; i++) ball([0, 0.05, -5.6], 0.085, i % 3 ? '#ff9a3c' : '#ffe08a', 1, 1, i);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aHow', new THREE.Float32BufferAttribute(how, 4)); g.setIndex(idx); g.computeVertexNormals(); this.tris = idx.length / 3;
    const m = new THREE.ShaderMaterial({ name: 'passer', side: THREE.DoubleSide, toneMapped: false, defines: whale ? { WHALE: 1 } : {}, uniforms: hangUniforms({ uWay: { value: new THREE.Vector4(hx + 20, whale ? -11 : -9, -(hz + 30), 17) } }),
      vertexShader: /* glsl */`uniform float uTime; uniform vec4 uWay; attribute vec3 color; attribute vec4 aHow; varying vec3 vN, vW, vC; varying vec2 vG;
        vec3 way(float a){ return vec3(uWay.x*sin(a), uWay.y + 2.2*sin(a*2. + 1.), uWay.z + uWay.w*cos(a)); }
        void main(){ vec3 p = position; float size = 1.; vG = aHow.yz;
          #ifdef WHALE
            float a = uTime*.050 + .9, w = uTime*.9, t = clamp((2.5 - p.z)/10., 0., 1.); p.y += sin(w - t*2.)*t*t*1.5 + aHow.x*aHow.x*1.2*sin(w*.8 + .6);
            if (aHow.z > .5) { /* it breathes out once a round, when it is at its nearest */ float q = (mod(a + .5, 6.2832) - .5)/.16, u = clamp(q*1.25 - aHow.w*.07, 0., 1.), e = aHow.w*2.4; size = smoothstep(0., .15, u)*(1. - smoothstep(.45, 1., u))*(1. + 2.4*u); p = (p - vec3(0., 1.2, 3.9))*size + vec3(sin(e)*u*(.4 + .14*aHow.w), 1.2 + (2.2 + .34*aHow.w)*sqrt(u), 3.9 - u*1.6 + cos(e)*u*.5); }
          #else
            float a = uTime*.064 + .4, w = uTime*3.4, t = clamp((1. - p.z)/6., 0., 1.); p.y += sin(w)*.16 + aHow.x*(1.7*sin(w - aHow.x*.9) + .2); p.x *= 1. - .10*aHow.x*(1. + sin(w - aHow.x*.9)); p.x += sin(uTime*1.3 - t*2.6)*t*t*.9; p.y += sin(uTime*.9 - t*2.)*t*.35;
            if (aHow.z > .5) { float u = fract(uTime*.35 + aHow.w*.618); p += vec3(sin(aHow.w*3.1 + u*4.), 1.1*sin(aHow.w*5.3 + u*3.) - u*.9, -u*(9. + mod(aHow.w, 5.)))*vec3(.5*u + .1, .5, 1.); vG.x = 1. - u; size = 1. - u; p += (position - vec3(0., .05, -5.6))*(size - 1.); }
          #endif
          vec3 c = way(a), f = normalize(way(a + .01) - c), r = normalize(cross(vec3(0., 1., 0.), f)), u2 = cross(f, r); mat3 M = mat3(r, u2, f); vW = c + M*p; vN = M*normal; vC = color; gl_Position = projectionMatrix*viewMatrix*vec4(vW, 1.); }`,
      fragmentShader: /* glsl */`${HANG_FRAG} varying vec3 vN, vW, vC; varying vec2 vG;
        void main(){ vec3 n = normalize(vN), V = normalize(uCamPos - vW); if (dot(n, V) < 0.) n = -n; float lit; vec3 c = hangPaint(vC, n, vW, 1., lit); c += vC*vG.x*(.45 + .9*uNight); gl_FragColor = vec4(max(hangFar(c, vW), vec3(0.)), vG.y > .5 ? 1. : celInk(.3*(1. - pkHaze(distance(vW, uCamPos))), (viewMatrix*vec4(n, 0.)).xyz)); }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.name = `passer ${kind}`; this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.mesh.userData.noFit = this.mesh.userData.noContact = true; this.mesh.layers.set(LAYER.OPAQUE);
  }
  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
