/**
 * Tinn: deep red and white, with steel. Straight lines, hard stops, everything lands where it was sent.
 * Bolts with a red edge · one enormous bolt with rings of air round it · a claw on a chain that opens in the sky and hauls it all down · a signal light with a flag under it · the guard that comes from above.
 */
import * as THREE from 'three';
import type { Hero, Tower } from '@/sim/types';
import { shapeOf } from '@/content/shapes';
import { ABILITIES } from '@/content/heroes';
import { solid, type Look } from '../looks';
import { col, len2, len3, rnd } from '../common';
import type { Core } from '../core';
import { D } from '../decals';
import { act, AT, bodyOf, brush, dustAlong, gather, line, memo, moment, quake, reachOf, release, tipOf } from '../dolls';
import { groundWave, ironSlam, P, PLAYER, T } from '../recipes';
import { RB } from '../ribbons';
import { RS, SH } from '../shapes';
import { lookQ, Q, yawQ } from '../solids';
import type { SpriteDef } from '../sprites';
import type { ViewCtx } from '../../types';

const RED = '#ec2642', WINE = '#4a0a1c', STEEL = '#d3dfec', IRON = '#8f9db0', WARM = '#ffd9a0', WHITE = col('#ffffff');
const ARM = solid('clawarm'), LINK = solid('link');
/** a ring of air the bolt has gone through */
const AIR: SpriteDef = { ...P.pop, life: [0.24, 0.3], form: [1, 0.16, 0, 0], color: '#ffffff', color2: RED };
const HIT: SpriteDef = { ...P.crit, color: '#ffffff', color2: RED };
const FEATHER: SpriteDef = { ...P.petal, life: [1, 1.9], color: '#ffffff', color2: '#c2cede' };
/** seconds the guard of the sky falls before it stands */ const LANDS = 0.41;
interface Ball { t: number; x: number; z: number; seen: number; a: number }
interface Light { x: number; z: number; t: number; seen: number; told: Set<number>; form: number }
const mem = memo(() => ({ /** chains that hang between the sky and the ground just now */ claws: [] as { x: number; y: number; z: number; r: number; t: number; loud: number }[], balls: new Map<number, Ball>(), lights: new Map<number, Light>(), shot: [-1, -1, -1, -1], /** his own Punch Bolts on their way: the second comes without a word */ punch: [-9, -9, -9, -9], /** guards of the sky: seconds since each was first seen */ guards: new Map<number, { t: number; seen: number }>(), frame: -1 }));

/** a chain of steel from a to b for this frame: every other link stands on its edge. `sag` hangs it through */
function chain(c: Core, ax: number, ay: number, az: number, bx: number, by: number, bz: number, size: number, sag = 0, shake = 0): void {
  const dx = bx - ax, dy = by - ay, dz = bz - az, L = len3(dx, dy, dz); if (L < 0.1) return; const n = Math.min(34, Math.max(1, Math.round(L / (0.40 * size)))), h = len2(dx, dz) || 1;
  for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, s = 4 * u * (1 - u), w = shake * s * Math.sin(c.now * 60 + i * 2.4), y = ay + dy * u - sag * s + w * 0.6, sl = -sag * 4 * (1 - 2 * u); lookQ(dx, dy + sl, dz, i % 2 ? 1.5708 : 0); c.light.push(LINK, ax + dx * u + dz / h * w, y, az + dz * u - dx / h * w, Q.x, Q.y, Q.z, Q.w, size, size, size * (L / n) / 0.40 / size, col(i % 2 ? STEEL : IRON)); }
}
/** the head with its three arms. open 0 = shut like a fist, 1 = spread; (dx, dy, dz) = where it points */
function claw(c: Core, x: number, y: number, z: number, dx: number, dy: number, dz: number, open: number, size: number, spin: number): void {
  lookQ(dx, dy, dz, spin); const qx = Q.x, qy = Q.y, qz = Q.z, qw = Q.w; c.light.push(SH.BOLT, x, y, z, qx, qy, qz, qw, size * 1.5, size * 1.5, size * 1.1, col(RED));
  for (let i = 0; i < 3; i++) { const r = i * 2.0944, sr = Math.sin(r / 2), cr = Math.cos(r / 2), a = (0.15 + open * 1.15) / 2, sa = Math.sin(a), ca = Math.cos(a); /* first round the axis, then out */ const rx = qx * cr + qy * sr, ry = qy * cr - qx * sr, rz = qz * cr + qw * sr, rw = qw * cr - qz * sr; c.light.push(ARM, x, y, z, rx * ca + rw * sa, ry * ca + rz * sa, rz * ca - ry * sa, rw * ca - rx * sa, size, size, size, col(STEEL), col(RED)); }
}
/** it goes off: everything that comes with one enormous bolt but the bolt */
function punch(c: Core, v: ViewCtx, x: number, z: number, dir: number, L: number, loud: number, k: number, first: boolean): void {
  const sx = Math.sin(dir), sz = Math.cos(dir), y = c.y(x, z), x0 = x + sx * 1.0, z0 = z + sz * 1.0, q = (0.6 + 0.4 * loud) * k, ex = x + sx * L, ez = z + sz * L, ey = c.y(ex, ez), f = (u: number): void => { AT.x = x0 + (ex - x0) * u; AT.z = z0 + (ez - z0) * u; AT.y = y + 1.1 + (ey - y) * u; };
  act(c, 0.42, (t) => { const hd = Math.min(1, t * 2.0), tl = Math.pow(Math.max(0, (t - 0.25) / 0.75), 1.3); brush(c, f, 16, tl, hd, 0.52 * q * (1 - t * 0.45), RED, 1, '#ffffff', WINE, 0.6); for (const s of [1, -1]) line(c, (u) => { f(u); const w = 0.42 + 0.5 * t; AT.x += sz * s * w; AT.z -= sx * s * w; AT.y += 0.1 * s; }, 8, Math.min(0.98, tl + 0.05), hd * 0.92, 0.05 * k, '#ffffff', 1 - t * 0.5); });
  c.sprites.emit(HIT, x0, y + 1.1, z0, sx, 0, sz, 2.3 * q); c.sprites.emit(P.rays, x0, y + 1.1, z0, sx, 0, sz, 2.8 * q, col('#ffe6e0')); for (let i = 1; i < 6; i++) { const d = L * i / 6; if (d < 1.4) continue; c.sprites.emit(AIR, x + sx * d, y + 1.1 + (ey - y) * i / 6, z + sz * d, 0, 0, 0, (1.9 - i * 0.16) * q, null, null, i * 0.045); }
  if (first) { c.decals.add(D.LINE, x + sx * L / 2, z + sz * L / 2, 1.35, c.dust, 1.0, { rot: dir, hz: L / 2 }); c.decals.add(D.CRACK, x + sx * 1.3, z + sz * 1.3, 1.6, c.dustDark, 1.3); for (let i = c.sprites.count(8 * loud); i > 0; i--) { const s = rnd(-0.9, 0.9), w = rnd(2, 6); c.sprites.emit(P.dust, x - sx * 0.3, y + 0.25, z - sz * 0.3, -sx * w + sz * s * w, rnd(0.4, 2), -sz * w - sx * s * w, 1.35, c.dust); } }
  dustAlong(c, x0, z0, ex, ez, 18 * q, 4.4); c.flash(x0 + sx, y + 1.3, z0 + sz, '#ffc0a8', 18 * q, 9, 0.18); quake(v, 0.42 * q, x, z);
  c.later(0.30, () => { if (c.ground.edge(ex, ez) < 0.3) { c.sprites.emit(AIR, ex, y + 1, ez, 0, 0, 0, 2.4); return; } if (loud > 0.9 && first) ironSlam(c, ex, c.y(ex, ez), ez, 1.5); else groundWave(c, ex, ez, 1.8, c.dust, 0.6); c.sprites.emit(HIT, ex, c.y(ex, ez) + 0.7, ez, sx, 0.2, sz, 1.5 * q); });
}
/** a small flag on a pole: red with a white stripe */
function flag(c: Core, x: number, y: number, z: number, s: number, yaw: number): void { yawQ(yaw); c.rich.push(RS.BANNER, x, y, z, Q.x, Q.y, Q.z, Q.w, s, s, s, col(RED), WHITE); }

export const look: Look = {
  solids: {
    clawarm: { tris: 40, make(b) { // one arm of the claw: out from the head along +y, over, and back in to a point
      const p = [[0, 0.05, -0.05], [0, 0.42, 0.06], [0, 0.72, 0.34], [0, 0.70, 0.66], [0, 0.46, 0.92]], w = [0.085, 0.085, 0.075, 0.055, 0.004], v: number[] = [], at = (i: number, j: number): [number, number, number] => { const a = j / 4 * 6.2832 + 0.785, q0 = p[Math.max(0, i - 1)], q1 = p[Math.min(4, i + 1)], ty = q1[1] - q0[1], tz = q1[2] - q0[2], l = Math.hypot(ty, tz) || 1; return [Math.cos(a) * w[i], p[i][1] + Math.sin(a) * w[i] * -tz / l, p[i][2] + Math.sin(a) * w[i] * ty / l]; }; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const A = at(i, j), B = at(i, j + 1), C = at(i + 1, j + 1), E = at(i + 1, j); v.push(...A, ...E, ...C, ...A, ...C, ...B); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); b.add(g, { tint: 1, rough: 0.25 });
    } },
    link: { tris: 48, make(b) { b.add(new THREE.TorusGeometry(0.15, 0.048, 4, 6).rotateX(Math.PI / 2), { tint: 1, rough: 0.25 }, [0, 0, 0], [0, 0, 0], [0.78, 1, 1.5], true); } },
  },

  cast(c, e, v, loud) {
    const { x, z, dir } = e, y = c.y(x, z), sx = Math.sin(dir), sz = Math.cos(dir), i = e.by & 3, mine = loud > 0.9, t = tipOf(c, v, e.by), px = t.x, py = t.y, pz = t.z;
    if (e.slot === 'a') { // a short breath while it is wound up, and the lane lies there for him to see
      const S = shapeOf('punchbolt', e.form, e.rank), L = reachOf(c, x, z, dir, S.reach), m = mem(c); gather(c, px, py, pz, 1.6, RED, mine ? 8 : 5, 0.14); c.sprites.emit(P.pop, px, py, pz, 0, 0, 0, 1.2, WHITE, col(RED)); punch(c, v, x, z, dir, L, loud, 1, true); m.punch[i] = c.now;
      if (e.form === 1) c.later(0.35, () => { const h = v.state.heroes[e.by]; if (h) punch(c, v, h.x, h.z, dir, L, loud, 0.8, false); });
      if (e.form === 2) c.later(0.17, () => { // Nailed Down: a bolt stands in the ground beside everybody it has caught
        const S0 = S.r + 0.4; let n = 0; for (const q of v.state.enemies) { const dx = q.x - x, dz = q.z - z, along = dx * sx + dz * sz, off = Math.abs(dx * sz - dz * sx), b = bodyOf(c, v, q); if (along < 0 || along > L || off > S0 + 0.4 * b.s || ++n > 14) continue; const nx = b.x + sz * 0.3 * b.s, nz = b.z - sx * 0.3 * b.s, g = c.ground.y(nx, nz), s0 = Math.random() * 6, h = 0.5 + 0.35 * b.s; c.sprites.emit(P.clang, nx, g + 0.5, nz, 0, 1, 0, 1.5); c.decals.add(D.CRACK, nx, nz, 0.9 + 0.3 * b.s, c.dustDark, 1.6); act(c, 1.55, (k, a) => { const d = Math.max(0, 1 - a / 0.07), o = Math.min(1, (1 - k) * 8), w = Math.exp(-a * 9) * 0.25 * Math.sin(a * 60); lookQ(0.18 + w, -1, 0.1, s0); c.light.push(SH.BOLT, nx, g - 0.1 + d * 2.4, nz, Q.x, Q.y, Q.z, Q.w, 2.0 * h * o, 2.0 * h * o, 1.7 * h, col(RED)); }, 0); } });
    } else if (e.slot === 'b') { // straight up, with the chain running out behind it
      c.sprites.emit(HIT, px, py + 0.2, pz, 0, 1, 0, 1.3 * (0.6 + 0.4 * loud)); c.sprites.emit(P.rays, px, py + 0.4, pz, 0, 1, 0, 1.4, col('#ffe6e0')); c.wheel(P.skirt, 7 * loud, x, z, 0.4, 0.14, 3, 0.4, 0, 1.1, c.dust); c.puff(P.spark, 6 * loud, px, py, pz, 2.4, 5, 0.1); quake(v, 0.1 * loud, x, z);
      const r = shapeOf('anchorbolt', e.form, e.rank).r, gy = c.y(e.tx, e.tz); act(c, 0.35, (k) => c.decals.push(D.SHADOW, e.tx, gy, e.tz, r, r, 0, col(RED), 0.9 * loud, k, k * 0.35, 0.4));
    } else if (e.slot === 'c') { // fired into the air: a red spark that climbs over the spot and is the light
      const tx = e.tx, tz = e.tz, ty = c.y(tx, tz) + 3.1; c.sprites.emit(HIT, px, py, pz, sx, 0.6, sz, 1.1); c.puff(P.smoke, 3, px, py, pz, 1.2, 1, 0.1, 0.7, col('#f0e4e4'), col('#b9a7b0')); act(c, 0.24, (k) => brush(c, (u) => { AT.x = px + (tx - px) * u; AT.z = pz + (tz - pz) * u; AT.y = py + (ty - py) * u + 1.6 * Math.sin(u * 3.14159); }, 14, Math.max(0, k * 1.5 - 0.5), Math.min(1, k * 1.25), 0.22 * (0.6 + 0.4 * loud), RED, 1, '#fff3d0', WINE));
    } else { // he raises his arm, and the sky answers
      moment(c, x, y + 1, z, '#3a0f2a', '#ffd9d2', loud); c.decals.add(D.BURST, x, z, 6, col('#ffe2d8'), 0.4, { p: 1, alpha: loud }); c.decals.add(D.RING, x, z, 6.2, col(RED), 0.6, { p: 1, alpha: loud }); c.flash(x, y + 2, z, '#ffd9d0', 12 * loud, 9, 0.4); quake(v, 0.2 * loud, x, z);
      const hw = (shapeOf('holdline', e.form, e.rank).span ?? 3) / 2 + 1.2, gy = c.y(e.tx, e.tz); c.decals.add(D.RING, e.tx, e.tz, hw, col(RED), 0.34, { p: 1, alpha: loud }); act(c, 0.34, (k) => c.decals.push(D.TARGET, e.tx, gy, e.tz, hw, hw, 0, col('#ff8a90'), 0.9 * loud, k, k * 0.34, 0.2)); // (the guards themselves, see `each`)
    }
  },

  shots: {
    /** a heavy bolt: white heart, red edge. The enormous one is two paces long and pushes a wave of air */
    bolt(c, p, t, v) {
      const sp = len3(p.vx, p.vy, p.vz) || 1, ux = p.vx / sp, uy = p.vy / sp, uz = p.vz / sp, far = v.localSlots.includes(p.owner) ? 1 : 0.6, big = p.crit && sp > 48, T0 = Math.min(big ? 0.09 : p.crit ? 0.17 : 0.12, t.age), L = T0 * sp, w = (big ? 0.34 : p.crit ? 0.20 : 0.145) * far;
      if (L > 0.25) for (let q = 0; q < 2; q++) { c.ribbons.begin(q ? RB.STREAK : RB.BRUSH, q ? w : w * 1.35, col(q ? RED : WINE), 1, 1); for (let i = 0; i <= 4; i++) { const u = T0 * (1 - i / 4); c.ribbons.pt(t.x - p.vx * u, t.y - p.vy * u - (big ? 0 : 3.5 * u * u), t.z - p.vz * u, 1, i === 4 ? 0.5 : 0.04 + 0.3 * i); } }
      lookQ(ux, uy, uz, v.now * t.spin + t.seed * 6); const s = big ? 3.0 : p.crit ? 1.5 : 1.2; c.light.push(SH.BOLT, t.x + ux * (big ? 0.8 : 0), t.y, t.z + uz * (big ? 0.8 : 0), Q.x, Q.y, Q.z, Q.w, s, s, big ? 2.6 : s, col(PLAYER[(v.state.heroes[p.owner]?.color ?? 0) % 4])); if (big) { c.sprites.emit(P.flare, t.x + ux, t.y, t.z + uz, 0, 0, 0, 1.0, WHITE, col(RED)); }
    },
    /** the claw on its way up, shut, and the chain behind it back to his crossbow */
    anchor(c, p, t, v) {
      const sp = len3(p.vx, p.vy, p.vz) || 1, a = tipOf(c, v, p.owner), ax = a.x, ay = a.y, az = a.z; claw(c, t.x, t.y, t.z, p.vx / sp, p.vy / sp, p.vz / sp, 0, 0.95, t.age * 20); chain(c, ax, ay, az, t.x - p.vx / sp * 0.9, t.y - p.vy / sp * 0.9, t.z - p.vz / sp * 0.9, 1, -0.3, 0.16); c.trail(360000 + p.id, t.x, t.y, t.z, 0.26, col(RED), 0.16, RB.STREAK, 1, 1); if (Math.random() < 20 * c.dt) c.sprites.emit(P.finespark, t.x, t.y, t.z, rnd(-2, 2), rnd(-2, 0), rnd(-2, 2), 1);
    },
  },

  lands: {
    /** it opens, hangs there for a blink, and then down with everything it has hold of */
    anchor(c, e, v) {
      let by = -1, r = 3, loud = 1, bd = 1e9; for (const h of v.state.heroes) if (h.hero === 'tinn' && h.state !== 'gone') { const d = (h.x - e.x) ** 2 + (h.z - e.z) ** 2; if (d < bd) { bd = d; by = h.id; r = shapeOf('anchorbolt', h.bF as 0 | 1 | 2, h.bR).r; loud = v.localSlots.includes(h.id) ? 1 : 0.55; } }
      const { x, z } = e, y = e.y, g = c.y(x, z), m = mem(c), clip = v.state.heroes[by]?.bF === 2; m.claws.push({ x, y, z, r, t: c.now, loud });
      c.sprites.emit(AIR, x, y, z, 0, 0, 0, 1.9); c.sprites.emit(P.rays, x, y, z, 0, 0, 0, 1.9, col('#ffe6e0')); for (const s of [1, 0.66]) act(c, 0.30, (k) => { const q = 1 - (1 - k) ** 3, R = r * s * q; line(c, (u) => { const a = u * 6.2832; AT.x = x + Math.sin(a) * R; AT.z = z + Math.cos(a) * R; AT.y = y; }, 26, 0, 1, 0.13 * (1 - k * 0.6) * s, s === 1 ? RED : '#ffffff', 1, false); }); c.flash(x, y, z, '#ffd0c0', 12 * loud, r + 4, 0.16);
      const got = v.state.enemies.filter((q) => q.alt > 0.5 && (q.x - x) ** 2 + (q.z - z) ** 2 < (r + 0.6) ** 2).slice(0, 10).map((q) => q.id), jig = Math.random() * 6;
      act(c, 1.0, (_k, t) => { // 0..0.08 open, 0.08..0.2 down, then it lies there
        const open = Math.min(1, t / 0.05), f = Math.min(1, Math.max(0, (t - 0.07) / 0.13)), cy = y + (g + 0.32 - y) * f * f, o = t > 0.8 ? (1 - t) / 0.2 : 1; claw(c, x, cy, z, 0.12, -1, 0.08, open, 1.6 * o, jig); if (t < 0.24 && by >= 0) { const a = tipOf(c, v, by); chain(c, a.x, a.y, a.z, x, cy + 0.8, z, 1, f * 0.9, 0.12 * (1 - f)); } else chain(c, x, cy + 0.5, z, x + Math.sin(jig) * 1.6 * o, g + 0.1, z + Math.cos(jig) * 1.6 * o, 0.9 * o, 0.1);
        if (t < 0.34) for (const id of got) { const q = v.state.enemies.find((w) => w.id === id); if (!q) continue; const b = bodyOf(c, v, q); chain(c, x, cy, z, b.x, b.y + 0.4 * b.s, b.z, 0.8, 0.04, 0.05); }
      });
      if (clip) for (const id of got) { const q = v.state.enemies.find((w) => w.id === id); if (q) { const b = bodyOf(c, v, q); c.puff(FEATHER, 7, b.x, b.y + 0.4 * b.s, b.z, 2.6, 2.4, 0.3, 1.3); } }
      c.later(0.20, () => { c.sprites.emit(P.clang, x, g + 0.5, z, 0, 1, 0, 2.6, WHITE, col(RED)); c.decals.add(D.CRACK, x, z, r * 0.75, c.dustDark, 2); c.decals.add(D.BURST, x, z, r * 1.2, col('#fff0e8'), 0.36, { p: 1, alpha: loud }); c.decals.add(D.RING, x, z, r, col(RED), 0.45, { p: 1 }); groundWave(c, x, z, r, c.dust, 0.9); c.toss(T.pebble, 6 * loud, x, g + 0.15, z, 3.5, 5, c.dustDark, c.dust); quake(v, 0.3 * loud, x, z); for (const id of got) { const q = v.state.enemies.find((w) => w.id === id); if (!q) continue; const b = bodyOf(c, v, q), h = c.ground.y(b.x, b.z); c.sprites.emit(P.clang, b.x, h + 0.4, b.z, 0, 1, 0, 1.5, WHITE, col(RED)); c.wheel(P.skirt, 5, b.x, b.z, 0.3, 0.12, 2.6, 0.4, 0, 1.1, c.dust); } });
    },
  },

  zones: {
    /** a red and gold light that hangs there on its own smoke, a flag under it, arrows on the ground that point in */
    signal(c, z, k, v) {
      const x = z.x, w = z.z, y = c.y(x, w), t = z.t, left = z.dur - t, m = mem(c), far = v.localSlots.includes(z.owner) ? 1 : 0.7, on = Math.min(1, t / 0.12) * Math.min(1, left / 0.3), h = v.state.heroes[z.owner], A = ABILITIES.onmymark, reach = A.n.far[Math.max(0, Math.min(3, (h?.cR ?? 1) - 1))];
      let l = m.lights.get(z.id); if (!l) { m.lights.set(z.id, l = { x, z: w, t: 0, seen: 0, told: new Set(), form: h?.cF ?? 0 }); if (m.lights.size > 8) m.lights.forEach((q, id) => { if (c.now - q.seen > 1) m.lights.delete(id); }); c.sprites.emit(P.crit, x, y + 3, w, 0, 0, 0, 2.4, col('#fff6d8'), col(RED)); c.sprites.emit(P.rays, x, y + 3, w, 0, 0, 0, 2.4, col(WARM)); c.decals.add(D.BURST, x, w, z.r * 1.2, col(WARM), 0.4, { p: 1, alpha: far }); c.flash(x, y + 2.6, w, '#ffb090', 14 * far, z.r + 5, 0.35); if (l.form === 1) { c.sprites.emit(HIT, x, y + 3, w, 0, 0, 0, 3.4); c.decals.add(D.RING, x, w, z.r * 1.5, col(RED), 0.5, { p: 1 }); } }
      l.seen = c.now; l.t = t; const f = 1 - Math.exp(-10 * c.dt); l.x += (x - l.x) * f; l.z += (w - l.z) * f; const X = l.x, Z = l.z, hy = y + 3.0 + 0.16 * Math.sin(c.now * 2.1), n = Math.floor(c.now * 12), s = (0.85 + 0.35 * Math.abs(Math.sin(n * 2.4))) * on;
      c.decals.push(D.TARGET, X, y, Z, z.r, z.r, c.now * (l.form === 2 ? 0.9 : 0.35), col('#ffcf7a'), on * (0.55 + 0.45 * far), Math.min(0.85, 0.06 + k * 0.8), t, 0.3); c.decals.push(D.POOL, X, y, Z, z.r * 0.95, z.r * 0.95, 0, col('#ff7a5a'), 0.5 * on * (0.5 + 0.5 * c.ctx.engine.night), 0.05, t, 0.2, WHITE, 0.9);
      if (c.sprites.k > 0.2 && Math.floor((c.now - c.dt) * 12) !== n) { c.sprites.emit(P.flare, X, hy, Z, 0, 0, 0, 1.55 * s, col('#fff0c0'), col(RED)); c.sprites.emit(P.halo, X, hy, Z, 0, 0, 0, 0.9 * s, col('#ff9a6a'), col(RED)); } yawQ(c.now * 3); c.light.push(SH.GLOB, X, hy, Z, Q.x, Q.y, Q.z, Q.w, 0.42 * on, 0.5 * on, 0.42 * on, col('#fff3cf'), undefined, 1); if (Math.random() < 14 * c.dt) c.sprites.emit(P.spark, X, hy, Z, rnd(-1.4, 1.4), rnd(-0.5, 1.5), rnd(-1.4, 1.4), 1, col('#ffd9a0'), col(RED)); if (Math.random() < 7 * c.dt) c.sprites.emit(P.wisp, X, hy + 0.3, Z, 0, 1.2, 0, 1.3, col('#ffd6cc'), col('#b98a92'));
      flag(c, X, y - 0.05, Z, 0.95 * Math.min(1, t / 0.1) * Math.min(1, left / 0.2), 0.7 + 0.1 * Math.sin(c.now * 2)); if (c.sprites.k > 0.2) v.engine.lights.flash(X, hy, Z, col('#ff8a6a'), 9 * on, z.r + 4, 1.5);
      if (t > 0.06) for (const q of v.state.towers) { const d = len2(q.x - X, q.z - Z); if (!obeys(q, d, reach, A.n.near[0])) continue; const top = c.y(q.x, q.z) + 3.5; if (!l.told.has(q.id)) { l.told.add(q.id); const dl = d * 0.012; c.later(dl, () => { act(c, 0.3, (p) => brush(c, (u) => { AT.x = X + (q.x - X) * u; AT.z = Z + (q.z - Z) * u; AT.y = hy + (top - hy) * u + 0.8 * Math.sin(u * 3.14); }, 12, Math.max(0, p * 1.6 - 0.6), Math.min(1, p * 2.2), 0.13, RED, 1, '#fff3d0', null)); c.sprites.emit(P.pop, q.x, top, q.z, 0, 0, 0, 1.3, WHITE, col(RED), 0.1); }); } flag(c, q.x, top - 0.9 + 0.08 * Math.sin(c.now * 4 + q.id), q.z, 0.62 * Math.min(1, t / 0.25) * Math.min(1, left / 0.2), 0.7 + 0.2 * Math.sin(c.now * 2.4 + q.id)); }
    },
  },

  bursts: {
    /** Long Chain: whoever is hauled down comes down on somebody */
    landing(c, e, v, loud) { const y = c.y(e.x, e.z); c.sprites.emit(HIT, e.x, y + 0.4, e.z, 0, 1, 0, 1.3); c.decals.add(D.BURST, e.x, e.z, e.r * 1.6, col('#fff0e8'), 0.34, { p: 1, alpha: loud }); c.decals.add(D.CRACK, e.x, e.z, e.r, c.dustDark, 1.5); groundWave(c, e.x, e.z, e.r, c.dust, 0.6); quake(v, 0.1 * loud, e.x, e.z); },
  },

  each(c, v, x) {
    const h = x as Hero, m = mem(c), i = h.id & 3; if (h.shotT !== m.shot[i]) { const first = m.shot[i] === -1; m.shot[i] = h.shotT; if (!first && c.now - m.punch[i] > 0.6) { release(c, v, h, RED, WINE); const t = tipOf(c, v, h.id), sx = Math.sin(h.aim), sz = Math.cos(h.aim); c.sprites.emit(P.star, t.x + sx * 0.2, t.y, t.z + sz * 0.2, sx, 0, sz, v.localSlots.includes(h.id) ? 0.85 : 0.55, WHITE, col(RED)); } }
    if (m.frame === c.now) return; m.frame = c.now; for (let k = m.claws.length - 1; k >= 0; k--) if (c.now - m.claws[k].t > 1.5) m.claws.splice(k, 1);
    // whoever has been hauled out of the sky drags an iron ball behind it for as long as it has to walk
    for (const e of v.state.enemies) { if (e.held !== 3) continue; const b = bodyOf(c, v, e); let q = m.balls.get(e.id); if (!q) { if (!m.claws.some((k) => (k.x - e.x) ** 2 + (k.z - e.z) ** 2 < (k.r + 1.6) ** 2)) continue; m.balls.set(e.id, q = { t: 0, x: b.x - Math.sin(e.dir), z: b.z - Math.cos(e.dir), seen: 0, a: 0 }); } q.t += c.dt; q.seen = c.now; const L = 0.55 + 0.55 * b.s, dx = b.x - q.x, dz = b.z - q.z, d = len2(dx, dz) || 1; if (d > L) { q.x = b.x - dx / d * L; q.z = b.z - dz / d * L; q.a += (d - L) * 4; } const s = (0.30 + 0.16 * Math.sqrt(b.s)) * Math.min(1, q.t / 0.2), g = c.ground.y(q.x, q.z) + s * 0.5; lookQ(dx, 0, dz, 0); c.light.push(SH.PEBBLE, q.x, g, q.z, Q.x, Q.y, Q.z, Q.w, s * 1.1, s * 1.5, s * 1.25, col('#4b5568')); if (b.y - c.ground.y(b.x, b.z) < 1.4) chain(c, q.x, g + s * 0.3, q.z, b.x, b.y + 0.14 * b.s, b.z, 0.62, 0.1); }
    m.balls.forEach((q, id) => { if (q.seen !== c.now) m.balls.delete(id); });
    // the guard of the sky: a streak from above for each, and what the ground says when they stand (view/figures/troops lets them fall for LANDS seconds)
    for (const s of v.state.soldiers) {
      if (s.kind !== 'guard') continue; let q = m.guards.get(s.id); const px = s.px + (s.x - s.px) * v.alpha, pz = s.pz + (s.z - s.pz) * v.alpha, y = c.y(px, pz), o = v.state.heroes[s.owner], loud = v.localSlots.includes(s.owner) ? 1 : 0.6; if (!q) { m.guards.set(s.id, q = { t: 0, seen: 0 }); c.streak(px - 0.7, y + 11, pz, px, y + 1.6, pz, 0.24 * loud, col('#ffe6e0'), 0.42); c.streak(px - 0.4, y + 9, pz - 0.15, px + 0.3, y + 1.8, pz - 0.15, 0.10 * loud, col(RED), 0.46); c.decals.add(D.SHADOW, px, pz, 0.95, col(RED), LANDS, { alpha: loud }); }
      const was = q.t; q.t += c.dt; q.seen = c.now; if (was < LANDS && q.t >= LANDS && was < 1) { c.decals.add(D.CRACK, px, pz, 1.05, c.dustDark, 1.5); c.decals.add(D.BURST, px, pz, 2.1, col('#fff0ea'), 0.32, { p: 1, alpha: loud }); c.wheel(P.skirt, 7 * loud, px, pz, 0.3, 0.12, 3.2, 0.5, 0, 1.15, c.dust); c.sprites.emit(P.star, px, y + 0.25, pz, 0, 1, 0, 1.3 * loud, WHITE, col(RED)); quake(v, 0.13 * loud, px, pz); }
      if (q.t > LANDS) c.decals.push(D.SHADOW, px, y, pz, 0.8, 0.8, 0.4 * s.id, col(RED), (0.55 + 0.35 * loud) * Math.min(1, (q.t - LANDS) * 6) * Math.min(1, s.ttl * 3), 0.9, q.t, 0.4); // in the thick of it one sees by the red ring where they stand
      if (o?.rF === 2 && o.hero === 'tinn' && Math.random() < 6 * c.dt) { const bx = px - Math.sin(s.dir) * 0.35, bz = pz - Math.cos(s.dir) * 0.35; c.sprites.emit(P.finespark, bx, y + 1.15, bz, rnd(-0.8, 0.8), 1.6, rnd(-0.8, 0.8), 1.2); } // Powder Kegs: a fuse that burns
    }
    m.guards.forEach((q, id) => { if (q.seen !== c.now) m.guards.delete(id); });
  },
};
/** the ones that never shoot stand near, all others reach there (sim/heroes/tinn.ts, `burnOn`) */
const MUTE: ReadonlySet<string> = new Set(['lavender', 'musicbox', 'moneybox', 'pins', 'brazier', 'runes', 'portal', 'moonwell', 'pylon']);
const obeys = (t: Tower, d: number, far: number, near: number): boolean => (MUTE.has(t.type) ? d <= near : d <= t.range * (1 + far));
