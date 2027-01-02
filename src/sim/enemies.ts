/** What monsters do: out of the gate, along the road, queueing, burrowing, rolling, thieving, chewing. Nobody touches a Warden. Bosses add their fights in bosses.ts; whoever came later thinks in a file of its own (sim/monsters). */
import { clamp, lerpAngle, wrapAngle } from '@/core/math';
import { RULES } from '@/content/rules';
import { hurtSoldier } from './soldiers';
import { slide } from './move';
import { damageBarricade, jamTower, releaseTower } from './towers';
import { bossThink } from './bosses';
import { JAWS } from '@/content/lamp';
import { hurtLamp, jaws } from './lamp';
import { guarding, hidden, MONSTER_SIM } from './monsters';
import { FUSE } from './monsters/sapper';
import { GATE_GRACE } from './path';
import { isFree, stepStates } from './states';
import { lost } from './xp';
import type { EnemyId } from './types';
import { EF, Q, SEG, TICK, type Mob, type TowerX, type World } from './world';

const ps = { x: 0, z: 0, tx: 0, tz: 0 };
const LAMP_BITE = 1.5;
/** Earwigs: how far they see coins, how much fits, what they take from the purse beside the Lamp (flat, share, at most). */
export const THIEF = { see: 9, full: 14, purse: 8, share: 0.05, cap: 40, flee: 1.35 };
/** Hornets: how far they see towers, how long they sit on one, and how much faster they give up when a hero stands next to it. */
export const SABOTEUR = { see: 11, sit: 8, shake: 4, near: 3.2, rest: 7 };
/** The last ones out of a wave hurry; seconds to get up to speed, how much faster, and how much faster the last two are under fire. */
export const HURRY = { ramp: 3, mul: 2.6, hit: 1.6 };

export function updateMobs(w: World): void {
  const t = w.time; queue(w);
  for (const m of w.mobs) {
    if (m.dead) continue; const e = m.e; e.px = e.x; e.pz = e.z; e.pdir = e.dir;
    if (m.hold > 0) { m.hold -= TICK; e.speed = 0; e.flags = EF.INSIDE; continue; }   // a boss waits behind its gate
    // damage over time
    const muted = w.muted; w.muted = true; if (m.burnT > t) w.damage(m, m.burn * m.burnN * TICK, 'fire', m.burnBy, 0, false, true);   // what burns on its skin comes from no side: no door helps
    if (!m.dead && m.poisonT > t) w.damage(m, m.poison * TICK, 'smoke', m.poisonBy, 0, false, true);
    w.muted = muted; if (m.dead) continue; w.flushDot(m); const own = MONSTER_SIM[m.d.id]; own?.step?.(w, m); if (m.dead) continue; const xs = e.x, zs = e.z;
    if (e.act && t > e.actT + e.actD && e.act !== 'chew') e.act = '';
    if (m.atk > 0) m.atk -= TICK;
    const out = m.stunT > t || m.freezeT > t || m.sleepT > t, toad = m.toadT > t; if (toad) hop(w, m); const conf = m.confT > t; let flags = m.elite ? EF.ELITE : 0;
    let mul = m.aura; m.aura = 1; if (m.slowT > t && m.slow < mul) mul = m.slow; if (m.stitchT > t && mul > 0.5) mul = 0.5; mul = 1 - (1 - mul) * (0.25 + 0.75 * m.cc); if (toad && mul > TOAD) mul = TOAD;
    if (mul < 0.98) flags |= EF.SLOWED; if (m.freezeT > t) flags |= EF.FROZEN; if (m.stunT > t) flags |= EF.STUNNED; if (m.sleepT > t) flags |= EF.ASLEEP; if (m.burnT > t) flags |= EF.BURNING; if (m.poisonT > t) flags |= EF.POISONED; if (m.stitchT > t) flags |= EF.STITCHED; if (m.brittleT > t) flags |= EF.BRITTLE; if (conf) flags |= EF.CONFUSED; if (m.healT > t) flags |= EF.HEALING; if (e.shield > 0) flags |= EF.SHIELDED;
    if (m.dazzleT > t) flags |= EF.DAZZLED; if (m.inkT > t) flags |= EF.INKED; if (m.bag > 0) flags |= EF.LOADED; if (m.hurry > 1.05) flags |= EF.HURRY;
    if (m.blindT > t) flags |= EF.BLINDED; if (m.toadT > t) flags |= EF.TOAD; if (m.huntT > t) flags |= EF.HUNTED;
    let speed = out ? 0 : m.base * mul * m.haste * m.hurry; const brisk = m.path.brisk; if (brisk && !m.boss && m.mode === 'road' && !conf && e.s < brisk.to) speed *= 1 + (brisk.mul - 1) * Math.min(1, (brisk.to - e.s) / 6);
    if (m.inside || m.fresh) speed = m.inside ? Math.max(speed, Math.min(2.2, m.base * 1.6) * m.haste) : e.act === 'roar' ? 0 : speed;   // nobody dawdles in the doorway
    else if (m.turn > 0) speed = out ? 0 : m.base * JAWS.pace * Math.max(0.5, mul);
    /** a state may slow it, hold it, or carry it along by itself; then it has no thoughts of its own */ const led = m.inside || m.fresh ? speed : stepStates(w, m, speed); if (m.dead) continue;
    if (!m.inside && !m.fresh && led !== null) { const pace = led === speed ? 1 : speed > 0 ? led / speed : 0; if (!out && !toad && !(m.turn > 0)) speed = own ? own.think(w, m, speed, mul) : m.boss ? bossThink(w, m, speed) : think(w, m, speed, mul); speed = pace === 0 ? led : speed * pace; }
    if (m.dead) continue; if (!m.air && e.alt > 0.05) speed = 0;   // still falling: it walks when it stands
    // knockback and pushes walk the pest backwards
    let back = m.push; m.push = 0; if (m.kb > 0) { const k = Math.min(m.kb, Math.max(3, m.kb * 7) * TICK); m.kb -= k; if (m.kb < 0.02) m.kb = 0; back += k / TICK; }
    const x0 = e.px, z0 = e.pz; const v = speed - back;
    if (led === null) speed = 0; else if (m.turn > 0) turnStep(w, m, speed + back); else if (m.mode === 'road') roadStep(w, m, v, conf); else if (m.mode === 'flee') fleeStep(w, m, speed, back); else if (m.mode === 'lamp') { if (back > 0.5) { m.mode = 'road'; roadStep(w, m, -back, false); } else lampStep(w, m, out || toad); } else freeStep(w, m, speed, back);
    if (m.dead) continue; if (m.boss && m.plan) { e.x = xs; e.z = zs; }   // one who has come down for a whole round stays where that round has put it, whatever has been done to it
    if (m.held && (m.held.hp <= 0 || m.mode !== 'road')) m.held = null; if (m.held && (m.grip += TICK) >= GRIP.hold * GRIP.tired ** m.grips) { m.held = null; m.grip = 0; m.grips++; m.slipT = w.time + GRIP.free; } if (m.held) { flags |= EF.ATTACKING; if (!out && !toad && m.atk <= 0) { m.atk = 0.95; hurtSoldier(w, m.held, m.bite, m); } }
    if (m.block >= 0 || m.mode === 'lamp' || e.act === 'jam') flags |= EF.ATTACKING;
    if (m.inside && m.mode === 'road' && e.s > m.path.gate + m.r) { w.appear(m); if (m.boss) w.act(m, 'roar', 1.5); }
    if (m.fresh && e.s > m.path.gate + m.r + (m.boss ? 1.2 : GATE_GRACE)) m.fresh = false; if (m.inside) flags = (flags & EF.ELITE) | EF.INSIDE; else if (m.fresh) flags |= EF.FRESH;
    m.vx = (e.x - x0) / TICK; m.vz = (e.z - z0) / TICK; e.speed = Math.max(0, m.held || m.block >= 0 || m.mode === 'lamp' ? 0 : Math.min(speed, Math.hypot(m.vx, m.vz) + 0.3)); const walked = e.held === 2 ? 0 : Math.hypot(e.x - x0, e.z - z0); e.walk += walked;
    if (mul < 0.45 && walked < 0.02) flags |= EF.STUCK; if (m.roll > 0) flags |= EF.ROLLING; if (m.burrow > 0) flags |= EF.BURROWED;
    if (hidden(w, m)) flags |= EF.HIDDEN; if (guarding(w, m)) flags |= EF.GUARD; if (e.held === 2 || (m.air && !m.inside && !w.isAir(m))) flags |= EF.LOW; e.flags = flags;
    // altitude
    const alt = altitude(w, m, out); e.alt += clamp(alt - e.alt, -4.5 * TICK, 4 * TICK); const under = w.ground(e.x, e.z); m.y = (m.air ? Math.max(under, w.def.waterY ?? under) : under) + e.alt + m.h * 0.5;
    if (m.segs) trail(m);
  }
}
/** Out of the earth, now. */
export function surface(_w: World, m: Mob): void { m.burrow = 0; }
/** how fast a toad hops */ const TOAD = 0.3;
/** A toad does nothing but hop: what it was about to do is off, whatever it sat on is free. Armour and shield are the totem's business. */
function hop(w: World, m: Mob): void { m.roll = m.burrow = 0; if (m.seat || m.mode === 'raid') letGo(w, m); if (m.e.act) m.e.act = ''; }
/** Drops whatever it has or sits on: the loot, the crew, the tower, the one it is fighting. */
export function letGo(w: World, m: Mob): void {
  if (m.bag >= 1) { const v = m.bag; m.bag = 0; w.dropCoins(m.e.x, m.e.z, v, 0.7); } m.plan = null; if (m.seat) { const x = m.seat; m.seat = null; if (m.e.act === 'jam') m.e.act = ''; releaseTower(w, x); } m.prey = null; m.held = null; if (m.mode === 'raid' || m.mode === 'flee') m.mode = m.air || m.mode === 'raid' ? 'return' : 'road';
}
function altitude(w: World, m: Mob, out: boolean): number {
  const t = w.time; if (m.e.held === 2) return m.e.alt; /* thrown: the state knows how high */ if (m.burrow > 0) return -1.1; if (!m.air || m.toadT > t) return 0;
  const own = MONSTER_SIM[m.d.id]?.alt?.(w, m, out) ?? null; if (own !== null) return own; if (m.downT > t) return 0.3; if (out && !m.boss) return 0.5; if (m.inside) return m.d.alt;
  if (m.e.act === 'dive') return 0.5; if (m.mode === 'raid') return m.e.act === 'jam' ? 2.1 : m.d.alt;
  if (m.mode === 'lamp') return clamp(w.def.lamp.y - w.ground(m.e.x, m.e.z), m.d.alt * 0.8, 7) + Math.sin(w.time * 2.3 + m.ang * 3) * 0.35;
  return m.d.alt + Math.sin(w.time * 1.7 + m.ang) * 0.25;
}
/** Long bodies follow the head along the road; links still behind the gate cannot be hit. */
function trail(m: Mob): void { const s = m.segs!; let n = 0; for (let i = 0; i < SEG.n; i++) { const at = m.e.s - (i + 1) * SEG.gap * m.e.scale, p = m.path.at(Math.max(0, at), m.e.lane, ps); s[i * 2] = p.x; s[i * 2 + 1] = p.z; if (at > m.path.gate) n = i + 1; } m.segN = n; }

const GRIP = RULES.grip;
/** Softly keep pests on the same road from standing inside each other: shuffle sideways, and queue when there is no room. */
const lanes: Mob[][] = [];
/** one flock, no queue */ const LOOSE: ReadonlySet<EnemyId> = new Set<EnemyId>(['bats']);
function queue(w: World): void {
  const n = w.paths.length + w.airPaths.length; while (lanes.length < n) lanes.push([]); for (let i = 0; i < n; i++) lanes[i].length = 0;
  for (const m of w.mobs) { m.haste = 1; if (!m.dead && (m.mode === 'road' || (m.mode === 'lamp' && !m.air)) && m.burrow <= 0 && !m.boss && !LOOSE.has(m.d.id)) lanes[m.air ? w.paths.length + m.e.path : m.e.path].push(m); }
  for (const l of lanes) {
    if (l.length < 2) continue; l.sort((a, b) => b.e.s - a.e.s || a.e.id - b.e.id);
    for (let i = 1; i < l.length; i++) {
      const m = l[i]; const lim = Math.max(0.1, m.path.width * 0.5 - m.r * 0.8); let block = 1;
      for (let j = i - 1, c = 0; j >= 0 && c < 7; j--, c++) {
        const o = l[j], ds = o.e.s - m.e.s, rr = (m.r + o.r) * 0.92; if (ds > rr + 0.9) break; const dl = m.e.lane - o.e.lane, ad = Math.abs(dl);
        if (ad < rr) {
          const dir = ad < 0.02 ? (m.tie > o.tie ? 1 : -1) : Math.sign(dl); const push = (rr - ad) * 1.6 * TICK; m.laneT = clamp(m.laneT + dir * push * 1.4, -lim, lim); if (o.mode === 'road') o.laneT = clamp(o.laneT - dir * push * 0.6, -(o.path.width * 0.5 - o.r * 0.8), o.path.width * 0.5 - o.r * 0.8);
          if (o.held) { if (ds < rr) block = Math.min(block, GRIP.pass); } else if (ds < rr && o.e.speed < m.base) { const slow = o.e.speed / m.base; block = Math.min(block, ds < rr * 0.55 ? Math.min(0.35, slow) : Math.max(slow, (ds / rr) * 0.8)); if (o.block >= 0 || o.mode === 'lamp') block = Math.min(block, ds < rr * 0.85 ? 0.02 : 0.5); }
        }
      }
      if (m.roll <= 0) m.haste = Math.min(m.haste, m.d.id === 'sapper' ? Math.max(FUSE.pass, block) : block);
    }
  }
}
/** how much faster a flyer gets back to its route than it is flying or being thrown */ const DRIFT = 5;
/** Whoever was thrown out of its round about the Hearth, or comes from anywhere else, is not on its route yet: it gets there through the air, not in one leap. Only the new ones: the old flyers leap as they did in round three, as long as the golden runs stand for it. */
function drift(m: Mob, v: number): void { const e = m.e, dx = e.x - e.px, dz = e.z - e.pz, d = Math.hypot(dx, dz), lim = (Math.abs(v) + DRIFT) * TICK; if (d > lim) { e.x = e.px + (dx * lim) / d; e.z = e.pz + (dz * lim) / d; } }
function roadStep(w: World, m: Mob, v: number, conf: boolean): void {
  const e = m.e, L = m.path.length, mouth = m.path.gate + m.r; const lim = m.inside ? Math.max(0.05, m.path.gateW * 0.5 - m.r) : Math.max(0.1, m.path.width * 0.5 - m.r * 0.7); m.block = -1;
  if (conf) v = v > 0 ? -v * 0.85 : v; if (m.held && v > 0) v = 0;
  let s = Math.max(m.inside ? 0 : Math.min(e.s, mouth + 0.05), e.s + v * TICK);   // once out, no push carries it further back than the opening
  if (!m.air && m.burrow <= 0 && v >= 0) for (const b of w.towers) { // barricades
    if (b.t.type !== 'pins') continue; for (const k of b.blocks) { if (k.path !== e.path) continue; const stop = k.s - 0.55 - m.r; if (e.s <= stop + 0.7 && s >= stop) { s = Math.max(e.s, Math.min(s, stop)); if (s >= stop - 0.05) { m.block = b.t.id; atBarricade(w, m, b); } } }
  }
  if (s >= L - 1.2 - m.tie * 1.6 && v > 0) { m.mode = 'lamp'; m.atk = 0.7; if (!m.fed) { w.state.stats.leaked++; lost(w, m); } m.burrow = 0; m.roll = 0; }
  e.s = Math.min(L, s); e.lane += clamp(clamp(m.laneT, -lim, lim) - e.lane, -1.1 * TICK, 1.1 * TICK);
  const p = m.path.at(e.s, e.lane, ps); e.x = p.x; e.z = p.z; if (m.air && MONSTER_SIM[m.d.id]) drift(m, v); const want = m.held && m.d.id === 'knight' ? Math.atan2(m.held.x - e.x, m.held.z - e.z) : Math.atan2(p.tx, p.tz) + (conf && v < 0 ? Math.PI : 0); e.dir = wrapAngle(lerpAngle(e.dir, want, Math.min(1, TICK * 9)));
}
function atBarricade(w: World, m: Mob, b: TowerX): void {
  if (m.roll > 0) { m.roll = 0; m.ab = 5; damageBarricade(w, b, 34 * w.biteMul, m); w.stun(m, 0.6, 'stun'); return; }
  if (m.stunT > w.time || m.freezeT > w.time || m.sleepT > w.time || m.toadT > w.time) return;
  if (m.boss) return;   // bosses have their own table manners
  if (m.atk <= 0) { m.atk = 0.9; const muted = w.muted; w.muted = true; /* its thorns reach round every door */ damageBarricade(w, b, m.bite * (m.d.id === 'stag' ? 2.2 : 1), m); w.muted = muted; }
}
function lampStep(w: World, m: Mob, out: boolean): void {
  const e = m.e, s = w.state; const lx = w.lampX, lz = w.lampZ;
  if (m.air) { m.ang += (m.boss ? 0.55 : 1.3) * TICK * (m.tie > 0.5 ? 1 : -1); const R = (m.boss ? 3.4 : 1.7) + m.tie * 0.9; const tx = lx + Math.sin(m.ang) * R, tz = lz + Math.cos(m.ang) * R; if (!out) { const k = Math.min(1, TICK * 3); e.x += (tx - e.x) * k; e.z += (tz - e.z) * k; } e.dir = wrapAngle(lerpAngle(e.dir, Math.atan2(tx - e.x, tz - e.z), 0.15)); }
  else { const p = m.path.at(e.s, e.lane, ps); const k = Math.min(1, TICK * 6); e.x += (p.x - e.x) * k; e.z += (p.z - e.z) * k; e.lane += clamp(m.laneT - e.lane, -1.1 * TICK, 1.1 * TICK); e.dir = wrapAngle(lerpAngle(e.dir, Math.atan2(lx - e.x, lz - e.z), 0.12)); }
  if (out || m.atk > 0 || m.burrow > 0 || s.phase !== 'wave') return;
  if (m.d.id === 'earwig' && s.gold >= 1 && isFree(m)) {   // the purse stands beside the Lamp
    const k = Math.min(s.gold, Math.round(THIEF.purse + s.gold * THIEF.share), THIEF.cap); s.gold -= k; m.bag += k; w.act(m, 'steal', 0.5); w.emit({ e: 'steal', id: e.id, x: e.x, z: e.z, value: k }); goHome(w, m); return;
  }
  if (m.boss) {   // one large bite at a time, and everybody can see it coming
    if (!m.gnaw) { m.gnaw = w.time + JAWS.warn; m.ab = Math.max(m.ab, JAWS.warn + 1); m.ab2 = Math.max(m.ab2, JAWS.warn + 1); w.act(m, 'roar', JAWS.warn); w.emit({ e: 'tell', id: e.id, x: lx, z: lz, r: 2.6, dir: 0, len: 0, dur: JAWS.warn, towers: [] }); w.emit({ e: 'jaws', id: e.id, type: e.type, x: lx, z: lz, dur: JAWS.warn }); }
    else if (w.time >= m.gnaw) { const v = jaws(w); m.gnaw = 0; m.fed++; w.act(m, 'eat', 0.5); s.stats.lampBy[e.type] = (s.stats.lampBy[e.type] ?? 0) + v; hurtLamp(w, v, e.x, e.z, m); m.turn = JAWS.back; m.mode = 'road'; m.kb = 0; }
    return;
  }
  m.atk = LAMP_BITE; if (e.act !== 'chew') w.act(m, 'chew', 1e4); s.stats.lampBy[e.type] = (s.stats.lampBy[e.type] ?? 0) + m.lamp; hurtLamp(w, m.lamp, e.x, e.z, m);
  if (s.lamp.ember) { m.bounty = 0; w.damage(m, (e.hp + e.shield) * 2 + 1, 'beam', -1, 99); }   // the glass is glowing hot
}
/** A boss with the light in its eyes: back along the road, past the towers, and round again. */
function turnStep(w: World, m: Mob, v: number): void {
  const e = m.e, x0 = e.x, z0 = e.z; m.turn = e.s <= m.path.gate + m.r + 1 ? 0 : Math.max(0, m.turn - v * TICK); roadStep(w, m, -v, true); if (!m.air) return;
  const dx = e.x - x0, dz = e.z - z0, d = Math.hypot(dx, dz), lim = m.base * JAWS.pace * 1.8 * TICK; if (d > lim) { e.x = x0 + (dx * lim) / d; e.z = z0 + (dz * lim) / d; }
}
/** Turn around with the loot. Takes the road with the closest gate if several run side by side here. */
function goHome(w: World, m: Mob): void {
  let bi = m.path, bs = 1e9; for (const p of w.paths) { const q = p.nearest(m.e.x, m.e.z); if (q.d < p.width * 0.75 && q.s < bs) { bs = q.s; bi = p; } } if (bs > 1e8) bs = m.path.nearest(m.e.x, m.e.z).s;
  m.path = bi; m.e.path = bi.id; m.e.s = bs; m.mode = 'flee'; m.prey = null; m.block = -1; m.roll = 0; if (m.e.act === 'chew') m.e.act = '';
}
/** Along the road, the wrong way, through one's own kind and past every tower again. */
function fleeStep(w: World, m: Mob, speed: number, back: number): void {
  const e = m.e, g = m.path.gate; e.s = Math.min(m.path.length, e.s - (speed * THIEF.flee - back) * TICK); const p = m.path.at(e.s, m.laneT, ps); const dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz), k = d > 1e-4 ? Math.min(1, (m.base * 2.2 * TICK) / d) : 1; e.x += dx * k; e.z += dz * k; e.lane = m.laneT;
  if (speed > 0) e.dir = wrapAngle(lerpAngle(e.dir, Math.atan2(-p.tx, -p.tz), Math.min(1, TICK * 9))); if (m.held) m.held = null;
  if (e.s < g - m.r) { m.inside = true; if (e.s < Math.max(0.2, g - 2.2)) { const v = Math.round(m.bag); w.state.stats.stolen += v; lost(w, m); w.emit({ e: 'escaped', id: e.id, x: e.x, z: e.z, value: v }); m.dead = true; } }
}
/** how much further on a flyer may come back to its route than where it left it */ const ON = 6;
/** The nearest point of its route that is not behind where it left. */
function ahead(m: Mob): number { const e = m.e, P = m.path, to = Math.min(P.length, e.s + ON); let b = e.s, bd = 1e9; for (let s = e.s; s <= to; s += 0.25) { const p = P.at(s, 0, ps), d = (p.x - e.x) ** 2 + (p.z - e.z) ** 2; if (d < bd) { bd = d; b = s; } } return b; }
/** Off the road: after coins or towards a tower, to the place it has in mind, or back again. */
function freeStep(w: World, m: Mob, speed: number, back: number): void {
  const e = m.e; let tx: number, tz: number, stop = 0;
  if (m.mode === 'raid' && m.plan) { tx = m.plan.x; tz = m.plan.z; }
  else if (m.mode === 'raid' && m.prey) { tx = m.prey.x; tz = m.prey.z; }
  else if (m.mode === 'raid' && m.seat) { const a = m.ang + (e.act === 'jam' ? w.time * 1.4 : 0); tx = m.seat.t.x + Math.sin(a) * 0.75; tz = m.seat.t.z + Math.cos(a) * 0.75; }
  else { m.mode = 'return'; const s = Math.max(m.air && MONSTER_SIM[m.d.id] ? ahead(m) : m.path.nearest(e.x, e.z).s, m.path.gate + m.r + 0.1); const p = m.path.at(s, clamp(e.lane, -0.8, 0.8), ps); tx = p.x; tz = p.z; if (Math.hypot(tx - e.x, tz - e.z) < 0.7) { m.mode = 'road'; e.s = s; m.laneT = clamp(e.lane, -0.8, 0.8); e.lane = m.laneT; return; } }
  let dx = tx - e.x, dz = tz - e.z; const d = Math.hypot(dx, dz) || 1e-4; dx /= d; dz /= d; if (m.air) stop = 0.05;
  if (m.air && !m.plan) for (const o of w.query(e.x, e.z, 0.6, Q.enemies)) if (o !== m && o.air) { const ax = e.x - o.e.x, az = e.z - o.e.z, l = Math.hypot(ax, az) || 1; dx += (ax / l) * 0.5; dz += (az / l) * 0.5; }
  const go = d > stop ? Math.min(speed, d / TICK) : 0; const vx = dx * (go - back * 0.6) * TICK, vz = dz * (go - back * 0.6) * TICK;
  if (m.air) { e.x += vx; e.z += vz; } else { const moved = slide(w.def, e, vx, vz, m.r * 0.7); if (go > 0.2 && moved < go * TICK * 0.25) { m.stings += 1; if (m.stings > 40) { const q = m.path.nearest(e.x, e.z); if (m.bag > 0) goHome(w, m); else { m.mode = 'road'; e.s = Math.max(q.s, m.path.gate + m.r + 0.1); m.leash = 4; } m.prey = null; m.stings = 0; } } }
  if (d > 0.3) e.dir = wrapAngle(lerpAngle(e.dir, Math.atan2(dx, dz), Math.min(1, TICK * 10)));
}

/** Species-specific behaviour; returns the speed to walk at. */
function think(w: World, m: Mob, speed: number, mul: number): number {
  const e = m.e; if (m.timer > 0) m.timer -= TICK; if (m.ab > 0) m.ab -= TICK;
  switch (m.d.id) {
    case 'pillbug':
      if (m.roll > 0) { m.roll -= TICK; if (m.roll <= 0) m.ab = w.rng.range(5, 8); if (m.held) m.held = null; return speed * 2.9; }
      if (m.mode === 'road' && !m.held && m.block < 0 && (m.ab <= 0 || (m.first && e.hp < e.maxHp * 0.55)) && e.s > m.path.gate + 6) { m.first = false; m.roll = 2.4; w.act(m, 'curl', 0.35); } if (e.act === 'curl') return 0; return speed;
    case 'larva': if (m.first && e.shield <= 0) { m.first = false; w.act(m, 'roar', 0.4); } return m.first ? speed : speed * 2;
    case 'woodworm':
      if (m.mode !== 'road') { m.burrow = 0; return speed; }
      if (m.burrow > 0) { m.burrow -= TICK; if (m.burrow <= 0 || m.path.length - e.s < 5) { m.burrow = 0; m.ab = w.rng.range(3.5, 5); } return m.base * 1.25; }
      if (m.ab <= 0 && m.path.length - e.s > 12 && !m.held && isFree(m)) { m.burrow = w.rng.range(2.6, 3.6); m.block = -1; w.emit({ e: 'act', id: e.id, act: 'dive', x: e.x, z: e.z, dur: m.burrow }); } return speed;
    case 'earwig': thief(w, m); return m.mode === 'raid' ? speed * 1.25 : speed;
    case 'hornet': return saboteur(w, m, speed);
    case 'weevil':
      if (e.act === 'spit') return 0;
      if (m.ab <= 0 && !m.held && isFree(m)) {
        let b: TowerX | null = null, bd = 8.5 * 8.5; for (const x of w.towers) { if (x.t.type === 'pins' || x.t.type === 'moneybox' || x.t.disabledT > 0.5) continue; const d = (x.t.x - e.x) ** 2 + (x.t.z - e.z) ** 2; if (d < bd) { bd = d; b = x; } }
        if (b) { const tw = b; m.ab = 8.5; w.act(m, 'spit', 0.7); e.dir = Math.atan2(tw.t.x - e.x, tw.t.z - e.z); w.after(0.4, () => { if (m.dead || !isFree(m)) return; w.lob('spit', -1, e.x, m.y + 0.3, e.z, tw.t.x, tw.t.z, 0.35 + Math.sqrt(bd) / 14, 0, 0, 'smoke', { ty: w.ground(tw.t.x, tw.t.z) + 2, onLand: () => jamTower(w, tw, 4.5, 'glue') }); }); return 0; } m.ab = 0.4;
      } return speed;
    case 'mold':
      if (m.ab <= 0 && isFree(m)) { m.ab = 1; let sum = 0; for (const o of w.query(e.x, e.z, 4.6, Q.enemies)) if (o !== m && o.d.id !== 'mold' && o.e.hp < o.e.maxHp) { const h = Math.min(o.e.maxHp - o.e.hp, (o.boss ? 0.004 : 0.045) * o.e.maxHp + (o.boss ? 0 : 2 * m.hpMul)); o.e.hp += h; o.healT = w.time + 1; sum += h; } if (sum > 0) w.emit({ e: 'heal', what: 'enemy', id: e.id, x: e.x, z: e.z, value: Math.round(sum) }); } return speed;
    case 'stag': {
      if (m.held) m.held = null; for (const s of w.state.soldiers) if (s.hp > 0 && s.kind !== 'stag' && (s.x - e.x) ** 2 + (s.z - e.z) ** 2 < 2.4 && m.atk <= 0) { m.atk = 0.55; hurtSoldier(w, s, m.bite * 1.4, m); }
      if (e.act === 'windup') return 0; if (m.phase === 1) { m.phase = 2; w.act(m, 'charge', 3); }
      if (m.phase === 2) { if (m.block >= 0) { const b = w.towers.find((x) => x.t.id === m.block); if (b) damageBarricade(w, b, 190 * w.biteMul * (m.elite ? 1.5 : 1), m); m.phase = 0; m.ab = 7; e.act = ''; w.stun(m, 0.9, 'stun'); return 0; } if (!e.act) { m.phase = 0; m.ab = 6; } return m.base * Math.max(mul, 0.7) * 3.4; }
      if (m.ab <= 0) { for (const b of w.towers) if (b.t.type === 'pins') for (const k of b.blocks) if (k.path === e.path && k.s - e.s > 3 && k.s - e.s < 10) { m.phase = 1; w.act(m, 'windup', 0.8); w.emit({ e: 'tell', id: e.id, x: e.x, z: e.z, r: m.r, dir: e.dir, len: k.s - e.s, dur: 0.8, towers: [b.t.id] }); return 0; } m.ab = 0.3; } return speed;
    }
  }
  return speed;
}
/** Earwig: coins on the ground first; what it finds goes in the bag, and a full bag goes home. */
function thief(w: World, m: Mob): void {
  const e = m.e; if (m.confT > w.time || m.held || !isFree(m)) return;
  if (m.mode === 'raid') {
    const p = m.prey; if (p && p.value > 0 && p.to < 0) { if ((p.x - e.x) ** 2 + (p.z - e.z) ** 2 < (m.r + 0.45) ** 2) { m.bag += p.value; w.emit({ e: 'steal', id: e.id, x: p.x, z: p.z, value: p.value }); p.value = 0; m.prey = null; w.act(m, 'steal', 0.3); } else return; }
    m.prey = m.bag < THIEF.full ? loot(w, m, 6) : null; if (!m.prey) { if (m.bag >= 1) goHome(w, m); else m.mode = 'return'; } return;
  }
  if (m.mode !== 'road' || m.block >= 0) return; if (m.leash > 0) { m.leash -= TICK; return; } if (w.state.tick % 6 === e.id % 6) { const p = loot(w, m, THIEF.see); if (p) { m.mode = 'raid'; m.prey = p; m.stings = 0; } }
}
function loot(w: World, m: Mob, see: number): Mob['prey'] {
  let b: Mob['prey'] = null, bd = see * see; for (const p of w.state.pickups) { if (p.to >= 0 || p.value <= 0 || (p.kind !== 'coin' && p.kind !== 'bigcoin' && p.kind !== 'silver') || w.time - p.bornT < 0.6) continue; const d = (p.x - m.e.x) ** 2 + (p.z - m.e.z) ** 2; if (d < bd && !w.mobs.some((o) => o !== m && o.prey === p)) { bd = d; b = p; } } return b;
}
/** Hornet: picks the dearest tower in sight, settles on it and stings it still. */
function saboteur(w: World, m: Mob, speed: number): number {
  const e = m.e, t = w.time; if (m.confT > t) return speed;
  if (m.mode === 'raid') {
    const x = m.seat; if (!x || !w.towers.includes(x)) { m.seat = null; m.mode = 'return'; m.leash = 2; if (e.act === 'jam') e.act = ''; return speed; } if (!isFree(m)) { letGo(w, m); m.leash = SABOTEUR.rest; return speed; } const d = Math.hypot(x.t.x - e.x, x.t.z - e.z);
    if (e.act !== 'jam') { if (d < 1.2) { m.timer = SABOTEUR.sit; w.act(m, 'jam', 1e4); jamTower(w, x, 1.2, 'sting'); } return speed * 1.15; }
    if (heroNear(w, x, SABOTEUR.near) >= 0) m.timer -= TICK * (SABOTEUR.shake - 1); x.t.disabledT = Math.max(x.t.disabledT, 0.6); if (m.timer <= 0) { e.act = ''; m.seat = null; m.mode = 'return'; m.leash = SABOTEUR.rest; m.kb = 0; releaseTower(w, x); } return speed;
  }
  if (m.mode !== 'road' || !isFree(m)) return speed; if (m.leash > 0) { m.leash -= TICK; return speed; }
  if (w.state.tick % 8 === e.id % 8) { let b: TowerX | null = null, bs = 0; for (const x of w.towers) { if (x.t.type === 'pins' || x.t.type === 'moneybox' || x.t.disabledT > 0 || x.free > w.time || (x.line && x.line.t > w.time)) continue; const d = Math.hypot(x.t.x - e.x, x.t.z - e.z); if (d > SABOTEUR.see || w.mobs.some((o) => o.seat === x)) continue; const v = x.t.invested / (6 + d); if (v > bs) { bs = v; b = x; } } if (b) { m.mode = 'raid'; m.seat = b; w.emit({ e: 'tell', id: e.id, x: b.t.x, z: b.t.z, r: 1.6, dir: 0, len: 0, dur: Math.max(0.5, Math.hypot(b.t.x - e.x, b.t.z - e.z) / (m.base * 1.15)), towers: [b.t.id] }); } } return speed;
}
/** The hero standing next to this tower, or -1. */
export const heroNear = (w: World, x: TowerX, r: number): number => { let b = -1, bd = r * r; for (const h of w.heroes) { if (h.h.state !== 'alive') continue; const d = (h.h.x - x.t.x) ** 2 + (h.h.z - x.t.z) ** 2; if (d < bd) { bd = d; b = h.h.id; } } return b; };
