/**
 * Rune: night-blue ink with violet light along its edge. Everything of his is one stroke of a brush, quick and final.
 * The drops, the full stop and the signs on the sky are drawn in ../dolls. Here: the line nobody gets past, the stroke that takes back what has happened, and how each of them begins.
 */
import * as THREE from 'three';
import type { Hero } from '@/sim/types';
import { shapeOf } from '@/content/shapes';
import { solid, type Look } from '../looks';
import { col, len2, rnd } from '../common';
import type { Core } from '../core';
import { D } from '../decals';
import { act, AT, blotShut, bodyOf, brush, gather, INKBLOB, INKDROP, inkSplash, j1, lastChapter, LILAC, line, memo, moment, MOTE, NIGHTINK, quake, release, RUNE, signLands, tipOf, VIOLET } from '../dolls';
import { P } from '../recipes';
import { RB } from '../ribbons';
import { Q, lookQ } from '../solids';
import type { ViewCtx } from '../../types';

const SPIKE = solid('inkspike'), WHITE = col('#ffffff'), INK = '#1a1050';
interface Back { x: number; z: number; t: number; n: number; s: number; y: number }
interface Strike { x: number; z: number; r: number; t: number; loud: number }
const mem = memo(() => ({ shot: [-1, -1, -1, -1], /** lines that are on the ground now, or were a moment ago */ lines: new Map<number, { x: number; z: number; t: number }>(), /** circles in which time has just been taken back, and who was in them */ strikes: [] as Strike[], back: new Map<number, Back>(), splash: 0, at: -1, frame: -1 }));

/** ink runs over the ground from him to where he points, a hand's breadth high */
function run(c: Core, x0: number, y0: number, z0: number, x1: number, z1: number, dur: number, loud: number, wide = 0.26): void {
  const g = c.y(x1, z1), f = (u: number): void => { AT.x = x0 + (x1 - x0) * u; AT.z = z0 + (z1 - z0) * u; const y = c.y(AT.x, AT.z) + 0.25; AT.y = y0 * (1 - u) * (1 - u) + Math.max(y, g) * (1 - (1 - u) * (1 - u)) + 0.3 * Math.sin(u * 3.14); };
  act(c, dur * 2, (k) => brush(c, f, 12, Math.max(0, k * 2 - 0.9), Math.min(1, k * 2), wide * (0.6 + 0.4 * loud), VIOLET, 1, '#f2e8ff', NIGHTINK, 0.7));
}
/** one stroke through a whole circle and everything in it: struck out */
function strike(c: Core, v: ViewCtx, x: number, z: number, r: number, dir: number, loud: number, k0: number): void {
  const E = v.engine.camera.matrixWorld.elements, rx = E[0], rz = E[2], l = len2(rx, rz) || 1, y = c.y(x, z), tilt = 0.24 * Math.cos(dir), L = r * 1.28, f = (o: number) => (u: number): void => { const s = (u * 2 - 1) * L; AT.x = x + rx / l * s - rz / l * (o + s * tilt); AT.z = z + rz / l * s + rx / l * (o + s * tilt); AT.y = y + 0.95 + 0.22 * Math.sin(u * 5) * (o ? 0.4 : 1); };
  act(c, 0.5, (k) => { const hd = Math.min(1, k / 0.22), tl = Math.max(0, (k - 0.42) / 0.58) ** 1.5; brush(c, f(0), 18, tl, hd, 0.50 * k0 * (0.6 + 0.4 * loud), VIOLET, k < 0.5 ? 1 : 1.4 - k * 0.9, '#ffffff', NIGHTINK, 0.55); line(c, f(0.55), 10, Math.min(0.98, tl + 0.1), hd * 0.92, 0.06, LILAC, 1); });
  c.decals.add(D.RING, x, z, r, col(LILAC), 0.42, { p: 1, alpha: 0.5 + 0.5 * loud }); c.decals.add(D.STAVES, x, z, r * 1.05, col(VIOLET), 0.7, { alpha: 0.8 * loud }); c.decals.push(D.SHADOW, x, y, z, r, r, 0, col(VIOLET), 0.8, 1, 0, 0.3); for (let i = 0; i < 2; i++) { f(0)(i); const px = AT.x, py = AT.y, pz = AT.z; c.later(i * 0.11, () => c.sprites.emit(INKBLOB, px, py, pz, 0, 1, 0, 1.3 * k0)); } c.wheel(RUNE, 6 * loud, x, z, r * 0.7, 0.5, -1.2, 1.6, -3, 1); c.flash(x, y + 1.4, z, '#a070ff', 12 * loud, r + 4, 0.22); quake(v, 0.16 * loud * k0, x, z);
}

export const look: Look = {
  cells: {
    /** two runes, cut with straight strokes; where the knife was pressed they carry the second colour */
    runeA(g) { const s = (w: number, a: string): void => { g.line([[-0.34, 0.82], [-0.34, -0.82]], w, a); g.line([[-0.34, -0.20], [0.46, -0.74]], w, a); g.line([[-0.34, 0.26], [0.46, -0.28]], w, a); }; s(0.34, g.SHADE2); s(0.19, g.LIT); s(0.07, g.HI); },
    runeB(g) { const s = (w: number, a: string): void => { g.line([[-0.36, 0.82], [-0.36, -0.82]], w, a); g.line([[-0.36, -0.82], [0.36, -0.42], [-0.30, -0.02], [0.42, 0.82]], w, a); }; s(0.34, g.SHADE2); s(0.19, g.LIT); s(0.07, g.HI); },
  },
  solids: { inkspike: { tris: 72, make(b) { // ink that stands up: four faces, bent like a flame, and the same a little larger turned inside out as the light round its edge
    const body = (k: number): THREE.BufferGeometry => { const R = [[0.16, -0.08], [0.20, 0.14], [0.135, 0.46], [0.065, 0.78], [0, 1.06]].map(([r, y]) => [r ? r + k : 0, r ? y : y + k * 2.2] as const), p: number[] = [], at = (i: number, j: number): [number, number, number] => { const [r, y] = R[i], a = j / 4 * 6.2832 + 0.4 * i * 0.4, bend = 0.30 * y * y; return [Math.sin(a) * r, y, Math.cos(a) * r * 1.25 + bend - 0.05]; }; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const q = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)]; const t = k ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]; for (const n of t) p.push(...q[n]); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; };
    b.add(body(0), { tint: 1, rough: 0.12 }).add(body(0.07), { tint: 2, rough: 0.9, glow: 1 });
  } } },

  cast(c, e, v, loud) {
    const { x, z, tx, tz, dir } = e, t = tipOf(c, v, e.by), px = t.x, py = t.y, pz = t.z, mine = loud > 0.9;
    c.sprites.emit(INKBLOB, px, py, pz, Math.sin(dir), 0, Math.cos(dir), 1.1); if (e.slot !== 'r') c.wheel(INKDROP, 5 * loud, px, pz, 0.1, 1.2, 1.6, 2.4);
    if (e.slot === 'a') run(c, px, py, pz, tx, tz, 0.17, loud, 0.2);
    else if (e.slot === 'b') { run(c, px, py, pz, tx, tz, 0.2, loud); const r = shapeOf('fullstop', 0, e.rank).r ?? 3.4; c.decals.add(D.SHADOW, tx, tz, r, col(VIOLET), 0.26, { alpha: 0.9 * loud }); c.later(0.18, () => { const y = c.y(tx, tz); c.sprites.emit(INKBLOB, tx, y + 0.3, tz, 0, 1, 0, 2.2); c.decals.add(D.RING, tx, tz, 2.2, col(LILAC), 0.4, { p: 1 }); c.wheel(INKDROP, 8 * loud, tx, tz, 0.2, 0.2, 2.6, 3.4, 0, 1.2); }); }
    else if (e.slot === 'c') {
      const r = shapeOf('strikeout', e.form, e.rank).r ?? 3, m = mem(c), go = (k: number): void => { strike(c, v, tx, tz, r, dir, loud, k); m.strikes.push({ x: tx, z: tz, r, t: c.now, loud }); };
      c.decals.add(D.SHADOW, tx, tz, r, col(VIOLET), 0.14, { alpha: 0.9 * loud }); gather(c, px, py, pz, 1.1, LILAC, 5, 0.1); c.later(0.08, () => go(1)); if (e.form === 2) c.later(2.06, () => go(0.75)); // And Again
    } else { const y = c.y(x, z); moment(c, x, y + 1, z, '#241a5e', '#b9a8ff', loud); lastChapter(c, x, z, loud); act(c, 0.7, (k) => { for (let i = 0; i < 3; i++) { const o = i * 2.094 + k * 7, f = (u: number): void => { const a = o + u * 3.4, d = 0.5 + 1.0 * u; AT.x = px + (x - px) * Math.min(1, u * 3) + Math.sin(a) * d; AT.z = pz + (z - pz) * Math.min(1, u * 3) + Math.cos(a) * d; AT.y = y + 0.4 + u * 4.6; }; brush(c, f, 14, Math.max(0, k * 1.7 - 0.7), Math.min(1, k * 2.2), 0.26 * (0.5 + 0.5 * loud), i ? VIOLET : LILAC, 1, '#f4eaff', NIGHTINK, i * 0.3); } }); if (mine) quake(v, 0.3, x, z); }
  },

  zones: {
    /** the line: drawn in less than a fifth of a second from one end to the other, and out of it stands ink, half as high as a man, with light along every edge */
    inkline(c, z, _k, v) {
      const sx = Math.sin(z.dir), sz = Math.cos(z.dir), hz = z.len / 2, t = z.t, left = z.dur - t, draw = Math.min(1, t / 0.18), dry = Math.min(1, left / 0.28), y = c.y(z.x, z.z), m = mem(c), far = v.localSlots.includes(z.owner) ? 1 : 0.75, wet = v.state.heroes[z.owner]?.aF === 2, hot = wet ? Math.max(0, 1 - left / 0.45) : 0; m.lines.set(z.id, { x: z.x, z: z.z, t: c.now });
      const seed = j1(z.id), m0 = Math.max(2, Math.ceil(z.len / 1.15)); for (let i = 0; i <= m0; i++) { const u = i / m0; if (u > draw) break; const l = (u * 2 - 1) * hz, end = i === 0 || i === m0, w = (i % 2 ? 0.14 : -0.14) * (end ? 0 : 1), ex = z.x + sx * l + sz * w, ez = z.z + sz * l - sx * w, R = (end ? 1.15 : 0.95 + 0.2 * j1(i * 1.9 + z.id)) * Math.min(1, (t - u * 0.18) / 0.07 + 0.3) * (1 + 0.25 * hot); c.decals.push(D.BLOTCH, ex, c.y(ex, ez), ez, R, R, 0, col(NIGHTINK), dry, 0.5, t, (seed + i * 0.37) % 1, col(hot > 0.3 ? LILAC : VIOLET), 1); }
      const n = Math.max(6, Math.round(z.len * 2.7)), push = 0.5 + 0.5 * Math.sin(c.now * 5); // two rows that stand against each other, so that it is a hedge and not a comb
      for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; if (u > draw) break; const age = t - u * 0.18, g = Math.min(1, age / 0.10), o = g * (1 + 0.5 * Math.sin(Math.min(1, age / 0.24) * Math.PI)) * dry, s = i % 2 ? 1 : -1, l = (u * 2 - 1) * hz, px = z.x + sx * l + sz * s * 0.16, pz = z.z + sz * l - sx * s * 0.16; if (c.ground.edge(px, pz) < 0 || o < 0.03) continue; const h = (0.72 + 0.55 * j1(i * 1.7 + z.id) + 0.10 * Math.sin(c.now * 6 + i * 1.9) + 0.35 * hot) * o, w = (0.92 + 0.3 * j1(i * 2.3)) * (0.7 + 0.3 * o), a = s * 0.55 + 0.2 * Math.sin(c.now * 3 + i); lookQ(sz * s * Math.cos(a) + sx * Math.sin(a), 0, -sx * s * Math.cos(a) + sz * Math.sin(a), 0); c.light.push(SPIKE, px, c.y(px, pz) - 0.04, pz, Q.x, Q.y, Q.z, Q.w, w, h, w, col(INK), col(hot > 0.2 ? '#e6d4ff' : '#b07cff'), (0.95 + 0.25 * push + hot) * (0.5 + 0.5 * far)); }
      const top = (u: number): void => { const l = (u * 2 - 1) * hz; AT.x = z.x + sx * l; AT.z = z.z + sz * l; AT.y = c.y(AT.x, AT.z) + 0.24 + 0.10 * Math.sin(u * z.len * 2.2 + c.now * 6); }; for (const q of [-1, 1]) line(c, (u) => { top(u); const w = 0.46 + 0.07 * Math.sin(u * z.len * 3 + c.now * 5 * q); AT.x += sz * w * q; AT.z -= sx * w * q; AT.y = c.y(AT.x, AT.z) + 0.12; }, 14, 0, draw, 0.06 * dry, hot > 0.3 ? '#f2e8ff' : '#c9a4ff', dry * (0.5 + 0.5 * far)); if (t < 0.24) { top(draw); c.sprites.emit(INKDROP, AT.x, AT.y + 0.3, AT.z, sx * 5 + rnd(-1, 1), rnd(2, 4), sz * 5 + rnd(-1, 1), 1.3); brush(c, top, 10, Math.max(0, draw - 0.6), draw, 0.55, VIOLET, 1, '#ffffff', NIGHTINK); }
      if (Math.random() < 9 * c.dt) { const l = rnd(-1, 1) * hz; c.sprites.emit(Math.random() < 0.25 ? RUNE : MOTE, z.x + sx * l, y + 0.7, z.z + sz * l, 0, 0.9, 0, 0.8); }
    },
  },

  bursts: {
    /** an inked monster has fallen, or the line goes off along its whole length */
    splash(c, e, v, loud) {
      const m = mem(c); if (m.at !== c.now) { m.at = c.now; m.splash = 0; } let wet = false; m.lines.forEach((l, id) => { if (c.now - l.t > 1) m.lines.delete(id); else if ((l.x - e.x) ** 2 + (l.z - e.z) ** 2 < 0.1) wet = true; }); if (!wet) { inkSplash(c, e.x, e.z, e.r, ++m.splash > 4 || v.state.enemies.length > 140); return; }
      const sx = Math.sin(e.dir), sz = Math.cos(e.dir), n = Math.max(3, Math.round(e.r * 1.5)); for (let i = 0; i < n; i++) { const l = ((i + 0.5) / n * 2 - 1) * e.r, px = e.x + sx * l, pz = e.z + sz * l, y = c.y(px, pz), dl = Math.abs(l) / e.r * 0.07; c.later(dl, () => { c.sprites.emit(P.crown, px, y + 0.6, pz, 0, 0, 0, 3.4, col('#a06cff')); c.decals.add(D.BLOTCH, px, pz, 1.9, col(NIGHTINK), 1, { color2: col(VIOLET) }); for (const s of [1, -1]) c.stroke(px, y + 0.5, pz, px + sz * s * 1.9, y + 0.5 + rnd(0, 0.7), pz - sx * s * 1.9, 0.22, col(VIOLET), 0.32); c.puff(INKDROP, 4 * loud, px, y + 0.6, pz, 4, 5.5, 0.2, 1.5); }); } const y = c.y(e.x, e.z); c.sprites.emit(P.crit, e.x, y + 0.8, e.z, 0, 1, 0, 2, col('#efe0ff'), col('#5a22d8')); c.flash(e.x, y + 1.2, e.z, '#a070ff', 15 * loud, e.r + 5, 0.25); quake(v, 0.24 * loud, e.x, e.z);
    },
    /** the full stop closes. With Exclamation Mark there is a stroke over the dot */
    blot(c, e, v, loud) { blotShut(c, e.x, e.z, e.r, loud); quake(v, 0.34 * loud, e.x, e.z); if (v.state.heroes[e.by]?.bF !== 2) return; const y = c.y(e.x, e.z) + 1.7; act(c, 0.5, (k) => { const q = Math.min(1, k * 4); brush(c, (u) => { AT.x = e.x; AT.z = e.z; AT.y = y + 5.2 - u * 4.6; }, 8, Math.max(0, k * 1.6 - 0.6), q, 0.62, VIOLET, 1, '#ffffff', NIGHTINK, 0.1); }); c.later(0.1, () => { c.decals.add(D.BURST, e.x, e.z, e.r * 1.8, col(LILAC), 0.36, { p: 1, alpha: loud }); c.sprites.emit(P.rays, e.x, y, e.z, 0, 0, 0, 3.4, col('#efe0ff')); }); },
    sign(c, e, v, loud) { signLands(c, e.x, e.z, e.r, loud); quake(v, 0.2 * loud, e.x, e.z); },
  },

  each(c, v, x) {
    const h = x as Hero, m = mem(c), n = h.id & 3; if (h.shotT !== m.shot[n]) { if (m.shot[n] !== -1) release(c, v, h, VIOLET, NIGHTINK, '#f2e8ff'); m.shot[n] = h.shotT; } if (m.frame === c.now) return; m.frame = c.now; if (!m.strikes.length && !m.back.size) return;
    // who is taken back slides along the road for a moment: a violet brush stroke follows it, and flat pictures of it stay where it was
    for (let i = m.strikes.length - 1; i >= 0; i--) { const s = m.strikes[i]; if (c.now - s.t > 0.12) { m.strikes.splice(i, 1); continue; } for (const e of v.state.enemies) if (!m.back.has(e.id) && m.back.size < 30 && (e.x - s.x) ** 2 + (e.z - s.z) ** 2 < s.r * s.r) { const b = bodyOf(c, v, e); m.back.set(e.id, { x: b.x, z: b.z, t: c.now, n: 0, s: b.s, y: b.y }); } }
    m.back.forEach((q, id) => {
      const e = v.state.enemies.find((p) => p.id === id); if (!e || c.now - q.t > 0.6) { m.back.delete(id); return; } const b = bodyOf(c, v, e), d = len2(b.x - q.x, b.z - q.z), h = 0.45 * b.s; if (d > 4.5) { c.streak(q.x, q.y + h, q.z, b.x, b.y + h, b.z, 0.26, col(VIOLET), 0.3); ghost(c, q.x, q.y + h, q.z, b.s); ghost(c, b.x, b.y + h, b.z, b.s); q.x = b.x; q.z = b.z; q.y = b.y; return; }
      c.trail(350000 + id, b.x, b.y + h, b.z, 0.26 + 0.20 * b.s, col(VIOLET), 0.34, RB.LIGHT, 1, 1); if (d > 0.75 || q.n === 0 && d > 0.15) { ghost(c, q.x, q.y + h, q.z, b.s); if (q.n++ === 0) c.puff(INKDROP, 3, q.x, q.y + h, q.z, 2, 3, 0.2, 1.2); q.x = b.x; q.z = b.z; q.y = b.y; }
    });
  },
};
/** a flat picture of somebody who is no longer there */
const GHOST = { ...INKBLOB, life: [0.3, 0.36] as const, size: [0.5, 0.56] as const, grow: 0.7, color: '#b58cff', color2: '#4a22b8', form: [7, 0.74, 0, 0.05] as const };
function ghost(c: Core, x: number, y: number, z: number, s: number): void { c.sprites.emit(GHOST, x, y, z, 0, 0, 0, 0.9 * s, WHITE, null); c.sprites.emit(GHOST, x, y, z, 0, 0, 0, 1.05 * s, col('#b58cff'), col('#4a22b8')); }
