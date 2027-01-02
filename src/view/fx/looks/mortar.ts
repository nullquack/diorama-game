/**
 * The Festival Rocket: a striped paper rocket on a stick of gold, and then a flower of fire over the road. Every flower is drawn in strokes of light that bend down as they die, and it always hangs in the air so that whoever plays sees it from the front.
 * With one branch seven comet stars fall out of it, with the other it is a white one that blinds. In the great act there are ten in two seconds, and the last ones carry what the other towers know.
 */
import * as THREE from 'three';
import { hasSig, inGold } from '@/content/towers';
import type { Tower } from '@/sim/types';
import { solid, type Look } from '../looks';
import { col, rnd } from '../common';
import type { Core } from '../core';
import { D } from '../decals';
import { groundWave, P, PLAYER, T } from '../recipes';
import { act, gather, memo, quake } from '../dolls';
import { RB } from '../ribbons';
import { Q, lookQ } from '../solids';
import { burst, clamp01, Flock, h1, HOOP, INK, onLand, room, shade, some, standing, tail, wet } from '../towerkit';

const GOLD = '#ffb72e', PALE = '#fff3c0', ROCKET = solid('mrocket'), SPARK = { ...P.finespark, color: PALE, color2: GOLD }, WISP = { ...P.smoke, color: '#f1e6ee', color2: '#a99cc0', size: [0.16, 0.26] as const, life: [0.5, 0.8] as const };
type Pair = readonly [string, string];
const EVENING: readonly Pair[] = [['#ff5aa8', '#ffd34a'], ['#ffb72e', '#ff5a2c'], ['#3fe6d8', '#fff3c0'], ['#8ee84a', '#ffe45c']], STARS: readonly Pair[] = [['#ffb72e', '#e5243e'], ['#ff5a2c', '#ffd34a']], WHITE: readonly Pair[] = [['#ffffff', '#a9c4ff']], KNOWN: readonly Pair[] = [['#3fd2da', '#eefffa'], ['#8a7cff', '#f0eeff'], ['#6fe05a', '#f4ffc0'], ['#3fd2da', '#eefffa']];
const mem = memo(() => ({ up: new Flock(), stars: new Flock(), /** rockets of the great act so far, per tower */ show: new Map<number, { until: number; n: number }>(), side: new THREE.Vector3(), over: new THREE.Vector3() }));

/** The flower: strokes of light outward in the plane of the eye, in two colours, that bend down and go out from the inside. */
function flower(c: Core, x: number, y: number, z: number, r: number, pair: Pair, own: string | null, big: boolean): void {
  const M = mem(c), cam = c.ctx.engine.camera, sx = M.side.setFromMatrixColumn(cam.matrixWorld, 0).clone(), up = M.over.setFromMatrixColumn(cam.matrixWorld, 1).clone(), q = room(c, 1.6), n = Math.round((big ? 26 : 18) * (0.6 + 0.4 * q)), s0 = rnd(0, 6.28), a = col(pair[0]), b = col(pair[1]), L = big ? 0.85 : 0.62;
  act(c, L, (k) => { // twelve pictures a second would be enough, but it is over so soon
    const out = 1 - (1 - Math.min(1, k * 1.5)) ** 3, back = clamp01((k - 0.24) / 0.76) ** 1.3, drop = 1.3 * k * k; for (let i = 0; i < n; i++) { const two = i % 2, t = s0 + i / n * 6.283, l = r * (two ? 0.62 : 0.98) * (0.92 + 0.14 * h1(i * 3 + s0)), ux = Math.cos(t), uy = Math.sin(t), u1 = out, u0 = Math.max(back * 0.96, u1 * 0.18); if (u1 - u0 < 0.02) continue;
      c.ribbons.begin(RB.STREAK, (two ? 0.1 : 0.14) * (1 - 0.6 * back), two ? b : a, 1, 1); for (let j = 0; j <= 3; j++) { const u = u0 + (u1 - u0) * j / 3, d = l * u, fall = drop * u * u * r * 0.3; c.ribbons.pt(x + sx.x * ux * d + up.x * uy * d, y + sx.y * ux * d + up.y * uy * d - fall, z + sx.z * ux * d + up.z * uy * d, 1, 0.25 + 0.95 * j / 3); } }
  });
  c.sprites.emit(P.flare, x, y, z, 0, 0, 0, r * 1.25, null, a); c.sprites.emit(HOOP, x, y, z, 0, 0, 0, r * 0.95, b, a); for (let i = 0; i < 2; i++) burst(c, { ...P.spark, life: [0.5, 0.95] as const }, (big ? 11 : 6) * q, x, y, z, r * 2.3, 1.1, i ? b : a, i ? a : b, 1); if (own) { burst(c, { ...P.spark, life: [0.35, 0.5] as const, size: [0.06, 0.09] as const, stretch: 0.12 }, 9, x, y, z, r * 1.2, 1, col(own), col(own)); c.sprites.emit(HOOP, x, y, z, 0, 0, 0, r * 0.42, col('#ffffff'), col(own), 0.04, 1.3); }
  c.flash(x, y + 0.5, z, pair[0], (big ? 20 : 12) * q, r + 7, 0.45); const g = c.y(x, z); if (onLand(c, x, z)) { c.decals.add(D.POOL, x, z, r * 1.5, a, 0.6, { color2: INK, p: 0.34, alpha: 0.9 * q }); c.decals.add(D.RING, x, z, r, b, 0.4, { p: 1, alpha: 0.7 }); } if (y - g < 2) groundWave(c, x, z, r * 0.8, c.dust, 0.7 * q);
}
const showing = (c: Core, t: Tower | undefined): { until: number; n: number } | null => { const s = t && mem(c).show.get(t.id); return s && s.until > c.now ? s : null; };

export const look: Look = {
  shots: {
    rocket: (c, p, t, v) => {
      const w = standing(v, p.owner - 100), k = w?.branch ? 1.2 : 1; mem(c).up.see(c, p, t); shade(c, t, 1.5, col(GOLD), 0.55); tail(c, t, 16, 0.2, 0.26 * k, col('#e5243e'), 0, 0.8, RB.STREAK, 5); tail(c, t, 16, 0.16, 0.15 * k, col(w?.branch === 'b' ? '#ffffff' : GOLD), 1, 1, RB.STREAK, 5);
      lookQ(t.vx, t.vy, t.vz, t.age * 9); c.light.push(ROCKET, t.x, t.y, t.z, Q.x, Q.y, Q.z, Q.w, k, k, k, col(w?.branch === 'b' ? '#eaf0ff' : '#e5243e'), col(PALE), 1);
      for (let i = some(c, 22); i > 0; i--) c.sprites.emit(SPARK, t.x - t.vx * 0.03, t.y - t.vy * 0.03, t.z - t.vz * 0.03, -t.vx * 0.15 + rnd(-1, 1), -t.vy * 0.15 + rnd(-1, 1), -t.vz * 0.15 + rnd(-1, 1), 1); for (let i = some(c, 9); i > 0; i--) c.sprites.emit(WISP, t.x - t.vx * 0.06, t.y - t.vy * 0.06, t.z - t.vz * 0.06, 0, 0.3, 0, 1);
    },
    star: (c, p, t) => { if (p.owner >= 100) mem(c).stars.see(c, p, t); shade(c, t, 1.05, col(GOLD), 0.4); tail(c, t, 16, 0.16, 0.2, col('#e5243e'), 0, 0.85, RB.STREAK, 4); tail(c, t, 16, 0.13, 0.13, col(GOLD), 1, 1, RB.STREAK, 4); c.ribbons.begin(RB.STREAK, 0.16, col(PALE), 1, 1); c.ribbons.pt(t.x - t.vx * 0.012, t.y - t.vy * 0.012, t.z - t.vz * 0.012, 1, 0.9); c.ribbons.pt(t.x + t.vx * 0.014, t.y + t.vy * 0.014, t.z + t.vz * 0.014, 1, 0.5); },
  },
  lands: {
    rocket: (c, e, v) => { // whose it was: the one that was nearest when it was last seen
      let best = 4, own = 0; for (const f of mem(c).up.flying()) { const d = Math.hypot(f.x - e.x, f.y - e.y, f.z - e.z); if (d < best) { best = d; own = f.owner; } } const t = standing(v, own - 100), s = showing(c, t), great = !!s, last = s ? ++s.n - 7 : -1; let list = t?.branch === 'a' ? STARS : t?.branch === 'b' ? WHITE : EVENING; let pair = list[Math.floor(h1(c.now * 7 + e.x) * list.length)]; if (great && t) { list = EVENING; pair = last >= 0 && hasSig(t.craft) ? KNOWN[last % 4] : list[(s?.n ?? 0) % 4]; }
      const r = Math.max(2.4, e.r), blind = t?.branch === 'b'; flower(c, e.x, e.y, e.z, r * (blind ? 1.1 : 1.05), pair, t && inGold(t.craft) && t.by >= 0 ? PLAYER[(v.state.heroes[t.by]?.color ?? 0) % 4] : null, great || !!t?.branch); if (blind) { c.sprites.emit({ ...P.rays, color: '#ffffff', color2: '#a9c4ff' }, e.x, e.y, e.z, 0, 0, 0, r * (0.45 + 0.2 * room(c, 0.5))); c.sprites.emit({ ...HOOP, form: [1, 0.05, 0, 0] as const }, e.x, e.y, e.z, 0, 0, 0, r * 1.1, col('#ffffff'), col('#a9c4ff'), 0.05); } quake(v, great ? 0.16 : 0.09, e.x, e.z);
      if (last >= 0 && t && hasSig(t.craft)) { const a = col(pair[0]), b = col(pair[1]); if (last % 2 === 0 && last !== 2) { if (onLand(c, e.x, e.z)) c.decals.add(D.FROST, e.x, e.z, r, a, 1.2); c.toss(T.ice, 5, e.x, e.y, e.z, 4, 3, b, a, 1); } else if (last === 1) for (let i = 0; i < 4; i++) { const q = rnd(0, 6.28), d = r * rnd(0.3, 0.9), x = e.x + Math.sin(q) * d, z = e.z + Math.cos(q) * d; c.bolt(e.x, e.y, e.z, x, c.y(x, z), z, a, 0.14, 0.26, 1); } else c.puff(P.leaf, 9, e.x, e.y, e.z, 4, 2, 0.4, 1.5, a, col('#1f9a4c')); }
    },
    star: (c, e) => { // others let stars fall too (the orrery): this is only what every falling star does
      if (wet(c, e.x, e.y, e.z, 0.7)) return; const y = c.y(e.x, e.z), r = Math.max(1.1, e.r), q = room(c, 0.45); c.sprites.emit({ ...P.star, color: PALE, color2: GOLD, form: [8, 0.28, 0.3, 0.04] as const }, e.x, y + 0.4, e.z, 0, 1, 0, 0.9 + r * 0.45); c.decals.add(D.RING, e.x, e.z, r, col(GOLD), 0.35, { p: 1 }); c.decals.add(D.SCORCH, e.x, e.z, r * 0.45, c.dustDark, 1, { alpha: 0.6 }); c.puff(P.skirt, 2 * q, e.x, y + 0.1, e.z, 2.4, 0.6, 0.15, 0.9, c.dust); burst(c, SPARK, 6 * q, e.x, y + 0.4, e.z, 4.5, 1.1, null, null, 2);
    },
  },
  each: (c) => { const M = mem(c); M.up.gone(c, () => undefined); M.stars.gone(c, () => undefined); },
  wake: (c, e) => { const { x, z } = e, y = c.y(x, z); mem(c).show.set(e.id, { until: c.now + e.t + 4.2, n: 0 }); gather(c, x, y + 2.2, z, 3, PALE, 12, e.t); c.later(e.t, () => { c.decals.add(D.RING, x, z, 3, col(GOLD), 0.45, { p: 1 }); c.flash(x, y + 3, z, GOLD, 16, 9, 0.4); c.wheel(P.skirt, 9, x, z, 0.9, 0.2, 5, 0.7, 0, 1.6, c.dust); }); for (let i = 0; i < 10; i++) c.later(e.t + i * 0.22, () => c.puff(SPARK, 9, x, y + 2.3, z, 3.4, 8, 0.2, 1.4)); },
  solids: { mrocket: { tris: 130, make(b) { // striped paper, a cap of gold, a stick, fins
    const g = (r0: number, r1: number, l: number, n: number): THREE.BufferGeometry => new THREE.CylinderGeometry(r1, r0, l, n, 1, true).rotateX(Math.PI / 2); for (let i = 0; i < 4; i++) b.add(g(0.15, 0.15, 0.17, 7), i % 2 ? { tint: 2, rough: 0.8 } : { tint: 1, rough: 0.8 }, [0, 0, -0.25 + i * 0.17]); b.add(g(0.19, 0.01, 0.32, 7), { color: '#ffc43a', rough: 0.3, metal: 0.5 }, [0, 0, 0.5]).add(new THREE.BoxGeometry(0.045, 0.045, 1.1), { color: '#c08a4a', rough: 0.9 }, [0, -0.16, -0.55]);
    for (let i = 0; i < 3; i++) { const a = i * 2.094; b.add(new THREE.BoxGeometry(0.03, 0.2, 0.24), { color: '#3a2a6e', rough: 0.8 }, [Math.sin(a) * 0.2, Math.cos(a) * 0.2, -0.26], [0, 0, -a]); } b.add(new THREE.OctahedronGeometry(0.12, 0), { color: '#fff3c0', glow: 1 }, [0, 0, -0.38], [0, 0, 0], [1, 1, 1.8]);
  } } },
};
