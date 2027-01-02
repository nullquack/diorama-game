/**
 * The Knights' Hall: its people do the work, so its picture goes where they go. Steel draws a short white arc with a blue edge; the champion's blow comes down on everybody round it and breaks the floor; the drum is seen as rings that beat, and as a stroke of gold at the foot of whoever hears it.
 * Awake the road is laid out in blue and gold against the traffic, and three riders go up it with long pennants behind them. Where a ride ends with its signature, a knight steps out of the light.
 */
import type { Soldier, Tower } from '@/sim/types';
import type { Look } from '../looks';
import { col, len2, rnd } from '../common';
import type { Core } from '../core';
import { D } from '../decals';
import { act, memo, quake } from '../dolls';
import { groundWave, P, T } from '../recipes';
import { RB } from '../ribbons';
import { clamp01, h1, onLand, out3, piece, room, some } from '../towerkit';
import type { ViewCtx } from '../../types';

const ROYAL = '#3f6bff', GOLD = '#ffc23c', PALE = '#fff3c8', STEEL = '#eaf2ff', NIGHT = '#16215c';
const CLASH = { ...P.clang, color: '#ffffff', color2: ROYAL }, HEAVY = { ...P.thud, color: PALE, color2: '#e88a2a', form: [9, 0.5, 0.3, 0.04] as const };
/** the drummer's time, and how far one sees his rings */ const BEAT = 0.62, DRUM = 2.4;

interface Man { s: Soldier; shot: number; seen: number; /** where a rider has been */ way: number[] }
interface Hall { men: Map<number, Man>; beat: number; n: number; f: number }
const halls = memo(() => new Map<number, Hall>());

/** One cut, from his right to his left, just in front of him. */
function cut(c: Core, s: Soldier): void {
  const k = room(c, 0.25), y = c.y(s.x, s.z) + 0.72, side = h1(s.shotT * 7 + s.id) > 0.5 ? 1 : -1, tilt = rnd(0.1, 0.4) * side;
  act(c, 0.17, (q) => { for (const [w, r, color] of [[0.2, 0.98, ROYAL], [0.11, 0.9, STEEL]] as const) { c.ribbons.begin(RB.STREAK, w * (1 - q * q), col(color), 1, 1); const hd = -1.1 + 2.5 * out3(q * 1.6), tl = -1.1 + 2.5 * q * q; for (let i = 0; i <= 6; i++) { const u = i / 6, a = s.dir + side * (tl + (hd - tl) * u); c.ribbons.pt(s.x + Math.sin(a) * r, y + tilt * (u - 0.5), s.z + Math.cos(a) * r, 1, 0.1 + 0.9 * Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.86)); } } });
  if (k > 0.5) c.sprites.emit(CLASH, s.x + Math.sin(s.dir) * 1.05, y, s.z + Math.cos(s.dir) * 1.05, 0, 0, 0, 0.75 * k);
}
/** The champion: over the head and down. As wide as it hurts. */
function smash(c: Core, v: ViewCtx, s: Soldier, r: number): void {
  const x = s.x + Math.sin(s.dir) * 1.25, z = s.z + Math.cos(s.dir) * 1.25, y = c.y(x, z), sx = Math.sin(s.dir), sz = Math.cos(s.dir);
  act(c, 0.24, (q) => { for (const [w, color] of [[0.46, GOLD], [0.24, STEEL]] as const) { c.ribbons.begin(RB.STREAK, w * (1 - q * q), col(color), 1, 1); const hd = -0.5 + 2.1 * out3(q * 2), tl = -0.5 + 2.1 * q * q; for (let i = 0; i <= 7; i++) { const u = i / 7, a = tl + (hd - tl) * u; c.ribbons.pt(s.x + sx * Math.sin(a) * 1.5, y + 0.5 + Math.cos(a) * 1.75, s.z + sz * Math.sin(a) * 1.5, 1, 0.08 + 0.92 * Math.sin(Math.min(1, u * 1.1) * Math.PI * 0.85)); } } });
  c.later(0.07, () => { const k = room(c, 0.9); c.decals.add(D.CRACK, x, z, r * 0.8, c.dustDark, 1.3); c.decals.add(D.RING, x, z, r / 0.94, col(GOLD), 0.32, { p: 1 }); groundWave(c, x, z, r * 0.9, c.dust, 0.45 * k); c.sprites.emit(HEAVY, x, y + 0.5, z, 0, 0, 0, 2.3 * (0.6 + 0.4 * k)); c.toss(T.pebble, 4 * k, x, y + 0.2, z, 3.5, 4.5, c.dust, c.dustDark); quake(v, 0.1, x, z); });
}
/** A beat of the drum: from the drummer, and at the feet of everybody who works faster for it. */
function beat(c: Core, v: ViewCtx, t: Tower, d: Soldier, n: number): void {
  const k = room(c, 0.3), y = c.y(d.x, d.z); c.decals.add(D.RING, d.x, d.z, DRUM * (n % 2 ? 0.7 : 1), col(n % 2 ? ROYAL : GOLD), 0.34, { p: 1, alpha: 0.9 * k }); if (n % 2) return; c.sprites.emit(P.noteBrass, d.x, y + 1.5, d.z, rnd(-0.5, 0.5), 1.5, 0, 0.8);
  for (const o of v.state.towers) { const l = len2(o.x - t.x, o.z - t.z); if (o.id === t.id || o.disabledT > 0 || o.boost <= 1.001 || l > t.range) continue; c.later(0.05 + l * 0.02, () => stroke(c, o.x, o.z, n * 0.5 + o.id, k)); }
}
/** two strokes of gold that run a third of the way round the foot of a tower */
function stroke(c: Core, x: number, z: number, a0: number, k: number): void { act(c, 0.36, (q) => { for (let j = 0; j < 2; j++) { c.ribbons.begin(RB.STREAK, 0.1 * (1 - q * q) * (0.5 + 0.5 * k), col(j ? ROYAL : GOLD), 1, 1); const hd = a0 + j * Math.PI + 2.6 * out3(q), l = 1.5 * (1 - q); for (let i = 0; i <= 5; i++) { const a = hd - l * (1 - i / 5), px = x + Math.sin(a) * 1.3, pz = z + Math.cos(a) * 1.3; c.ribbons.pt(px, c.y(px, pz) + 0.22, pz, 1, 0.1 + 0.9 * i / 5); } } }); }

const PENN = 9;
/** A rider at full gallop: two pennants behind the lance, earth under the hooves, a bow wave of light in front. */
function gallop(c: Core, v: ViewCtx, m: Man): void {
  const s = m.s, a = v.alpha, x = s.px + (s.x - s.px) * a, z = s.pz + (s.z - s.pz) * a, y = c.y(x, z), sx = Math.sin(s.dir), sz = Math.cos(s.dir), W = m.way; if (!s.moving) return;
  if (!W.length || len2(x - W[0], z - W[1]) > 0.42) { W.unshift(x, z); if (W.length > PENN * 2) W.length = PENN * 2; }
  for (const [o, w, color, h] of [[0.34, 0.3, ROYAL, 1.75], [-0.3, 0.2, GOLD, 1.45]] as const) { const n = W.length / 2; if (n < 2) break; c.ribbons.begin(RB.LIGHT, w, col(color), 1, 1, h1(s.id + o)); for (let i = n - 1; i >= 0; i--) { const u = 1 - i / (PENN - 1), f = Math.sin(i * 1.1 - c.now * 22 + o * 9) * 0.16 * (1 - u), qx = W[i * 2] + sz * (o + f), qz = W[i * 2 + 1] - sx * (o + f); c.ribbons.pt(qx, c.y(qx, qz) + h + f, qz, 0.25 + 0.75 * u, 0.25 + 0.75 * u); } c.ribbons.pt(x + sz * o, y + h, z - sx * o, 1, 1); }
  for (const e of [-1, 1]) { c.ribbons.begin(RB.STREAK, 0.16, col(PALE), 1, 1); for (let i = 0; i <= 5; i++) { const u = i / 5, d = 2.5 - 2.9 * u * u, b = e * 1.5 * u; c.ribbons.pt(x + sx * d + sz * b, y + 0.95 - 0.45 * u, z + sz * d - sx * b, 1, 1 - 0.85 * u); } }
  for (let i = some(c, 26); i > 0; i--) { const e = Math.random() < 0.5 ? -1 : 1; c.sprites.emit(P.skirt, x - sx * 0.7 + sz * e * 0.4, y + 0.1, z - sz * 0.7 - sx * e * 0.4, sz * e * 2.6 - sx, 0.8, -sx * e * 2.6 - sz, 1.05, c.dust); } if (some(c, 9)) c.toss(T.pebble, 1, x - sx * 0.6, y + 0.2, z - sz * 0.6, 2, 4, c.dust, c.dustDark);
}
/** somebody was in the way */
function ram(c: Core, v: ViewCtx, s: Soldier): void { const x = s.x + Math.sin(s.dir) * 1.4, z = s.z + Math.cos(s.dir) * 1.4, y = c.y(x, z) + 0.8, k = room(c, 0.5); c.sprites.emit(CLASH, x, y, z, 0, 0, 0, 2.1 * (0.6 + 0.4 * k)); c.sprites.emit(P.rays, x, y, z, 0, 0, 0, 1.1, col(PALE)); c.decals.add(D.RING, x, z, 1.9 / 0.94, col(ROYAL), 0.26, { p: 1, alpha: 0.8 }); quake(v, 0.1, x, z); }

export const look: Look = {
  each: (c, v, x) => {
    const t = x as Tower, by = 100 + t.id, M = halls(c); let H = M.get(t.id); if (!H) { if (M.size > 60) M.clear(); M.set(t.id, H = { men: new Map(), beat: 0, n: 0, f: 0 }); } H.f++; let drum: Soldier | null = null;
    for (const s of v.state.soldiers) {
      if (s.owner !== by || s.hp <= 0) continue; let m = H.men.get(s.id); if (!m) H.men.set(s.id, m = { s, shot: s.shotT, seen: 0, way: [] }); m.s = s; m.seen = H.f; if (s.kind === 'drummer') drum = s; if (s.kind === 'rider') gallop(c, v, m);
      if (s.shotT !== m.shot) { m.shot = s.shotT; if (s.kind === 'rider') ram(c, v, s); else if (s.kind === 'nutcracker') smash(c, v, s, 2); else cut(c, s); }
    }
    for (const [id, m] of H.men) if (m.seen !== H.f) { H.men.delete(id); if (m.s.kind !== 'rider') continue; const q = m.s, y = c.y(q.x, q.z); c.decals.add(D.BURST, q.x, q.z, 2.6, col(PALE), 0.4, { p: 1 }); c.puff(P.foil, 9, q.x, y + 1, q.z, 3, 3.4, 0.3, 1.2); c.sprites.emit(P.pop, q.x, y + 1, q.z, 0, 0, 0, 2, col(PALE), col(ROYAL)); }
    if (drum && v.state.phase === 'wave' && t.disabledT <= 0 && (H.beat -= c.dt) <= 0) { H.beat = BEAT; beat(c, v, t, drum, H.n++); }
  },
  wake: (c, e, v) => { // a horn: the road is theirs
    const way = piece(v, e.x, e.z, e.x2, e.z2), y = c.y(e.x, e.z), L = way.len, RUN = L / 13 + 0.8; c.overlay.tone(e.x, y, e.z, NIGHT, 0.3, e.t, 9);
    act(c, e.t + RUN, (_k, q) => { // chevrons all the way up, and they go out behind the last rider
      const hd = out3(q / (e.t * 1.1)) * L, tl = Math.max(0, (q - e.t - 0.8) * 13), N = Math.ceil(L / 1.9); for (let i = 0; i < N; i++) { const d = (i + 0.5) * 1.9 + ((q * 3) % 1.9) - 0.95; if (d > hd || d < tl || d > L || d < 0) continue; const a = clamp01((hd - d) * 0.8) * clamp01((d - tl) * 0.6 + 0.1); c.ribbons.begin(RB.STREAK, 0.15 * a, col(i % 2 ? GOLD : ROYAL), 1, 1); for (const o of [-1, -0.5, 0, 0.5, 1]) { const p = way.at(clamp01((d - Math.abs(o) * 0.75) / L), o * e.r * 0.72); c.ribbons.pt(p.x, c.y(p.x, p.z) + 0.1, p.z, onLand(c, p.x, p.z) ? 1 : 0, 1 - 0.5 * Math.abs(o)); } }
      for (const s of [-1, 1]) { c.ribbons.begin(RB.STREAK, 0.085, col(PALE), 0.9, 1); for (let i = 0; i <= 24; i++) { const d = tl + Math.max(0, hd - tl) * i / 24, p = way.at(clamp01(d / L), s * e.r); c.ribbons.pt(p.x, c.y(p.x, p.z) + 0.08, p.z, 1, i === 0 || i === 24 ? 0.2 : 1); } }
    });
    for (let i = 0; i < 3; i++) c.later(e.t + i * 0.4, () => { c.decals.add(D.RING, e.x, e.z, 3.4, col(i % 2 ? ROYAL : GOLD), 0.4, { p: 1 }); c.decals.add(D.BURST, e.x, e.z, 3.2, col(PALE), 0.35, { p: 1 }); groundWave(c, e.x, e.z, 2, c.dust, 0.7); c.flash(e.x, y + 1.5, e.z, GOLD, 12, 8, 0.3); quake(v, 0.24, e.x, e.z); });
  },
};
