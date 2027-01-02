/** Everything that lies or hangs somewhere for a while: fire, smoke, ink, lines. The clock, the walk through whoever stands in it, and the end are here; what one of them does is a ZoneSim in the file of whoever makes it. Fire, and what the monsters leave behind, belong to nobody in particular and are at the bottom. */
import { hurtSoldier } from './soldiers';
import { order, touch } from './elements';
import { HERO_SIM } from './heroes';
import { MONSTER_SIM } from './monsters';
import { TOWER_SIM } from './towers';
import type { ZoneKind } from './types';
import { Q, registry, TICK, type Mob, type World, type ZoneX } from './world';

export interface ZoneSim {
  /** seconds between two calls of hit */ beat?: number;
  /** every tick, before hit. x.tick is what is left until the next beat: one that keeps its own time sets it */ step?(w: World, x: ZoneX, dt: number): void;
  hit?(w: World, x: ZoneX, m: Mob): void;
  /** its time is up */ end?(w: World, x: ZoneX): void;
  /** reaches only the ground */ flat?: boolean;
  /** line: r wide each side of len along dir */ shape?: 'disc' | 'line';
}
const COMMON: { zones: Partial<Record<ZoneKind, ZoneSim>> } = { zones: {
  fire: { beat: 0.25, flat: true, hit: (w, x, m) => { if (x.slow < 1) w.slow(m, x.slow, 0.4); touch(w, m, x.by); w.damage(m, x.dps * 0.25, 'fire', x.by, 0, false, true); w.burn(m, x.dps * 0.25, 1.2, x.by); } },
  /** mends pests, wears down soldiers */ spore: { step: (w, x) => { if (x.tick > 0) return; x.tick = 0.5; const z = x.z; for (const q of w.state.soldiers) if ((q.x - z.x) ** 2 + (q.z - z.z) ** 2 < z.r * z.r) hurtSoldier(w, q, 5 * w.biteMul, w.mobs[0], true); for (const m of w.query(z.x, z.z, z.r, Q.zones)) if (!m.boss) m.e.hp = Math.min(m.e.maxHp, m.e.hp + m.e.maxHp * 0.02); } },
  web: { step: (w, { z }) => { for (const q of w.soldiers) if ((q.s.x - z.x) ** 2 + (q.s.z - z.z) ** 2 < z.r * z.r) q.webT = w.time + 0.1; } },
  dust: { step: (w, { z }) => { for (const t of w.towers) if ((t.t.x - z.x) ** 2 + (t.t.z - z.z) ** 2 < z.r * z.r) t.dust = 0.5; } },
} };
const simOf = registry<ZoneKind, ZoneSim>('zones', () => [{ COMMON }, HERO_SIM, TOWER_SIM, MONSTER_SIM]);

/** Whoever touches it now. `wide` = how far a line reaches to each side; a seam keeps half its length in r, the others their whole length in len. */
export function inZone(w: World, x: ZoneX, wide = x.z.r, half = x.z.len / 2): Mob[] {
  const z = x.z, s = Math.sin(z.dir), c = Math.cos(z.dir); return w.query(z.x, z.z, half + wide, Q.zones).filter((q) => { const dx = q.e.x - z.x, dz = q.e.z - z.z, a = dx * s + dz * c, k = Math.max(-half, Math.min(half, a)); return (dx - s * k) ** 2 + (dz - c * k) ** 2 < (wide + q.r) ** 2; });
}
/** Keeps to the pests under it (Following Rain). */
function chase(w: World, x: ZoneX): void {
  const z = x.z; if (!x.prey || x.prey.dead || x.prey.burrow > 0) { x.prey = null; let bd = 1e9; for (const m of w.spot(z.x, z.z, z.r + 4, Q.zones)) { const d = (m.e.x - z.x) ** 2 + (m.e.z - z.z) ** 2 - (m.boss ? 40 : 0); if (d < bd) { bd = d; x.prey = m; } } }
  const m = x.prey; if (!m) return; const dx = m.e.x - z.x, dz = m.e.z - z.z, d = Math.hypot(dx, dz), v = Math.min(d, x.chase * TICK); if (d > 0.01) { z.x += (dx / d) * v; z.z += (dz / d) * v; }
}
export function updateZones(w: World): void {
  const s = w.state, was = w.deal, muted = w.muted; let gone = false;
  for (const x of w.zones) {
    const z = x.z, S = simOf(z.kind); w.deal = x.deal; if (x.follow) { z.x = x.follow.x; z.z = x.follow.z; } if (x.chase > 0) chase(w, x); if (x.boost > 0) for (const t of w.towers) if ((t.t.x - z.x) ** 2 + (t.t.z - z.z) ** 2 < x.boostR ** 2) { t.key = Math.max(t.keyT > w.time ? t.key : 0, x.boost); t.keyT = Math.max(t.keyT, w.time + 0.2); }
    z.t += TICK; if (z.t >= z.dur) { gone = true; x.onEnd?.(); S?.end?.(w, x); continue; } x.tick -= TICK; if (!S) continue;
    w.muted = true; S.step?.(w, x, TICK);   // what one stands in comes from no side: no door helps. A bang at the end does
    if (S.hit && x.tick <= 0) { x.tick = S.beat ?? 0.5; for (const m of order(w, S.shape === 'line' ? inZone(w, x) : [...w.query(z.x, z.z, z.r, Q.zones)], x.deal.el, x.by)) if (!(S.flat && w.isAir(m))) S.hit(w, x, m); }
    w.muted = muted;
  }
  w.deal = was; if (gone) { w.zones = w.zones.filter((x) => x.z.t < x.z.dur); s.zones = s.zones.filter((z) => z.t < z.dur); }
}
