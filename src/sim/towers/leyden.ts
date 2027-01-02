/**
 * The Thunder Spire (towers.md 6.6): lightning that jumps from one to the next; with one branch until it runs out of monsters, with the other all round at once, and the longer nobody has been near the harder. Awake, a thunderstorm.
 */
import { clamp } from '@/core/math';
import { TOWERS, wakeOf } from '@/content/towers';
import { memory } from '../memory';
import { TOP_LEVEL } from '../types';
import { Q, TICK, type Mob, type TowerX, type World } from '../world';
import { chain, pulse, type Bench } from './core';
import { pick } from './pick';
import type { ActSim, TowerSim } from './index';

const way = (i: 0 | 1): Readonly<Record<string, number>> => TOWERS.leyden.ways[i].v;
/** How far lightning jumps. What is left of it each time, and that every jump comes from the one it has just left, is in chain(). */
const JUMP = 4.8;
/** Ring of Thunder: so much harder when it is full, and the seconds of peace that takes. */
const FULL = { mul: 2.5, time: 5 };
/** When it last struck; and where the last bolt of the storm came down. */
const mem = memory(() => ({ shotT: -99, /** somebody has looked since and found nobody: a slow clock alone is no rest */ idle: false, x: 0, z: 0, met: false }));

/** What the Ring of Thunder has saved up, 0 to 1. Before it is awake that is what Tower.act shows, and there it also gets through a change of host; afterwards Tower.act is the clock of the storm. */
const saved = (x: TowerX): number => (x.t.level >= TOP_LEVEL ? x.store : x.t.act);
function save(x: TowerX, v: number): void { if (x.t.level >= TOP_LEVEL) x.store = v; else x.t.act = v; }

/** One bolt from here through up to n of them, each the nearest to the one before that nobody has struck yet. */
const bolt = (w: World, b: Bench, from: [number, number, number], m: Mob, n: number, dmg: number, seen: Mob[]): void => chain(w, b.by, b.by - 100, from, m, n, dmg, JUMP, b.ap, seen);
/** The ball: where on its road it is. */
const ball = memory(() => ({ s: 0 }));

/** So high over the spire hangs the cloud. */
const CLOUD = 3;
const act: ActSim = {
  warn: 0.3,
  ready: (w, x, b) => { const r = b.range * wakeOf('leyden', x.t.branch).v.far; return w.spot(x.t.x, x.t.z, r, Q.towers).length ? { x: x.t.x, z: x.t.z, x2: x.t.x, z2: x.t.z, r } : null; },
  // every other at the strongest, the others one after the other at whoever has come furthest and has not had one yet
  go: (w, x, b, g) => {
    const t = x.t, V = wakeOf('leyden', t.branch).v, had: Mob[] = [], M = mem(x); M.met = false; t.shotT = w.time;
    for (let i = 0; i < V.n; i++) w.after((i * V.over) / V.n, () => w.mute(() => {
      let m: Mob | null = null, bs = -1e9; for (const o of w.spot(t.x, t.z, g.r, Q.yours)) { const s = i % 2 === 0 ? o.e.hp + o.e.shield + (o.boss ? 1e7 : 0) : -w.remaining(o) - (had.includes(o) ? 1e5 : 0); if (s > bs) { bs = s; m = o; } } if (!m) return; had.push(m); const { x: mx, z: mz } = m.e; M.x = mx; M.z = mz; M.met = true;
      w.emit({ e: 'chain', pts: [[t.x, b.y + CLOUD, t.z], [mx, w.ground(mx, mz) + 0.1, mz]], tower: t.id }); w.blast(mx, mz, V.r, V.dmg * b.D, 'spark', b.by, { ap: V.through, flat: true });
    }));
  },
  sig: (w, x, b) => {
    const V = wakeOf('leyden', x.t.branch).v; w.after(V.over, () => {
      const M = mem(x); if (!M.met) return; let path = -1, s = 0, bd = 1e9; w.paths.forEach((p, i) => { const n = p.nearest(M.x, M.z); if (n.d < bd) { bd = n.d; path = i; s = n.s; } }); if (path < 0) return;
      const q = w.paths[path].at(s), Z = w.addZone('ball', q.x, q.z, V.wide, V.ball, b.by, { dps: V.sting * b.D, src: 'spark' }), z = Z.z; ball(Z).s = s; z.path = path; z.v = -V.pace; z.dir = Math.atan2(-q.tx, -q.tz);
    });
  },
};

export const sim: TowerSim = {
  step: (w, x, b) => {
    const t = x.t, st = x.st, M = mem(x), ring = t.branch === 'b', { range, D, by } = b; t.ramp = clamp(1 - x.cd / st.period, 0, 1); if (x.cd > 0) return; const list = b.list(), V2 = way(1);
    if (ring) {
      if (!list.length) { save(x, Math.min(1, saved(x) + (TICK * x.rate) / (b.way & 2 ? V2.full : FULL.time))); return; }
      const hard = 1 + (FULL.mul - 1) * saved(x); save(x, 0); x.cd = st.period; M.shotT = w.time; pulse(w, x, range); w.addZone('static', t.x, t.z, range, 0.6, by);
      w.blow(x, (k) => {
        const all = [...w.query(t.x, t.z, range, Q.yours)], dmg = st.dmg * hard * D * k; for (const m of all) { w.stun(m, st.stun, 'stun'); w.damage(m, dmg, 'spark', by, b.ap); }
        // Forked: from the two who stand furthest out it goes on to somebody outside the ring
        if (b.way & 1) { const F = way(0), far = [...all].sort((p, q) => w.dist2(q, t.x, t.z) - w.dist2(p, t.x, t.z) || p.e.id - q.e.id), seen = [...all]; let n = F.first; for (const m of far) { if (n <= 0) break; let o: Mob | null = null, bd = 1e9; for (const q of w.query(m.e.x, m.e.z, JUMP, Q.yours)) { if (seen.includes(q)) continue; const d = (q.e.x - m.e.x) ** 2 + (q.e.z - m.e.z) ** 2; if (d < bd) { bd = d; o = q; } } if (o) { n--; bolt(w, b, [m.e.x, m.y, m.e.z], o, 1, dmg * F.out, seen); } } }
      }); return;
    }
    if (!list.length) { M.idle = true; x.cd = 0.1; return; } const m = pick(w, x, list); if (!m) return; x.cd = st.period; const hard = b.way & 2 && M.idle && w.time - M.shotT >= V2.rest ? V2.x : 1; M.idle = false; M.shotT = w.time; t.shotT = w.time; t.targetId = m.e.id;
    w.blow(x, (k) => {
      const dmg = st.dmg * b.on(m) * hard * k, n = st.count - (b.way === 1 ? TOWERS.leyden.ways[0].less?.fewer ?? 0 : 0), from: [number, number, number] = [t.x, b.y, t.z], m2 = b.way & 1 && n > 1 ? pick(w, x, list.filter((o) => o !== m && !o.dead)) : null, seen = m2 ? [m, m2] : [m];
      bolt(w, b, from, m, m2 ? Math.ceil(n / 2) : n, dmg, seen); if (m2) bolt(w, b, from, m2, Math.floor(n / 2), st.dmg * b.on(m2) * hard * k, seen);
    });
  },
  fresh: (_w, x) => { const M = mem(x); M.shotT = -99; M.idle = true; x.store = 0; if (x.t.level < TOP_LEVEL) x.t.act = 0; },
  act,
  // the ball rolls along the road from where the last bolt fell, and stings whoever it touches, high or low
  zones: { ball: { beat: 0.5, step: (w, x, dt) => { const z = x.z, P = w.paths[z.path], B = ball(x); if (!P) return; B.s = Math.max(P.gate, B.s + z.v * dt); const q = P.at(B.s); z.x = q.x; z.z = q.z; z.dir = Math.atan2(-q.tx, -q.tz); if (B.s <= P.gate) z.dur = Math.min(z.dur, z.t + dt); }, hit: (w, x, m) => w.damage(m, x.dps, 'spark', x.by) } },
};
