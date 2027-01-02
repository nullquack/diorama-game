/**
 * The Gnome Mine: gold, and only gold. Coins that the Snatchers fetch come home as streaks of light.
 * The Motherlode is a lump as large as a cart: the largest monster gets a ring of gold round its feet, the lump turns over high in the air with its shadow under it, and where it lands the ground breaks and it rains coins.
 */
import * as THREE from 'three';
import { EF, type Enemy, type Tower } from '@/sim/types';
import { solid, type Look } from '../looks';
import { col, len2, rnd } from '../common';
import type { Core } from '../core';
import { D } from '../decals';
import { act, bodyOf, BODY, quake } from '../dolls';
import { BRASS, groundWave, P, PEST, T } from '../recipes';
import { RB } from '../ribbons';
import { Q } from '../solids';
import { clamp01, h1, INK, out3, pop, shade, some, tail, tumble, wet } from '../towerkit';
import type { ViewCtx } from '../../types';

const GOLD = '#ffc22e', DEEP = '#e8821a', PALE = '#fff2b0', LUMP = solid('mnugget', true), SIZE = 1.05;
const CHUNK = { ...T.pebble, size: [0.16, 0.34] as const }, THUD = { ...P.thud, color: PALE, color2: DEEP, form: [11, 0.5, 0.3, 0.04] as const }, COINS = new Set<string>(['coin', 'bigcoin', 'silver']);

/** whoever the gnomes mean: the largest near the place they have named */
function meant(v: ViewCtx, x: number, z: number): Enemy | undefined { let b: Enemy | undefined, bs = -1e9; for (const e of v.state.enemies) { if (e.hp <= 0 || e.flags & (EF.INSIDE | EF.BURROWED)) continue; const s = PEST[e.type].size * e.scale - 6 * len2(e.x - x, e.z - z); if (s > bs) { bs = s; b = e; } } return b && len2(b.x - x, b.z - z) < 1.5 ? b : undefined; }

export const look: Look = {
  each: (c, v, x) => { // coins on their way to the nets
    const t = x as Tower; if (t.branch !== 'b' || t.disabledT > 0) return; const y1 = c.y(t.x, t.z); let n = 0; for (const p of v.state.pickups) {
      if (p.to >= 0 || !COINS.has(p.kind) || v.state.time - p.bornT < 0.7) continue; const dx = t.x - p.x, dz = t.z - p.z, d = len2(dx, dz); if (d > t.range || d < 0.3 || ++n > 14) continue; const sx = dx / d, sz = dz / d, L = Math.min(2.4, (v.state.time - p.bornT - 0.7) * 9), y = c.y(p.x, p.z) + 0.45; if (L < 0.2) continue;
      c.ribbons.begin(RB.STREAK, 0.16, col(p.kind === 'silver' ? '#dfe8ff' : GOLD), 1, 1); for (let i = 0; i <= 5; i++) { const u = i / 5, q = L * (1 - u), w = Math.sin(u * 5 + c.now * 14 + p.id) * 0.12 * (1 - u); c.ribbons.pt(p.x - sx * q + sz * w, y, p.z - sz * q - sx * w, 1, 0.06 + 0.94 * u); } if (some(c, 7)) c.sprites.emit(P.glint, p.x, y, p.z, 0, 0.4, 0, 0.8, col(PALE)); if (d < 1.1) c.sprites.emit(P.firefly, t.x, y1 + 1, t.z, rnd(-0.6, 0.6), 1.4, rnd(-0.6, 0.6), 1);
    } },
  wake: (c, e, v) => { // something large comes up, and somebody is being looked at
    const m = meant(v, e.x2, e.z2), y = c.y(e.x, e.z), id = m?.id; let x = e.x2, z = e.z2, s = 1; c.overlay.tone(e.x, y, e.z, '#3a1a08', 0.26, e.t, 7); c.decals.add(D.CRACK, e.x, e.z, 2, col(DEEP), e.t + 0.6, { alpha: 0.9 }); for (let i = 0; i < 3; i++) c.later(e.t * i / 3, () => { c.wheel(P.skirt, 5, e.x, e.z, 1.1, 0.15, 3, 0.5, 0, 0.9, c.dust); c.puff(P.foil, 5, e.x, y + 1, e.z, 1.6, 4, 0.4, 1.2); quake(v, 0.07 + 0.04 * i, e.x, e.z); });
    act(c, e.t + 0.9, (_k, q) => { const o = id === undefined ? undefined : v.state.enemies.find((w) => w.id === id); if (o && o.hp > 0) { bodyOf(c, v, o); x = BODY.x; z = BODY.z; s = BODY.s; } const k = clamp01(q / e.t), r = (1.1 + 0.55 * Math.min(2.4, s)) * (1 + 1.1 * (1 - out3(k))), out = 1 - clamp01((q - e.t - 0.8) / 0.1), g = c.y(x, z), N = 6; // brackets of gold close round him and go with him
      for (let i = 0; i < N; i++) { const a = i / N * 6.283 + q * 1.5; c.ribbons.begin(RB.STREAK, 0.2 * out * clamp01(k * 5), col(i % 2 ? GOLD : PALE), 1, 1); for (let j = 0; j <= 4; j++) { const b = a + 0.62 * j / 4, px = x + Math.sin(b) * r, pz = z + Math.cos(b) * r; c.ribbons.pt(px, Math.max(g, c.y(px, pz)) + 0.1, pz, 1, Math.sin((0.12 + 0.76 * j / 4) * Math.PI)); } }
      if (q > e.t * 0.35) { const f = pop((q - e.t * 0.35) / 0.2, 0.5) * out, h = g + 1.5 + 1.1 * s + 0.12 * Math.sin(q * 10); for (const [w, cc, o2] of [[0.34, DEEP, 0], [0.18, PALE, 0.06]] as const) { c.ribbons.begin(RB.STREAK, w * f, col(cc), 1, 1); c.ribbons.pt(x, h + 0.75 - o2, z, 1, 1); c.ribbons.pt(x, h + 0.35, z, 1, 0.8); c.ribbons.pt(x, h + o2, z, 1, 0.05); } } });
    c.later(e.t, () => { c.sprites.emit(THUD, e.x, y + 4.4, e.z, 0, 0, 0, 2.4); c.puff(P.foil, 10, e.x, y + 4.2, e.z, 3, 2.5, 0.4, 1.2); });
  },
  shots: { nugget: (c, p, t) => {
    const k = SIZE * pop(t.age / 0.12, 0.3); shade(c, t, 1.9, INK, 0.9); tail(c, t, 16, 0.3, 0.62, col(DEEP), 1, 0.95, RB.LIGHT, 6); tail(c, t, 16, 0.2, 0.28, col(PALE), 1, 1, RB.STREAK, 6); tumble(t.seed, t.age * 7.5); c.rich.push(LUMP, t.x, t.y, t.z, Q.x, Q.y, Q.z, Q.w, k, k, k, col(GOLD), col(PALE), 0.5); void p;
    for (let i = some(c, 34); i > 0; i--) c.sprites.emit(i % 3 ? P.foil : P.glint, t.x + rnd(-0.4, 0.4), t.y + rnd(-0.4, 0.4), t.z + rnd(-0.4, 0.4), t.vx * 0.15, rnd(-0.5, 1), t.vz * 0.15, 1.15);
  } },
  lands: { nugget: (c, e, v) => {
    const { x, z } = e, g = c.y(x, z), y = Math.max(g, e.y), r = e.r || 1.8, air = y > g + 1; if (wet(c, x, e.y, z, 2)) return; if (!air) { c.decals.add(D.CRACK, x, z, r, c.dustDark, 2.4); c.decals.add(D.CRACK, x, z, r * 0.6, col(DEEP), 1.3, { alpha: 0.9 }); groundWave(c, x, z, r, c.dust, 0.9); }
    c.decals.add(D.RING, x, z, r / 0.94, col(GOLD), 0.36, { p: 1 }); c.decals.add(D.BURST, x, z, r * 1.5, col(PALE), 0.4, { p: 1 }); c.sprites.emit(THUD, x, y + 0.7, z, 0, 0, 0, 4); c.sprites.emit(P.rays, x, y + 0.9, z, 0, 0, 0, 2.2, col(PALE)); c.toss(T.coin, 15, x, y + 0.5, z, 4.2, 9, col(BRASS), col(BRASS), 1.5); c.toss(CHUNK, 7, x, y + 0.4, z, 5, 6.5, col(GOLD), col(DEEP), 1.2); c.puff(P.foil, 14, x, y + 0.6, z, 4, 5, 0.3, 1.3); c.flash(x, y + 1.2, z, GOLD, 22, r + 6, 0.4); quake(v, 0.42, x, z);
    act(c, 0.5, (_k, t) => { if (t > 0.5) return; tumble(3, 0.4 + t * 2); const s = SIZE * (1 - clamp01((t - 0.24) / 0.26) ** 2), q = clamp01(t / 0.07); c.rich.push(LUMP, x, y + 0.35 * s + 0.5 * Math.sin(Math.min(1, t / 0.3) * Math.PI), z, Q.x, Q.y, Q.z, Q.w, s * (1.35 - 0.35 * q), s * (0.6 + 0.4 * q), s * (1.35 - 0.35 * q), col(GOLD), col(PALE), 0.5); });
  } },
  solids: { mnugget: { tris: 150, make(b) { // a lump: cut facets, and a few that have been polished
    const g = new THREE.IcosahedronGeometry(0.62, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.8 + 0.38 * h1(Math.round(x * 9) * 3 + Math.round(y * 9) * 7 + Math.round(z * 9) * 13); p.setXYZ(i, x * k * 1.15, y * k * 0.85, z * k); } b.add(g, { tint: 1, rough: 0.2, metal: 0.4 }, [0, 0, 0], [0, 0, 0], 1, true); for (const [x, y, z, s] of [[0.42, 0.26, 0.2, 0.26], [-0.34, 0.3, 0.3, 0.22], [0.05, -0.34, -0.36, 0.28]] as const) b.add(new THREE.OctahedronGeometry(s, 0), { tint: 2, rough: 0.15, glow: 0.6 }, [x, y, z], [x * 4, z * 5, y * 3], 1, true);
  } } },
};
