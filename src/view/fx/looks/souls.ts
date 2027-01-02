/**
 * The Soul Lantern: small lights with a face. Whoever falls leaves one; it gets up, looks about, and swims home to the lantern. From there they are sent out again, each with a tail like a candle in a draught.
 * With one branch six of them become a knight, with the other two all of them come at once. In the great act a cage of light closes round the eight largest, like the one the lantern itself has.
 * Blue green like deep water, and it never makes a bang: it blooms, and is gone.
 */
import * as THREE from 'three';
import type { Enemy, Tower } from '@/sim/types';
import { solid, type Look } from '../looks';
import { col, len2, len3, rnd } from '../common';
import type { Core } from '../core';
import { D } from '../decals';
import { act, bodyOf, BODY, gather, memo, quake } from '../dolls';
import { P } from '../recipes';
import { RB } from '../ribbons';
import { lookQ, Q } from '../solids';
import { clamp01, Flock, h1, out3, pop, room, standing, tail } from '../towerkit';
import type { ViewCtx } from '../../types';

const SEA = '#3fe6d8', PALE = '#e6fff8', DEEP = '#12808c', NIGHT = '#10183c';
const WISP = solid('sowisp'), FLAME = { ...P.flame, life: [0.26, 0.45] as const, color: '#7ff5e4', color2: '#149aa6' }, MOTE = { ...P.firefly, color: PALE, color2: SEA }, HOOP = { ...P.pop, color: PALE, color2: SEA };
const flock = memo(() => new Flock(9, 0.03));
/** the lantern itself: a little higher with every level */
const lamp = (c: Core, t: Tower): number => c.y(t.x, t.z) + 1.35 + 0.32 * t.level;

/** one of them, looking where it goes */
function wisp(c: Core, x: number, y: number, z: number, dx: number, dy: number, dz: number, s: number, t: number): void { lookQ(dx, dy, dz, 0.25 * Math.sin(t * 9)); const k = 1 + 0.12 * Math.sin(t * 17); c.light.push(WISP, x, y, z, Q.x, Q.y, Q.z, Q.w, s / k, s / k, s * k, col(SEA), col(PALE), 1); }
/** it has arrived, and opens like a flower */
function bloom(c: Core, x: number, y: number, z: number, s: number): void { const k = room(c, 0.35); c.sprites.emit(HOOP, x, y, z, 0, 0, 0, 1.5 * s * (0.6 + 0.4 * k)); c.puff(FLAME, 3 * k, x, y - 0.1, z, 1.5 * s, 1.8, 0.15, 1.05 * s); c.puff(MOTE, 2 * k, x, y, z, 1.4, 2, 0.1, 1); }

/** A soul on its way home: it gets up, turns round once, and then it knows the way. */
function home(c: Core, x: number, z: number, t: Tower, n: number): void {
  const y0 = c.y(x, z), y1 = lamp(c, t), T = 0.8, l = len2(t.x - x, t.z - z) || 1, nx = -(t.z - z) / l, nz = (t.x - x) / l; c.puff(MOTE, 2, x, y0 + 0.3, z, 0.8, 1.4, 0.2, 1);
  for (let i = 0; i < n; i++) { const s0 = h1(x * 3 + i * 7), side = (i % 2 ? 1 : -1) * (0.9 + 1.3 * s0), late = i * 0.05, a0 = s0 * 6.28, at = (q: number, o: { x: number; y: number; z: number }): void => { const u = clamp01((q - 0.22) / 0.78), e = u * u * (3 - 2 * u), r = 0.35 * (1 - e) * Math.min(1, q * 6); o.x = x + (t.x - x) * e + nx * side * Math.sin(u * Math.PI) + Math.sin(a0 + q * 9) * r; o.z = z + (t.z - z) * e + nz * side * Math.sin(u * Math.PI) + Math.cos(a0 + q * 9) * r; o.y = y0 + 0.4 + 1.15 * out3(q * 3.2) + (y1 - y0 - 1.55) * e + 0.7 * Math.sin(u * Math.PI); };
    const A = { x: 0, y: 0, z: 0 }, B = { x: 0, y: 0, z: 0 }, big = n > 3 ? 0.85 : 1; act(c, T - late, (_k, q) => { const k = q / (T - late), s = big * 0.8 * pop(k / 0.15, 0.6) * (1 - 0.5 * clamp01((k - 0.85) / 0.15)); at(k, A); at(Math.max(0, k - 0.02), B); c.ribbons.begin(RB.LIGHT, 0.17 * s, col(SEA), 0.95, 1, s0); for (let j = 0; j <= 7; j++) { at(Math.max(0, k - 0.24 * (1 - j / 7)), B); c.ribbons.pt(B.x, B.y, B.z, 0.2 + 0.8 * j / 7, 0.1 + 0.9 * j / 7); } at(Math.max(0, k - 0.03), B); wisp(c, A.x, A.y, A.z, A.x - B.x, A.y - B.y + 1e-3, A.z - B.z, s, q + s0); }, late); }
  c.later(T, () => { c.sprites.emit(HOOP, t.x, y1, t.z, 0, 0, 0, 1.3); c.puff(MOTE, 2, t.x, y1, t.z, 0.8, 1, 0.2, 1); });
}
/** A cage like the lantern's own closes round somebody, and a thread goes back to where the light is kept. */
function cage(c: Core, v: ViewCtx, e: Enemy, t: Tower, hold: number): void {
  const OPEN = 0.24, n = 6, s0 = h1(e.id) * 6.28; c.later(OPEN, () => { bodyOf(c, v, e); c.sprites.emit(HOOP, BODY.x, BODY.y + 0.5 * BODY.s, BODY.z, 0, 0, 0, 2.4 * BODY.s); c.decals.add(D.RING, BODY.x, BODY.z, 1.5 * BODY.s, col(SEA), 0.4, { p: 1 }); });
  act(c, hold, (_k, q) => {
    if (e.hp <= 0) return; bodyOf(c, v, e); const R = 0.72 * BODY.s + 0.12, H = 1.25 * BODY.s + 0.45, on = pop(q / OPEN, 0.4), off = clamp01((q - hold + 0.35) / 0.35), up = H * (1 - off), dim = 1 - off, turn = s0 + q * 0.5;
    for (let i = 0; i < n; i++) { const a = turn + i / n * 6.283, sx = Math.sin(a), sz = Math.cos(a), drop = (1 - clamp01(q / OPEN)) * 2.2; c.ribbons.begin(RB.STREAK, 0.05 * dim + 0.01, col(i % 2 ? SEA : PALE), 1, 1); for (let j = 0; j <= 6; j++) { const u = j / 6, r = R * (u < 0.75 ? 0.86 + 0.22 * Math.sin(u / 0.75 * Math.PI) : Math.cos((u - 0.75) / 0.25 * 1.4)) * on; c.ribbons.pt(BODY.x + sx * r, BODY.y + 0.06 + drop + up * u, BODY.z + sz * r, 1, 0.7 + 0.3 * u); } }
    for (const [u, w] of [[0.06, 0.06], [0.74, 0.045]] as const) { c.ribbons.begin(RB.STREAK, w * dim, col(PALE), 1, 1); for (let j = 0; j <= 14; j++) { const a = j / 14 * 6.283, r = R * (u < 0.5 ? 0.92 : 0.88) * on; c.ribbons.pt(BODY.x + Math.sin(a) * r, BODY.y + 0.06 + up * u + (1 - clamp01(q / OPEN)) * 2.2, BODY.z + Math.cos(a) * r); } }
    wisp(c, BODY.x, BODY.y + up + 0.28 + 0.06 * Math.sin(q * 4), BODY.z, Math.sin(turn), 0.5, Math.cos(turn), 0.72 * dim * on, q); const y1 = lamp(c, t) + 0.4; c.ribbons.begin(RB.STREAK, 0.055 * dim * (0.7 + 0.3 * Math.sin(q * 11 + s0)), col(SEA), 1, 1); for (let j = 0; j <= 10; j++) { const u = j / 10, b = Math.sin(u * Math.PI); c.ribbons.pt(t.x + (BODY.x - t.x) * u + 0.14 * Math.sin(u * 9 - q * 7) * b, y1 + (BODY.y + up + 0.3 - y1) * u + 0.9 * b, t.z + (BODY.z - t.z) * u + 0.14 * Math.cos(u * 8 - q * 6) * b, 1, 0.5 + 0.5 * b); }
  });
}

export const look: Look = {
  shots: { soul: (c, p, t) => {
    const g = Math.abs(t.vy) > 3 && len3(t.vx, t.vy, t.vz) > 17 ? 16 : 0, F = flock(c), f = F.see(c, p, t), sway = 0.22 * Math.sin(t.age * 15 + t.seed * 9) * Math.min(1, t.age * 5), l = len2(t.vx, t.vz) || 1, ox = -t.vz / l * sway, oz = t.vx / l * sway, s = 0.95 * pop(t.age / 0.12, 0.5);
    if (f.n && !g) { f.p[0] = t.x + ox; f.p[2] = t.z + oz; } F.draw(c, f, 0.17, col(DEEP), 1, 0.9); F.draw(c, f, 0.1, col(SEA), 1); if (g) tail(c, t, g, 0.1, 0.1, col(PALE), 1, 1, RB.STREAK, 3); wisp(c, t.x + ox, t.y, t.z + oz, t.vx, t.vy, t.vz, s, t.age + t.seed);
  } },
  /** all of them at once, each at its own place in the crowd */
  lands: { soul: (c, e) => { const y = Math.max(e.y, c.y(e.x, e.z) + 0.3), k = room(c, 0.5); bloom(c, e.x, y, e.z, 1.25); c.decals.add(D.RIPPLE, e.x, e.z, (e.r || 1.6) * (0.5 + 0.5 * k), col(SEA), 0.45, { p: 1 }); if (k > 0.55) { c.flash(e.x, y + 0.5, e.z, SEA, 8 * k, 4, 0.2); c.decals.add(D.BURST, e.x, e.z, (e.r || 1.6) * 1.1, col(PALE), 0.28, { p: 1, alpha: 0.8 }); } } },
  each: (c) => flock(c).gone(c, (f) => { if (f.n && f.y < c.y(f.x, f.z) + 6) bloom(c, f.x + f.vx * 0.02, f.y, f.z + f.vz * 0.02, 0.95); }),
  tower: (c, e, v) => {
    if (e.k !== 'soul') return; const t = standing(v, e.id); if (!t) return; if (e.r > 0) { home(c, e.x, e.z, t, Math.min(5, Math.max(1, Math.round(e.r * 0.8)))); return; }
    let b: Enemy | null = null, bd = 0.8; for (const o of v.state.enemies) { const d = len2(o.x - e.x, o.z - e.z); if (o.hp > 0 && d < bd) { bd = d; b = o; } } if (b) cage(c, v, b, t, 3);
  },
  wake: (c, e, v) => { // he lifts the lantern: it goes dark around it, and a slow wave of light comes over the grass
    const t = standing(v, e.id), g = c.y(e.x, e.z), y = t ? lamp(c, t) + 0.6 : g + 3; gather(c, e.x, y, e.z, 5, PALE, 12, e.t); c.overlay.tone(e.x, g, e.z, NIGHT, 0.5, e.t + 0.5, e.r * 0.7); for (let i = 0; i < 2; i++) c.decals.add(D.RIPPLE, e.x, e.z, e.r * (0.5 + 0.5 * i), col(SEA), 0.9, { p: 1, delay: i * e.t * 0.5 });
    c.later(e.t, () => { c.sprites.emit(HOOP, e.x, y, e.z, 0, 0, 0, 6); c.decals.add(D.RING, e.x, e.z, e.r / 0.94, col(SEA), 0.7, { p: 1 }); c.flash(e.x, y, e.z, SEA, 22, e.r + 5, 0.6); c.puff(MOTE, 16, e.x, y, e.z, 6, 4, 0.6, 1.6); quake(v, 0.2, e.x, e.z); });
  },
  solids: { sowisp: { tris: 80, make(b) { // a drop of light with its nose in front: two eyes, and a tail that goes up in a point
    b.add(new THREE.SphereGeometry(0.26, 7, 4, 0, 6.2832, 0, 1.75).rotateX(Math.PI / 2), { tint: 1, rough: 0.5, glow: 1 }, [0, 0, 0.05], [0, 0, 0], 1, true).add(new THREE.ConeGeometry(0.255, 0.72, 7, 1, true).rotateX(-Math.PI / 2), { tint: 1, rough: 0.5, glow: 1 }, [0, 0.03, -0.34], [0.16, 0, 0], 1, true).add(new THREE.SphereGeometry(0.15, 5, 3), { tint: 2, rough: 0.4, glow: 1 }, [0, 0.14, 0.12]);
    for (const s of [-1, 1]) b.add(new THREE.PlaneGeometry(0.075, 0.13), { color: '#0c1a3a', rough: 1 }, [s * 0.1, 0.13, 0.285], [-0.5, s * 0.35, 0]);
  } } },
};
