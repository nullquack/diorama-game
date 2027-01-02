/** The five large ones (and anything else that is too big for the crowd): posed bone by bone with the whole rig of the tower game, so they keep every trick they know. One draw each; the marks around them share the crowd's layers. */
import { clamp, clamp01, damp, lerp, lerpAngle, wrapAngle } from '@/core/math';
import type { Path, PathSample } from '@/sim/path';
import type { EnemyAct, EnemyId } from '@/sim/types';
import { ease } from '@/view/pests/anim';
import { Crowd } from '@/view/pests/crowd';
import { face } from '@/view/pests/faces';
import { MK } from '@/view/pests/overlay';
import { Rig } from '@/view/pests/rig';
import { pestScale } from '@/view/pests/size';
import { PestView, type PoseEnv } from '@/view/pests/types';
import { pestModel } from '@/view/pests';
import { vfxSettings } from '@/view/fx/common';
import { FF, type Foe, type FoeAct, type SwarmEvent } from '../../types';
import { magpie } from '../magpie';
import type { SwarmCtx, SwarmSystem } from '../types';
import type { CrowdView } from './index';
import { wearSign } from './sign';

const FLASH = 0.055, CALM = 0.42, STAGGER = 0.30, BIG = ['spider', 'centipede', 'mouse', 'hawkmoth', 'dragon'] as const, large = (t: string): boolean => (BIG as readonly string[]).includes(t);
/** share of health at which it loses its temper: must follow sim/bosses.ts */ const RAGE = [0.67, 0.34];
/** the models know the acts of the tower game */ const ACT: Record<FoeAct, EnemyAct> = { '': '', windup: 'windup', charge: 'charge', spit: 'spit', summon: 'roar', sweep: 'sweep', gust: 'sweep', dive: 'charge', curl: 'curl', roar: 'roar', burst: 'roar', burrow: 'windup' };

/** Where the head has been: long bodies follow it like a road. Answers the one question the models ask of a path. */
class Trail {
  private p: number[] = []; /** way covered */ s = 0; private readonly step = 0.22;
  reset(x: number, z: number, dx: number, dz: number, len: number): void { const n = Math.ceil(len / this.step); this.p.length = 0; for (let i = n; i >= 0; i--) this.p.push(x - dx * i * this.step, z - dz * i * this.step); this.s = n * this.step; }
  go(x: number, z: number): void { const p = this.p; let n = p.length; for (let k = 0; k < 40; k++) { const dx = x - p[n - 2], dz = z - p[n - 1], d = Math.hypot(dx, dz); if (d < this.step) break; p.push(p[n - 2] + (dx / d) * this.step, p[n - 1] + (dz / d) * this.step); n += 2; } if (n > 1200) p.splice(0, n - 800); this.s = (n / 2 - 1) * this.step; this.hx = x; this.hz = z; this.rest = Math.hypot(x - p[n - 2], z - p[n - 1]); }
  private hx = 0; private hz = 0; /** from the last step to the head */ rest = 0;
  at(s: number, _lane = 0, out: PathSample = { x: 0, z: 0, tx: 0, tz: 1 }): PathSample { const p = this.p, n = p.length / 2, u = clamp(s / this.step, 0, n), i = Math.min(n - 1, u | 0), j = i + 1, f = u - i, ax = p[i * 2], az = p[i * 2 + 1], bx = j < n ? p[j * 2] : this.hx, bz = j < n ? p[j * 2 + 1] : this.hz, g = j < n ? f : Math.min(1, (f * this.step) / Math.max(this.rest, 1e-3)); out.x = ax + (bx - ax) * g; out.z = az + (bz - az) * g; const a = Math.max(0, i - 2) * 2, b = Math.min(n - 1, i + 2) * 2, dx = p[b] - p[a], dz = p[b + 1] - p[a + 1], l = Math.hypot(dx, dz) || 1; out.tx = dx / l; out.tz = dz / l; return out; }
}

export function makeBosses(ctx: SwarmCtx, crowd: CrowdView): SwarmSystem {
  const herd = new Crowd(new Rig(), 8), views = new Map<number, PestView>(), trails = new Map<number, Trail>(), env: PoseEnv = { ground: ctx.y, time: 0 }; herd.fine = null; ctx.engine.scene.add(herd.group); herd.group.name = 'bosses'; for (const t of BIG) herd.ensure(pestModel(t)); herd.ensure(magpie()); let frame = 0, last = ctx.now, dt = 0, now = 0;
  const make = (id: number, t: EnemyId): PestView => { const v = new PestView(); v.id = id; v.type = t; v.model = pestModel(t); v.seed = ((id * 0.618) % 1 + 1) % 1; v.clock = v.seed * 40; v.deathDir = v.seed > 0.5 ? 1 : -1; views.set(id, v); return v; };
  const to = (a: number, b: number, r: number): number => a + (b - a) * (1 - Math.exp(-r * dt));
  function sync(v: PestView, f: Foe, c: SwarmCtx, x: number, z: number): void {
    const F = f.flags, m = v.model, on = (b: number): number => (F & b ? 1 : 0), fresh = v.fresh, a = c.alpha; v.age = Math.max(0, now - f.bornT); v.scale = f.scale * pestScale(f.type); v.hp = f.hp / Math.max(1, f.maxHp); v.speed = f.speed;
    const moved = Math.hypot(f.x - f.px, f.z - f.pz) * 30; v.run = fresh ? clamp01(moved / 1.2) : damp(v.run, clamp01(moved / 1.2), 9, dt); v.walk = f.walk - (moved / 30) * (1 - a); const yaw = lerpAngle(f.pdir, f.dir, a), ny = fresh ? yaw : lerpAngle(v.yaw, yaw, 1 - Math.exp(-9 * dt)); if (dt > 1e-4) v.turn = damp(v.turn, clamp(wrapAngle(ny - v.yaw) / dt, -5, 5), 8, dt); v.yaw = ny;
    v.frozen = to(v.frozen, on(FF.FROZEN), 12); v.slow = to(v.slow, on(FF.SLOWED), 9); v.frost = Math.max(v.frozen, (m.flying ? 0.08 : 0.24) * v.slow); v.burn = to(v.burn, on(FF.BURNING), 7); v.poison = to(v.poison, on(FF.POISONED), 6); v.sleep = to(v.sleep, on(FF.ASLEEP), 5); v.stun = to(v.stun, on(FF.STUNNED), 9); v.shield = to(v.shield, on(FF.SHIELDED), 8); v.elite = 0; v.curl = to(v.curl, on(FF.CURLED), 8);
    const rage = (v.hp < RAGE[0] ? 0.5 : 0) + (v.hp < RAGE[1] ? 0.5 : 0); v.phase = fresh ? rage : to(v.phase, rage, 2.2);
    let act = ACT[f.act] ?? ''; if (!act && F & FF.CHARGING) act = 'charge'; if (!act && F & FF.WINDUP) act = 'windup'; let near = 1e9; for (const h of c.state.heroes) if (h.state === 'alive') near = Math.min(near, Math.hypot(h.x - x, h.z - z)); v.attack = to(v.attack, near < (m.half + 0.8) * f.scale + 0.4 && !act ? 1 : 0, 10);
    if (act) { v.act = act; v.actP = f.actD > 0 ? clamp01((now - f.actT) / f.actD) : 0.5; v.actW = damp(v.actW, 1, 14, dt); } else { v.actP = 1; v.actW = damp(v.actW, 0, 7, dt); if (v.actW < 0.01) v.act = ''; } v.glow = to(v.glow, act ? 0.8 : 0, 6);
    if (f.hitT > v.seenHit) { v.seenHit = f.hitT; if (f.hitT > v.hurtT + CALM && now - f.hitT < 0.2) v.hurtT = now; } const ha = now - v.hurtT; v.hit = ha >= 0 && ha < FLASH ? (vfxSettings.reduceFlashes ? 0.14 : 0.36) : 0; v.hurt = ha >= 0 && ha < STAGGER ? (1 - ha / STAGGER) * 0.45 : 0;
    const rate = (1 - on(FF.FROZEN)) * (1 - 0.6 * v.sleep) * (1 - 0.4 * v.slow); v.dt = dt * rate; v.clock += v.dt;
    const s = Math.sin(v.yaw), q = Math.cos(v.yaw), h = m.half * v.scale * 0.8, w = h * 0.7, yF = c.y(x + s * h, z + q * h), yB = c.y(x - s * h, z - q * h), g = c.y(x, z);
    if (m.flying || f.alt > 0.05) { v.alt = f.alt; v.y = fresh ? g + f.alt : damp(v.y, g + f.alt, m.flying ? 7 : 18, dt); v.pitch = damp(v.pitch, 0, 5, dt); v.roll = damp(v.roll, clamp(-v.turn * 0.22, -0.6, 0.6), 5, dt); } else { const yL = c.y(x + q * w, z - s * w), yR = c.y(x - q * w, z + s * w); v.alt = 0; v.y = lerp((yF + yB + yL + yR) * 0.25, g, 0.6); v.pitch = fresh ? 0 : damp(v.pitch, -Math.atan2(yF - yB, 2 * h), 8, dt); v.roll = fresh ? 0 : damp(v.roll, Math.atan2(yL - yR, 2 * w), 8, dt); }
    v.x = x; v.z = z; if (v.type === 'centipede') { let t = trails.get(v.id); if (!t) { t = new Trail(); trails.set(v.id, t); t.reset(x, z, s, q, 12 * v.scale); } t.go(x, z); v.road = t as unknown as Path; v.s = t.s + t.rest; v.lane = 0; } face(v, dt); v.fresh = false;
  }
  const shade = (v: PestView, k: number): void => { const m = v.model, s = v.scale; let a = 0.42 * k * clamp01(v.age * 3), rx = m.foot[0] * 1.12 * s, rz = m.foot[1] * 1.08 * s, y = v.y; if (m.flying || v.alt > 0) { y = env.ground(v.x, v.z); const h = Math.max(0, v.y - y); a *= 0.9 / (1 + h * 0.12); rx *= 0.85; rz *= 0.85; } const b = m.blobs?.(v); if (b) { for (let i = 4; i < b.length; i += 8) crowd.ground.add(b[i], b[i + 1], b[i + 2], b[i + 3], rx, rz, 0, a); return; } crowd.ground.add(v.x, y, v.z, v.yaw, rx, rz, m.flying ? 0 : Math.tan(v.pitch), a); };
  function dress(v: PestView, mark?: number): void {
    const m = v.model, s = v.scale, H = m.head, r = herd.rig.pt(H[0], H[1], H[2], H[3]), hx = r.px, hy = r.py, hz = r.pz, mid = v.y + (m.flying ? 0.05 : 0.34 * m.top) * s, girth = Math.max(m.foot[0], 0.5 * m.top) * s, M = crowd.marks, b = m.blobs?.(v); wearSign(M, ctx, mark, v.x, v.y + m.top * s + 0.55, v.z, true, v.seed);
    if (v.frozen > 0.02) { if (b) for (let i = 4; i < b.length; i += 12) crowd.ice.add(b[i], b[i + 1], b[i + 2], b[i + 3] + i, 0.95 * s, 0.75 * s, 0.75 * s, v.frozen); else crowd.ice.add(v.x, m.flying ? v.y - 0.5 * m.top * s : v.y, v.z, v.yaw + 0.3, (Math.min(m.foot[0], 0.9) + 0.16) * s * 1.12, (m.top * 0.5 + 0.05) * s, (m.foot[1] * 0.5 + 0.18) * s * 1.10, v.frozen); }
    if (v.sleep > 0.3) M.add(MK.bubble, hx, hy - 0.10 * s, hz, 0.68 * Math.sqrt(s), v.sleep, v.seed, 1.0 * s); else if (v.stun > 0.3) M.add(MK.stars, hx, hy + 0.10 * s, hz, clamp(m.half * 0.75, 0.34, 1.1) * s * 0.85, v.stun, v.seed, 0.7);
    if (v.burn > 0.05) for (let i = 0; i < 3; i++) { const o = (i - 1) * 0.55 * m.half * s; M.add(MK.flame, v.x + Math.sin(v.yaw) * o, mid + girth * 0.55, v.z + Math.cos(v.yaw) * o, girth * 0.6 * (0.6 + 0.4 * v.burn), v.burn, v.seed + i * 0.37, girth * 0.5, 1); } if (v.poison > 0.05) M.add(MK.poison, v.x, mid + girth * 0.55, v.z, girth * 0.8, v.poison, v.seed, girth * 1.2);
  }
  /** plays its last scene and goes in a row of puffs; false when it is over */
  function dying(v: PestView): boolean {
    const m = v.model, pop = m.dieDur; v.death += dt; v.dt = dt; v.clock += dt; const t = v.death; v.hit = t < FLASH ? 0.4 : 0; v.hurt = 0; v.frozen = v.frost = damp(v.frost, 0, 12, dt); v.run = damp(v.run, 0, 10, dt); v.attack = 0; v.actW = damp(v.actW, 0, 10, dt); v.sleep = v.stun = 0; v.phase = damp(v.phase, 0, 2, dt); face(v, dt);
    const n = 9, k = Math.floor(clamp01((t - pop * 0.45) / (pop * 0.55)) * n); while (v.stage < k) { const i = v.stage++, b = m.blobs?.(v), s = v.scale, o = (i / (n - 1) - 0.5) * 2 * m.half * s, q = Math.floor((i / (n - 1)) * ((b?.length ?? 4) / 4 - 1)) * 4; crowd.puff(b ? b[q] : v.x + Math.sin(v.yaw) * o, (b ? b[q + 1] : m.flying ? env.ground(v.x, v.z) : v.y) + 0.7 * s, b ? b[q + 2] : v.z + Math.cos(v.yaw) * o, 1.35 * s, i % 2 ? m.dust2 : m.dust, i / n, 0.7); }
    if (t >= pop) return false; const s0 = v.scale; if (t > pop - 0.35) v.scale = s0 * Math.max(0.05, 1 - ease((t - pop + 0.35) / 0.35)); herd.add(v, env); shade(v, 1 - ease((t - pop + 0.35) / 0.35)); v.scale = s0; return true;
  }
  /** the magpie: beside its stall, or wherever the rules put it. Looks at whoever comes close, hops when it has somewhere to be */
  const birds = new Map<number, PestView>();
  function bird(id: number, x: number, z: number, busy: boolean, c: SwarmCtx, dir: number | null): void {
    let v = birds.get(id); if (!v) { v = new PestView(); v.id = id; v.model = magpie(); v.seed = 0.37; v.scale = 1.15; v.yaw = dir ?? 0.3; v.x = x; v.z = z; birds.set(id, v); } let to_ = dir ?? 0.3; if (dir === null) for (const h of c.state.heroes) if (h.state === 'alive' && (h.x - x) ** 2 + (h.z - z) ** 2 < 90) { to_ = Math.atan2(h.x - x, h.z - z); break; }
    const v_ = c.dt > 0 ? Math.hypot(x - v.x, z - v.z) / c.dt : 0; v.seen = frame; v.x = x; v.z = z; v.y = c.y(x, z); v.age += c.dt; v.dt = c.dt; v.clock += c.dt; v.run = damp(v.run, clamp01(v_ / 1.5), 8, c.dt); v.yaw = lerpAngle(v.yaw, to_, 1 - Math.exp(-4 * c.dt)); v.attack = damp(v.attack, busy ? 1 : 0, 6, c.dt); face(v, c.dt); v.angry = 0; v.mouth = 0; if (Math.abs(x - c.seen.x) < c.seen.hx + 2 && Math.abs(z - c.seen.z) < c.seen.hz + 2) { herd.add(v, env); crowd.ground.add(x, v.y, z, v.yaw, 0.42, 0.52, 0, 0.4); }
  }
  return {
    update(c) {
      frame++; now = c.now; dt = clamp(now - last, 0, 0.12); last = now; env.time = now; env.ground = c.y; const cam = c.engine.camera, S = c.seen; herd.eye.copy(cam.position); herd.px = c.engine.renderer.domElement.height / (2 * Math.tan((cam.fov * Math.PI) / 360)); herd.begin();
      for (const f of c.state.foes) { if (!large(f.type)) continue; let v = views.get(f.id); if (v && v.type !== f.type) { views.delete(f.id); v = undefined; } v ??= make(f.id, f.type); if (v.death >= 0) continue; v.seen = frame; const x = f.px + (f.x - f.px) * c.alpha, z = f.pz + (f.z - f.pz) * c.alpha; sync(v, f, c, x, z); if (Math.abs(x - S.x) < S.hx + 9 * v.scale && Math.abs(z - S.z) < S.hz + 9 * v.scale) { herd.add(v, env); shade(v, 1); dress(v, f.mark); } }
      for (const [id, v] of views) if (v.seen !== frame) { if (v.death >= 0 ? dying(v) : (v.gate = 0, (v.stage += dt) < 0.25)) { if (v.death < 0) { v.scale *= Math.exp(-14 * dt); herd.add(v, env); } } else { views.delete(id); trails.delete(id); } } for (const s of c.state.shrines) if (s.kind === 'stall') bird(-1 - s.id, s.x + 1.7, s.z + 0.55, s.state === 'busy' || !!c.state.shop, c, null); for (const h of c.state.helpers) if (h.kind === 'magpie') bird(h.id, h.px + (h.x - h.px) * c.alpha, h.pz + (h.z - h.pz) * c.alpha, !!c.state.shop, c, h.moving > 0.1 ? h.dir : null); for (const [id, v] of birds) if (v.seen !== frame) birds.delete(id); herd.end();
    },
    onEvent(e: SwarmEvent, c) { if (e.e !== 'die' || !large(e.type)) return; let v = views.get(e.id); if (!v) { v = make(e.id, e.type); v.x = e.x; v.z = e.z; v.yaw = e.dir; v.y = c.y(e.x, e.z); v.scale = e.scale * pestScale(e.type); v.fresh = false; v.age = 9; } if (v.death < 0) { v.death = 0; v.stage = 0; v.age = Math.max(v.age, 9); } },
    dispose() { herd.dispose(); views.clear(); },
  };
}
