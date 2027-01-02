/** The guest's own figure, ahead of the host by as much as the line takes, with the rules' own steps (sim/move.ts). What the host says otherwise is folded in so gently that nobody notices. */
import { lerpAngle } from '@/core/math';
import { abilityOf } from '@/content/heroes';
import type { Ground, Mark } from '@/sim/landing';
import { Grid } from '../sim/grid';
import { arrives, bears, groundOf, nightLanding } from '../sim/lands';
import { startSwarmDash, stepSwarmHero } from '../sim/move';
import type { StageDef } from '../stages/types';
import { SHF, TICK, type MoveInput, type SwarmHero } from '../types';

export interface Pending { seq: number; in: MoveInput & { pour: boolean; focus: number }; dash: boolean; go?: Way | null }
/** an ability that carries the figure along (sim/lands.ts CARRIES): where the hand lay, and for a leap exactly whose place; or back to where its copy stands */ export interface Way { at: { x: number; z: number } | null; mark: Mark | null; back?: { x: number; z: number } }
/** what the host says about it in every packet */ export interface OwnWord { x: number; z: number; dir: number; speed: number; dashCd: number; dashT: number; dashDir: number; dashV: number; state: SwarmHero['state'] }
/** further than this it has been carried off (helped up, moved house): shown as such */ const SNAP = 9;
export class OwnFigure {
  private h: SwarmHero | null = null; private p = { x: 0, z: 0, dir: 0 }; private ox = 0; private oz = 0; private od = 0; /** last correction in units, before smoothing */ error = 0; readonly grid: Grid; private readonly ground: Ground;
  constructor(stage: StageDef) { this.grid = new Grid(stage); this.ground = groundOf(this.grid); }
  /** where it really stands by our reckoning */ get at(): { x: number; z: number } | null { return this.h; }
  /** where it is drawn */ shown = { x: 0, z: 0 }; /** where the last ability of ours led to */ readonly to = { x: 0, z: 0, dir: 0 };
  forget(): void { this.h = null; }
  hear(w: OwnWord, like: SwarmHero, pending: Pending[], still: boolean): void {
    const was = this.h, n: SwarmHero = { ...like, ...w, px: w.x, pz: w.z, pdir: w.dir, flags: w.dashT > 0 ? like.flags | SHF.DASHING : like.flags & ~SHF.DASHING, stillT: was?.stillT ?? 0, moving: was?.moving ?? 0 }; let prev = { x: n.x, z: n.z, dir: n.dir };
    if (!still) for (const e of pending) { prev = { x: n.x, z: n.z, dir: n.dir }; if (e.dash) startSwarmDash(n, e.in); if (e.go) { this.go(n, e.go); prev = { x: n.x, z: n.z, dir: n.dir }; } stepSwarmHero(n, e.in, this.grid, TICK); }
    if (was) { const ex = was.x - n.x, ez = was.z - n.z, d = Math.hypot(ex, ez); this.error = still ? 0 : d; if (d > SNAP) this.ox = this.oz = this.od = 0; else { this.ox += ex; this.oz += ez; this.od += lerpAngle(n.dir, was.dir, 1) - n.dir; } }
    this.p = pending.length && !still ? prev : { x: n.x, z: n.z, dir: n.dir }; this.h = n;
  }
  /** One tick of our own. Where a dash began, if one did. */
  step(e: Pending, still: boolean): { x: number; z: number; dir: number } | null {
    const h = this.h; if (!h) return null; this.p = { x: h.x, z: h.z, dir: h.dir }; if (still) { h.moving = 0; return null; } const at = { x: h.x, z: h.z }, d = e.dash && startSwarmDash(h, e.in); if (e.go) { this.go(h, e.go); this.p = { x: h.x, z: h.z, dir: h.dir }; } stepSwarmHero(h, e.in, this.grid, TICK); return d ? { ...at, dir: h.dashDir } : null;
  }
  /** the same steps as the rules' own (sim/casts.ts), from where it stands by now */
  private go(h: SwarmHero, w: Way): void {
    if (w.back) { this.to.dir = Math.atan2(w.back.x - h.x, w.back.z - h.z); this.to.x = w.back.x; this.to.z = w.back.z; arrives(h, w.back.x, w.back.z); return; } const l = nightLanding(this.ground, h, 'a', w.at, w.mark); this.to.x = l.x; this.to.z = l.z; this.to.dir = l.dir; bears(h, abilityOf(h.hero, 'a').id, l);
  }
  /** the same place the rules would choose when nobody has pointed */ get land(): Ground { return this.ground; }
  /** `a`: part of our own tick, `alpha`: the picture's. The picture shows lerp(px, x, alpha): the pair keeps the true speed while it lands exactly where the figure is. */
  show(o: SwarmHero, a: number, alpha: number, dt: number): void {
    const h = this.h; if (!h) return; const k = Math.exp(-dt / 0.11); this.ox *= k; this.oz *= k; this.od *= k; const vx = h.x - this.p.x, vz = h.z - this.p.z, x = this.p.x + vx * a + this.ox, z = this.p.z + vz * a + this.oz; this.shown.x = x; this.shown.z = z;
    o.px = x - vx * alpha; o.x = x + vx * (1 - alpha); o.pz = z - vz * alpha; o.z = z + vz * (1 - alpha); o.dir = o.pdir = lerpAngle(this.p.dir, h.dir, a) + this.od; o.moving = h.moving; o.stillT = h.stillT; o.dashT = h.dashT; o.dashCd = h.dashCd; o.dashDir = h.dashDir; o.dashV = h.dashV; o.speed = h.speed; o.flags = (o.flags & ~SHF.DASHING) | (h.flags & SHF.DASHING);
  }
}
