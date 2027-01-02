/**
 * The Portal Arch: one way in and the same way out again, a good bit further back. Whoever steps into it is wound up into a point; a line of rose light runs back along the road with barbs that all point the wrong way; and up there a hoop opens and lets somebody fall out.
 * With one branch the way back is long, with the other two it is cold in there. In the great act it draws its breath in, and everything on the road rolls toward it.
 */
import type { Enemy, Tower } from '@/sim/types';
import { TOP_LEVEL } from '@/sim/types';
import type { Look } from '../looks';
import { col, len2, rnd } from '../common';
import type { Core } from '../core';
import { D } from '../decals';
import { act, bodyOf, BODY, quake, memo } from '../dolls';
import { P, T } from '../recipes';
import { RB } from '../ribbons';
import { clamp01, h1, out3, piece, pop, room, standing } from '../towerkit';
import type { ViewCtx } from '../../types';

const ROSE = '#ff5fd0', PALE = '#ffe2f8', PLUM = '#8a1f9a', ICE = '#9fe8ff';
const SPARK = { ...P.finespark, color: PALE, color2: ROSE }, MOTE = { ...P.firefly, color: PALE, color2: ROSE }, STAR = { ...P.ice6, color: '#f2fdff', color2: '#58c8ff' };

/** three arms that wind in to a point (or out of it), standing upright across the road. k 0..1: how much of it is left */
function whirl(c: Core, x: number, y: number, z: number, tx: number, tz: number, r: number, k: number, spin: number, w: number): void {
  for (let i = 0; i < 3; i++) { c.ribbons.begin(RB.STREAK, w, col(i === 1 ? PALE : i ? PLUM : ROSE), 1, 1); for (let j = 0; j <= 10; j++) { const u = j / 10, a = spin + i * 2.094 + u * 4.4, d = r * k * u, sd = Math.cos(a) * d, up = Math.sin(a) * d; c.ribbons.pt(x - tz * sd, y + up, z + tx * sd, 1, 0.25 + 0.75 * Math.sin(u * Math.PI)); } }
}
/** a hoop that stands across the road: an edge that shimmers and a thin one inside it */
function hoop(c: Core, x: number, y: number, z: number, tx: number, tz: number, r: number, k: number, t: number, ice: boolean): void {
  if (k < 0.03) return; for (const [q, w, cc] of [[1, 0.15, ROSE], [0.93, 0.07, PALE], [1.12, 0.05, ice ? ICE : PLUM]] as const) { c.ribbons.begin(RB.STREAK, w * k, col(cc), 1, 1); for (let j = 0; j <= 18; j++) { const a = j / 18 * 6.2832, d = r * q * (1 + 0.05 * Math.sin(a * 5 + t * 22)) * (0.3 + 0.7 * k); c.ribbons.pt(x - tz * Math.cos(a) * d * k, y + Math.sin(a) * d, z + tx * Math.cos(a) * d * k); } }
}

/** When a whole crowd goes at once: a doorway that stands open already is not drawn again on top of itself. */
const doors = memo(() => [] as { x: number; z: number; t: number }[]);
function open(c: Core, x: number, z: number, near: number): boolean { const L = doors(c); let w = 0; for (const d of L) if (c.now - d.t < 0.3 && c.now >= d.t) L[w++] = d; L.length = w; if (L.some((d) => len2(d.x - x, d.z - z) < near)) return false; L.push({ x, z, t: c.now }); return true; }

/** One of them goes the long way round. */
function through(c: Core, v: ViewCtx, x: number, z: number, x2: number, z2: number, r: number, t: Tower | undefined, great: boolean): void {
  const k = room(c, great ? 0.5 : 1), ice = t?.branch === 'b', way = piece(v, x, z, x2, z2), y = c.y(x, z), y2 = c.y(x2, z2), s = 0.85 + 0.75 * r, a = way.at(0), ax = a.tx, az = a.tz, b = way.at(1), bx = b.tx, bz = b.tz, FLY = Math.min(0.34, 0.16 + way.len * 0.006), H = 0.95 * s;
  if (open(c, x, z, 0.6)) act(c, 0.3, (q) => { const e = 1 - q; whirl(c, x, y + H, z, ax, az, 1.25 * s, e * e, q * 9, 0.13 * (0.5 + 0.5 * e)); hoop(c, x, y + H, z, ax, az, 1.35 * s, 1 - q * q, q, ice); }); c.sprites.emit(P.pop, x, y + H, z, 0, 0, 0, 1.1 * s, col(PALE), col(ROSE), 0.2);
  // the way back: two lines along the road and barbs that run with them
  act(c, FLY + 0.3, (_k, q) => { const hd = clamp01(q / FLY), tl = clamp01((q - 0.14) / (FLY + 0.16)) ** 1.2; if (hd - tl < 0.01) return; for (const o of [-1, 1]) { c.ribbons.begin(RB.STREAK, (o < 0 ? 0.13 : 0.075) * k, col(o < 0 ? ROSE : PALE), 1, 1); for (let i = 0; i <= 12; i++) { const u = tl + (hd - tl) * i / 12, p = way.at(u, o * 0.16 * Math.sin(u * way.len * 1.1)), e = Math.sin(u * Math.PI); c.ribbons.pt(p.x, c.y(p.x, p.z) + 0.45 + 0.5 * e, p.z, 1, 0.12 + 0.88 * i / 12); } }
    const n = Math.min(7, Math.floor(way.len / 3.4)); for (let i = 1; i <= n; i++) { const u = i / (n + 1), on = clamp01((hd - u) * 9) * clamp01(1 - (tl - u) * 7); if (on < 0.05) continue; for (const o of [-1, 1]) { c.ribbons.begin(RB.STREAK, 0.09 * on * (0.6 + 0.4 * k), col(i % 2 ? PALE : ROSE), 1, 1); const tip = way.at(u), px = tip.x, pz = tip.z, e = way.at(Math.max(0, u - 0.75 / way.len), o * 0.62); c.ribbons.pt(px, c.y(px, pz) + 0.14, pz); c.ribbons.pt(e.x, c.y(e.x, e.z) + 0.14, e.z, 1, 0.3); } } });
  c.later(FLY, () => {
    c.decals.add(D.RING, x2, z2, 1.7 * s, col(ROSE), 0.42, { p: 1 }); c.puff(MOTE, 5 * k, x2, y2 + H, z2, 2.4, 1.6, 0.5, 1.1); c.puff(SPARK, 7 * k, x2, y2 + H, z2, 6, 3, 0.2, 1.4); c.wheel(P.skirt, 4 * k, x2, z2, 0.4, 0.14, 2.6, 0.4, 0, 0.95, c.dust); if (k > 0.5) c.flash(x2, y2 + 1.2, z2, ROSE, 9, 5, 0.25); if (ice) { c.sprites.emit(STAR, x2, y2 + H, z2, 0, 0, 0, 3.2 * s); c.decals.add(D.FROSTRING, x2, z2, 1.6 * s, col(ICE), 0.7); c.toss(T.ice, 5 * k, x2, y2 + H, z2, 3.4, 3.4, col('#d8f6ff'), col(ICE), 1); c.wheel(P.mist, 4, x2, z2, 0.5, 0.3, 2, 0.5, 1, 1.2); }
  });
  if (open(c, x2, z2, great ? 1.7 : 0.6)) act(c, 0.62, (q) => { const on = q < 0.25 ? pop(q / 0.25, 0.5) : 1 - clamp01((q - 0.5) / 0.5) ** 2; hoop(c, x2, y2 + H * 1.05, z2, bx, bz, 1.3 * s, on, q, ice); if (q < 0.5) whirl(c, x2, y2 + H * 1.05, z2, bx, bz, 1.15 * s, out3(q * 2), -q * 8, 0.12 * (1 - q * 2) + 0.01); }, FLY * 0.8);
}

export const look: Look = {
  tower: (c, e, v) => { // the event carries the number of the one who went through, and where: the arch is the nearest that has just sent it
    if (e.k !== 'port') return; let t: Tower | undefined, bd = 1e9; for (const o of v.state.towers) { if (o.type !== 'portal') continue; const d = len2(o.x - e.x, o.z - e.z) + (v.state.time - o.shotT > 0.1 ? 50 : 0); if (d < bd) { bd = d; t = o; } }
    const great = !!t && t.level >= TOP_LEVEL && len2(t.x - e.x, t.z - e.z) > 1.3; if (great && t) { c.streak(e.x, c.y(e.x, e.z) + 0.6, e.z, t.x, c.y(t.x, t.z) + 1.5, t.z, 0.13, col(ROSE), 0.16); } through(c, v, great && t ? t.x : e.x, great && t ? t.z : e.z, e.x2, e.z2, e.r, t, great);
  },
  wake: (c, e, v) => { // it breathes in
    const t = standing(v, e.id), y = c.y(e.x, e.z), n = 9, s0 = rnd(0, 6.28), L: Enemy[] = v.state.enemies.filter((o) => o.hp > 0 && o.alt <= 0.3 && len2(o.x - e.x, o.z - e.z) < e.r).slice(0, 10); c.overlay.tone(e.x, y, e.z, '#3a0d4a', 0.36, e.t, e.r * 0.6); c.decals.add(D.RING, e.x, e.z, e.r / 0.94, col(ROSE), 0.5, { p: 1, alpha: 0.8 });
    for (let i = 0; i < 3; i++) c.wheel(P.skirt, 6, e.x, e.z, e.r * (0.85 - i * 0.2), 0.2, -e.r * 1.1, 0.3, 2.4, 1.1, c.dust, null, i * e.t * 0.25); c.toss(T.pebble, 7, e.x + rnd(-2, 2), y + 0.2, e.z + rnd(-1, 1), 1.2, 3, c.dustDark, c.dust, 1);
    act(c, e.t + 0.1, (_k, q) => { const k = q / e.t; for (let i = 0; i < n; i++) { const a0 = s0 + i / n * 6.283, u = clamp01(k * 1.6 - 0.6 * h1(i * 3)), hd = u * u, tl = clamp01(hd - 0.34 * (1 - 0.6 * u)); if (u <= 0 || tl > 0.95) continue; c.ribbons.begin(RB.STREAK, i % 3 ? 0.09 : 0.15, col([ROSE, PALE, PLUM][i % 3]), 1, 1); for (let j = 0; j <= 9; j++) { const w = tl + (hd - tl) * j / 9, d = e.r * 0.95 * (1 - w) + 0.15, a = a0 + w * 2.6, px = e.x + Math.sin(a) * d, pz = e.z + Math.cos(a) * d; c.ribbons.pt(px, c.y(px, pz) + 0.14 + 1.5 * w ** 3, pz, 1, 0.1 + 0.9 * j / 9); } }
      for (const o of L) { bodyOf(c, v, o); const dx = e.x - BODY.x, dz = e.z - BODY.z, d = len2(dx, dz) || 1, l = Math.min(d, 1.1 + 1.6 * clamp01(k)); c.ribbons.begin(RB.STREAK, 0.07, col(PALE), clamp01(k * 2), 1); for (let j = 0; j <= 3; j++) { const u = j / 3; c.ribbons.pt(BODY.x + dx / d * l * u, BODY.y + 0.5 * BODY.s + 0.15 * Math.sin(q * 20 + u * 6 + o.id), BODY.z + dz / d * l * u, 1, 1 - u); } } });
    c.later(e.t, () => { const ice = t?.branch === 'b'; c.decals.add(D.BURST, e.x, e.z, 3.4, col(ice ? ICE : PALE), 0.36, { p: 1 }); c.sprites.emit(P.pop, e.x, y + 1.5, e.z, 0, 0, 0, 5, col(PALE), col(ROSE)); c.sprites.emit(P.rays, e.x, y + 1.5, e.z, 0, 0, 0, 3.4, col(PALE)); c.puff(SPARK, 14, e.x, y + 1.4, e.z, 9, 5, 0.3, 1.7); c.flash(e.x, y + 1.6, e.z, ROSE, 24, 10, 0.3); quake(v, 0.4, e.x, e.z); });
  },
};
