/**
 * The Moonwell: nobody is hit by it, and everybody is better for it. Drops of moonlight hop over to the Wardens who wait for something; where somebody has been bitten a narrow beam falls from above, and with the other branch it rains, on him alone.
 * Awake the moon has come down, and the whole range lies in its light. In the great act every Warden on the island stands in a beam of his own. Lilac and milk, slow, and always from above.
 */
import { TOP_LEVEL, type Tower } from '@/sim/types';
import { cell, type Look } from '../looks';
import { FL } from '../atlas';
import { col, len2, rnd } from '../common';
import type { Core } from '../core';
import { D } from '../decals';
import { act, AT, line, memo } from '../dolls';
import { P } from '../recipes';
import { RB } from '../ribbons';
import { M } from '../sprites';
import { clamp01, h1, onLand, out3, room, some, standing } from '../towerkit';
import type { ViewCtx } from '../../types';

const LILAC = '#d9a2ff', MILK = '#fff0fb', PINK = '#f07ae6', NIGHT = '#24184f';
const MOON = { mode: M.SPRITE, frames: [cell('crescent')], life: [0.7, 1.2] as const, size: [0.2, 0.34] as const, gravity: -0.9, drag: 1.4, turb: 0.25, spin: 0.5, color: MILK, color2: PINK, glow: 1 }, MOTE = { ...P.firefly, color: MILK, color2: LILAC }, RAIN = { mode: M.SPARK, life: [0.34, 0.42] as const, size: [0.03, 0.045] as const, gravity: 0, stretch: 0.06, color: MILK, color2: LILAC, glow: 1 }, CLOUD = { ...P.mist, life: [0.7, 1.1] as const, size: [0.34, 0.5] as const, gravity: -0.05, wind: 0, color: '#efe2ff', color2: '#a98be0', opacity: 0.95, ground: 0 }, RING_ = { ...P.crown, frames: [FL.CROWN2, FL.CROWN3], color: MILK };
const beat = memo(() => new Map<number, number>());
/** once every `sec` for this number */
const due = (c: Core, key: number, sec: number): boolean => { const m = beat(c), t = m.get(key) ?? c.now - sec * h1(key); if (m.size > 200) m.clear(); if (c.now - t < sec) { if (!m.has(key)) m.set(key, t); return false; } m.set(key, c.now); return true; };
/** somebody who stands or walks there, in this frame */
type Who = { x: number; z: number; px?: number; pz?: number };
const at = (v: ViewCtx, o: Who): { x: number; z: number } => ({ x: o.px === undefined ? o.x : o.px + (o.x - o.px) * v.alpha, z: o.pz === undefined ? o.z : o.pz + (o.z - o.pz) * v.alpha });

/** A beam of moonlight that falls on somebody and stays with him while it fades. */
function beam(c: Core, v: ViewCtx, o: Who, w: number, h: number, dur: number): void {
  const q0 = at(v, o); c.decals.add(D.POOL, q0.x, q0.z, w * 2.1, col(LILAC), dur * 1.2, { p: 0.7 }); c.later(0.12, () => { const q = at(v, o); c.decals.add(D.RIPPLE, q.x, q.z, w * 2.6, col(LILAC), 0.6, { p: 1 }); c.puff(MOON, w > 0.6 ? 4 : 2, q.x, c.y(q.x, q.z) + 0.9, q.z, 0.9, 1.5, w * 0.6, w > 0.6 ? 1.3 : 1); });
  act(c, dur, (k, t) => { const q = at(v, o), y = c.y(q.x, q.z) + 0.05, lo = h * (1 - clamp01(t / 0.12)), fade = 1 - clamp01((k - 0.35) / 0.65); for (const [s, ww, cc] of [[0, 1, LILAC], [-0.55, 0.3, MILK], [0.5, 0.2, MILK], [0.08, 0.34, '#ffffff']] as const) { c.ribbons.begin(RB.STREAK, w * ww * (0.25 + 0.75 * fade), col(cc), s ? 0.9 * fade : 0.34 * fade + 0.02, s ? 1 : 0.0001); c.ribbons.pt(q.x + s * w, y + h, q.z, 0, 0.7); c.ribbons.pt(q.x + s * w, y + lo + (h - lo) * 0.45, q.z, 0.8, 0.9); c.ribbons.pt(q.x + s * w, y + lo, q.z, 1, 1.1); } });
}
/** a drop hops over from the water to somebody */
function hop(c: Core, v: ViewCtx, t: Tower, o: Who): void { const y0 = c.y(t.x, t.z) + 1, T = 0.5; act(c, T, (k) => { const q = at(v, o), y1 = c.y(q.x, q.z) + 0.8, f = (u: number): void => { AT.x = t.x + (q.x - t.x) * u; AT.z = t.z + (q.z - t.z) * u; AT.y = y0 + (y1 - y0) * u + 1.9 * Math.sin(u * Math.PI); }; line(c, f, 6, Math.max(0, k - 0.22), k, 0.1, LILAC); line(c, f, 4, Math.max(0, k - 0.1), k, 0.07, MILK); }); c.later(T, () => { const q = at(v, o); c.decals.add(D.RIPPLE, q.x, q.z, 1.1, col(LILAC), 0.5, { p: 1, alpha: 0.8 }); c.sprites.emit(MOON, q.x, c.y(q.x, q.z) + 1.9, q.z, 0, 0.6, 0, 1); }); }
/** its own small cloud, over one alone */
function rain(c: Core, x: number, z: number, h: number): void { const y = c.y(x, z); if (some(c, 5)) c.sprites.emit(CLOUD, x + rnd(-0.55, 0.55), y + h + rnd(-0.1, 0.15), z + rnd(-0.3, 0.3), 0, 0, 0, 1); for (let i = some(c, 16); i > 0; i--) { const px = x + rnd(-0.75, 0.75), pz = z + rnd(-0.5, 0.5); c.sprites.emit(RAIN, px, y + h - 0.2, pz, 0, -h / 0.38, 0, 1.1); } if (some(c, 3)) c.sprites.emit(RING_, x + rnd(-0.6, 0.6), y + 0.12, z + rnd(-0.5, 0.5), 0, 0, 0, 0.7); }

/** whoever in there is not whole: soldiers and walls, and towers somebody sits on */
function* hurt(v: ViewCtx, t: Tower, jammed: boolean): Generator<Who & { h: number }> { const r2 = t.range * t.range, near = (o: Who): boolean => (o.x - t.x) ** 2 + (o.z - t.z) ** 2 < r2; for (const s of v.state.soldiers) if (s.hp > 0 && s.hp < s.maxHp * 0.995 && near(s)) yield Object.assign(s, { h: 2.5 }); for (const o of v.state.towers) if (near(o) && ((o.type === 'pins' && o.hp > 0 && o.hp < o.maxHp * 0.995) || (jammed && o.disabledT > 0))) yield Object.assign(Object.create(o) as Who & { h: number }, { h: o.type === 'pins' ? 2.4 : 4.2 }); }

export const look: Look = {
  each: (c, v, x) => {
    const t = x as Tower; if (t.disabledT > 0) return; const wave = v.state.phase === 'wave', r = t.range; if (t.level >= TOP_LEVEL) { c.decals.push(D.POOL, t.x, c.y(t.x, t.z), t.z, r, r, 0, col(LILAC), 1, 0, c.now % 60, h1(t.id), undefined, 0.2); for (let i = some(c, 4); i > 0; i--) { const a = rnd(0, 6.283), d = r * Math.sqrt(Math.random()), px = t.x + Math.sin(a) * d, pz = t.z + Math.cos(a) * d; if (onLand(c, px, pz)) c.sprites.emit(MOTE, px, c.y(px, pz) + 0.2, pz, 0, 0.7, 0, 0.9); } }
    for (let i = 0; i < v.state.heroes.length; i++) { const h = v.state.heroes[i]; if (h.state !== 'alive' || (h.x - t.x) ** 2 + (h.z - t.z) ** 2 > r * r || !(h.aCd > 0.3 || h.bCd > 0.3 || h.cCd > 0.3) || !due(c, t.id * 8 + i, t.branch === 'a' ? 0.9 : 1.5)) continue; hop(c, v, t, h); }
    if (t.branch !== 'b') return; let n = 0; for (const o of hurt(v, t, true)) { if (++n > 5) break; const q = at(v, o); rain(c, q.x, q.z, o.h); } void wave;
  },
  tower: (c, e, v) => {
    if (e.k !== 'mend') return; const t = standing(v, e.id); if (len2(e.x2 - e.x, e.z2 - e.z) > 0.5) { rescue(c, v, e.x, e.z, e.x2, e.z2); return; } const k = room(c, 0.5); c.decals.add(D.RIPPLE, e.x, e.z, e.r, col(LILAC), 1.5, { p: 1, alpha: 0.55 + 0.3 * k }); if (!t || t.branch === 'b') return; let n = 0; for (const o of hurt(v, t, false)) { if (++n > 5) break; beam(c, v, o.px === undefined ? { x: o.x, z: o.z } : o, 0.42, 4.5, 0.9); }
  },
  wake: (c, e, v) => { // it goes dark, and the moon takes a breath; then everybody has a beam of his own
    const y = c.y(e.x, e.z), r = e.r; c.overlay.tone(e.x, y, e.z, NIGHT, 0.55, e.t + 0.5, r * 0.45); act(c, e.t, (k) => { for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + k * 1.1, q = clamp01(k * 1.5 - 0.5 * h1(i)), d = r * 0.5 * (1 - q * q), px = e.x + Math.sin(a) * d, pz = e.z + Math.cos(a) * d; if (q <= 0 || q >= 1) continue; c.ribbons.begin(RB.STREAK, 0.08, col(i % 2 ? LILAC : MILK), 1, 1); for (let j = 0; j <= 5; j++) { const b = a - 0.32 * (1 - j / 5), dd = d + 0.9 * (1 - j / 5); c.ribbons.pt(e.x + Math.sin(b) * dd, c.y(px, pz) + 0.12 + 2.4 * q * q, e.z + Math.cos(b) * dd, 1, 0.1 + 0.9 * j / 5); } } });
    c.later(e.t, () => {
      beam(c, v, { x: e.x, z: e.z }, 1.5, 9, 1.6); for (let i = 0; i < 3; i++) c.decals.add(D.RIPPLE, e.x, e.z, r * (0.7 + 0.3 * i), col(i % 2 ? PINK : LILAC), 1.3, { p: 1, delay: i * 0.14 }); c.puff(MOON, 14, e.x, y + 2.4, e.z, 5, 3.4, 0.8, 1.9); c.flash(e.x, y + 4, e.z, LILAC, 26, r + 6, 0.7); let n = 0; for (const h of v.state.heroes) if (h.state === 'alive') c.later(0.1 + 0.08 * n++, () => beam(c, v, h, 0.85, 7.5, 1.5));
      for (const o of v.state.soldiers) { if (o.hp <= 0 || n > 12) continue; c.later(0.16 + 0.05 * n++, () => beam(c, v, o, 0.38, 4.5, 0.9)); } for (const o of v.state.towers) { if (o.type !== 'pins' || n > 14) continue; c.later(0.16 + 0.05 * n++, () => beam(c, v, { x: o.x, z: o.z }, 0.6, 4.5, 0.9)); }
    });
  },
  cells: { crescent(g) { const p: [number, number][] = [], q: [number, number][] = []; for (let i = 0; i <= 14; i++) { const a = -2.15 + 4.3 * i / 14; p.push([-0.12 + 0.86 * Math.cos(a + Math.PI), 0.86 * Math.sin(a + Math.PI)]); q.push([0.24 + 0.66 * Math.cos(a * 0.93 + Math.PI), 0.66 * Math.sin(a * 0.93 + Math.PI)]); } const s: [number, number][] = [...p, ...q.reverse()]; g.poly(s, g.LIT); g.poly(s.map(([x, y]) => [x * 0.62 - 0.26, y * 0.62 - 0.02]), g.HI); } },
};
/** The Hearth is about to go out: the well empties itself over it. */
function rescue(c: Core, v: ViewCtx, x: number, z: number, x2: number, z2: number): void {
  const y0 = c.y(x, z) + 1.6, y1 = c.y(x2, z2) + 1.6, L = len2(x2 - x, z2 - z), T = 0.55; act(c, T + 0.45, (_k, q) => { const a = clamp01((q - 0.45) / T), b = out3(q / T); for (const [o, w, cc] of [[0, 0.3, LILAC], [0.3, 0.12, MILK], [-0.3, 0.12, PINK]] as const) line(c, (u) => { AT.x = x + (x2 - x) * u + o * Math.sin(u * 9); AT.z = z + (z2 - z) * u + o * Math.cos(u * 9); AT.y = y0 + (y1 - y0) * u + Math.min(7, L * 0.3) * Math.sin(u * Math.PI); }, 16, a, b, w, cc); });
  c.later(T, () => { for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; beam(c, v, { x: x2 + Math.sin(a) * 1.7, z: z2 + Math.cos(a) * 1.7 }, 0.5, 7, 1.3); } beam(c, v, { x: x2, z: z2 }, 1.3, 9, 1.6); c.decals.add(D.RIPPLE, x2, z2, 6, col(PINK), 1.2, { p: 1 }); c.puff(MOON, 12, x2, y1, z2, 3.6, 3, 0.8, 1.7); c.flash(x2, y1 + 1, z2, LILAC, 26, 11, 0.6); c.overlay.tone(x2, y1, z2, NIGHT, 0.4, 0.3, 5); });
}
