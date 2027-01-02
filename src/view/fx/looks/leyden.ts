/**
 * The Thunder Spire: violet lightning with a white heart. Nobody else has violet bolts: Tora's are yellow, a storm of the sky is blue. One bolt that jumps from one to the next, or, with the other branch, a ring of them out over the ground.
 * In the great act a cloud draws over the whole range and strikes eight times; with the signature the last one leaves a ball that rolls along the road.
 */
import { solid, type Ev, type Look } from '../looks';
import { col, rnd } from '../common';
import type { Core } from '../core';
import { D } from '../decals';
import { act, memo, quake } from '../dolls';
import { P } from '../recipes';
import { RB } from '../ribbons';
import { M } from '../sprites';
import { clamp01, h1, HOOP, onLand, room, some } from '../towerkit';
import type { ViewCtx } from '../../types';
import * as THREE from 'three';

const STORM = '#8a7cff', PALE = '#f0eeff', NIGHT = '#1e1552', LAMP = '#a99cff';
const ORB = solid('yorb'), ZAP = { ...P.zap, color: '#ffffff', color2: STORM }, FINE = { ...P.cold, color: PALE, color2: STORM };
/** a small dark cloud, there only for the blow: a whole roof of it would hide the road */
const CLOUD = { mode: M.SMOKE, life: [0.5, 0.75] as const, size: [0.42, 0.7] as const, grow: 1.5, drag: 1.2, wind: 0.1, turb: 0.1, color: '#8a7ed8', color2: '#2f2370' };
/** how high over the ground it strikes from, seconds of the storm */
const HIGH = 4.6, STORMS = 2.2;
const mem = memo(() => ({ storm: new Map<number, number>() }));
const V = col(STORM);

/** lightning that crawls over the ground round a place */
function crawl(c: Core, x: number, z: number, r: number, w = 0.06, dur = 0.14): void { const a = rnd(0, 6.283), d = r * Math.sqrt(Math.random()), x0 = x + Math.sin(a) * d, z0 = z + Math.cos(a) * d, b = a + rnd(1, 2.4), l = rnd(0.5, 1.1) * Math.min(1.6, r * 0.6), x1 = x0 + Math.sin(b) * l, z1 = z0 + Math.cos(b) * l; if (onLand(c, x0, z0) && onLand(c, x1, z1)) c.bolt(x0, c.y(x0, z0) + 0.15, z0, x1, c.y(x1, z1) + rnd(0.1, 0.5), z1, V, w, dur, 0); }

/** it goes from one to the next: the first leap is the thickest */
function leap(c: Core, pts: [number, number, number][], q: number): void {
  const p0 = pts[0]; if (!p0) return; c.sprites.emit(ZAP, p0[0], p0[1], p0[2], 0, 0, 0, 1.1); for (let i = 1; i < pts.length; i++) { const p = pts[i - 1], e = pts[i], k = 1 - 0.045 * i; c.later((i - 1) * 0.018, () => { c.bolt(p[0], p[1], p[2], e[0], e[1], e[2], V, (i === 1 ? 0.2 : 0.14) * k, 0.28, i === 1 ? 2 : i < 4 ? 1 : 0); c.sprites.emit(ZAP, e[0], e[1], e[2], 0, 0, 0, 1.25 * k); c.puff(FINE, 3 * q, e[0], e[1], e[2], 6, 4, 0.08, 1.1); if (i === 1) c.flash(e[0], e[1] + 0.5, e[2], LAMP, 9 * q, 6, 0.2, 0.4); }); }
}
/** out of the cloud, straight down */
function strikes(c: Core, v: ViewCtx, pts: [number, number, number][]): void {
  const [x0, y0, z0] = pts[0], [x, y, z] = pts[pts.length - 1], r = 1.9, hx = x + (x0 - x) * 0.25, hz = z + (z0 - z) * 0.25, hy = Math.max(y0, y + HIGH + 1.5); c.bolt(hx, hy, hz, x, y, z, V, 0.4, 0.34, 3); c.bolt(hx + 0.4, hy, hz - 0.3, x, y, z, col(PALE), 0.14, 0.2, 1); c.sprites.emit({ ...ZAP, form: [9, 0.24, 0.4, 0.05] as const, life: [0.24, 0.28] as const }, x, y + 0.5, z, 0, 1, 0, 3.6); c.sprites.emit(ZAP, hx, hy, hz, 0, 0, 0, 2.4);
  for (let i = 0; i < 5; i++) c.sprites.emit(CLOUD, hx + rnd(-0.8, 0.8), hy + rnd(-0.1, 0.45), hz + rnd(-0.6, 0.6), rnd(-1, 1), 0.2, rnd(-1, 1), i ? 1 : 1.5);
  c.decals.add(D.STATIC, x, z, r * 1.1, V, 0.9); c.decals.add(D.BURST, x, z, r * 1.5, col(PALE), 0.3, { p: 1 }); c.decals.add(D.SCORCH, x, z, r * 0.7, col(NIGHT), 2.2, { alpha: 0.75 }); c.wheel(P.skirt, 5, x, z, 0.4, 0.15, 4.4, 0.5, 0, 1.3, c.dust); c.puff(FINE, 8, x, y + 0.3, z, 8, 7, 0.2, 1.5); c.flash(x, y + 2, z, LAMP, 24, 10, 0.24, 0.3); quake(v, 0.26, x, z);
}

/** the ring: out of the top, over the edge, along the ground to where it ends */
function crown(c: Core, v: ViewCtx, e: Ev<'pulse'>): void {
  const { x, z, r } = e, y = c.y(x, z), q = room(c, 1.5), n = Math.round(5 + 3 * q), s0 = rnd(0, 6.28); c.decals.add(D.RING, x, z, r * 1.04, V, 0.45, { p: 1 }); c.decals.add(D.BURST, x, z, r, col(PALE), 0.3, { p: 1, alpha: 0.7 }); c.sprites.emit(ZAP, x, y + 2.9, z, 0, 0, 0, 2.6); c.flash(x, y + 2, z, LAMP, 15 * q, r + 3, 0.24, 0.5); quake(v, 0.12, x, z);
  for (let i = 0; i < n; i++) { const a = s0 + i / n * 6.283 + rnd(-0.2, 0.2), d = r * rnd(0.82, 0.98), mx = x + Math.sin(a) * r * 0.34, mz = z + Math.cos(a) * r * 0.34, bx = x + Math.sin(a) * d, bz = z + Math.cos(a) * d; if (!onLand(c, bx, bz)) continue; c.bolt(x, y + 2.7, z, mx, c.y(mx, mz) + 0.5, mz, V, 0.15, 0.24, 0); c.bolt(mx, c.y(mx, mz) + 0.5, mz, bx, c.y(bx, bz) + 0.15, bz, V, 0.13, 0.3, 1); c.sprites.emit(ZAP, bx, c.y(bx, bz) + 0.25, bz, 0, 0, 0, 0.95); }
}

const chain = (c: Core, e: Ev<'chain'>, v: ViewCtx): void => { if ((mem(c).storm.get(e.tower) ?? 0) > c.now && e.pts.length === 2 && e.pts[0][1] - e.pts[1][1] > HIGH) strikes(c, v, e.pts); else leap(c, e.pts, room(c, 0.8)); };
const pulse = (c: Core, e: Ev<'pulse'>, v: ViewCtx): void => crown(c, v, e);
export const look: Look & { /** see needs: vfx.ts asks for them as soon as it knows the words */ chain?: typeof chain; pulse?: typeof pulse } = {
  chain, pulse,
  zones: {
    static: (c, z) => { const on = clamp01(z.t / 0.1) * clamp01((z.dur - z.t) / 0.25); c.decals.push(D.STATIC, z.x, c.y(z.x, z.z), z.z, z.r, z.r, 0, V, on, 0.5, z.t, h1(z.id)); for (let i = some(c, 3 + z.r * 1.2); i > 0; i--) crawl(c, z.x, z.z, z.r * 0.92, 0.09); },
    ball: (c, z, _k, v) => { // a ball of lightning that has come loose
      const a = v.alpha * 0.033, tx = Math.sin(z.dir), tz = Math.cos(z.dir), x = z.x + tx * Math.abs(z.v) * a, q = z.z + tz * Math.abs(z.v) * a, on = clamp01(z.t / 0.15) * clamp01((z.dur - z.t) / 0.15), r = z.r * 0.78 * (0.7 + 0.3 * on), y = c.y(x, q) + r * 0.95, tw = Math.floor(c.now * 14), s = r * (1 + 0.07 * (h1(tw) - 0.5)); if (on <= 0) return;
      c.light.push(ORB, x, y, q, 0, 0, 0, 1, s * 1.3, s * 1.3, s * 1.3, V, col('#ffffff'), 1); c.decals.push(D.STATIC, x, c.y(x, q), q, z.r * 1.35, z.r * 1.35, 0, V, on, 0.5, z.t, h1(z.id));
      for (let i = 0; i < 3; i++) { const t0 = h1(tw + i * 3.3) * 6.28, e = h1(tw * 1.7 + i) * 2 - 1, n = 11; c.ribbons.begin(RB.BOLT, 0.1, i ? V : col(LAMP), on, 1); for (let j = 0; j <= n; j++) { const b = t0 + j / n * 5.2, R = r * (1.18 + 0.24 * (h1(tw + j * 5.1 + i) - 0.5)), cy = Math.sin(b) * (1 - Math.abs(e) * 0.5); c.ribbons.pt(x + Math.cos(b) * R, y + cy * R, q + (e * Math.cos(b * 2) * 0.6) * R, 1, j === 0 || j === n ? 0.2 : 1); } }
      if (Math.random() < c.dt * 16) { const b = rnd(0, 6.28), px = x + Math.sin(b) * z.r * 1.5, pz = q + Math.cos(b) * z.r * 1.5; c.bolt(x + Math.sin(b) * r, y, q + Math.cos(b) * r, px, c.y(px, pz) + 0.1, pz, V, 0.08, 0.12, 0); c.sprites.emit(ZAP, px, c.y(px, pz) + 0.15, pz, 0, 0, 0, 0.6); } for (let i = some(c, 12); i > 0; i--) c.sprites.emit(FINE, x, y, q, rnd(-4, 4), rnd(-1, 4), rnd(-4, 4), 1);
      if (z.dur - z.t < c.dt * 1.5) { c.sprites.emit(ZAP, x, y, q, 0, 0, 0, 3.4); c.sprites.emit(HOOP, x, y, q, 0, 0, 0, 3, col('#ffffff'), V); c.puff(FINE, 12, x, y, q, 8, 5, 0.2, 1.3); c.flash(x, y + 1, q, LAMP, 14, 8, 0.25); }
    },
  },
  wake: (c, e, v) => {
    const { x, z } = e, y = c.y(x, z), R = Math.min(e.r, 9); mem(c).storm.set(e.id, c.now + e.t + STORMS + 0.3); c.overlay.tone(x, y, z, NIGHT, 0.42, STORMS + 0.3, 5); void v;
    c.decals.add(D.RING, x, z, R * 1.05, V, 0.6, { p: 1, alpha: 0.8 });
    act(c, STORMS, (_k, t) => { if (Math.random() < c.dt * 13) { const a = rnd(0, 6.28), d = R * rnd(0.1, 0.8), px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d, b = a + rnd(0.8, 2.2); c.bolt(px, y + HIGH + 2, pz, px + Math.sin(b) * 2.6, y + HIGH + 2 + rnd(-0.3, 0.6), pz + Math.cos(b) * 2.6, V, 0.1, 0.13, 1); if (t < STORMS - 0.3) for (let i = some(c, 200); i > 0; i--) { const u = rnd(0, 6.28), s = R * Math.sqrt(Math.random()), qx = x + Math.sin(u) * s, qz = z + Math.cos(u) * s; c.streak(qx, y + 3.5, qz, qx + 0.15, y + 2.3, qz, 0.03, col(LAMP), 0.14); } } }, e.t);
  },
  solids: { yorb: { tris: 100, make(b) { b.add(new THREE.IcosahedronGeometry(0.5, 1), { tint: 1, rough: 0.2, glow: 1 }, [0, 0, 0], [0, 0, 0], 1, true).add(new THREE.OctahedronGeometry(0.56, 0), { tint: 2, rough: 0.2, glow: 1 }, [0, 0, 0], [0.5, 0.4, 0], [0.92, 0.92, 0.92], true); } } },
};

