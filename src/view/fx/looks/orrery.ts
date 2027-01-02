/**
 * The Orrery: its moons go round over the road, and the road shows it. Under each one a small cold light runs along the ground, and a thin line says where it will come next. Whoever is touched loses a splinter of ice.
 * In the great act the moons stand on one line for a moment, and then the sky lets go of six comets: blue, with two tails, and where they come down a star of frost lies for a while.
 */
import * as THREE from 'three';
import { hasSig } from '@/content/towers';
import { moonsOf } from '@/sim/towers/orrery';
import { type Tower } from '@/sim/types';
import { solid, type Look } from '../looks';
import { col, len2, rnd } from '../common';
import type { Core } from '../core';
import { D } from '../decals';
import { act, bodyOf, BODY, memo, quake } from '../dolls';
import { P, T } from '../recipes';
import { RB } from '../ribbons';
import { lookQ, Q } from '../solids';
import { clamp01, FALL, Flock, h1, onLand, room, shade, some, standing, tail } from '../towerkit';
import type { ViewCtx } from '../../types';

const AZURE = '#4ab8ff', PALE = '#e8fcff', DEEP = '#2b3aa8', NIGHT = '#141a52';
const COMET = solid('ocomet'), STAR = { ...P.ice6, color: PALE, color2: AZURE }, GLEAM = { ...P.glint, color: PALE }, RIME = { ...P.rime, color: '#ffffff', color2: '#9fdcff' };
const comets = memo(() => new Flock()), struck = memo(() => new Map<number, number>());

/** A comet has come down: cold, six-pointed, and short. */
function fallen(c: Core, v: ViewCtx, x: number, z: number, r: number): void {
  const y = c.y(x, z), s0 = rnd(0, 1); c.decals.add(D.FROSTRING, x, z, r, col(AZURE), 0.6); c.decals.add(D.RING, x, z, r / 0.94, col(PALE), 0.36, { p: 1 }); c.sprites.emit(STAR, x, y + 0.9, z, 0, 0, 0, 5); c.sprites.emit(P.rays, x, y + 0.8, z, 0, 0, 0, 2.6, col(PALE)); c.toss(T.ice, 7, x, y + 0.3, z, 5.5, 5.5, col('#c6f2ff'), col(AZURE), 1.2); c.puff(RIME, 7, x, y + 0.6, z, 4.5, 3, 0.3, 1.4); c.wheel(P.mist, 6, x, z, 0.5, 0.2, r * 2.6, 0.4, 0, 1.3); c.flash(x, y + 1.2, z, AZURE, 16, r + 5, 0.26); quake(v, 0.2, x, z);
  act(c, 1.5, (_k, q) => { const on = Math.min(1, q * 9) * (1 - clamp01((q - 0.7) / 0.8)); for (let i = 0; i < 6; i++) { const a = s0 + i / 6 * 6.283, sx = Math.sin(a), sz = Math.cos(a), l = r * 0.8 * Math.min(1, q * 9); for (const [u0, u1, tw] of [[0.1, 1, 0], [0.55, 0.8, 0.55], [0.55, 0.8, -0.55]] as const) { const bx = x + sx * l * u0, bz = z + sz * l * u0, d = l * (u1 - u0), ex = bx + Math.sin(a + tw) * d, ez = bz + Math.cos(a + tw) * d; c.ribbons.begin(RB.STREAK, 0.09 * on, col(i % 2 ? PALE : AZURE), 1, 1); c.ribbons.pt(bx, c.y(bx, bz) + 0.08, bz); c.ribbons.pt(ex, c.y(ex, ez) + 0.08, ez, 1, 0.15); } } });
}

export const look: Look = {
  shots: { star: (c, p, t) => {
    comets(c).see(c, p, t); const r = 2.2; shade(c, t, r, col(AZURE), 0.45); tail(c, t, FALL, 0.2, 0.34, col(DEEP), 1, 0.85, RB.LIGHT, 5); tail(c, t, FALL, 0.15, 0.17, col(AZURE), 1, 1, RB.STREAK, 4); tail(c, t, FALL, 0.1, 0.09, col(PALE), 1, 1, RB.STREAK, 3);
    lookQ(t.vx, t.vy, t.vz, t.age * 12); c.light.push(COMET, t.x, t.y, t.z, Q.x, Q.y, Q.z, Q.w, 1, 1, 1, col('#bfeeff'), col(AZURE), 1); for (let i = some(c, 26); i > 0; i--) c.sprites.emit(i % 2 ? GLEAM : RIME, t.x + rnd(-0.2, 0.2), t.y + 0.3, t.z + rnd(-0.2, 0.2), rnd(-0.6, 0.6), 0.5, rnd(-0.6, 0.6), 1);
  } },
  each: (c, v, x) => {
    comets(c).gone(c, (f) => { if (f.owner >= 100) fallen(c, v, f.x + f.vx * 0.02, f.z + f.vz * 0.02, 2.2); }); const t = x as Tower; if (t.disabledT > 0) return; const time = v.state.time - (1 - v.alpha) / 30, O = moonsOf(t, time), wave = v.state.phase === 'wave', big = t.branch === 'a' ? 1.35 : t.branch === 'b' ? 0.8 : 1, hit = struck(c), was = hit.get(t.id), blow = was !== undefined && was !== t.shotT && v.state.time - t.shotT < 0.2; hit.set(t.id, t.shotT);
    { const n = 44; c.ribbons.begin(RB.STREAK, 0.03, col(AZURE), wave ? 0.5 : 0.28, 0); for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, px = t.x + Math.sin(a) * O.r, pz = t.z + Math.cos(a) * O.r; c.ribbons.pt(px, c.y(px, pz) + 0.07, pz, c.ground.edge(px, pz) > 0 && (i % 2 || n < 0) ? 1 : 0.15); } } // where they go
    const m = O.n + (O.inner ? 1 : 0), L = t.branch === 'a' ? 1.1 : Math.min(0.62, 4 / O.n); for (let i = 0; i < m; i++) {
      const R = i < O.n ? O.r : O.inner, a = O.a + (i < O.n ? i / O.n * 6.2832 : 0), sx = t.x + Math.sin(a) * R, sz = t.z + Math.cos(a) * R; if (c.ground.edge(sx, sz) > 0) c.decals.push(D.POOL, sx, c.y(sx, sz), sz, 0.78 * big, 0.78 * big, 0, col('#9fe4ff'), 0.85, 0, c.now % 60, h1(i), undefined, 0.5);
      for (const [w, cc, q] of [[0.17, AZURE, 1], [0.07, PALE, 0.6]] as const) { c.ribbons.begin(RB.STREAK, w * big * (wave ? 1 : 0.6), col(cc), 0.9, cc === PALE ? 1 : 0.5); for (let j = 0; j <= 5; j++) { const b = a - L * q * (1 - j / 5), px = t.x + Math.sin(b) * R, pz = t.z + Math.cos(b) * R; c.ribbons.pt(px, c.y(px, pz) + 0.09, pz, c.ground.edge(px, pz) > 0 ? 0.25 + 0.75 * j / 5 : 0, 0.05 + 0.95 * j / 5); } }
      if (!blow) continue; let n = 0; for (const e of v.state.enemies) { if (e.hp <= 0 || n > 2 || v.state.time - e.hitT > 0.15 || len2(e.x - sx, e.z - sz) > 1.5 * big) continue; n++; bodyOf(c, v, e); const y = BODY.y + 0.5 * BODY.s, k = 0.6 + 0.4 * room(c, 0.4), tx = Math.cos(a), tz = -Math.sin(a); c.sprites.emit(STAR, BODY.x, y, BODY.z, tx, 0.2, tz, (t.branch === 'a' ? 3.4 : 1.9) * k); c.toss(T.ice, t.branch === 'a' ? 4 : 2, BODY.x, y, BODY.z, 3, 3.4, col('#c6f2ff'), col(AZURE), t.branch === 'a' ? 1 : 0.7); for (let j = c.sprites.count(t.branch === 'a' ? 5 : 2); j > 0; j--) c.sprites.emit(P.cold, BODY.x, y, BODY.z, tx * 9 + rnd(-3, 3), rnd(1, 4), tz * 9 + rnd(-3, 3), 1.4); if (t.branch === 'a') { c.decals.add(D.RING, BODY.x, BODY.z, 1.7, col(PALE), 0.3, { p: 1 }); quake(v, 0.07, BODY.x, BODY.z); } }
    }
  },
  wake: (c, e, v) => { // all of them on one line; and then it lets go
    const t = standing(v, e.id), y = c.y(e.x, e.z), fast = !!t && hasSig(t.craft), O = t ? moonsOf(t, v.state.time) : { a: 0, n: 3, r: 5, inner: 0 }, n = 9, D0 = e.r * 0.9; c.overlay.tone(e.x, y, e.z, NIGHT, 0.46, e.t + 1.6, e.r * 0.55);
    act(c, e.t + 0.35, (_k, q) => { const k = clamp01(q / e.t), fade = 1 - clamp01((q - e.t) / 0.35), hd = k * k * (3 - 2 * k); for (const s of [1, -1]) { c.ribbons.begin(RB.STREAK, 0.09 * fade, col(s > 0 ? PALE : AZURE), 1, 1); for (let i = 0; i <= 10; i++) { const d = D0 * hd * i / 10, px = e.x + Math.sin(O.a) * d * s, pz = e.z + Math.cos(O.a) * d * s; c.ribbons.pt(px, c.y(px, pz) + 0.12, pz, 1, 1 - 0.8 * i / 10); } for (let i = 1; i <= n / 2; i++) { const d = D0 * i / (n / 2), px = e.x + Math.sin(O.a) * d * s, pz = e.z + Math.cos(O.a) * d * s; if (hd * D0 < d || !onLand(c, px, pz) || Math.random() > c.dt * 9) continue; c.sprites.emit(GLEAM, px, c.y(px, pz) + 0.3, pz, 0, 1.6, 0, 1.5); } } });
    c.later(e.t, () => { c.sprites.emit(STAR, e.x, y + 4.4, e.z, 0, 0, 0, 7, null, null, 0, 1.3); c.sprites.emit(P.rays, e.x, y + 4.4, e.z, 0, 0, 0, 4, col(PALE)); c.decals.add(D.RING, e.x, e.z, O.r / 0.94, col(AZURE), 0.45, { p: 1 }); if (fast) for (let i = 0; i < 4; i++) c.decals.add(D.RING, e.x, e.z, O.r * 1.05, col(PALE), 0.5, { p: 1, delay: 0.4 + i * 0.8, alpha: 0.5 }); });
  },
  solids: { ocomet: { tris: 40, make(b) { // a lump of ice with its point in front and six splinters that stand out backwards
    b.add(new THREE.OctahedronGeometry(0.34), { tint: 1, rough: 0.1, glow: 1 }, [0, 0, 0], [0, 0, 0.4], [0.8, 0.8, 1.35], true); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; b.add(new THREE.ConeGeometry(0.1, 0.62, 3, 1, true).rotateX(-Math.PI / 2), { tint: 2, rough: 0.1, glow: 1 }, [Math.cos(a) * 0.22, Math.sin(a) * 0.22, -0.3], [Math.sin(a) * 0.5, -Math.cos(a) * 0.5, 0], 1, true); }
  } } },
};
