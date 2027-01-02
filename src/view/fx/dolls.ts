/**
 * What belongs to Saga and Rune: a blade that was mended with gold, and ink that glows. And the few tools that the looks of the first five Wardens (./looks) share.
 * Saga: blue arcs with a golden heart and an ink edge, a seam that hangs in the air and bursts, splinters of steel that whirl. Rune: violet ink that splashes, a full stop that swallows, runes that come down from the sky.
 * `Dolls` holds what lives longer than one frame (the whirl, the signs, the dart); everything else is a function of an event.
 */
import * as THREE from 'three';
import { HF, type Enemy, type Hero, type SimEvent } from '@/sim/types';
import { abilityOf, shardsReach, SWING_HIT } from '@/content/heroes';
import type { ViewCtx } from '../types';
import { ARC } from './arcs';
import { col, rnd, len2 } from './common';
import type { Core } from './core';
import type { DebrisDef } from './debris';
import { D } from './decals';
import { BLOW, P, PEST, PLAYER } from './recipes';
import { RB } from './ribbons';
import { SH, solid } from './shapes';
import { Q, lookQ, mulQ, yawQ } from './solids';
import { M, type SpriteDef } from './sprites';
import { cell } from './atlas';

export const GOLD = '#ffc43a', GOLD_DEEP = '#e8871a', /** what her blade looks like in the air */ GLAZE = '#4f9cff', STEEL = '#dcebff', /** the body of a light stroke: cold bright steel, so that the gold and the player's own colour stand out on it and it is no flag */ SHEEN = '#b4d2ff', VIOLET = '#8a4dff', LILAC = '#cdb0ff', NIGHTINK = '#1b1348';
const WHITE = col('#ffffff');
/** a splinter of the mended blade (looks/saga.ts makes it): pale steel on both sides, gold where it was broken. tint 1 = the steel, tint 2 = the gold */
export const BLADE = solid('blade');
export const SHARD: DebrisDef = { shape: BLADE, size: [0.3, 0.56], rest: 0.06, bounce: 0.42, life: [0.9, 1.7] };
export const LEAFGOLD: SpriteDef = { ...P.foil, color: '#ffd45e', color2: '#f0901c' };
export const INKDROP: SpriteDef = { ...P.drop, color: '#9a5cff', color2: '#d9c2ff', size: [0.09, 0.17] };
export const INKBLOB: SpriteDef = { ...P.thud, life: [0.2, 0.26], color: '#a876ff', color2: '#3a1f9e', form: [9, 0.52, 0.45, 0.02] };
export const MOTE: SpriteDef = { ...P.firefly, color: '#e2ccff', color2: '#8a4dff' };
/** a rune of light that comes loose from what he writes (looks/rune.ts draws them) */
export const RUNE: SpriteDef = { mode: M.SPRITE, frames: [cell('runeA'), cell('runeB')], life: [0.7, 1.3], size: [0.3, 0.46], drag: 1.9, gravity: -0.6, turb: 0.2, spin: 0.5, color: '#d9c2ff', color2: '#8a4dff', glow: 1 };
/** light on steel: no smoke, no fire, only edges */
export const EDGE: SpriteDef = { ...P.star, color: '#ffffff', color2: GOLD, form: [6, 0.2, 0.6, 0.04] };

// ---------------------------------------------------------------- tools the five looks share
/** One of something for each run of the effects, made when first asked for. */
export function memo<T>(make: () => T): (c: Core) => T { const m = new WeakMap<Core, T>(); return (c) => { let x = m.get(c); if (!x) m.set(c, x = make()); return x; }; }
const j1 = (n: number): number => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export { j1 };
interface Act { t: number; dur: number; f: (k: number, t: number) => void }
const acts = memo((): Act[] => []);
/** A short scene of its own: `f` is called in every frame for `dur` seconds, k = 0..1. What is drawn by hand and not by a recipe lives in here. */
export function act(c: Core, dur: number, f: (k: number, t: number) => void, delay = 0): void { const l = acts(c); if (l.length > 60) l.shift(); l.push({ t: -delay, dur, f }); }
function runActs(c: Core, dt: number): void { const l = acts(c); if (!l.length) return; let w = 0; for (let i = 0; i < l.length; i++) { const a = l[i]; a.t += dt; if (a.t >= a.dur) continue; l[w++] = a; if (a.t >= 0) a.f(a.t / a.dur, a.t); } l.length = w; }

/** Where a Warden's hands and weapon are in this frame, in the world: view/heroes.ts writes it once the figure has moved, so that everything starts where the figure really is. */
export interface Hand { live: boolean; /** arrow head, muzzle, point of the blade, wet end of the staff */ tip: THREE.Vector3; /** the other end of the blade */ butt: THREE.Vector3; /** the free hand: what it throws, snaps or lets go of */ hand: THREE.Vector3; head: THREE.Vector3; /** how high the figure hangs over its place, units */ up: number; /** when this one last cast something */ cast: number; }
const V3 = (): THREE.Vector3 => new THREE.Vector3();
export const HANDS: readonly Hand[] = [0, 1, 2, 3].map(() => ({ live: false, tip: V3(), butt: V3(), hand: V3(), head: V3(), up: 0, cast: -9 }));
/** what Saga's guard has caught and nobody has drawn yet: put in by view/heroes.ts, taken out by her look */
export const CAUGHT: { by: number; x: number; z: number }[] = [];
export const AT = { x: 0, y: 0, z: 0 };
/** One of these points, in AT; breast high in front of him while nobody has drawn the figure. */
export function tipOf(c: Core, v: ViewCtx, id: number, which: 'tip' | 'butt' | 'hand' | 'head' = 'tip'): typeof AT {
  const h = v.state.heroes[id], q = HANDS[id & 3], p = q[which]; if (h && q.live && (p.x - h.x) ** 2 + (p.z - h.z) ** 2 < 16) { AT.x = p.x; AT.y = p.y; AT.z = p.z; return AT; }
  const x = h?.x ?? 0, z = h?.z ?? 0, d = h?.dir ?? 0, k = which === 'head' ? 0 : which === 'hand' ? 0.35 : 0.7; AT.x = x + Math.sin(d) * k; AT.z = z + Math.cos(d) * k; AT.y = c.y(x, z) + (which === 'head' ? 2.1 : 1.35); return AT;
}
export const BODY = { x: 0, y: 0, z: 0, s: 1, top: 0 };
/** where a monster stands in this frame, in BODY: y = under its belly, s = how big it is, top = over its back */
export function bodyOf(c: Core, v: ViewCtx, e: Enemy): typeof BODY { const a = v.alpha, x = e.px + (e.x - e.px) * a, z = e.pz + (e.z - e.pz) * a; BODY.x = x; BODY.z = z; BODY.y = c.ground.y(x, z) + Math.max(0, e.alt); BODY.s = PEST[e.type].size * (e.scale || 1); BODY.top = BODY.y + 0.95 * BODY.s; return BODY; }
/** a push on the camera that falls off with the distance from what the player looks at */
export function quake(v: ViewCtx, a: number, x: number, z: number): void { const f = v.engine.focus; v.vfx.addShake(a / (1 + len2(f.x - x, f.z - z) * 0.045)); }
/** one beat of the picture in a Warden's own colours, only for the one who did it: the room goes dark round him and lines run in */
export function moment(c: Core, x: number, y: number, z: number, tone: string, lines: string, loud: number, hole = 5.5): void { if (loud < 0.9) return; c.overlay.tone(x, y, z, tone, 0.5, 0, hole); c.overlay.lines(x, y, z, lines, 0.9, 0.35); }

/** Three strokes of a brush over each other along a curve: ink outside, the colour, a white-hot heart. `f` writes the place for u = 0..1 into AT; `a`..`b` is the piece of it that is there, thin at the back and blunt in front. */
export function brush(c: Core, f: (u: number) => void, n: number, a: number, b: number, w: number, color: string, alpha = 1, heart: string | null = '#ffffff', ink: string | null = NIGHTINK, seed = 0.3): void {
  if (b - a < 0.004 || alpha < 0.01) return; for (let p = ink ? 0 : 1; p < (heart ? 3 : 2); p++) { c.ribbons.begin(p === 0 ? RB.BRUSH : p === 1 ? RB.LIGHT : RB.STREAK, w * (p === 0 ? 1.34 : p === 1 ? 1 : 0.34), col(p === 0 ? ink! : p === 1 ? color : heart!), p === 2 ? alpha * alpha : alpha, 1, seed); for (let i = 0; i <= n; i++) { const q = i / n; f(a + (b - a) * q); c.ribbons.pt(AT.x, AT.y, AT.z, p === 2 ? 1 : 0.4 + 0.6 * q, Math.pow(Math.sin(Math.PI * Math.min(0.97, 0.03 + q * 0.92)), 0.7) * (0.45 + 0.55 * q)); } }
}
/** a thin clean line along a curve */
export function line(c: Core, f: (u: number) => void, n: number, a: number, b: number, w: number, color: string, alpha = 1, taper = true): void { if (b - a < 0.004 || alpha < 0.01) return; c.ribbons.begin(RB.STREAK, w, col(color), alpha, 1); for (let i = 0; i <= n; i++) { const q = i / n; f(a + (b - a) * q); c.ribbons.pt(AT.x, AT.y, AT.z, 1, taper ? Math.sqrt(Math.sin(Math.PI * Math.min(0.985, 0.02 + q * 0.97))) : 1); } }
/** the last tenth of a second before something happens: lines of light run together in a point */
export function gather(c: Core, x: number, y: number, z: number, r: number, color: string, n: number, dur: number): void { const s = Math.random() * 9; act(c, dur, (k) => { const q = k * k; for (let i = 0; i < n; i++) { const a = i / n * 6.2832 + j1(i + s) * 1.2, e = 0.5 - j1(i * 3.1 + s), l = r * (0.7 + 0.5 * j1(i * 5.3 + s)), d0 = l * (1 - q), d1 = Math.min(l, d0 + 0.5 * r * (1 - 0.4 * q)); c.ribbons.begin(RB.STREAK, 0.055, col(color), 1, 1); for (let p = 0; p < 3; p++) { const d = d1 + (d0 - d1) * p / 2; c.ribbons.pt(x + Math.sin(a) * d, y + e * d * 1.3, z + Math.cos(a) * d, 1, p === 0 ? 0.1 : p === 1 ? 1 : 0.7); } } }); }
/** a shot leaves: one short needle of the Warden's own colour out of the point of the weapon. At arm's length the shot itself flies for a frame or two, and this is all one sees of it */
export function release(c: Core, v: ViewCtx, h: Hero, color: string, ink: string, heart = '#ffffff', /** an archer's arrow is gone at that moment, and its point with it: from where the bow is held out */ bow = false): void {
  const ago = v.now - HANDS[h.id & 3].cast; if (ago >= 0 && ago < 0.3) return; // an ability counts as a shot too, and has a beginning of its own
  const t = tipOf(c, v, h.id), sx = Math.sin(h.aim), sz = Math.cos(h.aim), a = v.alpha, x = bow ? h.px + (h.x - h.px) * a + sx * 0.75 : t.x, z = bow ? h.pz + (h.z - h.pz) * a + sz * 0.75 : t.z, y = bow ? c.y(x, z) + 1.3 : t.y, k = v.localSlots.includes(h.id) ? 1 : 0.55, L = 1.2 + 0.9 * k, f = (u: number): void => { AT.x = x + sx * (u * L - 0.15); AT.y = y - 0.12 * u; AT.z = z + sz * (u * L - 0.15); };
  act(c, 0.15, (q) => { const hd = Math.min(1, 0.45 + q * 2.2), tl = Math.pow(Math.max(0, (q - 0.2) / 0.8), 1.4); brush(c, f, 6, tl * 0.96, hd, 0.25 * k * (1 - 0.5 * q), color, 1, heart, ink); for (const s of [1, -1]) line(c, (u) => { const d = 0.05 + u * 0.55 * (0.6 + q), w = s * (0.06 + u * 0.42); AT.x = x + sx * d + sz * w; AT.y = y + 0.06 * u; AT.z = z + sz * d - sx * w; }, 3, q * 0.9, Math.min(1, 0.4 + q * 3), 0.055 * k, color, 1); });
}
/** balls of dust thrown out to one side of a line from a to b */
export function dustAlong(c: Core, ax: number, az: number, bx: number, bz: number, n: number, v: number, size = 1.1): void { const dx = bx - ax, dz = bz - az, l = len2(dx, dz) || 1, sx = dx / l, sz = dz / l; for (let i = c.sprites.count(n); i > 0; i--) { const t = Math.random(), s = i % 2 ? -1 : 1, x = ax + dx * t, z = az + dz * t, q = rnd(0.4, 1) * v; if (c.ground.edge(x, z) < 0) continue; c.sprites.emit(P.skirt, x, c.y(x, z) + 0.15, z, sz * s * q + sx * q * 0.5, rnd(0.2, 1), -sx * s * q + sz * q * 0.5, size, c.dust, null, t * 0.08); } }
/** where a line from (x, z) leaves the island, at most `l` */
export function reachOf(c: Core, x: number, z: number, dir: number, l: number): number { const sx = Math.sin(dir), sz = Math.cos(dir); for (let d = 1; d < l; d += 0.5) if (c.ground.edge(x + sx * d, z + sz * d) < 0) return Math.max(1, d - 0.5); return l; }

// ---------------------------------------------------------------- Saga
/** the stroke itself, at the moment it starts; damage lands SWING_HIT seconds later, and so does the crescent */
export function swing(c: Core, e: Extract<SimEvent, { e: 'swing' }>, color: number, loud: number): void {
  const g = c.y(e.x, e.z), pc = col(PLAYER[color % 4]), hit = SWING_HIT[e.step] ?? 0.05, round = e.arc > 3, up = e.up ? 0.9 : 0, sx = Math.sin(e.dir), sz = Math.cos(e.dir), a = 0.45 + 0.55 * loud;
  if (!round && e.arc < 0.3) { thrust(c, e.x, g + 1.1 + up * 0.6, e.z, e.dir, e.reach, pc, loud, Math.min(hit, 0.06)); return; }
  if (round) { const low = e.step < 3; c.arcs.add(ARC.ROUND, e.by, e.x, g + (low ? 1.35 : 0.95) + up, e.z, e.dir, e.reach, Math.PI * 1.02, e.step === 1 ? -1 : 1, low ? 0.38 : 0.46, col(low ? SHEEN : GOLD), pc, a, Math.max(0, hit - 0.09)); if (e.up) return; c.later(hit, () => { c.decals.add(D.RING, e.x, e.z, e.reach, col('#ffe9b0'), 0.4, { p: 1, alpha: a }); c.wheel(P.skirt, 9 * loud, e.x, e.z, e.reach * 0.6, 0.14, 2.6, 0.5, 1.6, 1.1, c.dust); }); return; }
  if (e.step < 3) { c.arcs.add(ARC.SWEEP, e.by, e.x, g + 1.05 + up, e.z, e.dir, e.reach, e.arc + 0.12, e.step === 1 ? 1 : -1, 0.30, col(SHEEN), pc, a, hit - 0.055); return; }
  c.arcs.add(ARC.CHOP, e.by, e.x, g + 0.95 + up * 0.4, e.z, e.dir, e.reach, e.arc, 1, 0.36, col('#ffb52e'), pc, a, hit - 0.075);
  c.later(hit, () => { // the blade meets the floor: a star, a crack with gold in it, dust thrown on ahead
    const r = e.reach * 0.78, x = e.x + sx * r, z = e.z + sz * r, y = c.y(x, z); if (c.ground.edge(x, z) < 0) return; if (c.ground.isWater(x, z)) { c.puff(P.drop, 8, x, y, z, 3, 4, 0.2, 1.4); return; }
    c.decals.add(D.SEAM, e.x + sx * r * 1.05, e.z + sz * r * 1.05, 1.0, col(GOLD), 0.42, { rot: e.dir, hz: r * 0.62, p: 1, alpha: a }); c.decals.add(D.CRACK, x, z, 1.5, c.dustDark, 1.1, { alpha: 0.8 * a }); c.sprites.emit(EDGE, x, y + 0.25, z, 0, 1, 0, 2.1 * (0.7 + 0.3 * loud));
    for (let i = c.sprites.count(9 * loud); i > 0; i--) { const s = rnd(-0.85, 0.85), v = rnd(1.4, 4.6); c.sprites.emit(P.skirt, x, y + 0.12, z, (sx + sz * s) * v, rnd(0.2, 1), (sz - sx * s) * v, 1.1, c.dust); } if (loud > 0.9) { c.toss({ ...SHARD, size: [0.12, 0.2] }, 3, x, y + 0.1, z, 2.6, 4, c.dust, c.dustDark, 1); c.flash(x, y + 0.6, z, '#ffdc90', 7, 4.5, 0.14); }
  });
}
/** straight ahead with the point first: one long needle of light and a small cross where it stops. Saga's fourth beat, and every spear */
function thrust(c: Core, x: number, y: number, z: number, dir: number, reach: number, pc: THREE.Color, loud: number, delay: number): void {
  const sx = Math.sin(dir), sz = Math.cos(dir), f = (u: number): void => { const d = 0.5 + u * (reach - 0.5); AT.x = x + sx * d; AT.y = y; AT.z = z + sz * d; }, rim = '#' + pc.getHexString();
  act(c, 0.24, (k) => { const hd = Math.min(1, k * 4), tl = Math.max(0, (k - 0.25) / 0.75); brush(c, f, 7, tl * tl, hd, 0.30 * (1 - k * 0.55) * (0.6 + 0.4 * loud), GLAZE, 1, '#ffffff', NIGHTINK); line(c, f, 4, Math.max(tl * tl, hd - 0.5), hd, 0.05, rim, 1); }, delay);
  c.later(delay + 0.05, () => { const px = x + sx * reach, pz = z + sz * reach; c.sprites.emit(EDGE, px, y, pz, sx, 0, sz, 1.2 * (0.7 + 0.3 * loud)); c.sprites.emit(P.pop, x + sx * reach * 0.55, y, z + sz * reach * 0.55, 0, 0, 0, 0.9, WHITE, col(GLAZE)); });
}
/** she has gone through: only the wake is left, and the gold in it */
export function dart(c: Core, x: number, z: number, dir: number, loud: number): void {
  const y = c.y(x, z), sx = Math.sin(dir), sz = Math.cos(dir); c.sprites.emit(EDGE, x + sx * 0.5, y + 1, z + sz * 0.5, sx, 0, sz, 1.7, null, col(GOLD_DEEP)); c.sprites.emit(P.rays, x + sx, y + 1, z + sz, sx, 0, sz, 1.8 * (0.6 + 0.4 * loud), col('#ffe9b0'));
  c.puff(LEAFGOLD, 8 * loud, x, y + 0.9, z, 1.8, 1.8, 0.2, 1.1); for (let i = c.sprites.count(6); i > 0; i--) { const s = rnd(-1, 1), v = rnd(1.4, 4); c.sprites.emit(P.dust, x, y + 0.12, z, -sx * v + sz * s, rnd(0.3, 1.1), -sz * v - sx * s, 1.1, c.dust); } c.flash(x, y + 1, z, '#ffdc90', 9, 6, 0.2);
}
/** the golden seam while it hangs there, called every frame: a crack in the air itself. k → 1: about to go. */
export function seam(c: Core, id: number, x: number, z: number, hz: number, dir: number, t: number, dur: number): void {
  const sx = Math.sin(dir), sz = Math.cos(dir), k = Math.min(1, t / dur), wire = dur > 2, grow = Math.min(1, t / 0.12), left = dur - t, hot = wire ? Math.max(0, 1 - left / 0.4) : k * k, n = Math.max(6, Math.round(hz * 3.4)), a = Math.min(1, left / 0.05);
  c.decals.push(D.SEAM, x, c.y(x, z), z, 0.9, hz, dir, col(GOLD), 0.95 * a, wire ? Math.min(0.5, t * 2) + 0.5 * hot : k, t, j1(id), WHITE, 0);
  for (let pass = 0; pass < 2; pass++) { // gold outside, white hot inside; the more it wants to go, the wider it opens
    c.ribbons.begin(RB.STREAK, (pass ? 0.050 : 0.16) * (0.75 + 1.1 * hot + 0.12 * Math.sin(t * 40)), col(pass ? '#ffffff' : GOLD), a, 1); const m = Math.max(1, Math.round(n * grow));
    for (let i = 0; i <= m; i++) { const u = i / n, l = (u * 2 - 1) * hz, q = i === 0 || i === n ? 0 : 1, jx = (j1(id * 3.1 + i) - 0.5) * 0.46 * q, jy = (j1(id * 7.7 + i * 1.7) - 0.5) * 0.62 * q, px = x + sx * l + sz * jx, pz = z + sz * l - sx * jx; c.ribbons.pt(px, c.y(px, pz) + 0.95 + jy, pz, 1, Math.min(1, 0.25 + 3 * Math.min(u, 1 - u)) * (0.7 + 0.6 * j1(i + id))); }
  }
  for (let i = 1; i < n; i += 2) { if (i / n > grow) break; const u = i / n, l = (u * 2 - 1) * hz, jx = (j1(id * 3.1 + i) - 0.5) * 0.46, jy = (j1(id * 7.7 + i * 1.7) - 0.5) * 0.62, s = i % 4 === 1 ? 1 : -1, L = (0.3 + 0.5 * j1(i * 5 + id)) * (0.6 + 0.8 * hot), px = x + sx * l + sz * jx, pz = z + sz * l - sx * jx, y = c.y(px, pz) + 0.95 + jy; c.ribbons.begin(RB.STREAK, 0.05, col(GOLD), a, 1); c.ribbons.pt(px, y, pz, 1, 1); c.ribbons.pt(px + sz * s * L * 0.5 + sx * 0.12, y + L * 0.5 * s, pz - sx * s * L * 0.5 + sz * 0.12, 1, 0.6); c.ribbons.pt(px + sz * s * L + sx * 0.05, y + L * 0.62 * s, pz - sx * s * L, 1, 0.1); }
  if (Math.random() < 14 * c.dt) { const l = rnd(-1, 1) * hz, px = x + sx * l, pz = z + sz * l; c.sprites.emit(Math.random() < 0.6 ? LEAFGOLD : P.glint, px, c.y(px, pz) + 1, pz, 0, -0.2, 0, 1); }
}
export function seamBurst(c: Core, x: number, z: number, hz: number, dir: number, loud: number): void {
  const sx = Math.sin(dir), sz = Math.cos(dir), n = Math.max(3, Math.round(hz * 1.5)); c.decals.add(D.SEAM, x, z, 1.9, col(GOLD), 0.5, { rot: dir, hz: hz + 0.4, p: 1 }); c.later(0, () => c.streak(x - sx * hz, c.y(x, z) + 0.95, z - sz * hz, x + sx * hz, c.y(x, z) + 0.95, z + sz * hz, 0.5, col(GOLD), 0.22));
  for (let i = 0; i < n; i++) { const l = ((i + 0.5) / n * 2 - 1) * hz, px = x + sx * l, pz = z + sz * l, y = c.y(px, pz) + 0.95, s = i % 2 ? 1 : -1; c.sprites.emit(EDGE, px, y, pz, sz * s, 0.3, -sx * s, 1.5 + 0.5 * j1(i + hz), null, null, i * 0.012); for (const q of [1, -1]) c.debris.spawn(SHARD, px, y, pz, sz * q * rnd(2, 5) + sx, rnd(2, 4.6), -sx * q * rnd(2, 5) + sz, col(GOLD), WHITE, 0.8, i * 0.012); c.puff(LEAFGOLD, 3 * loud, px, y, pz, 3, 3.2, 0.15, 1.15); }
  c.flash(x, c.y(x, z) + 1.4, z, '#ffd070', 16, hz + 5, 0.3);
}
/** One thing has been caught out of the air (`charmfx` 'answer', heard by view/heroes.ts): it lights up where it was, and its light goes into the blade. */
export function caught(c: Core, x: number, y: number, z: number, tx: number, ty: number, tz: number): void { c.sprites.emit(P.clang, x, y, z, 0, 0, 0, 2, WHITE, col(GOLD_DEEP)); c.sprites.emit(P.glint, x, y, z, 0, 0, 0, 1.6, col('#ffe9b0')); c.streak(x, y, z, tx, ty, tz, 0.16, col(GOLD), 0.24); c.sprites.emit(EDGE, tx, ty, tz, 0, 1, 0, 1.1, null, null, 0.08); }
/** splinters of steel going round and round. s = seconds since she broke, left = until she is whole again */
export function whirl(c: Core, id: number, x: number, z: number, r: number, s: number, left: number, pc: THREE.Color, loud: number): void {
  const g = c.y(x, z), o = Math.min(1, s / 0.35), grow = (1 - (1 - o) * (1 - o)) * (left < 0.3 ? 0.12 + 0.88 * Math.max(0, left / 0.3) : 1), fast = 1 + (left < 0.5 ? (0.5 - left) * 2 : 0), n = Math.round((loud > 0.9 ? 40 : 26) * (0.6 + 0.4 * c.sprites.k)), R = r * grow;
  c.decals.push(D.DUST, x, g, z, r * (0.4 + 0.6 * grow), r * (0.4 + 0.6 * grow), 0, col('#8fb8f0'), 0.62 * loud + 0.2, 0.5, s * 2.2, j1(id), WHITE);
  for (let i = 0; i < n; i++) { // three rings, the outer one slowest, and room in the middle for what is left of her; every piece turns about an axis of its own
    const j = i % 3, a = i / n * 6.2832 * 3.0 + j * 1.1 + s * fast * (7.4 - j * 1.35) + id, d = R * (0.46 + 0.23 * j + 0.06 * Math.sin(s * 3 + i * 2.1)), px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d, y = Math.max(g, c.y(px, pz)) + 0.35 + (0.25 + 1.5 * j1(i * 3.3)) * (1.15 - 0.22 * j) + 0.12 * Math.sin(s * 5 + i), z0 = (0.52 + 0.5 * j1(i * 7.1)) * Math.min(1, s / 0.12), sp = s * (6 + 5 * j1(i)) + i; lookQ(-Math.sin(a), 0.1, -Math.cos(a), Math.PI / 2 + 0.25 * Math.sin(sp)); mulQ(Q.x, Q.y, Q.z, Q.w, 0, Math.sin(sp * 0.35), 0, Math.cos(sp * 0.35)); c.light.push(BLADE, px, y, pz, Q.x, Q.y, Q.z, Q.w, z0 * 1.15, z0 * 1.45, z0, i % 7 === 0 ? pc : col(STEEL), col(GOLD), 0.9);
  }
  for (let i = 0; i < 5; i++) { const j = i % 2, w = 5.6 - j * 1.2, a = i * 1.2566 + s * fast * w + id, d = R * (j ? 0.98 : 0.68), y = g + 0.7 + 0.5 * j1(i + 3) + 0.4 * j; for (let ink = 1; ink >= 0; ink--) { c.ribbons.begin(ink ? RB.BRUSH : RB.LIGHT, (j ? 0.26 : 0.2) + 0.07 * ink, col(ink ? NIGHTINK : i % 2 ? GLAZE : GOLD), 0.9 * loud + 0.1, 1, j1(i)); for (let q = 0; q <= 9; q++) { const u = q / 9, b = a - (1 - u) * 1.5; c.ribbons.pt(x + Math.sin(b) * d, y + 0.1 * Math.sin(b * 2), z + Math.cos(b) * d, 0.12 + 0.88 * u, Math.sin(Math.PI * Math.min(0.97, 0.08 + u * 0.9))); } } }
  if (Math.random() < 20 * c.dt * loud) { const a = Math.random() * 6.28, d = r * rnd(0.3, 0.95); c.sprites.emit(Math.random() < 0.5 ? P.glint : LEAFGOLD, x + Math.sin(a) * d, g + rnd(0.4, 1.8), z + Math.cos(a) * d, Math.cos(a) * 4, 0.6, -Math.sin(a) * 4, 1, WHITE); }
}
export function shatter(c: Core, x: number, z: number, loud: number): void { // the moment she goes to pieces
  const y = c.y(x, z); c.sprites.emit(EDGE, x, y + 1, z, 0, 1, 0, 2.8, null, col('#9fc4f4')); c.sprites.emit(P.rays, x, y + 1, z, 0, 0, 0, 2.2, WHITE); c.toss(SHARD, 9 * loud, x, y + 1, z, 4.4, 5, col(STEEL), col(GOLD), 1); c.decals.add(D.BURST, x, z, 3.8, col('#f2f7ff'), 0.35, { p: 1 }); c.flash(x, y + 1.2, z, '#e6f0ff', 14, 8, 0.25);
}
/** together again, and the blow of gold that does it */
export function mended(c: Core, x: number, z: number, r: number, loud: number): void {
  const y = c.y(x, z); c.decals.add(D.BURST, x, z, r * 1.05, col('#ffe08a'), 0.5, { p: 1 }); c.decals.add(D.RING, x, z, r, col(GOLD), 0.6, { p: 1 }); for (let i = 0; i < 5; i++) { const a = i * 1.2566 + 0.3; c.decals.add(D.SEAM, x + Math.sin(a) * r * 0.5, z + Math.cos(a) * r * 0.5, 0.9, col(GOLD), 0.8, { rot: a, hz: r * 0.46, p: 1, delay: 0.02 * i, alpha: 0.5 + 0.5 * loud }); }
  c.sprites.emit(P.crit, x, y + 1.1, z, 0, 1, 0, 3.2, col('#fff6d0'), col(GOLD_DEEP)); c.sprites.emit(P.rays, x, y + 1.1, z, 0, 0, 0, 3, col('#ffe9b0')); c.wheel(LEAFGOLD, 22 * loud, x, z, 0.8, 0.9, 5.4, 4, 1, 1.3); c.toss(SHARD, 8 * loud, x, y + 1, z, 5.5, 5.5, col(STEEL), col(GOLD), 0.9); c.wheel(P.skirt, 10 * loud, x, z, 1, 0.15, 5, 0.6, 0, 1.2, c.dust); c.flash(x, y + 1.6, z, '#ffd880', 24, r + 6, 0.45);
}

// ---------------------------------------------------------------- Rune
/** a drop of ink arrives; often, so: one blot, one shape, a few drops */
export function inkHit(c: Core, x: number, y: number, z: number, r: number, few: boolean): void {
  c.sprites.emit(INKBLOB, x, y, z, BLOW.x, BLOW.y, BLOW.z, few ? 0.9 : 1.2); if (y - c.y(x, z) < 1.6) c.decals.add(D.BLOTCH, x, z, r, col(NIGHTINK), few ? 0.4 : 0.75, { color2: col(VIOLET), alpha: 0.9 }); if (!few) { c.puff(INKDROP, 5, x, y, z, 3, 3.4, 0.1, 1); c.flash(x, y + 0.3, z, '#9a66ff', 3.5, 3.6, 0.14); }
}
/** an inked pest has fallen: the ink goes on to its neighbours. Several in one tick are possible */
export function inkSplash(c: Core, x: number, z: number, r: number, few: boolean): void {
  const y = c.y(x, z); c.decals.add(D.BLOTCH, x, z, r * 1.05, col(NIGHTINK), 0.9, { color2: col(VIOLET) }); c.sprites.emit(P.crown, x, y + 0.35, z, 0, 0, 0, few ? 1.6 : 2.4, col('#a06cff')); if (few) return;
  for (let i = 0; i < 5; i++) { const a = i * 1.2566 + Math.random(), l = r * rnd(0.7, 1), px = x + Math.sin(a) * l, pz = z + Math.cos(a) * l; c.stroke(x, y + 0.5, z, px, c.y(px, pz) + 0.25, pz, 0.16, col(VIOLET), 0.32); } c.wheel(INKDROP, 7, x, z, 0.3, 0.4, r * 1.6, 3.6, 0, 1.2);
}
/** the point he sets: ink runs to the spot, then the hole opens */
export function fullStop(c: Core, x: number, z: number, dir: number, loud: number): void {
  c.later(0.24, () => { const sx = Math.sin(dir), sz = Math.cos(dir), px = x + sx * 0.9, pz = z + sz * 0.9, y = c.y(px, pz); c.sprites.emit(INKBLOB, px, y + 0.2, pz, 0, 1, 0, 2); c.decals.add(D.RING, px, pz, 2.2, col(LILAC), 0.4, { p: 1 }); c.wheel(INKDROP, 8 * loud, px, pz, 0.2, 0.2, 2.6, 3.4, 0, 1.2); c.puff(RUNE, 5 * loud, x, y + 1.4, z, 1.8, 2.2, 0.3, 1); });
}
/** the blot while it draws everything in. Called every frame. */
export function blot(c: Core, id: number, x: number, z: number, r: number, t: number, dur: number): void {
  const y = c.y(x, z), k = t / dur, left = dur - t, open = Math.min(1, t / 0.22), shut = Math.max(0, 1 - left / 0.24), s = open * (0.55 + 0.35 * k) * (1 - 0.75 * shut * shut), h = 1.0 + 0.45 * open + 0.06 * Math.sin(t * 5); c.decals.push(D.BLOT, x, y, z, r, r, 0, col(NIGHTINK), 1, k, t, j1(id), col(VIOLET));
  yawQ(t * 2); c.light.push(SH.FULLSTOP, x, y + h, z, Q.x, Q.y, Q.z, Q.w, s * (1 + 0.05 * Math.sin(t * 17)), s * (1 - 0.05 * Math.sin(t * 17)), s, col('#120b36'), col('#9a62ff'), 0.7 + 1.2 * shut);
  for (let i = 0; i < 7; i++) { // threads of ink running in on a spiral and up into the point
    const ph = (t * (0.85 + 0.35 * j1(i + id)) + j1(i * 3.7 + id)) % 1, a0 = i * 0.8976 + id + t * 0.7, m = 8; c.ribbons.begin(RB.LIGHT, 0.17, col(i % 3 ? VIOLET : LILAC), 0.95 * open, 1, j1(i)); for (let q = 0; q <= m; q++) { const u = Math.min(1, ph * 1.35 - (1 - q / m) * 0.34); if (u < 0) continue; const d = r * 0.96 * (1 - u) * (1 - u * 0.25) + s * 0.3 * u, a = a0 + u * u * 4.2, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d; c.ribbons.pt(px, c.y(px, pz) + 0.14 + (h - 0.14) * u * u * u, pz, 0.3 + 0.7 * q / m, Math.sin(Math.PI * Math.min(0.96, 0.1 + 0.86 * q / m)) * (1 - 0.5 * u)); } }
  if (Math.random() < 22 * c.dt) { const a = Math.random() * 6.28, d = r * rnd(0.75, 1), px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d, v = d * 1.5; c.sprites.emit(Math.random() < 0.3 ? RUNE : MOTE, px, c.y(px, pz) + 0.25, pz, -Math.sin(a) * v + Math.cos(a) * v * 0.7, 0.7, -Math.cos(a) * v - Math.sin(a) * v * 0.7, 0.9, null, null, 0, 0.55); }
}
export function blotShut(c: Core, x: number, z: number, r: number, loud: number): void { // … and closes: a dot, and what it had swallowed
  const y = c.y(x, z); c.sprites.emit(P.crit, x, y + 1.3, z, 0, 0, 0, 1.1 * r, col('#efe0ff'), col('#5a22d8')); c.sprites.emit(P.rays, x, y + 1.3, z, 0, 0, 0, r * 0.95, col(LILAC)); c.decals.add(D.BLOTCH, x, z, r * 1.25, col(NIGHTINK), 1.5, { color2: col(VIOLET) }); c.decals.add(D.RING, x, z, r * 1.1, col(LILAC), 0.5, { p: 1 }); c.wheel(INKDROP, 14 * loud, x, z, 0.4, 0.9, r * 1.7, 5, 0, 1.6); c.wheel(RUNE, 7 * loud, x, z, 0.5, 1, 2.6, 3.8, 1, 1.1); c.sprites.emit(P.crown, x, y + 0.5, z, 0, 0, 0, 4, col('#9a5cff')); c.flash(x, y + 1.4, z, '#a070ff', 22, r + 5, 0.35);
}
export function lastChapter(c: Core, x: number, z: number, loud: number): void { // pages whirl up round him while he writes
  const y = c.y(x, z); c.decals.add(D.BLOTCH, x, z, 2.6, col(NIGHTINK), 1.6, { color2: col(VIOLET) }); c.wheel(RUNE, 16 * loud, x, z, 0.9, 0.4, 0.6, 4.6, 3.4, 1.3); c.wheel(MOTE, 12 * loud, x, z, 0.8, 0.6, 0.4, 3.6, 2.6, 1.4); c.sprites.emit(P.pop, x, y + 1.4, z, 0, 0, 0, 2.2, WHITE, col(VIOLET)); c.flash(x, y + 2, z, '#a880ff', 14, 9, 1.2);
}
export function signLands(c: Core, x: number, z: number, r: number, loud: number): void { // it stays on the ground for a moment like a stamp, and the ink runs away from it
  const y = c.y(x, z); c.decals.add(D.BLOTCH, x, z, r * 1.15, col(NIGHTINK), 1.2, { color2: col(VIOLET) }); c.decals.add(D.BURST, x, z, r * 1.3, col(LILAC), 0.32, { p: 1, alpha: 0.6 + 0.4 * loud }); c.decals.add(D.RING, x, z, r * 1.05, col(LILAC), 0.4, { p: 1, alpha: 0.5 + 0.5 * loud }); c.sprites.emit(P.crit, x, y + 0.5, z, 0, 1, 0, 1.6, col('#efe0ff'), col('#5a22d8')); c.wheel(INKDROP, 9 * loud, x, z, 0.4, 0.3, r * 1.7, 4.4, 0, 1.5); c.wheel(RUNE, 2, x, z, r * 0.5, 0.5, 0.8, 2.2, 0.6, 0.8); c.flash(x, y + 1, z, '#a070ff', 14, r + 4, 0.25);
  let n = -1; for (let i = fell.length - 1; i >= 0; i--) if (Math.abs(fell[i].x - x) + Math.abs(fell[i].z - z) < 0.6) { n = fell[i].n; fell.splice(0, i + 1); break; } if (n < 0) return;
  act(c, 0.5, (k) => rune(c, n, 1, (px, py) => { V.x = x + px * r * 0.62; V.z = z - py * r * 0.62; V.y = c.y(V.x, V.z) + 0.10; }, 0.115 * r * (1 - k * 0.5), VIOLET, k < 0.45 ? 1 : 1 - (k - 0.45) / 0.55));
}
/** a pest carries ink: a drop hangs over it, and now and then it lets go */
export function inked(c: Core, id: number, x: number, y: number, z: number, h: number, now: number, light: boolean): void {
  const w = Math.sin(now * 5 + id), s = 0.30 + 0.03 * w; lookQ(0.12 * w, -1, 0.1 * Math.cos(now * 4 + id), 0); c.light.push(SH.INKDROP, x, y + h + 0.38 + 0.05 * w, z, Q.x, Q.y, Q.z, Q.w, s, s, s * 1.15, col('#7a3df5'), WHITE, 0.95); if (light && Math.random() < 1.6 * c.dt) c.sprites.emit(INKDROP, x + rnd(-0.2, 0.2), y + h, z + rnd(-0.2, 0.2), 0, 0.2, 0, 0.8);
}

/** what he writes in the sky: strokes in a square from −1 to 1, cut with straight lines as runes are; `d` a dot [x, y, r]. Eight letters of the old row: F R M B A E ŋ þ */
const V = { x: 0, y: 0, z: 0 };
type Glyph = { s: readonly (readonly (readonly [number, number])[])[]; d?: readonly (readonly [number, number, number])[] };
const GLYPHS: readonly Glyph[] = [
  { s: [[[-0.36, -1], [-0.36, 1]], [[-0.36, 0.28], [0.52, 0.92]], [[-0.36, -0.26], [0.52, 0.38]]] },
  { s: [[[-0.42, -1], [-0.42, 1]], [[-0.42, 1], [0.44, 0.56], [-0.34, 0.06], [0.5, -1]]] },
  { s: [[[-0.6, -1], [-0.6, 1]], [[0.6, 1], [0.6, -1]], [[-0.6, 1], [0.6, 0.16]], [[0.6, 1], [-0.6, 0.16]]] },
  { s: [[[-0.4, -1], [-0.4, 1]], [[-0.4, 1], [0.4, 0.52], [-0.34, 0.04], [0.4, -0.48], [-0.4, -1]]] },
  { s: [[[-0.32, -1], [-0.32, 1]], [[-0.32, 1], [0.5, 0.46]], [[-0.32, 0.42], [0.5, -0.12]]] },
  { s: [[[-0.6, -1], [-0.6, 1]], [[-0.6, 1], [0, 0.3], [0.6, 1]], [[0.6, 1], [0.6, -1]]] },
  { s: [[[0, 0.95], [0.66, 0], [0, -0.95], [-0.66, 0], [0, 0.95]]], d: [[0, 0, 0.2]] },
  { s: [[[-0.34, -1], [-0.34, 1]], [[-0.34, 0.56], [0.5, 0.02], [-0.34, -0.52]]] },
];
/** One rune as far as it is written, `draw` 0..1. `at` puts a place of its square into the world (V). Ink under it, light in it, white where the light is thickest. */
function rune(c: Core, n: number, draw: number, at: (x: number, y: number) => void, w: number, color: string, alpha: number): void {
  const g = GLYPHS[n % GLYPHS.length]; let tot = 0; for (const l of g.s) for (let i = 1; i < l.length; i++) tot += len2(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]);
  for (let pass = 0; pass < 3; pass++) { let left = draw * tot; for (const l of g.s) { if (left <= 0) break; c.ribbons.begin(pass === 0 ? RB.BRUSH : pass === 1 ? RB.LIGHT : RB.STREAK, w * (pass === 0 ? 1.7 : pass === 1 ? 1.05 : 0.30), col(pass === 0 ? NIGHTINK : pass === 1 ? color : '#ffffff'), pass === 2 ? alpha * alpha : alpha, 1, 0.31); let run = 0;
    for (let i = 1; i < l.length && left > 0; i++) { const [x0, y0] = l[i - 1], [x1, y1] = l[i], d = len2(x1 - x0, y1 - y0), e = Math.min(1, left / d); for (let q = i > 1 ? 1 : 0; q <= 3; q++) { const t = q / 3 * e; at(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t); c.ribbons.pt(V.x, V.y, V.z, 1, 0.55 + 0.45 * Math.min(1, (run + d * t) * 2.6)); } run += d; left -= d; } } }
  for (const d of g.d ?? []) { const b = d[2] * w * 9 * Math.max(0, draw * 2 - 1); if (b > 0.02) { at(d[0], d[1]); c.light.push(SH.FULLSTOP, V.x, V.y, V.z, 0, 0, 0, 1, b, b, b, col('#4a1fc0'), col('#c9a0ff'), 1.4 * alpha); } }
}
/** signs that are still up there or have just come down, so that the one on the ground is the one that fell */
const fell: { x: number; z: number; n: number }[] = [];
interface Sign { n: number; x: number; z: number; r: number; t: number; dur: number; last: boolean; k: number }

export class Dolls {
  private signs: Sign[] = []; /** hero id → seconds since she broke */ private broke = new Map<number, number>(); /** hero id → time of the last dart */ private darts = new Map<number, number>(); /** last stroke of each hero: direction of the blow for the hits that follow */ private last: { t: number; x: number; z: number; dir: number; step: number } = { t: -9, x: 0, z: 0, dir: 0, step: 0 };
  darting(id: number, now: number): boolean { return now - (this.darts.get(id) ?? -9) < 0.42; }
  dart(id: number, now: number): void { this.darts.set(id, now); }
  stroke(e: Extract<SimEvent, { e: 'swing' }>, now: number): void { const l = this.last; l.t = now; l.x = e.x; l.z = e.z; l.dir = e.dir; l.step = e.step; }
  /** which way the blade was going when it met (x, z); true = it was the heavy one */
  blow(x: number, z: number, now: number, out: { x: number; y: number; z: number }): boolean { const l = this.last; if (now - l.t > 0.4) return false; const dx = x - l.x, dz = z - l.z, d = len2(dx, dz) || 1, s = l.step === 1 ? 1 : -1; if (l.step === 3) { out.x = dx / d * 0.5; out.y = -0.85; out.z = dz / d * 0.5; return true; } out.x = dz / d * s; out.y = 0.12 * s; out.z = -dx / d * s; return false; }
  sign(e: Extract<SimEvent, { e: 'sign' }>, loud: number): void { this.signs.push({ n: e.n, x: e.x, z: e.z, r: e.r, t: 0, dur: e.dur, last: e.last, k: loud }); if (fell.length > 30) fell.shift(); fell.push({ x: e.x, z: e.z, n: e.n }); }

  update(ctx: ViewCtx, c: Core, dt: number): void {
    const a = ctx.alpha; for (const h of ctx.state.heroes) {
      if (h.hero !== 'saga') continue; const x = h.px + (h.x - h.px) * a, z = h.pz + (h.z - h.pz) * a, y = c.y(x, z); c.arcs.follow(h.id, x, c.arcs.live.length ? y + 1 : y, z);
      if (!(h.flags & HF.SHARDS) || h.state === 'gone') { this.broke.delete(h.id); continue; }
      const t0 = this.broke.get(h.id) ?? 0, t = t0 + dt, loud = ctx.localSlots.includes(h.id) ? 1 : 0.5; this.broke.set(h.id, t); if (t < BREAK) continue; if (t0 < BREAK) shatter(c, x, z, loud);
      const A = abilityOf('saga', 'r'), dur = A.n.dur[Math.max(0, h.rR - 1)] * (h.rF === 1 || h.charms.includes('dinnerservice') ? 1 + A.forms[0].v.dur : 1); whirl(c, h.id, x, z, shardsReach(h.charms, h.rF), t - BREAK, dur - t, col(PLAYER[h.color % 4]), loud);
    }
    if (this.signs.length) this.sky(ctx, c, dt); runActs(c, dt);
  }
  private sky(ctx: ViewCtx, c: Core, dt: number): void {
    const E = ctx.engine.camera.matrixWorld.elements, rx = E[0], ry = E[1], rz = E[2], ux = E[4], uy = E[5], uz = E[6]; let w = 0;
    for (const s of this.signs) {
      s.t += dt; if (s.t >= s.dur) continue; this.signs[w++] = s; const k = s.t / s.dur, draw = Math.min(1, k / 0.46), f = Math.max(0, (k - 0.58) / 0.42), y = c.y(s.x, s.z), H = 0.6 + (5.6 + (s.last ? 1.2 : 0)) * (1 - f * f), S = (s.last ? 2.1 : 1.95) * (1 + 0.10 * Math.sin(Math.PI * Math.min(1, k / 0.5))), v = f * 26, cy = y + H, lit = 0.55 + 0.45 * s.k;
      c.decals.push(D.SHADOW, s.x, y, s.z, s.r, s.r, 0, col(VIOLET), (0.45 + 0.5 * k) * lit, k, s.t, 0.3);
      const at = (px: number, py: number): void => { V.x = s.x + (rx * px + ux * py) * S; V.y = cy + (ry * px + uy * py) * S; V.z = s.z + (rz * px + uz * py) * S; };
      const turn = s.t * 0.9 + s.n, R = s.last ? 1.5 : 1.32; for (let pass = 0; pass < 2; pass++) { c.ribbons.begin(pass ? RB.STREAK : RB.LIGHT, (pass ? 0.030 : 0.085) * S, col(pass ? '#efe2ff' : VIOLET), lit * (pass ? 1 : 0.9), 1, 0.17); const m = Math.max(1, Math.round(24 * draw)); for (let i = 0; i <= m; i++) { const a = turn + i / 24 * 6.2832; at(Math.cos(a) * R, Math.sin(a) * R); c.ribbons.pt(V.x, V.y, V.z, 1, 1); } }
      if (s.last) { const b = (0.35 + 0.65 * draw) * 1.5; yawQ(s.t * 4); c.light.push(SH.FULLSTOP, s.x, cy, s.z, Q.x, Q.y, Q.z, Q.w, b, b * (1 + 0.2 * f), b, col('#1a0f4e'), col('#a76bff'), 1.4); for (let i = 0; i < 8; i++) { const a = -turn * 1.4 + i * 0.7854; if (i / 8 > draw) break; c.ribbons.begin(RB.STREAK, 0.06 * S, col(LILAC), lit, 1); at(Math.cos(a) * 1.02, Math.sin(a) * 1.02); c.ribbons.pt(V.x, V.y, V.z, 1, 0.3); at(Math.cos(a) * 1.5, Math.sin(a) * 1.5); c.ribbons.pt(V.x, V.y, V.z, 1, 1); } }
      else rune(c, s.n, draw, at, 0.155 * S, VIOLET, lit);
      if (f > 0) for (let i = 0; i < 4; i++) { const o = (j1(i + s.n) - 0.5) * 1.7, l = Math.min(3.4, v * 0.16); at(o, 0); c.ribbons.begin(RB.STREAK, 0.08, col(LILAC), 0.8 * lit, 1); c.ribbons.pt(V.x, V.y + l + 0.6, V.z, 1, 0.05); c.ribbons.pt(V.x, V.y + 0.5, V.z, 1, 1); c.ribbons.pt(V.x, V.y + 0.2, V.z, 1, 0.3); }
      else if (Math.random() < 14 * dt) { at(rnd(-0.7, 0.7), rnd(-0.9, 0.9)); c.sprites.emit(Math.random() < 0.5 ? INKDROP : MOTE, V.x, V.y, V.z, 0, -0.3, 0, 1); }
    } this.signs.length = w;
  }
}
/** her own movement takes this long to come to the point where she breaks (figures/saga.ts, perf r) */
export const BREAK = 0.30;

