/**
 * The Flame Gate: fire that is thrown, not shot. The breath itself is a body of the building (view/towers/toys/brazier); what stands here is how far it really reaches: tongues that run on along the ground to the end of the cone, embers, and the soot they leave.
 * With the other branch a strip of fire lies across the road. In the great act a wall of flame as broad as the road rolls up it: flat tongues, yellow at the root and red at the tips, and behind it the road goes on burning.
 */
import type { Tower, Zone } from '@/sim/types';
import type { Look } from '../looks';
import { col, rnd } from '../common';
import type { Core } from '../core';
import { D } from '../decals';
import { act, memo, quake } from '../dolls';
import { P } from '../recipes';
import { RB } from '../ribbons';
import { clamp01, flat, h1, onLand, out3, piece, pop, room, some } from '../towerkit';
import type { ViewCtx } from '../../types';

const RED = col('#d8202c'), FIRE = col('#ff5a24'), GOLD = col('#ffb72e'), ROOT = col('#fff2b0'), WHITE = col('#ffffff'), SOOT = col('#6a3a34');
const TONGUE = { ...P.flame, color: '#ffb02a', color2: '#e02a1a', life: [0.3, 0.46] as const, drag: 2.2 }, LOW = { ...P.flame, color: '#ff9a1f', color2: '#d8202c' };
const mem = memo(() => ({ soot: new Map<number, number>() }));

/** One flat tongue that stands at x,z: red outside, gold within, a white root. Redrawn twelve times a second. */
function tongue(c: Core, x: number, y: number, z: number, h: number, w: number, lean: number, sx: number, sz: number, k: number): void {
  const tw = Math.floor(c.now * 12), a = h * (0.78 + 0.44 * h1(tw * 1.3 + k)), b = (h1(tw + k * 3.1) - 0.5) * 0.5 * h; for (const [q, hh, cc] of [[1, 1, RED], [0.72, 0.78, FIRE], [0.48, 0.56, GOLD], [0.24, 0.3, ROOT]] as const) { flat(c, w * q, cc); for (let i = 0; i <= 5; i++) { const u = i / 5, o = u * u * (lean + 0) + Math.sin(u * 3 + k) * b * u * 0.5; c.ribbons.pt(x + sx * o, y + a * hh * u, z + sz * o, 1, i === 5 ? 0.02 : (0.8 + 0.5 * Math.sin(u * 2.9)) * (1 - u * u * 0.85)); } }
}
const light = (c: Core, x: number, y: number, z: number, k: number, r: number): void => c.ctx.engine.lights.flash(x, y, z, col('#ff8030'), k * (0.9 + 0.1 * Math.sin(c.now * 11 + x)), r, 1.5);

/** a strip across the road */
function strip(c: Core, z: Zone, on: number): void {
  const sx = Math.sin(z.dir), sz = Math.cos(z.dir), n = Math.max(3, Math.round(z.len / 0.95)), up = out3(z.t / 0.35); for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, o = (u - 0.5) * z.len, x = z.x + sx * o, q = z.z + sz * o; if (u > up * 1.1 || !onLand(c, x, q)) continue; const y = c.y(x, q); c.decals.push(D.FIRE, x, y, q, 0.95, 0.95, 0, WHITE, on, Math.min(0.5, 0.05 + z.t), z.t, h1(z.id + i)); }
  for (let i = 0; i < 7; i++) { const o = ((i + 0.5) / 7 - 0.5) * z.len * 0.96, x = z.x + sx * o, q = z.z + sz * o; if (Math.abs(o) / z.len > up * 0.55 || !onLand(c, x, q)) continue; tongue(c, x, c.y(x, q) - 0.05, q, (0.85 + 0.5 * h1(i + z.id)) * on * pop(z.t / 0.3, 0.6), 0.3, 0.1, sz, -sx, i * 1.7 + z.id); } for (let i = some(c, 5 * on); i > 0; i--) { const o = rnd(-0.5, 0.5) * z.len, x = z.x + sx * o, q = z.z + sz * o; c.sprites.emit(P.ember, x, c.y(x, q) + 0.5, q, rnd(-0.4, 0.4), rnd(1, 2.2), rnd(-0.4, 0.4), 1.1); } light(c, z.x, c.y(z.x, z.z) + 1, z.z, 6 * on, 5);
}
/** what goes on burning behind the wall */
function patch(c: Core, z: Zone, k: number, on: number): void {
  const y = c.y(z.x, z.z), area = z.r * z.r; c.decals.push(D.FIRE, z.x, y, z.z, z.r, z.r, 0, WHITE, on, k, z.t, h1(z.id)); for (let i = some(c, (3 + area * 2.6) * on); i > 0; i--) { const a = rnd(0, 6.283), d = z.r * 0.9 * Math.sqrt(Math.random()), x = z.x + Math.sin(a) * d, q = z.z + Math.cos(a) * d; if (onLand(c, x, q)) c.sprites.emit(LOW, x, c.y(x, q) - 0.05, q, 0, 0.5, 0, rnd(0.8, 1.4)); } for (let i = some(c, 2); i > 0; i--) c.sprites.emit(P.ember, z.x + rnd(-1, 1) * z.r * 0.6, y + 0.4, z.z + rnd(-1, 1) * z.r * 0.6, rnd(-0.4, 0.4), rnd(1, 2), rnd(-0.4, 0.4), 1.1); light(c, z.x, y + 1, z.z, (3 + z.r * 2) * on, 3.5 + z.r * 2);
}
/** the wall: as broad as the road, higher than anybody in it, and it does not stop */
function wall(c: Core, z: Zone, v: ViewCtx): void {
  const on = pop(z.t / 0.22, 0.4) * clamp01((z.dur - z.t) / 0.2), sx = Math.sin(z.dir), sz = Math.cos(z.dir), s = Math.sign(z.v || -1), fx = -sz * s, fz = sx * s, a = v.alpha * 0.033 * Math.abs(z.v), x0 = z.x, z0 = z.z, W = z.len * 1.06, n = 9; if (on <= 0.02) return;
  for (let row = 0; row < 2; row++) for (let i = 0; i < n - row; i++) { const u = (i + 0.5 + row * 0.5) / n - 0.5, o = u * W, bow = (1 - 4 * u * u) * 0.75 - row * 0.5 + a, x = x0 + sx * o + fx * bow, q = z0 + sz * o + fz * bow; if (!onLand(c, x, q)) continue; tongue(c, x, c.y(x, q) - 0.1, q, (row ? 1.5 : 2.7) * (1 - 1.1 * u * u) * on, row ? 0.34 : 0.52, -0.9, fx, fz, i * 2.3 + row * 9); }
  c.ribbons.begin(RB.STREAK, 0.2 * on, ROOT, 1, 1); for (let i = 0; i <= 10; i++) { const u = i / 10 - 0.5, bow = (1 - 4 * u * u) * 0.95 + a, x = x0 + sx * u * W + fx * bow, q = z0 + sz * u * W + fz * bow; c.ribbons.pt(x, c.y(x, q) + 0.14, q, onLand(c, x, q) ? 1 : 0, i === 0 || i === 10 ? 0.2 : 1); }
  const M = mem(c), at = M.soot.get(z.id) ?? 0; if (z.t >= at) { M.soot.set(z.id, z.t + 0.13); if (M.soot.size > 24) M.soot.clear(); c.decals.add(D.SCORCH, x0, z0, z.len * 0.5, SOOT, 1.7, { p: 1, alpha: 0.85 }); } for (let i = some(c, 26); i > 0; i--) { const o = rnd(-0.5, 0.5) * W, x = x0 + sx * o, q = z0 + sz * o; c.sprites.emit(i % 2 ? TONGUE : P.ember, x, c.y(x, q) + 0.4, q, fx * 3 + rnd(-1, 1), rnd(1.5, 4), fz * 3 + rnd(-1, 1), i % 2 ? 1.5 : 1.3); } for (let i = some(c, 5); i > 0; i--) c.sprites.emit(P.soot, x0 + sx * rnd(-1, 1), c.y(x0, z0) + 2.2, z0 + sz * rnd(-1, 1), 0, 1.6, 0, 0.8);
  light(c, x0 + fx, c.y(x0, z0) + 1.8, z0 + fz, 22 * on, 9);
}

export const look: Look = {
  zones: { fire: (c, z, k) => { const on = clamp01(z.t / 0.2) * clamp01((z.dur - z.t) / 0.5); if (z.len > 0) strip(c, z, on); else patch(c, z, k, on); }, flamewall: (c, z, _k, v) => wall(c, z, v) },
  each: (c, _v, x) => { // the breath runs on along the ground as far as it burns
    const t = x as Tower; if (t.ramp < 0.35 || t.disabledT > 0) return; const half = (t.branch === 'a' ? 20 : 36) * Math.PI / 180, far = t.range, q = room(c, 0.02), y = c.y(t.x, t.z); for (let i = some(c, 14 * q); i > 0; i--) { const a = t.aim + rnd(-0.85, 0.85) * half, s = Math.sin(a), k = Math.cos(a), d = far * rnd(0.3, 0.6), px = t.x + s * d, pz = t.z + k * d; if (!onLand(c, px, pz)) continue; const vel = far * 1.15; c.sprites.emit(TONGUE, px, Math.max(c.y(px, pz) + 0.25, y + 1.1 * (1 - d / far)), pz, s * vel, 0.3, k * vel, rnd(1.1, 1.9)); }
    for (let i = some(c, 5 * q); i > 0; i--) { const a = t.aim + rnd(-1, 1) * half, d = far * rnd(0.3, 0.9), px = t.x + Math.sin(a) * d, pz = t.z + Math.cos(a) * d; c.sprites.emit(P.ember, px, c.y(px, pz) + 0.3, pz, Math.sin(a) * 2, rnd(0.8, 2), Math.cos(a) * 2, 1.1); }
    const M = mem(c), at = M.soot.get(-t.id) ?? 0; if (c.now >= at) { M.soot.set(-t.id, c.now + 0.42); const a = t.aim + rnd(-0.7, 0.7) * half, d = far * rnd(0.55, 0.92), px = t.x + Math.sin(a) * d, pz = t.z + Math.cos(a) * d; if (onLand(c, px, pz)) c.decals.add(D.SCORCH, px, pz, 1.1, SOOT, 1.5, { p: 1, alpha: 0.55 }); }
  },
  wake: (c, e, v) => { // sparks run ahead along the road, where it will go
    const way = piece(v, e.x, e.z, e.x2, e.z2); act(c, e.t, (k) => { for (const s of [-1, 1]) { c.ribbons.begin(RB.STREAK, 0.05, FIRE, 1, 1); for (let i = 0; i <= 14; i++) { const q = way.at(out3(k) * i / 14, s * e.r * 0.92); c.ribbons.pt(q.x, c.y(q.x, q.z) + 0.08, q.z, 1, i === 14 ? 0.2 : 0.4 + 0.6 * i / 14); } } for (let i = some(c, 40); i > 0; i--) { const q = way.at(out3(k) * Math.random(), rnd(-1, 1) * e.r); c.sprites.emit(P.ember, q.x, c.y(q.x, q.z) + 0.1, q.z, 0, rnd(0.6, 1.6), 0, 1.2); } });
    c.later(e.t, () => { const q = { ...way.at(0) }, y = c.y(q.x, q.z); c.sprites.emit(P.flare, q.x, y + 1.2, q.z, 0, 1, 0, 5); c.wheel(TONGUE, 12, q.x, q.z, 0.8, 0.2, 5, 2.4, 0, 2.4); c.decals.add(D.RING, q.x, q.z, 4, GOLD, 0.45, { p: 1 }); c.flash(q.x, y + 2, q.z, '#ff8a3a', 26, 11, 0.4); quake(v, 0.3, q.x, q.z); });
  },
};
