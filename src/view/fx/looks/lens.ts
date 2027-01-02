/**
 * The Sun Obelisk: a steady beam, and the building draws it itself (view/towers/toys/lens). What stands here is what the light does where it arrives: a burnt line behind whoever walks in it, glowing at the edges, and motes that rise.
 * The great act is noon: the ground round the tower lies in full light for five seconds, a disc of it with a hard rim, and everybody has a short black shadow that points away from the sun. Who falls in it bursts.
 */
import { TOP_LEVEL, type Tower } from '@/sim/types';
import type { Look } from '../looks';
import { col, len2, rnd } from '../common';
import type { Core } from '../core';
import { D } from '../decals';
import { act, bodyOf, memo, quake } from '../dolls';
import { P } from '../recipes';
import { RB } from '../ribbons';
import { burst, clamp01, HOOP, INK, loop, onLand, out3, room, standing } from '../towerkit';
import type { ViewCtx } from '../../types';

const SUN = '#ffb03a', HEAT = '#e0561a', PALE = '#fff0b0', SCORCHED = col('#7a4a34');
const MOTE = { ...P.ember, color: PALE, color2: SUN, life: [0.5, 1] as const }, FLARE = { ...P.star, color: PALE, color2: HEAT, form: [8, 0.34, 0, 0.03] as const };
const mem = memo(() => ({ next: new Map<number, number>(), /** until when it is noon, per tower */ noon: new Map<number, number>() }));

/** Burnt by nothing but light. */
function burn(c: Core, x: number, z: number, r: number, noon: boolean): void {
  const y = c.ground.y(x, z); if (c.ground.isWater(x, z)) { c.puff(P.steam, 1, x, c.y(x, z) + 0.1, z, 0.5, 1.2, 0.2, 0.9); return; } if (!onLand(c, x, z)) return;
  c.decals.add(D.SCORCH, x, z, r, SCORCHED, noon ? 0.9 : 1.5, { p: 1, alpha: noon ? 0.4 : 0.55 }); if (Math.random() < 0.6) c.sprites.emit(MOTE, x + rnd(-0.3, 0.3), y + 0.3, z + rnd(-0.3, 0.3), rnd(-0.5, 0.5), rnd(0.8, 1.8), rnd(-0.5, 0.5), 1.1);
}
/** somebody fell at noon: the light goes out of them in all directions */
function goes(c: Core, x: number, y: number, z: number): void { const q = room(c, 1); c.sprites.emit(FLARE, x, y + 0.4, z, 0, 1, 0, 1.3 + 1.1 * q); c.decals.add(D.BURST, x, z, 1.9, col(PALE), 0.35, { p: 1 }); burst(c, MOTE, 8 * q, x, y + 0.4, z, 5, 1.3, null, null, 1); if (q > 0.6) c.sprites.emit(HOOP, x, y + 0.5, z, 0, 0, 0, 1.7, col(PALE), col(SUN)); }

/** High Noon. */
function noon(c: Core, v: ViewCtx, id: number, x: number, z: number, r: number, t0: number): void {
  const LASTS = 5, y = c.y(x, z), R = Math.max(10, Math.min(12, r)), seen = new Map<number, [number, number, number]>(); let begun = false, lamp = 0;
  act(c, t0 + LASTS + 0.5, (_k, t) => {
    const s = t - t0; if (s < 0) { if (Math.random() < c.dt * 30) { const a = rnd(0, 6.28), d = rnd(0.4, 1) * R, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d; if (onLand(c, px, pz)) c.sprites.emit(MOTE, px, c.y(px, pz) + 0.2, pz, 0, 3.2, 0, 1.4); } return; }
    if (!begun) { begun = true; c.decals.add(D.RING, x, z, R * 1.1, col(PALE), 0.6, { p: 1 }); c.decals.add(D.BURST, x, z, R * 1.25, col(PALE), 0.5, { p: 1 }); c.flash(x, y + 6, z, PALE, 30, R + 8, 0.5); quake(v, 0.2, x, z); mem(c).noon.set(id, c.now + LASTS); }
    const on = out3(s / 0.35) * (1 - clamp01((s - LASTS) / 0.45)), rr = R * (0.3 + 0.7 * out3(s / 0.35)); c.decals.push(D.POOL, x, y, z, rr / 0.96, rr / 0.96, 0, col('#ffd98a'), 1, 0.02, s, 0.2, INK, 0.34 * on); loop(c, x, z, rr, 0.1 * on, col(SUN)); loop(c, x, z, rr - 0.32, 0.035 * on, col(PALE));
    if ((lamp -= c.dt) <= 0 && s < LASTS - 0.2) { lamp = 0.5; c.flash(x, y + 7, z, '#ffe2a0', 13 * on + 1, R + 6, 0.75); }
    let n = 16; for (const e of v.state.enemies) { const d = len2(e.x - x, e.z - z); if (d > R || d < 0.6) continue; const b = bodyOf(c, v, e); seen.set(e.id, [b.x, b.y, b.z]); if (n-- <= 0) continue; // a short hard shadow, away from the sun
      const ux = (b.x - x) / d, uz = (b.z - z) / d, l = (0.5 + 0.9 * d / R) * b.s * 1.25; c.ribbons.begin(RB.STREAK, 0.36 * b.s, INK, 0.5 * on, 0); for (let i = 0; i <= 3; i++) { const q = (0.15 + 0.85 * i / 3) * l, px = b.x + ux * q, pz = b.z + uz * q; c.ribbons.pt(px, c.y(px, pz) + 0.05, pz, 1, i === 3 ? 0.15 : 1 - 0.2 * i); } }
    if (s < LASTS) for (const [q, p] of seen) if (!v.state.enemies.some((e) => e.id === q)) { seen.delete(q); if (standing(v, id)) goes(c, p[0], p[1], p[2]); }
  });
}

export const look: Look = {
  each: (c, v, x) => {
    const t = x as Tower; if (!t.beams.length) return; const M = mem(c), at = M.next.get(t.id) ?? 0; if (c.now < at) return; const high = t.level >= TOP_LEVEL && (M.noon.get(t.id) ?? 0) > c.now, wide = t.branch === 'b'; M.next.set(t.id, c.now + (high ? 0.34 : wide ? 0.24 : 0.19) / room(c, 0.12));
    for (const id of t.beams) { const e = v.state.enemies.find((q) => q.id === id); if (!e || e.alt > 1.2) continue; burn(c, e.x + rnd(-0.15, 0.15), e.z + rnd(-0.15, 0.15), wide ? 0.92 : 0.58, high); }
  },
  wake: (c, e, v) => noon(c, v, e.id, e.x, e.z, e.r, e.t),
};

