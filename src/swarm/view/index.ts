/**
 * Everything visible of a night: the arena's art, the crowd (crowd/), the large ones (crowd/bosses.ts), the figures and their helpers, the camera, and what `fx` draws on top.
 * The page only knows SwarmView: create, warm, events, update, dispose; `dayOverride`, `zoom`, `yawOff` for photos and keys, `yaw` and `dist` for steering and ears, `pointer` for pings.
 */
import * as THREE from 'three';
import type { Engine } from '@/render/engine';
import { Rng } from '@/core/rng';
import { clamp01, DEG } from '@/core/math';
import { U } from '@/render/shared';
import { createNightAim } from '@/view/aim';
import { breathe, disposeArt } from '@/view/gameview';
import { loadStageArt, type StageDef } from '../stages';
import type { StageArt } from '../stages/types';
import type { SwarmEvent, SwarmState } from '../types';
import { SwarmCamera } from './camera';
import { makeCrowd, type CrowdView } from './crowd';
import { makeBosses } from './crowd/bosses';
import { makeFigures, type FiguresView } from './figures';
import * as fx from './fx';
import { makeHelpers } from './helpers';
import type { SwarmCtx, SwarmSystem } from './types';

/** the toolbox of `fx`, once it is there: how much the picture should tremble, how much of its colour it keeps */ const kitOf = (c: SwarmCtx): { shake: number; pale: number } | null => (fx as unknown as { kitOf?: (c: SwarmCtx) => { shake: number; pale: number } | null }).kitOf?.(c) ?? null;
const RAY = new THREE.Vector3(), lum = (c: THREE.Color): number => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

export class SwarmView {
  /** override the time of the night 0..1 (photos) */ dayOverride: number | null = null; /** the glide into the morning */ private dawn = -1; private gloom = 0; readonly cam = new SwarmCamera();
  private constructor(readonly ctx: SwarmCtx, private readonly systems: SwarmSystem[], readonly crowd: CrowdView, readonly figures: FiguresView) {}
  static async create(engine: Engine, stage: StageDef, state: SwarmState, slot: number, progress: (p: number) => void = () => {}): Promise<SwarmView> {
    const build = await loadStageArt(stage.id); progress(0.1); await breathe();
    const art = await build({ def: stage.land, rng: new Rng(stage.id), engine, quality: engine.quality }); progress(0.6); await breathe();
    engine.scene.add(art.group); engine.setContent(art.group); engine.setAtmosphere(art.atmosphere); const b = stage.land.bounds; engine.sceneRadius = b.type === 'rect' ? Math.hypot(b.hx, b.hz) + 2 : b.r + 2;
    if (art.wind) U.uWind.value.set(Math.sin(art.wind.dir * DEG), Math.cos(art.wind.dir * DEG), art.wind.strength, art.wind.gust); U.uWaterY.value = stage.land.waterY ?? -1000;
    const ctx: SwarmCtx = { engine, stage, art, y: stage.land.height, state, alpha: 1, now: state.time, dt: 0, slot, dark: 0, seen: { x: 0, z: 0, hx: 24, hz: 18 } };
    const crowd = makeCrowd(ctx); progress(0.68); await breathe(); const bosses = makeBosses(ctx, crowd); progress(0.74); await breathe(); const figures = makeFigures(ctx); progress(0.8); await breathe(); const helpers = makeHelpers(ctx, crowd, figures); await breathe();
    const systems: SwarmSystem[] = [crowd, bosses, figures, helpers]; for (const f of fx.FX) { systems.push(f(ctx)); await breathe(); } systems.push(createNightAim(ctx)); progress(0.92); return new SwarmView(ctx, systems, crowd, figures);
  }
  get zoom(): number { return this.cam.zoom; } set zoom(v: number) { this.cam.zoom = v; } get yawOff(): number { return this.cam.yawOff; } set yawOff(v: number) { this.cam.yawOff = v; }
  /** degrees, for the keys and the ears */ get yaw(): number { return (this.ctx.stage.camera?.yaw ?? 0) + this.cam.yawOff; } /** distance of the eye now */ get dist(): number { return this.cam.dist; }
  /** where a point of the picture (css pixels) lies on the ground, null = over the rim */
  pointer(px: number, py: number): { x: number; z: number } | null {
    const { engine: e, y, stage } = this.ctx, w = e.container.clientWidth, h = e.container.clientHeight, o = e.camera.position, d = RAY.set((px / w) * 2 - 1, 1 - (py / h) * 2, 0.5).unproject(e.camera).sub(o).normalize(); if (d.y > -0.02) return null; let t = (y(this.ctx.seen.x, this.ctx.seen.z) - o.y) / d.y; for (let i = 0; i < 5; i++) t = (y(o.x + d.x * t, o.z + d.z * t) - o.y) / d.y;
    const x = o.x + d.x * t, z = o.z + d.z * t, b = stage.land.bounds; return (b.type === 'rect' ? Math.abs(x) <= b.hx && Math.abs(z) <= b.hz : Math.hypot(x, z) <= b.r) ? { x, z } : null;
  }
  async warm(state: SwarmState): Promise<void> { this.update(state, 1, 0); const extra: THREE.Object3D[] = []; for (const s of this.systems) extra.push(...(s.warm?.() ?? [])); await this.ctx.engine.warmup({ extra, wet: false }); }
  events(ev: readonly SwarmEvent[]): void { const c = this.ctx, art = c.art as StageArt; for (const e of ev) { this.cam.onEvent(e, c); for (const s of this.systems) s.onEvent?.(e, c); art.onEvent?.(e, c.now); } }
  update(state: SwarmState, alpha: number, dt: number): void {
    const c = this.ctx, e = c.engine; c.state = state; c.alpha = alpha; c.dt = dt; c.now = state.time - (1 - alpha) / 30; U.uLampImage.value = 0.42; // a lantern right above a brook would lie on it as a white blot
    // the hour: the rules say it, but the last of the night becomes morning in one long breath, whatever the clock stood at
    if (state.phase === 'victory') this.dawn = this.dawn < 0 ? Math.min(state.day, 0.97) : this.dawn + (1 - this.dawn) * (1 - Math.exp(-0.9 * dt)); else this.dawn = -1; e.setDay(this.dayOverride ?? (this.dawn >= 0 ? this.dawn : state.day));
    { const a = e.air; /* what falls on a flat piece of ground, as the picture shows it: 2.4 at sunset, 1.3 under a bright moon, 0.6 in the blackest hour */ c.dark = clamp01((1.7 - a.exposure * (a.sunI * 0.6 * lum(a.sunColor) + a.skyI * 1.05 * lum(a.skyMid))) / 1.1) * e.night; }
    const w = c.art.wetness; U.uWetness.value = typeof w === 'function' ? w(e.day) : w ?? 0; this.cam.update(c, kitOf(c)?.shake ?? 0); this.gloom = this.cam.gloom; if (this.gloom > 0.002) { const a = e.air, g = this.gloom; a.exposure *= 1 - 0.62 * g; a.sat *= 1 - 0.55 * g; a.vignette += 0.35 * g; } { const p = kitOf(c)?.pale ?? 0; if (p > 0) e.air.sat *= 1 - 0.72 * p; }
    for (const s of this.systems) s.update(c); this.crowd.finish(); c.art.update?.(dt, e.time + dt, e.day, e.night); e.update(dt);
  }
  dispose(): void { U.uLampImage.value = 1; for (const s of this.systems) s.dispose?.(); disposeArt(this.ctx.engine, this.ctx.art); }
}
