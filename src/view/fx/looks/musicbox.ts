/**
 * The Bell Shrine: one sees the sound. Every stroke is a staff of light that runs out as far as it is heard, and where it meets a tower that keeps its time, a note jumps up.
 * The Battle Bell rings three times quickly, in gold; the Evensong is blue, and threads of moonlight go down to those who fall asleep. Awake it is quiet first, then there is one stroke, and for eight seconds gold winds up round every tower that heard it.
 */
import { BRANCH_LEVEL, EF, type Tower } from '@/sim/types';
import { wakeOf } from '@/content/towers';
import type { Ev, Look } from '../looks';
import { col, len2, rnd } from '../common';
import type { Core } from '../core';
import { D } from '../decals';
import { act, bodyOf, BODY, memo, quake } from '../dolls';
import { P } from '../recipes';
import { RB } from '../ribbons';
import { clamp01, h1, HOOP, out3, pop, room, standing } from '../towerkit';
import type { ViewCtx } from '../../types';

const GOLD = '#ffcc4a', DEEP = '#f0901e', PALE = '#fff4c8', MOON = '#9db4ff', MILK = '#e8eeff', DUSK = '#171848';
const SPEED = 15; // units a second: sound one can follow with the eye
const NOTE = { ...P.noteBrass, color: GOLD }, BLUE = { ...P.note, color: MOON };
/** they gain nothing from keeping time (sim/towers/musicbox.ts) */ const DEAF: ReadonlySet<string> = new Set(['pins', 'moneybox', 'musicbox', 'pylon', 'moonwell']);
/** towers in the race, until when, and when the great stroke came */
const mem = memo(() => ({ race: new Map<number, { from: number; until: number }>(), struck: new Map<number, number>(), beat: 0 }));
const belfry = (c: Core, t: Tower): number => c.y(t.x, t.z) + (t.level > BRANCH_LEVEL ? 4.6 : 1.5 + 0.35 * t.level);
function* hearers(v: ViewCtx, t: Tower, r: number): Generator<[Tower, number]> { for (const o of v.state.towers) { if (o.id === t.id || DEAF.has(o.type)) continue; const d = len2(o.x - t.x, o.z - t.z); if (d < r) yield [o, d]; } }

/** One stroke of the bell. */
function stroke(c: Core, t: Tower, r: number, night: boolean, k: number, delay = 0): void { const q = room(c, 0.5); c.decals.add(D.STAVES, t.x, t.z, r, col(night ? MOON : GOLD), 1.15, { alpha: (0.45 + 0.4 * q) * k, delay }); c.later(delay, () => { c.sprites.emit(HOOP, t.x, belfry(c, t), t.z, 0, 0, 0, 1.5 * k, col(night ? MILK : PALE)); c.sprites.emit(night ? BLUE : NOTE, t.x + rnd(-0.5, 0.5), belfry(c, t) + 0.4, t.z + 0.4, rnd(-1, 1), 1.3, 0.6, 1); }); }

/** Down from the bell to whoever goes to sleep: a thread that sinks, slowly. */
function lull(c: Core, v: ViewCtx, t: Tower): void {
  const y0 = belfry(c, t); let n = 0; for (const e of v.state.enemies) { if (n > 8) break; if (!(e.flags & EF.ASLEEP) || e.hp <= 0 || len2(e.x - t.x, e.z - t.z) > t.range + 0.5) continue; const i = n++, s = h1(e.id) * 6.28; bodyOf(c, v, e); const x = BODY.x, z = BODY.z, y = BODY.top + 0.2, w = BODY.s;
    act(c, 0.75, (k) => { const hd = out3(k * 1.5), tl = clamp01(k * 1.5 - 0.5); c.ribbons.begin(RB.STREAK, 0.1, col(i % 2 ? MOON : MILK), 1, 1); for (let j = 0; j <= 10; j++) { const u = tl + (hd - tl) * j / 10, a = u * 7 + s; c.ribbons.pt(t.x + (x - t.x) * u + Math.sin(a) * 0.3 * (1 - u), y0 + (y - y0) * u + 1.5 * Math.sin(u * Math.PI), t.z + (z - t.z) * u + Math.cos(a) * 0.3 * (1 - u), 1, 0.1 + 0.9 * j / 10); } });
    c.later(0.34, () => { c.decals.add(D.RIPPLE, x, z, 0.7 + 0.6 * w, col(MOON), 0.9, { p: 1 }); c.puff(P.firefly, 3, x, y, z, 0.6, 0.5, 0.25 * w, 1, col(MILK), col(MOON)); }); }
}
const pulse = (c: Core, e: Ev<'pulse'>, v: ViewCtx): void => {
  const t = standing(v, e.tower), M = mem(c); if (!t || c.now - (M.struck.get(t.id) ?? -9) < 0.4) return; const on = t.level >= BRANCH_LEVEL, a = on && t.branch === 'a', b = on && t.branch === 'b'; stroke(c, t, e.r, b, 1); if (a) { stroke(c, t, e.r * 0.72, false, 0.8, 0.16); stroke(c, t, e.r * 0.48, false, 0.7, 0.32); } if (b) c.later(0.05, () => lull(c, v, t));
  for (const [o, d] of hearers(v, t, e.r)) c.later(d / SPEED, () => { if (M.race.has(o.id)) return; c.sprites.emit(b ? BLUE : NOTE, o.x + rnd(-0.3, 0.3), c.y(o.x, o.z) + 2.4, o.z + 0.3, 0, 1.6, 0, 0.9); c.decals.add(D.RING, o.x, o.z, 1.5, col(b ? MOON : GOLD), 0.35, { p: 1, alpha: 0.75 }); });
};

/** gold that winds up round a tower that works as in a race */
function race(c: Core, o: Tower, t: number, left: number): void {
  const on = pop(t / 0.3, 0.3) * clamp01(left / 0.5), y = c.y(o.x, o.z), R = 1.25; for (let s = 0; s < 2; s++) { c.ribbons.begin(RB.STREAK, 0.12 * on, col(s ? DEEP : GOLD), 1, 1); const hd = ((t * 0.9 + s * 0.5 + o.id * 0.13) % 1); for (let j = 0; j <= 8; j++) { const u = hd - 0.3 * (1 - j / 8), q = Math.max(0, u), a = t * 9 + s * Math.PI - (1 - j / 8) * 2.2, fade = Math.sin(clamp01(hd) * Math.PI) ** 0.5; c.ribbons.pt(o.x + Math.sin(a) * R * (1 - 0.25 * q), y + 0.15 + 2.3 * q, o.z + Math.cos(a) * R * (1 - 0.25 * q), 1, (0.05 + 0.95 * j / 8) * fade); } }
  c.decals.push(D.RING, o.x, y, o.z, 1.7, 1.7, 0, col(GOLD), 0.55 * on, 0.72 + 0.06 * Math.sin(t * 12), t, h1(o.id), col(PALE), 1);
}
export const look: Look = {
  pulse,
  each: (c, v, x) => { const M = mem(c); if (M.beat === c.now || !M.race.size) return; M.beat = c.now; for (const [id, q] of M.race) { const o = standing(v, id); if (!o || c.now > q.until) { M.race.delete(id); continue; } if (c.now >= q.from && o.disabledT <= 0) race(c, o, c.now - q.from, q.until - c.now); } void x; },
  wake: (c, e, v) => { // it holds its breath, and so does everybody else; then the whole valley hears it
    const t = standing(v, e.id); if (!t) return; const M = mem(c), y = c.y(e.x, e.z), h = belfry(c, t), night = t.branch === 'b', A = night ? MOON : GOLD, n = 18, s0 = rnd(0, 6.28); c.overlay.tone(e.x, y, e.z, DUSK, 0.5, e.t, 5);
    act(c, e.t, (k) => { for (let i = 0; i < n; i++) { const a = s0 + i / n * 6.283, d = e.r * (1 - k * k) * (0.75 + 0.25 * h1(i)) + 0.8, l = 0.6 + 2.4 * k * (1 - k); c.ribbons.begin(RB.STREAK, 0.08, col(i % 3 ? A : PALE), clamp01(k * 5), 1); for (let j = 0; j <= 3; j++) { const q = d + l * (1 - j / 3), px = e.x + Math.sin(a) * q, pz = e.z + Math.cos(a) * q, up = clamp01(1 - q / e.r); c.ribbons.pt(px, c.y(px, pz) + 0.15 + (h - y) * up ** 3, pz, 1, 0.1 + 0.9 * j / 3); } } });
    c.later(e.t - 0.02, () => { M.struck.set(t.id, c.now); });
    c.later(e.t, () => {
      const r = e.r; c.decals.add(D.STAVES, e.x, e.z, r, col(A), 1.5, { alpha: 1 }); for (const [q, d, a] of [[1, 0, 1], [0.97, 0.16, 0.85], [0.94, 0.34, 0.65]] as const) c.decals.add(D.RING, e.x, e.z, r * q / 0.94, col(d ? A : PALE), r / SPEED, { p: 1, delay: d, alpha: a }); c.decals.add(D.BURST, e.x, e.z, r * 0.9, col(PALE), 0.5, { p: 1 });
      act(c, 1, (k) => { for (let i = 0; i < 4; i++) { const q = clamp01(k * 1.5 - i * 0.13); if (q <= 0 || q >= 1) continue; const R = 0.9 + (r * 0.62 - 0.9) * out3(q), hh = h + (i - 1.5) * 0.25; c.ribbons.begin(RB.STREAK, 0.2 * (1 - q) * (1 - 0.15 * i), col(i % 2 ? PALE : A), 1, 1); for (let j = 0; j <= 48; j++) { const a = j / 48 * 6.2832; c.ribbons.pt(e.x + Math.sin(a) * R, hh + 0.22 * Math.sin(a * 6 + k * 14) * (1 - q), e.z + Math.cos(a) * R, 1, 1); } } }); // the sound itself, a wave that stands in the air at the height of the bell
      c.sprites.emit({ ...P.rays, form: [20, 0.35, 0, 0] as const }, e.x, h, e.z, 0, 0, 0, 4.5, col(PALE)); c.wheel(night ? BLUE : NOTE, 9, e.x, e.z, 1.4, h - y, 5, 1.2, 1, 1.5); c.flash(e.x, h, e.z, A, 28, r + 5, 0.6); c.overlay.lines(e.x, h, e.z, PALE, 0.55, 0.3); quake(v, 0.5, e.x, e.z);
      const T = wakeOf('musicbox', t.branch).v.t; for (const [o, d] of hearers(v, t, r)) M.race.set(o.id, { from: c.now + d / SPEED, until: c.now + T }); let m = 0; for (const o of v.state.enemies) { const d = len2(o.x - e.x, o.z - e.z); if (o.hp <= 0 || d > r || m++ > 13) continue; c.later(d / SPEED, () => { if (o.hp > 0) { bodyOf(c, v, o); c.sprites.emit(P.star, BODY.x, BODY.top + 0.15, BODY.z, 0, 0, 0, 0.8, col(PALE), col(A)); } }); }
    });
  },
};
