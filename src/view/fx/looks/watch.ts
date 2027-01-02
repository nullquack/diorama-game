/**
 * The Ballista: clean wood and steel, no element. What has to be read at a glance: amber bolts with a crimson tail that go where they point; with one branch a single lance that leaves rings in the air, with the other a fan of seven small ones.
 * The great act is a line of light right across the island, and with the signature the same line comes back. Everything here is straight: nobody else's shot is.
 */
import * as THREE from 'three';
import { solid, type Look } from '../looks';
import { col, len2, rnd } from '../common';
import type { Core } from '../core';
import { D } from '../decals';
import { act, AT, brush, dustAlong, memo, quake } from '../dolls';
import { P } from '../recipes';
import { RB } from '../ribbons';
import { lookQ, Q } from '../solids';
import { burst, clamp01, Flock, HOOP, out3, room, standing, tail, wet, WHITE } from '../towerkit';
import type { ViewCtx } from '../../types';

const AMBER = '#ffb03a', DEEP = '#e0561a', PALE = '#fff0b0', WINE = '#a3123a', INK = '#4a0a26';
const QUARREL = solid('wquarrel'), SPARK = { ...P.finespark, color: PALE, color2: AMBER }, CLANG = { ...P.star, color: PALE, color2: DEEP, form: [6, 0.2, 0.6, 0.03] as const }, AIR = { ...HOOP, color: '#ffffff', color2: AMBER, form: [1, 0.12, 0, 0] as const }, FLAKE = { ...P.foil, gravity: 1.2, life: [0.7, 1.5] as const };
/** how high over the ground the lance runs, and over how many units it comes down there from the bow */
const LOW = 1.05, DOWN = 6;
const mem = memo(() => ({ shots: new Flock(), /** where the long ones last struck: x, y, z, when */ hits: new Float32Array(4 * 8), n: 0 }));

/** What is left where a bolt ends: no fire, no light, a spray of splinters of light along its way. */
function struck(c: Core, x: number, y: number, z: number, big: boolean): void {
  if (wet(c, x, y, z, 0.5)) return; const q = room(c, 0.5); c.sprites.emit(CLANG, x, y + 0.15, z, 0, 1, 0, big ? 1.5 : 0.85); burst(c, SPARK, (big ? 7 : 3) * q, x, y + 0.1, z, big ? 6 : 4, 1, null, null, 1.5); c.puff(P.dust, big ? 2 : 1, x, y + 0.05, z, 0.9, 0.7, 0.05, 0.8, c.dust);
}

/** The lance itself: there in a tenth of a second, as broad as what it hits, and it dries out from behind. */
function lance(c: Core, v: ViewCtx, x: number, z: number, x2: number, z2: number, r: number, high: number, low: number): void {
  const L = len2(x2 - x, z2 - z) || 1, ux = (x2 - x) / L, uz = (z2 - z) / L, at = (u: number): void => { const d = u * L; AT.x = x + ux * d; AT.z = z + uz * d; const g = c.y(AT.x, AT.z) + LOW, a = clamp01(d / DOWN), b = clamp01((L - d) / DOWN); AT.y = g + high * (1 - a) * (1 - a) + low * (1 - b) * (1 - b); };
  const mx = (x + x2) / 2, mz = (z + z2) / 2; c.decals.add(D.LINE, mx, mz, r, col(AMBER), 1.1, { hz: L / 2, rot: Math.atan2(ux, uz), color2: col(PALE) }); dustAlong(c, x, z, x2, z2, 16, 5, 1.2);
  for (const u of [0.25, 0.6]) { at(u); c.flash(AT.x, AT.y + 1, AT.z, AMBER, 20, 11, 0.3); } quake(v, 0.4, mx, mz); c.overlay.lines(x + ux * 6, c.y(x, z) + 2, z + uz * 6, PALE, 0.55, 0.2);
  act(c, 0.62, (_k, t) => {
    const head = Math.min(1, t / 0.1), back = clamp01((t - 0.16) / 0.46) ** 1.6, thin = 1 - 0.55 * back; brush(c, at, 26, back, head, r * 0.98 * thin, WINE, 1, null, INK, 0.2); brush(c, at, 26, back, head, r * 0.66 * thin, AMBER, 1, '#ffffff', null, 0.55);
    c.ribbons.begin(RB.STREAK, r * 0.3 * thin, WHITE, 1, 1); for (let i = 0; i <= 20; i++) { const u = back + (head - back) * i / 20; at(u); c.ribbons.pt(AT.x, AT.y, AT.z, 1, Math.min(1, i / 5) * (i === 20 ? 0.5 : 1)); }
  });
  for (let d = 3; d < L; d += 3.2) c.later(d / L * 0.1, () => { at(d / L); c.sprites.emit(AIR, AT.x, AT.y, AT.z, ux, 0, uz, 2.3, null, null, 0, 1.2); burst(c, FLAKE, 2, AT.x, AT.y, AT.z, 1.6); });
}

export const look: Look = {
  shots: {
    pin: (c, p, t, v) => {
      const fan = standing(v, p.owner - 100)?.branch === 'b', k = (fan ? 0.72 : 1) * (p.crit ? 1.3 : 1); tail(c, t, 0, fan ? 0.11 : 0.15, 0.2 * k, col(fan ? WINE : DEEP), 0, 0.9); tail(c, t, 0, fan ? 0.07 : 0.1, 0.1 * k, col(p.crit ? PALE : AMBER), 1);
      lookQ(t.vx, t.vy, t.vz, t.seed * 6); const s = 0.95 * k; c.light.push(QUARREL, t.x, t.y, t.z, Q.x, Q.y, Q.z, Q.w, s, s, s, WHITE, col(AMBER), 1);
    },
    longshot: (c, p, t) => {
      mem(c).shots.see(c, p, t); const k = p.crit ? 1.25 : 1; tail(c, t, 0, 0.17, 0.36 * k, col(WINE), 0, 0.95, RB.STREAK, 5); tail(c, t, 0, 0.13, 0.21 * k, col(AMBER), 1, 1, RB.STREAK, 5); lookQ(t.vx, t.vy, t.vz, c.now * 20); c.light.push(QUARREL, t.x, t.y, t.z, Q.x, Q.y, Q.z, Q.w, 1.25 * k, 1.25 * k, 1.9 * k, WHITE, col(PALE), 1.6);
      if (Math.floor(t.age / 0.045) !== Math.floor((t.age - c.dt) / 0.045)) c.sprites.emit(AIR, t.x, t.y, t.z, t.vx, t.vy, t.vz, 1.15 * k); // it goes so fast that the air shows where
    },
  },
  each: (c) => mem(c).shots.gone(c, (f) => { // it is there and gone in a few pictures: the line it drew, from the bow to what it went through, stays a moment longer
    const M = mem(c), { x0, y0, z0 } = f, v = Math.hypot(f.vx, f.vz) || 1, ux = f.vx / v, uz = f.vz / v; let x = f.x + f.vx * 0.03, y = f.y + f.vy * 0.03, z = f.z + f.vz * 0.03, far = len2(x - x0, z - z0);
    for (let i = 0; i < 32; i += 4) { const dx = M.hits[i] - x0, dz = M.hits[i + 2] - z0, d = dx * ux + dz * uz; if (c.now - M.hits[i + 3] < 0.25 && d > far && Math.abs(dx * uz - dz * ux) < 1.5) { far = d; x = M.hits[i]; y = M.hits[i + 1]; z = M.hits[i + 2]; } }
    const line = (k: number): void => { const a = k * k * 0.9; for (const [w, cc, g] of [[0.34, WINE, 0], [0.19, AMBER, 1]] as const) { c.ribbons.begin(RB.STREAK, w * (1 - 0.7 * k), col(cc), 1, g); for (let i = 0; i <= 6; i++) { const u = a + (1 - a) * i / 6; c.ribbons.pt(x0 + (x - x0) * u, y0 + (y - y0) * u, z0 + (z - z0) * u, 1, i === 0 ? 0.1 : i === 6 ? 0.4 : 1); } } };
    line(0); act(c, 0.22, line); // at once: a picture without it, between the shot and its line, is seen as a blink
  }),
  lands: { pin: (c, e) => struck(c, e.x, e.y, e.z, false), longshot: (c, e) => { const M = mem(c); M.hits.set([e.x, e.y, e.z, c.now], M.n++ % 8 * 4); struck(c, e.x, e.y, e.z, true); } },
  wake: (c, e, v) => {
    const L = len2(e.x2 - e.x, e.z2 - e.z) || 1, ux = (e.x2 - e.x) / L, uz = (e.z2 - e.z) / L, w = standing(v, e.id), from = !!w && len2(w.x - e.x, w.z - e.z) < 2, hi = 2.9, back = e.t > 0.95; // the second time it starts at the far end and comes home
    act(c, e.t, (k) => { // two hairlines on the ground close in on the line, and run ahead of it
      const go = out3(k * 1.4), off = e.r * (2.2 - 1.2 * out3(k)), on = Math.min(1, k * 5) * (0.55 + 0.45 * k); for (const s of [-1, 1]) { c.ribbons.begin(RB.STREAK, 0.035 + 0.05 * k, col(AMBER), on, 1); for (let i = 0; i <= 16; i++) { const d = L * go * i / 16, x = e.x + ux * d - uz * off * s, z = e.z + uz * d + ux * off * s; c.ribbons.pt(x, c.y(x, z) + 0.1, z, 1, i > 14 ? 0.3 : 1); } }
      if (Math.random() < c.dt * 26) { const d = rnd(0, L * go), s = Math.random() < 0.5 ? -1 : 1, x = e.x + ux * d - uz * off * s, z = e.z + uz * d + ux * off * s; c.sprites.emit(P.ember, x, c.y(x, z) + 0.1, z, uz * s * 1.5, 0.8, -ux * s * 1.5, 1, col(PALE), col(AMBER), 0, 0.5); }
    });
    c.later(e.t, () => lance(c, v, e.x, e.z, e.x2, e.z2, e.r, from || !back ? hi : 0, from || !back ? 0 : hi));
  },
  solids: {
    wquarrel: { tris: 80, make(b) { // a heavy bolt: dark wood, a gold head with four edges, three crimson vanes
      const g = (r0: number, r1: number, l: number, n: number): THREE.BufferGeometry => new THREE.CylinderGeometry(r1, r0, l, n, 1, r0 < 0.1).rotateX(Math.PI / 2); b.add(g(0.05, 0.05, 1.0, 5), { color: '#5a3222', rough: 0.7 }, [0, 0, -0.35]).add(g(0.15, 0.002, 0.46, 4), { tint: 2, rough: 0.25, metal: 0.4, glow: 1 }, [0, 0, 0.36], [0, 0, 0], 1, true).add(g(0.02, 0.15, 0.1, 4), { color: '#b9783a', rough: 0.3, metal: 0.8 }, [0, 0, 0.09], [0, 0, 0], 1, true);
      for (let i = 0; i < 3; i++) { const a = i * 2.094; b.add(new THREE.BoxGeometry(0.02, 0.2, 0.36), { color: '#c42348', rough: 0.9 }, [Math.sin(a) * 0.13, Math.cos(a) * 0.13, -0.7], [0, 0, -a]); }
    } },
  },
};
