/**
 * Blessings you can see: every one a Warden has taken is a small star in a slow ring at hip height, in the colour of its kind, newest first, ten at most.
 * Gold ones are half as large again. A star flares when its blessing does something. The familiar is the one that leaves the ring.
 * The ring is measured from the figure itself, so it fits whoever wears it: no table of heroes to keep.
 */
import * as THREE from 'three';
import { clamp01, damp, lerp, TAU } from '@/core/math';
import { LAYER, U } from '@/render/shared';
import { CHARMS } from '@/content/charms';
import type { HeroId } from '@/sim/types';
import { FX } from '../fx/common';
import type { FigureBuilder } from './builder';
import type { BoneDef } from './rig';
import type { Dims, HeroFigure } from './figure';

/** the kinds of docs/round4/growth.md, and what they were called before */
export const KIND_COLOR: Record<string, string> = { plain: '#e8ecf8', style: '#ff8a5c', ability: '#8fb4ff', evolution: '#8fb4ff', element: '#ffffff', fire: '#ff7a3c', frost: '#8fe2ff', spark: '#ffe45c', storm: '#ffe45c', wild: '#8fe070', reaction: '#ff7ad0', partner: '#ff7ad0', tower: '#7fe0b0', coin: '#ffc93c', hearth: '#9fe4ff', lamp: '#9fe4ff', own: '#ffffff', pact: '#e0364c' };
const ELEMENTS = ['fire', 'frost', 'spark', 'storm', 'wild'];
interface Blessing { color: string; gold: boolean; free: boolean }
const known = new Map<string, Blessing>();
/** colour and weight of a blessing; also for the ring in menus */
export function blessing(id: string): Blessing {
  let b = known.get(id); if (b) return b; const c = (CHARMS as Record<string, { kind: string; rarity: number; tags?: readonly string[] } | undefined>)[id], el = c?.kind === 'style' || c?.kind === 'element' ? c.tags?.find((t) => ELEMENTS.includes(t)) : undefined;
  known.set(id, b = { color: id === 'papercrane' ? '#ffdf8c' : KIND_COLOR[el ?? c?.kind ?? 'plain'] ?? '#ffffff', gold: c?.rarity === 2, free: id === 'papercrane' || id === 'followingrain' }); return b;
}
/** nothing is tied to the body any more */
export const charmBones = (_hero: HeroId, _d: Dims): BoneDef[] => [];
export function buildCharms(_b: FigureBuilder, _d: Dims): void { /* the stars are drawn on their own */ }

/** most stars in a ring, and the lights that fly free */ const MAX = 10, FREE = 2, N = MAX + FREE;
const VS = /* glsl */`
attribute vec4 aStar; attribute vec3 aHue; varying vec2 vQ; varying vec4 vS; varying vec3 vC;
void main(){ vQ = position.xy; vS = aStar; vC = aHue; vec3 c = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float s = length(modelMatrix[0].xyz) * aStar.x; vec4 p = viewMatrix * vec4(c, 1.0); s *= 1.0 + 0.34 * smoothstep(7.0, 15.0, -p.z * projectionMatrix[1][1] * 0.27); /* a third larger from where a run is seen */ p.xy += position.xy * s; p.z += s * 0.15; gl_Position = projectionMatrix * p; if (aStar.x < 0.001) gl_Position = vec4(0.0, 0.0, 9.0, 1.0); }`;
const FS = /* glsl */`
uniform float uTime, uInvExp; varying vec2 vQ; varying vec4 vS; varying vec3 vC;
float star(vec2 p, float r){ p = abs(p); return pow(sqrt(p.x) + sqrt(p.y), 2.0) - r; }
void main(){
  float a = vS.y, c = cos(a), s = sin(a), f = vS.z, d; vec2 p = mat2(c, -s, s, c) * vQ;
  if (vS.w > 0.5) { // a light with wings: a body like a drop, two blades that beat
    vec2 q = vQ; float beat = sin(uTime * 15.0 + vS.y * 3.0), x = abs(q.x), up = q.y - x * (0.55 + 0.55 * beat) * (1.0 - x * 0.5); d = min(length(q * vec2(1.35, 1.0) + vec2(0.0, 0.02)) - 0.17, max(abs(up - 0.05 * sin(x * 7.0)) - 0.13 * sqrt(max(0.0, 1.0 - x / 0.66)) * smoothstep(0.0, 0.14, x), x - 0.66));
  } else d = min(star(p, 0.62), star(mat2(0.7071, -0.7071, 0.7071, 0.7071) * p, 0.24 + 0.30 * f));
  float w = max(fwidth(d), 0.004), body = 1.0 - smoothstep(-w, w, d), rim = 1.0 - smoothstep(-w, w, d - 0.055), r = length(vQ), halo = pow(max(0.0, 1.0 - r), 3.0) * (0.30 + 0.9 * f), cr = vS.w > 0.5 ? 0.055 : 0.10, core = 1.0 - smoothstep(cr, cr + 2.0 * fwidth(r), r - 0.10 * f);
  vec3 deep = vC * vC * 0.55, col = mix(mix(deep, vC * 1.10, body), vec3(1.0, 1.0, 0.96) * (1.15 + 0.6 * f), max(core, body * (1.0 - smoothstep(-0.34, -0.26, d)))); float al = max(rim, body);
  gl_FragColor = vec4((col * al + vC * halo * (1.0 - al)) * uInvExp, al + halo * 0.15 * (1.0 - al)); if (gl_FragColor.a < 0.003) discard;
}`;
let quad: THREE.PlaneGeometry | null = null, paint: THREE.ShaderMaterial | null = null;
const v = new THREE.Vector3(), mt = new THREE.Matrix4(), c = new THREE.Color();
interface Star { id: string; b: Blessing; /** where it is, figure space */ p: THREE.Vector3; /** grown 0..1 */ g: number; /** seconds since it did something */ hit: number; /** angle in the ring */ a: number; fly: number; live: boolean; going: boolean }

/** The ring around one Warden. Call `update` once a frame after the figure has its pose. */
export class CharmRack {
  /** 0..1 how much light the ring gives, for the view's light pool */ lamp = 0;
  private stars: Star[] = []; private key = ''; private mesh: THREE.InstancedMesh | null = null; private star!: THREE.InstancedBufferAttribute; private hue!: THREE.InstancedBufferAttribute; private turn = 0;
  constructor(readonly hero: HeroId) {}
  /** what the Warden has taken so far, oldest first; copies count as one brighter star */
  set(charms: readonly string[]): void {
    const key = charms.join(); if (key === this.key) return; this.key = key; const ids = [...new Set(charms)].reverse(), free = ids.filter((i) => blessing(i).free).slice(0, FREE), ring = ids.filter((i) => !blessing(i).free).slice(0, MAX), want = [...free, ...ring];
    for (const s of this.stars) s.going = !want.includes(s.id); for (const id of want) if (!this.stars.some((s) => s.id === id)) this.stars.push({ id, b: blessing(id), p: new THREE.Vector3(), g: 0, hit: 9, a: -1, fly: Math.random() * 6, live: false, going: false });
    this.stars.sort((p, q) => want.indexOf(p.id) - want.indexOf(q.id));
  }
  /** this one just did something */
  flare(id: string): void { const s = this.stars.find((q) => q.id === id); if (s) s.hit = 0; }
  /** where its star is, in the world: for the card that turns to light and goes there */
  where(id: string, f: HeroFigure, out: THREE.Vector3): THREE.Vector3 { const s = this.stars.find((q) => q.id === id); return f.pivot.localToWorld(s?.live ? out.copy(s.p) : out.set(0, f.d.hipY, 0)); }
  update(f: HeroFigure, dt: number): void {
    const n = this.stars.length; if (!n) { (this.mesh ?? this.make(f)).visible = false; this.lamp = 0; return; /* there from the start, hidden: so its program is made behind the loading page and not at the first blessing */ } const m = this.mesh ?? this.make(f); m.visible = true; if (m.parent !== f.pivot) f.pivot.add(m);
    const hip = f.rig.pos[f.bi.hips], tele = f.frame.teleport, ring = this.stars.filter((s) => !s.b.free && !s.going), R = Math.max(0.44, f.d.hipW * 2 + 0.34); this.turn = (this.turn + dt * (0.50 + 0.5 * f.mv)) % TAU; let lamp = 0;
    this.stars.forEach((s, i) => {
      s.g = damp(s.g, s.going ? 0 : 1, s.going ? 12 : 5, dt); s.hit += dt; const big = s.b.gold ? 1.5 : 1, fl = Math.exp(-s.hit * 7) * (1 - Math.exp(-s.hit * 90)) * 1.25;
      if (s.b.free) { s.fly += dt; const t = s.fly; v.set((i ? -1 : 1) * (0.46 + 0.10 * Math.sin(t * 0.9)), hip.y + 0.78 + 0.07 * Math.sin(t * 2.1), -0.18 + 0.20 * Math.cos(t * 0.7)); }
      else { const k = ring.indexOf(s), at = this.turn + (k < 0 ? s.a : (k / Math.max(3, ring.length)) * TAU); if (s.a < 0) s.a = (k / Math.max(3, ring.length)) * TAU; v.set(Math.sin(at) * R, hip.y + 0.02 + 0.045 * Math.sin(at * 2 + this.turn * 1.7) + 0.05 * fl, Math.cos(at) * R); }
      // in the ring, but a little late: running draws it out like a comet
      if (!s.live || tele) { s.p.copy(v); s.live = true; } else { s.p.applyMatrix4(f.frame.m); s.p.lerp(v, 1 - Math.exp(-(s.b.free ? 4.5 : 11 - 0.5 * i) * dt)); if (s.p.distanceTo(v) > 0.5) s.p.sub(v).setLength(0.5).add(v); }
      const size = clamp01(s.g) * (s.b.free ? 0.24 : 0.135 * big) * (1 + 0.9 * fl) * (1 + 0.07 * Math.sin(f.t * 5 + i * 2.4)); m.setMatrixAt(i, mt.makeTranslation(s.p.x, s.p.y, s.p.z)); this.star.setXYZW(i, size, 0.30 * Math.sin(f.t * 1.3 + i * 1.9), clamp01(fl), s.b.free ? 1 : 0); c.set(s.b.color); this.hue.setXYZ(i, c.r, c.g, c.b); lamp += s.g * (s.b.free ? 0.30 : 0.05 * big) + fl * 0.2;
    });
    for (let i = this.stars.length - 1; i >= 0; i--) if (this.stars[i].going && this.stars[i].g < 0.02) this.stars.splice(i, 1);
    m.count = Math.min(N, n); m.instanceMatrix.needsUpdate = this.star.needsUpdate = this.hue.needsUpdate = true; this.lamp = Math.min(1, lerp(0, lamp, 0.8));
  }
  private make(f: HeroFigure): THREE.InstancedMesh {
    quad ??= new THREE.PlaneGeometry(2, 2); paint ??= new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uInvExp: FX.uInvExp }, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    const g = quad.clone(); this.star = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.hue = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); g.setAttribute('aStar', this.star); g.setAttribute('aHue', this.hue);
    const m = this.mesh = new THREE.InstancedMesh(g, paint, N); m.layers.set(LAYER.FX); m.frustumCulled = false; m.renderOrder = 6; m.name = 'blessings'; m.castShadow = m.receiveShadow = false; f.pivot.add(m); return m;
  }
  dispose(): void { if (this.mesh) { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.dispose(); this.mesh = null; } }
}
