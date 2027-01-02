/**
 * How pests come out of the dark. One small file that the pest shaders include; gates.ts fills the uniforms.
 *
 * Every gate has a mouth: a plane across the road at arc length `s`. For a pest that is on its way through:
 *   - what is deeper inside than the dark reaches is not drawn at all, so nothing ever sticks out through a wall or the slab edge;
 *   - closer to the mouth it takes the colour of the dark, in drawn steps that stand still in the world while the pest walks through them
 *     (eyes may keep glowing: give them `max(lit, eye)`), so a long centipede comes out leg by leg and nothing pops;
 *   - what is wider or taller than the opening squeezes through it and springs back to full size outside.
 *
 * Use:  gate = gateIndex(air, path, s, halfLength)   per pest and frame, 0 = not at a gate: everything below then does nothing
 *       patchMaterial(mat, pestPatch, gatePatch('<GLSL expression for that number>'))   (after the patch that places the vertices)
 */
import * as THREE from 'three';
import type { Patch } from '@/render/patch';
import { clamp01, smooth } from '@/core/math';
import type { EnemyId } from '@/sim/types';

export const MAX_GATES = 10;
const v4 = (): { value: THREE.Vector4[] } => ({ value: Array.from({ length: MAX_GATES }, () => new THREE.Vector4(0, -999, 0, 0)) });
/** A = mouth x, y, z (threshold of a ground gate, middle of an air gate), 0 ground | 1 air · B = sin, cos of the way out, half width, height · C = colour of the dark (linear), how deep a pest can be seen */
export const GATE_U = { uGateA: v4(), uGateB: v4(), uGateC: v4() };
/** arc length of each mouth, y of its middle for flyers; index = path, or roads + air path */
const mouthS = new Float32Array(MAX_GATES), mouthY = new Float32Array(MAX_GATES); let roads = 0, count = 0;

export interface GateMouth { x: number; y: number; z: number; heading: number; w: number; h: number; s: number; air: boolean; dark: THREE.Color; depth: number }
/** Called once per run by the gates view: roads first, then the air routes. */
export function setGateMouths(list: readonly GateMouth[], nRoads: number): void {
  roads = nRoads; count = Math.min(MAX_GATES, list.length);
  for (let i = 0; i < count; i++) {
    const g = list[i]; mouthS[i] = g.s; mouthY[i] = g.y;
    GATE_U.uGateA.value[i].set(g.x, g.y, g.z, g.air ? 1 : 0); GATE_U.uGateB.value[i].set(Math.sin(g.heading), Math.cos(g.heading), g.w / 2, g.h); GATE_U.uGateC.value[i].set(g.dark.r, g.dark.g, g.dark.b, g.depth);
  }
}
/** Which gate a pest is passing: 1 + index, or 0 once all of it is well outside. `half` = half its length in units (all of it for a centipede, whose place on the road is its head). */
export function gateIndex(air: boolean, path: number, s: number, half = 1): number { const i = air ? roads + path : path; return i < count && s < mouthS[i] + half + 2.4 ? i + 1 : 0; }
/** Flyers: from the height of the opening to the height they fly at, over the first few units. */
export function gateLift(gate: number, s: number, y: number): number { if (!gate || GATE_U.uGateA.value[gate - 1].w < 0.5) return y; const i = gate - 1; return mouthY[i] + (y - mouthY[i]) * smooth(mouthS[i] + 0.2, mouthS[i] + 5.5, s); }
/** Is it time for the doors to fly open? A quarter of a second before the first one is out, but never later than a moment before the front of a body touches the planks: a big or slow one fills the doorway long before its middle has passed it.
 *  `gap` = units from the front of the foremost to the doorway (Infinity when nobody is in there), `speed` = how fast it walks. A boss is allowed to hammer on the door first. */
export const doorDue = (since: number, dur: number, gap: number, speed: number, boss: boolean): boolean => since >= dur - 0.25 || (gap < 0.22 * Math.max(1, speed) && since > (boss ? dur * 0.6 : 0));
/** how far in front of its middle a body reaches */ export const frontOf = (radius: number, scale: number): number => radius * 1.25 * scale + 0.15;
/** A star balloon is too tall for a low opening: it comes out folded and fills with air over the first three units. A factor for the size it is drawn in; 1 for everybody else. */
export function gateSize(type: EnemyId, gate: number, s: number): number { if (type !== 'balloon' || !gate || GATE_U.uGateB.value[gate - 1].w >= 2) return 1; const m = mouthS[gate - 1]; return 0.55 + 0.45 * smooth(m, m + 3, s); }
/** 0 in the dark … 1 half a unit out: for contact shadows, health bars, badges. */
export function gateShown(gate: number, s: number): number { return gate ? clamp01((s - mouthS[gate - 1]) / 0.5) : 1; }

const COMMON = /* glsl */`
uniform vec4 uGateA[${MAX_GATES}]; uniform vec4 uGateB[${MAX_GATES}]; uniform vec4 uGateC[${MAX_GATES}];
`;
const VERT = /* glsl */`${COMMON}flat varying float vGate;
float gateSoft(float x, float m){ return m * tanh(x / m); }
vec3 gateSqueeze(vec3 p, float g){
  if (g < 0.5) return p; int i = int(g - 0.5); vec4 A = uGateA[i], B = uGateB[i]; vec2 r = p.xz - A.xz;
  float d = dot(r, B.xy), l = r.x * B.y - r.y * B.x, near = 1.0 - smoothstep(B.z + 2.5, B.z + 4.5, abs(l)); if (near <= 0.0) return p;
  float k = (1.0 - smoothstep(0.05, 1.7, d)) * near, m = max(0.2, B.z * 0.94); l = mix(l, gateSoft(l, m), k);
  float y = p.y - A.y; y = A.w > 0.5 ? mix(y, gateSoft(y, B.w * 0.47), k) : mix(y, y < 0.0 ? y : gateSoft(y, B.w * 0.96), k);
  vec3 q = vec3(A.x + B.x * d + B.y * l, A.y + y, A.z + B.y * d - B.x * l);
#ifndef HAS_NORMAL_
  if (d < -0.4) q.y -= 200.0; /* shadow pass: what is inside casts none */
#endif
  return q;
}
`;
const FRAG = /* glsl */`${COMMON}flat varying float vGate;
/* 0 in the dark, 1 in daylight, in four painted steps; drops what is deeper in than one can see */
float gateLit(vec3 p, float g){
  if (g < 0.5) return 1.0; int i = int(g - 0.5); vec4 A = uGateA[i], B = uGateB[i]; float D = uGateC[i].w; vec2 r = p.xz - A.xz; float d = dot(r, B.xy);
  if (abs(r.x * B.y - r.y * B.x) > B.z + 4.0) return 1.0; if (d < -D) discard;
  float t = (d + D) / (D + 0.35) + 0.035 * sin(p.y * 6.0 + p.x * 2.0) * sin(p.z * 3.1 - p.y * 2.3), w = fwidth(t) * 0.75 + 0.002;
  return 0.30 * smoothstep(0.36 - w, 0.36 + w, t) + 0.34 * smoothstep(0.66 - w, 0.66 + w, t) + 0.36 * smoothstep(0.93 - w, 0.93 + w, t);
}
vec3 gateDark(float g){ return uGateC[int(max(g, 1.0) - 0.5)].rgb; }
`;
/** Goes last in `patchMaterial(mat, …, gatePatch('vS4.x'))`: `gate` is any GLSL float in the vertex stage that holds gateIndex(). `eye`: fragment expression 0..1 for what keeps glowing in the dark. */
export function gatePatch(gate: string, eye = '0.0'): Patch {
  return {
    key: `gate:${gate}:${eye}`, uniforms: GATE_U as unknown as Record<string, THREE.IUniform>, vertexPars: VERT, fragPars: FRAG,
    vertexPos: /* glsl */`vGate = ${gate}; transformed = gateSqueeze(transformed, vGate);`,
    fragOut: /* glsl */`float gk = max(gateLit(vWPos, vGate), ${eye}); outgoingLight = mix(gateDark(vGate), outgoingLight, gk);`,
  };
}
/** the same as text, for shaders that are not patched */
export const GATE_VERT = VERT, GATE_FRAG = FRAG;
