/**
 * Ylva: ice light on water that has just closed, and one red stripe in it, for she is not the winter, she only brings it along.
 * Everything of hers is a straight, thin, fast thing that stops dead: the thrust, the arc of the leap, the rings of the howl. And where she has been there is rime.
 * Grim is drawn by view/pets.ts (GRIMS says where he is); his bite, his way to the prey and what he does to it are here.
 */
import { HF, type Enemy, type Hero } from '@/sim/types';
import { PET } from '@/sim/pets';
import { ABILITIES, HEROES } from '@/content/heroes';
import { shapeOf } from '@/content/shapes';
import { GRIMS } from '../../companions/grim';
import type { Look } from '../looks';
import { col, len2, rnd } from '../common';
import type { Core } from '../core';
import { D } from '../decals';
import { act, AT, bodyOf, brush, dustAlong, gather, line, memo, moment, quake, tipOf } from '../dolls';
import { frostPulse, P, T } from '../recipes';
import { RB } from '../ribbons';
import { SH } from '../shapes';
import { lookQ, Q } from '../solids';
import type { ViewCtx } from '../../types';

const ICE = '#c8f4ff', HOT = '#ffffff', BLUE = '#4fc0ee', SEA = '#123c5c', RED = '#ff3d3a', WHITE = col('#ffffff'), FROST = col('#dff7ff'), COLD = col('#8fd8f5');
const SIX = { ...P.ice6, color: '#ffffff', color2: BLUE }, RIME = { ...P.rime, color: '#ffffff', color2: '#aee6ff' }, SHARD = { ...P.cold, color: '#f2fcff', color2: BLUE }, SNOWBALL = { ...P.mist, color: '#ffffff', color2: '#a7dcf2' }, FANG = { ...P.clang, color: '#ffffff', color2: BLUE, form: [4, 0.2, 0, 0.04] as const }, SWEAT = { ...P.drop, color: '#e9fbff', color2: '#5ccdf5', size: [0.14, 0.2] as const };

interface Hunt { t: number; id: number; beat: number; seen: boolean; drag: boolean; x: number; z: number }
const mem = memo(() => ({ shot: [-9, -9, -9, -9], side: [0, 0, 0, 0], leap: [null, null, null, null] as ({ t: number; x: number; z: number; tx: number; tz: number; form: number } | null)[], hunt: [null, null, null, null] as (Hunt | null)[], bit: [false, false, false, false], great: -9 }));
const loudOf = (v: ViewCtx, id: number): number => (v.localSlots.includes(id) ? 1 : 0.55);

/** ice that has grown out of the ground in a ring, and breaks again; k = how much of it is there, seed = which ring */
function spikes(c: Core, x: number, z: number, r: number, n: number, k: number, seed: number, tall = 1): void { for (let i = 0; i < n; i++) { const h = (i * 0.618 + seed) % 1, a = (i + 0.4 * h) / n * 6.2832 + seed * 5, l = r * (0.9 + 0.14 * h), px = x + Math.sin(a) * l, pz = z + Math.cos(a) * l, s = (0.75 + 0.75 * h) * tall * Math.min(1, Math.max(0, k * 1.5 - h * 0.5)); if (s < 0.03 || c.ground.edge(px, pz) < 0) continue; lookQ(Math.sin(a) * 0.55, 1, Math.cos(a) * 0.55, i * 2.1); c.light.push(SH.CRYSTAL, px, c.y(px, pz) - 0.05, pz, Q.x, Q.y, Q.z, Q.w, s * 0.95, s * 0.95, s * 1.7, FROST, COLD, 1); } }
/** a thrust: a long narrow leaf of cold light that is there all at once and goes out from behind. Above it runs the red stripe */
function thrust(c: Core, v: ViewCtx, h: Hero, dir: number, reach: number, side: number, loud: number): void {
  const sx = Math.sin(dir), sz = Math.cos(dir), px = h.px + (h.x - h.px) * v.alpha, pz = h.pz + (h.z - h.pz) * v.alpha, y = c.y(px, pz) + 1.02, ox = sz * side * 0.16, oz = -sx * side * 0.16, k0 = 0.55 + 0.45 * loud, L = reach * 1.04;
  act(c, 0.24, (k) => { const hd = Math.min(1, k / 0.22), tl = Math.max(0, (k - 0.3) / 0.7) ** 1.3, a = k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45, at = (off: number, up: number) => (u: number): void => { const d = 0.55 + u * (L - 0.55), q = 1 - u; AT.x = px + sx * d + ox * q + sz * off; AT.z = pz + sz * d + oz * q - sx * off; AT.y = y + up + 0.04 * q; }; brush(c, at(0, 0), 10, tl, hd, 0.34 * k0 * (1 - 0.35 * k), BLUE, a, '#ffffff', SEA, 0.22); line(c, at(0.02, 0), 8, tl, hd, 0.11 * k0, HOT, 1); line(c, at(0.26 * side, 0.14), 8, Math.min(0.9, tl + 0.15), hd * 0.9, 0.05 * k0, RED, a); if (loud > 0.9) line(c, at(-0.34 * side, -0.16), 8, Math.min(0.95, tl + 0.3), hd * 0.82, 0.035, ICE, a); });
  c.later(0.05, () => { // who stands where it ends gets the tip: a hard star. Everybody else a small one
    const tipFrom = reach - (HEROES.ylva.tip ? 0.8 : 0.8); let n = 4, clean: Enemy | null = null; for (const e of v.state.enemies) { if (n <= 0) break; const dx = e.x - px, dz = e.z - pz, f = dx * sx + dz * sz, s = Math.abs(dx * sz - dz * sx); if (f < 0.2 || f > reach + 0.5 || s > 0.95) continue; n--; const b = bodyOf(c, v, e); if (f >= tipFrom) clean = e; else { c.sprites.emit(SIX, b.x, b.y + 0.5 * b.s, b.z, sx, 0, sz, 0.95 * k0); c.puff(SHARD, 3 * loud, b.x, b.y + 0.5 * b.s, b.z, 3, 1.6, 0.05); } }
    const tx = px + sx * L, tz = pz + sz * L; if (clean) { const b = bodyOf(c, v, clean), by = b.y + 0.55 * b.s; c.sprites.emit(SIX, b.x, by, b.z, 0, 0, 0, 2.3 * k0); c.sprites.emit(FANG, b.x, by, b.z, sx, 0, sz, 1.9 * k0); c.sprites.emit(P.rays, b.x, by, b.z, sx, 0, sz, 1.4 * k0, col(ICE)); c.toss(T.ice, 3 * loud, b.x, by, b.z, 3, 3.2, FROST, COLD, 0.75); } else c.sprites.emit(SIX, tx, y, tz, sx, 0, sz, 0.8 * k0);
  });
}
/** Jaws: two bows of white that shut, a cross of fangs, and rime */
export function jaws(c: Core, x: number, y: number, z: number, yaw: number, s: number, light: string, mid: string, ink: string, loud: number): void {
  const px = Math.cos(yaw), pz = -Math.sin(yaw); act(c, 0.17, (k) => { const shut = Math.min(1, k / 0.4), a = k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45; for (const d of [1, -1]) { const gap = (1 - shut * shut) * 0.62 * s; brush(c, (u) => { const b = (u - 0.5) * 2.3; AT.x = x + px * Math.sin(b) * 0.78 * s; AT.z = z + pz * Math.sin(b) * 0.78 * s; AT.y = y + d * (gap + 0.5 * s * Math.cos(b) * (1 - 0.72 * shut)); }, 10, 0, 1, 0.19 * s, mid, a, light, ink, 0.5); } });
  c.later(0.06, () => { c.sprites.emit({ ...FANG, color2: mid }, x, y, z, 0, 0, 0, 1.5 * s * (0.55 + 0.45 * loud)); });
}

export const look: Look = {
  cast(c, e, v, loud) {
    const { x, z, tx, tz, dir, form } = e, y = c.y(x, z), sx = Math.sin(dir), sz = Math.cos(dir), m = mem(c), i = e.by & 3, k0 = 0.55 + 0.45 * loud;
    if (e.slot === 'a') { // off the ground in a burst of snow, and down on the point of the spear
      m.leap[i] = { t: 0, x, z, tx, tz, form }; c.decals.add(D.BURST, x, z, 2.6, col(ICE), 0.3, { p: 1, alpha: loud }); c.wheel(SNOWBALL, 7 * loud, x, z, 0.3, 0.1, 2.8, 0.6, 0, 1.1); c.decals.add(D.SHADOW, tx, tz, 1.6, col(SEA), 0.32, { alpha: 0.7 });
      c.later(0.32, () => {
        const g = c.y(tx, tz); frostPulse(c, tx, tz, 2.1 * k0); c.decals.add(D.BURST, tx, tz, 3.6, col(ICE), 0.32, { p: 1, alpha: loud }); c.sprites.emit(SIX, tx, g + 0.6, tz, 0, 0, 0, 2.7 * k0); c.sprites.emit(P.rays, tx, g + 0.5, tz, 0, 1, 0, 1.9 * k0, col(ICE)); c.streak(tx - sx * 0.7, g + 3.4, tz - sz * 0.7, tx, g, tz, 0.26 * k0, col(ICE), 0.2); c.streak(tx - sx * 0.6, g + 3, tz - sz * 0.6, tx + 0.1, g, tz, 0.07, col(RED), 0.24); c.toss(T.ice, 6 * loud, tx, g + 0.2, tz, 3.4, 4.6, FROST, COLD, 0.95); quake(v, 0.26 * loud, tx, tz); c.flash(tx, g + 1.2, tz, ICE, 13 * loud, 7, 0.2);
        act(c, 0.7, (k) => spikes(c, tx, tz, 1.5, loud > 0.9 ? 7 : 4, k < 0.12 ? k / 0.12 : k > 0.7 ? (1 - k) / 0.3 : 1, 0.37 + e.by * 0.2, 0.8));
        let n = 5; for (const q of v.state.enemies) if (n > 0 && (q.held === 3 || q.alt > 0.4) && len2(q.x - tx, q.z - tz) < 2.9) { n--; const b = bodyOf(c, v, q), bx = b.x, by = Math.max(b.y, g + 1.6), bz = b.z; act(c, 0.34, (k) => line(c, (u) => { const a = u * 9 + k * 8, r = 0.55 * (1 - u * 0.5); AT.x = bx + Math.sin(a) * r; AT.z = bz + Math.cos(a) * r; AT.y = by - (by - g) * u * 0.98; }, 18, Math.max(0, k * 1.4 - 0.4), Math.min(1, k * 2.4), 0.11 * k0, ICE, 1)); c.wheel(P.scale, 7 * loud, bx, bz, 0.4, by - g, 1.4, 0.4, 2, 1.1, WHITE, COLD); c.wheel(RIME, 5 * loud, bx, bz, 0.4, by - g, 1, 0.3, 2, 1.3); } // what flew comes down in a spin
      });
    } else if (e.slot === 'b') { // one word, and a white streak
      const G = GRIMS.get(e.by), t = tipOf(c, v, e.by, 'head'); let id = -1, bd = 9; for (const q of v.state.enemies) { const d = (q.x - tx) ** 2 + (q.z - tz) ** 2; if (d < bd) { bd = d; id = q.id; } } m.hunt[i] = { t: 0, id, beat: 0, seen: false, drag: form === 2, x: tx, z: tz }; c.decals.add(D.TARGET, tx, tz, 1.5, col(ICE), 0.6, { alpha: loud }); c.sprites.emit(P.rays, t.x + sx * 0.4, t.y, t.z + sz * 0.4, sx, 0, sz, 1.1 * k0, col(ICE));
      if (G) { const gx = G.mouth.x, gz = G.mouth.z, a = Math.atan2(tx - gx, tz - gz); c.decals.add(D.BURST, gx - Math.sin(a), gz - Math.cos(a), 2.4, col(ICE), 0.3, { p: 1, alpha: loud }); c.wheel(SNOWBALL, 6 * loud, gx - Math.sin(a), gz - Math.cos(a), 0.3, 0.1, 2.4, 0.5, 0, 1); dustAlong(c, gx, gz, tx, tz, 8 * loud, 2); }
    } else if (e.slot === 'c') { // both of them: rings of thin lines, one after the other
      const r = shapeOf('howl', form, Math.max(1, e.rank)).r, G = GRIMS.get(e.by), two: [number, number, number, number, number][] = [[x, z, y + 1.7, r, 0]]; if (G) two.push([G.mouth.x, G.mouth.z, G.mouth.y + 0.2, r * 0.55, 0.05]); c.decals.add(D.RING, x, z, r, col(ICE), 0.5, { p: 1, alpha: loud }); c.decals.add(D.BURST, x, z, r * 0.9, col(ICE), 0.45, { p: 1, alpha: 0.7 * loud });
      for (const [hx, hz, hy, R, d] of two) { c.sprites.emit(P.rays, hx, hy, hz, 0, 1, 0, 2 * k0, col(HOT), null, d); act(c, 0.72, (_k, t) => { for (let q = 0; q < 3; q++) { const u = (t - q * 0.10) / 0.46; if (u <= 0 || u >= 1) continue; const go = 1 - (1 - u) ** 2.2, rr = 0.4 + (R - 0.4) * go, h = 1.25 - 0.85 * go, s = q * 0.9 + hx, parts = 5; for (let p = 0; p < parts; p++) line(c, (w) => { const a = s + (p + w * 0.72) / parts * 6.2832, j = 1 + 0.02 * Math.sin(a * 23 + Math.floor(c.now * 12) * 2); AT.x = hx + Math.sin(a) * rr * j; AT.z = hz + Math.cos(a) * rr * j; AT.y = c.ground.y(AT.x, AT.z) + h; }, 12, 0, 1, (q ? 0.075 : 0.13) * k0, q === 1 ? HOT : q ? RED : ICE, (1 - u * u) * (q === 2 ? 0.8 : 1)); } }, d); }
      let n = loud > 0.9 ? 26 : 8; for (const q of v.state.enemies) { const d = len2(q.x - x, q.z - z); if (d > r + 0.5 || n-- <= 0) continue; c.later(0.05 + d * 0.035, () => { const b = bodyOf(c, v, q), a = Math.atan2(b.x - x, b.z - z); for (let k = 0; k < 3; k++) c.sprites.emit(SWEAT, b.x + rnd(-0.2, 0.2), b.top + 0.15, b.z + rnd(-0.2, 0.2), Math.sin(a + rnd(-1, 1)) * 2.2, rnd(2.4, 3.8), Math.cos(a + rnd(-1, 1)) * 2.2, 1.2); for (let k = -1; k < 2; k++) c.streak(b.x + k * 0.16 * b.s, b.top + 0.2, b.z, b.x + k * 0.30 * b.s, b.top + 0.62, b.z, 0.045, WHITE, 0.3); if (form === 1) c.streak(b.x - 0.3, b.y + 0.5 * b.s, b.z - 0.2, b.x + 0.3, b.y + 0.5 * b.s + 0.3, b.z + 0.2, 0.08, col(RED), 0.5); }); }
      if (form === 2) for (const o of v.state.heroes) if (o.state === 'alive' && len2(o.x - x, o.z - z) < 14) c.later(0.3 + len2(o.x - x, o.z - z) * 0.02, () => { const g = c.y(o.x, o.z); c.decals.add(D.RING, o.x, o.z, 2, col(ICE), 0.4, { p: 1 }); c.sprites.emit(P.rays, o.x, g + 1.7, o.z, 0, 1, 0, 1.3, col(HOT)); c.wheel(RIME, 6, o.x, o.z, 0.5, 0.3, 0.3, 2.6, 1.5, 1.2); });
      quake(v, 0.14 * loud, x, z);
    } else { // everything goes quiet and blue, and then there is a pillar of snow
      const r = shapeOf('fimbul', form, Math.max(1, e.rank)).r, g = c.y(tx, tz); m.great = c.now; moment(c, x, y + 1, z, '#0f3a58', ICE, loud); const t = tipOf(c, v, e.by); c.sprites.emit(SIX, t.x, t.y, t.z, 0, 1, 0, 2.6 * k0); gather(c, tx, g + 0.5, tz, r * 1.15, ICE, loud > 0.9 ? 14 : 7, 0.28); c.decals.add(D.RING, tx, tz, r, col(ICE), 0.3, { p: 1, alpha: loud });
      c.later(0.26, () => {
        for (let q = 0; q < 3; q++) c.wheel(RIME, 46 * loud, tx, tz, r * (0.35 + 0.3 * q), 0.2, 0.4 - 0.5 * q, 7.5 - q, 4.2, 1.7 - 0.2 * q, null, null, q * 0.05, 1.1); act(c, 0.95, (k, tt) => { const up = 1 - (1 - Math.min(1, tt / 0.26)) ** 2, a = k < 0.5 ? 1 : 1 - (k - 0.5) * 2; for (let q = 0; q < (loud > 0.9 ? 6 : 3); q++) { const s = q * 1.05 + tt * 6.5, lift = 6.2 * up; brush(c, (u) => { const b = s + u * 2.3, rr = r * (0.96 - 0.10 * Math.sin(u * 3)); AT.x = tx + Math.sin(b) * rr; AT.z = tz + Math.cos(b) * rr; AT.y = g + 0.15 + u * lift * (0.55 + 0.45 * ((q * 0.37) % 1)); }, 16, Math.max(0, k * 1.5 - 0.6), 1, 0.42 * (1 - 0.5 * k) * k0, q % 3 ? ICE : '#8fdcf8', a, '#ffffff', null, q * 0.21); } });
        c.decals.add(D.BURST, tx, tz, r * 1.35, col(HOT), 0.5, { p: 1, alpha: loud }); c.decals.add(D.FROSTRING, tx, tz, r * 1.05, FROST, 0.9); c.sprites.emit(SIX, tx, g + 1.6, tz, 0, 0, 0, 6.2 * k0); c.sprites.emit(P.rays, tx, g + 1.4, tz, 0, 0, 0, 4.8 * k0, col(HOT)); c.wheel(SNOWBALL, 14 * loud, tx, tz, r * 0.5, 0.2, 4, 0.6, 1, 1.9); c.flash(tx, g + 3, tz, '#e6fbff', 34 * loud, r + 9, 0.3); quake(v, 0.55 * loud, tx, tz);
        let n = loud > 0.9 ? 40 : 12; for (const q of v.state.enemies) { const d = len2(q.x - tx, q.z - tz); if (d > r + 0.4 || n-- <= 0) continue; c.later(0.02 + d * 0.022, () => { const b = bodyOf(c, v, q); c.sprites.emit(SIX, b.x, b.y + 0.55 * b.s, b.z, 0, 0, 0, 1.5); c.puff(SHARD, 2 * loud, b.x, b.y + 0.5 * b.s, b.z, 2.6, 2, 0.1); }); }
      });
    }
  },

  zones: {
    /** the winter itself: it snows upward, and the ground is glass */
    winter(c, z, _k, v) {
      const L = z.owner < 100 ? loudOf(v, z.owner) : 0.7, in_ = Math.min(1, z.t / 0.22), left = z.dur - z.t, out = Math.min(1, left / 0.25), k = in_ * out; if (k <= 0) return; const y = c.y(z.x, z.z), s = (z.id * 0.37) % 1; c.decals.push(D.FROST, z.x, y, z.z, z.r * (0.6 + 0.4 * in_), z.r, s, FROST, 0.95 * k, Math.min(0.9, z.t / z.dur), z.t, s); spikes(c, z.x, z.z, z.r * 0.96, 15, in_ * (left < 0.2 ? 1 + 0.3 * Math.sin(z.t * 60) : 1), s, 1.15);
      for (let q = 0; q < 4; q++) { const a0 = q * 1.571 + z.t * (q % 2 ? 1.5 : 1.15), h = 0.5 + q * 0.95; line(c, (u) => { const a = a0 + u * 2.1; AT.x = z.x + Math.sin(a) * z.r * 0.98; AT.z = z.z + Math.cos(a) * z.r * 0.98; AT.y = y + h + 0.25 * Math.sin(u * 5 + z.t * 3); }, 14, 0, 1, 0.13 * (0.55 + 0.45 * L), q % 2 ? HOT : ICE, 0.62 * k * L); }
      for (let n = Math.floor(34 * c.dt * L + Math.random()); n > 0; n--) { const a = rnd(0, 6.28), r = z.r * Math.sqrt(Math.random()); c.sprites.emit(RIME, z.x + Math.sin(a) * r, y + rnd(0, 2.5), z.z + Math.cos(a) * r, Math.cos(a) * 1.8, rnd(1.4, 3.2), -Math.sin(a) * 1.8, 1.3); } if (Math.random() < 5 * c.dt) { const a = rnd(0, 6.28), r = z.r * Math.sqrt(Math.random()); c.sprites.emit(P.glint, z.x + Math.sin(a) * r, y + 0.15, z.z + Math.cos(a) * r, 0, 0, 0, 1.1, WHITE); }
    },
    /** … and what stays of it */
    ice(c, z, _k, v) { const L = z.owner < 100 ? loudOf(v, z.owner) : 0.7, k = Math.min(1, z.t / 0.3) * Math.min(1, (z.dur - z.t) / 0.8); if (k <= 0) return; const y = c.y(z.x, z.z), s = (z.id * 0.53) % 1; c.decals.push(D.FROST, z.x, y, z.z, z.r, z.r, s, COLD, 0.72 * k, 0.3, z.t, s); if (Math.random() < 4 * c.dt) { const a = rnd(0, 6.28), r = z.r * Math.sqrt(Math.random()); c.sprites.emit(P.glint, z.x + Math.sin(a) * r, y + 0.12, z.z + Math.cos(a) * r, 0, 0, 0, 1, WHITE); } if (Math.random() < 5 * c.dt * L) { const a = rnd(0, 6.28), r = z.r * Math.sqrt(Math.random()); c.sprites.emit(SNOWBALL, z.x + Math.sin(a) * r, y + 0.1, z.z + Math.cos(a) * r, rnd(-0.5, 0.5), 0.2, rnd(-0.5, 0.5), 0.8); } },
  },

  bursts: {
    /** ice that breaks: the crown of a leap, whoever fell while frozen, or the whole winter at once */
    icebreak(c, e, v, loud) {
      const { x, z, r } = e, y = c.y(x, z), big = r > 4, k0 = 0.55 + 0.45 * loud; c.decals.add(D.FROSTRING, x, z, r * 1.05, FROST, big ? 0.9 : 0.7); c.decals.add(D.BURST, x, z, r * 1.3, col(HOT), 0.36, { p: 1, alpha: loud }); c.sprites.emit(SIX, x, y + 0.9, z, 0, 0, 0, (big ? 6 : 2.6) * k0); c.sprites.emit(P.rays, x, y + 0.9, z, 0, 1, 0, (big ? 4.6 : 2) * k0, col(HOT)); c.toss(T.ice, (big ? 22 : 9) * loud, x, y + 0.5, z, big ? 7 : 4.2, big ? 7 : 5, FROST, COLD, big ? 1.5 : 1.05); c.puff(SHARD, (big ? 26 : 10) * loud, x, y + 0.6, z, big ? 9 : 6, 4, 0.5, 1.3); c.wheel(SNOWBALL, (big ? 12 : 5) * loud, x, z, r * 0.4, 0.2, r * 1.3, 0.6, 0, 1.3);
      if (!big) act(c, 0.85, (k) => spikes(c, x, z, r * 0.92, loud > 0.9 ? 13 : 7, k < 0.1 ? k / 0.1 : k > 0.72 ? (1 - k) / 0.28 : 1, 0.61, 1.05)); else for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, px = x + Math.sin(a) * r * 0.9, pz = z + Math.cos(a) * r * 0.9; c.toss(T.ice, 1, px, c.y(px, pz) + 0.6, pz, 2.4, 4.5, FROST, COLD, 1.6, i * 0.008); c.sprites.emit(SIX, px, c.y(px, pz) + 0.7, pz, 0, 0, 0, 1.3, null, null, i * 0.008); } c.flash(x, y + 1.6, z, '#dff8ff', (big ? 30 : 12) * loud, r + 5, 0.22); quake(v, (big ? 0.5 : 0.18) * loud, x, z);
    },
  },

  each(c, v, x) {
    const h = x as Hero, m = mem(c), i = h.id & 3, L = loudOf(v, h.id), k0 = 0.55 + 0.45 * L, px = h.px + (h.x - h.px) * v.alpha, pz = h.pz + (h.z - h.pz) * v.alpha, y = c.y(px, pz), G = GRIMS.get(h.id);
    if (h.shotT !== m.shot[i]) { if (h.state === 'alive' && c.now - h.shotT < 0.3) { m.side[i] = m.side[i] > 0 ? -1 : 1; const d = h.aim, s = m.side[i], far = h.range; c.later(Math.max(0, 0.05 - (c.now - h.shotT)), () => thrust(c, v, h, d, far, s, L)); } m.shot[i] = h.shotT; }
    const J = m.leap[i]; if (J) { J.t += c.dt; const u = Math.min(1, J.t / 0.32), up = 2.3 * Math.sin(u * Math.PI), jx = J.x + (J.tx - J.x) * u, jz = J.z + (J.tz - J.z) * u, g = c.y(jx, jz); c.trail(900000 + i, jx, g + 0.9 + up, jz, 0.56 * k0, col(ICE), 0.34, RB.LIGHT, 1, 1); c.trail(900010 + i, jx, g + 0.95 + up, jz, 0.15, WHITE, 0.26, RB.STREAK, 1, 1); c.trail(900020 + i, jx, g + 1.35 + up, jz, 0.065, col(RED), 0.36, RB.STREAK, 1, 1); if (Math.random() < 50 * c.dt) c.sprites.emit(RIME, jx, g + 0.8 + up, jz, rnd(-1, 1), rnd(-0.5, 1), rnd(-1, 1), 1.3); if (J.t > 0.34) m.leap[i] = null; }
    else if (h.dashT > 0 || h.flags & HF.DASHING) { c.trail(900000 + i, px, y + 0.8, pz, 0.46 * k0, col(ICE), 0.3, RB.LIGHT, 1, 1); c.trail(900020 + i, px, y + 1.2, pz, 0.06, col(RED), 0.32, RB.STREAK, 1, 1); if (Math.random() < 30 * c.dt) { c.sprites.emit(RIME, px, y + rnd(0.2, 1.2), pz, rnd(-1, 1), rnd(0, 1), rnd(-1, 1), 1.2); c.decals.add(D.FROSTRING, px + rnd(-0.3, 0.3), pz + rnd(-0.3, 0.3), 0.5, FROST, 0.9, { alpha: 0.7 }); } }
    if (!G) return; const gx = G.mouth.x, gy = G.mouth.y, gz = G.mouth.z, bites = G.act === 'bite' && G.t < 0.12; if (bites && !m.bit[i]) { const yaw = Math.atan2(G.mouth.x - G.crown.x, G.mouth.z - G.crown.z) || h.petDir; jaws(c, gx + Math.sin(yaw) * 0.25, gy, gz + Math.cos(yaw) * 0.25, yaw, 0.95, '#ffffff', BLUE, SEA, L); c.puff(SHARD, 3 * L, gx, gy, gz, 2.6, 1.6, 0.1); } m.bit[i] = bites;
    const H = m.hunt[i]; if (!H) return; H.t += c.dt; const has = h.petS === PET.carries; if (!has && !H.seen && h.petS === PET.attacks && H.t < 1.6) { c.trail(900300 + i, G.saddle.x, G.saddle.y - 0.1, G.saddle.z, 0.5 * k0, col(ICE), 0.26, RB.LIGHT, 1, 1); c.trail(900310 + i, G.saddle.x, G.saddle.y + 0.1, G.saddle.z, 0.13, WHITE, 0.2, RB.STREAK, 1, 1); return; } if (!has) { if (H.seen || H.t > 1.6) m.hunt[i] = null; return; }
    const q = v.state.enemies.find((o) => o.held === 5 && len2(o.x - h.petX, o.z - h.petZ) < 2.5) ?? v.state.enemies.find((o) => o.id === H.id && len2(o.x - h.petX, o.z - h.petZ) < 3); const b = q ? bodyOf(c, v, q) : null, bx = b ? b.x : gx, bz = b ? b.z : gz, by = b ? b.y + 0.55 * b.s : gy, bs = b ? b.s : 1;
    if (!H.seen) { H.seen = true; jaws(c, bx, by, bz, h.petDir, 1.45, '#ffffff', BLUE, SEA, L); c.decals.add(D.BURST, bx, bz, 2.8, col(ICE), 0.3, { p: 1, alpha: L }); c.decals.add(D.CRACK, bx, bz, 1.5, c.dustDark, 1); c.sprites.emit(SIX, bx, by, bz, 0, 0, 0, 2 * k0); c.wheel(SNOWBALL, 7 * L, bx, bz, 0.4, 0.12, 2.8, 0.5, 0, 1.1); quake(v, 0.2 * L, bx, bz); H.beat = ABILITIES.seize.n.tick[0]; H.x = bx; H.z = bz; }
    c.decals.push(D.FROSTRING, bx, c.y(bx, bz), bz, 1.1 + 0.35 * bs, 1.4, 0.3, FROST, 0.85 * L, 0.3, c.now, 0.4); if ((H.beat -= c.dt) < 0) { H.beat += ABILITIES.seize.n.tick[0]; const s = Math.floor(H.t * 2) % 2 ? 1 : -1; jaws(c, bx, by, bz, h.petDir + s * 0.5, 1.15, '#ffffff', BLUE, SEA, L); c.puff(SHARD, 4 * L, bx, by, bz, 3.4, 2.6, 0.1); c.sprites.emit(P.skirt, bx, c.y(bx, bz) + 0.1, bz, s * 1.6, 0.6, 0.4, 1, c.dust); act(c, 0.2, (k) => { for (const d of [1, -1]) line(c, (u) => { const a = h.petDir + d * (0.9 + u * 1.1) + k * s; AT.x = bx + Math.sin(a) * (0.9 * bs + 0.5); AT.z = bz + Math.cos(a) * (0.9 * bs + 0.5); AT.y = by + 0.2; }, 7, 0, 1, 0.06, HOT, 1 - k); }); }
    if (H.drag && len2(bx - H.x, bz - H.z) > 0.35) { c.decals.add(D.LINE, (bx + H.x) / 2, (bz + H.z) / 2, 0.55 * bs, c.dustDark, 1.3, { rot: Math.atan2(bx - H.x, bz - H.z), hz: 0.4, alpha: 0.7 }); c.sprites.emit(P.skirt, H.x, c.y(H.x, H.z) + 0.1, H.z, rnd(-0.7, 0.7), 0.5, rnd(-0.7, 0.7), 1, c.dust); H.x = bx; H.z = bz; }
  },
};
