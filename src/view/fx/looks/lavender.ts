/**
 * The Witch's Cauldron: green. A bubble out of the kettle that bursts over the road and is a cloud; a bottle that bursts up in the air; with the other branch a cloud with violet in it in which nobody remembers where they were going.
 * The clouds stand low and hug the ground, with balls of smoke along their rim and little in the middle: whoever walks in them must be seen. In the great act the brew runs out along the whole road.
 */
import * as THREE from 'three';
import type { Zone } from '@/sim/types';
import { solid, type Ev, type Look } from '../looks';
import { col, rnd } from '../common';
import type { Core } from '../core';
import { D } from '../decals';
import { act, quake } from '../dolls';
import { P, T } from '../recipes';
import { RB } from '../ribbons';
import { Q } from '../solids';
import { G, M } from '../sprites';
import { burst, clamp01, h1, HOOP, onLand, piece, room, shade, some, standing, tail, tumble, wet } from '../towerkit';
import type { ViewCtx } from '../../types';

const BREW = '#8fe04a', DEEP = '#2b8a3c', PALE = '#f4ffc0', VIOLET = '#b48aff', DUSK = '#5a35b8';
const FLASK = solid('lflask'), GREEN = col(BREW);
/** a ball of it: stays low, goes nowhere in a hurry */
const SMOG = { mode: M.SMOKE, life: [0.9, 1.6] as const, size: [0.34, 0.56] as const, grow: 1.5, drag: 1.6, gravity: -0.1, opacity: 0.82, wind: 0.2, turb: 0.12, ground: G.SLIDE, color: '#ccf57c', color2: '#23794a' }, DREAM = { ...SMOG, color: '#cfb0ff', color2: DUSK };
const BUBBLE = { ...P.firefly, life: [0.5, 1.1] as const, size: [0.11, 0.2] as const, color: PALE, color2: BREW }, POP = { ...HOOP, color: PALE, color2: BREW }, DROP = { ...P.drop, color: BREW, color2: PALE, size: [0.08, 0.15] as const };

/** A cloud that lies on the road. `violet`: the kind that makes them forget. */
function cloud(c: Core, v: ViewCtx, z: Zone, violet: boolean): void {
  const left = z.dur - z.t, on = clamp01(z.t / 0.22) * clamp01(left / 0.5), y = c.y(z.x, z.z), area = z.r * z.r; c.decals.push(D.HAZE, z.x, y, z.z, z.r, z.r, 0, col(violet ? VIOLET : BREW), on, 0.5, z.t, h1(z.id), col('#ffffff'), violet ? 1 : 0);
  const env = z.t < 0.35 ? 3 : left < 1 ? 0 : 1, ball = (inner: number, outer: number, s: number): void => { const a = rnd(0, 6.283), d = z.r * Math.sqrt(inner * inner + (outer * outer - inner * inner) * Math.random()), px = z.x + Math.sin(a) * d, pz = z.z + Math.cos(a) * d; if (onLand(c, px, pz)) c.sprites.emit(violet && Math.random() < 0.55 ? DREAM : SMOG, px, c.y(px, pz) + 0.18, pz, Math.cos(a) * 0.35, 0, -Math.sin(a) * 0.35, s); };
  for (let i = some(c, (0.5 + z.r * 1.15) * env); i > 0; i--) ball(0.8, 1, 0.8 + z.r * 0.06); for (let i = some(c, area * 0.05 * env); i > 0; i--) ball(0, 0.7, 0.5);
  for (let i = some(c, 0.6 + area * 0.28); i > 0; i--) { const a = rnd(0, 6.283), d = z.r * 0.9 * Math.sqrt(Math.random()), px = z.x + Math.sin(a) * d, pz = z.z + Math.cos(a) * d; if (onLand(c, px, pz)) c.sprites.emit(BUBBLE, px, c.y(px, pz) + 0.1, pz, 0, 1.1, 0, 1, violet ? col('#f0e4ff') : null, violet ? col(VIOLET) : null); }
  if (violet && Math.random() < 0.9 * c.dt) c.texts.add('?', z.x + rnd(-1, 1) * z.r * 0.6, y + 1.1, z.z + rnd(-1, 1) * z.r * 0.6, col('#e6d4ff'), rnd(0.7, 0.95), 1.6, 1, 0); // where were we going?
  const w = standing(v, z.owner - 100); if (w && z.t < 0.3 && z.r > 2.3 && Math.abs(w.shotT - (v.now - z.t)) < 0.12) { // the bubble that has become this
    const k = z.t / 0.3, hy = c.y(w.x, w.z) + 2.1, at = (u: number): [number, number, number] => [w.x + (z.x - w.x) * u, hy + (y + 0.6 - hy) * u + 5.2 * u * (1 - u), w.z + (z.z - w.z) * u]; if (k < 0.62) { const b = k / 0.62, a = Math.max(0, b - 0.38); for (const [wd, cc, g] of [[0.3, col(DEEP), 0], [0.17, violet ? col(VIOLET) : GREEN, 1]] as const) { c.ribbons.begin(RB.STREAK, wd, cc, 1, g); for (let i = 0; i <= 7; i++) { const u = a + (b - a) * i / 7, p = at(u); c.ribbons.pt(p[0], p[1], p[2], 1, 0.05 + 0.95 * i / 7); } } }
  }
}
/** the bubble lets go over the road */
function bursts(c: Core, x: number, z: number, r: number, violet: boolean): void { const y = c.y(x, z), q = room(c, 0.7); c.sprites.emit(POP, x, y + 0.9, z, 0, 0, 0, r * 0.9, null, violet ? col(VIOLET) : null); c.wheel(SMOG, (5 + r) * q, x, z, 0.5, 0.35, r * 1.7, 0.4, 0.4, 1.25, violet ? col('#cfb0ff') : null, violet ? col(DUSK) : null); c.puff(DROP, 6 * q, x, y + 0.7, z, 3, 3.4, 0.2, 1.1); c.decals.add(D.RING, x, z, r, violet ? col(VIOLET) : GREEN, 0.4, { p: 1, alpha: 0.9 }); }
/** glass: up in the air or on the ground, where the bottle met somebody */
function breaks(c: Core, v: ViewCtx, x: number, y: number, z: number, r: number): void {
  const g = c.y(x, z), high = y > g + 1.6, q = room(c, 1); if (!high && wet(c, x, y, z, 1)) return; const h = high ? y : g + 0.5; c.toss(T.ice, 5 * q, x, h, z, 4, 4.4, col('#8fd6a0'), GREEN, 0.8); c.sprites.emit({ ...P.thud, color: PALE, color2: BREW, form: [9, 0.55, 0.2, 0.04] as const }, x, h, z, 0, 0, 0, 1.2 + r * 0.55); c.sprites.emit(POP, x, h, z, 0, 0, 0, r * 1.15); burst(c, SMOG, 9 * q, x, h, z, r * 1.6, 1.35, null, null, 0.4, 0.75); burst(c, DROP, 9 * q, x, h, z, 5.5, 1.3, null, null, 2); c.flash(x, h + 0.5, z, BREW, 9 * q, r + 4, 0.25);
  c.decals.add(D.RING, x, z, r, GREEN, 0.45, { p: 1, alpha: high ? 0.6 : 1 }); if (!high) { c.decals.add(D.BLOTCH, x, z, r * 0.9, col(DEEP), 1.6, { color2: GREEN }); quake(v, 0.1, x, z); }
}

const pulse = (c: Core, e: Ev<'pulse'>, v: ViewCtx): void => bursts(c, e.x, e.z, e.r, standing(v, e.tower)?.branch === 'b');
export const look: Look & { /** see needs: vfx.ts asks for it as soon as it knows the word */ pulse?: typeof pulse } = {
  pulse,
  shots: {
    mothball: (c, _p, t) => { shade(c, t, 1, GREEN, 0.5); tail(c, t, 16, 0.2, 0.24, col(DEEP), 0, 0.9, RB.STREAK, 5); tail(c, t, 16, 0.15, 0.13, GREEN, 1, 1, RB.STREAK, 5); tumble(t.seed, t.age * 9 + t.seed * 6); c.light.push(FLASK, t.x, t.y, t.z, Q.x, Q.y, Q.z, Q.w, 0.95, 0.95, 0.95, GREEN, col(PALE), 0.9); for (let i = some(c, 14); i > 0; i--) c.sprites.emit(BUBBLE, t.x, t.y, t.z, rnd(-0.6, 0.6), 0.2, rnd(-0.6, 0.6), 0.8); },
  },
  lands: { mothball: (c, e, v) => breaks(c, v, e.x, e.y, e.z, Math.max(1.4, e.r)) },
  zones: { smoke: (c, z, _k, v) => cloud(c, v, z, false), drowsy: (c, z, _k, v) => cloud(c, v, z, true) },
  wake: (c, e, v) => { // it boils over, and a wave of foam runs out along the road both ways
    const way = piece(v, e.x, e.z, e.x2, e.z2), half = way.len / 2, PACE = 14, w = standing(v, e.id); if (w) { const y = c.y(w.x, w.z); act(c, e.t, () => { for (let i = some(c, 36); i > 0; i--) c.sprites.emit(BUBBLE, w.x + rnd(-1, 1), y + 2, w.z + rnd(-1, 1), rnd(-0.6, 0.6), 2.6, rnd(-0.6, 0.6), 1.7); }); c.later(e.t, () => { c.wheel(SMOG, 8, w.x, w.z, 1.3, 0.5, 5.5, 0.6, 0, 1.15); c.flash(w.x, y + 3, w.z, BREW, 16, 9, 0.5); quake(v, 0.16, w.x, w.z); }); }
    act(c, half / PACE + 0.25, (_k, t) => { const d = Math.min(half, t * PACE), fade = 1 - clamp01((t * PACE - half) / 3); for (const s of [-1, 1]) { const u = clamp01(0.5 + s * d / way.len); // the crest: a low wall of foam across the road
      for (const [wd, h, cc, g] of [[0.34, 0.24, DEEP, 0], [0.22, 0.34, BREW, 0], [0.1, 0.52, PALE, 1]] as const) { c.ribbons.begin(RB.STREAK, wd * fade, col(cc), 1, g); for (let i = 0; i <= 8; i++) { const l = (i / 4 - 1), q = way.at(u, l * e.r * 0.95), b = s * (1 - l * l) * 0.7; const px = q.x + q.tx * b, pz = q.z + q.tz * b; c.ribbons.pt(px, c.y(px, pz) + h + 0.12 * Math.sin(i * 3 + c.now * 14), pz, 1, 0.25 + 0.75 * (1 - l * l)); } }
      for (let i = some(c, 12 * fade); i > 0; i--) { const q = way.at(u, rnd(-1, 1) * e.r * 0.9); c.sprites.emit(i % 2 ? SMOG : BUBBLE, q.x, c.y(q.x, q.z) + 0.3, q.z, q.tx * s * 5, rnd(0.6, 2), q.tz * s * 5, i % 2 ? 1.1 : 1.6); } } }, e.t);
  },
  solids: { lflask: { tris: 130, make(b) { // round below, a neck, a cork
    const l = new THREE.LatheGeometry([[0, -0.46], [0.27, -0.39], [0.41, -0.14], [0.36, 0.12], [0.15, 0.3]].map(([x, y]) => new THREE.Vector2(x, y)), 7), tube = (r0: number, r1: number, h: number): THREE.BufferGeometry => new THREE.CylinderGeometry(r1, r0, h, 6, 1, true);
    b.add(l, { tint: 1, rough: 0.1, glow: 1 }).add(tube(0.15, 0.11, 0.3), { color: '#2f6a4a', rough: 0.15 }, [0, 0.44, 0]).add(tube(0.16, 0.16, 0.09), { color: '#3c8a5c', rough: 0.15 }, [0, 0.6, 0]).add(new THREE.CylinderGeometry(0.11, 0.1, 0.18, 5), { color: '#a8703c', rough: 0.9 }, [0, 0.7, 0]); for (const [x, y, z, r] of [[0.26, 0.02, 0.27, 0.11], [-0.27, -0.08, -0.25, 0.13], [0.05, -0.2, 0.37, 0.08]] as const) b.add(new THREE.OctahedronGeometry(r, 0), { tint: 2, rough: 0.1, glow: 1 }, [x, y, z]);
  } } },
};
