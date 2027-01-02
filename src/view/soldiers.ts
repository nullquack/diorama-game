/**
 * Everyone who marches for the players: the knights of the hall with their drums and the Iron Champion, Tinn's guard of the sky, the knight made of souls.
 * Those who gallop: Linnea's stags (of ice after Rime Riders) and the three riders of the hall. And the wolves of ice that come with Ylva's winter.
 * Ravn's copies are him: view/heroes.ts.
 */
import * as THREE from 'three';
import { clamp01, damp, lerp, lerpAngle, smooth } from '@/core/math';
import type { Soldier } from '@/sim/types';
import { Wolves } from './companions/grim';
import { PLAYER_COLORS } from '@/core/palette';
import { Stags } from './figures/stag';
import { Troop, type TroopKind, type TroopLook, type Wreck } from './figures/troops';
import type { ViewCtx, ViewSystem } from './types';

/** Drawn a little larger than the rules think they are, like the heroes. */
export const SOLDIER_SCALE = 1.2;
/** wolves of ice: one pack for each Warden, and how large */ const PACK = 6, WOLF = 1.5;
interface Unit { id: number; s: Soldier; row: number; x: number; y: number; vy: number; z: number; yaw: number; phase: number; mv: number; guard: number; born: number; seed: number; seen: number; ttl: number; hp: number; gone: number; /** soldiers of a tower in regalia wear gold on their heads */ look: TroopLook; hit: number }
interface Fallen { t: Troop; row: number; x: number; y: number; z: number; yaw: number; w: Wreck }

export function createSoldiers(ctx: ViewCtx): ViewSystem {
  const root = new THREE.Group(); ctx.engine.scene.add(root); const troops = new Map<string, Troop>(), units = new Map<number, Unit>(), fallen: Fallen[] = []; let frame = 0, first = true; const herds: Partial<Record<'stag' | 'rider', Stags>> = {}, packs = new Map<number, Wolves>();
  const troop = (k: TroopKind, look: TroopLook = 'day'): Troop => { const id = k + look; let t = troops.get(id); if (!t) { t = new Troop(k, look); troops.set(id, t); root.add(t.mesh); } return t; };
  const herd = (k: 'stag' | 'rider'): Stags => { let g = herds[k]; if (!g) { g = herds[k] = new Stags(k === 'rider' ? 'knight' : 'moon'); root.add(g.group); } return g; };
  const pack = (owner: number, c: ViewCtx): Wolves => { let w = packs.get(owner); if (!w) { w = new Wolves(PACK, { ice: true, scale: WOLF, color: colorOf(owner, c), coarse: 1.5 }); w.show.fill(0); packs.set(owner, w); root.add(w.group); } return w; };
  /** a free row among those who gallop or run in this lot */ const free = (n: number, mine: (u: Unit) => boolean): number => { for (let i = 0; i < n; i++) { let taken = false; for (const u of units.values()) if (u.row === i && mine(u)) { taken = true; break; } if (!taken) return i; } return -1; };
  /** the one who called them, or whoever built the tower they live in (100 + its number) */ const colorOf = (owner: number, c: ViewCtx): string => { const by = owner >= 100 ? c.state.towers.find((t) => t.id === owner - 100)?.by ?? 0 : owner, h = c.state.heroes.find((q) => q.id === by); return PLAYER_COLORS[h ? h.color % 4 : 0]; };
  const lookOf = (s: Soldier, c: ViewCtx): TroopLook => (s.owner >= 100 && (c.state.towers.find((t) => t.id === s.owner - 100)?.craft ?? 0) % 10 >= 3 ? 'regal' : 'day');
  // sculpt everyone while the level loads, so that nothing hitches in a fight; the stag only if somebody can call it
  if (ctx.state.heroes.some((h) => h.hero === 'linnea')) herd('stag'); (['tin', 'drummer', 'nutcracker', 'guard'] as const).forEach((k) => troop(k));
  let seed = 7; const rand = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const tint = (t: Troop, s: Soldier, c: ViewCtx): void => { t.uniforms.uPlayer.value.set(colorOf(s.owner, c)); };
  const drop = (u: Unit, c: ViewCtx): void => {
    const k = u.s.kind as TroopKind, t = troop(k, u.look), size = t.spec.size * SOLDIER_SCALE; const back = u.s.dir + Math.PI + (rand() - 0.5) * 1.2; pose(t, u, c, 0); const rel = back - u.yaw; if (fallen.length > 26) { const f = fallen.shift()!; f.t.release(f.row); }
    fallen.push({ t, row: u.row, x: u.x, y: u.y, z: u.z, yaw: u.yaw, w: t.shatter(Math.sin(rel), Math.cos(rel), 1.1, rand) }); c.vfx.burst({ kind: 'dust', x: u.x, y: u.y + 0.2 * size, z: u.z, count: k === 'nutcracker' ? 12 : 5 });
  };
  const pose = (t: Troop, u: Unit, c: ViewCtx, dt: number): void => { void dt; t.pose({ t: c.now, phase: u.phase, mv: u.mv, guard: u.guard, atk: Math.max(0, c.now - u.s.shotT), seed: u.seed, born: u.born }); };
  return {
    update(c) {
      frame++; const dt = c.dt, a = c.alpha;
      for (const s of c.state.soldiers) {
        const x = s.px + (s.x - s.px) * a, z = s.pz + (s.z - s.pz) * a, yaw = lerpAngle(s.pdir, s.dir, a); let u = units.get(s.id);
        if (s.kind === 'copy') continue;
        if (!u) {
          let row = -1; const look = lookOf(s, c); if (s.kind === 'stag' || s.kind === 'rider') { const g = herd(s.kind), none = free(g.rows, (q) => q.s.kind === s.kind) === 0; row = free(g.rows, (q) => q.s.kind === s.kind); if (g.uniforms) g.uniforms.uPlayer.value.set(colorOf(s.owner, c)); else if (none) g.tone(c.state.heroes.find((h) => h.id === s.owner)?.rF === 2 ? 'rime' : 'moon'); }
          else if (s.kind === 'icewolf') { const w = pack(s.owner, c); row = free(w.rows, (q) => q.s.kind === 'icewolf' && q.s.owner === s.owner); w.setColor(colorOf(s.owner, c)); if (row >= 0) w.all[row].play(first ? 'follow' : 'leap'); } else { const t = troop(s.kind, look); row = t.take(); tint(t, s, c); }
          u = { id: s.id, s, row, x, z, y: c.y(x, z), vy: 0, yaw, phase: (s.id * 0.37) % 1, mv: 0, guard: 0, born: first ? 9 : 0, seed: (s.id * 0.618) % 1, seen: frame, ttl: s.ttl, hp: s.hp, gone: 0, look, hit: s.shotT }; units.set(s.id, u);
        }
        const d = Math.hypot(x - u.x, z - u.z); u.s = s; u.seen = frame; u.ttl = s.ttl; u.hp = s.hp; u.x = x; u.z = z; u.yaw = yaw; u.born += dt;
        if (s.kind === 'stag' || s.kind === 'rider') { u.phase = (u.phase + dt * 2.7) % 1; const gy = c.y(x, z); u.y = u.y + (gy - u.y) * (1 - Math.exp(-14 * dt)); if (u.row >= 0) herd(s.kind).put(u.row, x, u.y, z, yaw, 1.05, u.phase, smooth(0, 0.35, u.born), Math.exp(-Math.max(0, c.now - s.shotT) * 7)); continue; }
        if (s.kind === 'icewolf') { u.y = damp(u.y, c.y(x, z), 16, dt); if (u.row >= 0) { const w = pack(s.owner, c), q = w.all[u.row], k = clamp01(u.born / 0.34); w.show[u.row] = clamp01(u.born / 0.16); q.air = Math.sin(k * Math.PI) * 1.1; q.rise = Math.cos(k * Math.PI); if (k >= 1 && q.act === 'leap') q.play('follow'); if (s.shotT !== u.hit) { u.hit = s.shotT; q.play('bite'); } else if (q.act === 'bite' && q.t > 0.45) q.play('follow'); q.ground = (a1, b1) => c.y(a1, b1) - u!.y; q.update(Math.max(1e-4, dt), x, u.y, z, yaw); } continue; }
        const t = troop(s.kind as TroopKind, u.look), size = t.spec.size * SOLDIER_SCALE, gy = c.y(x, z); u.phase = (u.phase + d / (t.spec.hip * size * 2.3)) % 1; u.mv = damp(u.mv, d > dt * 0.4 ? clamp01(0.45 + s.moving * 0.55) : 0, 12, dt); u.guard = damp(u.guard, c.now - s.shotT < 1.6 ? 1 : 0, c.now - s.shotT < 1.6 ? 16 : 5, dt);
        u.vy -= 22 * dt; u.y += u.vy * dt; if (u.y <= gy) { u.y = u.y < gy - 0.02 ? lerp(u.y, gy, 1 - Math.exp(-18 * dt)) : gy; u.vy = 0; } if (u.row < 0) continue;
        pose(t, u, c, dt); t.put(u.row); t.place(u.row, x, u.y, z, yaw, SOLDIER_SCALE * (s.kind === 'guard' ? 1 : lerp(0.35, 1, smooth(0, 0.22, u.born))));
        if (s.kind === 'ghost' && u.born < 0.5 && Math.random() < 30 * dt) c.vfx.burst({ kind: 'spark', x, y: gy + 0.2, z, count: 1, speed: 1.2, color: '#b9a8ff' });
      }
      for (const [id, u] of units) if (u.seen !== frame) {
        if (u.s.kind === 'icewolf') { const w = packs.get(u.s.owner); u.gone += dt; const k = 1 - u.gone / 0.3; if (w && u.row >= 0) { if (u.gone === dt) c.vfx.burst({ kind: 'ice', x: u.x, y: u.y + 0.5, z: u.z, count: 7, speed: 2.4 }); w.show[u.row] = Math.max(0, k); if (k > 0) { w.all[u.row].update(Math.max(1e-4, dt), u.x, u.y, u.z, u.yaw); continue; } } units.delete(id); continue; }
        if (u.s.kind === 'stag' || u.s.kind === 'rider') { const g = herd(u.s.kind); u.gone += dt; const k = 1 - u.gone / 0.45; u.phase = (u.phase + dt * 2.7) % 1; u.x += Math.sin(u.yaw) * 15 * dt; u.z += Math.cos(u.yaw) * 15 * dt; if (k > 0 && u.row >= 0) { u.y = lerp(u.y, c.y(u.x, u.z), 0.2); g.put(u.row, u.x, u.y, u.z, u.yaw, 1.05, u.phase, k, 0); continue; } if (u.row >= 0) g.clear(u.row); units.delete(id); continue; }
        const t = troop(u.s.kind as TroopKind, u.look);
        if (u.ttl < 0.2 && u.row >= 0) { // their time is up: a salute, a hop, and back into the box
          if (u.gone === 0) c.vfx.burst({ kind: 'dust', x: u.x, y: u.y + 0.1, z: u.z, count: 5 }); u.gone += dt; const k = u.gone / 0.34; if (k < 1) { u.mv = 0; u.guard = 0; pose(t, u, c, dt); t.put(u.row); t.place(u.row, u.x, u.y + Math.sin(k * Math.PI) * 0.35, u.z, u.yaw + k * k * 5, SOLDIER_SCALE * (1 - k * k)); continue; } t.release(u.row);
        } else if (u.row >= 0) drop(u, c);
        units.delete(id);
      }
      for (let i = fallen.length - 1; i >= 0; i--) {
        const f = fallen[i], t = f.t, size = t.spec.size * SOLDIER_SCALE, sn = Math.sin(f.yaw), cs = Math.cos(f.yaw);
        if (t.settle(f.w, Math.min(dt, 0.04), (x, z) => (c.y(f.x + (x * cs + z * sn) * size, f.z + (z * cs - x * sn) * size) - f.y) / size)) { t.put(f.row); t.place(f.row, f.x, f.y, f.z, f.yaw, SOLDIER_SCALE); } else { t.release(f.row); fallen.splice(i, 1); }
      }
      herds.stag?.sync(); herds.rider?.sync(); for (const w of packs.values()) { let on = false; for (let i = 0; i < w.rows; i++) if (w.show[i] > 0) on = true; w.group.visible = on; if (on) w.sync(); } first = false;
    },
    dispose() { ctx.engine.scene.remove(root); for (const t of troops.values()) t.dispose(); herds.stag?.dispose(); herds.rider?.dispose(); for (const w of packs.values()) w.dispose(); units.clear(); },
  };
}
