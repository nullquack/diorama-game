/**
 * A tower on a page, alive and at work (the Armoury, the Hand): a small place of its own in the sky, the tower on its old stone, turning its head, firing now and then, and in its great look gathering for the blow.
 * The camera of the menus is taken to it while it is shown, so that the tower stands in the middle of the hole the page has left for it, at the same size on every screen. Also what the piece of road of show-ability.ts stands on.
 */
import * as THREE from 'three';
import { Rng } from '@/core/rng';
import { DEG } from '@/core/math';
import { PLAYER_COLORS } from '@/core/palette';
import { towerStats } from '@/content/towers';
import { Air, CRYSTAL_HUES, Crystals, Paint, ROCK_LOOKS, Rocks, Spill, islet } from '@/kit/island';
import type { LevelDef } from '@/levels/types';
import type { Engine } from '@/render/engine';
import type { LogicalLight } from '@/render/lights';
import type { Branch, TowerId, TowerLevel } from '@/sim/types';
import { BASE_STD, Rig, design, stillFrame, variantOf } from '@/view/towers';
import { Q, TowerFx } from '@/view/towers/fx';
import { patchMaterial } from '@/render/patch';
import { glassFov } from '@/view/towers/glass';
import { foundations } from '@/view/plots/foundation';

/** CSS pixels on the page. Kept up to date in place while the page scrolls or the window changes. */
export interface ShowRect { left: number; top: number; width: number; height: number }
/** Something that stands in front of the camera of the menus: comes in, moves every frame after the camera has been set (and may set it anew), and goes, taking along all it has put there. */
export interface LivePicture { enter(scene: THREE.Object3D, rect: Readonly<ShowRect>): void; frame(dt: number): void; leave(): void }
export interface TowerPicture { tower: TowerId; level: TowerLevel; branch: Branch; /** how far it has been learned, 0..5: from 3 on it wears its regalia */ steps?: number; /** whose colours it flies, 0..3 */ color?: number }

/** so high over the island on display that nothing of it gets into the picture, and under it there is only sky. Below 100, or the height map the drawings on the ground read (view/fx/common.ts, Ground) cuts it off and no aim is seen; 96 is exact in 16 bits */ export const ALOFT = 96;
const HUE = 'aether' as const, TURF: [string, string] = ['#2c7f6c', '#6fae5c'];

// ---- a place in the sky
export interface Place { group: THREE.Group; /** world height of the ground */ y(x: number, z: number): number; dispose(): void }
/** A small floating place round 0, ALOFT, 0. `long`: a flat piece with a road along x, `r` from the middle to its ends; otherwise a green hump. */
export function place(engine: Engine, r: number, long = false): Place {
  const R = new Rng(long ? 'a piece of road' : 'a place for one tower'), rocks = new Rocks(R.fork('rock')), paint = new Paint(R.fork('green')), crystals = new Crystals(R.fork('crystal')), spill = new Spill(R.fork('spill')), air = new Air(), group = new THREE.Group(), glow = CRYSTAL_HUES[HUE].glow, Y = ALOFT; paint.bob = 0;
  let top = (_x: number, _z: number): number => Y;
  if (long) {
    const half = r * 0.56, out = (a: number): number => { const c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)); return ((c / r) ** 4 + (s / half) ** 4) ** -0.25 / r; };
    rocks.mass(Y + 0.3, r, 0); for (const [x, q, d] of [[-0.56, 0.40, 0.62], [0, 0.52, 0.95], [0.58, 0.38, 0.55]] as const) rocks.shard({ x: x * r, z: 0, top: Y - 0.18, r: q * r, depth: d * r, lean: [-x * r * 0.5, 0], courses: 2, moss: 0.5, long: 1.25, turn: 0, sides: 7 });
    for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283 + R.range(-0.1, 0.1), d = out(a) * r * 0.9; rocks.shard({ x: Math.cos(a) * d, z: Math.sin(a) * d, top: Y - R.range(0.1, 0.5), r: r * R.range(0.11, 0.19), depth: r * R.range(0.2, 0.42), lean: [-Math.cos(a) * r * 0.1, -Math.sin(a) * r * 0.1], courses: 1, moss: 0.6, long: 1.3, turn: a + 1.57, sides: 6 }); }
    paint.cap({ at: [0, Y, 0], r, colors: TURF, seg: 40, hang: 0.6, rise: 0, out, y: () => Y - 0.03 });
    const tufts: [number, number, number][] = []; for (let i = 0; i < 60; i++) { const x = R.range(-0.9, 0.9) * r, side = R.chance(0.6) ? -1 : 1, z = side * R.range(1.9, half * 0.92); if (side > 0 && Math.abs(x) < 1.5) continue; tufts.push([x, Y - 0.03, z]); } paint.tufts(tufts, 0.36, TURF, ['#ffffff', '#ffe08a', '#ff9ccb']);
    for (const [x, z, k] of [[-0.86, -0.42, 1], [0.84, -0.44, 0.8]] as const) { crystals.cluster({ at: [x * r, Y - 0.1, z * r], dir: [x * 0.4, 1, -0.3], r: 0.26 * k, len: 1.7 * k, n: 5, glow: 1.2 }); air.halo(x * r, Y + 0.7 * k, z * r, 2.4 * k, glow, 0.7); }
  } else {
    islet(R.fork('main'), { rocks, paint, crystals, spill, air }, { x: 0, y: Y - 0.5, z: 0, r: r * 0.95, bob: 0, crystal: false }, { turf: false, glow: null, lite: false }); paint.bob = 0;
    const ground = paint.cap({ at: [0, Y - 0.12, 0], r: r * 1.02, colors: TURF, seg: 34, hang: 0.5, rise: 0.12 }); top = (x, z) => (Math.hypot(x, z) < r * 1.05 ? ground(x, z) : Y - 20);
    const tufts: [number, number, number][] = []; for (let i = 0; i < 34; i++) { const a = i * 2.39996, d = r * R.range(0.62, 0.95), x = Math.cos(a) * d, z = Math.sin(a) * d; tufts.push([x, ground(x, z), z]); } paint.tufts(tufts, 0.32, TURF, ['#ffffff', '#ffe08a', '#ff9ccb']);
    const a = -2.5, x = Math.cos(a) * r * 0.78, z = Math.sin(a) * r * 0.78; crystals.cluster({ at: [x, ground(x, z) - 0.1, z], dir: [-0.3, 1, -0.2], r: 0.20, len: 1.3, n: 5, glow: 1.2 }); air.halo(x, ground(x, z) + 0.6, z, 2, glow, 0.7);
  }
  for (let i = 0; i < 16; i++) { const a = R.next() * 6.283, d = r * R.range(0.6, 1.3); air.mote(Math.cos(a) * d, Y + R.range(-2, 0), Math.sin(a) * d, R.range(3, 6), i % 3 ? glow : '#ffe2a0', R.range(0.04, 0.07)); }
  const meshes = [rocks.build(ROCK_LOOKS.loam, crystals.glows, 3), paint.build(), crystals.build(HUE), air.build()]; if (long) meshes.push(roadStrip(r));
  for (const m of meshes) { m.frustumCulled = false; group.add(m); } group.userData.noFit = true;
  return { group, y: top, dispose: () => { group.removeFromParent(); for (const m of meshes) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } void engine; } };
}
/** worn earth with a darker seam on either side */
function roadStrip(r: number): THREE.Mesh {
  const N = 48, pos: number[] = [], col: number[] = [], idx: number[] = [], A = new THREE.Color('#d8b684'), B = new THREE.Color('#b88f62'), C = new THREE.Color('#8a6a4c'), R = new Rng('wheels'), at = [-1, -0.9, -0.45, 0, 0.45, 0.9, 1], tone = [C, B, A, A, A, B, C], edge = [0, 0].map(() => Array.from({ length: N + 1 }, () => R.range(-0.14, 0.14)));
  for (let i = 0; i <= N; i++) { const x = (i / N * 2 - 1) * r * 0.985; at.forEach((k, j) => { const w = 1.5 + edge[k < 0 ? 0 : 1][i] * Math.abs(k); pos.push(x, ALOFT + (Math.abs(k) === 1 ? -0.03 : 0), k * w); const c = tone[j], m = 0.95 + 0.1 * R.next(); col.push(c.r * m, c.g * m, c.b * m); if (i && j) { const a = (i - 1) * 7 + j - 1, b = i * 7 + j - 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } }); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, patchMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }))); m.receiveShadow = true; return m;
}

/** What a page has shown stays for a moment after it has gone: from one tower to the next nothing is built anew, and a page that is left takes all of it along shortly after. */
export class Kept<T extends { group: THREE.Object3D; dispose(): void }> {
  private has: { engine: Engine; grain: string; it: T } | null = null; private timer: ReturnType<typeof setTimeout> | undefined; constructor(private readonly make: (e: Engine) => T) {}
  take(e: Engine): T { clearTimeout(this.timer); const q = e.quality.name; if (this.has && (this.has.engine !== e || this.has.grain !== q)) this.drop(); this.has ??= { engine: e, grain: q, it: this.make(e) }; this.has.it.group.visible = true; e.scene.add(this.has.it.group); return this.has.it; }
  give(): void { this.has?.it.group.removeFromParent(); clearTimeout(this.timer); this.timer = setTimeout(() => this.drop(), 1500); }
  private drop(): void { this.has?.it.dispose(); this.has = null; }
}

let oven: THREE.WebGLRenderTarget | null = null;
/** Nothing of a picture is shown before its shaders are there. The driver makes them while the page goes on; the answer says when it is done. */
export function baked(e: Engine, ...what: THREE.Object3D[]): () => boolean {
  const r = e.renderer, was = r.getRenderTarget(); oven ??= new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }); r.setRenderTarget(oven); for (const w of what) r.compile(w, e.camera, e.scene); r.setRenderTarget(was);
  const t = performance.now(); let ok = false; return () => (ok ||= (r.info.programs ?? []).every((p) => (p as unknown as { isReady(): boolean }).isReady()) || performance.now() - t > 4000);
}

// ---- the camera
const dir = new THREE.Vector3();
/** In a small hole on a tall screen the camera would have to stand so far off that the air between swallows the tower: from here on the lens becomes wider instead. */ const FARTHEST = 64;
/** The camera looks at a point so that `tall` and `wide` units round it fill the rectangle of the page, whatever shape that has. */
export function frameTo(e: Engine, r: Readonly<ShowRect>, at: THREE.Vector3, o: { tall: number; wide: number; yaw: number; pitch: number; fov: number }): void {
  const cam = e.camera, W = e.container.clientWidth || 1, H = e.container.clientHeight || 1, k = Math.max(o.tall / Math.max(1, r.height), o.wide / Math.max(1, r.width)), half = (k * H) / 2, d = Math.min(FARTHEST, half / Math.tan((o.fov * DEG) / 2)), y = o.yaw * DEG, p = o.pitch * DEG;
  cam.fov = (2 * Math.atan(half / d)) / DEG; cam.position.copy(at).addScaledVector(dir.set(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)), d); cam.lookAt(at); cam.setViewOffset(W, H, W / 2 - (r.left + r.width / 2), H / 2 - (r.top + r.height / 2), W, H); e.focus.copy(at);
}
/** While something stands up here the sun's shadow is drawn for this place alone; afterwards for the island again. */
export class Aloft {
  private readonly was = new THREE.Box3(); private up = false; private fov = 30; private aperture = 0.5;
  constructor(private readonly e: Engine) {}
  enter(r: number, h: number): void { const e = this.e; if (this.up) return; this.up = true; this.was.copy(e.content); this.fov = e.camera.fov; this.aperture = e.dof.aperture; e.content.min.set(-r, ALOFT - 1.5, -r); e.content.max.set(r, ALOFT + h, r); }
  leave(): void { const e = this.e; if (!this.up) return; this.up = false; e.content.copy(this.was); e.camera.clearViewOffset(); e.camera.fov = this.fov; e.camera.updateProjectionMatrix(); e.dof.aperture = this.aperture; }
}

// ---- the tower
interface Stand extends Place { stone: Rig }
const stand = new Kept<Stand>((e) => { const p = place(e, 3.1), stone = foundations({ id: 'cove', plots: [{ x: 0, z: 0, kind: 'std' }] } as unknown as LevelDef, p.y, () => 0); p.group.add(stone.root); stone.j('m0').y = -0.4; stone.j('m0').s = 0.001; stone.tag('base0', 1); stone.tag('m0', 1); stone.update(); return { ...p, stone, dispose: () => { stone.dispose(); p.dispose(); } }; });
/** seconds from one great blow of an awakened one to the next, and how long it gathers */ const GREAT = 7, GATHER = 1;
const eye = new THREE.Vector3(), spot = new THREE.Vector3(), GOLD = new THREE.Color('#ffc93a'), PALE = new THREE.Color('#fff1c2');
/** seconds: what the tower does when something about it has been learned. The page says so with the window event `v-joy`. */ const JOY = 1.3;
/** A ring opens round it, a light goes up at its top, and stars climb it in a screw. */
function joyful(fx: TowerFx, j: number, base: number, high: number): void {
  const out = 1 - Math.pow(1 - Math.min(1, j / 0.7), 3), fade = Math.max(0, 1 - j / 0.7); spot.set(0, base + high * 0.45, 0);
  fx.sprite(Q.RING, spot, 0.6 + high * 0.72 * out, GOLD, fade * 1.2, 0.3, 0, 0.35); if (j > 0.1) fx.sprite(Q.RING, spot, 0.4 + high * 0.55 * (1 - Math.pow(1 - Math.min(1, (j - 0.1) / 0.7), 3)), PALE, Math.max(0, 1 - (j - 0.1) / 0.7), 0.7, 0, 0.16);
  spot.y = base + high; fx.sprite(Q.FLARE, spot, 0.5 + 1.5 * Math.sin(Math.min(1, j / 0.5) * Math.PI), PALE, Math.max(0, 1.2 - j / 0.45), 0.2, j * 1.5, 1.2);
  for (let i = 0; i < 14; i++) { const u = (j - i * 0.03) / 0.85; if (u <= 0 || u >= 1) continue; const a = i * 2.4 + u * 4.2, q = 1.7 - 0.5 * u; spot.set(Math.sin(a) * q, base + high * (0.05 + 1.05 * (1 - (1 - u) * (1 - u))), Math.cos(a) * q); fx.sprite(i % 3 ? Q.SPARK : Q.STAR, spot, (i % 3 ? 0.3 : 0.22) * Math.sin(u * Math.PI), i % 2 ? GOLD : PALE, 1.2, i * 0.13, a, 0.4); }
}

export function showTower(engine: Engine, what: TowerPicture): LivePicture {
  const v = variantOf(what.level, what.branch), awake = what.level === 5, steps = what.steps ?? 0, sky = new Aloft(engine), color = new THREE.Color(PLAYER_COLORS[(what.color ?? 0) % PLAYER_COLORS.length]).getHex();
  let joy = JOY; const glad = (): void => { joy = 0; };
  let rig: Rig | null = null, fx: TowerFx | null = null, lamp: LogicalLight | null = null, rect: Readonly<ShowRect> | null = null, t = 0, high = 3, ready = (): boolean => true; const aims = [0, 1, 2].map(() => new THREE.Vector3()), per = Math.min(3.4, Math.max(1.3, towerStats(what.tower, what.level, what.branch, steps).period || 2.2));
  return {
    enter(scene, r) {
      rect = r; joy = JOY; addEventListener('v-joy', glad); const s = stand.take(engine), d = design(what.tower, v); high = Math.max(2.6, d.height); rig = new Rig(d); rig.root.position.set(0, s.y(0, 0) + BASE_STD, 0); rig.root.updateMatrixWorld(true); scene.add(rig.root); rig.upgrade = true; fx = new TowerFx(); scene.add(fx.group);
      const L = d.light; if (L) lamp = engine.lights.add({ x: 0, y: ALOFT + 2, z: 0, color: L.color, intensity: L.intensity, radius: L.radius, night: L.night, priority: 2 });
      rig.update(); ready = baked(engine, s.group, rig.root, fx.group); s.group.visible = rig.root.visible = fx.group.visible = false;
    },
    frame(dt) {
      if (!rig || !fx || !rect || !(rig.root.visible || ready())) return; if (!t) { rig.root.visible = fx.group.visible = stand.take(engine).group.visible = true; sky.enter(5, high + 2.5); } t += dt; const shot = t < 0.9 ? 9 : (t - 0.9) % per, n = Math.floor(Math.max(0, t - 0.9) / per), u = t % GREAT, gather = awake && u > GREAT - GATHER ? (GREAT - u) / GATHER : 0, woke = awake && t >= GREAT ? u : 99, aim = 0.35 + 0.55 * Math.sin(t * 0.5), base = rig.root.position.y;
      aims.forEach((g, i) => g.set(Math.sin(aim + (i ? (i * 2 - 3) * 0.7 : 0)) * 5, base + 0.4, Math.cos(aim + (i ? (i * 2 - 3) * 0.7 : 0)) * 5));
      const f = stillFrame({ t, dt, spin: t + 5, heat: t, whirl: n + 1 - Math.exp(-5 * shot), night: engine.night, live: true, aim, shot, period: per, ant: Math.max(0, 1 - (per - shot) / 0.35), ramp: 0.5 + 0.5 * Math.sin(t * 0.7), event: shot, seed: 1, act: awake ? Math.min(1, u / (GREAT - GATHER)) : 0, waking: gather, woke, acted: woke, gold: steps >= 3, color, targets: aims, nt: v === 4 ? 3 : 1 }), D = rig.data;
      frameTo(engine, rect, eye.set(0, ALOFT + high * (awake ? 0.54 : 0.47), 0), { tall: high * (awake ? 1.3 : 1.16) + 0.9, /* an awakened one has its crown in the air over it */ wide: 4.6, yaw: 24, pitch: 15, fov: 26 }); engine.dof.aperture = 0.3; glassFov(engine.camera);
      fx.begin(); rig.resetPose(); rig.age = t; D.heat = f.ramp; D.swirl = f.spin; D.owner = color; D.gold = f.gold ? 1 : 0; D.hush = gather ? 1 - gather : 0; D.charge = what.tower === 'leyden' ? Math.exp(-shot * 5) : 0; rig.d.anim(rig, f, fx);
      if (joy < JOY) { joyful(fx, joy, base, high); joy += dt; const k = joy < 0.45 ? Math.sin((joy / 0.45) * Math.PI) * (1 - joy / 0.45) * 0.11 : 0; rig.root.scale.set(1 - k * 0.5, 1 + k, 1 - k * 0.5); rig.root.updateMatrixWorld(true); }
      rig.update(); fx.end();
      if (lamp) rig.at(rig.d.light!.anchor, lamp.pos);
    },
    leave() { removeEventListener('v-joy', glad); rig?.dispose(); rig = null; if (fx) { fx.group.removeFromParent(); fx.dispose(); fx = null; } if (lamp) engine.lights.remove(lamp); lamp = null; sky.leave(); stand.give(); },
  };
}
