/** How a figure walks and dashes: pure functions, shared by the rules and by the guest's own prediction (src/swarm/net). They read and write only the motion fields of `h`: x z px pz dir pdir moving stillT dashT dashCd dashDir dashV flags. A dashV below nothing is a leap: through the air, and no wall stops it. */
import { lerpAngle } from '@/core/math';
import { SHF, type MoveInput, type SwarmHero } from '../types';
import type { Grid } from './grid';

export const HERO_R = 0.45;
/** a dash: how far, how long, seconds until the next (times HeroStats.dash) */ export const DASH = { dist: 5.2, time: 0.2, cd: 2.6 }; /** so little of the pause is none: a guest hears of it rounded to a thousandth, and both must say yes in the same step */ const NEARLY = 0.002;
const ANG = [0, 0.5, -0.5, 1, -1, 1.4, -1.4], p = { x: 0, z: 0 };
/** a step that glides along walls, shores and the rim */
export function glide(h: { x: number; z: number }, dx: number, dz: number, g: Grid, r = HERO_R): void {
  const len = Math.hypot(dx, dz); if (!(len > 1e-7)) return; const n = Math.max(1, Math.ceil(len / 0.4)), sx = dx / n, sz = dz / n, wet = g.stage.land.blocked, stuck = !!wet?.(h.x, h.z);
  for (let i = 0; i < n; i++) {
    let ok = false; for (const a of ANG) { const c = Math.cos(a), s = Math.sin(a); p.x = h.x + (sx * c - sz * s) * c; p.z = h.z + (sx * s + sz * c) * c; if (g.pushOut(p, r)) g.pushOut(p, r); g.clampIn(p, r); if (!stuck && wet?.(p.x, p.z)) continue; ok = true; break; }
    if (!ok) return; h.x = p.x; h.z = p.z;
  }
}
/** Begin a dash: where the stick points, else where the figure looks. False when it is not possible right now. */
export function startSwarmDash(h: SwarmHero, m: MoveInput | undefined): boolean {
  if (h.state !== 'alive' || h.dashCd > NEARLY || h.dashT > 0) return false; if (m && Math.hypot(m.mx, m.mz) > 0.1) h.dir = Math.atan2(m.mx, m.mz);
  h.dashDir = h.dir; h.dashT = DASH.time; h.dashV = DASH.dist / DASH.time; h.dashCd = h.dashCdMax; h.stillT = 0; h.flags |= SHF.DASHING; return true;
}
/** An ability that carries the figure along: a leap over their heads, or (not `over`) a run through the crowd. The dash keeps its own clock. */
export function startSwarmLeap(h: SwarmHero, dir: number, len: number, time: number, over = true): void { h.dir = h.dashDir = dir; h.dashT = time; h.dashV = len / time * (over ? -1 : 1); h.stillT = 0; h.flags |= SHF.DASHING; }
export function stepSwarmHero(h: SwarmHero, m: MoveInput | undefined, g: Grid, dt: number): void {
  h.px = h.x; h.pz = h.z; h.pdir = h.dir; if (h.dashCd > 0) h.dashCd = Math.max(0, h.dashCd - dt);
  if (h.state !== 'alive') { h.moving = 0; h.dashT = 0; h.stillT = 0; h.flags &= ~SHF.DASHING; return; }
  if (h.dashT > 0) { const t = Math.min(dt, h.dashT); if (h.dashV < 0) { h.x -= Math.sin(h.dashDir) * h.dashV * t; h.z -= Math.cos(h.dashDir) * h.dashV * t; } else glide(h, Math.sin(h.dashDir) * h.dashV * t, Math.cos(h.dashDir) * h.dashV * t, g); h.dashT -= dt; h.moving = 1; h.stillT = 0; if (h.dashT <= 1e-6) { h.dashT = 0; h.flags &= ~SHF.DASHING; } return; }
  let mx = m ? m.mx : 0, mz = m ? m.mz : 0, l = Math.hypot(mx, mz); if (!(l < 1e6)) mx = mz = l = 0; if (l > 1) { mx /= l; mz /= l; l = 1; }
  if (l > 0.08) { glide(h, mx * h.speed * dt, mz * h.speed * dt, g); h.moving = l; h.stillT = 0; h.dir = lerpAngle(h.dir, Math.atan2(mx, mz), Math.min(1, dt * 16)); } else { h.moving = 0; h.stillT += dt; }
}
