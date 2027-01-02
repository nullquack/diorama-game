/**
 * Tora: daylight yellow on a sky before rain. A hammer that is heavier than she is and comes when it is called, and lightning that likes it.
 * What has to be read at a glance: the turning hammer and the yellow ribbon behind it, the straight line on which it comes home, the three strokes on a tower, the iron rod, and the one from the sky.
 * In the air the hammer is a shot of the rules (kind `hammer`), planted it is a zone of the same name, and the great one is an `impact` with a radius.
 */
import * as THREE from 'three';
import { ABILITIES } from '@/content/heroes';
import { HF, type Hero, type Tower } from '@/sim/types';
import { solid, type Look } from '../looks';
import { col, len2, rnd } from '../common';
import type { Core } from '../core';
import { D } from '../decals';
import { act, AT, brush, dustAlong, gather, line, memo, moment, quake, tipOf } from '../dolls';
import { groundWave, ironSlam, P, T } from '../recipes';
import { RB } from '../ribbons';
import { lookQ, mulQ, Q, yawQ } from '../solids';
import type { ViewCtx } from '../../types';

const SUN = '#ffe45c', HOT = '#fff9d8', AMBER = '#ffb31f', NAVY = '#1c2f6b', DEEP = '#101a44', SKY = '#7fb4ff';
const WHITE = col('#ffffff'), IRON = col('#5a6fa8'), IRON2 = col('#33457c'), CLOUD = col('#4a5da6'), STORMY = col('#6d82c9'), LIT = col('#fff3b4');
const HAMMER = solid('thammer', true), ROD = solid('trod', true), GIANT = solid('tgiant', true), CLOUDS = solid('tcloud');
const SPARK = { ...P.spark, color: SUN, color2: AMBER }, FINE = { ...P.finespark, color: HOT, color2: SUN }, ZAP = { ...P.zap, color: '#fffbe2', color2: AMBER }, CLANG = { ...P.clang, color: HOT, color2: AMBER, form: [4, 0.14, 0, 0.055] as const }, STORM = { ...P.smoke, color: '#a9b8ea', color2: '#5268b4', life: [0.3, 0.55] as const };
/** how long the shaft of the great one is, half the length of its head, seconds until it lands (content/shapes), and how long it lies there */
const LONG = 6.6, HALF = 1.95, FALLS = 0.6, LIES = 0.30;

interface Tempered { id: number; until: number; n: number; shotT: number; beat: number }
const mem = memo(() => ({ empty: [false, false, false, false], out: [-9, -9, -9, -9], plant: [null, null, null, null] as ({ x: number; z: number } | null)[], spin: new Map<number, number>(), temper: [] as Tempered[], beat: new Map<number, number>(), great: [null, null, null, null] as ({ x: number; z: number; t: number } | null)[], frame: -1, zap: 0 }));
const mine = (v: ViewCtx): number => (v.localSlots.some((i) => v.state.heroes[i]?.hero === 'tora') ? 1 : 0.55);

/** the hammer, turned end over end by `a` along `yaw` */
function put(c: Core, shape: number, x: number, y: number, z: number, yaw: number, a: number, s: number, glow: number): void { const sy = Math.sin(yaw / 2), cy = Math.cos(yaw / 2); mulQ(0, sy, 0, cy, Math.sin(a / 2), 0, 0, Math.cos(a / 2)); c.rich.push(shape, x, y, z, Q.x, Q.y, Q.z, Q.w, s, s, s, IRON, col(SUN), glow); }
/** jagged and short: lightning that runs over something */
function crawl(c: Core, x: number, y: number, z: number, r: number, h: number, w = 0.05): void { const a = rnd(0, 6.28), b = a + rnd(0.6, 1.6); c.bolt(x + Math.sin(a) * r, y + rnd(0, h), z + Math.cos(a) * r, x + Math.sin(b) * r, y + rnd(0, h), z + Math.cos(b) * r, col(SUN), w, 0.13, 0); }
/** a star of lightning along the ground */
function rays(c: Core, x: number, z: number, r: number, n: number, w: number, dur: number): void { const y = c.y(x, z), s = rnd(0, 6.28); for (let i = 0; i < n; i++) { const a = s + (i + rnd(-0.25, 0.25)) / n * 6.283, l = r * rnd(0.75, 1.05), px = x + Math.sin(a) * l, pz = z + Math.cos(a) * l; c.bolt(x, y + 0.35, z, px, c.y(px, pz) + 0.12, pz, col(SUN), w, dur, 1); } }

/** it has come down: cracks, a ring, lightning that runs off over the ground */
function lands(c: Core, v: ViewCtx, x: number, z: number, r: number, loud: number): void {
  const y = c.y(x, z); c.decals.add(D.CRACK, x, z, r * 1.25, c.dustDark, 1.5); c.decals.add(D.BURST, x, z, r * 2.1, col(HOT), 0.34, { p: 1, alpha: loud }); c.decals.add(D.RING, x, z, r, col(SUN), 0.42, { p: 1 }); c.sprites.emit(CLANG, x, y + 0.5, z, 0, 1, 0, 2.5 * (0.6 + 0.4 * loud)); c.sprites.emit(P.rays, x, y + 0.5, z, 0, 1, 0, 2, col(HOT));
  rays(c, x, z, r * 1.35, loud > 0.9 ? 6 : 3, 0.085, 0.24); c.wheel(P.skirt, 9 * loud, x, z, 0.5, 0.14, r * 2, 0.5, 0, 1.15, c.dust); c.toss(T.pebble, 6 * loud, x, y + 0.1, z, 2.8, 5, c.dustDark, c.dust); c.puff(SPARK, 12 * loud, x, y + 0.5, z, 5.5, 5, 0.2); c.flash(x, y + 1.2, z, SUN, 16 * loud, r + 5, 0.2); quake(v, 0.3 * loud, x, z);
}

/** The one from the sky. It hangs there just long enough to be seen, leans back, and is down in a tenth of a second */
function great(c: Core, v: ViewCtx, x: number, z: number, dir: number, loud: number): void {
  const sx = Math.sin(dir), sz = Math.cos(dir), g = c.y(x, z), px = x - sx * LONG, pz = z - sz * LONG, py = g + HALF * 0.92; let hum = 0, done = false;
  c.decals.add(D.SHADOW, x, z, 3.9, col(NAVY), FALLS, { alpha: 0.9 }); c.overlay.tone(x, g, z, DEEP, 0.62 * loud, 0.18, 7); gather(c, x - sx * 1.5, g + LONG + 1, z - sz * 1.5, 5.5, SUN, loud > 0.9 ? 12 : 6, 0.34);
  act(c, FALLS + LIES, (_k, t) => {
    const up = Math.min(1, t / 0.2), fall = Math.max(0, Math.min(1, (t - (FALLS - 0.12)) / 0.12)), lean = 1.62 + 0.42 * Math.sin(Math.min(1, t / (FALLS - 0.12)) * 1.57), a = lean * (1 - fall * fall), s = (0.35 + 0.65 * (1 - (1 - up) ** 3)) * (t > FALLS ? 1 - 0.25 * ((t - FALLS) / LIES) ** 2 : 1), ca = Math.cos(a), sa = Math.sin(a), hx = px + sx * ca * LONG, hy = py + sa * LONG, hz = pz + sz * ca * LONG, gone = Math.max(0, (t - FALLS) / LIES);
    lookQ(sx * ca, sa, sz * ca); c.rich.push(GIANT, hx, hy, hz, Q.x, Q.y, Q.z, Q.w, s, s * (1 - 0.14 * Math.max(0, 1 - Math.abs(t - FALLS - 0.03) * 20)), s, CLOUD, col(SUN), 1.5 - 0.9 * gone);
    if (fall > 0 && t < FALLS + 0.16) { const from = lean, to = a; for (const [q, w, cc, al] of [[1, 1.5, SUN, 1], [0.84, 0.35, HOT, 1], [1.12, 0.16, SKY, 0.9]] as const) brush(c, (u) => { const b = from + (to - from) * u, R = LONG * q; AT.x = px + sx * Math.cos(b) * R; AT.y = py + Math.sin(b) * R; AT.z = pz + sz * Math.cos(b) * R; }, 18, Math.max(0, (t - FALLS) / 0.16), 1, w * (0.6 + 0.4 * loud), cc, al, q === 1 ? '#ffffff' : null, q === 1 ? DEEP : null, 0.37); }
    if ((hum -= c.dt) < 0) { hum = 0.055; crawl(c, hx, hy - 1, hz, 1.9 * s, 2, 0.11); if (t < FALLS - 0.1 && Math.random() < 0.6) c.bolt(hx + rnd(-4, 4), hy + 6, hz + rnd(-4, 4), hx, hy + HALF, hz, col(SUN), 0.1, 0.12, 1); if (gone > 0) c.puff(STORM, 1, hx, hy, hz, 2, 1.2, 1.4, 1.5); }
    if (!done && gone > 0.75) { done = true; c.puff(STORM, 6 * loud, x - sx * 1.5, g + 1.8, z - sz * 1.5, 4, 3, 1.4, 1.6); c.puff(SPARK, 22 * loud, x - sx, g + 2, z - sz, 7, 6, 1.4); }
  }); void v;
}
/** … and what happens when it is down */
function greatLands(c: Core, v: ViewCtx, x: number, z: number, r: number, loud: number): void {
  const y = c.y(x, z), few = loud < 0.9; ironSlam(c, x, y, z, r); if (!few) c.decals.add(D.CRACK, x, z, r * 1.9, col(DEEP), 2.6); c.decals.add(D.RING, x, z, 10, col(SUN), 0.55, { p: 1, alpha: loud }); c.decals.add(D.BURST, x, z, 9, col(HOT), 0.5, { p: 1, alpha: loud }); c.decals.add(D.STATIC, x, z, r * 1.5, col(SUN), 1.3); groundWave(c, x, z, 9 * loud, c.dust, few ? 0.5 : 1);
  c.sprites.emit(P.crit, x, y + 1.6, z, 0, 1, 0, 5.4 * (0.55 + 0.45 * loud), col('#fff6b0'), col(AMBER)); c.sprites.emit(P.rays, x, y + 1.4, z, 0, 1, 0, 4.6 * loud, col(HOT)); rays(c, x, z, 9, few ? 4 : 9, 0.15, 0.34); c.toss(T.pebble, 12 * loud, x, y + 0.2, z, 5, 9, c.dustDark, c.dust, 1.5); c.puff(SPARK, 30 * loud, x, y + 0.8, z, 10, 8, 0.6, 1.3);
  c.flash(x, y + 3, z, '#fff0a0', 42 * loud, 18, 0.34); if (!few) c.overlay.lines(x, y + 1, z, HOT, 1, 0.3); quake(v, 0.95 * loud, x, z);
  let n = few ? 4 : 10; for (const e of v.state.enemies) { if (n <= 0) break; if (e.alt < 0.5 || len2(e.x - x, e.z - z) > 11) continue; n--; const h = c.ground.y(e.x, e.z) + e.alt; c.later(rnd(0, 0.07), () => { c.bolt(e.x + rnd(-1, 1), h + 7, e.z + rnd(-1, 1), e.x, h, e.z, col(SUN), 0.13, 0.2, 1); c.sprites.emit(ZAP, e.x, h, e.z, 0, 0, 0, 2); }); }
}

/** up the four edges of a tower */
function edges(c: Core, x: number, z: number, h: number, w: number, dur: number): void { const y = c.y(x, z), s = rnd(0, 1.5); for (let i = 0; i < 4; i++) { const a = s + i * 1.571, px = x + Math.sin(a) * 1.05, pz = z + Math.cos(a) * 1.05; c.bolt(px, y + 0.1, pz, x + Math.sin(a + 0.3) * 0.7, y + h, z + Math.cos(a + 0.3) * 0.7, col(SUN), w, dur, 0); } }
/** Temper: one, two, three, each from another side and each harder */
function temper(c: Core, v: ViewCtx, x: number, z: number, from: number, loud: number): void {
  [0.13, 0.29, 0.47].forEach((t, i) => c.later(t, () => { const a = from + Math.PI + [0.5, -0.55, 0][i], px = x + Math.sin(a) * 1.15, pz = z + Math.cos(a) * 1.15, y = c.y(x, z) + 1.1 + i * 0.35, k = 0.65 + i * 0.28; c.sprites.emit(CLANG, px, y, pz, Math.sin(a), 0.4, Math.cos(a), 2.3 * k); c.sprites.emit(P.rays, px, y, pz, Math.sin(a), 0.3, Math.cos(a), 1.5 * k, col(SUN)); c.puff(SPARK, 9 * k * loud, px, y, pz, 4.5, 4.5, 0.1, 1.2); edges(c, x, z, 1.4 + i * 0.95, 0.06 + i * 0.03, 0.16); c.flash(px, y, pz, SUN, 9 * k * loud, 5, 0.12); quake(v, 0.07 * (i + 1) * loud, x, z); }));
  c.later(0.5, () => { const y = c.y(x, z); c.decals.add(D.RING, x, z, 2.6, col(SUN), 0.45, { p: 1 }); c.decals.add(D.BURST, x, z, 3.2, col(HOT), 0.34, { p: 1, alpha: loud }); c.sprites.emit(P.pop, x, y + 2, z, 0, 0, 0, 3, WHITE, col(SUN)); c.wheel(P.glint, 7, x, z, 1.1, 0.5, 0.1, 4, 0.8, 1.2, col(HOT)); });
}

export const look: Look = {
  solids: {
    /** the Sledge in flight: the head lies along y, the shaft runs out along −z, the origin is where it turns */
    thammer: { tris: 236, make(b) {
      const O = (r: number, h: number, r2 = r): THREE.BufferGeometry => new THREE.CylinderGeometry(r2, r, h, 8, 1); for (const s of [1, -1]) b.add(O(0.345, 0.34), { tint: 1, rough: 0.35, metal: 0.55 }, [0, 0.36 * s, 0], [0, 0.393, 0], [1.05, 1, 1.05], true).add(O(0.285, 0.10), { color: '#232c55', rough: 0.5 }, [0, 0.58 * s, 0], [0, 0.393, 0], 1, true);
      b.add(new THREE.IcosahedronGeometry(0.235, 0), { tint: 2, rough: 0.3, glow: 1 }, [0, 0, 0], [0.4, 0.3, 0], [1.1, 1, 1.1], true); b.add(new THREE.CylinderGeometry(0.052, 0.062, 1.24, 6, 1, true), { color: '#6b4326', rough: 0.8 }, [0, 0, -0.78], [Math.PI / 2, 0, 0]).add(new THREE.CylinderGeometry(0.084, 0.084, 0.34, 6, 1, true), { color: '#2f58c8', rough: 0.8 }, [0, 0, -1.16], [Math.PI / 2, 0, 0]).add(new THREE.OctahedronGeometry(0.105), { tint: 2, rough: 0.3, glow: 1 }, [0, 0, -1.43], [0, 0, 0], 1, true);
      for (const s of [1, -1]) b.add(new THREE.BoxGeometry(0.11, 0.30, 0.11), { color: '#e0a03a', metal: 0.5, rough: 0.35 }, [0.30 * s, 0, 0]);
    } },
    /** wrought iron, hammered out in one piece: three rings that lightning runs up through */
    trod: { tris: 420, make(b) {
      for (let i = 0; i < 3; i++) { const a = i * 2.094; b.add(new THREE.BoxGeometry(0.10, 0.62, 0.13), { tint: 1, metal: 0.5, rough: 0.42 }, [Math.sin(a) * 0.24, 0.18, Math.cos(a) * 0.24], [0.62 * Math.cos(a), a * 0, -0.62 * Math.sin(a)]); } b.add(new THREE.CylinderGeometry(0.045, 0.095, 2.0, 6, 3), { tint: 1, metal: 0.55, rough: 0.38 }, [0, 1.12, 0], [0, 0, 0], 1, true);
      for (const [y, r] of [[0.72, 0.30], [1.18, 0.235], [1.60, 0.17]] as const) b.add(new THREE.TorusGeometry(r, 0.042, 4, 10), { tint: 2, metal: 0.2, rough: 0.35, glow: 1 }, [0, y, 0], [Math.PI / 2, 0, 0]).add(new THREE.BoxGeometry(r * 2, 0.04, 0.05), { tint: 1, metal: 0.5, rough: 0.4 }, [0, y, 0], [0, y * 2, 0]);
      b.add(new THREE.IcosahedronGeometry(0.135, 0), { tint: 2, rough: 0.2, glow: 1 }, [0, 2.06, 0], [0.2, 0.4, 0], 1, true).add(new THREE.ConeGeometry(0.05, 0.42, 5), { tint: 1, metal: 0.6, rough: 0.3 }, [0, 2.36, 0], [0, 0, 0], 1, true);
    } },
    /** the great one, of cloud and light: same make, six units over all. Head along y, shaft along −z */
    tgiant: { tris: 600, make(b) {
      const lump = (x: number, y: number, z: number, s: number, k = 1): void => { b.add(new THREE.IcosahedronGeometry(s, 1), { tint: 1, rough: 0.95 }, [x, y, z], [x + 1, y, z * 2], [1, 0.86 * k, 1]); }; for (const s of [1, -1]) { lump(0, 1.28 * s, 0, 1.22, 0.9); lump(0.72, 1.02 * s, 0.50, 0.72); } lump(-0.72, 1.05, -0.5, 0.70);
      b.add(new THREE.CylinderGeometry(1.18, 1.18, 0.34, 8, 1, true), { tint: 2, glow: 1, rough: 0.5 }, [0, 0.52, 0], [0, 0.39, 0]).add(new THREE.CylinderGeometry(1.18, 1.18, 0.34, 8, 1, true), { tint: 2, glow: 1, rough: 0.5 }, [0, -0.52, 0], [0, 0.39, 0]).add(new THREE.IcosahedronGeometry(0.86, 0), { tint: 2, glow: 2, rough: 0.5 }, [0, 0, 0], [0.3, 0.2, 0], 1, true);
      b.add(new THREE.CylinderGeometry(0.20, 0.34, LONG - 1.0, 6, 3, true), { tint: 2, glow: 1, rough: 0.5 }, [0, 0, -LONG / 2 - 0.3], [Math.PI / 2, 0.3, 0], 1, true).add(new THREE.OctahedronGeometry(0.52), { tint: 2, glow: 1 }, [0, 0, -LONG], [0, 0, 0], 1, true);
    } },
    /** a piece of the storm that stays */
    tcloud: { tris: 160, make(b) { b.add(new THREE.IcosahedronGeometry(1, 1), { tint: 1, rough: 1 }, [0, 0, 0], [0, 0, 0], [1, 0.72, 0.9]).add(new THREE.IcosahedronGeometry(0.66, 1), { tint: 1, rough: 1 }, [0.86, -0.12, 0.2], [0.4, 1, 0], [1, 0.74, 1]); } },
  },

  cast(c, e, v, loud) {
    const { x, z, tx, tz, dir } = e, m = mem(c), i = e.by & 3, y = c.y(x, z), sx = Math.sin(dir), sz = Math.cos(dir);
    if (e.slot === 'a' && !e.again) { const t = tipOf(c, v, e.by); c.sprites.emit(CLANG, t.x, t.y, t.z, sx, 0.6, sz, 1.8); c.sprites.emit(P.rays, t.x, t.y, t.z, sx, 0.5, sz, 1.6, col(SUN)); c.decals.add(D.BURST, x - sx * 0.4, z - sz * 0.4, 2, c.dust, 0.3); c.decals.add(D.SHADOW, tx, tz, 1.5, col(NAVY), 0.35, { alpha: 0.8 }); c.puff(SPARK, 7 * loud, t.x, t.y, t.z, 3, 4, 0.1); }
    else if (e.slot === 'a') { // it comes: the line it will take stands there before it does
      const p = m.plant[i] ?? { x: tx, z: tz }, py = c.y(p.x, p.z) + 0.9, d = len2(p.x - x, p.z - z) || 1, qx = (x - p.x) / d, qz = (z - p.z) / d; c.streak(p.x, py, p.z, x, y + 1.15, z, 0.34 * (0.6 + 0.4 * loud), col(SUN), 0.2); c.streak(p.x, py, p.z, x, y + 1.15, z, 0.12, WHITE, 0.26); c.bolt(x, y + 1.2, z, p.x, py, p.z, col(SUN), 0.1, 0.2, 1); c.decals.add(D.LINE, (p.x + x) / 2, (p.z + z) / 2, 1.3, col(SUN), 0.5, { rot: Math.atan2(qx, qz), hz: d / 2, alpha: loud }); dustAlong(c, p.x, p.z, x, z, 12 * loud, 3.4);
      c.sprites.emit(CLANG, p.x, py, p.z, qx, 0.4, qz, 2.2); c.decals.add(D.BURST, p.x, p.z, 3, col(HOT), 0.3, { p: 1, alpha: loud }); c.toss(T.pebble, 6 * loud, p.x, py - 0.6, p.z, 2, 4.5, c.dustDark, c.dust); const t = tipOf(c, v, e.by, 'hand'); c.sprites.emit(ZAP, t.x, t.y, t.z, 0, 0, 0, 1.5);
    } else if (e.slot === 'b') {
      const at: { x: number; z: number; id: number; shotT: number }[] = []; let first: Tower | null = null, bd = 9; for (const t of v.state.towers) { const q = (t.x - tx) ** 2 + (t.z - tz) ** 2; if (q < bd) { bd = q; first = t; } } if (!first) return; at.push(first); if (e.form === 2) { const V = ABILITIES.temper.forms[1].v as Record<string, number>; let two: Tower | null = null; bd = (V.r ?? 8) ** 2; for (const t of v.state.towers) { const q = (t.x - first.x) ** 2 + (t.z - first.z) ** 2; if (t !== first && q < bd) { bd = q; two = t; } } if (two) at.push(two); }
      const r = Math.max(1, e.rank) - 1, N = ABILITIES.temper.n; at.forEach((t) => { temper(c, v, t.x, t.z, dir, loud); m.temper = m.temper.filter((q) => q.id !== t.id); m.temper.push({ id: t.id, until: c.now + 0.5 + N.dur[r], n: N.shots[r], shotT: t.shotT, beat: 0.6 }); }); if (at[1]) c.later(0.5, () => c.bolt(at[0].x, c.y(at[0].x, at[0].z) + 2, at[0].z, at[1].x, c.y(at[1].x, at[1].z) + 2, at[1].z, col(SUN), 0.12, 0.24, 2));
      if (m.temper.length > 8) m.temper.shift();
    } else if (e.slot === 'c') { // out of her hand, up, and into the ground
      const h = tipOf(c, v, e.by, 'hand'), hx = h.x, hy = h.y, hz = h.z, row: [number, number][] = [[tx, tz]]; act(c, 0.3, (_k, t) => { const q = Math.min(1, t / 0.3), g = c.y(tx, tz), px = hx + (tx - hx) * q, pz = hz + (tz - hz) * q, py = hy + (g - hy) * q + 3.4 * Math.sin(Math.PI * Math.min(1, q * 1.0)), a = q < 0.72 ? q * 16 : 0; mulQ(0, Math.sin(dir / 2), 0, Math.cos(dir / 2), Math.sin(a / 2), 0, 0, Math.cos(a / 2)); c.rich.push(ROD, px, py, pz, Q.x, Q.y, Q.z, Q.w, 1, 1, 1, IRON2, col(SUN), 1.4); c.trail(500900 + i, px, py + 1, pz, 0.16, col(SUN), 0.2, RB.STREAK, 1, loud); }); void row; c.sprites.emit(ZAP, hx, hy, hz, 0, 0, 0, 1.3);
    } else { moment(c, x, y + 1, z, DEEP, SUN, loud); m.great[i] = { x: tx, z: tz, t: c.now }; great(c, v, tx, tz, dir, loud); c.decals.add(D.RING, x, z, 2.6, col(SUN), 0.35, { p: 1, alpha: loud }); c.bolt(x, y + 9, z, x, y + 2.4, z, col(SUN), 0.13, 0.2, 2); c.sprites.emit(ZAP, x, y + 2.6, z, 0, 0, 0, 2.2); c.flash(x, y + 3, z, SUN, 14 * loud, 8, 0.2); }
  },

  shots: {
    /** end over end, the head in front for an instant in every turn, and the whole way it has come still yellow */
    hammer(c, p, t, v) {
      const m = mem(c), L = v.localSlots.includes(p.owner) ? 1 : 0.55, yaw = Math.atan2(p.vx, p.vz), sp = Math.max(4, len2(p.vx, p.vz)), a = (m.spin.get(p.id) ?? t.seed * 6) + c.dt * (sp > 30 ? 30 : 21); m.spin.set(p.id, a); if (m.spin.size > 60) m.spin.clear(); const s = 1.42, sx = Math.sin(yaw), sz = Math.cos(yaw);
      put(c, HAMMER, t.x, t.y, t.z, yaw, a, s, 1.5); const k = 500000 + (p.id % 9000) * 4; c.trail(k, t.x, t.y, t.z, 0.62 * (0.55 + 0.45 * L), col(SUN), 0.24, RB.LIGHT, 1, 0.55 + 0.45 * L); c.trail(k + 1, t.x, t.y, t.z, 0.17, WHITE, 0.16, RB.STREAK, 1, 1); if (L > 0.9) c.trail(k + 2, t.x, t.y + 0.5 * Math.cos(a), t.z, 0.06, col(SKY), 0.28, RB.STREAK, 1, 0.9);
      const R = 0.80 * s, arc = (off: number, w: number, c0: string): void => brush(c, (u) => { const b = a + off - (1 - u) * 1.5; AT.x = t.x + sx * Math.cos(b) * R; AT.y = t.y - Math.sin(b) * R; AT.z = t.z + sz * Math.cos(b) * R; }, 9, 0, 1, w, c0, 0.9, '#ffffff', null, 0.6); if (L > 0.9) { arc(Math.PI / 2, 0.15, SUN); arc(-Math.PI / 2, 0.15, SUN); } // smear: where the two faces of it have just been
      const g = c.y(t.x, t.z); c.decals.push(D.POOL, t.x, g, t.z, 1.0, 1.0, 0, col(SUN), 0.45 * L, 0.5, c.now, t.seed); if (Math.random() < 34 * c.dt * L) { c.puff(FINE, 1, t.x, t.y, t.z, 2.4, 1.2, 0.3, 1.3); if (Math.random() < 0.35) c.bolt(t.x, t.y, t.z, t.x + rnd(-1, 1) - sx, g + 0.1, t.z + rnd(-1, 1) - sz, col(SUN), 0.05, 0.11, 0); }
    },
  },
  lands: { /** a lob that lands has no radius (the burst that comes with it draws it); the great one has */ hammer(c, e, v) { if (e.r > 2.5) greatLands(c, v, e.x, e.z, e.r, mine(v)); } },

  zones: {
    /** up to the neck in the ground, and it hums */
    hammer(c, z, _k, v) {
      const L = v.localSlots.includes(z.owner) ? 1 : 0.55, y = c.y(z.x, z.z), m = mem(c), i = z.owner & 3, in_ = Math.min(1, z.t / 0.22), left = z.dur - z.t, hum = 1 + 0.25 * Math.sin(c.now * 19), sh = 0.03 * Math.sin(c.now * 47) * (left < 1.6 ? 2.2 : 1); if (left <= 0) return; m.plant[i] = { x: z.x, z: z.z };
      lookQ(0.34 + sh, -1, 0.22, z.id * 1.3); c.rich.push(HAMMER, z.x, y + 0.34 - 0.10 * Math.sin(in_ * 9) * (1 - in_), z.z, Q.x, Q.y, Q.z, Q.w, 1.32, 1.32, 1.32, IRON, col(SUN), 1.2 * hum); c.decals.push(D.STATIC, z.x, y, z.z, 1.9, 1.9, 0, col(SUN), 0.85 * in_, 0.4, z.t, z.id * 0.37); c.decals.push(D.POOL, z.x, y, z.z, 1.5 * hum, 1.5 * hum, 0, col(SUN), 0.5 * L, 0.5, z.t, 0.3);
      if (Math.random() < 9 * c.dt) { crawl(c, z.x, y + 0.3, z.z, 0.55, 1.5, 0.055); if (Math.random() < 0.5) c.puff(FINE, 2, z.x, y + 1, z.z, 2, 2.4, 0.2); } if (left < 1.6 && Math.random() < 10 * c.dt) c.sprites.emit(ZAP, z.x + rnd(-0.3, 0.3), y + rnd(0.6, 1.6), z.z, 0, 0, 0, 0.7);
    },
    rod(c, z, _k, v) {
      const L = v.localSlots.includes(z.owner) ? 1 : 0.55, y = c.y(z.x, z.z), m = mem(c), t = z.t, left = z.dur - t; if (left <= 0) return; const key = z.id, b = m.beat.get(key); if (b === undefined) { m.beat.set(key, 0.5); if (m.beat.size > 40) m.beat.clear(); if (t < 0.5) { c.decals.add(D.CRACK, z.x, z.z, 1.3, c.dustDark, 1.3); c.decals.add(D.RING, z.x, z.z, z.r, col(SUN), 0.5, { p: 1, alpha: L }); c.sprites.emit(CLANG, z.x, y + 0.5, z.z, 0, 1, 0, 1.9); c.wheel(P.skirt, 6, z.x, z.z, 0.3, 0.12, 2.6, 0.4, 0, 1, c.dust); c.bolt(z.x, y + 8, z.z, z.x, y + 2.4, z.z, col(SUN), 0.11, 0.2, 1); c.flash(z.x, y + 2, z.z, SUN, 12 * L, 6, 0.18); } return; }
      const beat = 0.9, ph = (t % beat) / beat, up = Math.min(1, t / 0.3), wob = (1 - up) * 0.22 * Math.sin(t * 46), out = Math.min(1, left / 0.25); lookQ(Math.sin(1.1) * wob, 1, Math.cos(1.1) * wob); /* +z up: stand it on end */ mulQ(Q.x, Q.y, Q.z, Q.w, Math.SQRT1_2, 0, 0, Math.SQRT1_2); c.rich.push(ROD, z.x, y - 0.06 - (1 - out) * 1.2, z.z, Q.x, Q.y, Q.z, Q.w, 1, 1 + 0.16 * (1 - up) * Math.cos(t * 40), 1, IRON2, col(SUN), 0.7 + 1.6 * Math.max(0, 1 - ph * 3));
      if (b - c.dt <= 0) { m.beat.set(key, beat); c.decals.add(D.RING, z.x, z.z, z.r, col(SUN), 0.62, { p: 1, alpha: 0.42 * L }); } else m.beat.set(key, b - c.dt); c.decals.push(D.STATIC, z.x, y, z.z, 1.5, 1.5, 0, col(SUN), 0.75 * out, 0.4, t, z.id * 0.31); for (let i = 0; i < 2; i++) { const q = (ph * 1.4 + i * 0.5) % 1, r = 0.34 * (1 - 0.5 * q); line(c, (u) => { const a = u * 6.283 + t * 6; AT.x = z.x + Math.sin(a) * r; AT.z = z.z + Math.cos(a) * r; AT.y = y + 0.3 + q * 1.9; }, 10, 0, 1, 0.045, HOT, (1 - q) * L * out, false); } if (Math.random() < 7 * c.dt) crawl(c, z.x, y + 0.5, z.z, 0.26, 1.6, 0.045);
    },
    /** the cloud stays where it was */
    thunder(c, z, _k, v) {
      const L = v.localSlots.includes(z.owner) ? 1 : 0.55, y = c.y(z.x, z.z), in_ = Math.min(1, z.t / 0.5), out = Math.min(1, (z.dur - z.t) / 0.6), k = in_ * out; if (k <= 0) return; const s0 = Math.sin(c.now * 0.9 + z.id), hit = Math.max(0, Math.sin(c.now * 7.3 + z.id) * Math.sin(c.now * 3.1) - 0.6) * 3;
      const N = 7, at = (i: number): [number, number, number] => { const a = Math.PI + (i / (N - 1) - 0.5) * 2.3, r = z.r * (0.94 + 0.05 * (i & 1)); return [z.x + Math.sin(a) * r, c.ground.y(z.x + Math.sin(a) * r, z.z + Math.cos(a) * r) + 3.3 + 0.35 * Math.sin(i * 1.9 + s0), z.z + Math.cos(a) * r]; }; // round the far side of it, so that it hides nobody
      for (let i = 0; i < N; i++) { const [px, py, pz] = at(i), s = (i & 1 ? 0.78 : 1.12) * k * (1 + 0.05 * Math.sin(c.now * 1.7 + i)); yawQ(i * 2.1 + z.id); c.light.push(CLOUDS, px, py, pz, Q.x, Q.y, Q.z, Q.w, s, s, s, hit > 0.3 && i % 3 === Math.floor(c.now * 5) % 3 ? LIT : i & 1 ? STORMY : CLOUD); }
      c.decals.push(D.STATIC, z.x, y, z.z, z.r, z.r, 0, col(SUN), 0.5 * k * (0.5 + 0.5 * L), 0.4, z.t, z.id * 0.29); if (Math.random() < 4.5 * c.dt) { const [px, py, pz] = at(Math.floor(rnd(0, N))), a = rnd(0, 6.28), r = z.r * 0.75 * Math.sqrt(Math.random()), gx = z.x + Math.sin(a) * r, gz = z.z + Math.cos(a) * r, g = c.y(gx, gz); c.bolt(px, py - 0.4, pz, gx, g + 0.1, gz, col(SUN), 0.085 * (0.6 + 0.4 * L), 0.16, 1); c.sprites.emit(ZAP, gx, g + 0.3, gz, 0, 0, 0, 1.1); c.puff(FINE, 4 * L, gx, g + 0.3, gz, 3, 2.4, 0.1); } if (Math.random() < 16 * c.dt * L) { const [px, py, pz] = at(Math.floor(rnd(0, N))), dx = rnd(-0.8, 0.8); c.streak(px + dx, py - 0.5, pz, px + dx - 0.15, py - 1.7, pz + 0.1, 0.03, col(SKY), 0.16); }
    },
  },

  bursts: {
    /** planted, or the ground shaking once more after the great one */
    landing(c, e, v, loud) { const q = mem(c).great[e.by & 3], after = !!q && c.now - q.t > 0.7 && c.now - q.t < 4 && len2(q.x - e.x, q.z - e.z) < 0.5; if (!after) { lands(c, v, e.x, e.z, e.r, loud); return; } const y = c.y(e.x, e.z); c.decals.add(D.RING, e.x, e.z, e.r, col(SUN), 0.46, { p: 1, alpha: loud }); c.decals.add(D.CRACK, e.x, e.z, e.r * 0.8, col(DEEP), 1); groundWave(c, e.x, e.z, e.r, c.dust, 0.55 * loud); rays(c, e.x, e.z, e.r, loud > 0.9 ? 6 : 3, 0.1, 0.24); c.sprites.emit(CLANG, e.x, y + 0.6, e.z, 0, 1, 0, 2.6 * loud); c.toss(T.pebble, 5 * loud, e.x, y + 0.1, e.z, 3, 6, c.dustDark, c.dust); quake(v, 0.3 * loud, e.x, e.z); },
    overload(c, e, v, loud) { const y = c.y(e.x, e.z); mem(c).temper = mem(c).temper.filter((q) => { const t = v.state.towers.find((o) => o.id === q.id); return !t || len2(t.x - e.x, t.z - e.z) > 0.5; }); edges(c, e.x, e.z, 3, 0.12, 0.22); c.sprites.emit(P.crit, e.x, y + 2.2, e.z, 0, 1, 0, 2.8 * (0.6 + 0.4 * loud), col(HOT), col(AMBER)); c.sprites.emit(P.rays, e.x, y + 2.2, e.z, 0, 0, 0, 3 * loud, col(SUN)); c.decals.add(D.RING, e.x, e.z, e.r, col(SUN), 0.5, { p: 1, alpha: loud }); c.decals.add(D.STATIC, e.x, e.z, 2.6, col(SUN), 0.7); c.puff(SPARK, 20 * loud, e.x, y + 2.2, e.z, 8, 4, 0.4, 1.2); c.flash(e.x, y + 2.5, e.z, SUN, 24 * loud, e.r, 0.24); quake(v, 0.3 * loud, e.x, e.z); },
    /** somebody has stung the rod and wishes he had not */
    star(c, e, _v, loud) { const y = c.y(e.x, e.z); c.sprites.emit(ZAP, e.x, y + 2.1, e.z, 0, 0, 0, 2.4); c.puff(SPARK, 9 * loud, e.x, y + 2.1, e.z, 4, 2, 0.2); rays(c, e.x, e.z, 1.6, 3, 0.07, 0.16); c.flash(e.x, y + 2, e.z, SUN, 9 * loud, 4, 0.12); },
  },

  each(c, v, x) {
    const h = x as Hero, m = mem(c), i = h.id & 3, L = v.localSlots.includes(h.id) ? 1 : 0.55, px = h.px + (h.x - h.px) * v.alpha, pz = h.pz + (h.z - h.pz) * v.alpha, y = c.y(px, pz), out = (h.flags & HF.EMPTYHAND) !== 0;
    if (m.empty[i] && !out && h.state === 'alive') { const t = tipOf(c, v, h.id); c.sprites.emit(CLANG, t.x, t.y, t.z, 0, 1, 0, 1.5); c.sprites.emit(P.pop, t.x, t.y, t.z, 0, 0, 0, 1.4, WHITE, col(SUN)); c.puff(SPARK, 6 * L, t.x, t.y, t.z, 3, 3, 0.1); if (c.now - m.out[i] > 1.2) { c.decals.add(D.BURST, px, pz, 2.6, col(HOT), 0.28, { p: 1, alpha: L }); c.wheel(P.skirt, 5 * L, px, pz, 0.4, 0.12, 2.6, 0.3, 0, 1, c.dust); quake(v, 0.1 * L, px, pz); } } // caught: a clap of light in the glove, and if it came from far she slides a little
    else if (!m.empty[i] && out) { m.out[i] = c.now; const t = tipOf(c, v, h.id, 'hand'); c.sprites.emit(P.star, t.x, t.y, t.z, Math.sin(h.dir), 0.1, Math.cos(h.dir), 1.1, col(HOT), col(AMBER)); } m.empty[i] = out;
    if (out && (m.zap -= c.dt) < 0) { m.zap = rnd(0.08, 0.2); const t = tipOf(c, v, h.id, Math.random() < 0.5 ? 'hand' : 'tip'); c.bolt(t.x, t.y, t.z, t.x + rnd(-0.4, 0.4), t.y + rnd(-0.3, 0.45), t.z + rnd(-0.4, 0.4), col(SUN), 0.035, 0.1, 0); }
    if (h.dashT > 0 || h.flags & HF.DASHING) { c.trail(500800 + i, px, y + 0.85, pz, 0.55 * (0.55 + 0.45 * L), col(SUN), 0.3, RB.LIGHT, 1, 1); c.trail(500810 + i, px, y + 0.95, pz, 0.16, WHITE, 0.22, RB.STREAK, 1, 1); if (Math.random() < 30 * c.dt) { c.bolt(px, y + rnd(0.2, 1.4), pz, px + rnd(-1, 1), y + 0.05, pz + rnd(-1, 1), col(SUN), 0.055, 0.14, 0); c.puff(FINE, 2, px, y + 0.4, pz, 2, 1.6, 0.3, 1.2); } }
    if (m.frame === c.now) return; m.frame = c.now; // once a frame, whoever asks first: the towers that still have blows in them
    for (const q of m.temper) { const t = v.state.towers.find((o) => o.id === q.id); if (!t || c.now > q.until || q.n <= 0) { q.n = 0; continue; } if (c.now < q.until - ABILITIES.temper.n.dur[0] && t.shotT === q.shotT) { /* still glowing from the last stroke */ } const ty = c.y(t.x, t.z); if (t.shotT !== q.shotT) { q.shotT = t.shotT; q.n--; c.sprites.emit(ZAP, t.x, ty + 2.3, t.z, Math.sin(t.aim), 0, Math.cos(t.aim), 2); c.decals.add(D.RING, t.x, t.z, 2, col(SUN), 0.24, { p: 1 }); edges(c, t.x, t.z, 2.4, 0.07, 0.12); } c.decals.push(D.STATIC, t.x, ty, t.z, 1.75, 1.75, 0, col(SUN), 0.8, 0.4, c.now, q.id * 0.37); if ((q.beat -= c.dt) < 0) { q.beat = rnd(0.07, 0.2); crawl(c, t.x, ty + 0.4, t.z, 1.0, 2, 0.05); } } if (m.temper.some((q) => q.n <= 0)) m.temper = m.temper.filter((q) => q.n > 0);
  },
};
