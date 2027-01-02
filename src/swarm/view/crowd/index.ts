/**
 * The crowd: up to 450 small pests at once. Poses come ready made from the library (one texture), so a pest costs a look-up, a matrix and a few numbers; each kind is one draw.
 * Here: where each one stands and how it leans, which clip it wears, what a blow does to it, coming out of the ground, dying (thrown the way it was hit, then a puff), and what is drawn around it.
 */
import * as THREE from 'three';
import { clamp, clamp01, damp, lerpAngle, wrapAngle } from '@/core/math';
import { ease, outBack } from '@/view/pests/anim';
import { Ground, Ice, Marks, MK } from '@/view/pests/overlay';
import { hex } from '@/view/pests/sculpt';
import { EYES } from '@/view/pests/shader';
import { pestScale } from '@/view/pests/size';
import type { PestModel } from '@/view/pests/types';
import { vfxSettings } from '@/view/fx/common';
import { PRINT } from '@/view/pests/models/gloom';
import { veiled } from '../../content/pests';
import { FF, type Foe, type SwarmEvent } from '../../types';
import type { SwarmCtx, SwarmSystem } from '../types';
import { SMALL, frameOf, isSmall, Library, type Clip, type Clips, type Sheet, type SmallId } from './library';
import { crowdMaterials, LOOK, ROW } from './material';
import { wearSign } from './sign';

const CAP = 512, CORPSES = 90, FLAMES = 150;
/** one bright frame after a blow, then peace, so that a beam does not make it flicker (as in the tower game) */ const FLASH = 0.055, CALM = 0.34, STAGGER = 0.26;
/** seconds it takes to climb out of the ground, as in the rules */ const CLIMB = 0.6;
const seedOf = (id: number): number => { let n = Math.imul(id ^ 0x5bd1e995, 0x27d4eb2d); n = Math.imul(n ^ (n >>> 15), 0x85ebca6b); return ((n ^ (n >>> 13)) >>> 0) / 4294967296; };

/** what the view remembers of one foe */
class Body {
  id = 0; type: SmallId = 'beetle'; sheet!: Sheet; clips!: Clips; seen = 0; seed = 0; fresh = true; x = 0; y = 0; z = 0; yaw = 0; pitch = 0; roll = 0; scale = 1; run = 0; turn = 0; /** own clock and own way: both stop when frozen */ clock = 0; way = 0; tex = 0;
  hurtT = -9; seenHit = -9; burn = 0; poison = 0; frost = 0; ink = 0; sleep = 0; stun = 0; shield = 0; bite = 0; anger = 0; act = 0; flags = 0; gone = 0; sink = 0; /** 0..1 under the ground, rolled up */ under = 0; fold = 0; /** 0..1 out of sight, and when the next print falls */ veil = 0; step = 0; odd = 1;
  // the last flight
  dead = -1; dur = 0; vx = 0; vy = 0; vz = 0; ax = 0; az = 0; spin = 0; rate = 0;
}
class Batch {
  n = 0; readonly data = new Float32Array(CAP * ROW); readonly buf = new THREE.InstancedInterleavedBuffer(this.data, ROW, 1); readonly mesh: THREE.Mesh; private readonly g = new THREE.InstancedBufferGeometry();
  constructor(readonly sheet: Sheet, mat: THREE.Material) {
    const src = sheet.model.body, g = this.g; g.index = src.index; for (const k in src.attributes) g.setAttribute(k, src.attributes[k]); this.buf.setUsage(THREE.DynamicDrawUsage); ['iM0', 'iM1', 'iM2', 'iP', 'iQ', 'iR'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4))); g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.castShadow = false; this.mesh.visible = false; this.mesh.name = `swarm:${sheet.model.type}`;
  }
  end(): void { this.mesh.visible = this.n > 0; this.g.instanceCount = this.n; if (this.n) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, this.n * ROW); this.buf.needsUpdate = true; } }
}
/** the frost a hidden one leaves where it trod */ interface Print { x: number; y: number; z: number; yaw: number; t: number }
interface Puff { x: number; y: number; z: number; r: number; c: readonly number[]; t: number; dur: number; seed: number }

export interface CrowdView extends SwarmSystem { /** for measuring */ readonly debug: { bodies: number; corpses: number; shown: number }; /** the layers drawn around pests, shared with the bosses */ readonly ground: Ground; readonly marks: Marks; readonly ice: Ice; puff(x: number, y: number, z: number, r: number, color: string, seed: number, dur?: number): void; /** after everybody has drawn */ finish(): void }
export function makeCrowd(ctx: SwarmCtx): CrowdView {
  const lib = new Library(), mats = crowdMaterials(lib.tex), group = new THREE.Group(), ground = new Ground(CAP + 260), marks = new Marks(760), ice = new Ice(200), low = ctx.engine.quality.name === 'low'; group.name = 'crowd'; group.matrixAutoUpdate = false;
  const batches = {} as Record<SmallId, Batch>, dust = {} as Record<SmallId, readonly number[]>; for (const t of SMALL) { const b = batches[t] = new Batch(lib.sheets[t], mats.body); group.add(b.mesh); dust[t] = hex(b.sheet.model.dust); }
  ctx.engine.scene.add(group, ground.mesh, marks.mesh, ice.mesh);
  const bodies = new Map<number, Body>(), live: Body[] = [], corpses: Body[] = [], pool: Body[] = [], puffs: Puff[] = [], spare: Puff[] = [], prints: Print[] = []; let frame = 0, lit = 0, flames = 0, last = ctx.now, shown = 0; const debug = { bodies: 0, corpses: 0, shown: 0 };

  const look = (t: SmallId, seed: number, s: Sheet, flags: number): Clips => s.looks[t === 'larva' ? (flags & FF.SHIELDED ? 0 : 1) : Math.min(s.looks.length - 1, (seed * s.looks.length) | 0)];
  const make = (id: number, t: SmallId): Body => { const b = pool.pop() ?? new Body(); b.id = id; b.type = t; b.sheet = lib.sheets[t]; b.seed = seedOf(id); b.clips = b.sheet.looks[0]; b.fresh = true; b.clock = b.seed * 40; b.way = b.seed * 11; b.dead = -1; b.gone = 0; b.hurtT = b.seenHit = -9; b.burn = b.poison = b.frost = b.ink = b.sleep = b.stun = b.shield = b.bite = b.anger = b.act = b.run = b.turn = b.pitch = b.roll = b.sink = b.under = b.fold = b.veil = b.step = 0; b.tex = b.clips.walk.at; return b; };

  // ---- one row of the instance buffer: turn matrix R (row major), scales, a pivot height the turn goes about
  const R = new Float64Array(9);
  const attitude = (yaw: number, pitch: number, roll: number): void => { const c = Math.cos(yaw), s = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll), a = sp * sr, b = sp * cr; R[0] = c * cr + s * a; R[1] = -c * sr + s * b; R[2] = s * cp; R[3] = cp * sr; R[4] = cp * cr; R[5] = -sp; R[6] = -s * cr + c * a; R[7] = s * sr + c * b; R[8] = c * cp; };
  /** turns R further by `a` about the level axis (ax, 0, az) */
  const tumble = (ax: number, az: number, a: number): void => { const c = Math.cos(a), s = Math.sin(a), t = 1 - c, m0 = t * ax * ax + c, m1 = -s * az, m2 = t * ax * az, m3 = s * az, m4 = c, m5 = -s * ax, m6 = m2, m7 = s * ax, m8 = t * az * az + c; for (let i = 0; i < 3; i++) { const p = R[i], q = R[i + 3], r = R[i + 6]; R[i] = m0 * p + m1 * q + m2 * r; R[i + 3] = m3 * p + m4 * q + m5 * r; R[i + 6] = m6 * p + m7 * q + m8 * r; } };
  function row(b: Body, x: number, y: number, z: number, sx: number, sy: number, pivot: number, flash: number, bits: number, mouth: number): void {
    const B = batches[b.type]; if (B.n >= CAP) return; const D = B.data, i = B.n++ * ROW; shown++;
    D[i] = R[0] * sx; D[i + 1] = R[1] * sy; D[i + 2] = R[2] * sx; D[i + 3] = x - R[1] * sy * pivot; D[i + 4] = R[3] * sx; D[i + 5] = R[4] * sy; D[i + 6] = R[5] * sx; D[i + 7] = y + pivot * sx - R[4] * sy * pivot; D[i + 8] = R[6] * sx; D[i + 9] = R[7] * sy; D[i + 10] = R[8] * sx; D[i + 11] = z - R[7] * sy * pivot;
    D[i + 12] = b.tex; D[i + 13] = b.seed; D[i + 14] = flash; D[i + 15] = bits; D[i + 16] = b.burn; D[i + 17] = b.poison; D[i + 18] = b.frost; D[i + 19] = b.ink; D[i + 20] = b.anger; D[i + 21] = mouth; D[i + 22] = b.veil; D[i + 23] = b.act;
  }
  /** a puff in place of what was there; close ones melt into one when many fall at once */
  function puff(x: number, y: number, z: number, r: number, c: readonly number[], seed: number, dur = 0.40): void {
    if (puffs.length > 26) for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (p.t < 0.10 && d < (p.r + r) ** 2 * 0.7) { p.r = Math.min(2.1, Math.sqrt(p.r * p.r + r * r * 0.6)); p.x += (x - p.x) * 0.25; p.z += (z - p.z) * 0.25; return; } }
    if (puffs.length > 110) return; const p = spare.pop() ?? ({} as Puff); p.x = x; p.y = y; p.z = z; p.r = r; p.c = c; p.t = 0; p.dur = dur; p.seed = seed; puffs.push(p);
  }
  const girthOf = (m: PestModel): number => Math.max(m.foot[0], 0.5 * m.top);

  // ---- the living
  let dt = 0, now = 0, k7 = 0, k10 = 0, k22 = 0;
  function living(f: Foe, c: SwarmCtx, x: number, z: number): void {
    let b = bodies.get(f.id); if (b && b.type !== f.type) { b.seen = -1; bodies.delete(f.id); b = undefined; } if (!b) { b = make(f.id, f.type as SmallId); bodies.set(f.id, b); live.push(b); }
    const m = b.sheet.model, F = f.flags, a = c.alpha, was = b.fresh, frozen = (F & FF.FROZEN) !== 0, s = f.scale * pestScale(f.type), age = now - f.bornT; b.seen = frame; b.gone = 0; b.flags = F; b.scale = s; b.clips = look(b.type, b.seed, b.sheet, F);
    const dx = f.x - f.px, dz = f.z - f.pz, v = Math.sqrt(dx * dx + dz * dz) * 30, yaw = lerpAngle(f.pdir, f.dir, a); b.x = x; b.z = z;
    // status, eased
    const e = was ? 1 : k10, on = (bit: number): number => (F & bit ? 1 : 0); b.burn += (on(FF.BURNING) - b.burn) * (was ? 1 : k7); b.poison += (on(FF.POISONED) - b.poison) * (was ? 1 : k7); b.frost += ((frozen ? 1 : F & FF.SLOWED ? 0.24 : 0) - b.frost) * (was ? 1 : frozen ? k22 : k10); b.ink += (on(FF.INKED) - b.ink) * e; b.sleep += (on(FF.ASLEEP) - b.sleep) * e; b.stun += (on(FF.STUNNED) - b.stun) * e; b.shield = on(FF.SHIELDED);
    let near = 1e9; for (const h of c.state.heroes) if (h.state === 'alive') { const d = (h.x - x) ** 2 + (h.z - z) ** 2; if (d < near) near = d; } const reach = (m.half + 0.55) * f.scale + 0.35, acts = f.act !== '';
    b.bite += ((near < reach * reach && !acts ? 1 : 0) - b.bite) * e; b.run += (clamp01(v / 1.2) - b.run) * e; b.act += ((acts || F & FF.WINDUP ? 1 : 0) - b.act) * (was ? 1 : k22); b.anger = clamp01(0.12 * on(FF.ELITE) + 0.6 * Math.max(b.bite, b.act)) * (frozen ? 0 : 1);
    if (was) b.yaw = yaw; else { const ny = lerpAngle(b.yaw, yaw, 1 - Math.exp(-14 * dt)); if (dt > 1e-4) b.turn = damp(b.turn, clamp(wrapAngle(ny - b.yaw) / dt, -6, 6), 8, dt); if (!frozen) b.yaw = ny; }
    // which picture of itself it wears
    if (!frozen) {
      const slow = (F & FF.SLOWED ? 0.6 : 1) * (F & FF.ASLEEP ? 0.4 : 1); b.clock += dt * slow; b.way += Math.max(v, 0.30 * f.speed) * dt * slow * (F & FF.CHARGING ? 1.2 : 1); const C = b.clips, p = f.actD > 0 ? clamp01((now - f.actT) / f.actD) : 1; let k: Clip = C.walk, q = -1;
      if (C.burrow) { const w = f.act === 'burrow' ? 1 : 0; b.under = was ? w : clamp01(b.under + (w ? 2.4 : -5) * dt); } if (C.curl) { const w = F & FF.CURLED || f.act === 'curl' ? 1 : 0; b.fold = was ? w : clamp01(b.fold + (w ? 2.2 : -3.2) * dt); }
      if (b.under > 0) { k = C.burrow!; q = b.under; } else if (b.fold >= 1) k = C.roll!; else if (b.fold > 0) { k = C.curl!; q = b.fold; } else if (F & FF.ASLEEP) k = C.sleep; else if (F & FF.STUNNED) k = C.stun; else if (C.sit && f.act === '' && b.y - c.y(x, z) < 1.15 && !was) { k = C.sit; q = ease(clamp01((1.15 - (b.y - c.y(x, z))) / 1)); }
      else if ((f.act === 'windup' || F & FF.WINDUP) && C.wind) { k = C.wind; if (k.once) q = p; } else if ((f.act === 'charge' || f.act === 'dive') && C.charge) { k = C.charge; if (k.once) q = p; } else if (f.act === 'spit' && C.spit) { k = C.spit; q = p; } else if (acts && C.cast) { k = C.cast; if (k.once) q = p; } else if (b.bite > 0.5) k = C.bite;
      b.tex = frameOf(k, b.sheet.step, q >= 0 ? q : k.once ? 1 : k.len > 0 && k !== C.bite ? b.way / (k.len * s) : b.clock / k.dur);
    }
    if (b.type === 'shade') { // where nobody stands close and nothing burns it, it is two eyes and cold prints
      const hid = veiled('shade', (F & FF.BURNING) !== 0, now - f.hitT, Math.sqrt(near)); b.veil = was ? (hid ? 1 : 0) : clamp01(b.veil + (hid ? dt / 0.35 : -dt / 0.06)); if (b.veil > 0.5 && v > 0.3 && !frozen && (b.step -= dt) <= 0) { b.step = PRINT.every; const o = b.odd = -b.odd, sn = Math.sin(b.yaw), cs = Math.cos(b.yaw), px = x + cs * 0.14 * o, pz = z - sn * 0.14 * o; if (prints.length > 120) prints.shift(); prints.push({ x: px, y: c.y(px, pz), z: pz, yaw: b.yaw + 0.12 * o, t: 0 }); }
    }
    // a blow: a bright frame and a squash
    if (f.hitT > b.seenHit) { b.seenHit = f.hitT; if (f.hitT > b.hurtT + CALM && now - f.hitT < 0.2) b.hurtT = lit < (vfxSettings.reduceFlashes ? 4 : 14) ? now : now - FLASH * 1.05; }
    const ha = now - b.hurtT, flash = ha >= 0 && ha < FLASH ? (vfxSettings.reduceFlashes ? 0.25 : 0.62) : 0; if (flash) lit++; let sy = 1; if (ha >= 0 && ha < STAGGER) { const u = 1 - ha / STAGGER; sy = 1 - 0.34 * Math.cos((1 - u) * 7.5) * u * u; }
    // where it stands
    let y: number, pitch = b.pitch, roll = b.roll, g: number; const h = m.half * s;
    if (m.flying || f.alt > 0.05) { g = c.y(x, z); y = g + f.alt; b.y = was ? y : damp(b.y, y, 9, dt); y = b.y; b.roll = roll = damp(roll, clamp(-b.turn * 0.22, -0.6, 0.6), 5, dt); b.pitch = pitch = damp(pitch, 0.10 * b.run + (b.type !== 'wyvern' /* it dives with its whole body */ && (f.act === 'dive' || F & FF.CHARGING) ? 0.35 : 0), 6, dt); }
    else { g = y = c.y(x, z); if (was || ((b.id + frame) & 3) === 0) { const sn = Math.sin(b.yaw) * h, cs = Math.cos(b.yaw) * h, r = (c.y(x + sn, z + cs) - c.y(x - sn, z - cs)) / (2 * h), q = (c.y(x + cs * 0.7, z - sn * 0.7) - c.y(x - cs * 0.7, z + sn * 0.7)) / (1.4 * h); b.pitch = pitch = was ? -r : pitch + (-r - pitch) * 0.5; b.roll = roll = was ? q : roll + (q - roll) * 0.5; } b.y = y; roll -= clamp(b.turn * 0.05, -0.2, 0.2); if (b.type === 'spiderling' && f.act === 'charge' && f.actD > 0) { const u = clamp01((now - f.actT) / f.actD); /* its jump */ y += Math.sin(u * Math.PI) * 1.25; pitch -= Math.cos(u * Math.PI) * 0.55; } }
    let sx = s; b.sink = 0; if (age < CLIMB && age >= 0) { const u = age / CLIMB; if (m.flying) sx = s * (0.25 + 0.75 * outBack(u)); else { /* climbs out: head first, a wriggle, then onto its feet */ const w = 1 - ease(u * 1.15); y -= w * (m.top + 0.15) * s; pitch -= 0.85 * w; roll += Math.sin(u * 22) * 0.16 * w; sy *= 1 + 0.18 * Math.sin(clamp01(u) * Math.PI); b.sink = w; } } else if (F & FF.RISING && !m.flying) { y -= 0.5 * m.top * s; pitch -= 0.35; roll += Math.sin(now * 18 + b.seed * 9) * 0.10; b.sink = 0.5; }
    b.fresh = false; if (F & FF.WINDUP && !b.clips.wind) sy *= 0.86 + 0.03 * Math.sin(now * 40);
    const wide = 1 + (1 - sy) * 0.55; attitude(b.yaw, pitch, roll); const eyes = ha < STAGGER * 0.6 ? EYES.hurt : F & FF.STUNNED ? EYES.dizzy : F & FF.ASLEEP ? EYES.asleep : F & FF.THIEF ? EYES.star : EYES.open;
    row(b, x, y, z, sx * wide, sx * sy, 0, flash, eyes + (F & FF.ELITE ? LOOK.ELITE : 0) + (b.shield && b.type !== 'larva' ? LOOK.SHIELD : 0) + (F & (FF.GOLDEN | FF.THIEF) ? LOOK.GOLDEN : 0), frozen ? 0.3 : b.burn > 0.3 ? 0.8 : b.bite * 0.55 + b.act * 0.4);
    around(b, f, x, y, z, g, s);
  }
  /** shade on the ground, health of fine specimens, stars, flames, ice */
  function around(b: Body, f: Foe, x: number, y: number, z: number, g: number, s: number): void {
    const m = b.sheet.model, F = b.flags, under = 1 - 0.8 * b.under; let a = 0.44 * (1 - b.sink * 0.6) * (1 - 0.85 * b.veil) * under / (1 + Math.max(0, m.flying ? 0 : y - g) * 0.5), rx = m.foot[0] * 1.12 * s, rz = m.foot[1] * 1.08 * s; if (m.flying) { a *= 0.8 / (1 + (y - g) * 0.12); rx *= 0.8; rz *= 0.8; }
    ground.add(x, g, z, b.yaw, rx, rz, m.flying ? 0 : Math.tan(b.pitch), a); const girth = girthOf(m) * s, mid = y + (m.flying ? 0.05 : 0.34 * m.top) * s, H = m.head, hx = x + Math.sin(b.yaw) * H[3] * s, hz = z + Math.cos(b.yaw) * H[3] * s, hy = y + H[2] * s, seed = b.seed;
    if (F & (FF.ELITE | FF.THIEF | FF.BOSS)) { const q = Math.max(rx, rz) * 1.35 + 0.14, hp = f.hp / Math.max(1, f.maxHp); ground.add(x, g + 0.01, z, 0, q, q, 0, -0.95); marks.add(MK.glint, x, mid + 0.1, z, girth * 1.35, 1, seed, girth); if (f.hp < f.maxHp) marks.add(MK.bar, x, y + (m.top + 0.14) * s, z, clamp(m.half * 0.74, 0.34, 0.8) * Math.sqrt(s), 1, 0, 0.7, hp, hp, 0); wearSign(marks, ctx, f.mark, x, y + (m.top + (f.hp < f.maxHp ? 0.14 : 0)) * s + 0.5, z, false, seed); } else if (F & FF.GOLDEN) marks.add(MK.glint, x, mid + 0.1, z, girth * 1.35, 1, seed, girth);
    if (b.frost > 0.3) ice.add(x, m.flying ? y - 0.5 * m.top * s : y, z, b.yaw + 0.3, (Math.min(m.foot[0], 0.9) + 0.16) * s * 1.12, (m.top * 0.92 + 0.05) * s, (m.foot[1] + 0.18) * s * 1.10, clamp01((b.frost - 0.3) * 1.43));
    if (b.sleep > 0.3) marks.add(MK.bubble, hx, hy - 0.10 * s, hz, 0.34 * Math.sqrt(s), b.sleep, seed, 1.0 * s); else if (b.stun > 0.3) marks.add(MK.stars, hx, hy + 0.10 * s, hz, clamp(m.half * 0.75, 0.34, 1.1) * s * 0.85, b.stun, seed, 0.7);
    if (b.burn > 0.05 && flames < FLAMES) { flames++; marks.add(MK.flame, x, mid + girth * 0.55, z, girth * 0.95 * (0.6 + 0.4 * b.burn), b.burn, seed, girth * 0.5, 1); }
    if (b.poison > 0.05 && flames < FLAMES) { flames++; marks.add(MK.poison, x, mid + girth * 0.55, z, girth * 1.05, b.poison, seed, girth * 1.2); } if (f.act === 'summon' && b.type === 'mold') marks.add(MK.heal, x, mid + 0.2, z, girth, 1, seed, girth);
  }

  // ---- the dead
  function fell(e: Extract<SwarmEvent, { e: 'die' }>, c: SwarmCtx): void {
    if (!isSmall(e.type)) return; const S = c.seen; if (Math.abs(e.x - S.x) > S.hx + 2 || Math.abs(e.z - S.z) > S.hz + 2) { const o = bodies.get(e.id); if (o) o.gone = 9; return; }
    let b = bodies.get(e.id); const m = lib.sheets[e.type].model, s = e.scale * pestScale(e.type); if (b) { bodies.delete(e.id); const i = live.indexOf(b); if (i >= 0) { live[i] = live[live.length - 1]; live.pop(); } } if (!b || b.fresh) { b ??= make(e.id, e.type); b.x = e.x; b.z = e.z; b.yaw = e.dir; b.y = c.y(e.x, e.z) + (m.flying ? 1.5 : 0); b.flags = e.flags; b.scale = s; b.clips = look(b.type, b.seed, b.sheet, e.flags); }
    const heavy = m.half * s > 1.0 || !!(e.flags & FF.ELITE);
    if (corpses.length >= (low ? CORPSES * 0.5 : CORPSES)) { puff(b.x, b.y + 0.36 * m.top * s, b.z, (0.35 + 0.62 * girthOf(m)) * s, dust[b.type], b.seed); pool.push(b); return; }
    // thrown away from whoever did it
    let dx = Math.sin(e.dir + Math.PI), dz = Math.cos(e.dir + Math.PI); const h = e.by >= 0 ? c.state.heroes[e.by] : undefined; if (h) { const ux = b.x - h.x, uz = b.z - h.z, l = Math.hypot(ux, uz); if (l > 0.2) { dx = ux / l; dz = uz / l; } } const r = b.seed * 6.283, w = 0.35; dx += Math.sin(r) * w; dz += Math.cos(r) * w; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const v = (heavy ? 3.0 : 6.4) * (0.75 + 0.5 * seedOf(e.id + 77)); b.vx = dx * v; b.vz = dz * v; b.vy = (heavy ? 3.4 : 5.2) * (0.8 + 0.4 * b.seed); b.ax = dz; b.az = -dx; b.rate = (heavy ? 4 : 11) * (0.7 + 0.6 * b.seed); b.spin = 0; b.dead = 0; b.dur = heavy ? 0.46 : 0.30 + 0.08 * b.seed; b.bite = b.act = b.veil = 0; b.sleep = b.stun = 0; corpses.push(b);
  }
  /** false when it is gone */
  function falling(b: Body, c: SwarmCtx): boolean {
    const m = b.sheet.model, s = b.scale; b.dead += dt; const t = b.dead, D = b.clips.dead; if (t >= b.dur) { puff(b.x, b.y + 0.36 * m.top * s, b.z, (0.38 + 0.66 * girthOf(m)) * s, dust[b.type], b.seed); return false; }
    const g = c.y(b.x, b.z), hold = 0.05; let sy = 1, sx = 1; b.frost *= Math.exp(-12 * dt); if (t < hold) { sy = 0.62; sx = 1.25; } else { b.vy -= 24 * dt; b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt; b.spin += b.rate * dt; if (b.y < g) { b.y = g; b.vy = Math.abs(b.vy) * 0.4; b.vx *= 0.6; b.vz *= 0.6; } const u = (t - hold) / (b.dur - hold); sy = 1.18 - 0.2 * u; sx = 0.92; const e = clamp01((u - 0.72) / 0.28); sx *= 1 - 0.45 * e; sy *= 1 - 0.45 * e; }
    b.tex = D.at + (t < hold ? 0 : b.sheet.step); attitude(b.yaw, b.pitch, 0); tumble(b.ax, b.az, b.spin); const F = b.flags; row(b, b.x, b.y, b.z, s * sx, s * sy, 0.42 * m.top, t < FLASH ? (vfxSettings.reduceFlashes ? 0.2 : 0.6) : 0, (t < 0.09 ? EYES.hurt : EYES.cross) + (F & FF.ELITE ? LOOK.ELITE : 0) + (F & (FF.GOLDEN | FF.THIEF) ? LOOK.GOLDEN : 0), 1);
    ground.add(b.x, g, b.z, b.yaw, m.foot[0] * s, m.foot[1] * s, 0, 0.36 * (1 - t / b.dur)); return true;
  }

  return {
    debug, ground, marks, ice, puff: (x, y, z, r, color, seed, dur) => puff(x, y, z, r, hex(color), seed, dur),
    update(c) {
      frame++; now = c.now; dt = clamp(now - last, 0, 0.12); last = now; k7 = 1 - Math.exp(-7 * dt); k10 = 1 - Math.exp(-10 * dt); k22 = 1 - Math.exp(-22 * dt); lit = flames = shown = 0; const dk = c.dark ?? 0; mats.edge.value.set(1.1 + 0.8 * dk, 0.09 * dk);
      const cam = c.engine.camera; marks.px.value = c.engine.renderer.domElement.height / (2 * Math.tan((cam.fov * Math.PI) / 360)); for (const t of SMALL) batches[t].n = 0; ground.begin(); marks.begin(); ice.begin();
      const S = c.seen, a = c.alpha, x0 = S.x - S.hx - 1.2, x1 = S.x + S.hx + 1.2, z0 = S.z - S.hz - 1.2, z1 = S.z + S.hz + 1.8;
      for (const f of c.state.foes) { if (!SMALLS.has(f.type)) continue; const x = f.px + (f.x - f.px) * a, z = f.pz + (f.z - f.pz) * a; if (x < x0 || x > x1 || z < z0 || z > z1) { const b = bodies.get(f.id); if (b) { b.seen = frame; b.fresh = true; } continue; } living(f, c, x, z); }
      for (let i = live.length - 1; i >= 0; i--) { const b = live[i]; if (b.seen === frame) continue; /* no longer in the rules' books and no word of its death: a blink and gone */ b.gone += dt; if (b.gone < 0.16 && !b.fresh) { attitude(b.yaw, b.pitch, b.roll); const q = b.scale * (1 - b.gone / 0.16); row(b, b.x, b.y, b.z, q, q, 0, 0, EYES.open, 0); continue; } if (bodies.get(b.id) === b) bodies.delete(b.id); live[i] = live[live.length - 1]; live.pop(); pool.push(b); }
      for (let i = corpses.length - 1; i >= 0; i--) if (!falling(corpses[i], c)) { pool.push(corpses[i]); corpses[i] = corpses[corpses.length - 1]; corpses.pop(); }
      for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i]; p.t += dt; if (p.t >= p.dur) { spare.push(p); puffs[i] = puffs[puffs.length - 1]; puffs.pop(); continue; } marks.add(MK.puff, p.x, p.y + p.t * 0.5, p.z, p.r * 1.3, 1, p.seed, p.r * 0.6, p.c[0], p.c[1], p.c[2], p.t / p.dur); }
      for (let i = prints.length - 1; i >= 0; i--) { const p = prints[i]; if ((p.t += dt) >= PRINT.life) { prints.splice(i, 1); continue; } ground.print(p.x, p.y, p.z, p.yaw, PRINT.rx * 1.35, PRINT.rz * 1.35, Math.min(1, p.t * 12) * (1 - ease((p.t - 0.45) / (PRINT.life - 0.45)))); }
      for (const t of SMALL) batches[t].end(); debug.bodies = live.length; debug.corpses = corpses.length; debug.shown = shown;
    },
    finish() { ground.end(); marks.end(); ice.end(); },
    onEvent(e, c) { if (e.e === 'die') fell(e, c); },
    dispose() { group.removeFromParent(); for (const t of SMALL) batches[t].mesh.geometry.dispose(); lib.dispose(); mats.body.dispose(); mats.depth.dispose(); ground.dispose(); marks.dispose(); ice.dispose(); bodies.clear(); },
  };
}
const SMALLS = new Set<string>(SMALL);
