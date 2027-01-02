/**
 * Linnea: leaf green and pale moonlight. Everything of hers flies straight and clean and something grows where it lands.
 * Arrows with a green tail · an arrow that takes root · a crescent that hangs over whoever is hunted · arrow rain in green · the Wild Hunt with leaves, or with rime.
 */
import * as THREE from 'three';
import { EF, type Hero } from '@/sim/types';
import { ABILITIES } from '@/content/heroes';
import { solid, type Look } from '../looks';
import type { ViewCtx } from '../../types';
import { col, len3, rnd } from '../common';
import type { Core } from '../core';
import { D } from '../decals';
import { act, AT, bodyOf, brush, gather, j1, memo, moment, quake, release, tipOf } from '../dolls';
import { P, PLAYER, T } from '../recipes';
import { RB } from '../ribbons';
import { SH } from '../shapes';
import { lookQ, mulQ, Q } from '../solids';
import { G, type SpriteDef } from '../sprites';

const LEAF = '#8fe02e', PALE = '#eaffb8', DEEP = '#16351f', MOSS = '#3f7a2a', BARK = '#8a5f3c', BARK2 = '#5f9a34', RIME = '#cfeaff';
const ROOT = solid('root'), MOON = solid('moon'), WHITE = col('#ffffff');
const LEAVES: SpriteDef = { ...P.leaf, life: [0.8, 1.5], color: '#b9ec4a', color2: '#5f9f26' };
/** arrows on their way up, seen as lines only */
const SHEAF: SpriteDef = { ...P.spark, life: [0.3, 0.38], size: [0.06, 0.09], gravity: 0, drag: 0.5, stretch: 0.2, ground: G.NONE, color: '#fdffe6', color2: LEAF };
const RING: SpriteDef = { ...P.pop, color: '#ffffff', color2: LEAF };

interface Held { t: number; gone: number; x: number; y: number; z: number; s: number; air: number; seen: number }
interface Mark { t: number; x: number; y: number; z: number; s: number; seen: number; by: number }
interface Walk { at: Float32Array; x: number; z: number; seen: number }
const CAP = 120;
const mem = memo(() => ({ /** where root arrows landed lately */ hits: [] as { x: number; z: number; t: number }[], roots: new Map<number, Held>(), marks: new Map<number, Mark>(), walks: new Map<number, Walk>(), idle: [] as Walk[], stags: new Map<number, { shot: number; step: number }>(), shot: [-1, -1, -1, -1], frame: -1, last: -1 }));

/** six roots round a place, bent in over what stands there: k = how far they are out, 0..1 */
function roots(c: Core, x: number, y: number, z: number, r: number, h: number, k: number, n: number, seed: number, lean = 1): void {
  for (let i = 0; i < n; i++) { const a = (i + 0.5 * j1(seed + i)) / n * 6.2832 + seed, q = Math.min(1, Math.max(0, k * 1.5 - j1(seed * 3 + i) * 0.5)), o = q * (1 + 0.28 * Math.sin(q * Math.PI)), w = (0.75 + 0.5 * j1(seed * 7 + i)); if (o < 0.02) continue; const px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r; lookQ(-Math.sin(a + 0.35 * (i % 2 ? 1 : -1)) * lean, 0, -Math.cos(a + 0.35 * (i % 2 ? 1 : -1)) * lean, 0); c.light.push(ROOT, px, y - 0.06 - 0.25 * (1 - q), pz, Q.x, Q.y, Q.z, Q.w, h * 0.85 * (0.5 + 0.5 * o), h * o * w, h * 0.9 * o, col(BARK), col(BARK2), 0.25); }
}
/** they come out of the earth here, and go back: where the arrow struck */
function sprout(c: Core, x: number, z: number, r: number, h: number, n: number, dur: number): void { const y = c.y(x, z), s = Math.random() * 9; act(c, dur, (_k, t) => roots(c, x, y, z, r, h, Math.min(1, t / 0.15) * Math.min(1, (dur - t) / 0.3), n, s, -0.6)); }

function arrowStreak(c: Core, x: number, y: number, z: number, vx: number, vy: number, vz: number, t: number, w: number, color: string, g: number): void { c.ribbons.begin(RB.STREAK, w, col(color), 1, 1); for (let i = 0; i <= 5; i++) { const q = t * (1 - i / 5); c.ribbons.pt(x - vx * q, y - vy * q - 0.5 * g * q * q, z - vz * q, 1, i === 5 ? 0.4 : 0.03 + 0.21 * i); } }

/** the crescent: it hangs over the hunted one, turns slowly, and faces whoever looks */
function crescent(c: Core, v: ViewCtx, x: number, y: number, z: number, size: number, turn: number, color: string, glow: number): void { const q = v.engine.camera.quaternion; mulQ(q.x, q.y, q.z, q.w, 0, 0, Math.sin(turn / 2), Math.cos(turn / 2)); c.light.push(MOON, x, y, z, Q.x, Q.y, Q.z, Q.w, size, size, size, col(color), col(DEEP), glow); }

export const look: Look = {
  solids: {
    root: { tris: 104, make(b) { // a tapered root: out of the ground at the origin, up, and over toward +z; one young leaf
      const pts = [[0, -0.10, -0.06], [0, 0.20, 0.00], [0.03, 0.50, 0.03], [-0.02, 0.78, 0.13], [0.02, 0.98, 0.30], [0.00, 1.06, 0.52], [-0.03, 0.98, 0.70]].map((p) => new THREE.Vector3(...p as [number, number, number]));
      const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 9, 1, 5, false), pos = g.attributes.position, mid = new THREE.Vector3(), path = new THREE.CatmullRomCurve3(pts); for (let i = 0; i < pos.count; i++) { const u = Math.floor(i / 6) / 9, r = 0.135 * Math.pow(1 - u, 0.75) + 0.004; path.getPointAt(u, mid); pos.setXYZ(i, mid.x + (pos.getX(i) - mid.x) * r, mid.y + (pos.getY(i) - mid.y) * r, mid.z + (pos.getZ(i) - mid.z) * r); }
      b.add(g, { tint: 1, rough: 0.9 }, [0, 0, 0], [0, 0, 0], 1, true); const leaf = new THREE.OctahedronGeometry(0.5, 0); b.add(leaf, { tint: 2, rough: 0.8 }, [0.10, 0.62, -0.06], [0.5, 0.4, -0.9], [0.13, 0.42, 0.05]);
    } },
    moon: { tris: 150, make(b) { // a crescent, standing, its horns up to the right; a dark one a little larger behind it is the line round it
      const R = 0.62, r = 0.50, ox = 0.25, n = 13, a0 = Math.acos((R * R + ox * ox - r * r) / (2 * R * ox)), a1 = Math.atan2(R * Math.sin(a0), R * Math.cos(a0) - ox); // the two circles meet in the points of the horns
      const shape = (k: number): THREE.Shape => { const p: [number, number][] = []; for (let i = k ? 0 : 1; i <= n - (k ? 0 : 1); i++) { const a = a0 + (6.2832 - 2 * a0) * i / n; p.push([Math.cos(a) * (R + k), Math.sin(a) * (R + k)]); } const tip = (q: number): void => { p.push([Math.cos(a0) * R + Math.sin(a0) * k * 2, q * (Math.sin(a0) * R - Math.cos(a0) * k * 2)]); }; tip(-1); for (let i = 1; i < n; i++) { const a = -a1 - (6.2832 - 2 * a1) * i / n; p.push([ox + Math.cos(a) * (r - k), Math.sin(a) * (r - k)]); } tip(1); return new THREE.Shape(p.map((q) => new THREE.Vector2(...q))); };
      b.add(new THREE.ExtrudeGeometry(shape(0), { depth: 0.14, bevelEnabled: false }).translate(0, 0, -0.02), { tint: 1, rough: 0.9, glow: 1 }, [0, 0, 0], [0, 0, 0.7]); b.add(new THREE.ShapeGeometry(shape(0.075)), { tint: 2, rough: 0.9 }, [0, 0, -0.04], [0, 0, 0.7]);
    } },
  },

  cast(c, e, v, loud) {
    const { x, z, dir } = e, y = c.y(x, z), sx = Math.sin(dir), sz = Math.cos(dir), mine = loud > 0.9;
    if (e.slot === 'a') { // the green runs into the bow, then the arrow is gone
      const t = tipOf(c, v, e.by), tx = t.x, ty = t.y, tz = t.z; gather(c, tx, ty, tz, 1.7, LEAF, mine ? 8 : 5, 0.19); c.decals.add(D.BURST, x, z, 2.3, col(LEAF), 0.4, { p: 1, alpha: loud, delay: 0.15 });
      c.later(0.19, () => { const q = tipOf(c, v, e.by), px = q.x, py = q.y, pz = q.z; c.sprites.emit(RING, px, py, pz, 0, 0, 0, 1.5 * (0.6 + 0.4 * loud)); c.sprites.emit(P.rays, px + sx * 0.4, py, pz + sz * 0.4, sx, 0, sz, 1.5 * (0.6 + 0.4 * loud), col(PALE)); for (let i = c.sprites.count(7 * loud); i > 0; i--) { const s = rnd(-1, 1); c.sprites.emit(LEAVES, px, py, pz, sx * rnd(1, 5) + sz * s * 2, rnd(0.4, 2.4), sz * rnd(1, 5) - sx * s * 2, 1); } c.flash(px, py, pz, '#c8f070', 7 * loud, 5, 0.16); if (mine) quake(v, 0.08, x, z); });
    } else if (e.slot === 'b') { // a sheaf goes up as one; the spot answers with a ring that closes
      const t = tipOf(c, v, e.by), px = t.x, py = t.y + 0.3, pz = t.z, big = e.form === 1, n = Math.round((big ? 17 : 11) * (0.5 + 0.5 * loud)); c.sprites.emit(RING, px, py, pz, 0, 0, 0, 1.6); c.decals.add(D.BURST, x, z, 2.4, col(LEAF), 0.4, { p: 1, alpha: loud });
      for (let i = 0; i < n; i++) c.sprites.emit(SHEAF, px + rnd(-0.35, 0.35), py, pz + rnd(-0.35, 0.35), sx * rnd(0, 4) + rnd(-1.3, 1.3), rnd(17, 24), sz * rnd(0, 4) + rnd(-1.3, 1.3), 1, null, null, i * 0.016); c.puff(LEAVES, 6 * loud, px, py, pz, 1.8, 4.6, 0.3, 1);
      const r = ABILITIES.arrowrain.n.r[Math.max(0, Math.min(3, e.rank - 1))] * (big ? 1.2 : 1), ty = c.y(e.tx, e.tz); act(c, 0.36, (k) => c.decals.push(D.SHADOW, e.tx, ty, e.tz, r * 1.05, r * 1.05, 0, col(LEAF), 0.9 * loud, k, k * 0.36, 0.3));
    } else if (e.slot === 'c') { // one thin line of moonlight to whoever it is (the crescent itself hangs there as long as the mark is on, see `each`)
      const t = tipOf(c, v, e.by); c.sprites.emit(RING, t.x, t.y, t.z, 0, 0, 0, 1.3); c.sprites.emit(P.rays, t.x, t.y, t.z, sx, 0, sz, 1.1, col(PALE)); c.puff(P.glint, 3, t.x, t.y, t.z, 1, 1.4, 0.2, 0.9, col(PALE));
    } else { // the forest answers: dusk green, one long horn in rings, leaves that go round
      moment(c, x, y + 1, z, '#123f36', '#d8ffa0', loud); const cold = e.form === 2, a = col(cold ? '#bfe6ff' : '#d4ff8a'), h = tipOf(c, v, e.by, 'head'), hx = h.x, hy = h.y, hz = h.z;
      c.decals.add(D.RIPPLE, x, z, 8 * (0.6 + 0.4 * loud), a, 1.2, { p: 0.5 }); c.decals.add(D.STAVES, x, z, 6 * (0.6 + 0.4 * loud), a, 1.1, { alpha: 0.9 * loud }); if (mine) c.decals.add(D.BURST, x, z, 6, col(PALE), 0.4, { p: 1 });
      for (let i = 0; i < 3; i++) c.sprites.emit(RING, hx + sx * (0.4 + i * 0.7), hy + 0.1 * i, hz + sz * (0.4 + i * 0.7), 0, 0, 0, 1.1 + i * 0.5, null, a, 0.10 + i * 0.12);
      if (cold) c.wheel(P.rime, 18 * loud, x, z, 1.2, 0.3, 2.4, 4.4, 4, 1.4); else c.wheel(LEAVES, 22 * loud, x, z, 1.2, 0.2, 2.6, 5, 4, 1.25); c.wheel(P.firefly, 12 * loud, x, z, 1, 0.6, 1.8, 2.6, 2.4, 1.3, col('#f0ffb0'), a); c.flash(x, y + 1.6, z, cold ? '#cfe6ff' : '#dcf0a0', 16 * loud, 11, 0.8); quake(v, 0.3 * loud, x, z);
    }
  },

  shots: {
    /** her own arrow: a clean green line with a white heart. Hits that count double leave leaves */
    arrow(c, p, t, v) {
      const sp = len3(p.vx, p.vy, p.vz) || 1, far = v.localSlots.includes(p.owner) ? 1 : 0.6, T = Math.min(p.crit ? 0.24 : 0.16, t.age); if (T * sp > 0.25) arrowStreak(c, t.x, t.y, t.z, p.vx, p.vy, p.vz, T, (p.crit ? 0.17 : 0.115) * far, p.crit ? '#c8ff3c' : LEAF, 7);
      lookQ(p.vx / sp, p.vy / sp, p.vz / sp, v.now * t.spin + t.seed * 6); const s = p.crit ? 1.45 : 1.2; c.light.push(SH.ARROW, t.x, t.y, t.z, Q.x, Q.y, Q.z, Q.w, s, s, s, heroTint(v, p.owner)); if (p.crit && Math.random() < 26 * c.dt) c.sprites.emit(LEAVES, t.x, t.y, t.z, p.vx * 0.12, 0.6, p.vz * 0.12, 0.8);
    },
    /** the one that takes root: half as large again, two green shoots wind round it and leaves fly off */
    rootarrow(c, p, t, v) {
      const sp = len3(p.vx, p.vy, p.vz) || 1, ux = p.vx / sp, uy = p.vy / sp, uz = p.vz / sp, far = v.localSlots.includes(p.owner) ? 1 : 0.65, spin = t.age * 26 + t.seed * 6, L = Math.min(2.6, t.age * sp);
      c.trail(310000 + p.id, t.x, t.y, t.z, 0.42 * far, col(LEAF), 0.26, RB.LIGHT, 1, 1); c.trail(330000 + p.id, t.x, t.y, t.z, 0.12 * far, col(PALE), 0.18, RB.STREAK, 1, 1);
      lookQ(ux, uy, uz, spin); c.light.push(SH.ARROW, t.x + ux * 0.2, t.y, t.z + uz * 0.2, Q.x, Q.y, Q.z, Q.w, 1.75, 1.75, 1.75, col(LEAF));
      for (let s = 0; s < 2; s++) { c.ribbons.begin(RB.THREAD, 0.07, col(s ? MOSS : '#a5dd3a'), 1, 0.35); for (let i = 0; i <= 9; i++) { const q = i / 9, a = spin + s * 3.14 - q * 8, r = 0.10 + 0.20 * q; c.ribbons.pt(t.x - ux * q * L + Math.sin(a) * r * uz, t.y - uy * q * L + Math.cos(a) * r, t.z - uz * q * L - Math.sin(a) * r * ux, 1, 1 - q * 0.75); } }
      if (Math.random() < 30 * c.dt * far) c.sprites.emit(LEAVES, t.x, t.y, t.z, rnd(-1.4, 1.4), rnd(0, 1.6), rnd(-1.4, 1.4), 1);
    },
  },

  lands: {
    rootarrow(c, e) {
      const { x, z } = e, g = c.y(x, z), m = mem(c), few = m.hits.filter((h) => c.now - h.t < 0.05).length > 2; m.hits.push({ x, z, t: c.now }); if (m.hits.length > 12) m.hits.shift();
      c.sprites.emit(P.crit, x, Math.max(e.y, g + 0.5), z, 0, 1, 0, 1.25, col('#f4ffc8'), col('#4f9a1e')); if (e.y > g + 2) { c.puff(LEAVES, 8, x, e.y, z, 2.6, 2, 0.3, 1.1); return; } c.decals.add(D.BURST, x, z, 2.7, col(LEAF), 0.36, { p: 1 }); c.decals.add(D.STAVES, x, z, 2.7, col('#a9dd58'), 0.9); c.decals.add(D.CRACK, x, z, 1.7, c.dustDark, 1.4);
      if (!few) { sprout(c, x, z, 0.75, 1.25, 6, 0.75); c.toss(T.pebble, 5, x, g + 0.15, z, 2.8, 5, c.dustDark, c.dust); } c.wheel(LEAVES, 10, x, z, 0.4, 0.3, 2.6, 4.6, 1.4, 1.15); c.wheel(P.skirt, 7, x, z, 0.5, 0.15, 3.2, 0.5, 0, 1.2, c.dust); c.flash(x, g + 0.9, z, '#b8ea60', 9, 5.5, 0.2);
    },
  },

  zones: {
    /** roots that stay: a patch of moss with a light rim, and arches one has to climb over */
    thicket(c, z, _k, v) {
      void v; const left = z.dur - z.t, up = Math.min(1, z.t / 0.3) * Math.min(1, left / 0.4), y = c.y(z.x, z.z); c.decals.push(D.BLOTCH, z.x, y, z.z, z.r * 1.12, z.r * 1.12, 0, col('#1f4a24'), 0.95, 0.5 * Math.min(1, z.t / 0.6) + 0.5 * (1 - Math.min(1, left / 0.5)), z.t, j1(z.id), col(LEAF), 1);
      const n = Math.round(6 + z.r * 6); for (let i = 0; i < n; i++) { const a = i * 2.39996 + z.id, d = Math.sqrt((i + 0.5) / n) * z.r * 0.92, x = z.x + Math.sin(a) * d, w = z.z + Math.cos(a) * d; if (c.ground.edge(x, w) < 0) continue; const q = Math.min(1, Math.max(0, up * 1.6 - 0.6 * i / n)), o = q * (1 + 0.25 * Math.sin(q * Math.PI)), h = (0.62 + 0.5 * j1(i + z.id)) * o; if (h < 0.03) continue; lookQ(Math.cos(a * 1.7), 0, Math.sin(a * 1.7), 0.06 * Math.sin(c.now * 2 + i)); c.light.push(ROOT, x, c.y(x, w) - 0.05, w, Q.x, Q.y, Q.z, Q.w, h * 1.1, h, h * 1.5, col(i % 4 ? BARK : MOSS), col(LEAF), 0.3); }
      if (Math.random() < 3.5 * c.dt) { const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * z.r; c.sprites.emit(LEAVES, z.x + Math.sin(a) * d, y + 0.5, z.z + Math.cos(a) * d, rnd(-0.6, 0.6), 1.4, rnd(-0.6, 0.6), 0.9); }
    },
    /** arrow rain: shafts on one slant with green lines behind them, a small star where each strikes; they quiver and go. The ring is where it hurts */
    rainarrows(c, z, k, v) {
      const m = mem(c), x = v.state.heroes[z.owner], follow = x?.bF === 2, burst = x?.bF === 1, far = v.localSlots.includes(z.owner) ? 1 : 0.7; let w = m.walks.get(z.id); if (!w) { w = m.idle.pop() ?? { at: new Float32Array(CAP * 2), x: 0, z: 0, seen: 0 }; w.at.fill(NaN); w.x = z.x; w.z = z.z; m.walks.set(z.id, w); }
      w.seen = c.now; const f = 1 - Math.exp(-14 * c.dt); w.x += (z.x - w.x) * f; w.z += (z.z - w.z) * f; const y = c.y(w.x, w.z), out = Math.min(1, (z.dur - z.t) / 0.4); if (m.walks.size > 1) m.walks.forEach((q, id) => { if (c.now - q.seen > 0.5) { m.walks.delete(id); m.idle.push(q); } });
      c.decals.push(D.TARGET, w.x, y, w.z, z.r, z.r, follow ? c.now * 1.6 : 0, col('#c4f45a'), out * (0.5 + 0.5 * far), k, z.t, j1(z.id)); c.decals.push(D.ACTIVE, w.x, y, w.z, z.r, z.r, 0, col(LEAF), 0.9 * out, z.t / 0.52 % 1, z.t, 0.3); if (follow) c.decals.push(D.DUST, w.x, y, w.z, z.r * 1.05, z.r * 1.05, 0, col(PALE), 0.55 * out, 0.5, z.t, 0.4);
      const N = Math.min(CAP, Math.round((40 + z.r * z.r * (burst ? 3.8 : 3.0)) * (0.5 + 0.5 * far))), sx = 0.30, sz = 0.16, white = WHITE;
      for (let i = 0; i < N; i++) {
        const t = z.t - (i + j1(i * 1.3 + z.id)) / N * (z.dur - 0.3); if (t < -0.34 || t > 0.9) continue; if (Number.isNaN(w.at[i * 2])) { w.at[i * 2] = w.x; w.at[i * 2 + 1] = w.z; } const a = j1(z.id * 3.7 + i * 1.1) * 6.283, d = Math.sqrt(j1(z.id * 2.3 + i * 2.1)) * z.r * 0.97, gx = w.at[i * 2] + Math.sin(a) * d, gz = w.at[i * 2 + 1] + Math.cos(a) * d; if (c.ground.edge(gx, gz) < 0.1) continue; const gy = c.y(gx, gz), jx = sx + (j1(i + 5) - 0.5) * 0.14, jz = sz + (j1(i + 7) - 0.5) * 0.14;
        if (t < 0) { const u = -t * 34, px = gx - jx * u, py = gy + u, pz = gz - jz * u; lookQ(jx, -1, jz, i); c.light.push(SH.RAINARROW, px, py, pz, Q.x, Q.y, Q.z, Q.w, 1.15, 1.15, 1.15, white); c.ribbons.begin(RB.STREAK, 0.13, col(LEAF), 1, 1); c.ribbons.pt(px - jx * 6.6, py + 6.6, pz - jz * 6.6, 1, 0.05); c.ribbons.pt(px - jx * 0.7, py + 0.7, pz - jz * 0.7, 1, 1); c.ribbons.pt(px, py, pz, 1, 0.3); }
        else { const q = Math.exp(-t * 10) * 0.2 * Math.sin(t * 60), o = Math.min(1, (0.9 - t) / 0.15); lookQ(jx + q, -1, jz + q * 0.5, i); c.light.push(SH.RAINARROW, gx + jx * 0.18, gy - 0.18, gz + jz * 0.18, Q.x, Q.y, Q.z, Q.w, o, o, o, white); if (t - c.dt < 0) { c.sprites.emit(P.star, gx, gy + 0.3, gz, 0, 1, 0, 0.95, col('#f6ffd0'), col('#6fb41e')); if (i % 3 === 0) c.sprites.emit(LEAVES, gx, gy + 0.1, gz, rnd(-1, 1), 2, rnd(-1, 1), 0.8); } }
      }
    },
  },

  each(c, v, x) {
    const h = x as Hero, m = mem(c), a = v.alpha; if (h.shotT !== m.shot[h.id & 3]) { const first = m.shot[h.id & 3] === -1; m.shot[h.id & 3] = h.shotT; if (!first) release(c, v, h, LEAF, DEEP, '#ffffff', true); if (!first && v.localSlots.includes(h.id)) { const t = tipOf(c, v, h.id, 'hand'); c.sprites.emit(RING, t.x, t.y, t.z, 0, 0, 0, 0.62, null, null, 0, 0.7); } }
    if (m.frame === c.now) return; m.frame = c.now; // the rest is for all of her together, once a frame
    for (const e of v.state.enemies) {
      if (e.held === 1) { let q = m.roots.get(e.id); if (!q) { if (!m.hits.some((p) => c.now - p.t < 0.5 && (p.x - e.x) ** 2 + (p.z - e.z) ** 2 < 7)) continue; m.roots.set(e.id, q = { t: 0, gone: 0, x: 0, y: 0, z: 0, s: 1, air: 0, seen: 0 }); } const b = bodyOf(c, v, e); q.x = b.x; q.y = b.y; q.z = b.z; q.s = b.s; q.air = Math.max(0, e.alt); q.seen = c.now; }
      if (e.flags & EF.HUNTED && !(e.flags & EF.INSIDE)) {
        let q = m.marks.get(e.id); const b = bodyOf(c, v, e); if (!q) { m.marks.set(e.id, q = { t: 0, x: 0, y: 0, z: 0, s: 1, seen: 0, by: h.id }); // the line of moonlight that found it
          const near = [...v.state.heroes].filter((p) => p.hero === 'linnea' && p.state !== 'gone').sort((p, r) => (p.x - e.x) ** 2 + (p.z - e.z) ** 2 - (r.x - e.x) ** 2 - (r.z - e.z) ** 2)[0] ?? h; q.by = near.id; const t = tipOf(c, v, near.id), fx = t.x, fy = t.y, fz = t.z, tx = b.x, ty = b.top + 0.9, tz = b.z; act(c, 0.34, (k) => { brush(c, (u) => { AT.x = fx + (tx - fx) * u; AT.y = fy + (ty - fy) * u + Math.sin(u * 3.14) * 0.5; AT.z = fz + (tz - fz) * u; }, 9, Math.max(0, k * 1.5 - 0.5), Math.min(1, k * 3.5), 0.15, LEAF, 1, '#ffffff', null); }); c.later(0.1, () => { c.sprites.emit(P.crit, tx, ty, tz, 0, 0, 0, 1.3, col('#f6ffd6'), col('#5aa61c')); c.sprites.emit(RING, tx, ty, tz, 0, 0, 0, 2); c.decals.add(D.RING, tx, tz, 1.1 + b.s, col(LEAF), 0.4, { p: 1 }); }); }
        q.t += c.dt; q.x = b.x; q.y = b.top; q.z = b.z; q.s = b.s; q.seen = c.now;
      }
    }
    m.roots.forEach((q, id) => { q.t += c.dt; if (q.seen !== c.now) { q.gone += c.dt; if (q.gone > 0.3) { m.roots.delete(id); return; } } const k = Math.min(1, q.t / 0.15) * (1 - q.gone / 0.3); if (q.air < 0.6) roots(c, q.x, q.y, q.z, 0.34 + q.s * 0.36, 0.55 + q.s * 0.72, k, q.s > 1.5 ? 8 : 6, id); else { roots(c, q.x, q.y - 0.25 * q.s, q.z, 0.3 + q.s * 0.3, 0.5 + q.s * 0.5, k, 5, id); const g = c.ground.y(q.x, q.z); for (let i = 0; i < 3; i++) { const o = i * 2.094 + id, r = 0.5 + 0.3 * q.s; c.ribbons.begin(RB.THREAD, 0.09, col(i ? '#6f9a3a' : BARK), 1, 0.2); for (let p = 0; p <= 6; p++) { const u = p / 6 * k, w = o + u * 2.6; c.ribbons.pt(q.x + Math.sin(w) * r * (1.3 - 0.7 * u), g + (q.y - g) * u, q.z + Math.cos(w) * r * (1.3 - 0.7 * u), 1, 1 - 0.5 * u); } } } });
    m.marks.forEach((q, id) => {
      if (q.seen !== c.now) { m.marks.delete(id); c.sprites.emit(P.pop, q.x, q.y + 0.9, q.z, 0, 0, 0, 1.4, WHITE, col(LEAF)); c.puff(P.glint, 5, q.x, q.y + 0.9, q.z, 2, 2.2, 0.2, 1, col(PALE)); return; }
      const e = v.state.enemies.find((p) => p.id === id), last = v.state.heroes[q.by]?.cF === 2 && !!e && e.hp / e.maxHp < 0.18, o = Math.min(1, q.t / 0.16), size = (0.46 + 0.26 * Math.sqrt(q.s)) * (o + 0.5 * Math.sin(o * Math.PI)) * (last ? 1.12 + 0.12 * Math.sin(c.now * 16) : 1), y = q.y + 0.75 + 0.3 * Math.sqrt(q.s) + 1.6 * (1 - o) * (1 - o) + 0.07 * Math.sin(c.now * 2.6 + id);
      crescent(c, v, q.x, y, q.z, size, 0.22 * Math.sin(c.now * 1.5 + id), last ? '#ffffff' : '#dcff8a', last ? 1.3 : 1); c.decals.push(D.SHADOW, q.x, c.y(q.x, q.z), q.z, 0.55 + 0.62 * q.s, 0.55 + 0.62 * q.s, c.now * 0.8, col(LEAF), last ? 1 : 0.8, last ? 0.5 + 0.5 * Math.abs(Math.sin(c.now * 8)) : 0.9, c.now, 0.4);
      if (last && Math.random() < 8 * c.dt) c.sprites.emit(P.glint, q.x + rnd(-0.4, 0.4), y + rnd(-0.3, 0.3), q.z, 0, 0.4, 0, 0.9, WHITE);
    });
    for (const s of v.state.soldiers) { // what the hunt adds: a blow where it runs into something, and rime if they are the riders of the cold
      if (s.kind !== 'stag') continue; let q = m.stags.get(s.id); if (!q) m.stags.set(s.id, q = { shot: s.shotT, step: 0 }); const px = s.px + (s.x - s.px) * a, pz = s.pz + (s.z - s.pz) * a, y = c.y(px, pz), sx = Math.sin(s.dir), sz = Math.cos(s.dir), cold = v.state.heroes[s.owner]?.rF === 2;
      if (s.shotT !== q.shot) { q.shot = s.shotT; const ix = px + sx * 1.4, iz = pz + sz * 1.4; c.sprites.emit(P.crit, ix, y + 1, iz, sx, 0.3, sz, 1.5, col(cold ? '#f2fbff' : '#fbffd6'), col(cold ? '#3f9ae8' : '#5aa61c')); c.decals.add(D.BURST, ix, iz, 3, col(cold ? RIME : PALE), 0.34, { p: 1 }); if (cold) { c.toss(T.ice, 3, ix, y + 0.6, iz, 4, 4, col('#d8efff'), WHITE); c.sprites.emit(P.ice6, ix, y + 0.9, iz, 0, 0, 0, 1.6); } quake(v, 0.1, ix, iz); }
      if (cold) { c.trail(340000 + s.id, px - sx * 0.5, y + 1.0, pz - sz * 0.5, 1.5, col('#a8dcff'), 0.7, RB.LIGHT, 1, 1); q.step += c.dt; if (q.step > 0.16) { q.step = 0; c.decals.add(D.FROST, px, pz, 1.9, col('#d6ecff'), 2.2); } c.puff(P.rime, 22 * c.dt, px, y + 1, pz, 2, 1.6, 0.9, 1.5); c.puff(P.mist, 8 * c.dt, px, y + 0.3, pz, 1.6, 0.4, 0.8, 1.2); }
      else if (Math.random() < 9 * c.dt) c.sprites.emit(P.wisp, px + rnd(-1, 1), y + rnd(0.4, 1.8), pz + rnd(-1, 1), -sx * 2, 0.8, -sz * 2, 1.2, col('#f2ffd8'), col('#a8d86a'));
    }
    if (m.stags.size > 24) m.stags.clear();
  },
};
/** the feathers of her arrow carry the player's colour */
const heroTint = (v: ViewCtx, owner: number): THREE.Color => col(PLAYER[(v.state.heroes[owner]?.color ?? 0) % 4]);
