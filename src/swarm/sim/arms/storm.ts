/** What fills the picture: Leyden jar and cuckoo clock. */
import type { Arm, ArmStats, FoeX, HeroX, SwarmWorld } from '../api';
import { SEEN } from '../api';
import { blow, boom, fire, memory, ready, seen, used } from './common';

// ---------- lightning ----------
const had: number[] = []; const fresh = (m: FoeX): boolean => had.includes(m.f.id);
/** Jumps on from its first pest; each jump to the nearest one it has not touched. */
export function bolt(w: SwarmWorld, me: HeroX, src: 'leyden' | 'relic', x0: number, z0: number, first: FoeX, jumps: number, reach: number, s: { dmg: number; crit: number; critMul: number; knock: number }, fade = 1, stun = 0, evolved = false): void {
  const q = blow(me, src, s, undefined, false), pts: [number, number][] = [[x0, z0]]; had.length = 0; let m: FoeX | null = first, d = s.dmg;
  for (let k = 0; m && k <= jumps; k++) { const x: number = m.f.x, z: number = m.f.z; pts.push([x, z]); had.push(m.f.id); const n: FoeX | null = k < jumps ? w.nearest(x, z, reach, fresh) : null; if (!w.hurt(m, d, q) && stun > 0) w.ail(m, 'stun', stun); d *= fade; m = n; }
  w.emit({ e: 'chain', by: me.slot, pts, evolved, src });
}
function strike(w: SwarmWorld, me: HeroX, s: ArmStats, m: FoeX): void { const sky = s.v.sky > 0; if (sky) boom(w, me.slot, 'leyden', m.f.x, m.f.z, 1.2, true); bolt(w, me, 'leyden', sky ? m.f.x : me.h.x, sky ? m.f.z : me.h.z, m, s.bounce, s.area, s, Math.min(1, s.v.fade), s.v.stun, sky); }
export const leyden: Arm = {
  tick(w, me, o, s, dt) {
    if (!ready(o, dt)) return; const h = me.h, reach = s.v.reach * (s.v.sky > 0 ? s.v.sky : 1); let m = w.nearest(h.x, h.z, reach); if (!m) return; used(o, s.cd); fire(w, me, o, Math.atan2(m.f.x - h.x, m.f.z - h.z));
    for (let i = 0; i < s.amount; i++) { if (i || s.v.sky > 0) { const l = seen(w, h.x, h.z, reach); if (!l.length) break; m = l[w.rng.int(0, l.length - 1)]; } strike(w, me, s, m!);
      if (s.v.twin > 0 && w.rng.chance(s.v.twin * me.h.stats.luck)) w.after(0.14 + i * 0.05, () => { const l = seen(w, h.x, h.z, reach); if (l.length) strike(w, me, s, l[w.rng.int(0, l.length - 1)]); }); }
  },
};

// ---------- the clock ----------
const clock = memory(() => ({ left: 0, t: 0, still: 0 }));
function toll(w: SwarmWorld, me: HeroX, dmg: number, s: ArmStats, stun: number, freeze: number): void {
  const h = me.h, q = blow(me, 'cuckoo', s); for (const m of w.query(h.x, h.z, 25)) { if (Math.abs(m.f.x - h.x) > SEEN.hx || Math.abs(m.f.z - h.z) > SEEN.hz) continue; if (freeze > 0) { w.ail(m, 'freeze', freeze); continue; } if (!w.hurt(m, dmg, q) && stun > 0) w.ail(m, 'stun', stun); }
}
export const cuckoo: Arm = {
  tick(w, me, o, s, dt) {
    const m = clock(o); if (m.still > 0 && (m.still -= dt) <= 0) { fire(w, me, o, 0, 26, 0, 9); toll(w, me, s.dmg * 3, s, 0, 0); }
    if (m.left > 0 && (m.t -= dt) <= 0) { m.left--; m.t = 0.5; const last = m.left === 0; fire(w, me, o, 0, 26, 0, s.amount - m.left); if (last && s.v.still > 0) { toll(w, me, 0, s, 0, s.v.still); m.still = 0.9; } else toll(w, me, s.dmg, s, s.v.stun, 0); }
    if (ready(o, dt) && w.nearest(me.h.x, me.h.z, 16)) { used(o, s.cd); m.left = s.amount; m.t = 0.01; }
  },
};
