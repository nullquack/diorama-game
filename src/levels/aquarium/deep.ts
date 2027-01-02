/**
 * What makes this island wet: a drop of sea, sixty units across, standing on a rock in the sky (its form is in dome.ts). Nobody draws the water itself, only what it does to light, in drawn shapes:
 *   a tile of distances to the lines of a slowly shifting net  →  the net of light on everything the sun reaches in there (a global material patch: one texture read, a line with a sharp edge at any distance)
 *   →  the veil, painted on the far side of the drop: turquoise that grows with the water between you and the thing, and where nothing stands behind it the open sky, seen through glass-green water with the net running over it
 *   →  a handful of broad beams  →  the skin, painted on the near side: from the playing chair only its edge, from outside the sky in a great curved mirror. Seen from below the surface is a window with the real sky in it.
 */
import * as THREE from 'three';
import type { Engine } from '@/render/engine';
import type { AirState } from '@/render/atmo';
import { BLACK_TEX, LAYER, U } from '@/render/shared';
import { CEL_UNIFORMS, EXPOSURE } from '@/render/cel';
import { GLOBAL_PATCHES, type Patch } from '@/render/patch';
import { PAINTED_SKY_GLSL, PAINTED_SKY_UNIFORMS } from '@/render/painted';
import { refreshMaterials } from '@/render/surface';
import { lerp, smooth } from '@/core/math';
import { Rng } from '@/core/rng';
import type { V3 } from '@/kit/geo';
import { DOME, DOME_GLSL, DOME_RAY_GLSL, gauge, onDome, roofY } from './dome';
import { SURFACE_Y } from './land';

const f1 = (n: number): string => n.toFixed(3);
/** the map of quiet places covers this much of the floor */
const HX = 30.05, HZ = 26.05;
/** one tile of the net in units, and how many meshes across it */
const TILE = 15, CELLS = 7;

/** uSeaK: x strength of the net on things, y 1/tile, z the height the net is cast from, w 1 while there is water. */
export const SEA = {
  uSeaK: { value: new THREE.Vector4(1, 1 / TILE, SURFACE_Y, 0) },
  /** colours of the water between things: near the bottom, near the surface, and the brightest shape in it */
  uHazeLo: { value: new THREE.Color() }, uHazeHi: { value: new THREE.Color() }, uBeam: { value: new THREE.Color() },
  /** x density of the veil, y strength of the beams, z how far one sees before it begins, w 1 = seen from the playing chair */
  uHazeK: { value: new THREE.Vector4(0.014, 1, 0, 0) },
  /** the far side of the drop against the sky: top, middle, foot */
  uWall0: { value: new THREE.Color() }, uWall1: { value: new THREE.Color() }, uWall2: { value: new THREE.Color() },
  /** a knock on the bowl: where, and seconds since */
  uKnock: { value: new THREE.Vector4(0, 3, -18, 99) },
  /** small rings where a fish has gone through a skin: where, and seconds since */
  uSplash: { value: [new THREE.Vector4(0, -99, 0, 99), new THREE.Vector4(0, -99, 0, 99)] },
  /** and which way it went: the spray follows it (life.ts) */
  uWay: { value: [new THREE.Vector3(), new THREE.Vector3()] },
  /** x the eye is in the water, y night */
  uEye: { value: new THREE.Vector2(0, 0) },
  /** how wide one pixel is at a distance of one */
  uPx: { value: 0.001 },
};
/** m.r = distance to the nearest line of the net in meshes, m.g = how thick the line wants to be here. netLine: the whole net; netLight: only where the water focuses, a white core in a paler halo. Edges one pixel wide. */
export const NET_GLSL = /* glsl */`
float netLight(vec2 m, float k){ float w = mix(-0.040, 0.080, smoothstep(0.05, 0.95, m.g))*k, a = max(fwidth(m.r)*0.8, 0.012); return 0.62*smoothstep(w + a, w - a, m.r) + 0.38*smoothstep(w*2.1 + a, w*2.1 - a, m.r)*step(0.0, w); }
float netLine(vec2 m, float k){ float w = mix(0.012, 0.105, m.g)*k, a = max(fwidth(m.r)*0.8, 0.012); return smoothstep(w + a, w - a, m.r); }`;
export const reefPatch: Patch = {
  key: 'reef1', uniforms: { uSeaK: SEA.uSeaK }, fragPars: `uniform vec4 uSeaK; ${DOME_GLSL} ${NET_GLSL}`,
  // tCaustics and tWater are free here (no water kit): the net and the map of places where it should keep quiet
  fragLight: /* glsl */`
    vec2 tq_ = (vWPos.xz + uSunDir.xz/max(uSunDir.y, 0.42)*(uSeaK.z - vWPos.y))*uSeaK.y; vec2 tm_ = texture2D(tCaustics, tq_).rg;
    if (uSeaK.w > 0.5 && domeF(vWPos) < 1.0) {
      float calm_ = texture2D(tWater, vWPos.xz*vec2(${(0.5 / HX).toFixed(6)}, ${(0.5 / HZ).toFixed(6)}) + 0.5).r*step(vWPos.y, 6.0);
      float n_ = netLight(tm_, 1.0 - 0.55*calm_)*smoothstep(15.0, 7.0, vWPos.y); reflectedLight.directDiffuse += (diffuseColor.rgb*0.9 + 0.05)*uCelKey*vec3(0.92, 1.05, 1.02)*n_*gLit*uSeaK.x*(1.0 - 0.45*calm_);
    }`,
};

// ---------------------------------------------------------------- the net
class Net {
  readonly rt: THREE.WebGLRenderTarget; private scene = new THREE.Scene(); private cam = new THREE.Camera(); private mat: THREE.ShaderMaterial; private geo = new THREE.PlaneGeometry(2, 2);
  constructor(size: number) {
    this.rt = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, format: THREE.RGFormat, colorSpace: THREE.NoColorSpace, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 4 }); this.rt.texture.name = 'reef-net';
    // every knot of the net goes round its own small ellipse at its own steady pace: nothing ever stops, turns or jumps
    const r = new Rng('aquarium-net'), d = new Float32Array(CELLS * CELLS * 4), e = new Float32Array(CELLS * CELLS * 4); for (let i = 0; i < CELLS * CELLS; i++) { d.set([r.range(0.34, 0.66), r.range(0.34, 0.66), r.range(0.14, 0.27), r.range(0.14, 0.27)], i * 4); e.set([r.next() * 6.2832, r.next() * 6.2832, r.range(0.32, 0.55) * r.sign(), 0], i * 4); }
    const tex = (a: Float32Array): THREE.DataTexture => { const t = new THREE.DataTexture(a, CELLS, CELLS, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };
    this.mat = new THREE.ShaderMaterial({ name: 'reef-net', uniforms: { uTime: U.uTime, tA: { value: tex(d) }, tB: { value: tex(e) } }, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */`precision highp float; varying vec2 vUv; uniform float uTime; uniform highp sampler2D tA, tB; const float N = ${f1(CELLS)};
        vec2 knot(vec2 c){ ivec2 i = ivec2(mod(c, N)); vec4 a = texelFetch(tA, i, 0), b = texelFetch(tB, i, 0); float t = uTime*b.z; return c + a.xy + a.zw*vec2(sin(t + b.x), cos(t*0.83 + b.y)); }
        void main(){
          vec2 q = vUv*6.2831853, p = vUv*N + 0.16*vec2(sin(q.y*2.0 + uTime*0.21) + 0.5*sin(q.x*3.0 - q.y - uTime*0.17), sin(q.x*2.0 - uTime*0.19) + 0.5*sin(q.y*3.0 + q.x + uTime*0.23));
          vec2 c = floor(p), m = vec2(0.0); float best = 9.0;
          for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 k = knot(c + vec2(i, j)) - p; float d = dot(k, k); if (d < best) { best = d; m = k; } }
          float s = 0.0; const float K = 13.0;                                                             // the corners of every mesh are round: the pull of all its edges is summed softly
          for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec2 k = knot(c + vec2(i, j)) - p, e = k - m; float l = dot(e, e); if (l > 1e-4) s += exp(-K*dot(0.5*(m + k), e*inversesqrt(l))); }
          float d = max(0.0, -log(max(s, 1e-6))/K + 0.03);
          float w = 0.5 + 0.28*sin(q.x + 2.0*q.y + uTime*0.13) + 0.22*sin(3.0*q.x - 2.0*q.y - uTime*0.16 + 1.7) + 0.20*sin(-4.0*q.x + 6.0*q.y + uTime*0.11) + 0.16*sin(7.0*q.x + 3.0*q.y - uTime*0.14);   // thick here, nearly gone there
          gl_FragColor = vec4(d, clamp(w, 0.0, 1.0), 0.0, 1.0);
        }` });
    const o = new THREE.Mesh(this.geo, this.mat); o.frustumCulled = false; this.scene.add(o); this.scene.matrixWorldAutoUpdate = false;
  }
  render = (r: THREE.WebGLRenderer): void => { const rt = r.getRenderTarget(), su = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setRenderTarget(this.rt); r.render(this.scene, this.cam); r.shadowMap.autoUpdate = su; r.setRenderTarget(rt); };
  dispose(): void { this.rt.dispose(); this.mat.uniforms.tA.value.dispose(); this.mat.uniforms.tB.value.dispose(); this.mat.dispose(); this.geo.dispose(); }
}

const PREMUL = { transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;
const DEPTH_GLSL = /* glsl */`uniform sampler2D tOpaqueDepth; uniform vec2 uResolution, uCamNearFar;
float sceneZ(){ float d = textureLod(tOpaqueDepth, gl_FragCoord.xy/uResolution, 0.0).r; return uCamNearFar.x*uCamNearFar.y/(uCamNearFar.y - d*(uCamNearFar.y - uCamNearFar.x)); }`;
const DEPTH_U = { tOpaqueDepth: U.tOpaqueDepth, uResolution: U.uResolution, uCamNearFar: U.uCamNearFar };
/** Where a thing goes through a skin: one thin line, as wide at the shallow end as at the steep one. d = how far the thing lies behind the skin along the ray, fd = fwidth(d), taken outside of any branch; px = one pixel out there. Where the depth jumps, at the contour of a coral, nothing is drawn either; where a wall of rock lies along the skin there is no edge to draw, and it draws none. */
const SHORE_GLSL = /* glsl */`float shore(float d, float fd, float px, float w, float wob){ float g = fd/max(px, 1e-4), q = abs(d)/clamp(g, 0.05, 3.5); w *= 0.75 + 0.5*wob; float a = max(1.2*px, 0.02); return smoothstep(w + a, w - a, q)*smoothstep(0.30, 0.85, g)*smoothstep(8.0, 5.0, g); }`;
/** the drop breathes: three slow swells run over it, and a knock sends one ring round the bowl. vSw = how far out the skin stands here */
const SWELL_GLSL = /* glsl */`uniform vec4 uKnock;
float swell(vec3 p){ return 0.15*sin(p.x*0.21 + p.y*0.30 + uTime*0.62) + 0.12*sin(p.z*0.27 - p.y*0.22 - p.x*0.10 + uTime*0.79) + 0.07*sin(p.x*0.52 - p.z*0.44 + p.y*0.5 + uTime*1.25); }
float knock(vec3 p){ float d = distance(p, uKnock.xyz), t = uKnock.w, r = d - 15.0*t; return exp(-r*r*0.10)*exp(-0.55*t)*step(0.0, t); }`;
const SKIN_V = /* glsl */`uniform float uTime; varying vec3 vW; varying vec3 vN; varying float vSw; ${DOME_GLSL} ${SWELL_GLSL}
void main(){ vec3 n = domeN(position), p = position; float s = swell(p), k = knock(p), e = 0.7; vec3 t1 = normalize(cross(n, vec3(0.13, 1.0, 0.07))), t2 = cross(n, t1); vSw = k;
  vN = normalize(n - 1.3*(t1*(swell(p + t1*e) - s) + t2*(swell(p + t2*e) - s))/e - 1.4*(t1*(knock(p + t1*e) - k) + t2*(knock(p + t2*e) - k))/e); p += n*(s + 0.5*k); vW = p; gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.0); }`;
/** the net on the skin itself: round the sides, flat over the top. seam: which side the ends meet on */
const WEB_GLSL = /* glsl */`uniform sampler2D tNet;
vec2 web(vec3 p, float seam, float k){ float a = atan(p.x*${f1(DOME.Z / DOME.X)}, p.z*seam)*${f1((1 / (2 * Math.PI)))}; vec2 s = texture2D(tNet, vec2(a*9.0*k, p.y*0.062*k - uTime*0.006)).rg, t = texture2D(tNet, p.xz*0.045*k + 0.3).rg; return mix(s, t, smoothstep(13.0, 17.5, p.y)); }`;

function skinGeometry(nu: number, nv: number): THREE.BufferGeometry {
  const p: number[] = [], idx: number[] = []; for (let j = 0; j <= nv; j++) { const q = j / nv, e = lerp(-0.95, Math.PI / 2, q); for (let i = 0; i <= nu; i++) p.push(...onDome((i / nu) * Math.PI * 2, e)); }
  const w = nu + 1; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i; if (j < nv - 1) idx.push(a, a + 1, a + w + 1, a, a + w + 1, a + w); else idx.push(a, a + 1, a + w); }
  const c = p.length / 3; p.push(0, onDome(0, -0.95)[1], 0); for (let i = 0; i < nu; i++) idx.push(c, i + 1, i);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); return g;
}

/** The veil. One read of the depth: far things stand in clear layers of turquoise, and where the ray leaves the drop on the other side, the water itself is painted over the sky. */
function veil(geo: THREE.BufferGeometry): THREE.Mesh {
  const m = new THREE.ShaderMaterial({ ...PREMUL, name: 'reef-veil', side: THREE.BackSide, depthTest: false, uniforms: { ...PAINTED_SKY_UNIFORMS, ...SEA, ...DEPTH_U, uTime: U.uTime, uSunDir: U.uSunDir, tNet: U.tCaustics }, vertexShader: SKIN_V,
    fragmentShader: /* glsl */`varying vec3 vW, vN; varying float vSw; uniform vec4 uSeaK, uHazeK; uniform vec3 uHazeLo, uHazeHi, uBeam, uWall0, uWall1, uWall2, uSunDir; uniform vec2 uEye; uniform float uTime, uPx; uniform sampler2D tNoise; ${DEPTH_GLSL} ${SHORE_GLSL} ${PAINTED_SKY_GLSL} ${DOME_GLSL} ${DOME_RAY_GLSL} ${NET_GLSL} ${WEB_GLSL}
      void main(){
        vec3 ro = cameraPosition, rd = vW - ro; float t1 = length(rd); rd /= t1; vec3 fw = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]); float tz = sceneZ()/max(dot(rd, fw), 0.05), t0 = uEye.x > 0.5 ? 0.0 : domeIn(ro, rd, t1), fd = fwidth(t1 - tz);
        if (tz < t1) {                                                             // something stands in the water
          if (tz <= t0 + 0.01) discard; float D = tz - t0, A = 1.0 - exp(-uHazeK.x*max(D - uHazeK.z, 0.0)), y = clamp((ro.y + rd.y*tz)/uSeaK.z, 0.0, 1.0); vec3 c = mix(uHazeLo, uHazeHi, smoothstep(0.0, 0.8, y))*A;
          float foam = shore(t1 - tz, fd, t1*uPx, 0.10, texture2D(tNet, vW.xz*0.16).g)*step(0.3, vW.y); c = mix(c, uBeam*0.95, foam*0.55); gl_FragColor = vec4(c, mix(A, 1.0, foam*0.55)); return;
        }
        vec3 n = normalize(vN); vec2 w1 = web(vW, -1.0, 1.0), w2 = web(vW*1.0 + vec3(0.0, uTime*0.09, 0.0), -1.0, 0.56); float wob = w1.r - 0.3, up = vW.y/${f1(DOME.Y0 + DOME.H)};
        if (uEye.x > 0.5) {                                                        // the eye is under the surface: a window of sky, and round it the mirror
          vec3 nb = normalize(n + 0.07*vec3(w1.g - 0.5, 0.0, 0.3 - w1.r)); float line = netLine(w1, 0.9), s = dot(normalize(rd + 0.06*vec3(w1.g - 0.5, 0.0, 0.3 - w1.r)), uSunDir), b = max(fwidth(s), 0.004), h = up + 0.10*wob, e1 = max(fwidth(h), 0.004), far = 1.0 - exp(-0.040*max(t1 - 4.0, 0.0));
          // three drawn bands of water, deep at the foot, and the sky where one looks out steeply enough: k runs from 0 (only the mirror) to 1 (straight out), and the one turns into the other slowly. Just outside the mirror a soft line of light, where all of the horizon is pressed together
          float co = dot(rd, nb), k = 1.0 - 1.5876*(1.0 - co*co), kk = max(k, 0.0); vec3 rf = 1.26*rd + (sqrt(kk) - 1.26*co)*nb; rf.y = max(rf.y, 0.04);
          vec3 mid = mix(uHazeHi*0.85, uWall1, 0.55), hi_ = mix(uHazeHi*0.9, uWall0, 0.65), deep = mix(uHazeLo*0.95, mid, smoothstep(0.02, 0.40, h)); deep = mix(deep, hi_, smoothstep(0.45 - e1, 0.45 + e1, h)*0.35 + smoothstep(0.70 - e1, 0.70 + e1, h)*0.35 + 0.30*smoothstep(0.40, 0.95, h)); float seen = smoothstep(-0.04, 0.50, k)*step(0.0, co); vec3 c = deep;
          if (seen > 0.0) { vec3 sk = paintedSky(normalize(rf))*vec3(0.70, 0.90, 1.08); c = mix(deep, sk, seen*(1.0 - mix(0.14, 0.82, far*(1.0 - 0.62*smoothstep(0.30, 0.80, up))))); c += uBeam*0.16*exp(-121.0*(k - 0.07)*(k - 0.07))*smoothstep(0.2, 0.6, up); }
          c += uBeam*line*mix(0.05, 0.34, smoothstep(0.35, 0.95, up)); c += uBeam*(0.55*smoothstep(0.955 - b, 0.955 + b, s) + 1.4*smoothstep(0.988 - b, 0.988 + b, s)); gl_FragColor = vec4(c, 1.0); return;
        }
        // from outside: through the whole of the drop, and the sky beyond it
        float D = t1 - t0, A = 1.0 - exp(-0.085*D), y = up + 0.05*wob; vec3 c = mix(uWall2, uWall1, smoothstep(0.02, 0.34, y)); c = mix(c, uWall0, smoothstep(0.36, 1.0, y));
        float l1 = netLine(w1, 1.15), l2 = netLine(w2, 0.85), lit = 0.35 + 0.65*smoothstep(0.15, 0.8, up); c += uBeam*(l1*0.20 + l2*0.10)*lit; A *= mix(0.97, 0.70, smoothstep(0.30, 0.95, up)); A = max(A, 0.5*l1*lit*smoothstep(0.0, 6.0, D));
        float foot = shore(tz - t1, fd, t1*uPx, 0.10, w2.g); c = mix(c, uBeam*0.95, 0.5*foot); gl_FragColor = vec4(c*A, A); }` });
  const o = new THREE.Mesh(geo, m); o.renderOrder = -4; o.layers.set(LAYER.FX); o.frustumCulled = false; o.name = 'reef-veil'; return o;
}

/** The skin, nearer side. In play only the edge of the drop and the ring of a knock are drawn; seen from the side it is a curved mirror: sky, one bank of clouds, two long hard lights, the net where it bends away. */
function skin(geo: THREE.BufferGeometry): THREE.Mesh {
  const m = new THREE.ShaderMaterial({ ...PREMUL, name: 'reef-skin', side: THREE.FrontSide, uniforms: { ...PAINTED_SKY_UNIFORMS, ...SEA, ...DEPTH_U, uTime: U.uTime, uSunDir: U.uSunDir, tNet: U.tCaustics }, vertexShader: SKIN_V,
    fragmentShader: /* glsl */`varying vec3 vW, vN; varying float vSw; uniform vec4 uHazeK, uSplash[2]; uniform vec3 uBeam, uWall0, uWall1, uWall2, uSunDir; uniform vec2 uEye; uniform float uTime, uPx; uniform sampler2D tNoise; ${DEPTH_GLSL} ${SHORE_GLSL} ${PAINTED_SKY_GLSL} ${DOME_GLSL} ${NET_GLSL} ${WEB_GLSL}
      float rings(vec3 p){ float k = 0.0; if (min(uSplash[0].w, uSplash[1].w) > 4.0) return k; for (int i = 0; i < 2; i++) { float d = distance(p, uSplash[i].xyz), t = uSplash[i].w, a = max(fwidth(d), 0.02), f = exp(-1.1*t)*step(t, 4.0); for (int j = 0; j < 3; j++) { float r = 3.2*(t - 0.32*float(j)), w = 0.10*f + 0.015; k = max(k, smoothstep(w + a, w - a, abs(d - r))*step(0.0, r)*min(1.0, f*2.2)); } } return k; }
      void main(){
        vec3 rd = vW - cameraPosition; float L = length(rd); rd /= L; vec3 n = normalize(vN), fw = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]); float q = clamp(1.0 - dot(n, -rd), 0.0, 1.0), play = uHazeK.w, up = vW.y/${f1(DOME.Y0 + DOME.H)}, z = L*dot(rd, fw);
        vec2 w = web(vW, 1.0, 1.0); float f3 = q*q*q, aa = max(fwidth(q), 0.004);
        vec3 c = uWall1; vec4 puff = vec4(0.0); if (play < 0.995) { vec3 r = reflect(rd, n), sky = pkAir(vec3(r.x, abs(r.y), r.z)); puff = pkBank(vec2(atan(r.x, -r.z)*0.4775, (r.y + 0.05)*1.5), 0.0, 0.6667, normalize(vec3(0.5, 0.66, 0.35)), 0.05); c = mix(sky, puff.rgb, puff.a*0.85); c = mix(uWall1, c, smoothstep(-0.25, 0.10, r.y)); }   // nothing of it is seen from the playing chair
        // the mirror comes in two drawn steps, not as a gradient
        float a = 0.05 + 0.15*smoothstep(0.30 - aa, 0.30 + aa, q + 0.10*(w.r - 0.3)) + 0.25*smoothstep(0.58 - aa, 0.58 + aa, q + 0.14*(w.r - 0.3)) + 0.45*smoothstep(0.55, 1.0, q); a += puff.a*0.16*smoothstep(0.05, 0.3, q); a *= (1.0 - play)*(0.14 + 0.86*smoothstep(14.0, 56.0, L));   // from close by one looks into the water, not at the mirror
        float web_ = netLine(w, 0.75)*smoothstep(0.12, 0.6, q)*0.45*(1.0 - 0.8*play);
        // the light on a wet round thing, as one draws it: a long crescent inside the contour on the sun's side, a short one under it, a drop of light behind them
        vec2 m = (viewMatrix*vec4(n, 0.0)).xy; float rr = length(m) + 0.030*(w.g - 0.5), sd = (viewMatrix*vec4(uSunDir, 0.0)).x < 0.0 ? 1.0 : -1.0, an = atan(m.y, -m.x*sd), ra = max(fwidth(rr), 0.002);
        float t = (an - 0.98)/0.50, wd = 0.050*sqrt(max(0.0, 1.0 - t*t)), glint = smoothstep(wd + ra, wd - ra, abs(rr - 0.80))*step(abs(t), 1.0); t = (an - 1.02)/0.24; wd = 0.026*sqrt(max(0.0, 1.0 - t*t)); glint = max(glint, smoothstep(wd + ra, wd - ra, abs(rr - 0.66))*step(abs(t), 1.0)*0.8); t = (an - 2.25)/0.16; wd = 0.030*sqrt(max(0.0, 1.0 - t*t)); glint = max(glint, smoothstep(wd + ra, wd - ra, abs(rr - 0.82))*step(abs(t), 1.0)*0.7); glint *= 1.0 - play;
        float edge = f3*mix(0.35, 0.34, play) + 0.55*smoothstep(0.90 - aa, 0.90 + aa, q), ring = smoothstep(0.35, 0.75, vSw);
        float gap = sceneZ()/max(dot(rd, fw), 0.05) - L, foam = shore(gap, fwidth(gap), L*uPx, 0.10, w.g)*step(0.0, gap)*smoothstep(-1.0, 0.5, vW.y);
        vec3 o = c*a; float A = a; o += uBeam*(web_*0.8 + glint*0.9); A += (web_ + glint)*0.45; vec3 ec = mix(uWall0, uBeam, 0.55); o = mix(o, ec, clamp(edge, 0.0, 1.0)*0.9); A = mix(A, 1.0, clamp(edge, 0.0, 1.0)*0.75); o = mix(o, mix(uWall0, uBeam, 0.72), 0.62*foam); A = mix(A, 1.0, 0.62*foam); o += uBeam*ring*0.55; A += ring*0.25; float rg = rings(vW); o = mix(o, uBeam*1.05, 0.85*rg); A = mix(A, 1.0, 0.85*rg);
        gl_FragColor = vec4(o, min(A, 1.0)); }` });
  const o = new THREE.Mesh(geo, m); o.layers.set(LAYER.FX); o.renderOrder = 6; o.frustumCulled = false; o.name = 'reef-skin'; return o;
}

/** Beams: broad slanted strips that always turn their flat side to the eye. They begin where the sun meets the curve of the water: the whole fan takes the form of the drop. Two tones, a clean edge, gone before they reach the sand. */
function beams(n: number): THREE.Mesh {
  const r = new Rng('aquarium-beams'), g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 1, 1, 1).translate(0, 0.5, 0); g.setIndex(q.index); g.setAttribute('position', q.attributes.position); const at: number[] = [], sh: number[] = [];
  for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, x = (u * 2 - 1) * 25 + r.range(-1.5, 1.5), z = [-15, 2, -20, -7][i % 4] + r.range(-2, 2); at.push(x, z, r.range(1.1, 2.8), roofY(x, z) - 0.1); sh.push(r.next() * 6.2832, r.range(0.12, 0.24), r.range(0.45, 0.7), r.range(-0.2, 0.2)); }
  g.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(at), 4)); g.setAttribute('aSh', new THREE.InstancedBufferAttribute(new Float32Array(sh), 4)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ ...PREMUL, name: 'reef-beams', side: THREE.DoubleSide, uniforms: { ...SEA, ...DEPTH_U, uTime: U.uTime, uSunDir: U.uSunDir },
    vertexShader: /* glsl */`attribute vec4 aAt, aSh; uniform float uTime; uniform vec3 uSunDir; varying vec2 vP; varying vec4 vS;
      void main(){ vec3 ax = -normalize(vec3(uSunDir.x, max(uSunDir.y, 0.62), uSunDir.z)); float L = aAt.w*0.92/-ax.y; vec3 c = vec3(aAt.x + 0.7*sin(uTime*aSh.y*0.6 + aSh.x*1.7), aAt.w, aAt.y) + ax*L*position.y;
        vec3 side = normalize(cross(ax, c - cameraPosition)); vP = position.xy; vS = vec4(0.62 + 0.38*sin(uTime*aSh.y + aSh.x), aSh.z, aSh.w, 0.0); vec4 v = viewMatrix*vec4(c + side*position.x*aAt.z*(1.0 + 0.45*position.y), 1.0); vS.w = -v.z; gl_Position = projectionMatrix*v; }`,
    fragmentShader: /* glsl */`varying vec2 vP; varying vec4 vS; uniform vec3 uBeam; uniform vec4 uHazeK; ${DEPTH_GLSL}
      void main(){ float x = abs(vP.x), a = max(fwidth(vP.x), 0.004), core = smoothstep(vS.y + a, vS.y - a, abs(vP.x - vS.z)), k = (0.55 + 0.45*core)*smoothstep(1.0, 1.0 - 2.0*a, x);
        k *= smoothstep(0.0, 0.30, vP.y)*pow(1.0 - vP.y, 1.15)*1.15*vS.x*clamp((sceneZ() - vS.w)*0.5, 0.0, 1.0)*uHazeK.y; if (k < 0.002) discard; gl_FragColor = vec4(uBeam*k, 0.0); }` });
  const o = new THREE.Mesh(g, m); o.layers.set(LAYER.FX); o.renderOrder = -3; o.frustumCulled = false; o.name = 'reef-beams'; return o;
}

export interface Deep { group: THREE.Group; /** where the light should keep still: on the plots; it is at its clearest on the road */ calm(road: (x: number, z: number) => number, plot: (x: number, z: number) => number): void; /** something has struck the bowl */ knock(at: V3): void; update(dt: number, air: AirState): void; dispose(): void }
export function buildDeep(engine: Engine): Deep {
  const low = engine.quality.name === 'low', net = new Net(low ? 160 : 256); engine.preRender.add(net.render);
  U.tCaustics.value = net.rt.texture; U.uCausticsRect.value.set(0, 0, TILE, TILE); SEA.uSeaK.value.w = 1; SEA.uKnock.value.w = 99; if (!GLOBAL_PATCHES.includes(reefPatch)) GLOBAL_PATCHES.push(reefPatch);
  const geo = skinGeometry(low ? 56 : 88, low ? 14 : 22), group = new THREE.Group(); group.name = 'deep'; group.userData.noFit = true; group.add(veil(geo), beams(low ? 7 : 12), skin(geo)); let first = true, under = false, mask: THREE.DataTexture | null = null; const lum = (c: THREE.Color): number => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722, TOP = new THREE.Color('#86ecf8'), MID = new THREE.Color('#1fa6d6'), LOW = new THREE.Color('#1760ae'), DAY = new THREE.Color('#43c4cc'), T = new THREE.Color();
  return {
    group,
    calm(road, plot) {
      const W = 240, H = 208, d = new Uint8Array(W * H * 4); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = ((i + 0.5) / W * 2 - 1) * HX, z = ((j + 0.5) / H * 2 - 1) * HZ; d[(j * W + i) * 4] = 255 * Math.max(0.45 * smooth(-0.3, 0.3, road(x, z)), 1 - smooth(0, 0.8, plot(x, z))); }
      mask = new THREE.DataTexture(d, W, H); mask.minFilter = mask.magFilter = THREE.LinearFilter; mask.needsUpdate = true; U.tWater.value = mask;
    },
    knock(at) { SEA.uKnock.value.set(at[0], at[1], at[2], 0); },
    update(dt, a) {
      if (first) { first = false; refreshMaterials(engine.scene); }   // figures and towers may have been compiled for a drier island
      const cam = engine.camera; cam.updateMatrixWorld(); const e = cam.matrixWorld.elements; SEA.uKnock.value.w = Math.min(99, SEA.uKnock.value.w + dt); const wet = gauge(e[12], e[13], e[14]) < 0.985; SEA.uEye.value.set(wet ? 1 : 0, a.night); SEA.uPx.value = 2 / (cam.projectionMatrix.elements[5] * Math.max(1, U.uResolution.value.y));
      // whoever is in the water sees nothing of what glows round the other islands: it is drawn first, and the water over it
      if (wet !== under) { under = wet; engine.scene.traverse((o) => { if (o.name === 'island-air') o.renderOrder = wet ? -4.5 : 3; }); }
      // the water is as bright as a half-lit wall, in its own colour (the hour's `fog.color`); its beams have the colour of the light
      const down = smooth(0.42, 0.70, e[9]), key = CEL_UNIFORMS.uCelKey.value, K = lum(key), hi = SEA.uHazeHi.value, lo = SEA.uHazeLo.value;
      hi.copy(a.fogColor).multiplyScalar(K * lerp(0.33, 0.45, down) / Math.max(1e-3, lum(a.fogColor))); lo.copy(hi).multiplyScalar(0.58); lo.b *= 1.12; lo.r *= 0.7; SEA.uBeam.value.copy(key).lerp(hi, 0.35);
      // the far side is painted like the sky: colours as they would look on paper, bent toward the water of the hour
      const P = (1.10 - 0.42 * a.night) / Math.max(0.05, a.exposure * EXPOSURE), tint = (out: THREE.Color, c: THREE.Color, k: number): void => { T.setRGB(a.fogColor.r / DAY.r, a.fogColor.g / DAY.g, a.fogColor.b / DAY.b); out.setRGB(c.r * lerp(1, T.r, 0.8), c.g * lerp(1, T.g, 0.8), c.b * lerp(1, T.b, 0.8)).multiplyScalar(P * k); };
      tint(SEA.uWall0.value, TOP, 1); tint(SEA.uWall1.value, MID, 1); tint(SEA.uWall2.value, LOW, 1);
      SEA.uHazeK.value.set((0.0165 + a.fogDensity) * (1 - 0.72 * down), 0.34 * (1 - 0.34 * down) * (1 - 0.35 * a.night), lerp(12, 14, down), down); SEA.uSeaK.value.x = (0.86 - 0.36 * a.night) * (1 - 0.10 * down);
    },
    dispose() { engine.preRender.delete(net.render); const i = GLOBAL_PATCHES.indexOf(reefPatch); if (i >= 0) GLOBAL_PATCHES.splice(i, 1); SEA.uSeaK.value.w = 0; if (U.tCaustics.value === net.rt.texture) U.tCaustics.value = BLACK_TEX; if (mask) { if (U.tWater.value === mask) U.tWater.value = BLACK_TEX; mask.dispose(); } net.dispose(); group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); },
  };
}
