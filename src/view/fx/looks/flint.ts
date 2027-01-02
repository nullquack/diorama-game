/**
 * Flint: orange fire with a yellow heart. Everything of his begins small, with a spark, and is suddenly very large.
 * A snap of the fingers that runs along the ground · a run that leaves the road burning · a small cold flame with two eyes that everybody wants to see · the whole island lit up at once.
 * (His burning arrows and the fire on the ground are the ones everybody has. The glowing footprints are on the figure.)
 */
import * as THREE from 'three';
import { EF, HF, type Hero } from '@/sim/types';
import { shapeOf } from '@/content/shapes';
import { solid, type Look } from '../looks';
import { col, len2, rnd } from '../common';
import type { Core } from '../core';
import { D } from '../decals';
import { act, AT, bodyOf, brush, dustAlong, gather, line, memo, moment, quake, release, tipOf } from '../dolls';
import { bonfire, P, T } from '../recipes';
import { RB } from '../ribbons';
import { mulQ, Q, yawQ } from '../solids';
import { G, type SpriteDef } from '../sprites';
import type { ViewCtx } from '../../types';

const FIRE = '#ff7a1e', GOLDEN = '#ffd23c', EMBER = '#ea3a12', CHAR = '#5a1408', COLD = '#d8f2ff', BLUE = '#3f86ff', DEEP = '#10246e', WHITE = col('#ffffff');
const WISP = solid('wisp', true);
/** tongues of cold fire, and those of the hottest kind */
const BLUEFLAME: SpriteDef = { ...P.flame, color: '#e9f8ff', color2: '#2f6cf0' }, WHITEFLAME: SpriteDef = { ...P.flame, color: '#fffbe0', color2: '#ffb52e' };
const HITFIRE: SpriteDef = { ...P.crit, color: '#fff3b0', color2: EMBER }, HITCOLD: SpriteDef = { ...P.crit, color: '#ffffff', color2: '#1f56e0' };
/** a small light over somebody's head: it has seen the flame and wants it */
const LURED: SpriteDef = { ...P.flame, life: [0.28, 0.36], size: [0.2, 0.26], gravity: -0.6, wind: 0, turb: 0, ground: G.NONE, color: '#f2fbff', color2: '#3a78ff' };
interface Wisp { x: number; z: number; t: number; dur: number; seen: number; y: number; r: number; bad: boolean; yaw: number }
const mem = memo(() => ({ shot: [-1, -1, -1, -1], /** where he last snapped his fingers, what kind of fire it was, and how many it has lit so far */ snap: [0, 1, 2, 3].map(() => ({ x: 0, z: 0, t: -9, n: 0, form: 0, at: -1 })), wisps: new Map<number, Wisp>(), run: [-9, -9, -9, -9], lured: new Map<number, number>(), frame: -1 }));

/** one fire that goes up out of somebody: a star, a ring of tongues, soot. few = one of very many */
function small(c: Core, x: number, z: number, r: number, hot: boolean, few: boolean, loud: number): void {
  const y = c.y(x, z), F = hot ? WHITEFLAME : P.flame, k = r / 1.5; c.sprites.emit(HITFIRE, x, y + 0.6, z, 0, 1, 0, 1.35 * k, hot ? WHITE : null, hot ? col(FIRE) : null); c.decals.add(D.BURST, x, z, r * 1.45, col(hot ? '#fff0b0' : GOLDEN), 0.34, { p: 1, alpha: 0.5 + 0.5 * loud }); c.decals.add(D.SCORCH, x, z, r * 0.8, col('#6a4030'), 3.2, { p: 1 });
  c.wheel(F, few ? 3 : 7, x, z, 0.3, 0.1, r * 1.9, 1.6, 0, 1.7 * k, null, null, 0, 0.9); c.puff(F, few ? 1 : 3, x, y + 0.2, z, 0.4, 3, 0.15, 2.6 * k); if (few) return; c.decals.add(D.RING, x, z, r * 1.15, col(FIRE), 0.36, { p: 1, alpha: 0.5 + 0.5 * loud }); c.puff(P.ember, 5 * loud, x, y + 0.5, z, 2.4, 4, 0.4, 1.2); c.puff(P.soot, 2, x, y + 1, z, 0.5, 1.4, 0.2, 1); if (hot) c.sprites.emit(P.rays, x, y + 0.7, z, 0, 0, 0, 1.7 * k, WHITE);
}
/** the cold one goes off: everything blue-white, and a ring as far as it reached */
function coldBurst(c: Core, v: ViewCtx, x: number, z: number, r: number, loud: number, bad: boolean): void {
  const y = c.y(x, z); c.sprites.emit(HITCOLD, x, y + 1, z, 0, 1, 0, r * 0.95); c.sprites.emit(P.rays, x, y + 1, z, 0, 0, 0, r * 1.05, WHITE); c.decals.add(D.BURST, x, z, r * 1.35, col(COLD), 0.4, { p: 1, alpha: 0.5 + 0.5 * loud }); c.decals.add(D.RING, x, z, r, col(BLUE), 0.5, { p: 1 }); if (bad) c.decals.add(D.RING, x, z, r * 1.15, col(DEEP), 0.6, { p: 0.5, delay: 0.05 });
  for (const [s, n] of [[1, 11], [0.6, 7]] as const) c.wheel(BLUEFLAME, n * (0.5 + 0.5 * loud), x, z, 0.4, 0.1, r * 1.9 * s, 1.8, 0, 2.2 * (r / 2.4) * s, null, null, (1 - s) * 0.12, 1); c.puff(BLUEFLAME, 3, x, y + 0.3, z, 0.5, 4, 0.2, 3.1); c.puff(P.firefly, 12 * loud, x, y + 1, z, 4.5, 3.5, 0.4, 1.4, col(COLD), col(BLUE)); c.flash(x, y + 1.3, z, '#8fc4ff', 22 * loud, r + 5, 0.3); quake(v, 0.26 * loud, x, z);
}

export const look: Look = {
  solids: { wisp: { tris: 220, make(b) { // a flame the size of a fist (grown by what one can see from up here): dark edge, bright body, white heart, two eyes and a small open mouth
    const prof = (k: number): THREE.Vector2[] => [[0, -0.42], [0.20, -0.36], [0.33, -0.16], [0.335, 0.06], [0.22, 0.34], [0.09, 0.62], [0, 0.90]].map(([r, y]) => new THREE.Vector2(r ? r + k : 0, y + (y < 0 ? -k : k * 1.5))), bend = (g: THREE.BufferGeometry): THREE.BufferGeometry => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 0) { p.setX(i, p.getX(i) + 0.22 * y * y); p.setZ(i, p.getZ(i) * (1 - 0.1 * y)); } } return g; };
    const rim = bend(new THREE.LatheGeometry(prof(0.055), 8)), ix = rim.index!; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); } b.add(rim, { color: DEEP, rough: 1 });
    b.add(bend(new THREE.LatheGeometry(prof(0), 8)), { color: '#b4e2ff', rough: 1, glow: 1 }); for (const s of [1, -1]) b.add(new THREE.CircleGeometry(1, 7), { color: '#0c1440', rough: 1 }, [0.118 * s + 0.005, 0.03, 0.345], [0, 0.34 * s, 0], [0.058, 0.098, 1]).add(new THREE.CircleGeometry(1, 4), { color: '#ffffff', rough: 1, glow: 1 }, [0.118 * s + 0.028, 0.075, 0.362], [0, 0.34 * s, 0], [0.020, 0.026, 1]); b.add(new THREE.CircleGeometry(1, 6, Math.PI, Math.PI), { color: '#0c1440', rough: 1 }, [0, -0.085, 0.352], [0.1, 0, 0], [0.060, 0.050, 1]);
  } } },

  cast(c, e, v, loud) {
    const { x, z, dir, tx, tz } = e, y = c.y(x, z), sx = Math.sin(dir), sz = Math.cos(dir), i = e.by & 3, mine = loud > 0.9, m = mem(c), t = tipOf(c, v, e.by, 'hand'), px = t.x, py = t.y + 0.1, pz = t.z;
    if (e.slot === 'a') { // snap: a spark at his fingers, a streak along the ground, and then it is up to them how large it gets
      Object.assign(m.snap[i], { x: tx, z: tz, t: c.now, n: 0, form: e.form }); const ty = c.y(tx, tz), r = shapeOf('flareup', e.form, e.rank).r; c.sprites.emit(HITFIRE, px, py, pz, 0, 0, 0, 1.1, WHITE, col(FIRE)); c.sprites.emit(P.rays, px, py, pz, 0, 0, 0, 1.2, col('#fff0b0')); c.puff(P.spark, 7 * loud, px, py, pz, 3, 3, 0.1);
      act(c, 0.26, (k) => brush(c, (u) => { AT.x = px + (tx - px) * u; AT.z = pz + (tz - pz) * u; const g = c.y(AT.x, AT.z) + 0.25; AT.y = g + (py - g) * Math.max(0, 1 - u * 4) ** 2 + 0.16 * Math.abs(Math.sin(u * 16)); }, 16, Math.max(0, k * 2 - 1), Math.min(1, k * 2.2), 0.2 * (0.6 + 0.4 * loud), e.form === 2 ? GOLDEN : FIRE, 1, '#fffbe0', CHAR, 0.4)); for (let k = 1; k < 6; k++) { const u = k / 6; c.sprites.emit(P.flame, x + (tx - x) * u, c.y(x + (tx - x) * u, z + (tz - z) * u), z + (tz - z) * u, 0, 0.5, 0, 0.9, null, null, 0.11 * u); }
      c.later(0.1, () => { c.decals.add(D.RING, tx, tz, r, col(FIRE), 0.42, { p: 1, alpha: 0.5 + 0.5 * loud }); c.decals.add(D.BURST, tx, tz, r * 0.9, col(GOLDEN), 0.3, { p: 1, alpha: 0.7 * loud }); c.sprites.emit(P.star, tx, ty + 0.3, tz, 0, 1, 0, 1.5); c.puff(P.ember, 6 * loud, tx, ty + 0.3, tz, 3, 3.4, 0.4); });
    } else if (e.slot === 'b') { // off he goes, and the match strikes along the whole road
      m.run[i] = c.now; const d = len2(tx - x, tz - z), L = d > 1 ? d : 7.5, ex = x + sx * L, ez = z + sz * L; c.sprites.emit(HITFIRE, x + sx * 0.5, y + 0.9, z + sz * 0.5, sx, 0, sz, 1.9 * (0.6 + 0.4 * loud)); c.sprites.emit(P.rays, x, y + 0.9, z, sx, 0, sz, 2); c.decals.add(D.LINE, x + sx * L / 2, z + sz * L / 2, 1.35, col('#7a3a1e'), 1.2, { rot: dir, hz: L / 2 }); dustAlong(c, x, z, ex, ez, 8 * loud, 3); quake(v, 0.16 * loud, x, z);
      act(c, 0.5, (k) => { const hd = Math.min(1, k / 0.56), tl = Math.max(0, (k - 0.3) / 0.7) ** 1.2; for (const s of [-1, 1]) brush(c, (u) => { const w = 0.42 + 0.35 * u; AT.x = x + sx * L * u + sz * s * w; AT.z = z + sz * L * u - sx * s * w; AT.y = c.y(AT.x, AT.z) + 0.45 + 0.35 * Math.abs(Math.sin(u * 9 + s)); }, 14, tl, hd, 0.34 * (0.6 + 0.4 * loud), s > 0 ? FIRE : EMBER, 1, s > 0 ? '#fff3b0' : GOLDEN, CHAR, 0.3 + s * 0.2); });
      for (let k = 0; k <= 9; k++) { const u = k / 9; c.sprites.emit(P.flame, x + sx * L * u + rnd(-0.3, 0.3), c.y(x + sx * L * u, z + sz * L * u), z + sz * L * u + rnd(-0.3, 0.3), 0, 0.8, 0, k % 2 ? 2.7 : 1.9, null, null, u * 0.28, 1); } c.flash(x + sx * L / 2, y + 1.2, z + sz * L / 2, '#ff9a3c', 20 * loud, L * 0.8 + 3, 0.5, 0.1);
      if (e.form === 1) c.later(0.3, () => c.puff(P.spark, 9 * loud, ex, c.y(ex, ez) + 0.6, ez, 4, 4, 0.2)); // Two Strokes: it can be struck once more
    } else if (e.slot === 'c') { // he lets it go, it hops over there by itself
      const ty = c.y(tx, tz) + 1.1; gather(c, px, py, pz, 0.9, BLUE, 5, 0.1); c.sprites.emit(P.pop, px, py, pz, 0, 0, 0, 1.4, WHITE, col(BLUE)); act(c, 0.24, (k) => { const q = Math.min(1, k * 1.05), f = (u: number): void => { AT.x = px + (tx - px) * u; AT.z = pz + (tz - pz) * u; AT.y = py + (ty - py) * u + 1.9 * Math.sin(u * 3.1416); }; brush(c, f, 14, Math.max(0, q - 0.4), q, 0.22 * (0.6 + 0.4 * loud), BLUE, 1, '#ffffff', DEEP); f(q); face(c, v, AT.x, AT.y, AT.z, 0.7, k * 9, 0); }, 0);
    } else { // and then there is light
      const far = e.form === 2, X = far ? tx : x, Z = far ? tz : z, Y = c.y(X, Z), r = 7; moment(c, X, Y + 1, Z, '#7a4208', '#ffd24a', loud); if (far) { c.sprites.emit(HITFIRE, px, py, pz, sx, 0, sz, 1.4); act(c, 0.2, (k) => brush(c, (u) => { AT.x = px + (X - px) * u; AT.z = pz + (Z - pz) * u; AT.y = py + (Y + 0.6 - py) * u + 2.2 * Math.sin(u * 3.1416); }, 12, Math.max(0, k * 1.5 - 0.5), Math.min(1, k * 2), 0.34, FIRE, 1, '#fff3b0', CHAR)); }
      bonfire(c, X, Z, r); c.sprites.emit(HITFIRE, X, Y + 1.5, Z, 0, 1, 0, 4.2 * (0.6 + 0.4 * loud)); c.sprites.emit(P.rays, X, Y + 1.5, Z, 0, 0, 0, 4.6 * (0.6 + 0.4 * loud), col('#fff3b0')); c.toss(T.chip, 9 * loud, X, Y + 0.3, Z, 6, 9, col('#5a3626'), col('#2c1c1c')); quake(v, 0.6 * loud, X, Z);
      act(c, 0.62, (k) => { const q = 1 - (1 - Math.min(1, k * 1.5)) ** 2; for (let j = 0; j < 3; j++) { const o = j * 2.094 + 0.6, R = r * (0.35 + 0.6 * q); brush(c, (u) => { const a = o + k * 2.4 + u * 1.5; AT.x = X + Math.sin(a) * R; AT.z = Z + Math.cos(a) * R; AT.y = c.y(AT.x, AT.z) + 0.5 + 0.5 * u; }, 12, 0, 1, 0.5 * (1 - k * 0.4) * (0.6 + 0.4 * loud), j === 1 ? GOLDEN : FIRE, k < 0.6 ? 1 : 1 - (k - 0.6) * 2.5, '#fff8d0', CHAR, j * 0.3); } });
      if (e.form === 1) for (let j = 0; j < 9; j++) { const a = j / 9 * 6.2832, d = r * 0.8; c.later(0.1 + j * 0.03, () => { const gx = X + Math.sin(a) * d, gz = Z + Math.cos(a) * d; if (c.ground.edge(gx, gz) > 0) { c.sprites.emit(P.flame, gx, c.y(gx, gz), gz, 0, 1.4, 0, 3); c.puff(P.ember, 4 * loud, gx, c.y(gx, gz) + 0.5, gz, 1, 5, 0.2, 1.2); } }); } // Midsummer Night: fires all the way round
    }
  },

  zones: {
    /** the little cold flame. It bobs, looks about, and laughs before the end */
    wisp(c, z, k, v) {
      const m = mem(c), y = c.y(z.x, z.z), left = z.dur - z.t, loud = v.localSlots.includes(z.owner) ? 1 : 0.7, bad = v.state.heroes[z.owner]?.cF === 2; let w = m.wisps.get(z.id); if (!w) { m.wisps.set(z.id, w = { x: z.x, z: z.z, t: 0, dur: z.dur, seen: 0, y: 0, r: z.r, bad, yaw: 0 }); c.sprites.emit(HITCOLD, z.x, y + 1.1, z.z, 0, 0, 0, 1.5); c.decals.add(D.RING, z.x, z.z, z.r, col(BLUE), 0.5, { p: 1, alpha: loud }); c.flash(z.x, y + 1.2, z.z, '#8fc4ff', 9 * loud, z.r + 2, 0.3); m.wisps.forEach((q, id) => { if (c.now - q.seen > 1 && id !== z.id) m.wisps.delete(id); }); }
      const f = 1 - Math.exp(-12 * c.dt), ox = w.x, oz = w.z; w.x += (z.x - w.x) * f; w.z += (z.z - w.z) * f; w.t = z.t; w.dur = z.dur; w.seen = c.now; w.r = z.r; w.bad = bad; const grin = Math.max(0, 1 - left / 0.5), hop = grin > 0 ? Math.abs(Math.sin(left * 22)) * 0.45 : 0.14 * Math.sin(c.now * 3.4 + z.id), h = y + 1.15 + hop, size = (bad ? 1.35 : 1.1) * Math.min(1, z.t / 0.1) * (1 + 0.45 * grin * grin) * (1 + 0.05 * Math.sin(c.now * 13));
      face(c, v, w.x, h, w.z, size, c.now * (grin ? 26 : 2.6), (w.x - ox + w.z - oz) * 3); w.y = h;
      c.decals.push(D.LAMPLIGHT, w.x, y, w.z, z.r, z.r, c.now * 0.25, col('#8fc0ff'), (0.6 + 0.4 * loud) * Math.min(1, z.t / 0.2), k, z.t, 0.2); c.decals.push(D.TARGET, w.x, y, w.z, z.r, z.r, c.now * 0.5, col('#9fd0ff'), 0.85 * loud, 0.1, z.t, 0.4); c.decals.push(D.POOL, w.x, y, w.z, 1.7, 1.7, 0, col(BLUE), 0.75, 0.05, z.t, 0.3, col(COLD), 0.9);
      for (let n = Math.random() < 22 * c.dt ? 1 : 0; n > 0; n--) { c.sprites.emit(BLUEFLAME, w.x + rnd(-0.16, 0.16), h - 0.15 * size, w.z + rnd(-0.16, 0.16) - 0.1, 0, 1, 0, 1.0 * size); } if (Math.random() < 9 * c.dt) { const a = Math.random() * 6.28; c.sprites.emit(P.firefly, w.x + Math.sin(a) * 0.8, h + rnd(-0.4, 0.4), w.z + Math.cos(a) * 0.8, Math.cos(a) * 1.6, 0.6, -Math.sin(a) * 1.6, 1.1, col(COLD), col(BLUE)); }
      for (let q = 0; q < 2; q++) { const o = c.now * (3 + q) + q * 3; line(c, (u) => { const a = o + u * 1.7, R = 0.72 + 0.16 * q; AT.x = w!.x + Math.sin(a) * R * size; AT.z = w!.z + Math.cos(a) * R * size; AT.y = h + 0.25 * Math.sin(a * 2 + q * 2); }, 7, 0, 1, 0.06, q ? '#ffffff' : '#8fc0ff', 1); } v.engine.lights.flash(w.x, h, w.z, col('#7fb4ff'), 7 * loud, z.r + 2.5, 1.6);
    },
  },

  bursts: {
    flare(c, e, v, loud) {
      const m = mem(c), i = e.by & 3, h = v.state.heroes[e.by]; let cold: Wisp | undefined; m.wisps.forEach((w, id) => { if (w.dur - w.t < 0.3 && (w.x - e.x) ** 2 + (w.z - e.z) ** 2 < 0.8) { cold = w; m.wisps.delete(id); } }); if (cold) { coldBurst(c, v, e.x, e.z, e.r, loud, cold.bad); return; }
      const s = m.snap[i], own = c.now - s.t < 0.5 && h?.hero === 'flint'; if (!own) { small(c, e.x, e.z, e.r, false, v.state.enemies.length > 90, loud); return; } // from the middle outward, one after the other
      const d = len2(e.x - s.x, e.z - s.z), n = s.n++, few = n > 7 || loud < 0.9 && n > 3; if (n > 26) return; c.later(0.10 + 0.045 * d, () => { small(c, e.x, e.z, e.r, s.form === 2, few, loud); if (n < 4) { const y = c.y(e.x, e.z); c.flash(e.x, y + 1, e.z, s.form === 2 ? '#fff0b0' : '#ff9a3c', 14 * loud, e.r + 4, 0.28); quake(v, 0.14 * loud, e.x, e.z); } });
      if (s.form === 1 && n < 8) c.later(0.16 + 0.045 * d, () => { // Pass It On: it jumps to whoever stands near
        let k = 0; for (const q of v.state.enemies) { const r2 = (q.x - e.x) ** 2 + (q.z - e.z) ** 2; if (r2 < 0.5 || r2 > 9 || ++k > 2) continue; const b = bodyOf(c, v, q), bx = b.x, by = b.y + 0.5 * b.s, bz = b.z, y = c.y(e.x, e.z) + 0.6; act(c, 0.24, (u0) => brush(c, (u) => { AT.x = e.x + (bx - e.x) * u; AT.z = e.z + (bz - e.z) * u; AT.y = y + (by - y) * u + 1.3 * Math.sin(u * 3.1416); }, 9, Math.max(0, u0 * 1.7 - 0.7), Math.min(1, u0 * 2), 0.17, FIRE, 1, '#fff3b0', null)); c.sprites.emit(P.star, bx, by, bz, 0, 1, 0, 1, null, null, 0.1); } });
    },
  },

  each(c, v, x) {
    const h = x as Hero, m = mem(c), i = h.id & 3, a = v.alpha, px = h.px + (h.x - h.px) * a, pz = h.pz + (h.z - h.pz) * a, y = c.y(px, pz), loud = v.localSlots.includes(h.id) ? 1 : 0.6; if (h.shotT !== m.shot[i]) { if (m.shot[i] !== -1) release(c, v, h, FIRE, CHAR, '#fff3b0', true); m.shot[i] = h.shotT; }
    if (c.now - m.run[i] < 0.45 && (h.dashT > 0 || h.flags & HF.DASHING)) { c.trail(370000 + i, px, y + 0.8, pz, 0.62 * loud, col(FIRE), 0.34, RB.LIGHT, 1, 1); c.trail(370010 + i, px, y + 0.85, pz, 0.22, col('#fff3b0'), 0.26, RB.STREAK, 1, 1); for (let n = c.sprites.count(60 * c.dt); n > 0; n--) c.sprites.emit(P.flame, px + rnd(-0.3, 0.3), y + rnd(0.1, 1.1), pz + rnd(-0.3, 0.3), 0, 0.8, 0, 1.6); }
    if (m.frame === c.now) return; m.frame = c.now;
    if (m.wisps.size) { const on = Math.floor(c.now * 9) !== Math.floor((c.now - c.dt) * 9); for (const e of v.state.enemies) { if (e.held !== 4 || e.flags & EF.INSIDE) continue; let w: Wisp | undefined, bd = 400; m.wisps.forEach((q) => { const d = (q.x - e.x) ** 2 + (q.z - e.z) ** 2; if (d < bd) { bd = d; w = q; } }); if (!w) continue; const b = bodyOf(c, v, e), t = m.lured.get(e.id); if (t === undefined) { m.lured.set(e.id, c.now); c.sprites.emit(P.pop, b.x, b.top + 0.25, b.z, 0, 0, 0, 1, WHITE, col(BLUE)); c.streak(w.x, w.y, w.z, b.x, b.top + 0.2, b.z, 0.07, col('#8fc0ff'), 0.26); } if (on) c.sprites.emit(LURED, b.x, b.top + 0.2, b.z, 0, 0.2, 0, 1.1 + 0.25 * b.s); } } else if (m.lured.size) m.lured.clear();
  },
};
/** it always looks at whoever is watching, a little to the left, a little to the right */
function face(c: Core, v: ViewCtx, x: number, y: number, z: number, s: number, t: number, lean: number): void { const E = v.engine.camera.matrixWorld.elements, yaw = Math.atan2(E[8], E[10]), look = 0.35 * Math.sin(t * 0.6); yawQ(yaw + look); const { x: qx, y: qy, z: qz, w: qw } = Q, p = -0.35, r = 0.12 * Math.sin(t) - Math.max(-0.5, Math.min(0.5, lean)); mulQ(qx, qy, qz, qw, Math.sin(p / 2), 0, 0, Math.cos(p / 2)); mulQ(Q.x, Q.y, Q.z, Q.w, 0, 0, Math.sin(r / 2), Math.cos(r / 2)); c.rich.push(WISP, x, y, z, Q.x, Q.y, Q.z, Q.w, s * (1 + 0.06 * Math.sin(t * 5)), s * (1 - 0.06 * Math.sin(t * 5)), s, WHITE, WHITE); }
