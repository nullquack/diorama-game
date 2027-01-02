/**
 * The Rune Stones: they write, and the road reads. A line of light runs down from the stones, a sign is drawn in the dust stroke by stroke, and there it lies until somebody steps on it. Then it gets up and goes off.
 * With one branch they spark when they go, with the other two they are as large as a cart and turn slowly over their place. Awake the whole way is written full, and read aloud from the far end.
 * Storm violet like lightning, and therefore never a bolt by itself: always a sign, and always flat on the ground.
 */
import * as THREE from 'three';
import { hasSig, inGold } from '@/content/towers';
import type { Tower, Zone } from '@/sim/types';
import { cell, solid, type Look } from '../looks';
import { col, rnd } from '../common';
import type { Core } from '../core';
import { D } from '../decals';
import { act, memo, quake } from '../dolls';
import { P, PLAYER } from '../recipes';
import { RB } from '../ribbons';
import { Q, yawQ } from '../solids';
import { M } from '../sprites';
import { clamp01, h1, onLand, out3, piece, pop, room, some, standing } from '../towerkit';
import type { ViewCtx } from '../../types';

const SIGN = '#8a7cff', TIP = '#e6dcff', DEEP = '#241566', GOLD = '#e9b64e', /** seconds it takes to write one */ PEN = 0.55;
/** the signs the stones carry themselves (view/towers/toys/runes.ts): from, to; up is y */
const STROKES: readonly (readonly (readonly [number, number, number, number])[])[] = [
  [[-0.5, -1, -0.5, 0.35], [-0.5, 0.35, 0, 1], [0, 1, 0.5, 0.35], [0.5, 0.35, 0.5, -1]], [[0, -1, 0, 0], [0, 0, -0.5, 0.5], [-0.5, 0.5, 0, 1], [0, 1, 0.5, 0.5], [0.5, 0.5, 0, 0], [0, -0.72, 0.45, -0.72]],
  [[0, -1, 0, -0.05], [0, -0.05, -0.55, 1], [0, -0.05, 0.55, 1], [0, 0.62, 0, 0.92]], [[0.38, -1, 0.38, 1], [0.38, 1, -0.52, 0.42], [-0.52, 0.42, 0.38, -0.12], [-0.48, -0.72, -0.2, -0.72]],
];
const GLYPH = [solid('rsign0'), solid('rsign1'), solid('rsign2'), solid('rsign3')], RIM = solid('rrim');
/** small ones that come loose: Rune's two signs in the sheet, in this violet */
const WORD = { mode: M.SPRITE, frames: [cell('runeA'), cell('runeB')], life: [0.5, 0.9] as const, size: [0.26, 0.42] as const, drag: 1.8, gravity: -1.2, turb: 0.2, spin: 0.8, color: TIP, color2: SIGN, glow: 1 };
const ZAP = { ...P.zap, color: '#ffffff', color2: SIGN, form: [6, 0.2, 0, 0.03] as const };

interface Sign { at: number; x: number; z: number; r: number; great: boolean; long: boolean; left: number; owner: number; n: number; tint: THREE.Color; gold: boolean; old: boolean }
const lying = memo(() => new Map<number, Sign>());
/** the sign lies this way: a little askew, each its own */
const askew = (n: number): number => (h1(n) - 0.5) * 0.7;

function sign(c: Core, n: number, x: number, y: number, z: number, yaw: number, s: number, tint: THREE.Color, glow: number): void { yawQ(yaw); c.light.push(GLYPH[n & 3], x, y, z, Q.x, Q.y, Q.z, Q.w, s, s, s, tint, col(DEEP), glow); }
function rim(c: Core, x: number, y: number, z: number, yaw: number, s: number, tint: THREE.Color, glow: number): void { yawQ(yaw); c.light.push(RIM, x, y, z, Q.x, Q.y, Q.z, Q.w, s, 1, s, tint, col(DEEP), glow); }
/** k = 0..1 of the writing: the strokes that are there so far, lying on the ground, and a spark at the wet end */
function written(c: Core, n: number, x: number, z: number, yaw: number, s: number, k: number, tint: THREE.Color): void {
  const L = STROKES[n & 3], co = Math.cos(yaw), si = Math.sin(yaw), u = k * L.length; let hx = 0, hz = 0;
  for (let i = 0; i < L.length; i++) { const g = clamp01(u - i); if (g <= 0) break; const [ax, ay, bx, by] = L[i], X = (px: number, py: number): number => x + (px * 0.9 * co - py * si) * s, Z = (px: number, py: number): number => z + (-px * 0.9 * si - py * co) * s; hx = X(ax + (bx - ax) * g, ay + (by - ay) * g); hz = Z(ax + (bx - ax) * g, ay + (by - ay) * g); const y = c.y(x, z) + 0.12;
    for (const [w, cc] of [[0.2, col(DEEP)], [0.11, tint]] as const) { c.ribbons.begin(RB.STREAK, w * s, cc, 1, cc === tint ? 1 : 0); c.ribbons.pt(X(ax, ay), y, Z(ax, ay)); c.ribbons.pt(hx, y, hz); } }
  if (Math.random() < c.dt * 40) c.sprites.emit(P.glint, hx, c.y(x, z) + 0.25, hz, 0, 1, 0, 1, col('#ffe6a0'));
}
/** where the line comes from: a little over the stones */
const top = (c: Core, t: Tower): number => c.y(t.x, t.z) + 1.6 + 0.35 * t.level;
/** the line of light that runs from the stones to where something is about to be written */
function line(c: Core, t: Tower, x: number, z: number, dur: number, w: number, tint: THREE.Color): void {
  const y0 = top(c, t), y1 = c.y(x, z) + 0.15; act(c, dur + 0.16, (_k, q) => { const a = clamp01((q - 0.16) / dur), b = clamp01(q / dur); if (b - a < 0.02) return; c.ribbons.begin(RB.STREAK, w, tint, 1, 1); for (let i = 0; i <= 8; i++) { const u = a + (b - a) * i / 8, e = u * u * (3 - 2 * u); c.ribbons.pt(t.x + (x - t.x) * e, y0 + (y1 - y0) * u * u + 0.7 * Math.sin(u * Math.PI), t.z + (z - t.z) * e, 1, 0.15 + 0.85 * i / 8); } });
}

/** It gets up, and then it is not a sign any more. */
function off(c: Core, v: ViewCtx, x: number, z: number, r: number, q: Sign): void {
  const y = c.y(x, z), k = q.great || q.long ? 1 : room(c, 1), yaw = askew(q.n), s0 = q.great ? 1.25 : q.long ? 1 : 0.68, H = (q.great ? 5 : q.long ? 3.4 : 2.3) * (0.7 + 0.3 * k), n = q.great ? 12 : q.long ? 9 : Math.round(4 + 3 * k), DUR = q.great ? 0.62 : 0.44;
  c.decals.add(D.RING, x, z, r / 0.94, q.tint, 0.34 + r * 0.03, { p: 1 }); c.decals.add(D.BURST, x, z, r, col(TIP), 0.32, { p: 1, alpha: 0.9 }); c.sprites.emit(ZAP, x, y + 0.7, z, 0, 0, 0, (q.great ? 5 : 2.4) * (0.6 + 0.4 * k)); c.puff(WORD, (q.great ? 9 : 4) * k, x, y + 0.5, z, r * 1.3, 3.2, r * 0.3, q.great ? 1.5 : 1, null, q.tint); c.wheel(P.skirt, (q.great ? 10 : 4) * k, x, z, r * 0.35, 0.15, r * 1.9, 0.5, 0, 1.1, c.dust); c.flash(x, y + 1.3, z, SIGN, (q.great ? 20 : 8) * k, r + 3, 0.24);
  act(c, DUR, (_u, t) => { // the sign flies up and thins out, and light stands round it like a fence
    const u = t / DUR, e = out3(u); if (u < 0.7) sign(c, q.n, x, y + 0.15 + H * 0.55 * e, z, yaw + e * 1.1, s0 * (1 + 0.8 * e) * (1 - clamp01((u - 0.35) / 0.35)), col('#ffffff'), 1);
    for (let i = 0; i < n; i++) { const a = (i + 0.3 * h1(i + q.n)) / n * 6.283, d = r * (0.42 + 0.3 * h1(i * 3 + q.n)), px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d, h = H * (0.45 + 0.55 * h1(i * 7 + q.n)), lo = h * clamp01((u - 0.25) / 0.75) ** 1.5, hi = h * out3(u * 2.4); if (hi - lo < 0.05) continue; c.ribbons.begin(RB.STREAK, (q.great ? 0.16 : 0.1) * (1 - 0.6 * u), i % 2 ? q.tint : col(TIP), 1, 1); c.ribbons.pt(px, y + lo, pz, 1, 0.9); c.ribbons.pt(px, y + lo + (hi - lo) * 0.4, pz, 1, 1); c.ribbons.pt(px, y + hi, pz, 1, 0.06); }
  });
  if (q.gold) c.puff(P.foil, 3 * k, x, y + 0.6, z, 2.6, 3, 0.2, 1, col('#ffe6a0'), col(GOLD));
  if (q.great) { c.decals.add(D.CRACK, x, z, r * 0.8, c.dustDark, 1.6); c.overlay.tone(x, y, z, DEEP, 0.28, 0, r); quake(v, 0.4, x, z); } else if (q.long) quake(v, 0.14, x, z);
}
/** Thunder Runes: whoever is near stands still, and this is what holds them */
function spark(c: Core, x: number, z: number, r: number): void { const y = c.y(x, z); for (let i = 0, n = room(c, 0) > 0.6 ? 4 : 2; i < n; i++) { const a = (i + Math.random() * 0.6) / n * 6.283, d = r * 0.9; c.bolt(x, y + 1.1, z, x + Math.sin(a) * d, c.y(x + Math.sin(a) * d, z + Math.cos(a) * d) + 0.15, z + Math.cos(a) * d, col(SIGN), 0.055, 0.22, 0); } }

/** those that are gone since the last frame: gone off, or only wiped out because the stones are */
function gone(c: Core, v: ViewCtx): void {
  const M = lying(c); for (const [id, q] of M) {
    if (c.now - q.at <= c.dt * 1.5 + 1e-4) continue; M.delete(id); if (c.now - q.at > 0.3) continue; const t = standing(v, q.owner - 100); if (!(q.long ? q.left < 0.2 : t && v.state.time - t.shotT < 0.25)) continue;
    off(c, v, q.x, q.z, q.r, q); if (!q.long && t?.branch === 'a') spark(c, q.x, q.z, q.r);
  }
}
function rune(c: Core, z: Zone, v: ViewCtx): void {
  const M = lying(c), long = z.dur < 1e3; let q = M.get(z.id);
  if (!q) {
    const t = standing(v, z.owner - 100), gold = !!t && inGold(t.craft); q = { at: 0, x: z.x, z: z.z, r: z.r, great: z.p > 0, long, left: 9, owner: z.owner, n: z.id, tint: col(gold && t.by >= 0 ? PLAYER[(v.state.heroes[t.by]?.color ?? 0) % 4] : SIGN), gold, old: false }; M.set(z.id, q);
    if (t && z.t < 0.3 && !long) line(c, t, z.x, z.z, 0.22, 0.09, q.tint);
  }
  q.at = c.now; q.x = z.x; q.z = z.z; q.r = z.r; q.left = z.dur - z.t; if (!onLand(c, z.x, z.z) && c.ground.edge(z.x, z.z) < 0) return;
  const y = c.y(z.x, z.z), s = q.great ? 1.25 : long ? 1 : 0.68, pen = long ? 0.3 : PEN, k = z.t / pen, yaw = askew(q.n), t0 = z.t - pen;
  if (k < 1) { written(c, q.n, z.x, z.z, yaw, s, k, q.tint); return; }
  const up = pop(t0 / 0.16, 0.6), soon = long ? clamp01(1 - q.left / 0.25) : 0, breath = 0.72 + 0.28 * Math.sin(c.now * 2.2 + q.n), R = q.great ? 1.6 : long ? 1.35 : 0.98;
  if (q.great) { // it hangs a little over its place, and turns
    const h = 0.34 + 0.1 * Math.sin(c.now * 1.4 + q.n), a = yaw + 0.25 * Math.sin(c.now * 0.5 + q.n); c.decals.push(D.SHADOW, z.x, y, z.z, 1.7, 1.7, 0, q.tint, 0.7 * up, 1, z.t, h1(q.n)); sign(c, q.n, z.x, y + h, z.z, a, s * up, q.tint, 0.85 + 0.15 * breath); rim(c, z.x, y + 0.1, z.z, c.now * 0.35, R * up, q.tint, breath); rim(c, z.x, y + 0.08, z.z, -c.now * 0.22, R * 1.3 * up, q.gold ? col(GOLD) : q.tint, 0.55);
    if (some(c, 2)) { const b = rnd(0, 6.28); c.sprites.emit(WORD, z.x + Math.sin(b) * 1.4, y + 0.2, z.z + Math.cos(b) * 1.4, 0, 0.9, 0, 0.7, null, q.tint); } return;
  }
  sign(c, q.n, z.x, y + 0.09 + soon * 0.5, z.z, yaw, s * (0.9 + 0.1 * up) * (1 + 0.15 * soon), soon > 0.5 ? col('#ffffff') : q.tint, breath + 0.3 * (1 - up)); rim(c, z.x, y + 0.07, z.z, yaw + (long ? c.now : 0), R * (0.6 + 0.4 * up), q.gold ? col(GOLD) : q.tint, long ? 1 : 0.5 + 0.3 * breath);
}

export const look: Look = {
  zones: {
    rune: (c, z, _k, v) => rune(c, z, v),
    static: (c, z) => { // what is left of each word of the sentence
      const on = clamp01(z.t / 0.1) * clamp01((z.dur - z.t) / 0.3), y = c.y(z.x, z.z); c.decals.push(D.STATIC, z.x, y, z.z, z.r, z.r, 0, col(SIGN), on, 0.5, z.t, h1(z.id));
      if (some(c, 2.2)) { const a = rnd(0, 6.283), b = a + rnd(1.6, 2.8), d = z.r * 0.9; c.bolt(z.x + Math.sin(a) * d, y + 0.12, z.z + Math.cos(a) * d, z.x + Math.sin(b) * d, y + 0.5, z.z + Math.cos(b) * d, col(SIGN), 0.045, 0.16, 0); } if (some(c, 1.6)) c.sprites.emit(WORD, z.x + rnd(-1, 1) * z.r * 0.6, y + 0.3, z.z + rnd(-1, 1) * z.r * 0.6, 0, 1.2, 0, 0.7);
    },
  },
  each: (c, v) => gone(c, v),
  wake: (c, e, v) => { // the book opens: a line of light comes down and runs the whole way, and the signs stand up behind it
    const t = standing(v, e.id), way = piece(v, e.x, e.z, e.x2, e.z2), T = e.t + 0.14 * 7, y = c.y(e.x, e.z); if (t) line(c, t, e.x, e.z, 0.2, 0.2, col(TIP)); c.overlay.tone((e.x + e.x2) / 2, y, (e.z + e.z2) / 2, DEEP, 0.3, T, way.len * 0.5 + 3);
    act(c, T + 0.4, (_k, q) => { const hd = clamp01((q - 0.12) / (e.t * 0.8)), fade = 1 - clamp01((q - T) / 0.4); if (hd <= 0) return; for (const side of [-1, 1]) { c.ribbons.begin(RB.STREAK, 0.085 * fade, col(side < 0 ? SIGN : TIP), 1, 1); const n = 2 + Math.round(20 * hd); for (let i = 0; i <= n; i++) { const p = way.at(hd * i / n, side * e.r * 0.82); c.ribbons.pt(p.x, c.y(p.x, p.z) + 0.1, p.z, 1, i === n ? 0.3 : 1); } } if (hd < 1) { const p = way.at(hd); for (let i = some(c, 50); i > 0; i--) c.sprites.emit(i % 2 ? WORD : P.glint, p.x + rnd(-1, 1), c.y(p.x, p.z) + 0.3, p.z + rnd(-1, 1), 0, 2, 0, 1); } });
    if (t && hasSig(t.craft)) c.later(e.t, () => c.sprites.emit(P.pop, t.x, top(c, t) + 0.8, t.z, 0, 0, 0, 2.4, col('#ffe6a0'), col(GOLD)));
  },
  solids: { ...Object.fromEntries(STROKES.map((L, i) => ['rsign' + i, { tris: 44, make(b) { // flat on the ground: a dark bed, and in it a ridge of light
    for (const [ax, ay, bx, by] of L) { const dx = (bx - ax) * 0.9, dz = -(by - ay), l = Math.hypot(dx, dz), a = Math.atan2(dx, dz), x = (ax + bx) * 0.45, z = -(ay + by) / 2; b.add(new THREE.PlaneGeometry(0.36, l + 0.3).rotateX(-Math.PI / 2).rotateY(a), { tint: 2, rough: 1 }, [x, 0, z]); const g = new THREE.PlaneGeometry(0.2, l + 0.14, 2, 1).rotateX(-Math.PI / 2), p = g.attributes.position; for (let j = 0; j < p.count; j++) p.setY(j, Math.abs(p.getX(j)) < 0.01 ? 0.08 : 0.02); b.add(g.rotateY(a), { tint: 1, rough: 0.5, glow: 1 }, [x, 0, z], [0, 0, 0], 1, true); }
  } } satisfies NonNullable<Look['solids']>[string]])),
  rrim: { tris: 44, make(b) { // what is to be stepped on: ten dashes in a ring
    for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, l = i % 5 ? 0.4 : 0.52, w = i % 5 ? 0.06 : 0.11; b.add(new THREE.PlaneGeometry(l + 0.09, w + 0.1).rotateX(-Math.PI / 2).rotateY(a), { tint: 2, rough: 1 }, [Math.sin(a), 0, Math.cos(a)]).add(new THREE.PlaneGeometry(l, w).rotateX(-Math.PI / 2).rotateY(a), { tint: 1, rough: 0.5, glow: 1 }, [Math.sin(a), 0.02, Math.cos(a)]); }
  } } },
};
