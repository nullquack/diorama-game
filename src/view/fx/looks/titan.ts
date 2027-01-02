/**
 * The Titan's Fist: the ground is the shot. One blow, and a ring of broken floor runs out exactly as far as it hurts: dust, slabs that jump out of the grass and lie down again, amber in the cracks.
 * With one branch the blow is heavier, with the other two ridges of stone run off along the road. In the great act he tries to get up: everything within his reach leaves the ground.
 */
import * as THREE from 'three';
import { solid, type Look } from '../looks';
import { col, len2, rnd } from '../common';
import type { Core } from '../core';
import { D } from '../decals';
import { act, quake } from '../dolls';
import { groundWave, P, T } from '../recipes';
import { RB } from '../ribbons';
import { mulQ, Q, yawQ } from '../solids';
import { clamp01, h1, onLand, piece, room, standing } from '../towerkit';
import type { ViewCtx } from '../../types';

const AMBER = '#ffb03a', GLOW = '#ff7a1e', PALE = '#fff0b0', SLATE = '#2c2340';
const SLAB = solid('tslab'), ROCK = col('#a89c9a'), ROCK2 = col('#877c8c'), THUD = { ...P.thud, color: '#fff6e0', color2: '#d8a860', form: [10, 0.5, 0.3, 0.04] as const };

/** a slab of floor that is thrown up and lies down again. up 0..1 */
function slab(c: Core, x: number, z: number, yaw: number, lean: number, s: number, up: number, hop: number): void { if (up < 0.04 || !onLand(c, x, z)) return; yawQ(yaw); const qy = Q.y, qw = Q.w; mulQ(0, qy, 0, qw, Math.sin(lean * up / 2), 0, 0, Math.cos(lean * up / 2)); c.light.push(SLAB, x, c.y(x, z) - s * 0.55 * (1 - up) + hop, z, Q.x, Q.y, Q.z, Q.w, s, s, s, h1(x * 3 + z) > 0.5 ? ROCK : ROCK2, col(GLOW), up); }
const leap = (t: number, dur: number): number => (t <= 0 || t >= dur ? 0 : Math.sin(Math.min(1, t / dur * 1.35) ** 0.6 * Math.PI * 0.74) * (1 - clamp01((t - dur * 0.6) / (dur * 0.4)) ** 2));
/** light in the cracks: jagged strokes that run out from the middle and go dark */
function veins(c: Core, x: number, z: number, r: number, n: number, w: number, dur: number): void {
  const s0 = rnd(0, 6.28); act(c, dur, (k) => { const out = 1 - (1 - Math.min(1, k * 4)) ** 2, dim = 1 - clamp01((k - 0.25) / 0.75) ** 1.5; for (let i = 0; i < n; i++) { const a = s0 + (i + 0.5 * h1(i + s0)) / n * 6.283, l = r * (0.66 + 0.34 * h1(i * 3 + s0)) * out; c.ribbons.begin(RB.STREAK, w * dim, col(i % 2 ? AMBER : GLOW), 1, 1); for (let j = 0; j <= 6; j++) { const u = j / 6, b = a + (h1(i * 7 + j + s0) - 0.5) * (j ? 0.2 : 0) / (0.55 + u), d = 0.9 + (l - 0.9) * u, px = x + Math.sin(b) * d, pz = z + Math.cos(b) * d; c.ribbons.pt(px, c.y(px, pz) + 0.07, pz, onLand(c, px, pz) ? 1 : 0, 1 - 0.85 * u); } } });
}

/** The blow. Its picture is its reach, to the step. */
function blow(c: Core, v: ViewCtx, x: number, z: number, r: number, heavy: number): void {
  const y = c.y(x, z), great = heavy > 1.5, q = great ? 1 : room(c, 1.2), s0 = rnd(0, 6.28), PACE = great ? 24 : 26;
  c.decals.add(D.CRACK, x, z, r * 0.94, c.dustDark, great ? 3.4 : 1.6); c.decals.add(D.RING, x, z, r / 0.94, col(AMBER), 0.34 + r * 0.03, { p: 1 }); c.decals.add(D.BURST, x, z, r, col(PALE), 0.4, { alpha: 0.8, p: great ? 1 : 0 }); groundWave(c, x, z, r * 0.94, c.dust, (great ? 0.9 : 0.5) * q); veins(c, x, z, r * 0.95, great ? 12 : 7, great ? 0.17 : 0.11, great ? 1.5 : 0.7);
  if (heavy > 1) c.decals.add(D.CRACK, x, z, r * 0.55, col(SLATE), great ? 4 : 2.2); c.flash(x, y + 1.4, z, AMBER, (great ? 26 : 9) * q, r + 3, great ? 0.5 : 0.22); c.toss(T.pebble, (great ? 16 : 6) * q, x, y + 0.3, z, great ? 9 : 5, great ? 9 : 5.5, ROCK2, ROCK, great ? 1.6 : 1.1);
  const rings = (great ? [0.3, 0.52, 0.72, 0.9] : [0.46, 0.68, 0.88]).map((u) => u * r); // slabs stand up ring after ring, like a wave in a pond, and the last ring is where it ends
  act(c, r / PACE + (great ? 0.75 : 0.42), (_k, t) => { rings.forEach((d, j) => { const dur = great ? 0.7 : 0.4, up = leap(t - d / PACE, dur); if (up <= 0) return; const n = Math.round(Math.min(great ? 26 : 20, d * 6.283 / 1.45) * (0.55 + 0.45 * q)); for (let i = 0; i < n; i++) { const a = s0 + j + (i + 0.3 * h1(i * 3 + j)) / n * 6.283, e = d + (h1(i * 7 + j) - 0.5) * 0.5; slab(c, x + Math.sin(a) * e, z + Math.cos(a) * e, a, 0.95, (great ? 0.98 : 0.68) * (0.72 + 0.5 * h1(i * 5 + j)), up, up * up * (great ? 0.9 : 0.25)); } }); });
  for (let i = great ? 9 : 4; i > 0; i--) { const a = rnd(0, 6.28), d = r * rnd(0.3, 0.85), px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d; c.later(d / PACE, () => { if (onLand(c, px, pz)) c.toss(T.pebble, great ? 3 : 2, px, c.y(px, pz) + 0.1, pz, 1, great ? 7 : 4, ROCK2, ROCK, great ? 1.3 : 0.9); }); }
  if (great) { c.overlay.tone(x, y, z, SLATE, 0.42, 0, r); c.overlay.lines(x, y + 2, z, PALE, 0.7, 0.3); c.sprites.emit(THUD, x, y + 1, z, 0, 1, 0, 6.5); c.wheel(P.dust, 10, x, z, r * 0.7, 0.3, 8, 1.4, 0, 1.5, c.dust, c.dustDark); } quake(v, great ? 1 : 0.16 + 0.1 * heavy, x, z);
}
/** A ridge of stone that runs along the road and falls shut behind itself. */
function ridge(c: Core, v: ViewCtx, x: number, z: number, x2: number, z2: number, r: number): void {
  const way = piece(v, x, z, x2, z2), L = way.len, PACE = 11, STEP = 0.72, n = Math.ceil(L / STEP); let dust = 0, mark = 0;
  act(c, L / PACE + 0.5, (_k, t) => {
    const head = Math.min(L, t * PACE); if (t * PACE < L) { const q = way.at(head / L); if ((dust -= c.dt) < 0) { dust = 0.1 / room(c, 1); for (const s of [-1, 1]) c.sprites.emit(P.skirt, q.x - q.tz * s * r * 0.5, c.y(q.x, q.z) + 0.15, q.z + q.tx * s * r * 0.5, -q.tz * s * 3.8 + q.tx * 2, 0.6, q.tx * s * 3.8 + q.tz * 2, 0.75, c.dust); if (Math.random() < 0.4) c.toss(T.pebble, 1, q.x, c.y(q.x, q.z) + 0.3, q.z, 1.6, 5, ROCK2, ROCK, 1); } if (head >= mark) { mark += 2.1; c.decals.add(D.CRACK, q.x, q.z, r * 0.95, c.dustDark, 1.2, { alpha: 0.85 }); } }
    for (let i = 0; i < n; i++) { const d = (i + 0.5) * STEP, up = leap(t - d / PACE, 0.4); if (up <= 0) continue; for (const s of [-0.62, 0.62, 0]) { const q = way.at(d / L, s * r + (h1(i * 3 + s) - 0.5) * 0.4); slab(c, q.x, q.z, Math.atan2(q.tx, q.tz) * 1 + Math.PI + s, 0.9, (s ? 0.6 : 0.95) * (0.8 + 0.5 * h1(i * 7 + s)), up, up * 0.2); } }
    const a = Math.max(0, head - 3.4) / L, b = head / L, dim = 1 - clamp01((t * PACE - L) / 4); if (b > a && dim > 0) for (const [w, cc] of [[0.2, GLOW], [0.09, PALE]] as const) { c.ribbons.begin(RB.STREAK, w * dim, col(cc), 1, 1); for (let i = 0; i <= 9; i++) { const u = a + (b - a) * i / 9, q = way.at(u, (h1(Math.round(u * L * 1.6)) - 0.5) * 0.9); c.ribbons.pt(q.x, c.y(q.x, q.z) + 0.1, q.z, 1, 0.05 + 0.95 * i / 9); } }
  });
}

export const look: Look = {
  tower: (c, e, v) => { if (len2(e.x2 - e.x, e.z2 - e.z) > 0.5) { ridge(c, v, e.x, e.z, e.x2, e.z2, e.r); return; } const t = standing(v, e.id), wide = !!t && e.r > t.range * 1.35; blow(c, v, e.x, e.z, e.r, wide ? 2 : t?.branch === 'a' ? 1.4 : 0.7); },
  wake: (c, e, v) => { // the floor hums, stones begin to float, light comes up through the joints
    const n = 16; veins(c, e.x, e.z, e.r * 0.55, 9, 0.09, e.t * 1.05); for (let i = 1; i < 4; i++) c.later(e.t * i / 4, () => { quake(v, 0.07 * i, e.x, e.z); c.decals.add(D.RING, e.x, e.z, e.r * (0.3 + 0.2 * i), c.dust, 0.4, { alpha: 0.8 }); });
    act(c, e.t, (k) => { for (let i = 0; i < n; i++) { const a = i * 2.4, d = e.r * Math.sqrt((i + 0.7) / n) * 0.96, x = e.x + Math.sin(a) * d, z = e.z + Math.cos(a) * d, h = clamp01((k - 0.25 * h1(i)) / 0.75); if (h <= 0 || !onLand(c, x, z)) continue; yawQ(a + k * 2 * (h1(i * 3) - 0.5)); const s = 0.3 + 0.34 * h1(i * 7); c.light.push(SLAB, x, c.y(x, z) + h * h * (0.7 + 1.1 * h1(i * 5)) + 0.03 * Math.sin(c.now * 40 + i) - 0.2, z, Q.x, Q.y, Q.z, Q.w, s, s, s, ROCK, col(GLOW), h); } });
  },
  solids: { tslab: { tris: 44, make(b) { // a piece of floor: flat on top, torn off below, and it glows where it has come loose
    const g = new THREE.CylinderGeometry(0.62, 0.44, 0.34, 6, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.round(Math.atan2(p.getZ(i), p.getX(i)) * 3), k = 0.78 + 0.4 * h1(a + (p.getY(i) > 0 ? 0 : 7)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } b.add(g, { tint: 1, rough: 0.95 }, [0, 0.3, 0], [0, 0, 0], 1, true).add(new THREE.CylinderGeometry(0.42, 0.1, 0.3, 5, 1, true), { tint: 2, rough: 0.6, glow: 1 }, [0, 0, 0], [0, 0.4, 0], 1, true);
  } } },
};
