/**
 * The Stone-thrower (towers.md 6.2): a stone in a high arc to where they stand thickest, and only on the ground. With one branch it breaks up on the way down, and the pieces break too; with the other it is a boulder. Awake, a mountain.
 * A stone counts from where it lands: behind a door it is past it.
 */
import { TOWERS, wakeOf } from '@/content/towers';
import { lerpAngle, wrapAngle } from '@/core/math';
import { memory } from '../memory';
import { Q, type Mob, type Shot, type TowerX, type World } from '../world';
import type { ShotSim } from '../shots';
import type { Bench } from './core';
import { thickest } from './pick';
import type { ActSim, TowerSim } from './index';

const way = (i: 0 | 1): Readonly<Record<string, number>> => TOWERS.thimble.ways[i].v;
/** The pieces of a stone that has broken: share of its damage, how wide, how far off they land. */
const PIECE = { dmg: 0.42, r: 1.5, near: 1.3, far: 2.7, ap: 2 };

/** Where a stone does most good: crowds first, of those with most health, and whoever is furthest along. away: not within `apart` of that one. */
function crowd(w: World, x: TowerX, list: readonly Mob[], away: Mob | null = null, apart = 0): Mob | null {
  const st = x.st, r2 = st.radius * st.radius, lim = Math.min(list.length, 40); let m: Mob | null = null, bs = 0;
  for (let i = 0; i < lim; i++) { const a = list[i], pa = a.e.x, pz = a.e.z; if (w.isAir(a) || a.seat) continue; if (away && (pa - away.e.x) ** 2 + (pz - away.e.z) ** 2 < apart * apart) continue; let n = 1; for (let j = 0; j < lim; j++) if (j !== i && (list[j].e.x - pa) ** 2 + (list[j].e.z - pz) ** 2 < r2 && !w.isAir(list[j])) n += Math.min(1, 0.4 + list[j].e.hp / (st.dmg * 2)); const v = n + (a.boss ? 2 : 0) + a.e.s / a.path.length + (a.mode === 'lamp' ? 2 : 0); if (v > bs) { bs = v; m = a; } }
  return m;
}

/** Keeps Rolling: along which road, from where on it, at what lane, and what it does to those it meets. */
const roll = memory(() => ({ path: -1, s: 0, lane: 0, dmg: 0, pace: 0 }));
/** The stone goes on along the nearest road, toward the gate, as far as the road lies under it. */
function rolls(w: World, b: Bench, sh: Shot, dmg: number): void {
  const V = way(1); let path = -1, s = 0, bd = 1e9; w.paths.forEach((p, i) => { const n = p.nearest(sh.tx, sh.tz); if (n.d < p.width * 0.5 + 1 && n.d < bd) { bd = n.d; path = i; s = n.s; } }); if (path < 0) return;
  const q = w.paths[path].at(s), lane = (sh.tz - q.z) * q.tx - (sh.tx - q.x) * q.tz, o = w.fire(sh.p.kind, b.by, sh.tx, w.ground(sh.tx, sh.tz) + 0.45, sh.tz, null, V.pace, dmg, 'blast', { dir: Math.atan2(-q.tx, -q.tz), reach: V.roll, ap: sh.ap, pierce: 99, w: V.half, quiet: true }); o.ttl = V.roll / V.pace; const R = roll(o); R.path = path; R.s = s; R.lane = lane; R.dmg = dmg; R.pace = V.pace;
}
const rolling: ShotSim = {
  step: (w, s, dt) => { const R = roll(s), p = s.p; if (R.path < 0) return false; const P = w.paths[R.path]; R.s = Math.max(P.gate, R.s - R.pace * dt); const q = P.at(R.s, R.lane); p.vx = (q.x - p.x) / dt; p.vz = (q.z - p.z) / dt; p.vy = 0; p.x = q.x; p.z = q.z; p.y = w.ground(q.x, q.z) + 0.45; return true; },
  hit: (w, s, m, dmg) => { const R = roll(s); if (R.path < 0) w.damage(m, dmg, s.src, s.p.owner, s.ap, s.p.crit); else if (!w.isAir(m)) w.from(s.p.px, s.p.pz, () => w.damage(m, R.dmg, s.src, s.p.owner, s.ap)); },
};

const act: ActSim = {
  warn: 1.2,   // so long its shadow grows
  ready: (w, x, b) => { const V = wakeOf('thimble', x.t.branch).v, m = thickest(w, x, w.spot(x.t.x, x.t.z, b.range * V.far, Q.towers), V.r, false); if (!m) return null; const p = w.predict(m, act.warn); return { x: p.x, z: p.z, x2: p.x, z2: p.z, r: V.r, m }; },
  go: (w, x, b, g) => { const V = wakeOf('thimble', x.t.branch).v; x.t.shotT = w.time; w.blast(g.x, g.z, V.r, V.dmg * b.D, 'blast', b.by, { ap: V.ap, stun: V.stun, knock: V.knock, ground: true }); },
  sig: (w, x, b, g) => { const V = wakeOf('thimble', x.t.branch).v; w.addZone('sticky', g.x, g.z, V.r, V.lasts, b.by, { slow: V.slow }); },
};

export const sim: TowerSim = {
  step: (w, x, b) => {
    if (x.cd > 0.2 && x.tick % 4) return; const t = x.t, st = x.st, { D, by } = b, list = b.list(), big = t.branch === 'b', m = crowd(w, x, list); t.targetId = m ? m.e.id : 0; if (!m) return;
    const fly = (o: Mob): number => (big ? 1.15 : 0.75) + Math.hypot(o.e.x - t.x, o.e.z - t.z) * 0.022, p = w.predict(m, fly(m)); t.aim = wrapAngle(lerpAngle(t.aim, Math.atan2(p.x - t.x, p.z - t.z), 0.3)); t.pitch += (1 - t.pitch) * 0.2; if (x.cd > 0) return;
    const two = (b.way & 1) > 0, V = way(0), m2 = two ? crowd(w, x, list, m, V.apart) ?? m : null, sx = t.x + Math.sin(t.aim) * b.out, sz = t.z + Math.cos(t.aim) * b.out; x.cd = st.period; t.shotT = w.time;
    w.blow(x, (k) => {
      const dmg = st.dmg * D * k * (two ? V.p / 100 : 1), on = (b.way & 2) > 0;
      const land = (sh: Shot): void => {
        for (let i = 0; i < st.count; i++) { const a = (i / st.count) * 6.283 + w.rng.range(0, 0.6), R = w.rng.range(PIECE.near, PIECE.far), bx = sh.tx + Math.sin(a) * R, bz = sh.tz + Math.cos(a) * R; w.lob('bead', by, sh.tx, w.ground(sh.tx, sh.tz) + 0.4, sh.tz, bx, bz, w.rng.range(0.38, 0.55), dmg * PIECE.dmg, PIECE.r, 'blast', { ap: Math.max(PIECE.ap, b.ap), quiet: true }); }
        if (on) rolls(w, b, sh, dmg * way(1).mul);
      };
      const toss = (o: Mob, quiet: boolean): void => { const tt = fly(o), q = w.predict(o, tt); w.lob(big ? 'iron' : 'button', by, sx, b.y, sz, q.x, q.z, tt, dmg, st.radius, 'blast', { ap: b.ap, stun: st.stun, tower: x, quiet, onLand: st.count > 1 || on ? land : null }); };
      toss(m, false); if (m2) toss(m2, true);
    });
  },
  act, shots: { button: rolling, iron: rolling },
  // broken ground: whoever walks there walks slowly. The vines of the Bramble Wall look the same, and see to it themselves
  zones: { sticky: { flat: true, step: (w, x) => { if (x.slow < 1) for (const m of w.query(x.z.x, x.z.z, x.z.r, Q.zones)) if (!w.isAir(m)) m.aura = Math.min(m.aura, x.slow); } } },
};
