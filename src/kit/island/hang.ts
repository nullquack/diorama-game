/**
 * Light and air for everything that hangs in the sky: rock, green, crystal. Near the ground it stands in the same sun and the same cast shadows as the level;
 * further down the light comes from the side, as on the clouds (a root lit by the real high sun would be one dark lump), the clouds throw light back up, and distance fades into the sky.
 *   uniforms: hangUniforms({ mine })      vertex: `${HANG_VERT} … vec3 p = hang(position, bobAttribute);`      fragment: `${HANG_FRAG} … c = hangFar(c, p);`
 */
import * as THREE from 'three';
import { U } from '@/render/shared';
import { CEL_GLSL, CEL_UNIFORMS } from '@/render/cel';
import { SUN_SHADOW_GLSL, SUN_SHADOW_UNIFORMS } from '@/render/sunshadow';
import { PAINTED_SKY_GLSL, PAINTED_SKY_UNIFORMS } from '@/render/painted';

/** x: how much brighter the crystals of the island burn, −1 out … 0 as ever … 1 ablaze. y: how wide awake the lights of the far islands are, 0..1. One for all: there is only one island at a time */
export const BLAZE = { value: new THREE.Vector2(0, 0) };
export const blaze = (k: number, answer = 0): void => { BLAZE.value.set(k, answer); };
export const hangUniforms = (mine: Record<string, THREE.IUniform> = {}): Record<string, THREE.IUniform> => ({ ...CEL_UNIFORMS, ...SUN_SHADOW_UNIFORMS, ...PAINTED_SKY_UNIFORMS, uCamPos: U.uCamPos, uNight: U.uNight, uBlaze: BLAZE, ...mine });
/** what floats rises and sinks as one: amount in centi-units in front of the comma, phase behind it. 0 = stands still */
export const bob = (amount: number, phase: number): number => (amount > 0 ? Math.round(amount * 100) + Math.min(0.999, Math.max(0, phase)) : 0);
export const HANG_VERT = /* glsl */`
uniform float uTime;
vec3 hang(vec3 p, float b){ float a = floor(b) * 0.01, f = fract(b) * 6.2832; p.y += a * sin(uTime * (0.34 + 0.05 * sin(f * 3.0)) + f); p.x += a * 0.35 * sin(uTime * 0.21 + f * 1.7); return p; }
`;
export const HANG_FRAG = /* glsl */`
precision highp float; uniform vec3 uCamPos; uniform float uNight; uniform vec2 uBlaze;
${CEL_GLSL}${SUN_SHADOW_GLSL}${PAINTED_SKY_GLSL}
/** 0 at the height of the ground .. 1 well below it */
float hangDeep(float y){ return smoothstep(0.8, -6.5, y); }
vec3 hangLight(vec3 p){ return normalize(mix(uCelDir, pkSide(-vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2])), hangDeep(p.y))); }
float hangSun(vec3 p){ float k = smoothstep(-0.8, -3.2, p.y); return k > 0.995 ? 1.0 : mix(sunShadow(p), 1.0, k); }
/** two tones and the light the clouds throw back. ao 0..1 */
vec3 hangPaint(vec3 alb, vec3 n, vec3 p, float ao, out float lit){
  lit = celRamp(min(celForm(dot(n, hangLight(p))) * mix(0.72, 1.0, ao), hangSun(p))); float low = smoothstep(0.35, -0.75, n.y) * hangDeep(p.y);
  vec3 c = celPaint(alb * mix(vec3(0.50, 0.46, 0.70), vec3(1.0), ao), lit, n.y); return c + celDeep(alb) * mix(uPkShade, uPkLit, 0.35) * (0.20 * low + 0.05) * ao * (1.0 - 0.6 * lit);
}
vec3 hangFar(vec3 c, vec3 p){ vec3 v = p - uCamPos; float l = length(v); return mix(c, pkAir(v / l), pkHaze(l)); }
`;
