/**
 * The one pest material (and its shadow twin). Every pest of every kind wears it: poses, moods and status live in one float texture, patterns and faces are drawn per pixel
 * as flat colours with clean edges. Light, shade, rim and ink lines come from the render kit (docs/kit-render.md); only the drawn highlight on shells is ours.
 */
import * as THREE from 'three';
import { depthMaterialFor, patchMaterial, type Patch } from '@/render/patch';
import { gatePatch } from '@/view/gates-emerge';
import { PAT } from './sculpt';

/** texels before the first bone: S0 flash burn poison frost · S1 elite shield phase mouth · S2 seed stitched brittle glow · S3 clock eyes blink angry · S4 look x,y pupil gate · S5 sway xyz, veil (how far it has slipped out of sight, 0..1) · S6 element it wears (1..4), how strong that shows, belongs to the air 0..1, the colour it brings (packed) */
export const HEAD = 7;
export const TEXW = 512;
/** what the eyes show (S3.y) */
export const EYES = { open: 0, hurt: 1, dizzy: 2, asleep: 3, star: 4, cross: 5 } as const;

const VARY = /* glsl */`
varying vec4 vRest; varying vec4 vCol; varying vec4 vCol2; varying vec3 vPuv;
flat varying vec4 vS0; flat varying vec4 vS1; flat varying vec4 vS2; flat varying vec4 vS3; flat varying vec4 vS4;
`;
const VPARS = /* glsl */`
uniform highp sampler2D tBones; attribute float iBase; attribute float aGloss; attribute vec4 aCol; attribute vec4 aCol2; attribute vec4 aBone; attribute vec2 aUv; flat varying float vBase; flat varying float vVeil;
${VARY}
vec4 peR0, peR1, peR2;
vec4 btx(int i){ return texelFetch(tBones, ivec2(i & ${TEXW - 1}, i / ${TEXW}), 0); }
void pestBones(){
  int b = int(iBase + 0.5) + ${HEAD}, p = b + int(aBone.x + 0.5) * 3; peR0 = btx(p); peR1 = btx(p + 1); peR2 = btx(p + 2);
  float w = aBone.z / 255.0; if (w > 0.002) { p = b + int(aBone.y + 0.5) * 3; peR0 = mix(peR0, btx(p), w); peR1 = mix(peR1, btx(p + 1), w); peR2 = mix(peR2, btx(p + 2), w); }
}
/* The crown turns about its own middle, and so do its normals (at = 0): uv.x holds how far a point is from there, at what angle, and how the crown lies in the body at rest (index.ts, turning). Everything else comes back as it went in. */
vec3 pestTurn(vec3 p, float at){
  if (aBone.w < ${PAT.crown - 0.5} || aBone.w > ${PAT.crown + 0.5} || aUv.x < 50.0) return p;
  float lie = floor(aUv.x * 0.001), r = floor(aUv.x) - lie * 1000.0, a = fract(aUv.x) * 6.28318, k = btx(int(iBase + 0.5) + 3).x * 0.9, s = sin(k), c = cos(k), t = lie > 0.5 ? (lie - 20.0) * 0.1 : 0.0, st = sin(t), ct = cos(t);
  p.yz = vec2(ct * p.y + st * p.z, ct * p.z - st * p.y); vec2 m = at * (p.xz - r * 0.001 * vec2(sin(a), cos(a))), q = p.xz - m; p.xz = m + vec2(c * q.x + s * q.y, c * q.y - s * q.x); return vec3(p.x, ct * p.y - st * p.z, ct * p.z + st * p.y);
}
vec3 pestDir(vec3 v){ return vec3(dot(peR0.xyz, v), dot(peR1.xyz, v), dot(peR2.xyz, v)); }
`;
const VNORMAL = /* glsl */`pestBones(); objectNormal = normalize(pestDir(pestTurn(objectNormal, 0.0)) + 1e-6);`;
const VPOS = /* glsl */`
#ifndef HAS_NORMAL_
  pestBones();
#endif
  int hb = int(iBase + 0.5); vBase = iBase; vS0 = btx(hb); vS1 = btx(hb + 1); vS2 = btx(hb + 2); vS3 = btx(hb + 3); vS4 = btx(hb + 4); vVeil = btx(hb + 5).w;
  vRest = vec4(position, aGloss); vCol = aCol; vCol2 = aCol2; vPuv = vec3(aUv, aBone.w);
  vec4 peP = vec4(pestTurn(position, 1.0), 1.0); transformed = vec3(dot(peR0, peP), dot(peR1, peP), dot(peR2, peP));
  if (aBone.w > ${PAT.tuft - 0.5} && aBone.w < ${PAT.tuft + 0.5}) { /* locks lag behind and stir */
    vec4 s5 = btx(hb + 5); float t = aUv.x * aUv.x, sc = length(vec3(peR0.x, peR1.x, peR2.x)); transformed += (s5.xyz * 0.16 + vec3(0.0, 0.018 * sin(vS3.x * 2.6 + position.x * 9.0 + position.z * 7.0), 0.0)) * t * sc; }
  if (aBone.w > ${PAT.crown - 0.5} && aBone.w < ${PAT.crown + 0.5} && vS1.x < 0.5) transformed = vec3(peR0.w, -90.0, peR2.w); /* only fine specimens wear one */ else if (aBone.w > ${PAT.crown - 0.5} && aBone.w < ${PAT.crown + 0.5}) transformed.y += (0.025 + 0.025 * sin(vS3.x * 2.4)) * length(vec3(peR0.y, peR1.y, peR2.y)); /* it floats */
#ifndef HAS_NORMAL_
  if (vVeil > 0.5) transformed.y -= 200.0; /* what nobody sees throws no shadow */
#endif
`;
const FPARS = /* glsl */`
${VARY}
float peEye = 0.0; float peGloss = 0.0; float peGape = 0.0; vec3 peEm = vec3(0.0); vec3 peGlow = vec3(0.0);
/* coverage of the inside of a drawn shape: d < 0 inside, w = one pixel in the same units */
float cv(float d, float w){ return clamp(0.5 - d / max(w, 1e-5), 0.0, 1.0); }
float seg(vec2 p, vec2 a, vec2 b){ p -= a; b -= a; return length(p - b * clamp(dot(p, b) / dot(b, b), 0.0, 1.0)); }
/* bands: share k of every unit of x; far away it settles on the average instead of shimmering */
float bands(float x, float k){ float w = fwidth(x), m = cv(abs(fract(x) - 0.5) - 0.5 * k, w); return mix(m, k, smoothstep(0.35, 0.8, w)); }
float peH(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
const vec3 IVORY = vec3(1.0, 0.955, 0.86);
const vec3 GOLD = vec3(0.86, 0.47, 0.065);

vec3 drawEye(vec2 p, vec3 iris, vec3 lid, float dark, float slant, int kind){
  float w = max(fwidth(p.x), fwidth(p.y)) * 1.1, sd = slant < 0.0 ? -1.0 : 1.0, r = length(p); vec3 ink = lid * 0.10 + iris * 0.04 + vec3(0.012, 0.006, 0.018); int st = int(vS3.y + 0.5);
  if (st == ${EYES.hurt} || st == ${EYES.asleep} || st == ${EYES.cross} || st == ${EYES.dizzy}) {
    float d; vec3 g = lid;
    if (st == ${EYES.hurt}) d = min(seg(p, vec2(sd * 0.62, 0.48), vec2(-sd * 0.42, 0.0)), seg(p, vec2(-sd * 0.42, 0.0), vec2(sd * 0.62, -0.48))) - 0.15;
    else if (st == ${EYES.asleep}) d = max(abs(length(p - vec2(0.0, 0.42)) - 0.70) - 0.11, p.y - 0.12);
    else if (st == ${EYES.cross}) d = min(seg(p, vec2(-0.5, -0.5), vec2(0.5, 0.5)), seg(p, vec2(-0.5, 0.5), vec2(0.5, -0.5))) - 0.15;
    else { g = IVORY; float a = atan(p.y, p.x) / 6.28318; d = (abs(fract(r * 1.75 - a * sd - vS3.x * 1.1) - 0.5) - 0.20) * 0.5; d = max(d, r - 0.95); g = mix(ink, g, cv(r - 0.90, w)); }
    return mix(g, ink, cv(d, w));
  }
  vec2 k = vS4.xy, q = p - k * 0.24; vec3 c;
  if (kind == ${PAT.lamp}) { /* a light behind a visor */
    float ly = 0.55 - vS3.w * 0.2 - vS3.z * 1.2 + (sd * p.x - 0.6) * (abs(slant) + vS3.w * 0.3), lo = -0.55 + 0.25 * p.x * p.x; float m = cv(max(p.y - ly, lo - p.y), w) * cv(r - 0.94, w);
    peEye = m; peGlow = iris; float core = cv(length((p - k * 0.3) * vec2(1.0, 1.5)) - 0.34, w); vec3 e = mix(iris, vec3(1.0, 0.95, 0.75), core); peEm += e * m * (0.75 + 0.5 * vS2.w + 0.6 * uNight); return mix(ink, e, m);
  }
  float di = length(q * vec2(1.0, 0.93));
  if (kind == ${PAT.slit}) { /* a beast's eye: one colour that glows, and a slit */
    vec3 hi = min(iris * 1.35 + 0.05, vec3(1.0)); c = mix(ink, mix(hi, iris, cv(p.y - 0.18, w)), cv(r - 0.84, w)); c = mix(c, iris * vec3(0.72, 0.42, 0.42), cv(0.40 - p.y, w) * cv(r - 0.84, w)); /* the lid throws a shade */
    vec2 k2 = q * vec2(3.9 - 1.5 * vS4.z, 1.0); c = mix(c, ink, cv(max(length(vec2(abs(k2.x) + 0.55, k2.y)) - 0.90, abs(q.y) - 0.66), w)); peEm += c * cv(r - 0.84, w) * (0.16 + 0.5 * uNight + 0.5 * vS2.w);
  } else if (kind == ${PAT.bead}) { /* all dark, a crescent of colour below */
    c = mix(ink, iris * 0.42, cv(di - 0.86, w)); c = mix(c, iris, cv(max(length(q - vec2(0.0, -0.14)) - 0.68, 0.0 - (length(q - vec2(0.0, 0.16)) - 0.62)), w)); c = mix(c, ink, cv(length(q * vec2(1.2, 1.0)) - 0.34 * vS4.z, w));
  } else {
    vec3 white = mix(IVORY, ink * 1.6, dark); c = mix(white, white * vec3(0.72, 0.72, 0.92), cv(0.52 - p.y, w) * (1.0 - dark)); /* the lid throws a shade on the white */
    c = mix(c, ink, cv(di - 0.76, w)); c = mix(c, mix(iris, iris * 0.50, cv(0.02 - q.y, w)), cv(di - 0.63, w)); c = mix(c, min(iris * 1.7 + 0.06, vec3(1.0)), cv(max(di - 0.63, 0.44 - length(q - vec2(0.0, 0.28))), w) * step(q.y, 0.0));
    c = mix(c, ink, cv(length(q * vec2(1.22, 1.0)) - 0.36 * vS4.z, w));
  }
  if (st == ${EYES.star}) { float a = atan(q.x, q.y), m = 1.2566; a = mod(a + m * 0.5, m) - m * 0.5; vec2 s = length(q) * vec2(sin(abs(a)), cos(a)); c = mix(c, vec3(1.0, 0.78, 0.18), cv(dot(s - vec2(0.0, 0.62), normalize(vec2(0.52, 0.30))) , w)); }
  c = mix(c, vec3(1.0), cv(length((p - vec2(-0.30, 0.34) - k * 0.10) * vec2(1.0, 1.12)) - 0.25, w)); c = mix(c, mix(iris, vec3(1.0), 0.75), cv(length(p - vec2(0.32, -0.36) - k * 0.10) - 0.12, w));
  float an = abs(slant) + 0.42 * vS3.w, ly = mix(0.86, -0.72, vS3.z) - 0.30 * an + sd * p.x * an * 0.95; /* the lid falls towards the nose */
  peEye = cv(max(max(p.y - ly, r - 0.92), 0.36 * vS4.z - length(q * vec2(1.22, 1.0))), w); peGlow = min(iris * 1.5 + 0.05, vec3(1.0));
  c = mix(c, ink, cv(abs(p.y - ly) - 0.13, w)); c = mix(c, lid, cv(ly + 0.13 - p.y, w)); c = mix(c, ink, cv(0.89 - r, w) * cv(p.y - ly, w));
  peEm += c * peEye * 0.28 * uNight; return c;
}
vec3 drawMouth(vec2 p, vec3 skin, vec3 par, float fang){
  float w = max(fwidth(p.x), fwidth(p.y)) * 1.1, o = clamp(max(vS1.w, peGape), 0.0, 1.0), ax = abs(p.x); vec3 ink = skin * 0.10 + vec3(0.02, 0.006, 0.012);
  float up = 0.10 + 0.50 * p.x * p.x + 0.10 * p.x, lo = up - (0.10 + 1.05 * o) * max(0.0, 1.0 - p.x * p.x / 0.62); vec3 c = skin;
  float in_ = max(max(p.y - up, lo - p.y), ax - 0.80); c = mix(c, ink, cv(min(max(abs(p.y - up) - 0.085, ax - 0.86), abs(in_) - 0.07 * step(0.05, o)), w)); c = mix(c, vec3(0.42, 0.02, 0.06), cv(in_ + 0.04, w)); c = mix(c, vec3(0.95, 0.30, 0.32), cv(max(in_ + 0.05, length(p - vec2(0.05, -0.75 * o - 0.05)) - 0.42), w) * step(0.2, o));
  for (int i = 0; i < 2; i++) { float s = i == 0 ? 1.0 : -1.0; if (i == 1 && fang < 0.75) break; vec2 q = p - vec2(s * 0.42, 0.10 + 0.50 * 0.176 + s * 0.042); float t = max(q.y - 0.03, abs(q.x) - 0.15 * (1.0 + q.y / 0.42)); c = mix(c, ink, cv(t - 0.05, w)); c = mix(c, IVORY, cv(t, w)); }
  return c + par * 0.0;
}
/* Looking INTO things: point and ray of sight in the space the heart of the monster was sculpted in, so that what swims inside turns, leans and is squashed with it.
   Here the matrix of bone 1 is undone exactly. The crowds of Night Horde have no such matrix at hand (no PE_CORE): there the body is taken for a ball that faces the camera, which is right enough for forty pixels. */
#ifdef PE_CORE
vec3 pcA, pcB, pcC, pcT; float pcD;
void peCore(){ int b = int(vBase + 0.5) + ${HEAD + 3}; vec4 r0 = texelFetch(tBones, ivec2(b & ${TEXW - 1}, b / ${TEXW}), 0), r1 = texelFetch(tBones, ivec2((b + 1) & ${TEXW - 1}, (b + 1) / ${TEXW}), 0), r2 = texelFetch(tBones, ivec2((b + 2) & ${TEXW - 1}, (b + 2) / ${TEXW}), 0);
  mat3 m = mat3(modelMatrix); vec3 x = m * vec3(r0.x, r1.x, r2.x), y = m * vec3(r0.y, r1.y, r2.y), z = m * vec3(r0.z, r1.z, r2.z); pcT = (modelMatrix * vec4(r0.w, r1.w, r2.w, 1.0)).xyz; pcA = cross(y, z); pcB = cross(z, x); pcC = cross(x, y); pcD = dot(x, pcA); pcD = abs(pcD) < 1e-12 ? 1e-12 : pcD; }
vec3 peRay(vec3 w){ return normalize(vec3(dot(pcA, w), dot(pcB, w), dot(pcC, w)) / pcD + 1e-7); }
vec3 peAt(float H){ vec3 w = vWPos - pcT; return vec3(dot(pcA, w), dot(pcB, w), dot(pcC, w)) / pcD; }
#else
void peCore(){}
vec3 peRay(vec3 w){ return normalize((viewMatrix * vec4(w, 0.0)).xyz); }
vec3 peAt(float H){ return vec3(0.0, H, 0.0) + peRay(normalize(vWNrm)) * H * 1.7; }
#endif
/* turn a colour round the wheel, radians: + red to yellow to green, - red to violet to blue */
vec3 peTurn(vec3 b, float a){ vec3 k = vec3(0.57735); float cs = cos(a), sn = sin(a); return max(vec3(0.0), b * cs + cross(k, b) * sn + k * dot(k, b) * (1.0 - cs)); }
/* three dyers in one tribe: as painted, wine, rust */
vec3 peDye(vec3 b, float k){ float n = floor(vS2.x * 2.999); return n < 0.5 ? b : n < 1.5 ? mix(b, peTurn(b, -0.27) * 0.46, k) : mix(b, peTurn(b, 0.24) * 1.12, k); }
/* how many pixels it is to the outline of something round: for lines that get heavier where a brush would press */
float peRim(vec3 N, vec3 W){ float nv = abs(dot(N, W)); return nv / max(2.0 * length(vec2(dFdx(nv), dFdy(nv))), 1e-5); }
vec3 peHue(float h){ return clamp(abs(fract(h + vec3(0.0, 0.6667, 0.3333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }
/* a turning splinter of a star, seen along a ray: x coverage, y tone of the facet -1..1 */
vec2 peStar(vec3 o, vec3 d, float r, float spin, float w){
  float cs = cos(spin), sn = sin(spin); o.xz = mat2(cs, sn, -sn, cs) * o.xz; d.xz = mat2(cs, sn, -sn, cs) * d.xz; vec3 s = vec3(r, r * 1.55, r); o /= s; d /= s; float t0 = -1e3, t1 = 1e3, tone = 0.0;
  for (int i = 0; i < 4; i++) { vec3 n = vec3(1.0, i < 2 ? 1.0 : -1.0, (i & 1) == 0 ? 1.0 : -1.0); float a = dot(d, n), b = dot(o, n), k = 1.0 / (abs(a) < 1e-4 ? 1e-4 : a), lo = min((-1.0 - b) * k, (1.0 - b) * k), hi = max((-1.0 - b) * k, (1.0 - b) * k); if (lo > t0) { t0 = lo; tone = dot(n * -sign(a), vec3(-0.42, 0.50, 0.30)); } t1 = min(t1, hi); }
  return vec2(cv(t0 - t1, w * 2.5), tone);
}
float peNear(vec3 o, vec3 d, vec3 c){ c -= o; return length(c - d * dot(c, d)); }
vec3 drawJelly(vec3 b, vec3 deep, vec2 core, float a2, float hue){
  float vary = fract(a2 * 2.0) * (floor(vS2.x * 2.99) - 1.0), many = step(0.5, a2), t = vS3.x; if (abs(vary) > 0.01) { /* brothers in neighbouring colours */ b = peTurn(b, vary); deep = peTurn(deep, vary); }
  if (vS1.x > 0.5) { b = vec3(0.90, 0.40, 0.035); deep = vec3(0.46, 0.085, 0.012); hue = 0.90; } /* a fine specimen: deep gold all through, with a rose star */
  vec3 W = normalize(vWPos - cameraPosition), N = normalize(vWNrm), o = vec3(0.0), d = o; peCore(); o = peAt(core.x); d = peRay(refract(W, N, 0.80)); bool lip = core.y < 0.001; float nv = lip ? 1.0 : max(-dot(N, W), 0.0), w = fwidth(nv) + 1e-4, px = length(fwidth(o)), H = core.x, ry = vRest.y, R = core.y; vec3 star = mix(vec3(1.0), peHue(hue), 0.86), hot = vec3(1.0, 0.985, 0.90);
  /* the body: deep in the lower third, in the crest and along the edge, bright across the middle, and light from the sun gathers on the far wall, where the ray leaves again */
  float lowv = clamp(ry / (H * 2.3), 0.0, 1.0); vec3 pale = min(b * 1.30 + vec3(0.10, 0.16, 0.14), vec3(1.0)), foot = mix(b, deep, 0.66), c = mix(mix(foot, b, smoothstep(0.10, 0.44, lowv)), deep, 0.90 * smoothstep(0.34, 0.92, lowv));
  { float q = lowv - 0.20 - 0.018 * sin(atan(vRest.x, vRest.z) * 3.0 + t * 0.9); c = mix(c, mix(c, deep, 0.34), cv(q, fwidth(q) + 1e-4)); } /* one hard step in it: the line where deep water begins */
  c = mix(c, mix(c, deep, 0.66), cv(nv - 0.48, w)); float inside = 1.0 - cv(nv - 0.17, w), low = inside * smoothstep(H * 1.75, H * 1.25, ry); /* light gathers in the body, a crest or curl is only skin */
#ifndef PE_CORE
  inside = low;
#endif
  vec3 L = peRay(uCelDir), oc = o - vec3(0.0, H, 0.0); oc.y *= 0.9; float tc = -dot(oc, d), e2 = dot(oc, oc) - tc * tc, R0 = max(dot(oc, oc), e2 + 1e-4); vec3 ex = normalize(oc + d * (tc + sqrt(max(R0 - e2, 0.0)))); float gather = dot(ex, normalize(-L + vec3(0.0, 0.10, 0.0))), gw = fwidth(gather) * 1.2 + 1e-4, dry = 0.15 + 0.85 * smoothstep(0.10, 0.36, lowv), ga = cv(0.50 - gather, gw) * low * dry, gb = cv(0.80 - gather, gw) * low * dry;
  vec3 caust = mix(b, pale, 0.55); c = mix(c, caust, 0.60 * ga); c = mix(c, pale, 0.80 * gb); peEm += (b * 0.10 + caust * (0.06 * ga + 0.14 * gb)) * (1.0 - 0.3 * uNight);
  /* what swims in it */
  vec3 hq = vec3(0.0, H, 0.0) - o; hq -= d * dot(hq, d); vec3 hx = peRay(vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0])); float hc = dot(hq, hx), h1 = length(hq), puls = (1.0 + 0.05 * sin(t * 2.6 + vS2.x * 9.0)), ray = 1.0 + 0.34 * abs(fract(atan(hc, dot(hq, normalize(cross(hx, d)))) * 1.27324 + t * 0.10) * 2.0 - 1.0); /* eight pointed rays, turning slowly */ float m1 = cv(h1 - R * 1.95 * puls, px * 1.5) * inside, m2 = cv(h1 - R * 1.20 * puls * ray, px * 1.5) * inside, m3 = cv(h1 - R * 1.02 * puls * (0.5 + 0.5 * ray), px * 1.5) * inside; c = min(c + (0.03 + b * 0.16) * m1, vec3(1.0)); vec3 ember = mix(star * vec3(1.0, 0.52, 0.30), star * vec3(1.0, 0.92, 0.60), m3); c = mix(c, ember, m2); peEm = mix(peEm, ember * (0.10 + 0.50 * uNight + 0.5 * vS2.w), m2); /* a warm heart: painted ON the blue, with a hard edge. Glazed over it, yellow and blue would make grey */
  for (int i = 0; i < 4; i++) { float f = float(i), k = fract(f * 0.37 + vS2.x + t * (0.10 + 0.03 * f)), a = f * 2.4 + 1.0 + sin(t * 0.7 + f) * 0.3; vec3 q = vec3(sin(a) * H * 0.62, H * (0.25 + 1.35 * k), cos(a) * H * 0.62); float e = peNear(o, d, q), rb = R * (0.24 + 0.10 * f) * min(1.0, 6.0 * k * (1.0 - k)); c = mix(c, pale, cv(abs(e - rb) - R * 0.055, px) * low * 0.9 * step(0.01, rb)); }
  for (int i = 0; i < 4; i++) { if ((i > 0 && many < 0.5) || lip) break; float f = float(i), a = t * 0.8 + f * 2.0944; vec3 q = i == 0 ? vec3(0.0, H + R * 0.10 * sin(t * 1.9), 0.0) : vec3(sin(a) * H * 0.70, H * (0.82 + 0.20 * sin(t * 1.3 + f * 2.0)), cos(a) * H * 0.70); vec2 g = peStar(o - q, d, i == 0 ? R : R * 0.40, t * (i == 0 ? 0.9 : 1.7) + f, px); vec3 s = mix(star * vec3(0.90, 0.28, 0.30), mix(star, hot, 0.18), step(-0.05, g.y)); s = mix(s, mix(star, hot, 0.80), step(0.42, g.y)); c = mix(c, s, g.x * inside); peEm = mix(peEm, s * (0.22 + 0.45 * uNight + 0.5 * vS2.w), g.x * inside); }
  if (!lip) { float e = peRim(N, W); c = mix(c, mix(pale, vec3(1.0), 0.2), cv(nv - 0.26, w) * (1.0 - cv(nv - 0.15, w)) * smoothstep(-0.25, 0.35, N.y) * 0.60); /* light creeps round the upper edge */
    float ink = cv(e - 1.15 - 0.9 * smoothstep(0.2, -0.5, N.y), 1.0); c = mix(c, deep * 0.20, ink); peEm *= 1.0 - ink; } /* and a brush line in its own dark colour, heavier below */
  if (!lip) { vec2 lv = (viewMatrix * vec4(uCelDir, 0.0)).xy, e = (viewMatrix * vec4(N, 0.0)).xy - normalize(vec2(lv.x * 1.4, 0.35 + abs(lv.y))) * 0.60, a = vec2(e.x * 0.80 + e.y * 0.60, e.y * 0.80 - e.x * 0.60); float hw = max(fwidth(e.x), fwidth(e.y)) + 1e-3, m = min(length(a / vec2(1.0, 0.62)) - 0.118, length(a - vec2(-0.04, -0.18)) - 0.040); m = cv(m, hw) * (1.0 - smoothstep(0.10, 0.22, hw)) * step(ry, H * 1.45); c = mix(c, vec3(1.0), m * 0.92); peEm += vec3(0.10) * m; } /* the window in it */
  return c;
}
vec3 drawPattern(int pat, vec3 b, vec3 c2, float a2, vec2 uv){
  float night = uNight;
  if (pat == ${PAT.jelly}) { gInk = 1.0; return drawJelly(b, c2, uv, a2, vRest.w); }
  if (pat == ${PAT.membrane}) { /* skin stretched between fingers: a few folds, a hem, and the sun behind it */
    float e = min(uv.x, 1.0 - uv.x), w = fwidth(uv.x) + 1e-4, wy = fwidth(uv.y) + 1e-4; vec3 c = mix(b, c2, smoothstep(0.10, 0.92, uv.y)); c = mix(c, c * 0.74, cv(abs(e - 0.20 - 0.10 * uv.y) - 0.016 * (1.0 + uv.y), w) * cv(0.16 - uv.y, wy) * cv(uv.y - 0.72, wy)); c = mix(c, min(c * 1.35 + 0.03, vec3(1.0)), cv(0.955 - uv.y, wy));
    float back = -dot(normalize(vWNrm), uCelDir), th = celStep(0.02, back, 0.06); peEm += (c * 1.15 + c2 * 0.10) * uCelKey * th * a2 * (1.0 - 0.75 * uNight) * (0.75 + 0.25 * smoothstep(0.1, 0.9, uv.y)); return c; }
  if (pat == ${PAT.scales}) { vec2 g = uv; float row = floor(g.y); g.x += 0.5 * mod(row, 2.0); vec2 f = vec2(fract(g.x) - 0.5, fract(g.y)); float w = max(fwidth(uv.x), fwidth(uv.y)), k = step(1.0 - a2, peH(vec2(floor(g.x), row) + 3.1)), d = max(length(vec2(f.x, max(0.0, f.y - 0.42))) - 0.42, 0.06 - f.y); return mix(b, c2, cv(d, w) * k * smoothstep(0.55, 0.25, w)); }
  if (pat == ${PAT.patch}) { vec2 a = abs(uv); float e = 1.0 - a.x - a.y, s = uv.x * uv.y > 0.0 ? uv.x - uv.y : uv.x + uv.y, w = max(fwidth(uv.x), fwidth(uv.y)); vec3 c = mix(b, b * 0.72, cv(e - 0.07, w)); return mix(c, c2, cv(max(abs(fract(s * 2.5 + 0.5) - 0.5) - 0.13, max(0.05 - e, e - 0.30)), w * 1.6)); }
  if (pat == ${PAT.cloth}) { float wy = fwidth(uv.y) + 1e-4, wx = fwidth(uv.x) + 1e-4, far = smoothstep(0.35, 0.8, wx); vec3 c = mix(b, c2, cv(uv.y - a2, wy)); float d = max(abs(fract(uv.x) - 0.5) - 0.27, abs(uv.y - a2 * 1.55) - a2 * 0.16); return mix(c, c2, cv(d, max(wx * 0.5, wy)) * (1.0 - far)); }
  if (pat == ${PAT.hood}) { /* what the camera sees of a goblin: a light seam along the ridge, the sunny side, and dark cloth low down */
    float s = abs(uv.x - 0.5) * 2.0 + 0.025 * sin(uv.y * 13.0 + uv.x * 9.0), w = fwidth(s) + 1e-4; vec3 dark = mix(b, peTurn(b, -0.30), 0.7) * 0.34, c = mix(b, dark, cv(0.60 - s, w)); float k = a2 * (1.0 - 0.35 * uv.y) * smoothstep(0.02, 0.14, uv.y);
    return mix(c, mix(c2, min(c2 * 1.4, vec3(1.0)), cv(s - k * 0.4, w)), cv(s - k, w)); }
  if (pat == ${PAT.flame}) { /* three flat colours in one fixed order: white-yellow at the root, orange, red at the points; hotter where the tongue is thick, so every view shows a hot heart in a red edge. Redrawn twelve times a second */
    float s = floor(vS3.x * 12.0), nv = abs(dot(normalize(vWNrm), normalize(vWPos - cameraPosition))), n = uv.y * 0.92 + 0.34 * (1.0 - nv) + 0.045 * sin(uv.x * 12.566 + s * 2.3 + uv.y * 9.0), w = fwidth(n) * 1.2 + 1e-3; vec3 c = mix(c2, b, cv(n - 0.66, w)); c = mix(c, vec3(1.0, 0.90, 0.42), cv(n - 0.36, w)); c = mix(c, vec3(1.0, 0.985, 0.82), cv(n - 0.20, w));
    peEm += c * (0.42 + 0.45 * night + 0.5 * vS2.w); gInk = 0.72; return c; }
  if (pat == ${PAT.metal}) { vec3 W = normalize(vWPos - cameraPosition), r = reflect(W, normalize(vWNrm)); float h = r.y + 0.10 * sin(r.x * 4.0 + r.z * 3.0), w = fwidth(h) + 1e-3; vec3 c = mix(c2, b, cv(0.05 - h, w)); c = mix(c, min(b * 1.5 + 0.12, vec3(1.0)), cv(abs(h - 0.52) - 0.075, w)); peGloss = max(peGloss, 0.55); return c; }
  if (pat == ${PAT.crystal}) { /* flat facets in three tones, brightest at the root, where the light sits */
    vec3 n = normalize(cross(dFdx(vWPos), dFdy(vWPos))); float l = dot(n, normalize(uCelDir + vec3(0.0, 0.25, 0.0))) ; vec3 c = mix(c2, b, step(-0.15, l)); c = mix(c, min(b * 1.25 + 0.30, vec3(1.0)), step(0.52, l)); float w = fwidth(uv.y) + 1e-3, in_ = cv(uv.y - 0.34 - 0.10 * step(0.2, l), w); c = mix(c, min(b * 1.2 + 0.25, vec3(1.0)), in_ * 0.75);
    if (a2 > 0.94) { /* somebody's star: burns white in the heart and deep at the edges, and lights the lens of the camera */ c = mix(mix(c2, b, 0.62), b, step(-0.15, l)); c = mix(c, vec3(1.0, 0.93, 0.62), cv(abs(uv.y - 0.36) - 0.09 - 0.12 * step(0.2, l), w)); c = mix(c, c2, cv(0.86 - uv.y, w) * 0.6); peEm += c * (0.60 + 0.10 * sin(vS3.x * 3.1 + vS2.x * 9.0) + 0.6 * night); peGloss = 0.0; gInk = 0.9; return c; }
    peEm += mix(b, c, 0.5) * a2 * (0.45 + 0.30 * sin(vS3.x * 2.1 + vS2.x * 9.0) * 0.5 + 0.9 * night + 0.9 * vS2.w) * mix(0.55, 1.1, in_); peGloss = 0.0; gInk = 0.7; return c; }
  if (pat == ${PAT.lit}) { uv.y *= 0.74 + 0.26 * cos(uv.x * 6.28318); float w = fwidth(uv.y) + 1e-3, m = cv(a2 - uv.y, w), m2 = cv(a2 + 0.16 - uv.y, w), k = 0.55 + 0.20 * sin(vS3.x * 2.2) + 0.9 * night + 1.2 * vS2.w; vec3 c = mix(b, c2, m); c = mix(c, min(c2 * 1.7 + vec3(0.12, 0.13, 0.06), vec3(1.0)), m2); peEm += (c2 * 0.5 * m + c2 * 0.6 * m2) * k; return c; }
  if (pat == ${PAT.stripe}) return mix(b, c2, bands(uv.y, a2));
  if (pat == ${PAT.dots}) { vec2 g = uv; g.x += 0.5 * mod(floor(g.y), 2.0); float w = max(fwidth(uv.x), fwidth(uv.y)), m = cv(length(fract(g) - 0.5) - a2, w); return mix(b, c2, mix(m, 3.14 * a2 * a2, smoothstep(0.35, 0.8, w))); }
  if (pat == ${PAT.carpet}) { /* a small rug: medallion, corners, border */
    vec2 p = abs(uv); float w = max(fwidth(uv.x), fwidth(uv.y)); vec3 navy = vec3(0.022, 0.030, 0.115), teal = vec3(0.02, 0.34, 0.36); float d = p.x * 1.05 + p.y * 0.80, z = 0.045 * (abs(fract(p.y * 6.0) - 0.5) * 2.0 - 0.5);
    vec3 c = b; c = mix(c, c2, cv(d - 0.62 + z, w)); c = mix(c, navy, cv(d - 0.50, w)); c = mix(c, c2, cv(d - 0.29, w)); c = mix(c, b, cv(d - 0.17, w));
    float e = length((p - vec2(0.60, 0.62)) * vec2(1.0, 0.9)); c = mix(c, c2, cv(e - 0.13, w)); c = mix(c, teal, cv(e - 0.065, w));
    float r = length(uv); c = mix(c, c2, cv(0.88 - r, w)); c = mix(c, navy, cv(max(0.925 - r, abs(fract(atan(uv.x, uv.y) * 3.8197) - 0.5) - 0.28), w) * cv(r - 0.985, w)); return c; }
  if (pat == ${PAT.knit}) { /* the jumper: ribs, a star band, lice */
    vec2 g = vec2(uv.x * 12.0, uv.y * 9.0); float w = max(fwidth(g.x), fwidth(g.y)); vec3 red = vec3(0.62, 0.028, 0.045); vec3 c = b;
    float rib = step(uv.y, 0.12) + step(0.90, uv.y); c = mix(c, c * 0.62, rib * bands(uv.x * 24.0, 0.42));
    float in_ = cv(abs(uv.y - 0.44) - 0.185, fwidth(uv.y)); c = mix(c, c2, in_); c = mix(c, red, cv(abs(uv.y - 0.44) - 0.150, fwidth(uv.y)));
    vec2 s = vec2(fract(uv.x * 6.0) - 0.5, (uv.y - 0.44) * 4.4); float sw = max(fwidth(uv.x) * 6.0, fwidth(uv.y) * 4.4); vec2 as = abs(s); float star = min(min(max(as.x - 0.055, as.y - 0.52), max(as.y - 0.075, as.x - 0.40)), max(abs(as.x - as.y * 0.8) - 0.060, max(as.x, as.y) - 0.36)); c = mix(c, c2, cv(star, sw));
    vec2 l = vec2(g.x + 0.5 * mod(floor(g.y), 2.0), g.y); float lice = cv(max(abs(fract(l.x) - 0.5) - 0.17, abs(fract(l.y) - 0.5) - 0.20), w); c = mix(c, c2, lice * (1.0 - rib) * (1.0 - in_) * step(uv.y, 0.90)); return c; }
  if (pat == ${PAT.wingArgyle}) { /* woven into the wing: whatever it ate last */
    vec2 g = vec2(uv.x * 2.6 + uv.y * 1.7, uv.x * 2.6 - uv.y * 1.7); float w = max(fwidth(g.x), fwidth(g.y)); vec2 f = floor(g); float k = mod(f.x + f.y, 2.0); vec3 c = mix(b, c2, k); vec2 t = abs(fract(g + 0.5) - 0.5); c = mix(c, vec3(0.42, 0.10, 0.16), cv(min(t.x, t.y) - 0.045, w));
    float e = min(min(uv.y, 1.0 - uv.y) * 1.25, 1.0 - uv.x), ew = fwidth(e); c = mix(c, vec3(0.50, 0.13, 0.19), cv(e - 0.075, ew)); c = mix(c, IVORY, cv(e - 0.035, ew)); return c; }
  if (pat == ${PAT.wingGlass}) { float e = min(uv.y * 1.2, 1.0 - uv.x), w = max(fwidth(uv.x), fwidth(uv.y)); vec3 c = mix(b, c2, cv(0.52 - uv.y + 0.18 * sin(uv.x * 5.0), w)); float v = min(abs(uv.y - 0.30 - 0.10 * uv.x), abs(uv.y - 0.62 + 0.12 * uv.x)); c = mix(c, vec3(0.05, 0.07, 0.16), cv(min(v - 0.022, e - 0.07), w)); return c; }
  if (pat == ${PAT.hawkFore}) {
    float w = fwidth(uv.x) + fwidth(uv.y) * 0.2, z = (abs(fract(uv.y * 4.0) - 0.5) - 0.25) * 0.16, x = uv.x + z; vec3 c = mix(b, b * 1.9 + vec3(0.02, 0.01, 0.05), cv(abs(uv.x + 0.6 * z - 0.17) - 0.07, w)); vec3 vio = vec3(0.20, 0.055, 0.42);
    c = mix(c, vio, cv(abs(x - 0.50) - 0.13, w)); c = mix(c, c2, cv(abs(x - 0.345) - 0.018, w)); c = mix(c, c2, cv(abs(x - 0.655) - 0.022, w)); c = mix(c, vio, cv(abs(x - 0.84) - 0.03, w)); c = mix(c, c2, cv(0.955 - uv.x - 0.03 * sin(uv.y * 44.0), w));
    vec2 p = (uv - vec2(0.50, 0.42)) * vec2(1.0, 0.62); float r = length(p), rw = fwidth(r); c = mix(c, vec3(0.02, 0.01, 0.03), cv(r - 0.118, rw)); c = mix(c, mix(vec3(1.0, 0.50, 0.06), vec3(1.0, 0.10, 0.05), vS1.z), cv(r - 0.095, rw)); c = mix(c, vec3(0.02, 0.01, 0.03), cv(length(p * vec2(1.0, 1.0)) - 0.052, rw)); c = mix(c, vec3(1.0), cv(length(p - vec2(-0.03, -0.034)) - 0.024, rw)); peEm += vec3(1.0, 0.25, 0.03) * cv(abs(r - 0.075) - 0.022, rw) * (vS1.z * 0.9 + vS2.w); return c; }
  if (pat == ${PAT.hawkHind}) { float w = fwidth(uv.x) + 1e-4, s = uv.x + 0.022 * sin(uv.y * 25.0); vec3 k = vec3(0.045, 0.018, 0.075), c = b; c = mix(c, k, cv(abs(s - 0.50) - 0.055, w)); c = mix(c, k, cv(abs(s - 0.76) - 0.075, w)); c = mix(c, c2, cv(0.93 - s, w)); return c; }
  if (pat == ${PAT.skull}) { /* it has been told it is a bit much */
    vec2 p = vec2(abs(uv.x), uv.y); float w = max(fwidth(uv.x), fwidth(uv.y)), g = vS1.z, jaw = 0.20 * vS1.w; float hd = length((p - vec2(0.0, 0.16)) * vec2(1.0, 1.02)) - 0.62, ck = max(p.x - 0.40, abs(p.y + 0.42 + jaw * 0.5) - 0.24 - jaw * 0.5), sk = min(hd, ck);
    vec3 c = mix(b, vec3(0.03, 0.012, 0.05), cv(sk - 0.075, w)), bone = mix(c2, vec3(1.0, 0.72, 0.42), g * 0.5); c = mix(c, bone, cv(sk, w)); vec3 hole = vec3(0.045, 0.015, 0.07);
    vec2 e = p - vec2(0.28, 0.10); float ey = length(e * vec2(1.0, 0.92)) - 0.20; ey = max(ey, e.y - 0.13 - e.x * 0.75); float no = max(p.x * 1.9 - (0.02 - p.y) * 0.8 + 0.02, -0.24 - p.y); float te = max(abs(p.y + 0.46 + jaw * 0.6) - 0.10 - jaw * 0.7, p.x - 0.33); te = max(te, 0.035 + jaw * 0.02 - abs(fract(p.x * 5.0 + 0.5) - 0.5) * 0.2 * (1.0 - step(0.1, jaw) * step(abs(p.y + 0.46 + jaw * 0.6), jaw * 0.7)) - jaw);
    c = mix(c, hole, max(cv(ey, w), max(cv(no, w), cv(te, w)))); vec3 fire = mix(vec3(1.0, 0.30, 0.03), vec3(1.0, 0.75, 0.25), cv(length(e - vec2(-0.02, -0.02)) - 0.07 - 0.05 * g, w)); float on = cv(length(e * vec2(1.0, 0.9)) - 0.06 - 0.12 * g, w) * step(0.04, g) * cv(ey, w); c = mix(c, fire, on); peEm += fire * on * (0.7 + night + vS2.w); return c; }
  if (pat == ${PAT.wallpaper}) { /* hung in 1974 and never regretted */
    vec2 g = uv; g.x += 0.5 * mod(floor(g.y), 2.0); vec2 f = fract(g) - 0.5; float w = max(fwidth(uv.x), fwidth(uv.y)), d = pow(pow(abs(f.x), 3.0) + pow(abs(f.y), 3.0), 0.3333), hot = vS1.z; vec3 br = vec3(0.115, 0.030, 0.014), or_ = mix(vec3(0.95, 0.27, 0.025), vec3(1.0, 0.06, 0.03), hot);
    vec3 c = mix(b, c2, cv(d - 0.45, w)); c = mix(c, br, cv(d - 0.375, w)); c = mix(c, or_, cv(d - 0.30, w)); c = mix(c, c2, cv(d - 0.185, w)); c = mix(c, br, cv(d - 0.10, w)); peEm += or_ * cv(abs(d - 0.2425) - 0.05, w) * hot * (0.35 + 0.25 * sin(vS3.x * 5.0)); return mix(c, (b + c2 + or_) / 3.0, smoothstep(0.4, 0.9, w)); }
  if (pat == ${PAT.cap}) { /* a paper lantern that grew */
    float x = uv.x * 8.0, w = fwidth(x) + 1e-4, ribs = cv(abs(fract(x) - 0.5) - 0.43, w); float win = cv(max(abs(uv.y - 0.34) - 0.20, abs(fract(x) - 0.5) - 0.30 + 0.35 * max(0.0, uv.y - 0.34)), max(fwidth(uv.y), w * 0.4)); vec3 c = mix(b * 0.55, b, ribs); c = mix(c, c2, win); c = mix(c, c2, cv(0.86 - uv.y, fwidth(uv.y)));
    peEm += c2 * win * (0.22 + 0.85 * night + 1.1 * vS2.w); return c; }
  if (pat == ${PAT.auger}) return mix(b, c2, bands(uv.x + uv.y * 3.0, a2));
  if (pat == ${PAT.plate}) { /* armour that heats up from the tail */
    float on = smoothstep(a2 - 0.04, a2 + 0.04, vS1.z * 1.08), w = fwidth(uv.y); vec3 hot = mix(vec3(0.62, 0.03, 0.02), vec3(1.0, 0.22, 0.02), cv(0.45 - uv.y, w)); vec3 c = mix(b, hot, on); vec3 t = mix(c2, vec3(1.0, 0.80, 0.25), on); float m = cv(0.76 - uv.y, w); c = mix(c, t, m); c = mix(c, mix(b * 1.8 + 0.02, vec3(1.0, 0.45, 0.05), on), cv(max(abs(abs(uv.x) - 0.34) - 0.07, uv.y - 0.62), fwidth(uv.x))); peEm += (hot * 0.5 + t * m) * on * (0.45 + 0.4 * night); return c; }
  if (pat == ${PAT.tuft}) return mix(b, c2, cv(0.58 - uv.x, fwidth(uv.x)));
  if (pat == ${PAT.crown}) { peGloss = 1.0; peEm += b * 0.22; return mix(b, c2, cv(0.80 - uv.y, fwidth(uv.y))); }
  if (pat == ${PAT.glow}) { peEm += b * (0.25 + 0.9 * night + 1.2 * vS2.w); return b; }
  if (pat == ${PAT.mask}) { float w = max(fwidth(uv.x), fwidth(uv.y)), x = abs(uv.x); return mix(b, c2, cv(abs(uv.y - 0.02 - 0.16 * x * x) - 0.36 + 0.14 * cv(x - 0.12, w), w)); }
  if (pat == ${PAT.trim}) return mix(b, c2, cv(a2 - uv.y, fwidth(uv.y)));
  if (pat == ${PAT.button}) { float r = length(uv), w = fwidth(r); vec3 c = mix(b, c2, cv(0.74 - r, w)); vec2 q = abs(uv) - 0.20; c = mix(c, b * 0.16, cv(length(q) - 0.115, w)); c = mix(c, IVORY, cv(min(seg(uv, vec2(-0.2), vec2(0.2)), seg(uv, vec2(-0.2, 0.2), vec2(0.2, -0.2))) - 0.055, w)); return c; }
  if (pat == ${PAT.coin}) { float r = length(uv), w = fwidth(r); vec3 c = mix(b, c2, cv(0.76 - r, w)); return mix(c, c2, cv(max(abs(uv.x) - 0.12, abs(uv.y) - 0.42), w)); }
  if (pat == ${PAT.damask}) { vec2 p = vec2(abs(uv.x), uv.y); float w = max(fwidth(uv.x), fwidth(uv.y)); float d = min(length(p - vec2(0.0, 0.1)) - 0.30, length((p - vec2(0.34, -0.12)) * vec2(1.0, 0.7)) - 0.16); return mix(b, c2, cv(d, w)); }
  return b;
}
`;

const COLOR = /* glsl */`
  int pat = int(vPuv.z + 0.5); vec3 b = vCol.rgb * vCol.rgb, c2 = vCol2.rgb * vCol2.rgb; vec2 uv = vPuv.xy; vec3 q = vRest.xyz; peGloss = pat == ${PAT.jelly} ? 0.0 : max(vRest.w, 0.0); gRim = 0.9; gInk = 0.95; float face = 0.0;
  if (pat >= ${PAT.eye} && pat <= ${PAT.mouth} || pat == ${PAT.slit}) { face = 1.0; peGloss = 0.0; gInk = 0.55; if (pat == ${PAT.mouth} && vRest.w > 0.01) { b = drawJelly(b, c2, vec2(vRest.w, 0.0), abs(vCol2.a - 0.6) < 0.04 || abs(vCol2.a - 0.9) < 0.04 ? 0.4 : 0.0, 0.1); gInk = 0.0; if (vCol2.a > 0.85) peGape = 0.40 + 0.06 * sin(vS3.x * 2.2); /* two fangs in jelly: always hungry */ } /* a mouth in jelly: the skin round it goes on */
    b = pat == ${PAT.mouth} ? drawMouth(uv, b, c2, vCol2.a) : drawEye(uv, b, c2, vCol2.a, vRest.w, pat); }
  else {
    if (vS1.x > 0.5 && pat != ${PAT.crown} && pat != ${PAT.jelly} && pat != ${PAT.crystal} && pat != ${PAT.flame} && pat != ${PAT.lit} && !(pat == ${PAT.mouth} && vRest.w > 0.01)) { c2 = mix(c2, GOLD, 0.92); peGloss = min(1.0, peGloss + 0.25); }
    if (vRest.w < -0.01 && pat != ${PAT.jelly} && vS1.x < 0.5) b = peDye(b, -vRest.w); /* dyed cloth */
    if (pat == ${PAT.tuft}) gInk = 0.5;
    if (pat > 0) b = drawPattern(pat, b, c2, vCol2.a, uv);
#ifdef PE_CORE
    if (pat == ${PAT.toad}) { /* whoever this was, the colour stayed: blotches with a dark rim above, a pale belly with a clean border */
      int at = int(vBase + 0.5) + 6; float n = texelFetch(tBones, ivec2(at & ${TEXW - 1}, at / ${TEXW}), 0).w; vec3 own = vec3(floor(n / 65536.0), floor(mod(n, 65536.0) / 256.0), mod(n, 256.0)) / 255.0; own *= own;
      vec2 g = q.xz * 5.2 + vec2(q.y * 2.6, 0.0), i = floor(g), f = fract(g) - 0.5; float h = peH(i + 3.0), d = length(f - (vec2(h, peH(i + 9.0)) - 0.5) * 0.45) - 0.15 - 0.15 * h, w = fwidth(g.x) + fwidth(g.y); d += 9.0 * step(h, 0.28);
      vec3 top = mix(own * b, own * c2, cv(d, w)); top = mix(top, own * c2 * 0.45, cv(abs(d) - 0.035, w)); b = mix(top, mix(own, vec3(1.0, 0.86, 0.60), 0.78), cv(0.5 - vCol2.a, fwidth(vCol2.a))); }
#endif
  }
  b = mix(b * vec3(0.52, 0.48, 0.72), b, mix(1.0, vCol.a, 1.0 - face)); /* painted cooler toward the ground */
  if (face < 0.5 && pat != ${PAT.jelly} && pat != ${PAT.flame} && pat != ${PAT.membrane}) { vec3 N = normalize(vWNrm); float ink = cv(peRim(N, normalize(vWPos - cameraPosition)) - 1.1 * smoothstep(0.15, -0.35, N.y), 1.0) * smoothstep(0.15, -0.10, N.y); b = mix(b, b * 0.22, ink); peEm *= 1.0 - ink; } /* the brush presses harder on the under side */
  float t = vS3.x, sd = vS2.x * 17.0;
  if (vS0.w > 0.01) { /* slowed (up to 0.24): cold feet, the pattern stays; frozen: rime all over, the block of ice itself is in overlay.ts */ float up = cv(0.62 - vWNrm.y - 0.12 * sin(q.x * 11.0 + sd) * sin(q.z * 9.0), 0.05) * (1.0 - face); float cold = max(0.75 * vS0.w * step(0.25, vS0.w) * (1.0 - 0.6 * face), 0.85 * min(1.0, vS0.w * 4.2) * cv(vRest.y - 0.20, 0.02) * (1.0 - face)); b = mix(b, b * 0.40 + vec3(0.26, 0.46, 0.66), cold); b = mix(b, vec3(0.88, 0.96, 1.0), up * step(0.25, vS0.w)); }
  if (vS0.z > 0.01) { /* poison: sour green, violet blooms that wander in steps */ float s = floor(t * 3.0) * 0.7, n = sin(q.x * 9.0 + s + sd) * sin(q.y * 11.0 - s) + sin(q.z * 8.0 + sd) * 0.8; float l = dot(b, vec3(0.3, 0.5, 0.2)); vec3 pc = mix(vec3(0.30, 0.62, 0.05), vec3(0.34, 0.06, 0.50), cv(0.55 - n, fwidth(n))); b = mix(b, pc * (0.40 + 1.2 * l), 0.62 * vS0.z * (1.0 - face)); }
#ifndef PE_FIRE
#define PE_FIRE vec3(1.0, 0.62, 0.08)
#define PE_FIRE_RIM vec3(1.0, 0.16, 0.01)
#endif
  if (vS0.y > 0.01) { /* burning: scorched on top, licked from below, redrawn eight times a second */ float s = floor(t * 8.0), n = q.y * 2.4 + 0.30 * sin(q.x * 9.0 + s * 2.1 + sd) + 0.25 * sin(q.z * 11.0 - s * 1.7); vec3 hot = mix(PE_FIRE_RIM, PE_FIRE, cv(n - 0.42, 0.04)); float m = cv(n - 0.85, 0.05) * vS0.y * (1.0 - face); b = mix(b, b * vec3(0.52, 0.36, 0.34), 0.7 * vS0.y * (1.0 - face)); b = mix(b, hot, m); peEm += hot * m * 0.7; }
  if (vS2.y > 0.01 && face < 0.5) { /* sewn down with red thread */ float a = q.z * 2.6 + q.x * 1.3 + q.y * 0.5, c = q.z * 2.6 - q.x * 1.3 + 0.5; float d = min(max(abs(fract(a) - 0.5) - 0.085, abs(fract((q.x - q.z) * 3.4) - 0.5) - 0.36), max(abs(fract(c) - 0.5) - 0.085, abs(fract((q.x + q.z) * 3.4) - 0.5) - 0.36)); float m = cv(d, fwidth(a)) * vS2.y; b = mix(b, vec3(0.86, 0.02, 0.05), m); peGloss *= 1.0 - m; }
  if (vS2.z > 0.01 && face < 0.5) { /* brittle: white cracks */ vec2 g = q.xz * 3.4 + q.y * 2.0 + sd; vec2 i = floor(g), f = fract(g); float d1 = 9.0, d2 = 9.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(float(x), float(y)); float d = length(o + 0.15 + 0.7 * vec2(peH(i + o), peH(i + o + 7.0)) - f); if (d < d1) { d2 = d1; d1 = d; } else d2 = min(d2, d); } b = mix(b, vec3(0.90, 0.97, 1.0), cv(d2 - d1 - 0.07, fwidth(g.x) + fwidth(g.y)) * vS2.z); }
  diffuseColor.rgb = b;
`;
const LIGHT = /* glsl */`
  reflectedLight.directSpecular *= step(0.001, gRim);
  if (peGloss > 0.02) { /* the drawn highlight: a curved stroke and a dot, always on the side of the light */
    vec3 n = normalize(normal), h = normalize(normalize((viewMatrix * vec4(uCelDir, 0.0)).xyz) + vec3(0.0, 0.0, 1.15)); vec2 e = normalize(h.xy + vec2(1e-4, 2e-4)), d = n.xy - h.xy; vec2 p = vec2(dot(d, vec2(e.y, -e.x)), dot(d, e)); p.y += p.x * p.x * 0.9;
    float w = max(max(fwidth(p.x), fwidth(p.y)), 0.004); vec2 a = abs(p - vec2(-0.03, 0.0)) - vec2(0.19, 0.0); float s = length(vec2(max(a.x, 0.0), p.y)) - 0.058, s2 = length(p - vec2(0.33, 0.0)) - 0.050;
    float m = cv(min(s, s2), w) * step(0.05, n.z) * smoothstep(0.30, 0.12, w); reflectedLight.directSpecular += uCelGlint * m * peGloss * (0.30 + 0.70 * gLit) * (0.65 + 0.35 * diffuseColor.rgb);
  }
`;
const OUT = /* glsl */`
  { vec3 V = normalize(vViewPosition); float f = 1.0 - abs(dot(normalize(normal), V));
    outgoingLight += (diffuseColor.rgb * 0.55 + vec3(0.05, 0.07, 0.13)) * celStep(0.60, f, 0.03) * uNight * 0.75 * step(0.001, gRim); /* moon edge: nothing dark disappears */
    if (vS1.y > 0.01) outgoingLight += mix(vec3(0.25, 0.55, 1.0), vec3(0.75, 0.90, 1.0), celStep(0.80, f, 0.02)) * celStep(0.52 + 0.06 * sin(vS3.x * 2.0), f, 0.02) * vS1.y * 0.8; /* shield: a drawn shell of light */
    vec4 s6 = texelFetch(tBones, ivec2((int(vBase + 0.5) + 6) & ${TEXW - 1}, (int(vBase + 0.5) + 6) / ${TEXW}), 0);
    if (s6.z > 0.01) { /* whoever belongs to the air has a rose edge, and from below it is broad */ float low = dot(normalize(normal), normalize((viewMatrix * vec4(0.0, -1.0, 0.0, 0.0)).xyz)); outgoingLight += vec3(1.0, 0.115, 0.345) * celStep(0.60 - 0.34 * smoothstep(-0.15, 0.55, low), f, 0.03) * s6.z * 0.35 * step(0.001, gRim); }
    if (s6.y > 0.01) { /* the element it wears: a thin edge in its colour, no more */ vec3 mc = s6.x < 1.5 ? vec3(1.0, 0.089, 0.016) : s6.x < 2.5 ? vec3(0.061, 0.527, 1.0) : s6.x < 3.5 ? vec3(0.254, 0.202, 1.0) : vec3(0.159, 0.745, 0.102); outgoingLight = mix(outgoingLight, mc * 1.15, celStep(0.58, f, 0.03) * s6.y * step(0.001, gRim)); }
    if (vS1.x > 0.5) outgoingLight += vec3(1.0, 0.52, 0.10) * celStep(0.50 + 0.05 * sin(vS3.x * 3.0), f, 0.02) * 0.42 * vS1.x; /* gold along the line of the crowned */
    outgoingLight = mix(outgoingLight, outgoingLight * 0.35 + uCelGlint * vec3(0.95, 0.90, 0.80), vS0.x);
    if (vGate > 0.5) { float g = gateLit(vWPos, vGate); outgoingLight = mix(peGlow * 1.8, outgoingLight, max(g, 1.0 - peEye)); }
  }
`;
/**
 * Half out of sight (the Shade): of the body one pixel in seven is left, in an ordered pattern, so nothing has to be sorted and nothing blends; its edge still shows, in strokes of pale light that
 * wander round it; the eyes stay as they are. Goes after COLOR (it asks `peEye`), `veil` is a float 0..1. The crowds of Night Horde can use the same text.
 */
export const PEST_VEIL = (veil: string): string => /* glsl */`
  if (${veil} > 0.002) {
    float k = clamp(${veil}, 0.0, 1.0), nv = abs(dot(normalize(vWNrm), normalize(vWPos - cameraPosition))), turn = atan(vRest.x, vRest.z + 1e-4) * 2.0 + vRest.y * 5.0 - vS3.x * 4.2 + vS2.x * 9.0;
    float walk = sin(turn) + 0.45 * sin(turn * 0.37 + 2.0 + vS3.x), edge = step(nv, 0.42 * smoothstep(-0.35, 0.60, walk)) * step(0.045, diffuseColor.b) * (1.0 - peEye); /* a stroke that swells and thins out; none on what is dark inside */
    float smoke = sin(vRest.y * 9.0 - vS3.x * 2.1 + 1.8 * sin(vRest.x * 6.0 + vS3.x * 0.9)), keep = max(mix(1.0, mix(0.05, 0.23, smoothstep(-0.30, 0.90, smoke)), k), max(edge, peEye)); /* 14 in a hundred, in drifts */
    ivec2 i = ivec2(gl_FragCoord.xy) & 7; int x = i.x ^ i.y, y = i.y, b8 = (x & 1) << 5 | (y & 1) << 4 | (x & 2) << 2 | (y & 2) << 1 | (x & 4) >> 1 | (y & 4) >> 2;
    if ((float(b8) + 0.5) / 64.0 > keep) discard;
    vec3 pale = vec3(0.42, 0.46, 0.95); diffuseColor.rgb = mix(diffuseColor.rgb, mix(mix(diffuseColor.rgb, vec3(0.16, 0.10, 0.55), 0.7 * (1.0 - peEye)), pale, edge), k); peEm += pale * edge * k * (0.18 + 0.30 * uNight) + diffuseColor.rgb * peEye * k * 0.35; peGloss *= 1.0 - k; gInk *= 1.0 - k; gRim *= 1.0 - k;
  }
`;
/** the drawing part of the pest shader, for the crowds of Night Swarm (src/swarm/view/crowd/material.ts), which place and pose their pests in another way */
export const PEST_GLSL = { VARY, FPARS, COLOR, LIGHT };
const pestPatch = (tex: THREE.IUniform): Patch => ({
  key: 'pest-sky-6', uniforms: { tBones: tex }, vertexPars: VPARS, vertexNormal: VNORMAL, vertexPos: VPOS, fragPars: `#define PE_CORE\nuniform highp sampler2D tBones; uniform mat4 modelMatrix; flat varying float vBase; flat varying float vVeil;\n${FPARS}`, fragColor: COLOR + PEST_VEIL('vVeil'),
  fragEmissive: /* glsl */`totalEmissiveRadiance += peEm;`, fragLight: LIGHT, fragOut: OUT,
});

export interface PestMaterials { bones: THREE.IUniform; body: THREE.MeshStandardMaterial; depth: THREE.MeshDepthMaterial }
export function makeMaterials(tex: THREE.Texture): PestMaterials {
  const bones: THREE.IUniform = { value: tex }, body = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }); body.name = 'pest'; Object.assign(body.userData, { ink: 0.95, rim: 0.9, noCaustics: true });
  const gate = gatePatch('vS4.w', 'peEye');
  patchMaterial(body, pestPatch(bones), gate); return { bones, body, depth: depthMaterialFor(body) };
}
