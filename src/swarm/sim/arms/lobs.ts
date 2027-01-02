/** What comes down from above: thimble mortar and flatiron. */
import type { Arm, FoeX, HeroX, ArmStats, SwarmWorld } from '../api';
import type { Area, OwnedWeapon, Shot } from '../../types';
import { TAU, blast, blow, few, fire, makeRoom, memory, ready, solo, thick, toward, used } from './common';

// ---------- mortar ----------
export const mortar: Arm = {
  tick(w, me, o, s, dt) {
    if (!ready(o, dt)) return; const h = me.h, l = thick(w, h.x, h.z, s.v.reach, s.area, s.amount); if (!l.length) return; used(o, s.cd); fire(w, me, o, toward(h.x, h.z, l[0].x, l[0].z));
    for (let i = 0; i < s.amount; i++) {
      const p = l[i % l.length], a = i * 2.1, off = i < l.length ? 0 : s.area * 1.2, x = p.x + Math.sin(a) * off, z = p.z + Math.cos(a) * off, d = Math.hypot(x - h.x, z - h.z), life = 0.75 + i * 0.09, stun = s.v.stun;
      w.shoot({ kind: 'shell', owner: me.slot, src: 'mortar', x: h.x, z: h.z, h: 1, dir: toward(h.x, h.z, x, z), speed: d / life, r: 0.4, life, dmg: 0, lob: true, evolved: o.evolved, onEnd: (X, Z) => {
        blast(w, X, Z, s.area, s.dmg, blow(me, 'mortar', s), o.evolved, stun > 0 ? (m) => w.ail(m, 'stun', stun) : undefined);
        const n = s.v.beads > 0 ? few(w, s.v.beads, 2) : 0, b = blow(me, 'mortar', { crit: s.crit, critMul: s.critMul, knock: 0 }), a0 = w.rng.range(0, TAU);
        for (let k = 0; k < n; k++) { const t = 0.32 + k * 0.05, R = s.area * w.rng.range(1, 1.7); w.shoot({ kind: 'bead', owner: me.slot, src: 'mortar', x: X, z: Z, h: 0.4, dir: a0 + k / n * TAU, speed: R / t, r: 0.25, life: t, dmg: 0, lob: true, evolved: true, onEnd: (bx, bz) => { blast(w, bx, bz, s.area * 0.62, s.dmg * 0.6 * (s.v.beads / n), b, true); } }); }
      } });
    }
  },
};

// ---------- iron: the toughest first ----------
/** `air`: the irons on their way down, those that go on to the next one with them; `owed`: irons that found no room and go into the blows of the next ones */
const aim = memory(() => ({ ids: [] as number[], steam: [] as Area[], air: [] as Shot[], owed: 0 }));
function toughest(w: SwarmWorld, x: number, z: number, reach: number, not: number[]): FoeX | null { let b: FoeX | null = null; for (const m of w.query(x, z, reach)) if (!m.hid && (!b || m.f.hp > b.f.hp) && !not.includes(m.f.id)) b = m; return b; }
function drop(w: SwarmWorld, me: HeroX, o: OwnedWeapon, s: ArmStats, t: FoeX, left: number, wait: number, worth: number): void {
  const life = 0.5 + wait; let at: FoeX | null = t;
  aim(o).air.push(w.shoot({ kind: 'iron', owner: me.slot, src: 'iron', x: t.f.x, z: t.f.z, h: 9, dir: 0, speed: 0, r: Math.min(1.2, s.area * 0.6), life, dmg: 0, lob: true, evolved: o.evolved, step: (q) => { if (at && !at.dead && w.state.time - q.bornT < life * 0.6) { q.x = at.f.x; q.z = at.f.z; } else at = null; }, onEnd: (x, z) => {
    const n = blast(w, x, z, s.area, s.dmg * worth, blow(me, 'iron', s), o.evolved, (m) => w.ail(m, 'stun', s.v.stun));
    if (s.v.steam > 0 && left === s.v.again) { const l = aim(o).steam; makeRoom(w, l, solo(w, 4, 3)); l.push(w.area({ kind: 'fire', v: 1, owner: me.slot, src: 'iron', x, z, r: s.area * 0.9, dur: s.v.steam, dmg: s.dmg * worth * 0.07, beat: 0.4 })); }
    // washday: it goes on to the next one, as long as there is something to flatten
    if (n > 0 && left > 0) { const q = toughest(w, x, z, 7, [t.f.id]); if (q) drop(w, me, o, s, q, left - 1, -0.18, worth); }
  } }));
}
export const iron: Arm = {
  tick(w, me, o, s, dt) {
    if (!ready(o, dt)) return; const h = me.h, m = aim(o); m.ids.length = 0; const now = w.state.time;
    let k = 0; for (const q of m.air) if (q.life > 0 && now - q.bornT < q.life) m.air[k++] = q; m.air.length = k;
    const n = Math.min(solo(w, 4, 3), s.amount, solo(w, 8, 6) - k); if (n <= 0) { used(o, s.cd); m.owed = Math.min(m.owed + s.amount, s.amount * 2); return; }
    const worth = (s.amount + m.owed) / n; for (let i = 0; i < n; i++) { const t = toughest(w, h.x, h.z, s.v.reach, m.ids) ?? (m.ids.length ? toughest(w, h.x, h.z, s.v.reach, []) : null); if (!t) break; if (!i) { used(o, s.cd); m.owed = 0; fire(w, me, o, toward(h.x, h.z, t.f.x, t.f.z)); } m.ids.push(t.f.id); drop(w, me, o, s, t, s.v.again, i * 0.12, worth); }
  },
  deal(_w, _me, _o, s, m, dmg, h) { return h.src === 'iron' && s.v.big > 0 && (m.elite || m.boss) ? dmg * (1 + s.v.big) : dmg; },
};
