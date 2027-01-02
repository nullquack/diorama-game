/**
 * The Frost Spire: teal white with indigo in its depth, never the Hearth's clear blue. It shoots at nobody either: its cold goes out over the ground as cut facets, six-sided, and what is frozen stands in crystals.
 * Awake it snows inside the whole range, and the ground there is white. In the great act everything freezes solid and a crown of ice as high as a house stands round the spire.
 */
import * as THREE from 'three';
import { TOP_LEVEL, type Tower } from '@/sim/types';
import { solid, type Ev, type Look } from '../looks';
import { col, rnd } from '../common';
import type { Core } from '../core';
import { D } from '../decals';
import { act, gather, quake } from '../dolls';
import { P, T } from '../recipes';
import { mulQ, Q, yawQ } from '../solids';
import { M } from '../sprites';
import { clamp01, h1, onLand, pop, room, some } from '../towerkit';
import type { ViewCtx } from '../../types';
import { FL } from '../atlas';

const ICE = '#3fd2da', PALE = '#eefffa', MIST = '#a4f0f4', INDIGO = '#2b3aa8', NIGHT = '#141c5c';
const SPIRE = solid('gspire'), RIME = { ...P.rime, color: '#ffffff', color2: MIST }, FOG = { ...P.mist, color: PALE, color2: '#7fd6dc' }, STAR = { ...P.ice6, color: PALE, color2: ICE };
/** snow that takes its time */
const SNOW = { mode: M.SPRITE, frames: [FL.SNOW, FL.DOT, FL.FLAKE, FL.DOT], life: [2.6, 3.6] as const, size: [0.09, 0.19] as const, turb: 0.35, wind: 0.5, spin: 1.2, color: '#ffffff', color2: MIST, glow: 0.95 };
/** how far it reaches, asleep: a ring smaller than this is the splinters of somebody who burst */
const SMALL = 3;

/** a crystal with its foot in the ground */
function crystal(c: Core, x: number, z: number, yaw: number, lean: number, s: number, tall: number): void { if (s < 0.03 || !onLand(c, x, z)) return; yawQ(yaw); const qy = Q.y, qw = Q.w; mulQ(0, qy, 0, qw, Math.sin(lean / 2), 0, 0, Math.cos(lean / 2)); c.light.push(SPIRE, x, c.y(x, z) - 0.06, z, Q.x, Q.y, Q.z, Q.w, s, s * tall, s, col(MIST), col(INDIGO), 1); }

/** its breath: one ring of facets, out to where it reaches */
function breath(c: Core, x: number, z: number, r: number, hard: boolean): void {
  const y = c.y(x, z), q = room(c, 0.7); if (r < SMALL) { // somebody has burst
    c.decals.add(D.FROSTRING, x, z, r, col(MIST), 0.5); c.sprites.emit(STAR, x, y + 0.6, z, 0, 0, 0, 2.6); c.toss(T.ice, 8 * q, x, y + 0.5, z, 5.5, 4.5, col(MIST), col(ICE), 1.2); c.puff(RIME, 5, x, y + 0.5, z, 4, 2.4, 0.2, 1.2); c.decals.add(D.BURST, x, z, r * 1.3, col(PALE), 0.3, { p: 1 }); return; }
  c.decals.add(D.FROSTRING, x, z, r, col(ICE), 0.8, { alpha: 0.9 }); c.decals.add(D.RING, x, z, r * 1.05, col(hard ? PALE : ICE), hard ? 0.5 : 0.7, { p: 1, alpha: hard ? 1 : 0.7 }); if (hard) c.decals.add(D.RING, x, z, r * 0.8, col(INDIGO), 0.5, { p: 1, delay: 0.07 });
  c.wheel(FOG, (2 + r * 0.7) * q, x, z, 1.1, 0.12, r * 2.1, 0.1, 0.6, 0.55 + r * 0.02); c.wheel(RIME, (4 + r) * q, x, z, 0.9, 0.5, r * 1.6, 1.5, 1.2, 1.15); c.flash(x, y + 1.6, z, MIST, hard ? 10 : 4, r + 2, 0.35);
}

/** Midwinter: the air goes quiet, and then everything is ice. */
function winter(c: Core, v: ViewCtx, x: number, z: number, r: number, t0: number): void {
  const y = c.y(x, z), HOLD = 2.5, n = 14; gather(c, x, y + 3.4, z, r * 0.75, PALE, 14, t0); c.overlay.tone(x, y, z, NIGHT, 0.3, t0 + 0.1, r); for (let i = 0; i < 3; i++) c.wheel(RIME, 7, x, z, r * (0.9 - i * 0.2), 1.6, -r * 1.1, 1.2, 2, 1.4, null, null, i * 0.1);
  c.later(t0, () => {
    breath(c, x, z, r, true); c.decals.add(D.BURST, x, z, r * 1.05, col(PALE), 0.45, { p: 1 }); c.sprites.emit(STAR, x, y + 2.6, z, 0, 0, 0, 7, null, null, 0, 1.5); c.sprites.emit(P.rays, x, y + 2.6, z, 0, 0, 0, 5, col(PALE)); c.flash(x, y + 4, z, PALE, 30, r + 7, 0.6); quake(v, 0.45, x, z); c.wheel(FOG, 12, x, z, 1.5, 0.2, r * 2.5, 0.2, 0.8, 1.1);
    act(c, HOLD + 0.55, (_k, t) => { // a crown of ice; it lets go when they do
      const off = clamp01((t - HOLD) / 0.5); for (let i = 0; i < n; i++) { const ring = i % 2, a = i / n * 6.283 + 0.3 * h1(i), d = r * (ring ? 0.44 : 0.72) * (0.92 + 0.14 * h1(i * 3)), at = d / r * 0.3, s = (ring ? 1.7 : 1.25) * (0.8 + 0.4 * h1(i * 7)) * pop((t - at) / 0.16, 0.5) * (1 - off * off); crystal(c, x + Math.sin(a) * d, z + Math.cos(a) * d, a, 0.3, s, 1.5); }
      if (off > 0 && Math.random() < c.dt * 40) { const a = rnd(0, 6.28), d = r * rnd(0.4, 0.75), px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d; if (onLand(c, px, pz)) c.toss(T.ice, 2, px, c.y(px, pz) + 1, pz, 2, 2.4, col(MIST), col(ICE), 1.1); }
    });
  });
}

const pulse = (c: Core, e: Ev<'pulse'>, v: ViewCtx): void => breath(c, e.x, e.z, e.r, v.state.towers.find((t) => t.id === e.tower)?.branch === 'a');
export const look: Look & { /** see needs: vfx.ts asks for it as soon as it knows the word */ pulse?: typeof pulse } = {
  pulse,
  zones: {
    frost: (c, z, _k) => {
      const on = clamp01(z.t / 0.14) * clamp01((z.dur - z.t) / (z.dur > 2 ? 1.4 : 0.35)), y = c.y(z.x, z.z); c.decals.push(D.FROST, z.x, y, z.z, z.r, z.r, 0, col(ICE), 0.86 * on, Math.min(0.5, 0.07 + z.t), z.t, h1(z.id));
      const n = Math.min(16, Math.round(4 + z.r * 1.2)); for (let i = 0; i < n; i++) { const a = h1(z.id * 3 + i) * 6.283, d = Math.sqrt(0.06 + 0.9 * h1(z.id * 7 + i * 1.7)) * z.r * 0.92, s = (0.42 + 0.42 * h1(i * 5 + z.id)) * pop((z.t - d / z.r * 0.25) / 0.16, 0.5) * on; crystal(c, z.x + Math.sin(a) * d, z.z + Math.cos(a) * d, a * 3, 0.25 * h1(i), s, 0.8 + 0.5 * h1(i + 9)); }
      for (let i = some(c, 0.5 + z.r * 0.5); i > 0; i--) { const a = rnd(0, 6.283), d = z.r * Math.sqrt(Math.random()), px = z.x + Math.sin(a) * d, pz = z.z + Math.cos(a) * d; if (onLand(c, px, pz)) c.sprites.emit(i % 3 ? P.glint : FOG, px, c.y(px, pz) + 0.15, pz, 0, 0.15, 0, i % 3 ? 0.9 : 0.5, col(PALE)); }
    },
  },
  each: (c, _v, x) => {
    const t = x as Tower; if (t.level < TOP_LEVEL || t.disabledT > 0) return; const r = t.range; c.decals.push(D.FROST, t.x, c.y(t.x, t.z), t.z, r, r, 0, col(PALE), 0.3, 0.3, c.now % 60, h1(t.id)); // its own winter
    for (let i = some(c, 3 + r * 1.5); i > 0; i--) { const a = rnd(0, 6.283), d = r * Math.sqrt(Math.random()), px = t.x + Math.sin(a) * d, pz = t.z + Math.cos(a) * d; if (onLand(c, px, pz)) c.sprites.emit(SNOW, px, c.y(px, pz) + rnd(3.6, 5.2), pz, 0, -1.35, 0, 1); }
  },
  wake: (c, e, v) => winter(c, v, e.x, e.z, e.r, e.t),
  solids: {
    gspire: { tris: 90, make(b) { // three cut crystals on one foot, indigo below and light at the tips
      for (const [x, z, h, r, lx, lz] of [[0, 0, 1.5, 0.3, 0.04, 0.05], [0.3, 0.1, 0.85, 0.2, 0.12, -0.45], [-0.22, 0.2, 0.68, 0.18, 0.5, 0.36]] as const) b.add(new THREE.CylinderGeometry(r, r * 0.72, h * 0.34, 5, 1, true).translate(0, h * 0.17, 0), { tint: 2, rough: 0.12 }, [x, 0, z], [lx, 0.5, lz], 1, true).add(new THREE.CylinderGeometry(r * 0.66, r, h * 0.36, 5, 1, true).translate(0, h * 0.52, 0), { tint: 1, rough: 0.08 }, [x, 0, z], [lx, 0.5, lz], 1, true).add(new THREE.ConeGeometry(r * 0.66, h * 0.3, 5, 1, true).translate(0, h * 0.85, 0), { color: PALE, rough: 0.05, glow: 1 }, [x, 0, z], [lx, 0.5, lz], 1, true);
    } },
  },
};
