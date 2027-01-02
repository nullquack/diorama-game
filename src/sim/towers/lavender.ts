/**
 * The Witch's Cauldron (towers.md 6.7): smoke that poisons whoever walks through it, whatever they wear; bottles that burst in the air as well; or fumes that make them forget which way they were going. Awake it boils over, out along the road.
 * Smoke marks each half second for as long as one stands in it; what stays in the body afterwards does not.
 */
import { TOWERS, wakeOf } from '@/content/towers';
import { touch } from '../elements';
import { memory } from '../memory';
import { EF } from '../types';
import { Q, type Mob, type World, type ZoneX } from '../world';
import type { ZoneSim } from '../zones';
import { front, pick } from './pick';
import type { ActSim, TowerSim } from './index';

const way = (i: 0 | 1): Readonly<Record<string, number>> => TOWERS.lavender.ways[i].v;
/** How long a cloud hangs, how long poison stays in whoever has left it, and in whoever was hit by a bottle. */
const CLOUD = { lasts: 4.2, stays: 1.6, bottle: 3, mark: 0.5 };
/** What ran out of the kettle this time; sig = and whoever falls in it leaves a cloud: how wide, how long, so much a second, so many at a time. */
interface Brew { sig: { r: number; lasts: number; dps: number; cap: number } | null }
const mem = memory(() => ({ brew: null as Brew | null }));
/** On a cloud: when it marks again and whether it does in this beat; the brew it is part of, and who stood in it at the last beat. On a monster: whether it has left its own already. */
const fume = memory(() => ({ next: 0, mark: false, brew: null as Brew | null, inside: [] as Mob[] })), left = memory(() => ({ done: false }));

/** Somebody who stood in the brew a moment ago has fallen. */
function leave(w: World, x: ZoneX): void {
  const F = fume(x), B = F.brew; if (!B?.sig) return; for (const m of F.inside) { if (!m.dead || left(m).done) continue; left(m).done = true; const S = B.sig; let n = 0; for (const o of w.zones) if (o.by === x.by && fume(o).brew === OWN) n++; if (n < S.cap) fume(w.addZone('smoke', m.e.x, m.e.z, S.r, S.lasts, x.by, { dps: S.dps, src: 'smoke' })).brew = OWN; }
}
/** Of the clouds that the fallen have left. */
const OWN: Brew = { sig: null };
const steps: Pick<ZoneSim, 'beat' | 'step' | 'end'> = {
  beat: 0.2, step: (w, x) => { const F = fume(x); if (F.brew) leave(w, x); if (x.tick > 0) return; F.inside.length = 0; F.mark = x.z.t >= F.next - 1e-6; if (F.mark) F.next = x.z.t + CLOUD.mark; }, end: (w, x) => { if (fume(x).brew) leave(w, x); },
};
function breathe(w: World, x: ZoneX, m: Mob): void { const F = fume(x); w.poison(m, x.dps, CLOUD.stays, x.by); if (F.mark) touch(w, m, x.by); if (x.slow < 1) w.slow(m, x.slow, 0.4); if (F.brew?.sig) F.inside.push(m); }

const act: ActSim = {
  warn: 0.4,
  // somebody on that piece of road, or over it
  ready: (w, x) => {
    const V = wakeOf('lavender', x.t.branch).v, F = front(w, x), half = V.road / 2; if (!F) return null; const P = w.paths[F.path], R2 = (half + V.r) ** 2;
    if (!w.mobs.some((m) => { if (m.dead || w.safe(m) || m.burrow > 0 || m.e.flags & EF.HIDDEN) return false; if (!m.air && m.mode === 'road') return m.path === P && Math.abs(m.e.s - F.s) < half + V.r; if ((m.e.x - F.x) ** 2 + (m.e.z - F.z) ** 2 > R2) return false; const n = P.nearest(m.e.x, m.e.z); return n.d < V.r + m.r && Math.abs(n.s - F.s) < half + V.r; })) return null;
    const a = P.at(Math.max(P.gate, F.s - half)), ax = a.x, az = a.z, z = P.at(Math.min(P.length, F.s + half)); return { x: ax, z: az, x2: z.x, z2: z.z, r: V.r };
  },
  go: (w, x, b) => {
    const V = wakeOf('lavender', x.t.branch).v, F = front(w, x); if (!F) return; const P = w.paths[F.path], B: Brew = { sig: null }; mem(x).brew = B; x.t.shotT = w.time;
    for (let i = 0; i < V.n; i++) { const d = (i - (V.n - 1) / 2) * (V.road / V.n), s = F.s + d; if (s < P.gate || s > P.length) continue; w.after(Math.abs(d) / V.pace, () => { const q = P.at(s); fume(w.addZone('smoke', q.x, q.z, V.r, V.lasts, b.by, { dps: V.dps * b.D, slow: V.slow, src: 'smoke' })).brew = B; }); }
  },
  sig: (_w, x, b) => { const V = wakeOf('lavender', x.t.branch).v, B = mem(x).brew; if (B) B.sig = { r: V.small, lasts: V.leaves, dps: x.st.dps * V.half * b.D, cap: V.cap }; },
};

export const sim: TowerSim = {
  step: (w, x, b) => {
    if (x.cd > 0) return; const t = x.t, st = x.st, t0 = w.time, { D, by } = b, list = b.list(), longer = b.way & 2 ? way(1).longer : 0;
    if (t.branch === 'a') {
      const m = pick(w, x, list, (q) => (w.isAir(q) ? 40 : 0) - w.remaining(q) * 0.3 + (q.boss ? 10 : 0)); if (!m) { x.cd = 0.15; return; } x.cd = st.period; t.shotT = t0; t.targetId = m.e.id; const d = Math.hypot(m.e.x - t.x, m.e.z - t.z), tt = 0.45 + d * 0.035, p = w.predict(m, tt); t.aim = Math.atan2(p.x - t.x, p.z - t.z);
      w.blow(x, (k) => { const dps = st.dps * D * k, rest = CLOUD.bottle + longer; w.lob('mothball', by, t.x + Math.sin(t.aim) * b.out, b.y, t.z + Math.cos(t.aim) * b.out, p.x, p.z, tt, st.dmg * D * k, st.radius, 'blast', { ty: w.ground(p.x, p.z) + m.e.alt + m.h * 0.4, airMul: 1 + st.bonus, ap: b.ap, poison: dps, tower: x, onLand: longer ? (s) => { for (const o of w.query(s.tx, s.tz, s.r, Q.yours)) w.poison(o, dps, rest, by); } : null }); }); return;
    }
    const m = pick(w, x, list, (q) => -w.remaining(q) * 0.4 - (q.poisonT > t0 + 1 ? 30 : 0) + (q.boss ? 6 : 0) + Math.min(12, q.e.hp / (st.dps * 6)) + (q.seat ? -20 : 0)); if (!m) { x.cd = 0.15; return; } x.cd = st.period; t.shotT = t0; t.targetId = m.e.id; const p = w.predict(m, 0.9);
    w.blow(x, (k) => w.addZone(t.branch === 'b' ? 'drowsy' : 'smoke', p.x, p.z, st.radius, CLOUD.lasts + longer, by, { dps: st.dps * D * k, src: 'smoke', mul: st.stun })); w.emit({ e: 'pulse', tower: t.id, type: t.type, x: p.x, z: p.z, r: st.radius });
  },
  fresh: (_w, x) => { mem(x).brew = null; },
  act,
  zones: {
    smoke: { ...steps, hit: breathe },
    drowsy: { ...steps, hit: (w, x, m) => { breathe(w, x, m); m.expose += 0.2; if (m.boss) w.slow(m, 0.6, 0.5); else if (m.expose > 0.7 && w.confuse(m, x.mul)) m.expose = 0; } },
  },
};
