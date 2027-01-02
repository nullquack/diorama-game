/** Everything that flies: arrows, buttons, stones. Straight or in an arc, through one or several, from one to the next. What flies or hits in a way of its own is a ShotSim in the file of whoever lets it loose. */
import { HERO_SIM } from './heroes';
import { onHit } from './heroes/basic';
import { MONSTER_SIM } from './monsters';
import { TOWER_SIM } from './towers';
import type { ProjectileKind } from './types';
import { registry, TICK, type Mob, type Shot, type World } from './world';

/** Everything missing = straight or lobbed, pierce, bounce, splash. */
export interface ShotSim {
  /** before it moves. true = it has moved itself; false = it has only set its course, and nothing else steers it */ step?(w: World, s: Shot, dt: number): boolean;
  /** in place of the common blow. A door that catches it ends the flight all the same, unless it moves itself: then that is for its own file to say (World.caught) */ hit?(w: World, s: Shot, m: Mob, dmg: number): void;
  /** in place of the common bang where a lobbed one comes down */ land?(w: World, s: Shot, x: number, y: number, z: number): void;
}
const simOf = registry<ProjectileKind, ShotSim>('shots', () => [HERO_SIM, TOWER_SIM, MONSTER_SIM]);

/** Closest distance² from point c to segment a→b, and where along it. */
function seg(ax: number, az: number, bx: number, bz: number, cx: number, cz: number): number { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz; let t = l > 0 ? ((cx - ax) * dx + (cz - az) * dz) / l : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = ax + dx * t - cx, ez = az + dz * t - cz; return ex * ex + ez * ez; }

export function updateShots(w: World): void {
  let gone = false; const list = w.shots; const n = list.length, was = w.deal;
  for (let i = 0; i < n; i++) {
    const s = list[i], p = s.p; if (s.ttl <= -50) { gone = true; continue; } p.px = p.x; p.py = p.y; p.pz = p.z; const dt = TICK, S = simOf(p.kind); w.deal = s.deal;
    if (s.lob) {
      p.vy -= s.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; s.tt -= dt;
      if (s.tt <= 0) { p.x = s.tx; p.y = s.ty; p.z = s.tz; w.emit({ e: 'impact', kind: p.kind, x: p.x, y: p.y, z: p.z, r: s.r }); w.from(p.x, p.z, () => { if (S?.land) S.land(w, s, p.x, p.y, p.z); else if (s.dmg > 0 && s.r > 0) { if (s.poison > 0) for (const m of w.query(s.tx, s.tz, s.r, 3)) w.poison(m, s.poison, 3, p.owner); w.blast(s.tx, s.tz, s.r, s.dmg, s.src, p.owner, { ap: s.ap, stun: s.stun, ground: s.airMul === 0, airMul: s.airMul || 1 }); } s.onLand?.(s); }); s.ttl = -99; gone = true; }
      continue;
    }
    const ax = p.x, az = p.z; let moved = false;
    if (S?.step) moved = S.step(w, s, dt);
    else if (s.target > 0) {   // a whisper of steering, so a pest that suddenly stops is still hit
      const m = w.byId.get(s.target); if (m && !m.dead && m.burrow <= 0 && !s.hits.includes(s.target)) { const v = Math.sqrt(p.vx * p.vx + p.vz * p.vz), dx = m.e.x + m.vx * 0.06 - p.x, dz = m.e.z + m.vz * 0.06 - p.z, d = Math.sqrt(dx * dx + dz * dz) || 1; const c = (p.vx * dx + p.vz * dz) / (v * d); if (c > 0.6) { const k = Math.min(1, 0.25 + 1.5 / d) * 0.8; const nx = p.vx / v + (dx / d - p.vx / v) * k, nz = p.vz / v + (dz / d - p.vz / v) * k, l = Math.sqrt(nx * nx + nz * nz) || 1; p.vx = (nx / l) * v; p.vz = (nz / l) * v; const tt = Math.max(0.05, d / v); p.vy = (m.y - p.y) / tt + 0.5 * s.g * tt; } } else if (m === undefined || m.dead) s.target = 0;
    }
    if (!moved) { p.vy -= s.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; } s.ttl -= dt;
    if (!moved && (s.pierce > 0 || s.ttl < 0.3)) { const g = w.ground(p.x, p.z) + 0.5; if (s.pierce > 0 && p.y < g) { p.y = g; p.vy = Math.max(p.vy, 0); } }   // bolts skim the ground instead of diving into it
    const near = w.query((ax + p.x) / 2, (az + p.z) / 2, Math.sqrt((p.x - ax) ** 2 + (p.z - az) ** 2) * 0.5 + s.w, 0); let hit: Mob | null = null;
    if (near.length) {
      if (near.length > 1) near.sort((a, b) => (a.e.x - ax) ** 2 + (a.e.z - az) ** 2 - (b.e.x - ax) ** 2 - (b.e.z - az) ** 2 || a.e.id - b.e.id);
      for (const m of [...near]) {
        if (m.dead || s.hits.includes(m.e.id)) continue; const rr = m.r + s.w; let d2 = seg(ax, az, p.x, p.z, m.e.x, m.e.z); if (d2 > rr * rr && m.segs) for (let k = 0; k < m.segN * 2; k += 2) d2 = Math.min(d2, seg(ax, az, p.x, p.z, m.segs[k], m.segs[k + 1])); if (d2 > rr * rr) continue;
        const dy = Math.abs(p.y - m.y); if (!s.flat && dy > (w.isAir(m) ? 1.1 : 1.5) + m.h * 0.5 && m.e.id !== s.target) continue;
        hit = m; strike(w, s, m, S, moved); if (s.ttl <= -50) break;
      }
    }
    void hit; if (s.ttl > -50 && (s.ttl <= 0 || p.y < w.ground(p.x, p.z) - 0.15)) { if (Math.abs(p.x) < 40 && Math.abs(p.z) < 40) w.emit({ e: 'impact', kind: p.kind, x: p.x, y: Math.max(p.y, w.ground(p.x, p.z)), z: p.z, r: 0 }); s.ttl = -99; } if (s.ttl <= -50) gone = true;
  }
  w.deal = was; if (gone) { w.shots = w.shots.filter((s) => s.ttl > -50); w.state.projectiles = w.shots.map((s) => s.p); }
}
function strike(w: World, s: Shot, m: Mob, S: ShotSim | undefined, moved: boolean): void {
  const p = s.p, by = p.owner, caught = w.caught(m, by); s.hits.push(m.e.id); let dmg = s.dmg; if (s.hero) dmg = onHit(w, s.hero, s, m, dmg); if (s.knock > 0) w.knock(m, s.knock, by); if (s.stun > 0) w.stun(m, s.stun, 'stun'); if (s.crack > 0) { m.brittle = Math.max(m.brittleT > w.time ? m.brittle : 0, s.crack); m.brittleT = Math.max(m.brittleT, w.time + s.crackT); }
  if (S?.hit) S.hit(w, s, m, dmg); else { w.damage(m, dmg, s.src, by, s.ap, p.crit); if (s.splash > 0) { w.blast(p.x, p.z, s.splashR, dmg * s.splash, 'blast', by, { ap: s.ap, skip: m.e.id, flat: true }); w.emit({ e: 'impact', kind: p.kind, x: m.e.x, y: m.y, z: m.e.z, r: s.splashR }); } }
  if (caught && !moved) { s.ttl = -99; return; }   // who walks behind a door is in cover
  if (s.pierce > 0) { s.pierce--; s.dmg *= 0.87; s.target = 0; return; }
  if (s.bounce > 0) {
    s.bounce--; let b: Mob | null = null, bd = 6.5 * 6.5; for (const o of w.spot(m.e.x, m.e.z, 6.5, 2)) { if (o.dead || s.hits.includes(o.e.id)) continue; const d = (o.e.x - m.e.x) ** 2 + (o.e.z - m.e.z) ** 2; if (d < bd) { bd = d; b = o; } }
    if (b) { s.dmg *= s.bounceMul; s.target = b.e.id; const v = Math.max(20, Math.sqrt(p.vx * p.vx + p.vz * p.vz)); const d0 = Math.sqrt(bd) || 0.1, q = w.predict(b, d0 / v), dx = q.x - p.x, dz = q.z - p.z, d = Math.sqrt(dx * dx + dz * dz) || 0.1; p.vx = (dx / d) * v; p.vz = (dz / d) * v; const tt = d / v; p.vy = (b.y - p.y) / tt + 0.5 * s.g * tt; s.ttl = tt + 0.3; return; }
  }
  s.ttl = -99;
}
