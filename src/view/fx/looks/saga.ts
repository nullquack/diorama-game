/**
 * Saga: pale steel with gold in it. Where she has been something is left hanging in the air, and it is gold.
 * The strokes, the seam, the whirl and the moment she is whole again are drawn in ../dolls. Here: when and where, the cut that throws everything into the sky, and the guard that gives back what was thrown.
 */
import * as THREE from 'three';
import { HF, type Hero } from '@/sim/types';
import { shapeOf } from '@/content/shapes';
import type { Look } from '../looks';
import type { ViewCtx } from '../../types';
import { ARC } from '../arcs';
import { col, rnd } from '../common';
import type { Core } from '../core';
import { D } from '../decals';
import { act, AT, bodyOf, brush, CAUGHT, caught, dart, dustAlong, EDGE, GLAZE, GOLD, GOLD_DEEP, HANDS, LEAFGOLD, line, memo, mended, moment, NIGHTINK, quake, seamBurst, SHARD, STEEL, tipOf } from '../dolls';
import { P, T } from '../recipes';
import { RB } from '../ribbons';

const WHITE = col('#ffffff'), LIGHT = '#ffe9b0';
/** how far her guard reaches, as the rules have it */
const guardR = (rank: number): number => shapeOf('answer', 0, Math.max(1, rank)).r ?? 4.4;
interface Up { t: number; seen: number }
const mem = memo(() => ({ dart: [-9, -9, -9, -9], /** the last moment she had the blade up, or was in pieces */ guard: [-9, -9, -9, -9], broke: [-9, -9, -9, -9], rise: [-9, -9, -9, -9], /** monsters she threw up, and where such a throw has just been */ thrown: [] as { x: number; z: number; t: number }[], up: new Map<number, Up>(), dome: [0, 0, 0, 0], /** the seams that hung there a moment ago */ seams: [] as { x: number; z: number }[], frame: -1 }));

/** the cut from below: one broad half moon of gold out of the ground and up past her head. It stands across the way one looks, so that it is as broad whichever way she faces */
function rising(c: Core, v: ViewCtx, x: number, z: number, dir: number, loud: number): void {
  const E = v.engine.camera.matrixWorld.elements, rl = Math.hypot(E[0], E[2]) || 1, rx = E[0] / rl, rz = E[2] / rl, sx = Math.sin(dir), sz = Math.cos(dir), side = sx * rx + sz * rz < -0.2 ? -1 : 1, y = c.y(x, z), k0 = 0.55 + 0.45 * loud;
  const f = (R: number, out: number) => (u: number): void => { const a = -1.9 + u * 3.25, l = Math.cos(a) * R * side * 0.86, d = out + 0.9 * u; AT.x = x + sx * d + rx * l; AT.z = z + sz * d + rz * l; AT.y = y + Math.max(0.12, 1.75 + Math.sin(a) * R); };
  act(c, 0.5, (k) => { const hd = Math.min(1, 1 - Math.pow(1 - Math.min(1, k / 0.32), 2.2)), tl = Math.pow(Math.max(0, (k - 0.34) / 0.66), 1.5), a = k < 0.6 ? 1 : 1 - (k - 0.6) * 1.8; brush(c, f(2.55, 1.3), 20, tl, hd, 0.86 * k0, GOLD, a, '#ffffff', NIGHTINK, 0.42); line(c, f(3.15, 1.1), 14, Math.min(0.98, tl + 0.08), hd * 0.96, 0.08, STEEL, 1); line(c, f(1.8, 1.5), 14, Math.min(0.98, tl + 0.04), hd * 0.9, 0.06, '#ffffff', 1); });
}

/** what was thrown at her goes home: a flat half moon of gold that flies out and takes everything in its way */
function answerWave(c: Core, x: number, z: number, hz: number, dir: number, loud: number): void {
  const sx = Math.sin(dir), sz = Math.cos(dir), x0 = x - sx * hz, z0 = z - sz * hz, L = hz * 2, k0 = 0.6 + 0.4 * loud;
  act(c, 0.42, (k) => { const go = 1 - Math.pow(1 - Math.min(1, k / 0.62), 2), d0 = go * (L - 1.4), a = k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45, R = 1.9 + 0.9 * go, y = c.y(x0 + sx * d0, z0 + sz * d0) + 0.85; for (let i = 2; i >= 0; i--) { const back = i * 1.15 * Math.min(1, k * 4), d = Math.max(-0.5, d0 - back), cx = x0 + sx * d, cz = z0 + sz * d, r = R * (1 - 0.14 * i); brush(c, (u) => { const b = (u - 0.5) * 2.7; AT.x = cx + sx * Math.cos(b) * r + sz * Math.sin(b) * r; AT.z = cz + sz * Math.cos(b) * r - sx * Math.sin(b) * r; AT.y = y + 0.05 * i; }, 14, 0, 1, (i ? 0.16 : 0.62) * k0, i ? LIGHT : GOLD, a * (1 - 0.25 * i), i ? null : '#ffffff', i ? null : NIGHTINK, 0.2 + i * 0.3); } });
  c.decals.add(D.SEAM, x, z, 2.0, col(GOLD), 0.55, { rot: dir, hz: hz + 0.3, p: 1 }); dustAlong(c, x0, z0, x + sx * hz, z + sz * hz, 14 * loud, 4); c.sprites.emit(EDGE, x0 + sx * 0.8, c.y(x0, z0) + 1, z0 + sz * 0.8, sx, 0, sz, 2); c.sprites.emit(P.rays, x0 + sx, c.y(x0, z0) + 1, z0 + sz, sx, 0, sz, 2, col(LIGHT));
  for (let i = 0; i < 7 * loud; i++) { const s = rnd(-0.5, 0.5), v = rnd(8, 15); c.debris.spawn(SHARD, x0, c.y(x0, z0) + 1, z0, (sx + sz * s) * v, rnd(1, 4), (sz - sx * s) * v, col(STEEL), col(GOLD), 0.8, i * 0.01); } c.flash(x0 + sx * 2, c.y(x0, z0) + 1.5, z0 + sz * 2, '#ffd070', 16 * loud, hz + 5, 0.28);
}

export const look: Look = {
  solids: { blade: { tris: 48, make(b) { // a splinter of a sword: a long crooked kite with a ridge, the gold standing a little proud all round
    const P0 = [[-0.10, -0.62], [0.15, -0.48], [0.19, 0.06], [0.03, 0.72], [-0.17, 0.16]] as const, poly = (k: number, d: number): THREE.BufferGeometry => { const q = new THREE.Shape(); P0.forEach(([x, y], i) => { const px = x * (1 + k) + Math.sign(x) * k * 0.05, py = y * (1 + k * 0.35); if (i) q.lineTo(px, py); else q.moveTo(px, py); }); return new THREE.ExtrudeGeometry(q, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2); };
    b.add(poly(0, 0.10), { tint: 1, rough: 0.14 }).add(poly(0.34, 0.045), { tint: 2, rough: 0.3, glow: 1 });
  } } },

  cast(c, e, v, loud) {
    const { x, z, dir } = e, y = c.y(x, z), sx = Math.sin(dir), sz = Math.cos(dir), m = mem(c), i = e.by & 3, mine = loud > 0.9;
    if (e.slot === 'a') { m.dart[i] = c.now; dart(c, x, z, dir, loud); c.decals.add(D.LINE, (x + e.tx) / 2, (z + e.tz) / 2, 1.2, c.dust, 0.6, { rot: dir, hz: Math.max(1.5, Math.hypot(e.tx - x, e.tz - z) / 2), alpha: 0.5 + 0.4 * loud }); quake(v, 0.14 * loud, x, z); }
    else if (e.slot === 'b') { // down for a tenth of a second, and then everything goes up
      c.decals.add(D.RING, x, z, 1.7, col(LIGHT), 0.2, { p: 1, alpha: loud }); m.rise[i] = c.now;
      c.later(0.08, () => { rising(c, v, x, z, dir, loud); const fx = x + sx * 2, fz = z + sz * 2; c.decals.add(D.SEAM, fx, fz, 1.6, col(GOLD), 0.5, { rot: dir, hz: 2.3, p: 1, alpha: 0.5 + 0.5 * loud }); c.decals.add(D.BURST, fx, fz, 4.2, col(LIGHT), 0.36, { p: 1, alpha: loud }); c.sprites.emit(P.rays, fx, c.y(fx, fz) + 0.8, fz, 0, 1, 0, 2.3 * (0.6 + 0.4 * loud), col(LIGHT)); dustAlong(c, x, z, x + sx * 4, z + sz * 4, 14 * loud, 3.6, 1.25); c.toss(T.pebble, 7 * loud, fx, c.y(fx, fz) + 0.1, fz, 2.4, 8.5, c.dustDark, c.dust); c.puff(LEAFGOLD, 10 * loud, fx, c.y(fx, fz) + 0.6, fz, 1.6, 6.5, 0.9, 1.1); c.flash(fx, y + 1.6, fz, '#ffd880', 15 * loud, 8, 0.24); quake(v, 0.3 * loud, x, z); });
    } else if (e.slot === 'c') { // the blade comes up with a clear sound
      const t = tipOf(c, v, e.by); c.sprites.emit(P.clang, t.x, t.y, t.z, 0, 1, 0, 2.4, WHITE, col(GOLD_DEEP)); c.sprites.emit(P.pop, x, y + 1.1, z, 0, 0, 0, 2.6, WHITE, col(GOLD)); c.decals.add(D.RING, x, z, guardR(e.rank), col(GOLD), 0.45, { p: 1, alpha: 0.5 + 0.5 * loud }); c.flash(x, y + 1.4, z, '#ffe0a0', 8 * loud, 6, 0.2); m.guard[i] = c.now;
      if (e.form === 2) for (const w of v.state.towers) if ((w.x - x) ** 2 + (w.z - z) ** 2 < 36) { const h = c.y(w.x, w.z); c.decals.add(D.RING, w.x, w.z, 1.9, col(GOLD), 0.6, { p: 1, delay: 0.06 * Math.hypot(w.x - x, w.z - z) * 0.5 }); c.wheel(LEAFGOLD, 7, w.x, w.z, 1, 0.3, 0.1, 3.4, 1.4, 1.1, null, null, 0.1); c.sprites.emit(P.clang, w.x, h + 2.2, w.z, 0, 1, 0, 1.5, WHITE, col(GOLD), 0.12); }
    } else { moment(c, x, y + 1, z, '#1d3a5f', LIGHT, loud); c.decals.add(D.RING, x, z, 3.4, col(LIGHT), 0.4, { p: 1, alpha: loud }); c.wheel(P.glint, 9 * loud, x, z, 1.7, 0.8, -3.2, 0.6, 1.4, 1.2, WHITE); c.flash(x, y + 1.4, z, '#ffe9b0', 9 * loud, 7, 0.35); if (mine) quake(v, 0.2, x, z); } // a breath in; the blade breaks a moment later (../dolls, BREAK)
  },

  bursts: {
    /** the gold goes off where it hung, or the guard lets go of all it has caught: both come as a line, and only she knows which */
    seam(c, e, v, loud) { const m = mem(c), g = c.now - m.guard[e.by & 3]; if (g < 0.35 && Math.abs(e.r - 4.5) < 0.9 && !m.seams.some((z) => (z.x - e.x) ** 2 + (z.z - e.z) ** 2 < 0.2)) answerWave(c, e.x, e.z, e.r, e.dir, loud); else seamBurst(c, e.x, e.z, e.r, e.dir, loud); quake(v, 0.26 * loud, e.x, e.z); },
    /** whole again, or Mirror Steel: the answer in every direction */
    shards(c, e, v, loud) {
      const m = mem(c), i = e.by & 3; if (c.now - m.broke[i] < 0.5) { mended(c, e.x, e.z, e.r, loud); quake(v, 0.5 * loud, e.x, e.z); return; }
      const { x, z, r } = e, y = c.y(x, z); c.arcs.add(ARC.ROUND, -1, x, y + 1, z, e.dir, r, Math.PI * 1.02, 1, 0.44, col(GOLD), col(GLAZE), 0.5 + 0.5 * loud); c.decals.add(D.BURST, x, z, r * 1.1, col(LIGHT), 0.42, { p: 1 }); c.decals.add(D.RING, x, z, r, col(GOLD), 0.5, { p: 1 }); c.sprites.emit(EDGE, x, y + 1, z, 0, 1, 0, 2.6); c.sprites.emit(P.rays, x, y + 1, z, 0, 0, 0, 2.6, col(LIGHT));
      for (let k = 0; k < 12; k++) { const a = k / 12 * 6.2832 + e.dir, v0 = 12; if (loud < 0.9 && k % 2) continue; c.streak(x + Math.sin(a) * 1.2, y + 0.9, z + Math.cos(a) * 1.2, x + Math.sin(a) * r, y + 0.9, z + Math.cos(a) * r, 0.11, col(k % 3 ? LIGHT : STEEL), 0.26); if (k % 2 === 0) c.debris.spawn(SHARD, x, y + 1, z, Math.sin(a) * v0, 2, Math.cos(a) * v0, col(STEEL), col(GOLD), 0.8); } c.wheel(P.skirt, 9 * loud, x, z, 1, 0.15, 5, 0.5, 0, 1.2, c.dust); c.flash(x, y + 1.5, z, '#ffd880', 18 * loud, r + 5, 0.3); quake(v, 0.34 * loud, x, z);
    },
    /** something leaves the ground. Under hers there is gold; anybody else's is dust */
    liftoff(c, e, v, loud) { const hers = v.state.heroes[e.by]?.hero === 'saga', y = c.y(e.x, e.z), r = 0.7 + e.r; c.decals.add(D.BURST, e.x, e.z, r * 1.5, hers ? col(LIGHT) : c.dust, 0.3, { p: hers ? 1 : 0, alpha: loud }); c.wheel(P.skirt, 5, e.x, e.z, 0.3, 0.12, 2.4, 0.5, 0, 1, c.dust); if (!hers) return; const m = mem(c); m.thrown.push({ x: e.x, z: e.z, t: c.now }); if (m.thrown.length > 40) m.thrown.shift(); c.wheel(LEAFGOLD, 5 * loud, e.x, e.z, r * 0.6, 0.2, 0.2, 5, 1.2, 1); c.streak(e.x, y + 0.1, e.z, e.x, y + 2.6, e.z, 0.14, col(GOLD), 0.28); },
    /** and comes down again, hard */
    landing(c, e, v, loud) { const own = v.state.heroes[e.by]?.hero, hers = own === 'saga', hard = hers && v.state.heroes[e.by].bF === 2, r = Math.max(0.9, e.r), y = c.y(e.x, e.z); c.decals.add(D.CRACK, e.x, e.z, r * (hard ? 1.5 : 1.15), c.dustDark, 1.6); c.decals.add(D.BURST, e.x, e.z, r * (hard ? 2.4 : 1.6), hers ? col(LIGHT) : c.dust, 0.34, { p: hers ? 1 : 0, alpha: loud }); c.wheel(P.skirt, 7, e.x, e.z, 0.3, 0.12, 3.2, 0.4, 0, 1.1, c.dust); c.sprites.emit(hard ? P.crit : P.star, e.x, y + 0.35, e.z, 0, 1, 0, hard ? 1.5 : 1.2, hers ? col('#fff6d0') : null, hers ? col(GOLD_DEEP) : null); if (hard) { c.toss(T.pebble, 5, e.x, y + 0.1, e.z, 3.4, 5, c.dustDark, c.dust); c.decals.add(D.RING, e.x, e.z, r * 1.8, col(GOLD), 0.36, { p: 1 }); quake(v, 0.16 * loud, e.x, e.z); } },
  },

  each(c, v, x) {
    const h = x as Hero, m = mem(c), i = h.id & 3, a = v.alpha, px = h.px + (h.x - h.px) * a, pz = h.pz + (h.z - h.pz) * a, y = c.y(px, pz), loud = v.localSlots.includes(h.id) ? 1 : 0.55;
    if (h.flags & HF.SHARDS) m.broke[i] = c.now;
    if ((h.dashT > 0 || h.flags & HF.DASHING) && c.now - m.dart[i] < 0.5) { c.trail(320000 + i, px, y + 0.95, pz, 0.72 * (0.6 + 0.4 * loud), col(GOLD), 0.36, RB.LIGHT, 1, 1); c.trail(320010 + i, px, y + 1.0, pz, 0.24, WHITE, 0.3, RB.STREAK, 1, 1); c.trail(320020 + i, px, y + 1.5, pz, 0.07, col(GLAZE), 0.34, RB.STREAK, 1, 1); if (Math.random() < 40 * c.dt) c.puff(LEAFGOLD, 1, px, y + 1, pz, 1.6, 1.4, 0.2, 1.1); }
    // ---- the guard: thin gold round her, as far as it catches. Three hoops of one ball that turn through each other, and light running along the ground line
    const on = (h.flags & HF.CATCHING) !== 0; m.dome[i] += ((on ? 1 : 0) - m.dome[i]) * (1 - Math.exp(-(on ? 18 : 12) * c.dt)); if (on) m.guard[i] = c.now; const k = m.dome[i];
    if (k > 0.03) {
      const R = guardR(h.cR) * (0.86 + 0.14 * k), w = 0.050 * (0.7 + 0.3 * loud), t = c.now * 1.5; for (let q = 0; q < 3; q++) { const lean = 0.95 - q * 0.42, turn = t * (q & 1 ? -1 : 1) + q * 2.1, cl = Math.cos(lean), sl = Math.sin(lean), ct = Math.cos(turn), st = Math.sin(turn), f = (u: number): void => { const b = (u - 0.5) * Math.PI, X = Math.sin(b) * R, Y = Math.cos(b) * sl * R, Z = Math.cos(b) * cl * R; AT.x = px + X * ct + Z * st; AT.z = pz - X * st + Z * ct; AT.y = y + 0.15 + Y * 0.92; }; line(c, f, 20, 0, 1, w, q ? GOLD : LIGHT, k * 0.9, false); const g = (c.now * 0.9 + q * 0.33) % 1; line(c, f, 6, Math.max(0, g - 0.14), g, w * 2.6, '#ffffff', k); }
      c.decals.push(D.SHADOW, px, y, pz, R, R, c.now * 0.5, col(GOLD), 0.62 * k * (0.5 + 0.5 * loud), 1, c.now, 0.2); const b = tipOf(c, v, h.id); if (Math.random() < 10 * c.dt) c.sprites.emit(P.glint, b.x, b.y, b.z, 0, 0.3, 0, 1, col(LIGHT));
    }
    // ---- while she hangs up there: a broken ring of gold on the ground says where she will come down
    const hover = HANDS[i].live ? HANDS[i].up : 0; if (hover > 0.25) { c.decals.push(D.SHADOW, px, y, pz, 1.1, 1.1, c.now, col(GOLD), 0.8 * Math.min(1, hover), 1 - hover * 0.25, c.now, 0.6); if (c.now - m.rise[i] < 0.5) c.trail(320030 + i, px, y + hover + 0.4, pz, 0.5, col(GOLD), 0.3, RB.LIGHT, 1, 1); }
    if (m.frame === c.now) return; m.frame = c.now; for (const q of CAUGHT) { const b = tipOf(c, v, q.by); caught(c, q.x, c.y(q.x, q.z) + 1.3, q.z, b.x, b.y, b.z); } CAUGHT.length = 0; m.seams.length = 0; for (const z of v.state.zones) if (z.kind === 'seam') m.seams.push({ x: z.x, z: z.z });
    for (const e of v.state.enemies) { if (e.held !== 2) continue; let q = m.up.get(e.id); if (!q) { const n = m.thrown.findIndex((p) => c.now - p.t < 0.3 && (p.x - e.x) ** 2 + (p.z - e.z) ** 2 < 1.2); if (n < 0) continue; m.thrown.splice(n, 1); m.up.set(e.id, q = { t: 0, seen: 0 }); } q.t += c.dt; q.seen = c.now; const b = bodyOf(c, v, e), g = c.ground.y(b.x, b.z), r = 0.45 + 0.5 * b.s; c.decals.push(D.SHADOW, b.x, g, b.z, r, r, c.now * 1.4, col(GOLD), 0.85, 0.9, q.t, 0.4); for (let p = 0; p < 2; p++) { const o = c.now * 7 + p * 3.14, rr = r * (1 - 0.1 * p), yy = b.y - 0.12 - 0.3 * p; line(c, (u) => { const w = o + u * 2.6; AT.x = b.x + Math.sin(w) * rr; AT.y = yy; AT.z = b.z + Math.cos(w) * rr; }, 7, 0, 1, 0.075 - 0.02 * p, p ? LIGHT : GOLD, 1); } }
    m.up.forEach((q, id) => { if (q.seen !== c.now) m.up.delete(id); });
  },
};
