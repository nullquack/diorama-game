/**
 * The Dragon Roost: the dragon itself flies where the rules say (view/towers/flight.ts); here is what it leaves behind. Fire that is laid down along the road like paint out of a broad brush, wind from the wings to both sides, and a black lane that glows for a while.
 * The Old One leaves a road that burns. The mother is heard first: the ground beats twice, embers rise along the whole road, a shadow falls over the Hearth; and then everything between there and the gate is on fire.
 */
import type { Zone } from '@/sim/types';
import { TICK } from '@/sim/types';
import type { Look } from '../looks';
import { col, rnd } from '../common';
import type { Core } from '../core';
import { D } from '../decals';
import { act, memo, quake } from '../dolls';
import { P, T } from '../recipes';
import { RB } from '../ribbons';
import { clamp01, h1, onLand, piece, room, some } from '../towerkit';
import type { ViewCtx } from '../../types';

const FIRE = '#ff5a24', HEART = '#ffdc7a', BLOOD = '#b8143c', COAL = '#3a1220';
const TONGUE = { ...P.flame, life: [0.42, 0.72] as const, size: [0.42, 0.68] as const, gravity: -0.7, drag: 2.4, color: '#ff8a2a', color2: '#d61f3a' }, SPIT = { ...P.ember, color: HEART, color2: FIRE }, SOOT = { ...P.soot, color: '#7a5a6a', color2: '#4a3048', glow: 0.25 };
interface Way { x: number; z: number; left: number; beat: number; n: number }
const flown = memo(() => new Map<number, Way>());

/** One step of it: across the whole width of what it burns. */
function lay(c: Core, x: number, z: number, sx: number, sz: number, r: number, big: boolean, n: number): void {
  const k = big ? 1 : room(c, 0.35), m = Math.round((big ? 7 : 4) * (0.6 + 0.4 * k)), y = c.y(x, z); if (n % 2 === 0) c.decals.add(D.SCORCH, x, z, r * 1.12, col(COAL), big ? 3.4 : 2.2, { p: 1, alpha: 0.9 });
  for (let i = 0; i < m; i++) { const u = (i + 0.5) / m * 2 - 1, w = u * r * 0.92, px = x + sz * w + sx * rnd(-0.4, 0.4), pz = z - sx * w + sz * rnd(-0.4, 0.4); if (!onLand(c, px, pz)) continue; const mid = 1 - u * u; c.sprites.emit(TONGUE, px, c.y(px, pz) + 0.12, pz, sx * 1.6 + sz * u * 1.6, 0.5 + 0.9 * mid, sz * 1.6 - sx * u * 1.6, (big ? 1.75 : 1.05) * (0.7 + 0.5 * mid), i % 3 ? null : col(HEART), i % 3 ? null : col(FIRE), 0.06 * Math.abs(u), 0.8 + 0.5 * mid); }
  for (let i = c.sprites.count((big ? 4 : 2) * k); i > 0; i--) c.sprites.emit(SPIT, x + rnd(-r, r), y + 0.4, z + rnd(-r, r), sx * 3 + rnd(-2, 2), rnd(1, 4), sz * 3 + rnd(-2, 2), big ? 1.6 : 1.2); if (n % 3 === 0) c.sprites.emit(SOOT, x, y + 0.8, z, sx * 1.5, 1.6, sz * 1.5, big ? 1.45 : 0.85);
}
/** the wind of the wings lies to both sides of it */
function wings(c: Core, x: number, z: number, sx: number, sz: number, r: number, big: boolean): void { for (const s of [-1, 1]) for (let i = c.sprites.count(big ? 3 : 1); i > 0; i--) { const q = rnd(4, 7) * (big ? 1.5 : 1), px = x + sz * s * r * 1.1, pz = z - sx * s * r * 1.1; if (onLand(c, px, pz)) c.sprites.emit(P.skirt, px, c.y(px, pz) + 0.15, pz, sz * s * q - sx * 1.5, 0.5, -sx * s * q - sz * 1.5, big ? 1.7 : 1.05, c.dust); } }

function drake(c: Core, z: Zone, v: ViewCtx): void {
  const back = (1 - v.alpha) * TICK * Math.abs(z.v), sx = Math.sin(z.dir), sz = Math.cos(z.dir), x = z.x - sx * back, q = z.z - sz * back, big = z.p === 1, M = flown(c), y = c.y(x, q), air = z.path >= v.def.paths.length; let w = M.get(z.id); if (!w) { if (M.size > 12) M.clear(); M.set(z.id, w = { x, z: q, left: 0, beat: 0, n: 0 }); }
  const dx = x - w.x, dz = q - w.z, l = Math.hypot(dx, dz), STEP = big ? 0.95 : 0.72; if (l < 8) for (let d = w.left; d < l; d += STEP) { const u = d / l, px = w.x + dx * u, pz = w.z + dz * u; w.n++; if (air) { c.sprites.emit(TONGUE, px + rnd(-0.5, 0.5), c.y(px, pz) + 1.7, pz + rnd(-0.5, 0.5), sx * 2, 0.4, sz * 2, 1.3); c.sprites.emit(SPIT, px, c.y(px, pz) + 1.7, pz, rnd(-2, 2), -1, rnd(-2, 2), 1.3); } else if (c.ground.edge(px, pz) > 0) lay(c, px, pz, sx, sz, z.r, big, w.n); w.left = d + STEP; } w.left = Math.max(0, w.left - l); w.x = x; w.z = q;
  if ((w.beat -= c.dt) < 0) { w.beat = big ? 0.13 : 0.24; if (!air) wings(c, x, q, sx, sz, z.r, big); if (big || room(c, 0) > 0.6) c.flash(x, y + 1.2, q, '#ff8a3a', big ? 26 : 8, z.r * 3 + 3, 0.22); if (big) { quake(v, 0.16, x, q); c.toss(T.pebble, 3, x, y + 0.2, q, 4, 5, col('#5a3a48'), col(FIRE), 1.1); } }
  if (air) return; for (const [o, ww, cc, L] of [[0, 0.5, FIRE, 3.4], [-0.5, 0.3, HEART, 2.4], [0.5, 0.3, HEART, 2.4]] as const) { const K = big ? 1.5 : 1, len = Math.min(L * K, z.t * Math.abs(z.v)); if (len < 0.3) continue; c.ribbons.begin(RB.LIGHT, ww * z.r * 0.55, col(cc), 0.95, 1, h1(z.id + o)); for (let i = 0; i <= 6; i++) { const u = i / 6, d = len * (1 - u), w2 = o * z.r * (0.7 + 0.2 * Math.sin(u * 7 + z.t * 30)), px = x - sx * d + sz * w2, pz = q - sz * d - sx * w2; c.ribbons.pt(px, c.y(px, pz) + 0.16, pz, 0.15 + 0.85 * u, 0.5 + 0.5 * Math.sin(Math.min(1, u * 1.1) * Math.PI)); } }
}
/** what goes on burning after the Old One */
function burning(c: Core, z: Zone, k: number): void { const on = clamp01(z.t / 0.15) * clamp01((z.dur - z.t) / 0.7), y = c.y(z.x, z.z); c.decals.push(D.FIRE, z.x, y, z.z, z.r, z.r, 0, col(FIRE), on, k, z.t, h1(z.id)); for (let i = some(c, (2.5 + z.r * 2) * on * (0.5 + 0.5 * room(c, 0))); i > 0; i--) { const a = rnd(0, 6.283), d = z.r * 0.8 * Math.sqrt(Math.random()), px = z.x + Math.sin(a) * d, pz = z.z + Math.cos(a) * d; if (onLand(c, px, pz)) c.sprites.emit(TONGUE, px, c.y(px, pz) + 0.08, pz, 0, 0.5, 0, 0.5 + 0.3 * on); } if (some(c, 1.2 * on)) c.sprites.emit(SPIT, z.x + rnd(-1, 1) * z.r * 0.6, y + 0.4, z.z + rnd(-1, 1) * z.r * 0.6, 0, 1.5, 0, 1.1); }

export const look: Look = {
  zones: { drake: (c, z, _k, v) => drake(c, z, v), fire: (c, z, k) => burning(c, z, k) },
  wake: (c, e, v) => { // one hears her before one sees her
    const way = piece(v, e.x, e.z, e.x2, e.z2), y = c.y(e.x, e.z), s0 = rnd(0, 9); c.overlay.tone(e.x, y, e.z, '#2a0616', 0.4, e.t + 0.6, 8); for (const [d, a] of [[0, 0.16], [0.28, 0.12], [0.62, 0.26]] as const) c.later(d * e.t, () => { c.decals.add(D.RING, e.x, e.z, 7, col(a > 0.2 ? FIRE : BLOOD), 0.55, { p: 1 }); c.wheel(P.skirt, 6, e.x, e.z, 1.4, 0.15, 6, 0.4, 0, 1.3, c.dust); quake(v, a, e.x, e.z); });
    act(c, e.t + 0.35, (_k, q) => { const k = clamp01(q / e.t); if (q < e.t) c.decals.push(D.SHADOW, e.x, y, e.z, 2 + 4.5 * k, 2 + 4.5 * k, 0, col(BLOOD), 0.9, k, q, 0.3); for (let i = some(c, 46 + 50 * k); i > 0; i--) { const p = way.at(Math.random() * Math.min(1, k * 1.5), rnd(-1, 1) * e.r); if (onLand(c, p.x, p.z)) c.sprites.emit(SPIT, p.x, c.y(p.x, p.z) + 0.1, p.z, rnd(-0.4, 0.4), rnd(1.5, 3.5), rnd(-0.4, 0.4), 1.5); }
      const hd = clamp01(k * 1.2), fade = 1 - clamp01((q - e.t) / 0.35); for (const s of [-1, 1]) { c.ribbons.begin(RB.STREAK, 0.1 * fade, col(s < 0 ? FIRE : HEART), 1, 1); const n = 26; for (let i = 0; i <= n; i++) { const p = way.at(hd * i / n, s * e.r); c.ribbons.pt(p.x, c.y(p.x, p.z) + 0.09, p.z, 1, (0.45 + 0.55 * h1(i + s0 + Math.floor(q * 12))) * (1 - 0.8 * i / n)); } } });
  },
};
