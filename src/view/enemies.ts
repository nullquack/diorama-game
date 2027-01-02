/**
 * Monsters: turns GameState.enemies into living creatures. Sculpts live in ./pests/models, shading in ./pests/shader, what is drawn around them in ./pests/overlay.
 * Everything that hangs on a monster is hung up here and only here: health, element, brackets of whoever aims, bubbles and stars, the ring and the line under a flyer, the frost prints of a shade, the toad. Two boards
 * are read for it (view/boards.ts): `aimUi` says who will be hit, `pauseUi` who stands still for a moment because something heavy has landed.
 */
import { clamp, clamp01, damp, lerp, lerpAngle, wrapAngle } from '@/core/math';
import { ENEMIES } from '@/content/enemies';
import { ELEMENTS } from '@/sim/types';
import { Path } from '@/sim/path';
import { EF, TICK, type Enemy, type EnemyId, type SimEvent } from '@/sim/types';
import { aimUi, pauseUi, skyUi } from './boards';
import { vfxSettings } from './fx/common';
import { gateIndex, gateLift, gateShown, gateSize } from './gates-emerge';
import { Crowd } from './pests/crowd';
import { ease, POP } from './pests/anim';
import { face } from './pests/faces';
import { frostPrints, PRINT } from './pests/models/gloom';
import { Ground, Ice, Marks, MK, Plumb } from './pests/overlay';
import { pestModel } from './pests';
import { Rig } from './pests/rig';
import { hex } from './pests/sculpt';
import { pestScale } from './pests/size';
import { TOAD, tintOf, toadModel, toadSize } from './pests/toad';
import { PestView, type PoseEnv } from './pests/types';
import type { ViewCtx, ViewSystem } from './types';

const isBoss = (t: EnemyId): boolean => !!ENEMIES[t].boss, isAir = (t: EnemyId): boolean => ENEMIES[t].alt > 0;
const KIN: Partial<Record<EnemyId, EnemyId[]>> = { dustbunny: ['dustling'], spider: ['spiderling'], hawkmoth: ['moth'], dragon: ['bats'], balloon: ['beetle'] };
/** share of health at which a boss changes: must follow sim/bosses.ts and sim/monsters/dragon.ts */
const PHASES: Partial<Record<EnemyId, number[]>> = { spider: [0.6, 0.28], centipede: [0.75, 0.5, 0.25], mouse: [0.62, 0.3], hawkmoth: [0.65, 0.32], dragon: [0.62, 0.30] };
/** a hit shows for one bright frame and a short stagger, then the pest is left in peace this long, so a beam does not make it flicker */
const CALM = 0.42, FLASH = 0.055, STAGGER = 0.30; /** when a whole flock is hit at once only so many light up, the rest just stagger: no flash the size of the road */ const BRIGHT = 4;
/** brackets close in so many seconds, no more than so many at once; they come with the preview on the ground (view/aim.ts) and not before */ const CLOSE = 0.09, MOST = 80, SHOW = 0.09;
/** an element lasts this long (MARK in sim/elements.ts), half as much again on the weak, half of it on the tough, and blinks twice in its last second. With more than CROWD of them only the large, the near and every third show theirs */ const WEARS = 4, CROWD = 60, NEAR = 9;
/** circling over the Hearth: from so many on they have no lines any more */ const CIRCLE = 8;
/** hit pause: white for so long, and how fast the place catches up afterwards (nine tenths in 90 ms) */ const WHITE = 0.034, CATCH = 27;
const seedOf = (id: number): number => { let n = Math.imul(id ^ 0x5bd1e995, 0x27d4eb2d); n = Math.imul(n ^ (n >>> 15), 0x85ebca6b); return ((n ^ (n >>> 13)) >>> 0) / 4294967296; };

// shared by all pests of one frame, so that nothing is allocated per pest: the flags looked at and the time step
let F = 0, KD = 0, lit = 0;
const on = (bit: number, f = F): number => (f & bit ? 1 : 0), to = (now: number, goal: number, r = 9): number => now + (goal - now) * (1 - Math.exp(-r * KD));

export interface EnemiesView extends ViewSystem { /** for tests: posed bone texels this frame and the eased state per id */ debug: { readonly data: Float32Array; readonly used: number; view(id: number): PestView | undefined } }
export function createEnemies(ctx: ViewCtx): EnemiesView {
  const crowd = new Crowd(new Rig()), ground = new Ground(), marks = new Marks(), ice = new Ice(), plumb = new Plumb(), scene = ctx.engine.scene;
  scene.add(crowd.group, ground.mesh, marks.mesh, ice.mesh, plumb.mesh); crowd.fine = (t) => (t === TOAD ? toadModel('fine') : pestModel(t, 'fine'));
  // sculpt what this diorama will need up front, anything else on first sight
  const R = ctx.def.roster, want = new Set<EnemyId>([...R.intro.map((i) => i.enemy), R.miniboss.enemy, R.boss.enemy]); for (const t of [...want]) for (const k of KIN[t] ?? []) want.add(k);
  for (const t of want) crowd.ensure(pestModel(t));

  const views = new Map<number, PestView>(), pool: PestView[] = []; let frame = 0, last = ctx.now;
  const roads = (ctx.def.paths ?? []).map((p, i) => new Path(p.pts, p.width, i));
  const env: PoseEnv = { ground: ctx.y, time: 0 };
  const make = (id: number, type: EnemyId): PestView => { const v = pool.pop() ?? new PestView(); Object.assign(v, FRESH); v.id = id; v.type = type; v.model = pestModel(type); v.seed = seedOf(id); v.mem = null; v.fresh = true; v.clock = v.seed * 40; v.deathDir = v.seed > 0.5 ? 1 : -1; views.set(id, v); return v; };

  function sync(v: PestView, e: Enemy, c: ViewCtx, dt: number): void {
    const a = c.alpha, f = e.flags, k = v.fresh ? 1e3 : 1, boss = isBoss(e.type), air = isAir(e.type), toad = on(EF.TOAD, f); let x = e.px + (e.x - e.px) * a, z = e.pz + (e.z - e.pz) * a; F = f; KD = k * dt;
    if (!v.fresh && caught(v)) { const dx = v.x - x, dz = v.z - z; if (dx * dx + dz * dz < 9) { v.offX = dx; v.offZ = dz; } v.hp = e.hp / Math.max(1, e.maxHp); v.hurt = 0; v.seenHit = e.hitT; v.hurtT = c.now - FLASH * 1.05; v.dt = 0; return; } // it stands still, the rules do not
    if (v.offX || v.offZ) { const q = Math.exp(-CATCH * dt); v.offX *= q; v.offZ *= q; if (Math.abs(v.offX) + Math.abs(v.offZ) < 0.002) v.offX = v.offZ = 0; x += v.offX; z += v.offZ; } const behind = Math.hypot(v.offX, v.offZ);
    if (toad !== v.toad) { if (!v.fresh) puff(v.x, v.y + 0.35, v.z, 0.95, toad ? '#8cf05a' : v.model.dust, 0.42, 0, v.seed); v.toad = toad; v.model = toad ? toadModel() : pestModel(e.type); v.tint = toad ? tintOf(e.type) : 0; v.mem = null; } const m = v.model;
    v.age = Math.max(0, c.now - e.bornT); v.scale = e.scale * (toad ? toadSize(pestModel(e.type).half) : pestScale(e.type)); v.hp = e.hp / Math.max(1, e.maxHp);
    v.speed = e.speed; const moved = Math.hypot(e.x - e.px, e.z - e.pz) / TICK; v.run = damp(v.run, clamp01(moved / 1.2), 9 * k, dt); v.walk = e.walk - moved * TICK * (1 - a) - behind;
    v.s = e.s - e.speed * TICK * (1 - a) - behind; v.lane = e.lane; v.road = roads[e.path] ?? null; v.gate = gateIndex(!!m.flying, e.path, v.s, e.type === 'centipede' ? 10 : m.half * v.scale); if (v.gate) { v.age = Math.max(v.age, 1); v.scale *= gateSize(e.type, v.gate, v.s); } // through a gate nobody grows out of the ground
    const yaw = lerpAngle(e.pdir, e.dir, a), ny = v.fresh ? yaw : lerpAngle(v.yaw, yaw, 1 - Math.exp(-14 * dt)); v.turn = dt > 1e-4 ? damp(v.turn, clamp(wrapAngle(ny - v.yaw) / dt, -6, 6), 8, dt) : v.turn; v.yaw = ny;
    v.frozen = to(v.frozen, on(EF.FROZEN), f & EF.FROZEN ? 22 : 10); v.slow = to(v.slow, on(EF.SLOWED)); v.frost = Math.max(v.frozen, (m.flying ? 0.08 : 0.24) * v.slow); v.burn = to(v.burn, on(EF.BURNING), 7); v.poison = to(v.poison, on(EF.POISONED), 6); v.sleep = to(v.sleep, on(EF.ASLEEP), 5); v.stun = to(v.stun, on(EF.STUNNED)); v.dazzle = to(v.dazzle, on(EF.DAZZLED), 5); v.hurry = to(v.hurry, on(EF.HURRY), 4); v.loot = to(v.loot, on(EF.LOADED), 8);
    v.shield = v.type === 'larva' ? clamp01(e.shield / Math.max(1, e.maxShield)) : e.maxShield > 0 ? damp(v.shield, e.shield > 0 ? 0.35 + 0.65 * clamp01(e.shield / e.maxShield) : 0, 8 * k, dt) : on(EF.SHIELDED);
    if (e.mark !== 0) { if (e.mark !== v.mark || v.markW < 0.05) v.markT = c.now; v.mark = e.mark; v.markW = v.fresh ? 1 : Math.min(1, v.markW + dt / 0.1); } else v.markW = Math.max(0, v.markW - dt / 0.12);
    v.held = e.held; v.guard = e.type === 'knight' ? to(v.guard ?? 1, on(EF.GUARD), 10) : undefined; if (v.knock >= 0) v.knock = v.knock > 0.34 ? -1 : v.knock + dt; v.air = air && !toad ? 1 : 0; const low = air ? on(EF.LOW) : 0; if (low && v.low < 0.02) v.lowT = c.now; v.low = low || v.low > 0.02 ? to(v.low, low, 14) : 0;
    v.veil = e.type !== 'shade' || toad ? 0 : f & EF.HIDDEN ? Math.min(1, v.veil + k * dt / 0.35) : to(v.veil, 0, 40); v.elite = on(EF.ELITE); v.stitch = to(v.stitch, on(EF.STITCHED)); v.brittle = to(v.brittle, on(EF.BRITTLE)); v.confuse = to(v.confuse, on(EF.CONFUSED)); v.attack = to(v.attack, e.act === 'jam' ? 0 : Math.max(on(EF.ATTACKING), e.act === 'chew' ? 1 : 0), 12); v.curl = to(v.curl, on(EF.ROLLING), 8); v.burrow = to(v.burrow, on(EF.BURROWED), 5); v.heal = to(v.heal, on(EF.HEALING), 6);
    const ph = PHASES[e.type]; if (ph) { let n = 0; for (const q of ph) if (v.hp < q) n++; v.phase = to(v.phase, n / ph.length, 2.2); }
    const act = e.act ?? ''; if (act) { v.act = act; v.actP = clamp01((c.now - e.actT) / Math.max(0.05, e.actD)); v.actW = damp(v.actW, 1, 14 * k, dt); } else { v.actP = 1; v.actW = damp(v.actW, 0, 7 * k, dt); if (v.actW < 0.01) v.act = ''; }
    v.glow = to(v.glow, Math.max(v.heal, boss && act ? 0.8 : 0), 6);
    if (e.hitT > v.seenHit) { v.seenHit = e.hitT; if (e.hitT > v.hurtT + CALM && c.now - e.hitT < 0.2) v.hurtT = lit < BRIGHT ? c.now : c.now - FLASH * 1.05; } const ha = c.now - v.hurtT; v.hit = ha >= 0 && ha < FLASH ? (boss ? 0.40 : 0.60) : 0; if (v.hit) lit++; v.hurt = ha >= 0 && ha < STAGGER ? (1 - ha / STAGGER) * (boss ? 0.45 : 1) : 0;
    const rate = (1 - on(EF.FROZEN)) * (1 - 0.6 * v.sleep) * (1 - 0.4 * v.slow) * (1 + 0.25 * v.hurry); v.dt = dt * rate; v.clock += v.dt;
    // ground contact and slope
    const s = Math.sin(v.yaw), q = Math.cos(v.yaw), h = m.half * v.scale, w = h * 0.7, yF = c.y(x + s * h, z + q * h), yB = c.y(x - s * h, z - q * h);
    if (m.flying || e.alt > 0.05) { const g = Math.max((yF + yB) * 0.5, c.def.waterY ?? -1e3); v.alt = v.fresh ? e.alt : damp(v.alt, e.alt, 5, dt); v.y = gateLift(v.gate, v.s, v.fresh ? g + v.alt : damp(v.y, g + v.alt, 7, dt)); v.pitch = damp(v.pitch, 0, 5, dt); v.roll = damp(v.roll, clamp(-v.turn * 0.22, -0.6, 0.6), 5, dt); }
    else { const yL = c.y(x + q * w, z - s * w), yR = c.y(x - q * w, z + s * w), g = (yF + yB + yL + yR) * 0.25, cy = c.y(x, z); v.alt = 0; v.y = Math.max(g, lerp(g, cy, 0.6)); v.pitch = damp(v.pitch, -Math.atan2(yF - yB, 2 * h), 12 * k, dt); v.roll = damp(v.roll, Math.atan2(yL - yR, 2 * w), 12 * k, dt); }
    v.x = x; v.z = z; sway(v, dt); face(v, dt); v.fresh = false;
  }
  /** locks and feelers lag behind the body */
  function sway(v: PestView, dt: number): void {
    if (v.fresh || dt < 1e-4) { v.lx = v.x; v.ly = v.y; v.lz = v.z; return; } const n = Math.min(6, Math.ceil(dt * 120)), h = dt / n, T = 0.10, ux = clamp(((v.x - v.lx) / dt) * T, -1.2, 1.2), uy = clamp(((v.y - v.ly) / dt) * T, -1, 1), uz = clamp(((v.z - v.lz) / dt) * T, -1.2, 1.2); v.lx = v.x; v.ly = v.y; v.lz = v.z;
    for (let i = 0; i < n; i++) { v.vx += (-(v.swX + ux) * 90 - v.vx * 9) * h; v.vy += (-(v.swY + uy) * 90 - v.vy * 9) * h; v.vz += (-(v.swZ + uz) * 90 - v.vz * 9) * h; v.swX = clamp(v.swX + v.vx * h, -1.5, 1.5); v.swY = clamp(v.swY + v.vy * h, -1.5, 1.5); v.swZ = clamp(v.swZ + v.vz * h, -1.5, 1.5); }
  }
  /** Small ones: flat, up, puff. Big ones play their last scene and go in a row of puffs. */
  function dying(v: PestView, c: ViewCtx, dt: number): boolean {
    const m = v.model, big = isBoss(v.type), pop = m.dieDur, slow = !big && v.type === 'stag' ? POP / 0.40 : 1; if (caught(v)) dt = 0; v.death += dt; v.dt = dt; v.clock += dt; const t = v.death * slow;
    if (dt > 0) v.hit = v.death < FLASH ? 0.5 : 0; v.hurt = 0; v.frozen = v.frost = damp(v.frost, 0, 12, dt); v.run = damp(v.run, 0, 10, dt); v.attack = 0; v.actW = damp(v.actW, 0, 10, dt); v.sleep = v.stun = v.confuse = v.dazzle = v.veil = 0; v.markW = Math.max(0, v.markW - dt * 8); v.phase = big ? damp(v.phase, 0, 2, dt) : 0; face(v, dt);
    if (big && v.stage < 1 && v.death > pop * 0.45) { v.stage = 1; const g = c.y(v.x, v.z), bl = m.blobs?.(v), s = v.scale; for (let i = 0; i < 7; i++) { const o = (i / 6 - 0.5) * 2 * m.half * s, q = Math.floor((i / 6) * ((bl?.length ?? 4) / 4 - 1)) * 4; puff(bl ? bl[q] : v.x + Math.sin(v.yaw) * o, (bl ? bl[q + 1] : m.flying ? g : v.y) + 0.7 * s, bl ? bl[q + 2] : v.z + Math.cos(v.yaw) * o, 1.5 * s, i % 2 ? m.dust2 : m.dust, 0.7, i * ((pop * 0.55) / 7), i / 7); } }
    if (v.death < pop) { const real = v.death; v.death = big ? real : t; if (big) v.scale = lerp(v.scale, v.scale * Math.exp(-7 * dt), real > pop - 0.35 ? 1 : 0); crowd.add(v, env); shade(v, big ? 1 - ease((real - pop + 0.35) / 0.35) : 1); v.death = real; return true; }
    const fell = v.air > 0 && pop > 0.3; /* those who take their time go down first */ if (!big) puff(v.x, fell ? Math.max(c.y(v.x, v.z), ctx.def.waterY ?? -1e3) + 0.3 : v.y + (m.flying ? 0.15 : 0.36 * m.top) * v.scale, v.z, (0.35 + 0.62 * Math.max(m.foot[0], 0.55 * m.top)) * v.scale * 1.15, m.dust, 0.42, 0, v.seed); return false;
  }
  /** Reached the Lamp or removed without a kill: a blink and gone. */
  function leaving(v: PestView, dt: number): boolean { v.dt = dt; v.clock += dt; v.stage += dt; v.scale *= Math.exp(-14 * dt); if (v.stage > 0.22) return false; crowd.add(v, env); return true; }

  // ---- puffs: short lived, no allocation once the pool is warm
  interface Puff { x: number; y: number; z: number; r: number; c: readonly number[]; t: number; dur: number; wait: number; seed: number }
  const puffs: Puff[] = [], spare: Puff[] = [];
  function puff(x: number, y: number, z: number, r: number, color: string, dur: number, wait: number, seed: number): void { if (puffs.length > 90) return; const p = spare.pop() ?? ({} as Puff); p.x = x; p.y = y; p.z = z; p.r = r; p.c = hex(color); p.t = 0; p.dur = dur; p.wait = wait; p.seed = seed; puffs.push(p); }

  const print = (x: number, y: number, z: number, yaw: number, a: number): void => ground.print(x, y, z, yaw, PRINT.rx * 1.35, PRINT.rz * 1.35, a);
  /** What lies on the ground under it. Whoever flies has a round shadow right below, with a rose ring round it and a line up to the belly: where it is, how high, and whether anybody down here can reach it (docs/round4/monsters.md, 12.9). */
  function shade(v: PestView, k = 1): void {
    const m = v.model, s = v.scale, land = env.ground(v.x, v.z), sea = ctx.def.waterY ?? -1e3, floor = Math.max(land, sea), up = Math.max(0, v.y - floor), seen = gateShown(v.gate, v.s); if (v.type === 'shade' && v.mem && !v.toad) frostPrints(v, print); v.over = up;
    let a = 0.40 * k * (1 - v.burrow) * (1 - 0.85 * v.veil) * clamp01(v.age * 3) * seen, rx = m.foot[0] * 1.12 * s, rz = m.foot[1] * 1.08 * s; if (a < 0.02) return;
    if (v.air > 0) {
      const R = ENEMIES[v.type].radius * s, r = 0.62 * R + 0.12 * up, full = k * seen, boss = isBoss(v.type); a = full * 0.62; if (v.death >= 0) { ground.add(v.x, floor, v.z, 0, r, r, 0, a); return; }
      if (v.type === 'bats' && v.id % 3 && v.low < 0.5 && v.elite < 0.5) { ground.add(v.x, floor, v.z, 0, r * 0.8, r * 0.8, 0, a); return; } // a flock would become a fence
      const gx = land > sea ? env.ground(v.x + 0.5, v.z) - env.ground(v.x - 0.5, v.z) : 0, gz = land > sea ? env.ground(v.x, v.z + 0.5) - env.ground(v.x, v.z - 0.5) : 0, lean = Math.min(1.2, Math.hypot(gx, gz)), low = v.low > 0.5; // the ring lies as the ground lies
      ground.air(v.x, floor, v.z, r, low ? 'broken' : skyUi.filled === v.id || (v.aim > 0 && v.aimMode !== 2) ? 'filled' : 'ring', full, Math.atan2(gx, gz), -lean); if (v.elite > 0.5) ground.add(v.x, floor + 0.01, v.z, 0, r * 0.95, r * 0.95, 0, -0.85 * full);
      const rope = v.type === 'balloon' && v.act === 'summon'; if (!low && (rope || circling < CIRCLE || v.ringed < 0.5)) plumb.add(v.x, v.z, floor + 0.04, v.y + (boss ? 0.2 : v.type === 'balloon' ? 0.12 : 0.02) * s, (v.elite > 0.5 ? -1 : 1) * (rope ? 1 : 0.6) * full, boss ? 0.11 : rope ? 0.07 : 0.05, rope);
      return;
    }
    const y = up > 0.3 ? floor : v.y; if (up > 0.3) { a *= 0.9; rx *= 0.9; rz *= 0.9; } // lifted, thrown, let down on a rope: the shadow stays below
    const bl = m.blobs?.(v); if (bl) { for (let i = 4; i < bl.length; i += 8) ground.add(bl[i], bl[i + 1], bl[i + 2], bl[i + 3], rx, rz, 0, a * (v.gate ? gateShown(v.gate, v.s - 0.46 - (i / 4) * 0.4) : 1)); return; }
    ground.add(v.x, y, v.z, v.yaw, rx, rz, up > 0.3 ? 0 : Math.tan(v.pitch), a); if (v.elite > 0.5) { const q = Math.max(rx, rz) * 1.35 + 0.14; ground.add(v.x, y + 0.01, v.z, 0, q, q, 0, -a * 2.2); }
  }
  /** everything drawn around a living pest; the rig still stands at it */
  function dress(v: PestView, e: Enemy): void {
    const m = v.model, s = v.scale, seen = gateShown(v.gate, v.s); if (seen < 0.05) return; const boss = isBoss(v.type), gone = (e.flags & EF.HIDDEN) !== 0, H = m.head, r = crowd.rig.pt(H[0], H[1], H[2], H[3]), hx = r.px, hy = r.py, hz = r.pz, size = clamp(m.half * 0.75, 0.34, 1.1) * s, mid = v.y + (m.flying ? 0.05 : 0.34 * m.top) * s, girth = Math.max(m.foot[0], 0.5 * m.top) * s;
    const full = e.hp >= e.maxHp && (e.maxShield <= 0 || e.shield >= e.maxShield); v.lag = v.lag < v.hp ? v.hp : damp(v.lag, v.hp, 4, Math.max(v.dt, 0.004));
    const bar = !full && !boss && !gone && v.burrow < 0.5, above = v.y + (m.top + (v.toad ? 0.36 : 0.10)) * s /* over its hat */, hw = clamp(m.half * 0.74, 0.30, 0.72) * Math.sqrt(s), px = Math.hypot(v.x - crowd.eye.x, v.y - crowd.eye.y, v.z - crowd.eye.z) / Math.max(1, crowd.px);
    if (bar) marks.add(MK.bar, v.x, above, v.z, hw, seen, 0, 0.7, v.hp, v.lag, e.maxShield > 0 ? e.shield / e.maxShield : 0, v.elite);
    if (v.markW > 0.02 && !gone) { worn++; if (many <= CROWD || boss || v.elite > 0.5 || v.id % 3 === 0 || (v.x - mine.x) ** 2 + (v.z - mine.z) ** 2 < NEAR * NEAR) { // left of the health, or alone above the head
      const D = ENEMIES[v.type], el = ELEMENTS[v.mark], life = WEARS * (D.weak === el ? 1.5 : D.tough === el ? 0.5 : 1), left = Math.max(v.markT, e.hitT) + life - now.now, blink = left < 1 && left > 0 && (left * 2) % 1 > 0.62 ? 0.15 : 1; // a hit may have renewed it: rather blink too late than for nothing
      const h = Math.max(boss ? 0.275 : 0.16, 7 * px), W = Math.max(hw, 9 * px), side = bar ? W + h * 0.85 : 0, rise = bar ? 0.5 * hw : boss ? 0.35 : h * 0.9, pop = v.markW < 1 ? v.markW * (1.9 - 0.9 * v.markW) : 1;
      marks.add(MK.mark, v.x - eyeR[0] * side + eyeU[0] * rise, above - eyeR[1] * side + eyeU[1] * rise, v.z - eyeR[2] * side + eyeU[2] * rise, h * pop, seen * blink, v.seed, 0.72, v.mark); } }
    if (v.burrow > 0.6) return;
    if (v.aim > 0) marks.add(MK.aim, v.x, v.y + (m.flying ? 0.05 : 0.46 * m.top) * s, v.z, Math.max(girth, 9 * px) * (1.5 - 0.25 * v.aim), 1, v.seed, 0.6, v.aimGold, v.aimMode, aimed.show);
    if (v.low > 0.5 && v.air > 0 && now.now - v.lowT < 1) { const t = now.now - v.lowT; marks.add(MK.foot, v.x, above + 0.34, v.z, Math.max(0.30, 11 * px) * (t < 0.1 ? 0.5 + 5 * t : 1), clamp01((1 - t) * 6), v.seed, 1); }
    if (v.knock >= 0 && v.knock < 0.34) marks.add(MK.knock, v.x + Math.sin(v.yaw) * 0.52 * s, v.y + 0.66 * s, v.z + Math.cos(v.yaw) * 0.52 * s, 0.62 * s, 1, v.seed, 0.5, v.knock / 0.34);
    if (v.frozen > 0.02) { const g = m.flying ? v.y - 0.5 * m.top * s : v.y, bl = m.blobs?.(v), k = boss ? 0.5 : 1; if (bl) { for (let i = 4; i < bl.length; i += 12) ice.add(bl[i], bl[i + 1], bl[i + 2], bl[i + 3] + i, 0.95 * s, 0.75 * s, 0.75 * s, v.frozen); } else ice.add(v.x, g, v.z, v.yaw + 0.3, (Math.min(m.foot[0], 0.9) + 0.16) * s * 1.12, (m.top * (boss ? 0.5 : 0.92) + 0.05) * s, (m.foot[1] * k + 0.18) * s * 1.10, v.frozen); }
    if (v.sleep > 0.3) marks.add(MK.bubble, hx, hy - 0.10 * s, hz, 0.34 * Math.sqrt(s) * (boss ? 2 : 1), v.sleep, v.seed, 1.0 * s); else if (v.stun > 0.3) marks.add(MK.stars, hx, hy + 0.10 * s, hz, size * 0.85, v.stun, v.seed, 0.7); else if (v.confuse > 0.3) marks.add(MK.what, hx + 0.12, hy + 0.34 * s, hz, 0.30 * Math.sqrt(s) * (boss ? 1.8 : 1), v.confuse, v.seed, 0.7); else if (v.dazzle > 0.3) marks.add(MK.dazzle, hx, hy + 0.02, hz, size * 0.95, v.dazzle * 0.9, v.seed, 0.9);
    if (v.burn > 0.05) { const n = boss ? 3 : 1; for (let i = 0; i < n; i++) { const o = n > 1 ? (i - 1) * 0.55 * m.half * s : 0; marks.add(MK.flame, v.x + Math.sin(v.yaw) * o, mid + girth * 0.55, v.z + Math.cos(v.yaw) * o, girth * (boss ? 0.6 : 0.95) * (0.6 + 0.4 * v.burn), v.burn, v.seed + i * 0.37, girth * 0.5); } }
    if (v.poison > 0.05) marks.add(MK.poison, v.x, mid + girth * 0.55, v.z, girth * (boss ? 0.8 : 1.05), v.poison, v.seed, girth * 1.2);
    if (v.elite > 0.5) marks.add(MK.glint, v.x, mid + 0.1, v.z, girth * 1.35, seen, v.seed, girth); if (v.heal > 0.1) marks.add(MK.heal, v.x, mid + 0.2, v.z, girth * 1.0, v.heal, v.seed, girth);
  }

  // ---- who is aimed at, and who stands still
  const aimed = { ids: new Map<number, number>(), /** 0..1, as the preview on the ground */ show: 1, still: false }; const put = (ids: readonly number[] | undefined, code: number): void => { if (ids) for (const id of ids) aimed.ids.set(id, code); };
  /** mode + 4 when golden: 0 four corners, 1 the two lower ones, 2 a shield in the way */
  function readAim(c: ViewCtx): void {
    const u = aimUi, M = u.more, A = aimed.ids; A.clear(); aimed.show = 1; aimed.still = vfxSettings.reduceFlashes || (typeof document !== 'undefined' && document.documentElement.classList.contains('v-calm'));
    if (u.lock > 0) A.set(u.lock, M?.shield ? 2 : 1); if (!u.slot) { put(M?.again.inside, 1); return; }
    if (M) aimed.show = clamp01((M.t - SHOW) / 0.07); put(u.inside, 0); put(M?.also, 1); put(M?.gold, 4);
    if (A.size > MOST && u.l) { const { x, z } = u.l, near: [number, number][] = []; for (const e of c.state.enemies) if (A.has(e.id) && !isBoss(e.type) && !(e.flags & EF.ELITE)) near.push([(e.x - x) ** 2 + (e.z - z) ** 2, e.id]); near.sort((p, q) => p[0] - q[0]); for (let i = MOST; i < near.length; i++) A.delete(near[i][1]); }
  }
  function aimAt(v: PestView, e: Enemy, dt: number): void {
    const q = e.flags & (EF.HIDDEN | EF.INSIDE | EF.FRESH | EF.BURROWED) || aimed.show <= 0 ? undefined : aimed.ids.get(e.id); if (q === undefined) { v.aim = 0; return; }
    v.aimGold = q > 3 ? 1 : 0; v.aimMode = q & 3; v.aim = aimed.still ? 1 : Math.min(1, v.aim + Math.max(dt, 0.001) / CLOSE);
  }
  /** hit pause: nothing of it moves, and for two pictures it is white */
  let clock = 0; function caught(v: PestView): boolean { if (pauseUi.until <= clock || !pauseUi.ids.has(v.id)) { v.stopped = false; return false; } if (!v.stopped) { v.stopped = true; v.pauseT = clock; } v.hit = clock - v.pauseT < WHITE && !vfxSettings.reduceFlashes ? 0.8 : 0; return true; }

  const eyeR = [1, 0, 0], eyeU = [0, 1, 0], mine = { x: 1e6, z: 1e6 }, lamp = ctx.def.lamp; let worn = 0, many = 0, circling = 0, circle = 0;
  let now = ctx, step = 0;
  /** those the sim no longer knows: play their exit, then keep the view for the next one */
  const reap = (v: PestView, id: number): void => { if (v.seen === frame || (v.death >= 0 ? dying(v, now, step) : leaving(v, step))) return; views.delete(id); if (pool.length < 256) pool.push(v); };
  return {
    update(c) {
      frame++; const dt = clamp(c.now - last, 0, 0.12); last = c.now; env.time = c.now; env.ground = c.y;
      const cam = c.engine.camera; crowd.eye.copy(cam.position); crowd.px = c.engine.renderer.domElement.height / (2 * Math.tan((cam.fov * Math.PI) / 360)); marks.px.value = plumb.px.value = crowd.px; clock = c.engine.time ?? 0; const E = cam.matrixWorld.elements; for (let i = 0; i < 3; i++) { eyeR[i] = E[i]; eyeU[i] = E[4 + i]; }
      now = c; readAim(c); const me = c.state.heroes?.[c.localSlots?.[0] ?? 0]; mine.x = me?.x ?? 1e6; mine.z = me?.z ?? 1e6; many = worn; worn = 0; circling = circle; circle = 0;
      lit = 0; crowd.begin(); ground.begin(); marks.begin(); ice.begin(); plumb.begin();
      for (const e of c.state.enemies) {
        let v = views.get(e.id); if (!v || v.type !== e.type) v = make(e.id, e.type); if (v.death >= 0) continue; v.stage = 0; sync(v, e, c, dt); v.seen = frame; if (e.flags & EF.INSIDE && !v.gate) continue; // deep in the dark: gates-emerge hides what is behind the mouth
        aimAt(v, e, dt); if (v.air && lamp) { v.ringed = (v.x - lamp.x) ** 2 + (v.z - lamp.z) ** 2 < 64 ? 1 : 0; circle += v.ringed; }
        crowd.add(v, env); dress(v, e); shade(v);
      }
      step = dt; views.forEach(reap);
      for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i]; if (p.wait > 0) { p.wait -= dt; continue; } p.t += dt; if (p.t >= p.dur) { spare.push(p); puffs[i] = puffs[puffs.length - 1]; puffs.pop(); continue; } marks.add(MK.puff, p.x, p.y + p.t * 0.5, p.z, p.r * 1.3, 1, p.seed, p.r * 0.6, p.c[0], p.c[1], p.c[2], p.t / p.dur); }
      crowd.end(); ground.end(); marks.end(); ice.end(); plumb.end();
    },
    /** the toad has nobody who sculpts him beforehand */ warm() { toadModel(); return []; },
    onEvent(e: SimEvent, c) {
      if (e.e === 'die') { let v = views.get(e.id); if (!v) { v = make(e.id, e.type); v.x = e.x; v.z = e.z; v.yaw = e.dir; v.y = e.y; v.scale = e.scale * pestScale(e.type); v.alt = Math.max(0, e.y - c.y(e.x, e.z)); } if (v.death < 0) { v.death = 0; v.stage = 0; v.age = Math.max(v.age, 9); } }
      else if (e.e === 'hit' && e.g) { const v = views.get(e.id); if (v && (v.knock < 0 || v.knock > 0.14)) v.knock = 0; }
      else if (e.e === 'shieldbreak') { const v = views.get(e.id); if (v) v.hurtT = c.now; }
    },
    debug: { get data() { return crowd.data; }, get used() { return crowd.used; }, view: (id) => views.get(id) },
    dispose() { crowd.dispose(); ground.dispose(); marks.dispose(); ice.dispose(); plumb.dispose(); views.clear(); },
  };
}
/** values every recycled view starts from */
const FRESH = (() => { const { id: _i, type: _t, model: _m, mem: _n, ...rest } = new PestView() as PestView & Record<string, unknown>; return rest; })();
