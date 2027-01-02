/**
 * The Stone-thrower: stone, and nothing but stone. It is the one tower whose shots give no light at all: a grey-white brush stroke in a high arc, a shadow that waits for it on the ground, and the road cracks.
 * With one branch the stone breaks into gravel, with the other it is a boulder the size of a house. Awake, a piece of mountain with grass and a tree on top comes down.
 */
import * as THREE from 'three';
import { solid, type Look } from '../looks';
import { col, len2, rnd } from '../common';
import type { Core } from '../core';
import { D } from '../decals';
import type { DebrisDef } from '../debris';
import { act, quake } from '../dolls';
import { groundWave, P, T } from '../recipes';
import { RB } from '../ribbons';
import { mulQ, Q, yawQ } from '../solids';
import { clamp01, h1, onLand, pop, room, shade, some, tail, tumble, wet, WHITE } from '../towerkit';
import type { ViewCtx } from '../../types';
import type { Track } from '../../projectiles';

const CHALK = '#f4ecdc', GREY = col('#a59c98'), GREY2 = col('#c6bba8'), MOSS = col('#7fae4c'), DARK = '#3a2f4a', BARE = col('#8d8490');
const STONE = solid('tstone'), PEAK = solid('tpeak', true);
const CHUNK: DebrisDef = { shape: STONE, size: [0.3, 0.62], rest: 0.34, bounce: 0.3, life: [1.3, 2.4] }, THUD = { ...P.thud, color: '#fffaf0', color2: '#c9b9a0', form: [8, 0.55, 0.3, 0.035] as const };

/** In the air it turns, along the ground it rolls: there is no other difference. */
function stone(c: Core, t: Track, s: number, moss: boolean): void {
  const flat = Math.abs(t.vy) < 0.05, v = len2(t.vx, t.vz) || 1, g = flat ? c.y(t.x, t.z) + s * 0.42 : t.y; if (flat) { const a = t.age * v / (s * 0.45) / 2, k = Math.sin(a); mulQ(t.vz / v * k, 0, -t.vx / v * k, Math.cos(a), 0, Math.sin(t.seed), 0, Math.cos(t.seed)); } else tumble(t.seed, t.age * (s > 1.4 ? 3.2 : 7) + t.seed * 6);
  c.light.push(STONE, t.x, g, t.z, Q.x, Q.y, Q.z, Q.w, s, s, s, t.seed % 1 > 0.5 ? GREY : GREY2, moss ? MOSS : GREY);
  if (flat) for (let i = some(c, 7 + 7 * s); i > 0; i--) c.sprites.emit(P.skirt, t.x - t.vx / v * s * 0.4 + rnd(-0.3, 0.3) * s, g - s * 0.3, t.z - t.vz / v * s * 0.4 + rnd(-0.3, 0.3) * s, -t.vx * 0.15, 0.7, -t.vz * 0.15, 0.7 + 0.3 * s, c.dust);
}
/** It is down. k = how large: 1 a stone, 2 a boulder. */
function down(c: Core, v: ViewCtx, x: number, y: number, z: number, r: number, k: number): void {
  if (wet(c, x, y, z, 0.8 + r * 0.5)) return; const q = room(c, k), big = k > 1.5; y = c.y(x, z);
  c.decals.add(D.CRACK, x, z, r * (big ? 1.05 : 0.9), c.dustDark, big ? 4.2 : 1.7); groundWave(c, x, z, r, c.dust, (big ? 0.62 : 0.55) * q); c.decals.add(D.BURST, x, z, r * 1.25, col(CHALK), 0.34, { alpha: 0.85 });
  c.sprites.emit(THUD, x, y + 0.35, z, 0, 1, 0, (big ? 3.4 : 1.9) * (0.6 + 0.4 * q)); c.toss(T.pebble, (big ? 12 : 6) * q, x, y + 0.15, z, big ? 5 : 3.4, big ? 7.5 : 5.2, GREY, GREY2, big ? 1.5 : 1.1); if (big) { c.toss(CHUNK, 5, x, y + 0.3, z, 3.6, 7, GREY, MOSS, 1.1); c.puff(P.dust, 4 * q, x, y + 0.2, z, 5, 2.2, 1.3, 1, c.dust, c.dustDark); }
  quake(v, big ? 0.5 : 0.14, x, z);
}

/** A mountain lands: first only its shadow, then half a second of stone, and then it stands there until it falls to pieces. */
function mountain(c: Core, v: ViewCtx, x: number, z: number, r: number, t0: number): void {
  const DROP = 0.42, STAYS = 0.95, yaw = h1(x + z) * 6.28, g = c.y(x, z), S = r / 3.4; let hit = false, went = false;
  act(c, t0 + STAYS, (_k, t) => {
    if (t < t0) { const k = t / t0, y = c.y(x, z); c.decals.push(D.SHADOW, x, y, z, r * (0.35 + 0.65 * k), r * (0.35 + 0.65 * k), 0, col(CHALK), 0.45 + 0.5 * k, k, t, 0.3); if (Math.random() < c.dt * 20 * k) { const a = rnd(0, 6.28), d = rnd(0.3, 1) * r, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d; if (onLand(c, px, pz)) c.toss(T.pebble, 1, px, y + 8, pz, 0.3, 0.2, GREY, GREY2, 0.8); } }
    const f = clamp01((t - t0 + DROP) / DROP), after = t - t0; if (f <= 0) return; const sink = clamp01((after - 0.45) / 0.48), y = g + 24 * (1 - f * f) - 0.35 * S * pop(after / 0.22) * (after > 0 ? 1 : 0) - sink * sink * 2.6 * S; yawQ(yaw + (1 - f) * 0.5);
    c.rich.push(PEAK, x, y, z, Q.x, Q.y, Q.z, Q.w, S, S * (after > 0 && after < 0.12 ? 0.9 : 1), S, WHITE, MOSS, 1);
    if (f < 1) { for (const [dx, dz] of [[-0.8, 0], [0.8, 0.2], [0, -0.7]] as const) { c.ribbons.begin(RB.BRUSH, 0.55 * S, col(CHALK), 0.85, 0, dx + 0.4); for (let i = 0; i <= 4; i++) c.ribbons.pt(x + dx * r * 0.8, y + 3 + (4 - i) * 2.6 * f, z + dz * r * 0.8, 1, 0.1 + i * 0.22); } return; }
    if (!hit) { hit = true;
      c.decals.add(D.CRACK, x, z, r * 1.25, c.dustDark, 5); c.decals.add(D.CRACK, x, z, r * 0.8, col(DARK), 3.2); c.decals.add(D.BURST, x, z, r * 1.9, col(CHALK), 0.5); c.decals.add(D.RING, x, z, r * 1.5, col(CHALK), 0.6, { delay: 0.06 }); groundWave(c, x, z, r, c.dust, 1.2); c.wheel(P.dust, 9, x, z, r * 0.95, 0.3, 6.5, 1.2, 0, 1.6, c.dust, c.dustDark);
      c.sprites.emit(THUD, x, g + 1, z, 0, 1, 0, 7); c.toss(CHUNK, 12, x, g + 0.5, z, 6.5, 9, GREY, MOSS, 1.5); c.toss(T.pebble, 12, x, g + 0.4, z, 7, 8, GREY, GREY2, 1.7); c.puff(P.leaf, 9, x, g + 4.5 * S, z, 3, 1.5, 1.2, 1.4, MOSS, col('#3f7a3a')); c.overlay.tone(x, g, z, DARK, 0.4, 0, r * 1.7); quake(v, 1, x, z);
    }
    if (sink > 0) { if (!went) { went = true; c.toss(CHUNK, 8, x, g + 1.2, z, 3.4, 4.6, GREY, MOSS, 1.3); c.decals.add(D.RING, x, z, r, c.dust, 0.6); } for (let i = some(c, 34); i > 0; i--) { const a = rnd(0, 6.28); c.sprites.emit(P.dust, x + Math.sin(a) * r * 0.62, g + rnd(0.1, 1.4) * (1 - sink), z + Math.cos(a) * r * 0.62, Math.sin(a) * 2, 1, Math.cos(a) * 2, 2, c.dust, c.dustDark); } }
  });
}

export const look: Look = {
  shots: {
    button: (c, _p, t) => { shade(c, t, 1.35, col(CHALK)); if (Math.abs(t.vy) > 0.05) tail(c, t, 16, 0.24, 0.34, col(CHALK), 0, 0.9, RB.BRUSH, 6); stone(c, t, 1.02, t.seed > 0.7); },
    iron: (c, _p, t) => { shade(c, t, 2.6, col(CHALK), 1); if (Math.abs(t.vy) > 0.05) { tail(c, t, 16, 0.26, 0.85, col(CHALK), 0, 0.8, RB.BRUSH, 6); for (let i = some(c, 16); i > 0; i--) c.sprites.emit(P.dust, t.x + rnd(-0.6, 0.6), t.y + rnd(-0.6, 0.6), t.z + rnd(-0.6, 0.6), t.vx * 0.2, 0, t.vz * 0.2, 1, c.dust); } stone(c, t, 2.3, true); },
    bead: (c, _p, t) => { if (Math.abs(t.vy) > 0.05) tail(c, t, 16, 0.12, 0.14, col(CHALK), 0, 0.85); stone(c, t, 0.46, false); },
  },
  lands: {
    button: (c, e, v) => down(c, v, e.x, e.y, e.z, Math.max(1.4, e.r), 1), iron: (c, e, v) => down(c, v, e.x, e.y, e.z, Math.max(2.5, e.r), 2),
    bead: (c, e, v) => { if (wet(c, e.x, e.y, e.z, 0.6)) return; const q = room(c, 0.4), y = c.y(e.x, e.z), r = Math.max(1, e.r); c.decals.add(D.RING, e.x, e.z, r * 0.9, c.dust, 0.32); c.decals.add(D.CRACK, e.x, e.z, r * 0.6, c.dustDark, 0.9, { alpha: 0.8 }); c.puff(P.skirt, 3 * q, e.x, y + 0.1, e.z, 2.4, 0.6, 0.15, 0.95, c.dust); c.toss(T.pebble, 3 * q, e.x, y + 0.1, e.z, 2.4, 3.8, GREY, GREY2, 0.8); quake(v, 0.03, e.x, e.z); },
  },
  wake: (c, e, v) => mountain(c, v, e.x, e.z, e.r, e.t),
  zones: {
    sticky: (c, z, _k, _v) => { // the ground stays broken: slabs that stand on edge, and nobody gets over them quickly
      const on = Math.min(1, z.t / 0.2) * clamp01((z.dur - z.t) / 0.6), y = c.y(z.x, z.z), s0 = h1(z.id); c.decals.push(D.CRACK, z.x, y, z.z, z.r, z.r, 0, c.dustDark, on, 0.3, z.t, s0); c.decals.push(D.CRACK, z.x, y, z.z, z.r * 0.62, z.r * 0.62, 0, col(DARK), on * 0.9, 0.3, z.t, s0 + 0.37);
      for (let i = 0; i < 13; i++) { const a = i * 2.4 + s0 * 6, d = z.r * (0.24 + 0.68 * Math.sqrt(h1(i + z.id))), x = z.x + Math.sin(a) * d, q = z.z + Math.cos(a) * d; if (!onLand(c, x, q)) continue; const s = (0.5 + 0.65 * h1(i * 3.7 + z.id)) * pop((z.t - d * 0.03) / 0.25) * (0.3 + 0.7 * on); if (s < 0.05) continue; yawQ(a + 1.2); const qy = Q.y, qw = Q.w, l = 0.24 + 0.2 * h1(i); mulQ(0, qy, 0, qw, Math.sin(l), 0, 0, Math.cos(l)); c.light.push(STONE, x, c.y(x, q) - 0.12 * s - 0.5 * (1 - on), q, Q.x, Q.y, Q.z, Q.w, s * 1.25, s * 0.95, s * 0.6, i % 3 ? GREY : BARE, i % 4 ? GREY2 : MOSS); }
    },
  },
  solids: {
    tstone: { tris: 60, make(b) { // broken, not round; a little moss where it has lain in the sun
      const g = new THREE.DodecahedronGeometry(0.5, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.86 + 0.26 * h1(Math.round(p.getX(i) * 40) * 1.7 + Math.round(p.getY(i) * 40) * 3.1 + Math.round(p.getZ(i) * 40) * 5.3); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.9, p.getZ(i) * k); } b.add(g, { tint: 1, rough: 0.95 }, [0, 0, 0], [0.3, 0.5, 0.1], 1, true).add(new THREE.CylinderGeometry(0.16, 0.34, 0.12, 6, 1), { tint: 2, rough: 1 }, [0.04, 0.38, 0.02], [0.16, 0, -0.12], 1, true);
    } },
    tpeak: { tris: 330, make(b) { // a mountain in the small: three grey horns with snow on them out of one blunt root, a strip of meadow, two firs
      const rock = (r: number, h: number, n: number, jag: number, top: number, s: number): THREE.BufferGeometry => { const g = new THREE.CylinderGeometry(r * top, r, h, n, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.round(Math.atan2(p.getZ(i), p.getX(i)) * 4), y = Math.round(p.getY(i) * 9), k = 1 - jag / 2 + jag * h1(a * 3.7 + y * 1.9 + s); if (Math.hypot(p.getX(i), p.getZ(i)) < 0.01) continue; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } return g.translate(0, h / 2, 0); };
      b.add(rock(3.25, 1.5, 9, 0.34, 0.86, 1), { color: '#8f8794', rough: 0.95 }, [0, -0.2, 0], [0, 0, 0], 1, true).add(rock(2.4, 2.1, 9, 0.3, 1.2, 2).scale(1, -1, 1).rotateX(0), { color: '#635a70', rough: 0.95 }, [0, 0.1, 0], [0, 0, 0], 1, true).add(new THREE.CylinderGeometry(2.55, 2.85, 0.3, 9), { color: '#7cb04a', rough: 1 }, [0.1, 1.28, 0.25], [0.03, 0.3, 0.02], 1, true);
      for (const [x, z, r, h, tip] of [[-0.35, -0.5, 1.75, 4.3, 0.2], [1.45, -0.1, 1.15, 2.7, 0.2], [-1.75, 0.45, 1.0, 2.2, 0.22]] as const) b.add(rock(r, h, 6, 0.36, tip, x * 7), { color: x < -1 ? '#a89fa8' : '#9a919c', rough: 0.95 }, [x, 1.1, z], [0.04, x, -x * 0.05], 1, true).add(new THREE.ConeGeometry(r * 0.52, h * 0.36, 6), { color: '#fbfaff', rough: 0.85 }, [x + x * 0.05 * h * 0.7, 1.1 + h * 0.9, z + 0.03], [0.04, x, -x * 0.05], 1, true);
      for (const [x, z, h] of [[0.55, 1.75, 1.5], [1.25, 1.35, 1.1], [-0.75, 1.7, 1.0]] as const) b.add(new THREE.ConeGeometry(h * 0.36, h, 5), { color: '#2f7a45', rough: 1 }, [x, 1.5 + h / 2, z], [0, x, 0], 1, true);
    } },
  },
};
