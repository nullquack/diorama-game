/**
 * The Pixie Tree: small lights that each know where they are going. Green gold, a white heart, and a tail bent like a ribbon that somebody has let go of: no other shot turns like this one.
 * Few and large with one branch: each is thin, long and sharp and goes through armour. Many and small with the other. In the great act forty of them leave the crown at once.
 */
import { inGold } from '@/content/towers';
import type { Tower } from '@/sim/types';
import type { Look } from '../looks';
import { col, len3, rnd } from '../common';
import { D } from '../decals';
import { act, memo } from '../dolls';
import { P, PLAYER } from '../recipes';
import { RB } from '../ribbons';
import { Flock, HOOP, room, some, standing } from '../towerkit';
import type { ViewCtx } from '../../types';

const LEAF = '#6fe05a', GOLD = '#ffe45c', PALE = '#f4ffc0', DEEP = '#157a3e', LIME = '#c8ff6a', WHITE = col('#ffffff');
const DUST = { ...P.firefly, life: [0.3, 0.6] as const, size: [0.07, 0.12] as const, color: PALE, color2: LEAF }, PETAL = { ...P.petal, color: '#ffe6fb', color2: '#9be86a' }, HIT = { ...P.star, color: '#ffffff', color2: LEAF, form: [4, 0.24, 0.4, 0.05] as const, life: [0.15, 0.19] as const };
const mem = memo(() => ({ few: new Flock(7, 0.022), /** until when a tree has everybody out: then they are larger, and the heart of each is gold */ out: new Map<number, number>() }));
/** what kind this tower lets go: how long, how broad, in which colours */
const kind = (t: Tower | undefined): { w: number; s: number; n: number; c1: string; c2: string } => (t?.branch === 'a' ? { w: 0.075, s: 1.3, n: 7, c1: GOLD, c2: '#ffe45c' } : t?.branch === 'b' ? { w: 0.045, s: 0.78, n: 5, c1: PALE, c2: LIME } : { w: 0.06, s: 1, n: 6, c1: PALE, c2: LIME });
const owner = (v: ViewCtx, t: Tower | undefined): string | null => (t && inGold(t.craft) && t.by >= 0 ? PLAYER[(v.state.heroes[t.by]?.color ?? 0) % 4] : null);

export const look: Look = {
  shots: {
    pixie: (c, p, t, v) => {
      const w = standing(v, p.owner - 100), K = kind(w), M = mem(c).few, all = !!w && (mem(c).out.get(w.id) ?? 0) > c.now, big = all ? 1.55 : 1, f = M.see(c, p, t), crowd = v.state.projectiles.length > 48, wave = (w?.branch === 'a' ? 0.05 : 0.2) * Math.sin(t.age * 27 + t.seed * 9), l = len3(t.vx, t.vy, t.vz) || 1, x = t.x + t.vz / l * wave, y = t.y + 0.12 * Math.sin(t.age * 31 + t.seed * 5), z = t.z - t.vx / l * wave; f.x = x; f.y = y; f.z = z;
      if (!crowd) M.draw(c, f, K.w * 1.9 * big, col(DEEP), 0, 0.7, K.n); M.draw(c, f, K.w * big, col(all ? GOLD : K.c2), 1, 1, K.n + (all ? 2 : 0));
      const own = owner(v, w), s = K.s * big * (0.9 + 0.12 * Math.sin(c.now * 24 + t.seed * 20)); // the light itself: a drop, white at the front
      c.ribbons.begin(RB.STREAK, 0.17 * s, col(K.c1), 1, 1); const long = w?.branch === 'a' ? 0.72 : 0.34; c.ribbons.pt(x - t.vx / l * long, y - t.vy / l * long, z - t.vz / l * long, 1, 0.1); c.ribbons.pt(x, y, z, 1, 1); c.ribbons.pt(x + t.vx / l * 0.16 * s, y + t.vy / l * 0.16 * s, z + t.vz / l * 0.16 * s, 1, 0.3);
      if (own) { c.ribbons.begin(RB.STREAK, 0.07 * s, col(own), 1, 0); c.ribbons.pt(x - t.vx / l * 0.12, y, z - t.vz / l * 0.12, 1, 1); c.ribbons.pt(x + t.vx / l * 0.1, y, z + t.vz / l * 0.1, 1, 1); } if (!crowd) for (let i = some(c, 5); i > 0; i--) c.sprites.emit(DUST, x, y, z, rnd(-0.3, 0.3), -0.2, rnd(-0.3, 0.3), 1);
    },
  },
  each: (c, v) => mem(c).few.gone(c, (f) => { const w = standing(v, f.owner - 100), K = kind(w), q = room(c, 0.35); c.sprites.emit(HIT, f.x, f.y, f.z, f.vx, f.vy, f.vz, K.s * (0.55 + 0.45 * q)); c.puff(DUST, (w?.branch === 'a' ? 4 : 2) * q, f.x, f.y, f.z, 2, 1.4, 0.05, 1.3, col(K.c1)); }),
  wake: (c, e, v) => { // the whole tree holds its breath, and lets go
    const { x, z } = e, y = c.y(x, z); mem(c).out.set(e.id, c.now + e.t + 4); act(c, e.t, () => { for (let i = some(c, 44); i > 0; i--) { const a = rnd(0, 6.28), d = rnd(1.4, 2.6); c.sprites.emit(P.firefly, x + Math.sin(a) * d, y + rnd(0.1, 1.2), z + Math.cos(a) * d, -Math.sin(a) * 2.6, 3.4, -Math.cos(a) * 2.6, 1.6, col(PALE), col(LEAF)); } });
    c.later(e.t, () => { c.flash(x, y + 3, z, LEAF, 18, 10, 0.5); c.decals.add(D.RING, x, z, 3.6, col(LEAF), 0.5, { p: 1 }); c.decals.add(D.BURST, x, z, 4.4, col(PALE), 0.45, { p: 1 }); c.sprites.emit(HOOP, x, y + 3.1, z, 0, 0, 0, 4.6, WHITE, col(LEAF)); c.wheel(PETAL, 16, x, z, 1, 3, 4, 1.6, 3, 1.6); });
    const own = owner(v, standing(v, e.id)); for (let k = 0; k < 5; k++) c.later(e.t + k * 0.45, () => { c.sprites.emit(HOOP, x, y + 3.1, z, 0, 1, 0, 2.6, col(PALE), col(own ?? GOLD)); c.puff(PETAL, 3, x, y + 3.2, z, 3, 2, 0.8, 1.3); });
  },
};
