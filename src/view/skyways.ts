/**
 * The ways through the air: a ribbon from every gate in the sky to the Hearth, with pairs of chevrons sliding the way they fly (docs/round4/monsters.md, 12.4). It grows out of the gate when the calm begins, lies there quietly while you build, wakes in the last ten seconds and stands strong when the first of them is out.
 * All ways are one mesh, drawn twice: once as it is, and once where something stands before it, faint and only the chevrons, so that the way can be followed behind a church. What is coming on them stands on the wall (`skyUi`, from game/skynews.ts), and this system is the one that makes sure it does, every frame.
 */
import * as THREE from 'three';
import { clamp01, damp, lerp } from '@/core/math';
import { reachesAir } from '@/content/towers';
import { hangSky, skyLook, SOON, type SkyRoute } from '@/game/skynews';
import type { LevelDef } from '@/levels/types';
import { LAYER } from '@/render/shared';
import { Path, gateS } from '@/sim/path';
import { FX, PREMUL } from './fx/common';
import { plotUi } from './towers/ui';
import type { ViewCtx, ViewSystem } from './types';

/** so many ways at most in one draw */ const MOST = 4;
/** units: above what lies below · between two cross-sections · so far from the Hearth it ends · so long it comes down from the height of the gate · narrower at both ends · radius of the ring it ends in */
const HIGH = 2.3, STEP = 0.5, SHORT = 2.5, SLIDE = 4, TAPER = 3, RING = 0.5;
/** it leans so much toward whoever looks, degrees */ const LEAN = 20;
/** half the width: as always, when they are soon here, and for a boss */ const WIDE = { rest: 0.6, soon: 0.75, boss: 1.1 };
/** seconds: fading, growing out of the gate, being new in the calm, standing strong when the first is out */ const FADE = 0.6, GROW = 0.9, FRESH = 6, STRONG = 4;
/** how strong it is: new · at rest · just before they come, and after that · the same when the warning is the plain one */ const LOOK = { coming: 0.38, quiet: 0.18, soon: 0.75, here: 0.2, plain: 0.42 };

/** The line of one way: middle, and the direction to its left edge, for every half unit from the mouth on. Pure; also for tests. */
export function skyline(def: Pick<LevelDef, 'airPaths' | 'height' | 'waterY' | 'lamp' | 'camera'>, k: number): { at: [number, number, number][]; side: [number, number, number][]; length: number } {
  const d = def.airPaths[k], path = new Path(d.pts, d.width), s0 = gateS(d); let s1 = path.length; for (const q = { x: 0, z: 0, tx: 0, tz: 0 }; s1 > s0 + 6; s1 -= 0.25) { path.at(s1, 0, q); if (Math.hypot(q.x - def.lamp.x, q.z - def.lamp.z) >= SHORT) break; }
  const n = Math.max(12, Math.round((s1 - s0) / STEP)), length = s1 - s0, P = Array.from({ length: n + 1 }, (_, i) => path.at(s0 + (length * i) / n)), low = P.map((p) => Math.max(def.height(p.x, p.z), def.waterY ?? -1e9)), near = (i: number, r: number): number[] => low.slice(Math.max(0, i - r), i + r + 1);
  /* looks as far ahead as it is smoothed, 3 u: so it is in the air before a rock or a bridge comes, and never nearer to it than HIGH. Smoothed twice: over a cliff it bends instead of breaking */ const mean = (v: number[], r: number): number[] => v.map((_, i) => { const l = v.slice(Math.max(0, i - r), i + r + 1); return l.reduce((a, b) => a + b, 0) / l.length; });
  const soft = mean(mean(P.map((_, i) => Math.max(...near(i, 6)) + HIGH), 4), 2), gy = d.gate?.y ?? soft[0];
  const yaw = ((def.camera?.yaw ?? 0) * Math.PI) / 180, cx = Math.sin(yaw), cz = Math.cos(yaw), t = (LEAN * Math.PI) / 180;
  const at = P.map((p, i): [number, number, number] => { const u = clamp01((i * length) / n / SLIDE), e = u * u * (3 - 2 * u); return [p.x, gy + (soft[i] - gy) * e, p.z]; });
  /* the edge toward whoever looks goes down, the other one up */ const side = P.map((p): [number, number, number] => { const nx = -p.tz, nz = p.tx, l = Math.hypot(nx, nz) || 1, to = (nx * cx + nz * cz) / l, a = t * to; return [(nx / l) * Math.cos(a), -Math.sin(a), (nz / l) * Math.cos(a)]; }); return { at, side, length };
}

const VERT = /* glsl */`attribute vec3 aSide; attribute vec4 aP; uniform vec4 uA[${MOST}], uB[${MOST}]; varying vec4 vP; varying vec2 vH; flat varying int vK;
void main(){ vK = int(aP.w + .5); vec4 A = uA[vK], B = uB[vK]; float hw = aP.z > 0. ? A.w * (.34 + .66 * smoothstep(0., ${TAPER}.0, min(aP.y, aP.z - aP.y))) : 1.; vec3 w = position; if (aP.z > 0.) w += aSide * aP.x * hw; else w = aSide + (position - aSide) * (1. + .5 * B.y);
  vP = aP; vH = vec2(hw, 0.); gl_Position = A.x + A.y > .002 ? projectionMatrix * viewMatrix * vec4(w, 1.) : vec4(0., 0., 2., 1.); }`;
const FRAG = /* glsl */`uniform vec4 uA[${MOST}], uB[${MOST}]; uniform vec3 uRose, uDeep, uInk; uniform float uBack, uInvExp; varying vec4 vP; varying vec2 vH; flat varying int vK;
vec4 over(vec4 a, vec4 b){ return b + a * (1. - b.a); } vec4 paint(vec3 c, float a){ return vec4(c * a, a); }
void main(){ vec4 A = uA[vK], B = uB[vK]; vec4 o = vec4(0.); const vec3 W = vec3(1.);
  if (vP.z < 0.) { /* the ring at the end */ float d = 1. - abs(vP.x), f = fwidth(vP.x), in_ = clamp((d - .42) / f + .5, 0., 1.), on = step(-vP.z, B.x); if (uBack > .5) { o = paint(W, in_ * A.y * .22 * on); } else { o = paint(uDeep, min(1., A.x * 1.6) * on); o = over(o, paint(mix(uRose, W, .55), in_ * min(1., A.x * 1.8 + A.y * .5) * on)); } }
  else { float s = vP.y, x = abs(vP.x) * vH.x, e = vH.x - x, px = max(fwidth(s), fwidth(vP.x * vH.x)) * .8, lit = smoothstep(0., 1.2, s) * smoothstep(0., .8, vP.z - s); if (s > B.x) discard;
    #define I(d) clamp((d) / px * .5 + .5, 0., 1.)
    float q = mod(s - A.z + x * .92, 2.4), c = max(.15 - abs(q - .17), .15 - abs(q - .70)), lim = vH.x - .20 - x; c = min(c, lim);
    if (B.y > .5) c = max(c, .24 - (x + abs(q - 1.35 - x * .92) * .8)); /* a boss: a crown point before each pair */
    float chev = I(c), rim = I(min(c + .07, lim + .07));
    if (uBack > .5) o = paint(mix(uRose, W, .7), chev * A.y * .30);
    else { float line = max(I(.075 - e), B.y * I(.045 - abs(e - .22))), front = smoothstep(1.6, 0., B.x - s) * step(B.x, vP.z);
      o = paint(uRose, .64 * A.x + .3 * front * A.x); o = over(o, paint(uDeep, line * min(1., A.x * 1.9))); o = over(o, paint(uInk, rim * A.y * .55)); o = over(o, paint(W, chev * min(1., A.y * 1.35))); } o *= lit; }
  if (o.a < .004) discard; gl_FragColor = vec4(o.rgb * uInvExp, o.a); }`;

/** one way as it is just now */
interface Way { on: number; chev: number; slide: number; speed: number; wide: number; grow: number; boss: number; /** seconds since the calm began, and since the first was out; -1 = not */ calm: number; out: number; length: number }

export function createSkyways(ctx: ViewCtx): ViewSystem {
  const { def } = ctx, n = Math.min(MOST, def.airPaths.length), roads = def.paths.length; if (!n) return { update() { /* no gate in the sky here */ } };
  const P: number[] = [], S: number[] = [], A: number[] = [], I: number[] = [], ways: Way[] = [], uA = { value: Array.from({ length: MOST }, () => new THREE.Vector4()) }, uB = { value: Array.from({ length: MOST }, () => new THREE.Vector4()) };
  for (let k = 0; k < n; k++) {
    const l = skyline(def, k), m = l.at.length, b = P.length / 3; l.at.forEach((p, i) => { const s = (l.length * i) / (m - 1); for (const u of [-1, 1]) { P.push(...p); S.push(...l.side[i]); A.push(u, s, l.length, k); } if (i) { const a = b + i * 2; I.push(a - 2, a - 1, a, a - 1, a + 1, a); } });
    const r = P.length / 3, [x, y, z] = l.at[m - 1], N = 28; for (let i = 0; i <= N; i++) for (const u of [-1, 1]) { const a = (i / N) * Math.PI * 2, q = RING + u * 0.11; P.push(x + Math.cos(a) * q, y, z + Math.sin(a) * q); S.push(x, y, z); A.push(u, 0, -l.length, k); if (i && u > 0) { const c = r + i * 2; I.push(c - 2, c - 1, c, c - 1, c + 1, c); } }
    ways.push({ on: 0, chev: 0, slide: 0, speed: 1.2, wide: WIDE.rest, grow: 0, boss: 0, calm: -1, out: -1, length: l.length });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aSide', new THREE.Float32BufferAttribute(S, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I);
  const make = (back: boolean): THREE.Mesh => { const m = new THREE.ShaderMaterial({ ...PREMUL, name: 'skyways', side: THREE.DoubleSide, vertexShader: VERT, fragmentShader: FRAG, depthTest: true, depthFunc: back ? THREE.GreaterDepth : THREE.LessEqualDepth, uniforms: { uA, uB, uRose: { value: new THREE.Color('#ff5f9e') }, uDeep: { value: new THREE.Color('#9c2358') }, uInk: { value: new THREE.Color('#3a0d33') }, uBack: { value: back ? 1 : 0 }, uInvExp: FX.uInvExp } });
    m.userData.ink = 0; const o = new THREE.Mesh(g, m); o.name = back ? 'skyways:behind' : 'skyways'; o.layers.set(LAYER.FX); o.renderOrder = back ? 6 : 7; o.frustumCulled = false; o.userData.noFit = o.userData.noContact = true; o.visible = false; return o; };
  const both = [make(true), make(false)], group = new THREE.Group(); group.add(...both); group.name = 'skyways:all'; group.userData.noFit = true; ctx.engine.scene.add(group);
  let wave = -1, still = false, look = 0;
  /** a tower that reaches the air is being held up over a site: show what it would be for */
  const held = (): boolean => { for (const p of [plotUi.preview, plotUi.preview2]) if (p && reachesAir({ type: p.tower, branch: p.branch ?? '', level: (p.level ?? 1) as 1 })) return true; return false; };

  /** where everything about a way is going: strength of lines and fill, of the chevrons, how fast they slide, half the width */
  const want = (w: Way, r: SkyRoute | undefined, near: boolean): [number, number, number, number] => {
    if (!r || r.state === 'none') return [0, 0, w.speed, w.wide]; const wide = r.boss ? WIDE.boss : WIDE.rest;
    if (r.state === 'here') { const k = w.out < STRONG ? (r.full ? LOOK.soon : LOOK.plain) : LOOK.here; return [w.out < STRONG ? k : k * 0.5, k, 2.5, wide]; }
    if (r.state === 'soon') { const k = 1 - clamp01(r.eta / SOON), top = r.full ? LOOK.soon : LOOK.plain, a = lerp(LOOK.coming, top, k); return [a, a, lerp(1.2, 4, k), r.boss ? wide : WIDE.soon]; }
    return near || (r.full && w.calm < FRESH) || w.calm < GROW + 1.6 ? [LOOK.coming, LOOK.coming, 1.2, wide] : [0, LOOK.quiet, 0.6, wide];
  };
  return {
    update(c: ViewCtx) {
      const s = c.state, dt = Math.min(0.1, c.dt), routes = hangSky(s, roads, def.airPaths.length), build = s.phase === 'build'; if ((look -= dt) <= 0) { look = 0.5; still = document.documentElement.classList.contains('v-calm'); }
      const shown = !skyLook.hush && (skyLook.paths === 'always' || (skyLook.paths === 'build' && build)), near = build && (skyLook.on || held()); if (build && s.wave !== wave) { wave = s.wave; for (const w of ways) w.calm = 0; }
      let any = false;
      for (let k = 0; k < n; k++) {
        const w = ways[k], r = shown ? routes[k] : undefined, there = !!r && r.state !== 'none'; if (build && w.calm >= 0 && !s.draft && there) w.calm += dt; w.out = r?.state === 'here' ? Math.max(0, w.out) + dt : -1;
        const [on, chev, speed, wide] = want(w, r, near), f = still ? 1 : 1 - Math.exp((-3 * dt) / FADE); w.on += (on - w.on) * f; w.chev += (chev - w.chev) * f; if (!on && w.on < 0.004) w.on = 0; if (!chev && w.chev < 0.004) w.chev = 0;
        w.speed = damp(w.speed, speed, 4, dt); w.wide = still ? wide : damp(w.wide, wide, 5, dt); w.boss = r?.boss ? 1 : there ? 0 : w.boss; if (!still) w.slide = (w.slide + w.speed * dt) % 2.4;
        // out of the gate toward the Hearth, every time it has been away
        if (!there && !w.on && !w.chev) w.grow = 0; else if (there) w.grow = still ? w.length + 3 : Math.min(w.length + 3, w.grow + ((w.length + 2) / GROW) * dt);
        any ||= w.on > 0 || w.chev > 0; uA.value[k].set(w.on, w.chev, w.slide, w.wide); uB.value[k].set(w.grow, w.boss, 0, 0);
      }
      for (const o of both) o.visible = any;
    },
    dispose() { group.removeFromParent(); g.dispose(); for (const o of both) (o.material as THREE.Material).dispose(); },
  };
}
