/**
 * The pest material for hundreds: the same drawing as in the tower game (PEST_GLSL), but every individual brings its own place and a handful of numbers, and picks its pose out of the library's texture.
 * Per individual (24 floats): iM0-2 the 3x4 matrix from the kind's own space to the world · iP pose texel, seed, flash, looks (bits) · iQ burning, poisoned, frost, inked · iR anger, mouth, how far out of sight (the Shade), glow
 */
import * as THREE from 'three';
import { depthMaterialFor, patchMaterial, type Patch } from '@/render/patch';
import { PEST_GLSL, PEST_VEIL } from '@/view/pests/shader';
import { PAT } from '@/view/pests/sculpt';
import { SHEET_W } from './library';

/** floats per individual */ export const ROW = 24;
/** iP.w = eyes (EYES, 0..7) + these */ export const LOOK = { ELITE: 8, SHIELD: 16, GOLDEN: 32 } as const;

const VPARS = /* glsl */`
uniform highp sampler2D tSheet; attribute vec4 iM0, iM1, iM2, iP, iQ, iR; attribute float aGloss; attribute vec4 aCol; attribute vec4 aCol2; attribute vec4 aBone; attribute vec2 aUv;
${PEST_GLSL.VARY}flat varying vec4 vS6;
vec4 peR0, peR1, peR2;
vec4 btx(int i){ return texelFetch(tSheet, ivec2(i & ${SHEET_W - 1}, i / ${SHEET_W}), 0); }
void pestBones(){
  int b = int(iP.x + 0.5), p = b + int(aBone.x + 0.5) * 3; peR0 = btx(p); peR1 = btx(p + 1); peR2 = btx(p + 2);
  float w = aBone.z / 255.0; if (w > 0.002) { p = b + int(aBone.y + 0.5) * 3; peR0 = mix(peR0, btx(p), w); peR1 = mix(peR1, btx(p + 1), w); peR2 = mix(peR2, btx(p + 2), w); }
}
vec3 pestDir(vec3 v){ v = vec3(dot(peR0.xyz, v), dot(peR1.xyz, v), dot(peR2.xyz, v)); return vec3(dot(iM0.xyz, v), dot(iM1.xyz, v), dot(iM2.xyz, v)); }
float crBlink(float x){ return x > 0.0 && x < 0.17 ? sin(x / 0.17 * 3.14159) : 0.0; }
`;
const VNORMAL = /* glsl */`pestBones(); objectNormal = normalize(pestDir(objectNormal) + 1e-6);`;
const VPOS = /* glsl */`
#ifndef HAS_NORMAL_
  pestBones();
#endif
  int bits = int(iP.w + 0.5); float sd = iP.y, still = step(0.3, iQ.z), ck = uTime * (1.0 - still) + sd * 40.0, per = 2.6 + 2.4 * sd, bl = fract(ck / per + sd * 7.0) * per; /* its face: every one blinks and glances about in its own time */
  float you = step(0.72, fract(ck * 0.23 + sd * 3.0)), eyes = float(bits & 7);
  vS0 = vec4(iP.z, iQ.xyz); vS1 = vec4((bits & ${LOOK.ELITE}) != 0 ? 1.0 : 0.0, (bits & ${LOOK.SHIELD}) != 0 ? 1.0 : 0.0, 0.0, iR.y); vS2 = vec4(sd, 0.0, 0.0, iR.w);
  vS3 = vec4(ck, eyes, clamp(max(crBlink(bl), sd > 0.5 ? crBlink(bl - 0.26) : 0.0) * 1.25, 0.0, 1.0) * (1.0 - still), iR.x);
  vS4 = vec4(mix(0.35 * sin(floor(ck * 0.9 + sd * 5.0) * 2.4), -0.5 * sign(iM0.z), you), mix(-0.12 + 0.2 * sin(floor(ck * 0.7 + sd * 9.0) * 1.7), 0.55, you), 1.0 - 0.45 * still - 0.35 * iQ.x, 0.0);
  vS6 = vec4(iQ.w, (bits & ${LOOK.GOLDEN}) != 0 ? 1.0 : 0.0, iR.z, 0.0);
  vRest = vec4(position, aGloss); vCol = aCol; vCol2 = aCol2; vPuv = vec3(aUv, aBone.w);
  vec4 q = vec4(dot(peR0, vec4(position, 1.0)), dot(peR1, vec4(position, 1.0)), dot(peR2, vec4(position, 1.0)), 1.0);
  if (aBone.w > ${PAT.tuft - 0.5} && aBone.w < ${PAT.tuft + 0.5}) q.y += 0.018 * sin(ck * 2.6 + position.x * 9.0 + position.z * 7.0) * aUv.x * aUv.x;
  transformed = vec3(dot(iM0, q), dot(iM1, q), dot(iM2, q));
  if (aBone.w > ${PAT.crown - 0.5} && aBone.w < ${PAT.crown + 0.5} && vS1.x < 0.5) transformed = vec3(iM0.w, -90.0, iM2.w); /* only fine specimens wear one */
`;
/* our own fire is gold in this game: orange and red belong to what hurts the players */ const COLOR = /* glsl */`
#define PE_FIRE vec3(1.0, 0.86, 0.30)
#define PE_FIRE_RIM vec3(0.95, 0.50, 0.01)
${PEST_GLSL.COLOR}
  if (vS6.y > 0.5) { float l = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15)); diffuseColor.rgb = mix(diffuseColor.rgb, GOLD * (0.30 + 1.15 * l), 0.86 * (1.0 - face)); peGloss = max(peGloss, 0.9 * (1.0 - face)); peEm += GOLD * 0.10 * (1.0 - face); }
  if (vS6.x > 0.01) { /* marked by the quill: ink has run down over it and glows at its edge */ float d = q.y * 2.6 - 0.95 + 0.42 * sin(q.x * 7.0 + sd) + 0.30 * sin(q.z * 8.0 - sd), w = fwidth(d) + 0.02; float in_ = cv(-d, w) * vS6.x * (1.0 - face); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.030, 0.200), in_ * 0.88); peEm += vec3(0.42, 0.16, 1.0) * cv(abs(d) - 0.13, w) * vS6.x * (1.0 - face) * 0.8; }
${PEST_VEIL('vS6.z')}`;
const OUT = /* glsl */`
  { vec3 V = normalize(vViewPosition); float f = 1.0 - abs(dot(normalize(normal), V));
    outgoingLight += (diffuseColor.rgb * 0.62 + vec3(0.075, 0.115, 0.215)) * celStep(0.55, f, 0.03) * uNight * uEdge.x * step(0.001, gRim) + diffuseColor.rgb * uEdge.y; /* a cool edge of moon, and in the darkest hour a little light of their own: the crowd stands out from the ground */
    if (vS1.x > 0.5) outgoingLight += vec3(1.0, 0.52, 0.10) * celStep(0.50 + 0.05 * sin(vS3.x * 3.0), f, 0.02) * 0.42; /* fine specimens wear a golden edge */
    if (vS1.y > 0.01) outgoingLight += mix(vec3(0.25, 0.55, 1.0), vec3(0.75, 0.90, 1.0), celStep(0.80, f, 0.02)) * celStep(0.52 + 0.06 * sin(vS3.x * 2.0), f, 0.02) * vS1.y * 0.8;
    outgoingLight = mix(outgoingLight, outgoingLight * 0.35 + uCelGlint * vec3(0.95, 0.90, 0.80), vS0.x);
  }
`;
export interface CrowdMaterials { body: THREE.MeshStandardMaterial; depth: THREE.MeshDepthMaterial; /** x the night's cool edge of light, y how much they glow of themselves */ edge: { value: THREE.Vector2 } }
export function crowdMaterials(sheet: THREE.Texture): CrowdMaterials {
  const body = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), edge = { value: new THREE.Vector2(1, 0) }; body.name = 'swarm pest'; Object.assign(body.userData, { ink: 0.95, rim: 0.9, noCaustics: true });
  const patch: Patch = { key: 'swarm-pest-4', uniforms: { tSheet: { value: sheet }, uEdge: edge }, vertexPars: VPARS, vertexNormal: VNORMAL, vertexPos: VPOS, fragPars: `${PEST_GLSL.FPARS}\nflat varying vec4 vS6; uniform vec2 uEdge;`, fragColor: COLOR, fragEmissive: /* glsl */`totalEmissiveRadiance += peEm;`, fragLight: PEST_GLSL.LIGHT, fragOut: OUT };
  patchMaterial(body, patch); return { body, depth: depthMaterialFor(body), edge };
}
