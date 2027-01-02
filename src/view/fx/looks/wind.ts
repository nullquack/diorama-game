/**
 * The Wind Shrine: one sees the wind itself. A gust is a handful of long strokes that run out as far as it pushes and curl up at the end, with a thin front before them and torn leaves behind.
 * With one branch a whirlwind walks up the road; with the other two the air comes down, and everybody who flies is pressed to the ground under it. Awake the stone door opens, and it is the north wind.
 * White in the heart and turquoise at the edge, never a ring of light alone: that is somebody else's.
 */
import { TICK, TOP_LEVEL, type Enemy, type Tower, type Zone } from '@/sim/types';
import { wayOf } from '@/content/towers/def';
import type { Look } from '../looks';
import { FL } from '../atlas';
import { col, len2, rnd } from '../common';
import type { Core } from '../core';
import { D } from '../decals';
import { act, AT, bodyOf, BODY, brush, gather, line, memo, quake } from '../dolls';
import { P } from '../recipes';
import { RB } from '../ribbons';
import { M } from '../sprites';
import { clamp01, h1, out3, room, some, standing } from '../towerkit';
import type { ViewCtx } from '../../types';

const AIR = '#f2fffb', SEA = '#5fe8dc', DEEP = '#1c9aa8', COLD = '#9fd8ff', COLDDEEP = '#4a86e0';
/** what it takes along: leaves of the meadow, and seeds */
const LEAF = { ...P.leaf, gravity: 0.7, drag: 1.1, turb: 0.9, spin: 7, life: [0.8, 1.5] as const, color: '#8fd45a', color2: '#4f9a4a' }, SEED = { mode: M.CARD, frames: [FL.DOWN, FL.PAPER], life: [0.8, 1.5] as const, size: [0.12, 0.22] as const, drag: 1.2, gravity: 0.5, turb: 0.8, spin: 5, color: '#ffffff', color2: '#c9efe9' }, PLUME = { ...SEED, frames: [FL.DOWN], size: [0.16, 0.26] as const, drag: 3, gravity: 1.6 };
const greens = ['#8fd45a', '#c6e26a', '#5fb35a'] as const;
interface Skin { edge: string; cold: boolean }
const WARM: Skin = { edge: SEA, cold: false }, ICY: Skin = { edge: COLD, cold: true };
const skin = (t: Tower | undefined): Skin => (t && wayOf(t.craft) & 2 ? ICY : WARM);

/** One stroke of wind: straight out along `a` from r0 to r1, rising a little, and at the end it rolls up. `s` −1 or 1: which way it rolls */
function curl(c: Core, x: number, z: number, a: number, r0: number, r1: number, h: number, roll: number, s: number, w: number, dur: number, delay: number, k: Skin, from = 0): void {
  const sx = Math.sin(a), sz = Math.cos(a), seed = h1(a * 9 + r1), wob = 0.22 + 0.3 * seed, y0 = c.y(x, z), L = r1 - r0;
  const f = (u: number): void => { let d: number, up: number, side: number; if (u < 0.66) { const q = u / 0.66; d = r0 + L * q; side = wob * Math.sin(q * 5 + seed * 6) * q; up = h + 0.25 * Math.sin(q * 3.1 + seed * 5) + from * (1 - Math.min(1, q * 2.4)) ** 2; } else { const q = (u - 0.66) / 0.34, p = q * 5.4, R = roll * (1 - 0.62 * q); d = r1 + Math.sin(p) * R; const o = roll - Math.cos(p) * R; up = h + 0.25 * Math.sin(3.1 + seed * 5) + o * 0.62; side = wob * Math.sin(5 + seed * 6) + s * o * 0.78; } AT.x = x + sx * d + sz * side; AT.z = z + sz * d - sx * side; AT.y = y0 + up; };
  act(c, dur, (q) => { const hd = Math.min(1, q * 1.55), tl = clamp01((q - 0.3) / 0.7) ** 1.3; brush(c, f, 18, tl, hd, w * (1 - 0.35 * q), k.edge, 1, AIR, null, seed); }, delay);
}
/** the front of it: a thin line that runs ahead and breaks up */
function front(c: Core, x: number, z: number, dir: number, half: number, r: number, dur: number, w = 0.1): void {
  const n = Math.max(6, Math.round(half * 9)); act(c, dur, (q) => { const d = 0.8 + (r - 0.8) * out3(q), fade = 1 - q * q; for (let j = 0; j < (half > 3 ? 4 : 1); j++) { const m = half > 3 ? 4 : 1, a0 = dir - half + 2 * half * (j + 0.06) / m, a1 = dir - half + 2 * half * (j + 0.94) / m; c.ribbons.begin(RB.STREAK, w * fade, col(AIR), 1, 1); const nn = Math.ceil(n / m); for (let i = 0; i <= nn; i++) { const a = a0 + (a1 - a0) * i / nn, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d; c.ribbons.pt(px, c.y(px, pz) + 0.35, pz, 1, Math.sin(Math.PI * (0.04 + 0.92 * i / nn)) ** 0.5); } } });
}
/** those it has taken, and how far: a comma of air behind each, and a flyer loses feathers */
function carried(c: Core, v: ViewCtx, hit: (e: Enemy) => boolean, max: number, k: Skin): void {
  const L: { e: Enemy; x: number; y: number; z: number; r: number }[] = []; for (const e of v.state.enemies) { if (L.length >= max) break; if (e.hp <= 0 || !hit(e)) continue; bodyOf(c, v, e); L.push({ e, x: BODY.x, y: BODY.y + 0.45 * BODY.s, z: BODY.z, r: 0.42 * BODY.s }); if (e.alt > 0.5) c.puff(PLUME, 3, BODY.x, BODY.y + 0.5, BODY.z, 1.6, 1, 0.2); } if (!L.length) return;
  act(c, 0.42, (q) => { const fade = 1 - q * q; for (const o of L) { bodyOf(c, v, o.e); const dx = BODY.x - o.x, dz = BODY.z - o.z, l = len2(dx, dz); if (l < 0.25 || l > 7) continue; const nx = -dz / l, nz = dx / l, tl = q * 0.7; for (const s of [-1, 1]) { c.ribbons.begin(RB.STREAK, 0.075 * fade, col(s < 0 ? AIR : k.edge), 1, 1); for (let i = 0; i <= 4; i++) { const u = tl + (1 - tl) * i / 4; c.ribbons.pt(o.x + dx * u + nx * s * o.r, o.y + (BODY.y + 0.45 * BODY.s - o.y) * u, o.z + dz * u + nz * s * o.r, 1, 0.1 + 0.9 * i / 4); } } } });
}

/** A gust into one direction. Its strokes are its reach. */
function gust(c: Core, v: ViewCtx, x: number, z: number, dir: number, L: number, r: number, k: Skin): void {
  const half = Math.atan2(r, L), y = c.y(x, z), q = room(c, 1), n = Math.round(4 + 3 * q), sx = Math.sin(dir), sz = Math.cos(dir);
  for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) * 2 - 1 : 0, a = dir + u * half * 0.84, R = L * (0.9 - 0.14 * h1(i * 3 + x)); curl(c, x, z, a, 1.2, R - 0.6, 0.5 + 0.55 * (i % 3), 0.5 + 0.35 * h1(i + z), u < 0 ? -1 : 1, 0.17 + 0.06 * (i % 2), 0.5 + 0.1 * h1(i), 0.02 * (i % 3), k); }
  front(c, x, z, dir, half, L, 0.36); for (let i = c.sprites.count(10 * q); i > 0; i--) { const a = dir + rnd(-1, 1) * half * 0.9, s = rnd(8, 17), px = x + Math.sin(a) * 1.3, pz = z + Math.cos(a) * 1.3; c.sprites.emit(i % 3 ? LEAF : SEED, px, y + rnd(0.3, 1.6), pz, Math.sin(a) * s, rnd(0.3, 2), Math.cos(a) * s, 1, i % 3 ? col(greens[i % 3]) : null); } for (let i = c.sprites.count(6 * q); i > 0; i--) { const a = dir + rnd(-1, 1) * half, s = rnd(6, 15); c.sprites.emit(k.cold ? P.mist : P.skirt, x + Math.sin(a) * 2, c.y(x + sx * 2, z + sz * 2) + 0.15, z + Math.cos(a) * 2, Math.sin(a) * s, 0.3, Math.cos(a) * s, 1.05, k.cold ? null : c.dust); }
  if (k.cold) c.puff(P.rime, 8 * q, x + sx * 2, y + 1, z + sz * 2, 2, 1, 0.6, 1.1); carried(c, v, (e) => { const dx = e.x - x, dz = e.z - z, d = len2(dx, dz); return d < L + 0.6 && Math.abs(Math.atan2(dx * sz - dz * sx, dx * sx + dz * sz)) < half + 0.1; }, 10, k);
}
/** All round: with the Downdraught it comes from above and runs out over the ground; in the great act out of the door. */
function round(c: Core, v: ViewCtx, x: number, z: number, r: number, k: Skin, great: boolean): void {
  const y = c.y(x, z), q = great ? 1 : room(c, 1.2), n = great ? 18 : Math.round(6 + 4 * q), s0 = rnd(0, 6.28), K = great ? 1.7 : 1;
  for (let i = 0; i < n; i++) { const a = s0 + (i + 0.4 * h1(i)) / n * 6.283; curl(c, x, z, a, great ? 1.2 : 0.7, r * (0.88 - 0.2 * h1(i * 5 + s0)) - 0.5, great ? 0.6 + 0.8 * (i % 3) : 0.35, (0.5 + 0.4 * h1(i * 3)) * (great ? 1.5 : 1), i % 2 ? 1 : -1, (0.17 + 0.05 * (i % 2)) * K, great ? 0.85 : 0.6, 0.03 * (i % 3), k, great ? 1.2 : 3.4); }
  front(c, x, z, 0, Math.PI, r, great ? 0.55 : 0.5, great ? 0.2 : 0.1); if (great) c.later(0.12, () => front(c, x, z, 0.4, Math.PI, r * 0.9, 0.6, 0.12));
  c.wheel(k.cold ? P.mist : P.skirt, (great ? 16 : 7) * q, x, z, 1, 0.16, r * (great ? 2.6 : 1.7), 0.4, 2, great ? 2 : 1.1, k.cold ? null : c.dust); for (let i = c.sprites.count((great ? 34 : 9) * q); i > 0; i--) { const a = rnd(0, 6.28), s = rnd(6, great ? 26 : 13); c.sprites.emit(i % 4 ? LEAF : SEED, x + Math.sin(a), y + rnd(0.3, great ? 3 : 1.2), z + Math.cos(a), Math.sin(a) * s, rnd(0.3, great ? 4 : 1.2), Math.cos(a) * s, great ? 1.3 : 1, i % 4 ? col(greens[i % 3]) : null); }
  if (k.cold) c.wheel(P.rime, 14 * q, x, z, 1.5, 0.8, r * 1.5, 1.4, 1, 1.3); carried(c, v, (e) => len2(e.x - x, e.z - z) < r + 0.6, great ? 24 : 10, k); if (great) { c.overlay.lines(x, y + 1.5, z, AIR, 0.85, 0.35); c.decals.add(D.BURST, x, z, r, col(AIR), 0.5, { p: 1 }); c.flash(x, y + 3, z, AIR, 18, r + 4, 0.4); quake(v, 0.5, x, z); }
}

/** The whirlwind: three bands that wind round each other, wide above and narrow below. It leans the way it goes. */
function twister(c: Core, z: Zone, v: ViewCtx): void {
  const back = (1 - v.alpha) * TICK * Math.abs(z.v), sx = Math.sin(z.dir), sz = Math.cos(z.dir), x = z.x - sx * back, q = z.z - sz * back, y = c.y(x, q), on = out3(z.t / 0.25) * clamp01((z.dur - z.t) / 0.3), t = v.state.towers.find((o) => o.id === z.owner - 100), k = skin(t), H = 3.3 * on, spin = z.t * 11, R = z.r * 0.86;
  c.decals.push(D.DUST, x, y, q, z.r * 1.15, z.r * 1.15, 0, c.dust, 0.9 * on, 0.5, z.t, h1(z.id));
  for (let b = 0; b < 3; b++) { const a0 = spin + b * 2.094, f = (u: number): void => { const a = a0 - u * 7.5, r = (0.16 + R * u ** 1.25) * (1 + 0.1 * Math.sin(z.t * 13 + b * 2 + u * 6)), lean = (0.9 * u * u + 0.16 * Math.sin(z.t * 6 + u * 4)) * on; AT.x = x + Math.sin(a) * r + sx * lean; AT.z = q + Math.cos(a) * r + sz * lean; AT.y = y + 0.1 + H * u; }; for (const [kind, w, cc] of [[RB.LIGHT, 0.3, b === 1 ? DEEP : k.edge], [RB.STREAK, 0.1, AIR]] as const) { c.ribbons.begin(kind, w * on, col(k.cold && b === 1 ? COLDDEEP : cc), 1, 1, b * 0.3); for (let i = 0; i <= 20; i++) { const u = i / 20; f(u); c.ribbons.pt(AT.x, AT.y, AT.z, 0.55 + 0.45 * u, (0.35 + 0.9 * u) * (u > 0.9 ? (1 - u) * 10 : 1)); } } }
  for (let i = some(c, 26 * on); i > 0; i--) { const a = rnd(0, 6.283), u = Math.random(), r = 0.3 + R * u; c.sprites.emit(i % 2 ? LEAF : k.cold ? P.rime : SEED, x + Math.sin(a) * r, y + 0.2 + H * u, q + Math.cos(a) * r, Math.cos(a) * 7 + sx * 5, rnd(0.5, 2.5), -Math.sin(a) * 7 + sz * 5, 1, i % 2 ? col(greens[i % 3]) : null); } for (let i = some(c, 14 * on); i > 0; i--) { const a = rnd(0, 6.283); c.sprites.emit(P.skirt, x + Math.sin(a) * 0.5, y + 0.15, q + Math.cos(a) * 0.5, Math.cos(a) * 4 - sx * 3, 0.5, -Math.sin(a) * 4 - sz * 3, 1, c.dust); }
  const S = seen(c); for (const e of v.state.enemies) { if (len2(e.x - x, e.z - q) > z.r + 0.3 || e.alt > 4 || (S.get(e.id) ?? -9) > c.now - 1.5) continue; S.set(e.id, c.now); carried(c, v, (o) => o === e, 1, k); } if (S.size > 80) S.clear();
}
/** whom a whirlwind has taken a moment ago */
const seen = memo(() => new Map<number, number>());

/** Downdraught: nobody flies here. Short strokes that fall and flatten, and a lid of air over each one that is held down. */
function press(c: Core, v: ViewCtx, t: Tower): void {
  const k = skin(t), r = t.range; for (let i = some(c, 2.4); i > 0; i--) { const a = rnd(0, 6.283), d = r * Math.sqrt(rnd(0.05, 0.95)), x = t.x + Math.sin(a) * d, z = t.z + Math.cos(a) * d; if (c.ground.edge(x, z) > 0.3) fall(c, x, z, 2.2, 0.8, k); }
  for (const e of v.state.enemies) { if (e.hp <= 0 || e.held !== 3 || len2(e.x - t.x, e.z - t.z) > r) continue; if (Math.random() < c.dt * 2.2) { bodyOf(c, v, e); fall(c, BODY.x, BODY.z, 2.6, 0.9, k); } }
}
function fall(c: Core, x: number, z: number, h: number, r: number, k: Skin): void { const y = c.y(x, z), f = (s: number) => (u: number): void => { const q = clamp01((u - 0.55) / 0.45); AT.x = x + s * (0.28 + r * q * q); AT.z = z + 0.15 * s; AT.y = y + 0.14 + h * (1 - clamp01(u / 0.7)) ** 1.6; }; act(c, 0.5, (q) => { for (const s of [-1, 1]) line(c, f(s), 9, clamp01((q - 0.3) / 0.7), Math.min(1, q * 1.7), 0.075, s < 0 ? AIR : k.edge); }); c.later(0.24, () => c.decals.add(D.RING, x, z, r * 1.3, col(k.edge), 0.35, { p: 1, alpha: 0.6 })); }

export const look: Look = {
  tower: (c, e, v) => { if (e.k !== 'gust') return; const t = standing(v, e.id), k = skin(t), L = len2(e.x2 - e.x, e.z2 - e.z); if (L > 0.5) gust(c, v, e.x, e.z, Math.atan2(e.x2 - e.x, e.z2 - e.z), L, e.r, k); else round(c, v, e.x, e.z, e.r, k, !!t && t.level >= TOP_LEVEL && e.r > t.range * 1.4); },
  zones: { twister: (c, z, _k, v) => twister(c, z, v) },
  each: (c, v, x) => { const t = x as Tower; if (t.branch === 'b' && t.disabledT <= 0 && v.state.phase === 'wave') press(c, v, t); },
  wake: (c, e) => { // the whole island draws breath, toward the door
    const y = c.y(e.x, e.z), n = 11, s0 = rnd(0, 6.28); gather(c, e.x, y + 2.6, e.z, 6, AIR, 12, e.t); c.wheel(P.skirt, 9, e.x, e.z, e.r * 0.45, 0.2, -e.r * 0.8, 0.4, 2, 1.2, c.dust); c.overlay.tone(e.x, y, e.z, '#123a5a', 0.26, e.t, e.r * 0.5);
    act(c, e.t, (k) => { for (let i = 0; i < n; i++) { const a = s0 + i / n * 6.283, d0 = e.r * (0.9 - 0.3 * h1(i)), u = clamp01(k * 1.5 - 0.5 * h1(i * 3)), hd = u * u, tl = clamp01(hd - 0.3 * (1 - u) - 0.06); if (u <= 0 || u >= 1) continue; c.ribbons.begin(RB.STREAK, 0.13, col(i % 2 ? SEA : AIR), 1, 1); for (let j = 0; j <= 8; j++) { const q = tl + (hd - tl) * j / 8, d = 0.6 + (d0 - 0.6) * (1 - q), b = a + 0.9 * q * q; c.ribbons.pt(e.x + Math.sin(b) * d, y + 0.5 + 2.2 * q * q, e.z + Math.cos(b) * d, 1, 0.1 + 0.9 * j / 8); } } });
  },
};
