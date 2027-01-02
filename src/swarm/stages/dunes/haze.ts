/**
 * Everything in the desert that one can see through, in one shader: the veil that leaves the crests (sand.ts), the walls that walk (walls.ts) and the pool (pool.ts). One program for the three, for a program is what a card waits for; `uKind` says which it is.
 *   const m = haze(KIND.VEIL, { uPow: … })
 */
import * as THREE from 'three';
import { CEL_GLSL, CEL_UNIFORMS } from '@/render/cel';
import { U } from '@/render/shared';
import { SUN_SHADOW_GLSL, SUN_SHADOW_UNIFORMS } from '@/render/sunshadow';
import { noiseTex } from '@/kit/terrain/bank';
import { REPOSE, WIND } from './land';

export const KIND = { VEIL: 0, WALL: 1, POOL: 2 } as const; /** sand walls at most at once */ export const MAX_WALLS = 3;
const ink = (hex: string): string => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };
const VEIL_V = /* glsl */`void veilV(){ vS = aS; float u = aS.x, L = (1.5 + 0.5*aS.z)*(0.75 + 0.9*uPow); vec3 p = position; p.xz += uDir*u*L; float fl = sin(uTime*2.3 + aS.y*0.9)*0.5 + sin(uTime*3.7 + aS.y*2.1)*0.3; p.y += 0.02 + (0.36 + 0.55*uPow)*sqrt(u) + fl*0.10*u - ${REPOSE.toFixed(2)}*0.55*L*u*u; vP = p; gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.0); }`, VEIL_F = /* glsl */`void veilF(){ float u = vS.x, sp = uTime*0.6; float a = texture2D(tN, vec2(u*0.10 - sp*0.42, vS.y*0.020 + 0.1)).r, b = texture2D(tN, vec2(u*0.24 - sp*0.9, vS.y*0.075)).g;
          float g = (a*0.75 + b*0.45)*(1.0 - 0.45*u) + 0.30*uPow*vS.w, e = fwidth(g)*0.7 + 0.004; float k = 0.5*smoothstep(0.66 - e, 0.66 + e, g) + 0.5*smoothstep(0.76 - e, 0.76 + e, g); k *= smoothstep(0.0, 0.03, u)*smoothstep(1.0, 0.75, u)*vS.w*(0.30 + 0.45*uPow);
          if (k < 0.004) discard; gl_FragColor = vec4(celLight(vec3(0.95, 0.80, 0.60), vec3(0.0, 1.0, 0.0), sunShadow(vP + vec3(0.0, 0.12, 0.0)))*k, k); }`;
// uA: middle of the front x, y, z and heading; uB: half width, height 0..1, fade 0..1
const WALL_V = /* glsl */`void wallV(){ int w = int(aW + 0.5); vec4 A = uA[w], B = uB[w]; float k = aP.z, rise = fract(aP.w + uTime*0.34*(0.7 + 0.6*k)); vec2 f = vec2(sin(A.w), cos(A.w)), s = vec2(f.y, -f.x);
          if (k < 0.0) { vec2 g = A.xz + s*position.x*B.x*1.12 + f*(position.y*6.5 - 4.6); vec4 v = viewMatrix*vec4(g.x, A.y + 0.32, g.y, 1.0); vQ = position.xy; vD = vec4(0.0, 0.0, -1.0, 0.0); vZ = -v.z; vA = B.z*B.y; vH = 0.0; vR = vec3(0.0, 1.0, 0.0); gl_Position = vA < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix*v; return; }
          if (k > 1.5) { // a hand: it comes up behind the crest, hangs over it, and grabs
            float s0 = fract(k), t = fract(aP.w + uTime*(0.26 + 0.10*s0)), up = smoothstep(0.0, 0.28, t)*smoothstep(1.0, 0.86, t), grab = smoothstep(0.34, 0.62, t), bw = 1.0 - aP.x*aP.x; vec2 c = A.xz + s*(aP.x*B.x + 0.5*sin(uTime*0.9 + s0*9.0)) + f*(-0.4 + 2.2*grab - 1.0*(1.0 - bw)); float R2 = (1.9 + 0.7*s0)*(0.35 + 0.65*B.y); vec4 mv = viewMatrix*vec4(c.x, A.y + (3.1*(0.5 + 0.5*bw) + 1.5*up - 0.9*grab)*B.y, c.y, 1.0); vec2 q = position.xy; float ro = (s0 - 0.5)*0.7 + 0.18*sin(uTime*1.7 + s0*20.0) - aP.x*0.25; mv.xy += mat2(cos(ro), sin(ro), -sin(ro), cos(ro))*q*R2*vec2(1.0, 1.0 - 0.22*grab); vQ = q; vD = vec4(s0 < 0.5 ? 1.0 : -1.0, grab, 2.0 + s0, up); vZ = -mv.z; vA = B.z*up; vH = 0.8; vR = vec3(0.0, 1.0, 0.0); gl_Position = vA < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix*mv; return; }
          float bow = 1.0 - aP.x*aP.x, lag = aP.y*3.2 + 1.6*(1.0 - bow) + 0.7*sin(aP.x*7.0 + uTime*1.3); vec2 c = A.xz - f*lag + s*(aP.x*B.x + 0.4*sin(uTime*1.1 + k*20.0)); float h = 0.4 + (aP.y*4.0 + rise*1.5)*B.y*(0.40 + 0.60*bow); vH = clamp((aP.y*4.0 + rise*1.5)/5.0, 0.0, 1.0); float r = (1.35 + 1.35*k + 0.8*rise)*(0.4 + 0.6*B.y)*smoothstep(0.0, 0.25, rise)*smoothstep(1.0, 0.72, rise);
          vec4 mv = viewMatrix*vec4(c.x, A.y + h, c.y, 1.0); float ro = k*6.28 + uTime*(k - 0.5)*1.6; vec2 q = position.xy; mv.xy += q*r; vR = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0])*q.x + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1])*q.y; vQ = q; vD = vec4(cos(ro), sin(ro), k, rise); vZ = -mv.z; vA = B.z; gl_Position = vA < 0.004 || r < 0.02 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix*mv; }`;
const WALL_F = /* glsl */`float hCap(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 q = p - a, l = b - a; float t = clamp(dot(q, l)/dot(l, l), 0.0, 1.0); return length(q - l*t) - mix(ra, rb, t); }
        float hMin(float a, float b, float k){ float h = max(k - abs(a - b), 0.0)/k; return min(a, b) - h*h*k*0.25; }
        float hHand(vec2 p, float gr){ float d = 9.0; for (int i = 0; i < 4; i++) { float u = (float(i) - 1.5)/1.5; vec2 a0 = vec2(u*0.28, 0.08 - 0.05*u*u), a1 = a0 + vec2(u*0.17, 0.33 - 0.08*u*u), a2 = a1 + mix(vec2(u*0.10, 0.31 - 0.08*abs(u)), vec2(-u*0.06, -0.12), gr); d = min(d, hMin(hCap(p, a0, a1, 0.135, 0.108), hCap(p, a1, a2, 0.112, 0.050), 0.03)); }
          d = min(d, hMin(hCap(p, vec2(0.26, -0.24), vec2(0.58, 0.00), 0.16, 0.115), hCap(p, vec2(0.58, 0.00), mix(vec2(0.70, 0.27), vec2(0.46, 0.20), gr), 0.112, 0.055), 0.04)); d = hMin(d, length((p - vec2(0.0, -0.12))*vec2(1.0, 0.95)) - 0.37, 0.09); return hMin(d, hCap(p, vec2(0.0, -0.3), vec2(0.0, -1.0), 0.20, 0.34), 0.14); }
        void wallF(){ // at night the sand keeps the warmth of the day, and what woke it runs through it in thin seams of gold
          vec3 warm = mix(vec3(1.0), vec3(1.16, 0.84, 0.62), uNight), gold = vec3(1.9, 1.02, 0.28);
          if (vD.z < 0.0) { // its shadow, and the long strokes it leaves in the sand
            float g = texture2D(tN, vec2(vQ.x*0.9, vQ.y*0.09 + uTime*0.02)).r, u = abs(vQ.x) + (g - 0.5)*0.22, w = fwidth(g) + 0.01, body = smoothstep(0.98, 0.90, u)*smoothstep(0.94, 0.80, vQ.y + (g - 0.5)*0.3), under = body*smoothstep(0.10, 0.22, vQ.y + (g - 0.5)*0.4), tail = body*smoothstep(0.50 - w, 0.50 + w, g + 0.20*vQ.y - 0.06)*smoothstep(-1.0, -0.3, vQ.y);
            float a = vA*max(under*0.52, tail*0.55); if (a < 0.004) discard; gl_FragColor = vec4(celLight(vec3(0.34, 0.20, 0.24), vec3(0.0, 1.0, 0.0), 0.35)*a, a); return; }
          if (vD.z > 1.5) { // fingers, thumb, palm and a wrist that runs into the wall
            vec2 p = vec2(vQ.x*vD.x, vQ.y), q; float gr = vD.y, n = texture2D(tN, vQ*0.16 + vD.z*3.0 + vec2(0.0, uTime*0.06)).r, h0 = hHand(p, gr), d = h0 + (n - 0.5)*0.07, e = fwidth(d)*0.8 + 0.004, a = smoothstep(e, -e, d)*smoothstep(-0.98, -0.50, vQ.y + (n - 0.5)*0.5)*vA; if (a < 0.01) discard;
            // round like something one could hold: light from above and the left, a flat middle, the far side in shade
            float flat_ = smoothstep(0.02, 0.17, -h0), lt = mix((hHand(p + vec2(-0.5*vD.x, 0.85)*0.04, gr) - h0)*25.0, 0.10 + 0.5*p.y, flat_) + (n - 0.5)*0.5, el = fwidth(lt)*0.6 + 0.03;
            vec3 c = mix(vec3(0.56, 0.32, 0.27), vec3(0.94, 0.66, 0.41), smoothstep(-0.22 - el, -0.22 + el, lt)); c = mix(c, vec3(1.14, 0.93, 0.62), smoothstep(0.52 - el, 0.52 + el, lt)); c = mix(vec3(0.34, 0.17, 0.19), c, smoothstep(-0.010 - e, -0.034 - e, d)); c = celLight(c*warm, normalize(vec3(0.2, 0.9, 0.4)), 1.0);
            // what is written in the palm: a spiral that turns, and burns when the hand closes
            q = p - vec2(0.02, -0.13); float ra = length(q), w = abs(fract(ra/0.105 - atan(q.y, q.x)/6.28318 + uTime*0.45) - 0.5)*0.105, on = smoothstep(0.027 + e, 0.027 - e, w)*smoothstep(0.27 + e, 0.25 - e, ra)*smoothstep(-0.02, 0.03, ra); c = mix(c, c*vec3(0.52, 0.27, 0.22), on*(1.0 - 0.85*uNight)); c += gold*on*(0.08 + 0.82*uNight)*(0.45 + 0.75*gr);
            gl_FragColor = vec4(c*a, a); return; }
          float d = length(vQ); if (d > 1.0) discard; vec2 p = mat2(vD.x, vD.y, -vD.y, vD.x)*vQ; float n = texture2D(tN, p*0.11 + vD.z*7.0).r, n2 = texture2D(tN, p*0.30 + vD.z*3.0).g, q = d + (n - 0.5)*0.50 + (n2 - 0.5)*0.22, e = fwidth(q)*0.8 + 0.004;
          float a = smoothstep(0.74 + e, 0.74 - e, q)*vA*0.97*softK(vZ, 0.5); if (a < 0.004) discard; float hh = vH + 0.30*vR.y + (n - 0.5)*0.35, eh = fwidth(hh) + 0.02;
          // three flat tones from foot to crest, so that it is a wall and not a heap of stones; a thin dark line where one billow stands in front of the next
          vec3 c = mix(vec3(0.58, 0.36, 0.27), vec3(0.92, 0.66, 0.40), smoothstep(0.20 - eh, 0.20 + eh, hh)); c = mix(c, vec3(1.12, 0.94, 0.64), smoothstep(0.56 - eh, 0.66 + eh, hh)); c *= mix(vec3(0.70, 0.60, 0.66), vec3(1.0), smoothstep(0.735, 0.68 - e, q));
          vec3 N = normalize(vec3(0.0, 1.0, 0.25) + vR*0.45 + vec3((n - 0.5)*0.4, 0.0, 0.0)); c = celLight(c*warm, N, 1.0);
          // seams that climb with the sand
          float v = texture2D(tN, vec2(vQ.x*0.10 + vD.z*5.0, vQ.y*0.16 - uTime*0.07)).r, seam = smoothstep(1.5, 0.5, abs(v - 0.50)/max(fwidth(v), 0.0022))*smoothstep(0.68, 0.45, q)*smoothstep(0.75, 0.35, hh)*smoothstep(0.40, 0.60, n2 + 0.06); c += gold*seam*(0.10 + 0.62*uNight); gl_FragColor = vec4(c*a, a); }`;
/** a pool so still that the stars have moved in: flat tones by depth, sky in lens-shaped patches, a thin line where it ends, and now and then a ring that nobody has made */
const POOL_V = /* glsl */`void poolV(){ vP = position; vH = aW; vec4 v = viewMatrix*vec4(position, 1.0); vZ = -v.z; gl_Position = projectionMatrix*v; }`;
const POOL_F = /* glsl */`
  float ph1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }
  float poolRing(vec2 p, vec2 c, float every, float from){ float k = fract(uTime/every + from), r = length(p - c), w = 0.035 + 0.05*k; return (smoothstep(w, w*0.4, abs(r - k*3.4)) + 0.6*smoothstep(w, w*0.4, abs(r - k*2.5)))*smoothstep(0.0, 0.08, k)*smoothstep(1.0, 0.45, k); }
  void poolF(){ float h = vH; if (h < 0.003) discard; vec2 p = vP.xz, suv = gl_FragCoord.xy/uRes; float px = length(fwidth(p))*0.7;
    float n1 = texture2D(tN, p*0.045 + uTime*vec2(0.006, 0.004)).r, n2 = texture2D(tN, p*0.11 - uTime*vec2(0.009, 0.006)).g, w = (n1 - 0.5)*0.9 + (n2 - 0.5)*0.35;
    vec3 bed = min(texture2D(tOpaque, suv + vec2(n1 - 0.5, n2 - 0.5)*0.014*smoothstep(0.0, 0.5, h)).rgb, vec3(6.0)); float d = h*(1.0 + w*0.7), e = max(px*0.3, 0.025);
    vec3 c = mix(${ink('#b4f4de')}, ${ink('#52dac8')}, smoothstep(0.26 - e, 0.26 + e, d)); c = mix(c, ${ink('#1caebc')}, smoothstep(0.80 - e, 0.80 + e, d)); c = mix(c, ${ink('#1383a2')}, smoothstep(1.60 - e, 1.60 + e, d)); vec3 flat_ = c;
    c = celLight(c, vec3(0.0, 1.0, 0.0), sunShadow(vP)); c = mix(bed*mix(vec3(1.0), flat_*1.5, 0.55), c, mix(0.40, 0.94, smoothstep(0.0, 1.0, d))) + flat_*0.05*uNight;
    vec3 V = normalize(cameraPosition - vP); float q = texture2D(tN, vec2(p.x*0.050 + n2*0.05 + uTime*0.003, p.y*0.16 - uTime*0.005)).r, f = fwidth(q) + 0.008, deep = smoothstep(0.15, 0.6, h); c = mix(c, uSkyMid*0.62, smoothstep(0.55 - f, 0.55 + f, q)*(0.16 + 0.6*pow(1.0 - V.y, 2.0))*deep);
    // the moon (or the last of the sun), broken into leaves
    { vec3 N = normalize(vec3((n1 - 0.5)*0.34, 1.0, (n2 - 0.5)*0.34)); float s = dot(reflect(-V, N), uCelDir), sw = fwidth(s) + 0.002; c += uCelGlint*0.55*smoothstep(0.962 - sw, 0.962 + sw, s)*deep; }
    // stars that live down there: four points each, they open and close
    { vec2 g = p/1.5, id = floor(g); float r0 = ph1(id), r1 = ph1(id + 7.3), tw = sin(uTime*(0.35 + 0.4*r1) + r0*40.0); if (r0 > 0.45) { vec2 o = abs(p - (id + 0.25 + 0.5*vec2(r1, ph1(id + 3.1)))*1.5); float R = (0.10 + 0.16*r1)*max(tw, 0.0); if (R > px*1.2) c += mix(vec3(0.75, 0.95, 1.3), vec3(1.4, 1.15, 0.7), step(0.75, r1))*1.3*uNight*deep*smoothstep(1.0 + px/R, 1.0 - px/R, sqrt(o.x/R) + sqrt(o.y/R)); } }
    float ring = max(max(poolRing(p, vec2(-37.5, 27.5), 9.0, 0.1), poolRing(p, vec2(-30.0, 32.0), 11.0, 0.55)), poolRing(p, vec2(-34.5, 35.0), 13.0, 0.8))*deep;
    // where it ends: one thin line that breathes, and a broken one a hand further out
    float l0 = smoothstep(0.055 + e*0.3, 0.035, h + 0.012*sin(uTime*0.9 + n1*20.0)), l1 = smoothstep(0.022 + e*0.4, 0.010, abs(h - 0.19 - 0.05*sin(uTime*0.7 + n1*14.0)))*smoothstep(0.48, 0.56, n2); c = mix(c, celLight(vec3(0.93, 1.0, 0.97), vec3(0.0, 1.0, 0.0), 0.8), max(max(l0*0.85, l1*0.7), ring*0.45));
    float a = smoothstep(0.003, 0.018, h); gl_FragColor = vec4(c*a, a); }`;
const VERT = (): string => /* glsl */`attribute vec4 aS, aP; attribute float aW; uniform vec4 uA[${MAX_WALLS}], uB[${MAX_WALLS}]; uniform float uKind, uTime, uPow; uniform vec2 uDir; varying vec4 vS, vD; varying vec3 vP, vR; varying vec2 vQ; varying float vZ, vA, vH;
  ${VEIL_V} ${WALL_V} ${POOL_V}
  void main(){ vS = vD = vec4(0.0); vP = vR = vec3(0.0); vQ = vec2(0.0); vZ = vA = vH = 0.0; if (uKind < 0.5) veilV(); else if (uKind < 1.5) wallV(); else poolV(); }`;
const FRAG = (): string => /* glsl */`uniform float uKind, uPow, uNight; uniform vec3 uSkyMid; uniform sampler2D tN, tOpaque; varying vec4 vS, vD; varying vec3 vP, vR; varying vec2 vQ; varying float vZ, vA, vH; ${SUN_SHADOW_GLSL}
  uniform sampler2D tDepth; uniform vec2 uRes, uNF; float eyeZ(float d){ float z = d*2.0 - 1.0; return 2.0*uNF.x*uNF.y/(uNF.y + uNF.x - z*(uNF.y - uNF.x)); } float softK(float vz, float r){ return clamp((eyeZ(texture2D(tDepth, gl_FragCoord.xy/uRes).r) - vz)/r, 0.0, 1.0); } ${CEL_GLSL}
  ${VEIL_F} ${WALL_F} ${POOL_F}
  void main(){ if (uKind < 0.5) veilF(); else if (uKind < 1.5) wallF(); else poolF(); }`;
export function haze(kind: number, uniforms: Record<string, THREE.IUniform> = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ name: 'dunes-haze', transparent: true, depthWrite: false, side: THREE.DoubleSide, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: VERT(), fragmentShader: FRAG(),
    uniforms: { ...SUN_SHADOW_UNIFORMS, ...CEL_UNIFORMS, uKind: { value: kind }, uPow: { value: 0.5 }, uDir: { value: new THREE.Vector2(...WIND) }, tN: { value: noiseTex() }, tDepth: U.tOpaqueDepth, tOpaque: U.tOpaque, uRes: U.uResolution, uNF: U.uCamNearFar, uNight: U.uNight, uSkyMid: U.uSkyMid, uA: { value: Array.from({ length: MAX_WALLS }, () => new THREE.Vector4()) }, uB: { value: Array.from({ length: MAX_WALLS }, () => new THREE.Vector4()) }, ...uniforms } });
}
