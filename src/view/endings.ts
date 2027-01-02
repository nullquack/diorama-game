/**
 * How a run ends on the island itself, before the report (docs/round4/world.md, 2.5 and 2.6). Saved: light runs out from the Hearth through the ground, shuts every gate it reaches and falls down the root, a pillar wakes the stars. Lost: the star goes out, the dark runs outward and the island sinks into the clouds.
 * Only a picture: it reads the state and never touches it, so everybody in a room plays it for himself.
 * The game calls `start` once, in the first frame after victory or defeat; then `update` every frame, after the rest of the picture, until it says true; `skip` on any key, click or tap after a second and a half: what is left runs through in half a second; `reset` when the island is handed on, run or menu: it stands there as if nothing had happened.
 * What it plays with: view/hearth/veins.ts (light, seals, stars, dark, veil: one mesh, in the scene from the start), `blaze` in kit/island, `engine.backdrop.rise`, and the camera through `CameraRig.free`.
 */
import * as THREE from 'three';
import { DEG, clamp01, lerp, smooth } from '@/core/math';
import { blaze } from '@/kit/island';
import { gatesOf } from '@/kit/gates';
import { Hearth } from './hearth';
import { Veins } from './hearth/veins';
import { vfxSettings } from './vfx';
import type { CameraRig } from './camera';
import type { ViewCtx } from './types';

export interface EndScene { start(won: boolean): void; update(dt: number): boolean /* true = show the report */; skip(): void; reset(): void }

/** seconds before the report */ export const END_SHOW = { victory: 5.5, defeat: 6 } as const;
/** the light leaves the Hearth, and is at the end of the longest road this much later */ const LEAVES = 0.4, RUNS = 2.4;
/** units a second at which the dark runs outward */ const DARK = 14;
/** the hour it is when an island goes under */ const DUSK = 0.5;
const BLACK = new THREE.Color(0, 0, 0);
const io = (u: number): number => smooth(0, 1, clamp01(u));
interface Shot { x: number; y: number; z: number; yaw: number; pitch: number; dist: number }
const mix = (a: Shot, b: Shot, k: number): Shot => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k), yaw: lerp(a.yaw, b.yaw, k), pitch: lerp(a.pitch, b.pitch, k), dist: lerp(a.dist, b.dist, k) });

/** `stage`: the camera, and the hour that is shown instead of the run's own (null = the run's own) */
export function createEndScene(ctx: ViewCtx, stage: { readonly cam: CameraRig; dayOverride: number | null }): EndScene {
  const { engine, def } = ctx, lite = engine.quality.name === 'low', gates = gatesOf(engine, def, ctx.art).gates, heart = new THREE.Vector3(...Hearth.spot(def)), veins = new Veins(def, gates, heart, lite ? 0 : 10), back = engine.backdrop;
  engine.scene.add(veins.mesh);
  const b = def.bounds, hx = b.type === 'rect' ? b.hx : b.r, hz = b.type === 'rect' ? b.hz : b.r, pace = veins.length / RUNS;
  let won = true, on = false, gone = false, t = 0, hurry = false, hour: number | null = null; let from!: Shot, near!: Shot, wide!: Shot;
  const towers = new Set<number>(), pos = new THREE.Vector3(), look = new THREE.Vector3();

  /** the camera at this moment: from where it stood to the Hearth, and from there out until the whole island is in the picture */
  const aim = (): void => {
    const T = won ? END_SHOW.victory : END_SHOW.defeat, a = won ? io((t - 0.1) / 1.9) : io((t - 0.1) / 1.3), c = won ? io((t - 2.4) / (T - 2.6)) : io((t - 0.8) / (T - 1)), s = mix(mix(from, near, a), wide, c);
    const yaw = s.yaw * DEG, p = s.pitch * DEG, calm = vfxSettings.reduceFlashes || vfxSettings.shake <= 0, q = t - 0.3, sh = won || calm || q < 0 || q > 0.6 ? 0 : 0.25 * (1 - q / 0.6) * Math.min(1, vfxSettings.shake);
    look.set(s.x + sh * Math.sin(q * 71), s.y + sh * Math.sin(q * 83 + 1), s.z); pos.set(look.x + Math.sin(yaw) * Math.cos(p) * s.dist, look.y + Math.sin(p) * s.dist, look.z + Math.cos(yaw) * Math.cos(p) * s.dist);
    const roll = won || calm ? 0 : 1.5 * DEG * Math.sin(Math.PI * clamp01((t - 0.6) / (T - 0.6))); engine.camera.up.set(Math.cos(yaw) * Math.sin(roll), Math.cos(roll), -Math.sin(yaw) * Math.sin(roll));
  };
  const free = { pos, look, fov: def.camera.fov ?? 30 };

  const saved = (): void => {
    const front = Math.max(0, t - LEAVES) * pace, S = veins.show, M = veins.more; S.set(front, smooth(LEAVES, LEAVES + 0.15, t) * lerp(1, 0.72, smooth(4.2, 5.5, t)), 0, 0); M.x = clamp01((t - 3.2) / 1.5);
    gates.forEach((g, i) => { if (front > veins.gateAt[i]) { g.eyes(0, 0, 1, 0, BLACK); g.glow(0); g.open(0, t); } });
    for (const w of ctx.state.towers) if (!towers.has(w.id) && front > Math.hypot(w.x - heart.x, w.z - heart.z) * 1.1) { towers.add(w.id); const y = ctx.y(w.x, w.z); ctx.vfx.ring(w.x, w.z, 2, '#a8e6ff', 0.6); ctx.vfx.burst({ x: w.x, y: y + 1.6, z: w.z, kind: 'star', count: lite ? 4 : 8, speed: 1.6, up: 2.4, color: '#eafcff', color2: '#7fd4ff' }); }
    blaze(smooth(2.6, 3.1, t) * lerp(1, 0.3, smooth(4.4, 5.5, t)), smooth(3.4, 3.9, t) * (1 - smooth(4.9, 5.5, t)));
  };
  const sunk = (): void => {
    const S = veins.show; S.set(Math.max(0, t - 1) * DARK, 0, smooth(1, 1.3, t), 0.7 * smooth(4.6, 6, t)); blaze(-smooth(0.2, 2.2, t));
    // the hour goes toward dusk with it, if it is still day, so that the island does not lie in full sun when the first shock is over
    { const d = hour ?? ctx.state.day; if (d < DUSK) stage.dayOverride = lerp(d, DUSK, smooth(0.3, 3, t)); }
    // the clouds: to the lowest shore at three seconds, over the roads at four, and then only what stands tall is left of it
    back.rise = (3 - back.level) * io((t - 0.4) / 5.6);
  };
  const clear = (): void => {
    if (!on) return; on = false; stage.dayOverride = hour; veins.show.set(0, 0, 0, 0); veins.more.x = 0; veins.mesh.visible = false; blaze(0); back.settle(0.8); engine.camera.up.set(0, 1, 0); if (stage.cam.free === free) stage.cam.free = null;
  };

  return {
    start(w) {
      if (on || gone) return; on = true; won = w; t = 0; hour = stage.dayOverride; hurry = false; towers.clear(); veins.mesh.visible = true; const h = Hearth.near(def.lamp, 8); if (h) heart.copy(h.heart);
      const c = stage.cam, d = Math.max(def.camera.dist * 0.85, 18), narrow = Math.min(1.9, Math.max(1, 1.25 / engine.camera.aspect)), y0 = ctx.y(def.lamp.x, def.lamp.z), big = Math.max(hx, hz * 1.05);
      c.skipIntro(); from = { x: c.target.x, y: c.target.y, z: c.target.z, yaw: c.yaw, pitch: c.pitch, dist: c.dist };
      near = { x: lerp(heart.x, 0, 0.12), y: Math.max(y0 + 1.6, y0 * 0.4 + heart.y * 0.6), z: lerp(heart.z, 0, 0.12), yaw: c.yaw, pitch: def.camera.pitch, dist: d * 0.86 };
      wide = won ? { x: heart.x * 0.2, y: -3.5, z: 0, yaw: c.yaw, pitch: def.camera.pitch - 18, dist: Math.max(d * 1.55, big * 3.1) * narrow } : { x: heart.x * 0.35, y: y0 * 0.5 + 1, z: heart.z * 0.35, yaw: c.yaw, pitch: def.camera.pitch - 14, dist: Math.max(d * 1.45, big * 2.3) * narrow };
      aim(); stage.cam.free = free;
    },
    update(dt) {
      if (!on) return true; const T = won ? END_SHOW.victory : END_SHOW.defeat; if (hurry) dt *= 8; t += dt; veins.more.y += dt; if (won) saved(); else sunk(); aim(); stage.cam.free = free; return t >= T;
    },
    skip() { hurry = true; },
    reset() { clear(); if (!gone) { gone = true; veins.dispose(); } },
  };
}
