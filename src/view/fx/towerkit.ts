/**
 * Small tools the looks of several towers draw with: a streak that is bent like the flight itself, the shadow of what is about to come down, the road as a curve, shots that are gone without having said where.
 * Nothing here knows a tower. What they look like stands in ./looks.
 */
import * as THREE from 'three';
import type { LevelDef } from '@/levels/types';
import { Path } from '@/sim/path';
import type { Projectile, Tower } from '@/sim/types';
import type { Track } from '../projectiles';
import type { ViewCtx } from '../types';
import { col, len2, len3, rnd } from './common';
import type { Core } from './core';
import { D } from './decals';
import { memo } from './dolls';
import { splash } from './recipes';
import { RB } from './ribbons';
import { mulQ, Q } from './solids';
import { M, type SpriteDef } from './sprites';

/** what falls in the rules falls this fast */
export const FALL = 16;
export const INK = col('#1b1430'), WHITE = col('#ffffff');
/** 0..1, the same for the same number */
export const h1 = (n: number): number => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
/** quick at first, then settling */
export const out3 = (k: number): number => 1 - (1 - clamp01(k)) ** 3;
/** comes up a little too far and settles */
export const pop = (k: number, over = 0.25): number => { const q = clamp01(k); return q * (1 + over * 3 * Math.sin(q * Math.PI) * (1 - q)); };
export const standing = (v: ViewCtx, id: number): Tower | undefined => v.state.towers.find((t) => t.id === id);
/** how many this frame for so many a second */
export const some = (c: Core, perSec: number): number => { const n = perSec * c.dt * c.sprites.k, f = Math.floor(n); return f + (Math.random() < n - f ? 1 : 0); };

const load = memo(() => ({ t: 0, n: 0 }));
/** 1 on a quiet board, down to .35 when something lands every moment: with 24 towers each bang is smaller, and the road stays readable */
export function room(c: Core, weight = 1): number { const l = load(c); l.n *= Math.exp(-(c.now - l.t) * 2.5); l.t = c.now; l.n += weight; return Math.max(0.35, Math.min(1, 1.15 - l.n * 0.055)); }

const roads = new WeakMap<LevelDef, Path[]>();
/** the piece of road between two places the rules have named: f(u) walks it, u = 0..1. Length in units. `lane` in units off the middle */
export interface Piece { len: number; at(u: number, lane?: number): { x: number; z: number; tx: number; tz: number } }
export function piece(v: ViewCtx, x: number, z: number, x2: number, z2: number): Piece {
  let R = roads.get(v.def); if (!R) roads.set(v.def, R = v.def.paths.map((p, i) => new Path(p.pts, p.width, i)));
  let best: Path | null = null, bd = 2.5, s0 = 0, s1 = 0; for (const P of R) { const a = P.nearest(x, z), b = P.nearest(x2, z2), d = a.d + b.d; if (d < bd) { bd = d; best = P; s0 = a.s; s1 = b.s; } }
  const out = { x: 0, z: 0, tx: 0, tz: 0 }; if (best) { const P = best; return { len: Math.abs(s1 - s0), at: (u, lane = 0) => P.at(s0 + (s1 - s0) * u, lane, out) }; }
  const l = len2(x2 - x, z2 - z) || 1, tx = (x2 - x) / l, tz = (z2 - z) / l; return { len: l, at: (u, lane = 0) => { out.x = x + (x2 - x) * u - tz * lane; out.z = z + (z2 - z) * u + tx * lane; out.tx = tx; out.tz = tz; return out; } };
}

/** What lies behind a shot, bent like its flight: `T` seconds of it. glow 0 = matt, above = with a white heart. */
export function tail(c: Core, t: Track, g: number, T: number, w: number, color: THREE.Color, glow = 1, alpha = 1, kind: number = RB.STREAK, n = 4): void {
  const q0 = Math.min(T, t.age); if (q0 * len3(t.vx, t.vy, t.vz) < 0.2) return; c.ribbons.begin(kind, w, color, alpha, glow, t.seed);
  for (let i = 0; i <= n; i++) { const q = q0 * (1 - i / n); c.ribbons.pt(t.x - t.vx * q, t.y - t.vy * q - 0.5 * g * q * q, t.z - t.vz * q, 1, i === n ? 0.55 : 0.04 + 1.2 * i / n); }
}
/** The shadow where it will come down: grows and tightens in the last `T` seconds. */
export function shade(c: Core, t: Track, r: number, color: THREE.Color, T = 0.8, g = FALL): void {
  if (t.vy >= 0) return; let gx = t.x, gz = t.z, gy = c.y(gx, gz), left = 0; for (let i = 0; i < 2; i++) { const h = Math.max(0, t.y - gy); left = (t.vy + Math.sqrt(t.vy * t.vy + 2 * g * h)) / g; gx = t.x + t.vx * left; gz = t.z + t.vz * left; gy = c.y(gx, gz); }
  if (left > T || c.ground.edge(gx, gz) < 0) return; const k = 1 - left / T; c.decals.push(D.SHADOW, gx, gy, gz, r * (1.35 - 0.35 * k), r * (1.35 - 0.35 * k), 0, color, 0.3 + 0.55 * k, k, t.age, t.seed);
}
/** turns end over end about an axis of its own, into Q */
export function tumble(seed: number, a: number): typeof Q { const b = seed * 3, k = Math.sin(a / 2); return mulQ(0, Math.sin(b), 0, Math.cos(b), k * 0.8, 0, k * 0.6, Math.cos(a / 2)); }
/** It came down in water: a splash, and nothing else. */
export function wet(c: Core, x: number, y: number, z: number, s: number): boolean { if (!c.ground.isWater(x, z) || y > c.y(x, z) + 0.4) return false; splash(c, x, c.y(x, z), z, s); return true; }
/** on the ground there */
export const onLand = (c: Core, x: number, z: number): boolean => c.ground.edge(x, z) > 0.15;

/** A homing shot never says where it has struck: it is simply gone. `see` every frame for each one; `gone` once a frame hands over those that were not seen any more. */
export interface Flown { id: number; owner: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; at: number; x0: number; y0: number; z0: number; p: Float32Array; n: number; beat: number }
export class Flock {
  private m = new Map<number, Flown>(); private pool: Flown[] = []; private frame = -1;
  constructor(/** points of its way it remembers, and seconds between them */ private readonly keep = 0, private readonly step = 0.035) {}
  see(c: Core, p: Projectile, t: Track): Flown {
    let f = this.m.get(p.id); if (!f) { f = this.pool.pop() ?? ({ p: new Float32Array(this.keep * 3) } as Flown); f.id = p.id; f.n = 0; f.beat = 0; f.x0 = t.x - t.vx * t.age; f.y0 = t.y - t.vy * t.age; f.z0 = t.z - t.vz * t.age; this.m.set(p.id, f); }
    f.owner = p.owner; f.x = t.x; f.y = t.y; f.z = t.z; f.vx = t.vx; f.vy = t.vy; f.vz = t.vz; f.at = c.now; f.beat -= c.dt;
    if (this.keep && f.beat <= 0) { f.beat = this.step; f.p.copyWithin(3, 0, (this.keep - 1) * 3); f.p[0] = t.x; f.p[1] = t.y; f.p[2] = t.z; if (f.n < this.keep) f.n++; } return f;
  }
  gone(c: Core, f: (x: Flown) => void): void { if (this.frame === c.now) return; this.frame = c.now; for (const [id, x] of this.m) { if (c.now - x.at <= c.dt * 1.5 + 1e-4) continue; this.m.delete(id); this.pool.push(x); f(x); } }
  /** those that were in the air a moment ago, and the last place they were seen */
  flying(): IterableIterator<Flown> { return this.m.values(); }
  /** its way so far as a ribbon, thin at the back */
  draw(c: Core, f: Flown, w: number, color: THREE.Color, glow = 1, alpha = 1, upTo = 99): void { const n = Math.min(f.n, upTo); if (!n) return; c.ribbons.begin(RB.STREAK, w, color, alpha, glow); for (let i = n - 1; i >= 0; i--) c.ribbons.pt(f.p[i * 3], f.p[i * 3 + 1], f.p[i * 3 + 2], 1, 0.06 + 0.8 * (1 - (i + 1) / (n + 1))); c.ribbons.pt(f.x, f.y, f.z, 1, 1); }
}

/** n sprites out of a point in all directions, in the air */
export function burst(c: Core, d: SpriteDef, n: number, x: number, y: number, z: number, v: number, size = 1, c1: THREE.Color | null = null, c2: THREE.Color | null = null, up = 0, life = 1): void {
  for (let i = c.sprites.count(n); i > 0; i--) { const a = rnd(0, 6.283), e = rnd(-1, 1), q = Math.sqrt(1 - e * e), s = v * rnd(0.45, 1); c.sprites.emit(d, x, y, z, Math.sin(a) * q * s, e * s + up, Math.cos(a) * q * s, size, c1, c2, 0, life); }
}
/** a ring of light that faces the viewer */
export const HOOP: SpriteDef = { mode: M.RING, life: [0.24, 0.3], size: [0.5, 0.56], grow: 2.1, color: '#ffffff', color2: '#ffffff', form: [1, 0.1, 0, 0] };
/** the next ribbon is one flat colour that shines by itself, without a white heart: fire, drawn ink */
export const flat = (c: Core, w: number, color: THREE.Color, alpha = 1, seed = 0): void => c.ribbons.begin(RB.BOLT, w / 0.62, color, alpha, 0, seed);
/** a loop on the ground, r units round x,z */
export function loop(c: Core, x: number, z: number, r: number, w: number, color: THREE.Color, alpha = 1): void { const n = Math.max(20, Math.round(r * 5)); flat(c, w, color, alpha); for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r; c.ribbons.pt(px, c.y(px, pz) + 0.07, pz, c.ground.edge(px, pz) > 0.1 ? 1 : 0, 0.75 + 0.35 * Math.sin(a * 5 + r)); } }
