/** The Lamp: the only thing that can be lost, and something to improve. Its light dazzles, then burns, and the last step gives it a second life. */
import { EMBER, JAWS, LAMP_FLARE, LAMP_REACH, LAMP_STEPS } from '@/content/lamp';
import { bite } from './bless';
import { Q, type Mob, type World } from './world';

/** Bigger wicks burn with the size of the pests, so that the light stays worth its price. */
export const lampBurn = (w: World): number => { const st = LAMP_STEPS[w.state.lamp.level - 1]; return st ? st.burn * Math.pow(w.hpMul, 0.9) : 0; };
export function lampReach(w: World): number { const q = w.nav.snap(w.lampX, w.lampZ); return Math.max(LAMP_REACH, Math.hypot(q.x - w.lampX, q.z - w.lampZ) + 1.8); }

/** `m`: whoever bites; missing = nobody in particular. */
export function hurtLamp(w: World, dmg: number, x: number, z: number, m: Mob | null = null): void {
  const s = w.state; if (s.phase !== 'wave' || s.lampHp <= 0) return; if (s.lampShield > 0) { const k = Math.min(s.lampShield, dmg); s.lampShield -= k; dmg -= k; }
  s.lampHitT = w.time; if (s.lamp.holds && s.lampHp - dmg <= EMBER.hp) { if (!s.lamp.ember) { s.lamp.ember = w.time; w.emit({ e: 'ember', x: w.lampX, z: w.lampZ }); } dmg = Math.max(0, s.lampHp - EMBER.hp); }
  if (dmg > 0) { dmg = Math.min(dmg, s.lampHp); s.lampHp -= dmg; s.stats.lampDmg += dmg; if (s.lampHp < 0.01) s.lampHp = 0; } w.emit({ e: 'lamp', dmg: Math.round(dmg * 10) / 10, x, z }); bite(w, m);
}
/** What a boss takes in one bite. */
export function jaws(w: World): number { let n = 0; for (const m of w.mobs) if (m.boss && !m.dead) n++; return w.state.lampMaxHp * Math.min(JAWS.most, (JAWS.share * w.diff.lamp) / Math.sqrt(Math.max(1, n))); }
export function mendLamp(w: World, v: number, by = -1): number { const s = w.state; v = Math.min(s.lampMaxHp - s.lampHp, v); if (!(v > 0) || s.lampHp <= 0) return 0; s.lampHp += v; w.emit({ e: 'heal', what: 'lamp', id: Math.max(0, by), x: w.lampX, z: w.lampZ, value: Math.round(v) }); return v; }

/** One step up; the price is the caller's business. */
export function improveLamp(w: World, by: number): void {
  const s = w.state, l = s.lamp, st = LAMP_STEPS[l.level]; if (!st) return; const hp = Math.round(st.hp * w.mut.lampHp * w.team.lampSteps);
  l.level++; l.r = st.r * w.team.lampLight; l.spare = st.spare; l.poured = 0; s.lampMaxHp += hp; s.lampHp += hp; w.emit({ e: 'lampup', level: l.level, by });
}
/** Dazzle and burn whatever is in the light. */
export function lampLight(w: World): void {
  const s = w.state, st = LAMP_STEPS[s.lamp.level - 1]; if (!st || s.phase !== 'wave' || s.tick % 6) return; const burn = lampBurn(w) * w.team.lampBurn, slow = 1 - Math.min(0.75, st.dazzle * w.team.lampDazzle), ex = st.expose + w.team.lampExpose;
  for (const m of [...w.query(w.lampX, w.lampZ, s.lamp.r, Q.zones)]) { m.dazzleT = w.time + 0.3; w.slow(m, slow, 0.3); if (ex > 0) { m.brittle = Math.max(m.brittleT > w.time ? m.brittle : 0, ex); m.brittleT = Math.max(m.brittleT, w.time + 0.3); } if (burn > 0) w.lampDealt += w.damage(m, burn * 0.2, 'beam', -1, 0, false, true); }
}
/** Instead of going out: once. True when it happened. */
export function flare(w: World): boolean {
  const s = w.state, F = LAMP_FLARE; if (!s.lamp.spare || s.phase !== 'wave') return false; s.lamp.spare = false; s.lampHp = s.lampMaxHp * F.hp; s.lampHitT = w.time;
  w.emit({ e: 'flare', x: w.lampX, z: w.lampZ, r: F.r }); w.blast(w.lampX, w.lampZ, F.r, 30 * w.hpMul, 'beam', -1, { stun: F.stun, knock: F.knock, flat: true }); return true;
}
