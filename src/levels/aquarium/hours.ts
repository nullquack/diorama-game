/**
 * The hours of a sea in the sky. `fog.color` is the colour of the water itself: luminous turquoise by day, jade under a low sun, plum at dusk, clear deep blue at night with the coral switched on. The sky is the open one outside.
 */
import type * as THREE from 'three';
import { patchMaterial, type Patch } from '@/render/patch';
import type { AtmoKey } from '../types';

/**
 * Sand under a blue moon turns grey, and grey is the colour of stone. Here the night has its own sand: pale, warm, rose like the inside of a shell, exactly as light as before (the weights below keep the luminance). It comes with the coral at dusk, when the light itself is rose: then only blue is added, or the sand would turn to salmon.
 * Only what is walked on and built on is touched: the road and the plots of the ground, and the rim and ripples that lie on them.
 */
export function nightSand(mat: THREE.Material, ground = false): void {
  patchMaterial(mat as THREE.MeshStandardMaterial, ...((mat.userData.patches as Patch[] | undefined) ?? []), { key: ground ? 'pearl-ground' : 'pearl-paint', fragColor: /* glsl */`${ground ? 'vec2 f_ = texture2D(tField, (vWPos.xz - uRect.xy)/uRect.zw).xy; float k_ = max(smoothstep(0.08, -0.04, f_.x), smoothstep(0.30, 0.02, f_.y));' : 'float k_ = 1.0;'} diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.99, 0.965, 1.32), vec3(1.40, 0.865, 1.12), smoothstep(0.60, 1.0, uNight)), k_*smoothstep(0.20, 0.70, uNight));` });
}

type K = Partial<Omit<AtmoKey, 'fog' | 'grade' | 't'>> & { fog?: Partial<AtmoKey['fog']>; grade?: AtmoKey['grade'] };
const key = (t: number, water: string, o: K): AtmoKey => ({
  t, sunAz: 28, sunEl: 62, sunColor: '#fff4dc', sunI: 4.8, skyTop: '#2f86d0', skyMid: '#7cc8ee', skyLow: '#d8f2f0', skyI: 1.0, bounce: '#e0b48c', exposure: 1.04, night: 0, clouds: 0.1, back: { top: '#3f7f96', low: '#7fb4b0' }, ...o,
  fog: { density: 0.0004, y: 4, h: 14, g: 0.6, rays: 0, noise: 0, ...o.fog, color: water }, grade: { sat: 1.05, contrast: 1.0, tint: '#ffffff', lift: '#00060a', vignette: 0.22, bloom: 0.8, ...o.grade },
});
const night: K = { sunAz: 30, sunEl: 58, sunColor: '#a8c8ff', sunI: 1.9, skyTop: '#16357c', skyMid: '#2f62ac', skyLow: '#5a94c4', skyI: 1.3, bounce: '#2c5a80', exposure: 1.22, night: 1, grade: { sat: 1.06, contrast: 1.0, lift: '#02040a', vignette: 0.30, bloom: 1.3 } };
export const ATMOSPHERE: AtmoKey[] = [
  key(0, '#4fd2c6', { sunAz: 42, sunEl: 46, sunColor: '#ffeab8', sunI: 4.6, skyLow: '#e6f6ea' }),                                                          // morning: fresh, a little green, long nets of light
  key(0.2, '#43c4cc', { sunEl: 64, sunColor: '#fff8e8', sunI: 4.9 }),                                                                                       // noon: white-gold on turquoise
  key(0.40, '#48c8b8', { sunAz: -40, sunEl: 44, sunColor: '#ffe2a0', sunI: 5.2, skyTop: '#4a70c8', skyMid: '#8fb0dc', skyLow: '#ffdcae' }),                   // late: jade water, honey sand
  key(0.54, '#4aa4b8', { sunAz: -64, sunEl: 28, sunColor: '#ffb066', sunI: 5.0, skyTop: '#4a70c8', skyMid: '#9a98d8', skyLow: '#ffc09a', bounce: '#c08a78', night: 0.15, grade: { bloom: 1.0 } }),     // golden hour through the side of the drop
  key(0.62, '#6a78c8', { sunAz: -40, sunEl: 36, sunColor: '#e8a4d0', sunI: 3.0, skyTop: '#2f48a0', skyMid: '#6a64b4', skyLow: '#d488b0', skyI: 1.15, bounce: '#7a5a8a', exposure: 1.14, night: 0.62, grade: { lift: '#04020c', bloom: 1.1 } }),   // plum, and the first coral already on
  key(0.70, '#2f7ad0', night), key(0.90, '#2f7ad0', { ...night, sunAz: 22, sunEl: 60 }),
  key(1, '#5cc4c4', { sunAz: 62, sunEl: 30, sunColor: '#ffc8a0', sunI: 4.4, skyTop: '#4a86cc', skyMid: '#98c4e0', skyLow: '#ffd0b0', night: 0.08 }),       // the sun finds the crown of the water first
];
