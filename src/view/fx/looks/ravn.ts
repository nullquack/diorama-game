/**
 * Ravn: ink that got up and walked. Everything of his is black and flat, with a thin edge of mint so that one sees it at night too, and it is gone before one is sure.
 * He does not explode. He folds: to a stroke, to a few black feathers, to nothing, and the same backwards where he is now. Three thin knives; and a cross of mint when they came from behind.
 * The ones that stand where he was are drawn by view/heroes.ts; how they come and go is here.
 */
import * as THREE from 'three';
import { HF, type Hero } from '@/sim/types';
import { ABILITIES } from '@/content/heroes';
import { KNIVES } from '@/content/heroes/ravn';
import { solid, type Look } from '../looks';
import { FL } from '../atlas';
import { col, len2, rnd } from '../common';
import type { Core } from '../core';
import { D } from '../decals';
import { act, AT, bodyOf, brush, line, memo, moment, quake, tipOf } from '../dolls';
import { P } from '../recipes';
import { RB } from '../ribbons';
import { lookQ, mulQ, Q, yawQ, type ShapeBuilder } from '../solids';
import type { ViewCtx } from '../../types';

const MINT = '#9ff2e0', HOT = '#f2fffb', DEEP = '#2fb39a', INK = '#0f1420', NIGHT = '#171d38', DUSK = '#3a4472', WHITE = col('#ffffff'), BLACK = col(INK), MINTC = col(MINT);
const KNIFE = solid('rknife'), BIRD = solid('rbird'), WING = solid('rwing'), EYES = solid('reyes'), DOME = solid('rnight', true);
const FEATHER = { ...P.petal, frames: [FL.DOWN, FL.PETAL], life: [0.7, 1.2] as const, size: [0.26, 0.4] as const, color: '#232a4a', color2: '#090b16' }, SMOKE = { ...P.smoke, color: '#2c3358', color2: '#0b0e1c', life: [0.3, 0.55] as const, size: [0.3, 0.5] as const }, CROSS = { ...P.clang, color: HOT, color2: DEEP, form: [4, 0.16, 0, 0.05] as const, life: [0.16, 0.22] as const }, GLINT = { ...P.glint, color: MINT }, SPARK = { ...P.finespark, color: HOT, color2: DEEP };
const COS = Math.cos(KNIVES.behind);

interface Fly { x: number; y: number; z: number; dx: number; dz: number; owner: number; f: number }
const mem = memo(() => ({ knives: new Map<number, Fly>(), copies: new Map<number, { x: number; z: number; owner: number; f: number }>(), cut: new Map<number, number>(), /** he has stepped there or drawn him there himself: no second puff */ quiet: -9, shot: [-9, -9, -9, -9], frame: -1, n: 0 }));
const star = (u: number): number => { const v = Math.sin(u * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };

/** the inside of a low roof of night, seen from above only on its far side, so that whoever is in there stands before it. Stars on it, one of them large */
function roof(b: ShapeBuilder): void {
  const g = new THREE.SphereGeometry(1, 18, 4, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed(), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i += 3) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)); p.setXYZ(i + 1, x, y, z); } for (let i = 0; i < p.count; i++) n.setXYZ(i, -p.getX(i), -p.getY(i), -p.getZ(i)); b.add(g, { tint: 1, rough: 1 });
  for (let i = 0; i < 26; i++) { const a = star(i) * 6.283, h = 0.12 + 0.72 * star(i + 40), r = Math.sqrt(1 - h * h) * 0.985, s = i % 9 ? 0.016 + 0.02 * star(i + 80) : 0.055; b.add(new THREE.CircleGeometry(s, 4).rotateX(Math.asin(h)), { tint: 2, rough: 1, glow: 1 }, [Math.sin(a) * r, h * 0.985, Math.cos(a) * r], [0, a + Math.PI, 0]); }
}

/** a few feathers, black, in no hurry */
function feathers(c: Core, n: number, x: number, y: number, z: number, r: number, loud: number): void { c.puff(FEATHER, Math.max(1, Math.round(n * (0.5 + 0.5 * loud))), x, y, z, 2.6, 2.2, r, 1.1); }
/** He folds: a man of ink, a stroke, nothing. Backwards he comes out of it */
function fold(c: Core, x: number, z: number, out: boolean, loud: number, delay = 0): void {
  const y = c.y(x, z), k0 = 0.55 + 0.45 * loud; c.later(delay, () => {
    act(c, 0.2, (k) => { const q = out ? 1 - k : k, w = 0.56 * (1 - q * q) + 0.02, h = 2 * (out ? 0.25 + 0.75 * (1 - q * q) : 1 + 0.5 * q * q), lift = out ? 0 : 0.5 * q * q, at = (s: number) => (u: number): void => { AT.x = x + s; AT.z = z; AT.y = y + lift + u * h; }; brush(c, at(0), 9, 0, 1, w, NIGHT, 1, null, MINT, 0.4); line(c, at(w * 0.55), 6, 0.06, 0.94, 0.05, MINT, k0); line(c, at(-w * 0.55), 6, 0.06, 0.94, 0.05, MINT, k0); });
    c.decals.add(D.SHADOW, x, z, 1.5, MINTC, 0.3, { alpha: 0.9 * k0 }); c.puff(SMOKE, 8 * loud, x, y + 0.7, z, 2.2, 1.4, 0.35); feathers(c, 3, x, y + 1.1, z, 0.3, loud);
  });
}
/** the way he took, if one could see it: one thin black line along the ground with light in it */
function way(c: Core, ax: number, az: number, bx: number, bz: number, loud: number, dur = 0.26): void { const k0 = 0.55 + 0.45 * loud, f = (s: number, up: number) => (u: number): void => { AT.x = ax + (bx - ax) * u + s * Math.sin(u * 3.14); AT.z = az + (bz - az) * u + s * Math.sin(u * 3.14); AT.y = c.ground.y(AT.x, AT.z) + up; }; act(c, dur, (k) => { const hd = Math.min(1, k * 4), tl = Math.max(0, k * 1.5 - 0.5); brush(c, f(0, 0.7), 14, tl, hd, 0.34 * k0 * (1 - 0.6 * k), NIGHT, 1, null, DEEP, 0.6); line(c, f(0.05, 0.72), 14, tl, hd, 0.07 * k0, HOT, 1); line(c, f(-0.3, 0.45), 12, Math.min(0.9, tl + 0.1), hd * 0.95, 0.04, MINT, 1); }); }
/** three slivers of ink leave his hand, spread like the fingers of it: there before the knives are, so that one sees a throw even when the prey stands next to him */
function fan(c: Core, v: ViewCtx, h: Hero, loud: number): void {
  const t = tipOf(c, v, h.id, 'hand'), px = h.px + (h.x - h.px) * v.alpha, pz = h.pz + (h.z - h.pz) * v.alpha, x = (t.x + px) / 2, z = (t.z + pz) / 2, y = Math.min(t.y, c.y(px, pz) + 1.2), k0 = 0.55 + 0.45 * loud, dir = h.aim; c.sprites.emit(GLINT, t.x, t.y, t.z, 0, 0, 0, 1.5 * k0);
  act(c, 0.19, (k) => { const hd = Math.min(1, k * 4), tl = Math.max(0, k * 1.6 - 0.6); for (let q = -1; q < 2; q++) { const a = dir + q * 0.27, sx = Math.sin(a), sz = Math.cos(a), f = (u: number): void => { const d = 0.3 + u * (q ? 2.1 : 2.6); AT.x = x + sx * d; AT.z = z + sz * d; AT.y = y - 0.12 * u; }; brush(c, f, 7, tl, hd, 0.27 * k0 * (1 - 0.4 * k), NIGHT, 1, null, DEEP, 0.3 + q * 0.2); line(c, f, 7, tl, hd, 0.085 * k0, q ? MINT : HOT, 1); } });
}
/** two thin cuts across each other: it did not see that coming */
function cross(c: Core, x: number, y: number, z: number, dir: number, s: number, loud: number): void { const px = Math.cos(dir), pz = -Math.sin(dir), k0 = 0.55 + 0.45 * loud; act(c, 0.17, (k) => { for (const q of [1, -1]) { const d = q > 0 ? k : k - 0.18; if (d < 0) continue; const hd = Math.min(1, d * 4.5), tl = Math.max(0, d * 1.7 - 0.7), f = (u: number): void => { const b = (u - 0.5) * 2; AT.x = x + px * b * 0.95 * s * q; AT.z = z + pz * b * 0.95 * s * q; AT.y = y + b * 0.72 * s + 0.12 * (1 - b * b); }; line(c, f, 8, tl, hd, 0.26 * s * k0, DEEP, 1); line(c, f, 8, tl, hd, 0.15 * s * k0, HOT, 1); } }); }

export const look: Look = {
  solids: {
    /** black, with a pale edge */ rknife: { tris: 60, make(b) { b.add(new THREE.OctahedronGeometry(1), { tint: 1, rough: 0.3, metal: 0.4 }, [0, 0, 0.2], [0, 0, 0], [0.085, 0.035, 0.42]).add(new THREE.OctahedronGeometry(1), { tint: 2, rough: 0.3, glow: 1 }, [0, 0, 0.2], [0, 0, 0], [0.125, 0.010, 0.50]).add(new THREE.CylinderGeometry(0.03, 0.022, 0.3, 4).rotateX(Math.PI / 2), { tint: 1, rough: 0.8 }, [0, 0, -0.3]).add(new THREE.OctahedronGeometry(1), { tint: 2, rough: 0.4, glow: 1 }, [0, 0, -0.49], [0, 0, 0], [0.06, 0.02, 0.06]); } },
    /** a raven without its wings, head first along +z */ rbird: { tris: 64, make(b) { b.add(new THREE.OctahedronGeometry(1), { tint: 1, rough: 0.8 }, [0, 0, 0], [0, 0, 0], [0.15, 0.13, 0.44]).add(new THREE.OctahedronGeometry(1), { tint: 1, rough: 0.8 }, [0, 0.06, 0.36], [0, 0, 0], [0.12, 0.12, 0.16]).add(new THREE.ConeGeometry(0.05, 0.24, 4).rotateX(Math.PI / 2), { tint: 1, rough: 0.5 }, [0, 0.04, 0.57]).add(new THREE.OctahedronGeometry(1), { tint: 1, rough: 0.9 }, [0, 0, -0.5], [0, 0, 0], [0.19, 0.02, 0.24]); for (const s of [1, -1]) b.add(new THREE.OctahedronGeometry(1), { tint: 2, rough: 0.4, glow: 1 }, [s * 0.095, 0.1, 0.43], [0, 0, 0], [0.025, 0.035, 0.035]); } },
    /** one wing, out along +x, with five fingers and a light edge in front */ rwing: { tris: 24, make(b) { const S = new THREE.Shape(); S.moveTo(0, 0.2); S.lineTo(0.42, 0.3); S.lineTo(0.98, 0.1); S.lineTo(0.84, 0.02); S.lineTo(0.88, -0.14); S.lineTo(0.66, -0.06); S.lineTo(0.62, -0.28); S.lineTo(0.4, -0.12); S.lineTo(0.28, -0.3); S.lineTo(0, -0.18); const g = new THREE.ShapeGeometry(S); b.add(g, { tint: 1, rough: 0.9 }, [0, 0, 0], [Math.PI / 2, 0, 0]).add(g, { tint: 1, rough: 0.9 }, [0, 0, 0], [-Math.PI / 2, 0, 0], [1, -1, 1]); } },
    /** what one still sees of them in the dark */ reyes: { tris: 16, make(b) { for (const s of [1, -1]) b.add(new THREE.OctahedronGeometry(1), { tint: 2, rough: 1, glow: 1 }, [s * 0.13, 0, 0], [0, 0, s * 0.35], [0.085, 0.045, 0.04]); } },
    rnight: { tris: 240, make: roof },
  },

  cast(c, e, v, loud) {
    const { x, z, tx, tz, form } = e, y = c.y(x, z), m = mem(c), k0 = 0.55 + 0.45 * loud; m.quiet = c.now;
    if (e.slot === 'a') { fold(c, x, z, false, loud); way(c, x, z, tx, tz, loud); fold(c, tx, tz, true, loud, 0.04); const g = c.y(tx, tz); c.later(0.1, () => { c.sprites.emit(CROSS, tx, g + 1.4, tz, 0, 0, 0, 1.5 * k0); c.decals.add(D.RING, tx, tz, 2.1, MINTC, 0.3, { p: 1, alpha: loud }); }); if (e.again) { c.decals.add(D.BURST, tx, tz, 2.4, MINTC, 0.26, { p: 1, alpha: loud }); act(c, 0.24, (k) => { const hd = Math.min(1, k * 3), tl = Math.max(0, k * 1.5 - 0.5); for (let q = 0; q < 2; q++) line(c, (u) => { const a = q * 3.14 + u * 3.3 + k; AT.x = tx + Math.sin(a) * 1.7; AT.z = tz + Math.cos(a) * 1.7; AT.y = g + 0.95; }, 14, tl, hd, 0.16 * k0, q ? MINT : HOT, 1); }); }
      if (form === 1 && !e.again) { const l = len2(tx - x, tz - z) || 1, sx = (tx - x) / l, sz = (tz - z) / l; let n = 6; for (const q of v.state.enemies) { const a = (q.x - x) * sx + (q.z - z) * sz, b = Math.abs((q.x - x) * sz - (q.z - z) * sx); if (a < 0 || a > l + 0.6 || b > 1.3 || n-- <= 0) continue; c.later(0.03 + a * 0.01, () => { const o = bodyOf(c, v, q); cross(c, o.x, o.y + 0.55 * o.s, o.z, e.dir, 1.1, loud); c.puff(SPARK, 3 * loud, o.x, o.y + 0.5 * o.s, o.z, 3, 1.6, 0.05); }); } } }
    else if (e.slot === 'b') { // for a moment there is a hole at both ends, and then the other one climbs out of it
      const r = form === 1 ? 2.6 : 1.8, near = v.state.enemies.filter((q) => len2(q.x - tx, q.z - tz) < r + 0.5).map((q) => q.id); for (const [px, pz, s] of [[x, z, 1.7], [tx, tz, r + 0.2]] as const) { const g = c.y(px, pz); c.decals.add(D.BLOTCH, px, pz, s * 1.3, BLACK, 0.5, { color2: MINTC, p: 1 }); c.decals.add(D.RING, px, pz, s + 0.5, MINTC, 0.36, { p: 1, alpha: loud }); act(c, 0.34, (k) => { for (let q = 0; q < 3; q++) { const a0 = q * 2.094 + k * 7, hd = Math.min(1, k * 3); brush(c, (u) => { const a = a0 + u * 2.4, rr = s * (1 - 0.75 * u) * (1 - 0.3 * k); AT.x = px + Math.sin(a) * rr; AT.z = pz + Math.cos(a) * rr; AT.y = g + 0.15 + u * 2.3; }, 12, Math.max(0, k * 1.8 - 0.8), hd, 0.3 * k0, NIGHT, 1, null, q ? DEEP : MINT, q * 0.3); } }); }
      way(c, x, z, tx, tz, loud, 0.3); way(c, tx, tz, x, z, loud * 0.8, 0.36);
      c.later(0.13, () => { fold(c, tx, tz, true, loud); c.sprites.emit(CROSS, tx, c.y(tx, tz) + 1.3, tz, 0, 0, 0, 2 * k0); quake(v, 0.16 * loud, x, z); let n = 5; for (const id of near) { const q = v.state.enemies.find((o) => o.id === id); if (!q || n-- <= 0) continue; const b = bodyOf(c, v, q); c.puff(SMOKE, 6 * loud, b.x, b.y + 0.4 * b.s, b.z, 2.2, 1.6, 0.3 * b.s, 1.1); feathers(c, 2, b.x, b.y + b.s, b.z, 0.3, loud); cross(c, b.x, b.y + 0.55 * b.s, b.z, e.dir, 1.25, loud);
        if (form === 2) act(c, (ABILITIES.tradeplaces.forms[1].v as { dur: number }).dur, (k) => { const o = v.state.enemies.find((w) => w.id === id); if (!o) return; const w = bodyOf(c, v, o), a = k < 0.9 ? 1 : (1 - k) * 10; line(c, (u) => { const s = u * 11 + c.now * 6, rr = 0.36 * u * w.s; AT.x = w.x + Math.sin(s) * rr; AT.z = w.z + Math.cos(s) * rr; AT.y = w.top + 0.35; }, 20, 0, 1, 0.07, MINT, a); }); } });
    } else if (e.slot === 'c') { const g = c.y(tx, tz), t = tipOf(c, v, e.by, 'hand'), ax = t.x, ay = t.y, az = t.z; act(c, 0.2, (k) => { const u = k * k * (3 - 2 * k), px = ax + (tx - ax) * u, pz = az + (tz - az) * u, py = ay + (g + 0.4 - ay) * u + 1.3 * Math.sin(u * 3.14); brush(c, (q) => { const w = Math.max(0, u - 0.3 * (1 - q)); AT.x = ax + (tx - ax) * w; AT.z = az + (tz - az) * w; AT.y = ay + (g + 0.4 - ay) * w + 1.3 * Math.sin(w * 3.14); }, 8, 0, 1, 0.3 * k0, NIGHT, 1, null, MINT, 0.3); c.sprites.emit(SMOKE, px, py, pz, 0, 0, 0, 0.8); }); c.later(0.2, () => { c.sprites.emit(P.pop, tx, g + 0.6, tz, 0, 0, 0, 2.2 * k0, WHITE, MINTC); c.wheel(SMOKE, 14 * loud, tx, tz, 0.5, 0.2, 6, 0.6, 1.5, 1.2); c.decals.add(D.RING, tx, tz, 4, MINTC, 0.35, { p: 1, alpha: loud }); }); }
    else { // three step out of him, each to his own side
      moment(c, x, y + 1, z, '#0b1030', MINT, loud); c.decals.add(D.BLOTCH, x, z, 4.6, BLACK, 0.8, { color2: MINTC, p: 1, alpha: k0 }); c.decals.add(D.BURST, x, z, 4.4, MINTC, 0.34, { p: 1, alpha: loud }); c.sprites.emit(P.rays, x, y + 1.3, z, 0, 0, 0, 3 * k0, col(HOT)); c.sprites.emit(CROSS, x, y + 1.3, z, 0, 0, 0, 3.6 * k0); c.wheel(FEATHER, 16 * loud, x, z, 0.5, 0.9, 5, 3, 2, 1.3); c.wheel(SMOKE, 14 * loud, x, z, 0.4, 0.3, 5, 1, 1, 1.2); c.flash(x, y + 1.6, z, MINT, 16 * loud, 8, 0.24); quake(v, 0.3 * loud, x, z);
      c.later(0.03, () => { m.quiet = c.now; for (const s of v.state.soldiers) if (s.kind === 'copy' && s.owner === e.by && len2(s.x - x, s.z - z) < 4) { way(c, x, z, s.x, s.z, loud, 0.34); fold(c, s.x, s.z, true, loud, 0.07); } });
    }
  },

  shots: {
    /** three black slivers; one sees the edge and the thread of mint behind it */
    knife(c, p, t, v) {
      const m = mem(c), L = v.localSlots.includes(p.owner) ? 1 : 0.55, l = Math.sqrt(p.vx * p.vx + p.vy * p.vy + p.vz * p.vz) || 1, k = 710000 + (p.id % 9000) * 2, s = p.crit ? 1.9 : 1.55; lookQ(p.vx, p.vy, p.vz, t.spin + 0.5); c.light.push(KNIFE, t.x, t.y, t.z, Q.x, Q.y, Q.z, Q.w, s, s, s, BLACK, MINTC, 0.9); c.trail(k, t.x - p.vx / l * 0.4, t.y - p.vy / l * 0.4, t.z - p.vz / l * 0.4, (p.crit ? 0.2 : 0.14) * (0.6 + 0.4 * L), BLACK, 0.16, RB.BRUSH, 0, 0.9); c.trail(k + 1, t.x, t.y, t.z, (p.crit ? 0.085 : 0.055) * (0.6 + 0.4 * L), p.crit ? WHITE : MINTC, 0.2, RB.STREAK, 1, 1);
      let q = m.knives.get(p.id); if (!q) m.knives.set(p.id, q = { x: 0, y: 0, z: 0, dx: 0, dz: 0, owner: p.owner, f: 0 }); q.x = t.x; q.y = t.y; q.z = t.z; q.dx = p.vx / l; q.dz = p.vz / l; q.f = m.n;
    },
    raven(c, p, t, v) {
      const L = v.localSlots.includes(p.owner) ? 1 : 0.55, yaw = Math.atan2(p.vx, p.vz), bank = 0.25 * Math.sin(t.age * 5 + t.seed * 9), y = t.y + 0.14 * Math.sin(t.age * 11 + t.seed * 6), s = 1.35; lookQ(p.vx, p.vy * 0.4, p.vz, bank); const qx = Q.x, qy = Q.y, qz = Q.z, qw = Q.w; c.light.push(BIRD, t.x, y, t.z, qx, qy, qz, qw, s, s, s, BLACK, MINTC, 1); const f = Math.sin(t.age * 23 + t.seed * 20) * 0.85 + 0.15;
      for (const w of [0, 1]) { const a = w ? Math.PI : 0, h = f / 2, cy = Math.cos(a / 2), sy = Math.sin(a / 2), cz = Math.cos(h), sz = Math.sin(h); mulQ(0, sy, 0, cy, 0, 0, sz, cz); mulQ(qx, qy, qz, qw, Q.x, Q.y, Q.z, Q.w); c.light.push(WING, t.x, y + 0.05, t.z, Q.x, Q.y, Q.z, Q.w, s, s, w ? -s : s, BLACK, MINTC, 1); } c.trail(730000 + p.id % 9000, t.x, y, t.z, 0.2 * (0.6 + 0.4 * L), MINTC, 0.22, RB.STREAK, 1, 0.8 * L); if (Math.random() < 3.5 * c.dt) c.sprites.emit(FEATHER, t.x, y, t.z, rnd(-0.5, 0.5), 0.3, rnd(-0.5, 0.5), 0.9);
      const m = mem(c); let q = m.knives.get(p.id); if (!q) { m.knives.set(p.id, q = { x: 0, y: 0, z: 0, dx: 0, dz: 0, owner: p.owner, f: 0 }); if (t.age < 0.08) c.puff(SMOKE, 3, t.x, y, t.z, 1, 1, 0.2); } q.x = t.x; q.y = y; q.z = t.z; q.dx = Math.sin(yaw); q.dz = Math.cos(yaw); q.f = m.n;
    },
  },

  zones: {
    /** A piece of night has been put down over the road. Whoever is in it is a pair of eyes */
    blackout(c, z, _k, v) {
      const mine = z.owner < 100 && v.localSlots.includes(z.owner), L = mine ? 1 : 0.55, left = z.dur - z.t, in_ = 1 - (1 - Math.min(1, z.t / 0.25)) ** 3, out = Math.min(1, left / 0.3), k = in_ * out; if (k <= 0.01) return; const y = c.y(z.x, z.z), R = z.r * k, s = (z.id * 0.37) % 1; for (let i = 0; i < 2; i++) c.decals.push(D.SHADOW, z.x, y, z.z, R / (i ? 1.02 : 1.1), z.r, s + i, i ? BLACK : MINTC, 1, 1, z.t, s, WHITE); c.decals.push(D.HAZE, z.x, y, z.z, R * 0.99, z.r, s, col(DUSK), 0.75, 0.5, z.t, s);
      yawQ(s * 6.283 + z.t * 0.07); c.rich.push(DOME, z.x, y - 0.1, z.z, Q.x, Q.y, Q.z, Q.w, R, R * 0.46, R, BLACK, MINTC, 0.9 + 0.25 * Math.sin(z.t * 3)); for (let q = 0; q < 2; q++) line(c, (u) => { const a = u * 6.283; AT.x = z.x + Math.sin(a) * R; AT.z = z.z + Math.cos(a) * R; AT.y = c.ground.y(AT.x, AT.z) + 0.1; }, 40, 0, 1, q ? 0.055 : 0.17, q ? HOT : DEEP, q ? 1 : 0.8, false);
      if (left < 1 && Math.floor(left * 8) % 2) line(c, (u) => { const a = u * 6.283; AT.x = z.x + Math.sin(a) * R * 0.94; AT.z = z.z + Math.cos(a) * R * 0.94; AT.y = c.ground.y(AT.x, AT.z) + 0.1; }, 40, 0, 1, 0.06, MINT, 1, false);
      let n = 14; for (const e of v.state.enemies) { if (len2(e.x - z.x, e.z - z.z) > z.r || n-- <= 0) continue; const b = bodyOf(c, v, e), blink = (c.now * 0.7 + e.id * 0.37) % 1 < 0.06 ? 0.15 : 1; yawQ(e.dir); const q = 0.9 + 0.5 * b.s; c.light.push(EYES, b.x + Math.sin(e.dir) * 0.34 * b.s, b.y + 0.72 * b.s, b.z + Math.cos(e.dir) * 0.34 * b.s, Q.x, Q.y, Q.z, Q.w, q, q * blink, q, BLACK, WHITE, 1.2); } if (Math.random() < 9 * c.dt * L) { const a = rnd(0, 6.28), r = z.r * Math.sqrt(Math.random()); c.sprites.emit(GLINT, z.x + Math.sin(a) * r, y + rnd(0.3, 1.6), z.z + Math.cos(a) * r, 0, 0.25, 0, 0.9); } if (Math.random() < 12 * c.dt) { const a = rnd(0, 6.28); c.sprites.emit(SMOKE, z.x + Math.sin(a) * R, y + 0.15, z.z + Math.cos(a) * R, Math.sin(a) * 0.5, 0.5, Math.cos(a) * 0.5, 0.9); }
    },
  },

  each(c, v, x) {
    const h = x as Hero, m = mem(c), i = h.id & 3, L = v.localSlots.includes(h.id) ? 1 : 0.55, k0 = 0.55 + 0.45 * L, px = h.px + (h.x - h.px) * v.alpha, pz = h.pz + (h.z - h.pz) * v.alpha, y = c.y(px, pz);
    if ((h.dashT > 0 || h.flags & HF.DASHING) && c.now - m.quiet > 0.2) { c.trail(720000 + i, px, y + 0.85, pz, 0.62 * k0, col(NIGHT), 0.3, RB.BRUSH, 0, 1); c.trail(720010 + i, px, y + 1.25, pz, 0.07, MINTC, 0.34, RB.STREAK, 1, 1); c.trail(720020 + i, px, y + 0.4, pz, 0.05, MINTC, 0.26, RB.STREAK, 1, 0.9); if (Math.random() < 30 * c.dt) c.sprites.emit(SMOKE, px + rnd(-0.3, 0.3), y + rnd(0.3, 1.2), pz + rnd(-0.3, 0.3), 0, 0.5, 0, 0.9); if (Math.random() < 9 * c.dt) c.sprites.emit(FEATHER, px, y + 1.1, pz, rnd(-1, 1), 1, rnd(-1, 1), 1); }
    if (h.againT > 0 && h.again === 1) { const r = 0.7 + 0.14 * Math.sin(c.now * 6), g = c.y(h.againX, h.againZ); for (let q = 0; q < 2; q++) line(c, (u) => { const a = c.now * 2.2 + q * 3.14 + u * 2.3; AT.x = h.againX + Math.sin(a) * r; AT.z = h.againZ + Math.cos(a) * r; AT.y = g + 0.1; }, 10, 0, 1, 0.07, MINT, L); } // the door back is open

    if (h.shotT !== m.shot[i]) { if (h.state === 'alive' && c.now - h.shotT < 0.3) fan(c, v, h, L); m.shot[i] = h.shotT; }

    if (m.frame === c.now) return; m.frame = c.now; m.n++;
    for (const [id, q] of m.knives) if (q.f < m.n - 1) { // in, or in the grass
      m.knives.delete(id); const F = v.localSlots.includes(q.owner) ? 1 : 0.55, g = c.ground.y(q.x, q.z); let hit = null as (typeof v.state.enemies)[number] | null, bd = 2.2; for (const e of v.state.enemies) { const d = (e.x - q.x) ** 2 + (e.z - q.z) ** 2; if (d < bd) { bd = d; hit = e; } } if (!hit) { c.sprites.emit(P.skirt, q.x, g + 0.1, q.z, 0, 0.4, 0, 0.6, c.dust); continue; }
      const b = bodyOf(c, v, hit), by = b.y + 0.55 * b.s, who = v.state.heroes[q.owner], back = q.dx * Math.sin(hit.dir) + q.dz * Math.cos(hit.dir) >= COS || !!who && (who.flags & HF.FOUR) !== 0; if (back && c.now - (m.cut.get(hit.id) ?? -9) > 0.14) { m.cut.set(hit.id, c.now); if (m.cut.size > 80) m.cut.clear(); cross(c, b.x, by, b.z, Math.atan2(q.dx, q.dz), 0.95 + 0.2 * b.s, F); c.puff(SPARK, 4 * F, b.x, by, b.z, 3.2, 2, 0.05); } else if (!back) c.sprites.emit(CROSS, b.x, by, b.z, q.dx, 0, q.dz, 0.8 * (0.6 + 0.4 * F)); }
    for (const s of v.state.soldiers) if (s.kind === 'copy') { let q = m.copies.get(s.id); if (!q) { m.copies.set(s.id, q = { x: s.x, z: s.z, owner: s.owner, f: 0 }); if (c.now - m.quiet > 0.4) fold(c, s.x, s.z, true, v.localSlots.includes(s.owner) ? 1 : 0.55); } q.x = s.x; q.z = s.z; q.f = m.n; } for (const [id, q] of m.copies) if (q.f < m.n) { m.copies.delete(id); fold(c, q.x, q.z, false, v.localSlots.includes(q.owner) ? 1 : 0.55); }
  },
};
