/**
 * The Falcon Loft: real birds. They leave the perch with two beats, fold their wings and are an arrow; a dry slap, feathers in the air, and then they fly home again at their leisure, which is only a picture.
 * Brown and cream to begin with, two large white ones with one branch, four quick ones with tips of aether with the other. In the great act the queen sweeps the whole sky, and with the signature her mate comes from the other side.
 */
import * as THREE from 'three';
import { inGold } from '@/content/towers';
import { solid, type Look } from '../looks';
import { FL } from '../atlas';
import { col, len3, rnd } from '../common';
import type { Core } from '../core';
import { D } from '../decals';
import { act, AT, brush, memo, quake } from '../dolls';
import { groundWave, P, PLAYER } from '../recipes';
import { RB } from '../ribbons';
import { lookQ, mulQ, Q } from '../solids';
import { G, M } from '../sprites';
import { burst, clamp01, Flock, HOOP, out3, room, standing, tail } from '../towerkit';
import type { ViewCtx } from '../../types';

const BODY = solid('fbird'), WING = solid('fwing');
const CREAM = col('#fff6e4'), SNOW = col('#ffffff'), BROWN = col('#a0683e'), DARKER = col('#4a2c20'), GOLD = col('#ffc43a'), AETHER = col('#3fe6d8'), SKY = '#8ff0e4', SLATE = '#31406e';
/** down that takes its time to come down */
const DOWNY = { mode: M.CARD, frames: [FL.DOWN, FL.WILLOW], life: [1.1, 2] as const, size: [0.2, 0.34] as const, drag: 2.6, gravity: 1.5, wind: 0.5, turb: 0.5, spin: 3, ground: G.LIE, color: '#ffffff', color2: '#cfd6e6' }, SLAP = { ...P.slash, color: '#ffffff', color2: SKY, life: [0.2, 0.24] as const }, DRY = { ...P.thud, color: '#ffffff', color2: '#9fb4d8', form: [5, 0.34, 0.5, 0.03] as const };
const mem = memo(() => ({ birds: new Flock() }));
const QB = { x: 0, y: 0, z: 0, w: 1 };

/** A bird on its way along d. up: how high the wings stand just now, back: how far they are folded. */
function bird(c: Core, x: number, y: number, z: number, dx: number, dy: number, dz: number, roll: number, s: number, up: number, back: number, c1: THREE.Color, c2: THREE.Color): void {
  lookQ(dx, dy, dz, roll); QB.x = Q.x; QB.y = Q.y; QB.z = Q.z; QB.w = Q.w; c.light.push(BODY, x, y, z, Q.x, Q.y, Q.z, Q.w, s, s, s, c1, c2, 1);
  for (const side of [0, Math.PI]) { const f = (side ? side - up : up) / 2; mulQ(QB.x, QB.y, QB.z, QB.w, 0, 0, Math.sin(f), Math.cos(f)); const b = back / 2; mulQ(Q.x, Q.y, Q.z, Q.w, 0, Math.sin(b), 0, Math.cos(b)); c.light.push(WING, x, y, z, Q.x, Q.y, Q.z, Q.w, s, s, s, c1, c2, 1); }
}
const coat = (v: ViewCtx, id: number): [THREE.Color, THREE.Color, number] => { const t = standing(v, id); return t?.branch === 'a' ? [SNOW, GOLD, 1.12] : t?.branch === 'b' ? [CREAM, AETHER, 0.74] : [(t?.level ?? 1) > 2 ? CREAM : BROWN, DARKER, 0.82]; };

/** It has struck: a slap, and it turns for home. */
function struck(c: Core, v: ViewCtx, id: number, x: number, y: number, z: number, vx: number, vy: number, vz: number): void {
  const [c1, c2, s] = coat(v, id), q = room(c, 0.7), l = len3(vx, vy, vz) || 1, big = s > 1; c.sprites.emit(SLAP, x, y, z, vx / l, vy / l, vz / l, (big ? 1.9 : 1.25)); c.sprites.emit(DRY, x, y, z, vx, vy, vz, big ? 2 : 1.3); burst(c, DOWNY, (big ? 6 : 3) * q, x, y, z, 2.6, 1, c1 === BROWN ? col('#e6cba4') : null, c1 === BROWN ? BROWN : null, 0.8);
  const w = standing(v, id); if (!w) return; const hx = w.x, hz = w.z, hy = c.y(hx, hz) + 2.6, dur = 0.75 + Math.hypot(hx - x, hz - z) * 0.035, ox = x + vx / l * 2.4, oz = z + vz / l * 2.4, oy = y + 2.6; let px = x, py = y, pz = z;
  act(c, dur, (k) => { const u = k * k * (3 - 2 * k), a = (1 - u) ** 2, b = 2 * u * (1 - u), e = u * u, nx = x * a + ox * b + hx * e, ny = y * a + oy * b + hy * e + 0.6 * Math.sin(k * Math.PI), nz = z * a + oz * b + hz * e, dx = nx - px, dy = ny - py, dz = nz - pz; if (c.dt > 0 && len3(dx, dy, dz) > 1e-4) bird(c, nx, ny, nz, dx, dy, dz, 0.35 * Math.sin(k * 5), s * (k > 0.9 ? 1 - (k - 0.9) * 6 : 1), 0.15 + 0.62 * Math.sin(c.now * 17 + id), 0.12, c1, c2); px = nx; py = ny; pz = nz; });
}

const HIGH = 6.2, SWEEP = 0.72;
/** The Sky Queen. Nobody flies: she drops on one. */
function queen(c: Core, v: ViewCtx, id: number, x: number, z: number, r: number, t0: number, mate: boolean): void {
  const w = standing(v, id), hx = w?.x ?? x, hz = w?.z ?? z, y0 = c.y(hx, hz), side = mate ? -1 : 1, a0 = mate ? 0.6 : 3.7, own = w && inGold(w.craft) && w.by >= 0 ? col(PLAYER[(v.state.heroes[w.by]?.color ?? 0) % 4]) : null, S = mate ? 1.9 : 2.3, c1 = mate ? CREAM : SNOW, c2 = mate ? AETHER : own ?? GOLD, dive = r < 2, done = { v: false };
  if (dive) {
    const g = c.y(x, z), P0 = (t: number): void => { const k = t / t0; if (t < t0) { const u = clamp01(k / 0.58), q = clamp01((k - 0.5) / 0.5) ** 2.2, mx = hx + (x - hx) * 0.55 * u - side * 2 * Math.sin(u * 3.1), mz = hz + (z - hz) * 0.55 * u; AT.x = mx + (x - mx) * q; AT.z = mz + (z - mz) * q; AT.y = (y0 + 3 + 9 * Math.sin(u * 1.57)) * (1 - q) + (g + 0.6) * q; } else { const e = clamp01((t - t0) / 0.8), u = e * e * (3 - 2 * e); AT.x = x + (hx - x) * u; AT.z = z + (hz - z) * u; AT.y = g + 0.6 + 7 * Math.sin(u * Math.PI) * (1 - u * 0.4) + (y0 + 3 - g) * u; } };
    act(c, t0 + 0.8, (_k, t) => {
      c.decals.push(D.SHADOW, x, g, z, 2.1, 2.1, 0, col('#ffffff'), t < t0 ? 0.4 + 0.5 * t / t0 : 0, Math.min(1, t / t0), t, 0.4); P0(t - 0.02); const ax = AT.x, ay = AT.y, az = AT.z; P0(t); bird(c, AT.x, AT.y, AT.z, AT.x - ax, AT.y - ay, AT.z - az, 0, S, t < t0 * 0.5 || t > t0 ? 0.2 + 0.5 * Math.sin(t * 20) : 0.05, t < t0 * 0.5 || t > t0 ? 0.1 : 0.85, c1, c2);
      const b = Math.min(t, t0 + 0.12); brush(c, P0, 14, Math.max(0, b - 0.26), b, 0.75 * (t > t0 ? 1 - clamp01((t - t0) / 0.3) : 1), SKY, t > t0 + 0.28 ? 0 : 1, '#ffffff', SLATE);
      if (!done.v && t >= t0) { done.v = true; groundWave(c, x, z, 2.6, c.dust, 1); c.decals.add(D.CRACK, x, z, 2.4, c.dustDark, 2.4); c.decals.add(D.BURST, x, z, 3.6, SNOW, 0.35, { p: 1 }); c.sprites.emit(DRY, x, g + 0.7, z, 0, 1, 0, 4.4); c.sprites.emit(P.rays, x, g + 0.8, z, 0, 1, 0, 3, SNOW); burst(c, DOWNY, 14, x, g + 0.9, z, 5, 1.4, null, null, 2); c.flash(x, g + 2, z, '#eafff6', 14, 8, 0.25); quake(v, 0.45, x, z); }
    }); return;
  }
  const R = Math.min(r * 0.7, 9.5), way = (t: number): void => { const k = clamp01(t / t0), s = clamp01((t - t0) / SWEEP), e = clamp01((t - t0 - SWEEP) / 0.6), q = s * (2 - s) * 0.35 + s * 0.65, a = a0 + side * ((k - 1) * 2.6 + q * 6.9 + e * 1.6), d = R * k * k * (1 + 0.1 * Math.sin(s * 9)) * (1 - e * e); AT.x = hx + Math.sin(a) * d; AT.z = hz + Math.cos(a) * d; AT.y = y0 + 3 + (HIGH - 1) * out3(k) * (1 - e) + 1.3 * Math.sin(k * 3.14) - 1.2 * Math.sin(s * 3.14); };
  act(c, t0 + SWEEP + 0.6, (_k, t) => {
    const go = t >= t0 && t < t0 + SWEEP; way(t - 0.02); const ax = AT.x, ay = AT.y, az = AT.z; way(t); const nx = AT.x, ny = AT.y, nz = AT.z; bird(c, nx, ny, nz, nx - ax, ny - ay, nz - az, side * -0.55 * (go ? 1.3 : 0.6), S * (t > t0 + SWEEP + 0.4 ? 1 - (t - t0 - SWEEP - 0.4) * 4.5 : 1), go ? 0.16 : 0.25 + 0.5 * Math.sin(t * 15), go ? 0.34 : 0.08, c1, c2);
    if (t > t0 - 0.1 && t < t0 + SWEEP + 0.3) { const b = Math.min(t, t0 + SWEEP), a = Math.max(t0 - 0.05, b - 0.36 + 0.9 * Math.max(0, t - b)); brush(c, way, 30, a, b, 0.66 * (1 - clamp01((t - b) / 0.3)), SKY, 1, '#ffffff', SLATE, 0.7); }
    if (!done.v && t >= t0) { done.v = true; c.decals.add(D.RING, hx, hz, r, col(SKY), 0.8, { p: 1, alpha: 0.6 }); c.decals.add(D.DUST, hx, hz, r * 0.9, col('#eafff6'), 1, { alpha: 0.45 }); c.overlay.lines(nx, ny, nz, '#ffffff', 0.6, 0.35); quake(v, 0.18, hx, hz); } if (go && Math.random() < c.dt * 46) { c.sprites.emit(DOWNY, nx, ny, nz, rnd(-1.4, 1.4), 0, rnd(-1.4, 1.4), 1.5); if (Math.random() < 0.3) c.sprites.emit(HOOP, nx, ny, nz, nx - ax, ny - ay, nz - az, 1.7, SNOW, col(SKY)); }
  });
}

export const look: Look = {
  shots: {
    falcon: (c, p, t, v) => {
      const id = p.owner - 100, [c1, c2, s] = coat(v, id); mem(c).birds.see(c, p, t); const stoop = clamp01((t.age - 0.12) / 0.12), l = len3(t.vx, t.vy, t.vz) || 1; bird(c, t.x, t.y, t.z, t.vx, t.vy, t.vz, t.age * 3 * (t.seed > 0.5 ? 1 : -1) * stoop, s, (1 - stoop) * 0.9 * Math.cos(t.age * 30), 0.15 + 0.75 * stoop, c1, c2);
      const k = Math.min(0.17, t.age), rx = t.vz / l, rz = -t.vx / l; for (const q of [-1, 1]) { const o = q * s * 0.46; c.ribbons.begin(RB.STREAK, 0.05 * (0.6 + s), SNOW, 0.95, 0.5); c.ribbons.pt(t.x - t.vx * k + rx * o * 0.5, t.y - t.vy * k, t.z - t.vz * k + rz * o * 0.5, 1, 0.05); c.ribbons.pt(t.x - t.vx * k * 0.4 + rx * o, t.y - t.vy * k * 0.4, t.z - t.vz * k * 0.4 + rz * o, 1, 0.8); c.ribbons.pt(t.x + rx * o, t.y, t.z + rz * o, 1, 0.5); }
      tail(c, t, 0, 0.1, 0.15 * (0.6 + s), c2 === DARKER ? col('#dfe6f4') : c2, 0, 0.7);
    },
  },
  each: (c, v) => mem(c).birds.gone(c, (f) => struck(c, v, f.owner - 100, f.x, f.y, f.z, f.vx, f.vy, f.vz)),
  wake: (c, e, v) => queen(c, v, e.id, e.x, e.z, e.r, e.t, e.t > 0.9),
  solids: {
    fbird: { tris: 110, make(b) { // a falcon in flight: a blunt head, a hooked beak of gold, a tail like a paddle
      const g = new THREE.LatheGeometry([[0, -0.5], [0.1, -0.34], [0.17, -0.05], [0.19, 0.16], [0.13, 0.32]].map(([x, y]) => new THREE.Vector2(x, y)), 6).rotateX(Math.PI / 2); b.add(g, { tint: 1, rough: 0.9 }, [0, 0, 0], [0, 0, 0], [1, 0.86, 1]).add(new THREE.IcosahedronGeometry(0.155, 0), { tint: 1, rough: 0.9 }, [0, 0.05, 0.4], [0.3, 0, 0], 1, true).add(new THREE.ConeGeometry(0.055, 0.17, 4).rotateX(Math.PI / 2 + 0.5), { color: '#ffb52a', rough: 0.4 }, [0, 0.02, 0.57]);
      for (const s of [-1, 1]) b.add(new THREE.TetrahedronGeometry(0.035), { color: '#1c1420', rough: 0.3 }, [s * 0.105, 0.09, 0.47]); const t = new THREE.Shape(); ([[-0.06, 0], [0.06, 0], [0.21, -0.48], [0, -0.55], [-0.21, -0.48]] as const).forEach(([x, y], i) => (i ? t.lineTo(x, y) : t.moveTo(x, y))); b.add(new THREE.ExtrudeGeometry(t, { depth: 0.035, bevelEnabled: false }).rotateX(Math.PI / 2), { tint: 2, rough: 0.9 }, [0, 0.03, -0.4]);
    } },
    fwing: { tris: 80, make(b) { // one wing along +x; turned half round its own axis of flight it is the other one
      const f = (p: readonly (readonly [number, number])[]): THREE.BufferGeometry => { const s = new THREE.Shape(); p.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); return new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false }).translate(0, 0, -0.02).rotateX(Math.PI / 2); };
      b.add(f([[0.05, -0.24], [0.4, -0.3], [0.78, -0.2], [0.8, 0.2], [0.5, 0.33], [0.05, 0.2]]), { tint: 1, rough: 0.9 }).add(f([[0.78, -0.2], [0.72, -0.36], [1.0, -0.3], [1.04, -0.38], [1.24, -0.2], [1.36, -0.16], [1.2, 0.08], [0.8, 0.2]]), { tint: 2, rough: 0.9 }).add(f([[0.1, -0.24], [0.16, -0.38], [0.34, -0.3], [0.44, -0.42], [0.6, -0.26]]), { tint: 2, rough: 0.9 });
    } },
  },
};

