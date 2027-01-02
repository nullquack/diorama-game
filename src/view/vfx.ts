/**
 * VFX hub. Other systems call burst/ring/text/addShake (safe at any time) or, for richer things, `vfx.fx` + the recipes in ./fx/recipes.
 * Everything visible shares six draw calls: sprites, light solids, rich solids, decals, ribbons, text (+ weather, + two full-screen quads that sleep nearly always).
 * Loudness: what this player does is drawn in full, what friends do is quieter, and in a crowd every blow is one shape only.
 */
import * as THREE from 'three';
import { BRANCH_LEVEL, EF, HF, type Enemy, type EnemyId, type SimEvent } from '@/sim/types';
import type { MechShape } from '@/levels/types';
import { REACTIONS } from '@/sim/elements';
import { Path } from '@/sim/path';
import type { ViewCtx, ViewSystem } from './types';
import { col, rnd, vfxSettings, len2 } from './fx/common';
import { Core } from './fx/core';
import { D } from './fx/decals';
import * as X from './fx/dolls';
import { burstBy, landBy, LOOKS, lookOf } from './fx/looks';
import { react } from './fx/react';
import * as R from './fx/recipes';
import { RB } from './fx/ribbons';
import { RS, SH } from './fx/shapes';
import { Q, mulQ, yawQ } from './fx/solids';
import type { SpriteDef } from './fx/sprites';

export { vfxSettings } from './fx/common';
export interface BurstOpts { x: number; y: number; z: number; count?: number; color?: string; color2?: string; speed?: number; size?: number; life?: number; gravity?: number; up?: number; spread?: number; kind?: 'dust' | 'spark' | 'smoke' | 'lint' | 'splinter' | 'button' | 'petal' | 'ice' | 'fire' | 'star' | 'splash' }

/** colours of damage numbers by source */
const INK: Record<string, string> = { arrow: '#fff3d0', bolt: '#fff3d0', needle: '#fff3d0', melee: '#fff3d0', blade: '#fff0c4', ink: '#d6bfff', thorn: '#f0d29a', blast: '#ffcf70', mech: '#ffcf70', fire: '#ff9a45', beam: '#ffdf55', spark: '#8fc0ff', frost: '#a6dcff', smoke: '#d0a8ff' };
const tmp: Enemy[] = [];
/** flags of a pest that draw something here */
const MARKS = EF.BURNING | EF.STITCHED | EF.BURROWED | EF.ROLLING | EF.LOADED | EF.HURRY | EF.INKED;

export class Vfx implements ViewSystem {
  /** how much the room is shaking, 0..1 (fades by itself; the camera swings on `takeKick`) */
  shake = 0;
  private kick = 0; private tired = 0;
  /** set by projectiles.ts: writes the direction of the shot that has just arrived near (x,y,z) into `out`, false = none known */
  flight: ((x: number, y: number, z: number, out: { x: number; y: number; z: number }) => boolean) | null = null;
  /** the effect toolbox; null until the first system touched it */
  fx: Core | null = null;
  /** standing props with a life of their own: map pins (ping) and Tinn's banners. Drawn by projectiles.ts. */
  pins: { x: number; z: number; t: number; c: THREE.Color }[] = []; banners: { x: number; z: number; t: number; dir: number }[] = [];
  private ctx: ViewCtx | null = null;
  private byId = new Map<number, Enemy>(); private mapTick = -1;
  private hits = 0; private spawns = 0; private splashes = 0; private deaths = 0; private numbers = 0; private pickups = 0; private goldT = 0; private gold = 0; private paths: Path[] | null = null;
  /** Saga and Rune: the whirl, the signs, the dart */ private dolls = new X.Dolls();
  private lampFlick = -9; private warned = new Map<number, number>();
  private hoof = 0; private reach = 0; private goldText: ReturnType<Core['texts']['add']> | null = null;

  /** called by the systems that share this toolbox; idempotent */
  init(ctx: ViewCtx): Core { this.ctx = ctx; if (!this.fx) { const c = this.fx = new Core(ctx); c.debris.onSplash = (x, y, z, s) => R.splash(c, x, y, z, 0.35 + s); } return this.fx; }

  burst(o: BurstOpts): void {
    const c = this.fx; if (!c) return; const n = o.count ?? 10, v = o.speed ?? 3, up = o.up ?? v * 0.8, s = o.size ?? 1, life = o.life ?? 1, a = o.color ? col(o.color) : null, b = o.color2 ? col(o.color2) : a; const { x, y, z } = o, r = 0.12 + (o.spread ?? 0) * 0.5;
    const g = (d: SpriteDef): SpriteDef => (o.gravity === undefined ? d : { ...d, gravity: o.gravity });
    switch (o.kind ?? 'dust') {
      case 'dust': c.puff(g(R.P.dust), n * 0.36, x, y, z, v, up * 0.7, r, s * 1.15, a ?? c.dust, b === a ? null : b, 0, life); break;
      case 'spark': c.puff(g(R.P.spark), n * 0.6, x, y, z, v * 1.4, up * 1.2, r, s, a, b === a ? null : b, 0, life); c.sprites.emit(R.P.star, x, y, z, 0, 0, 0, 0.95 * s, null, b); break;
      case 'smoke': c.puff(g(R.P.smoke), n * 0.35, x, y, z, v * 0.5, up * 0.6, r, s, a, b === a ? null : b, 0, life); break;
      case 'lint': c.puff(g(R.P.lint), n * 0.5, x, y, z, v, up, r, s, a, b, 0, life); c.puff(g(R.P.fibre), n * 0.25, x, y, z, v, up, r, s, a, b, 0, life); break;
      case 'splinter': c.toss(R.T.splinter, n * 0.35, x, y, z, v, up * 1.3, a ?? col('#e6ba7c'), b ?? col('#b07c40'), s); c.toss(R.T.sliver, n * 0.3, x, y, z, v, up * 1.2, a ?? col('#e6ba7c'), b ?? col('#b07c40'), s); c.puff(R.P.sawdust, n * 0.5, x, y, z, v * 0.8, up, r, s); break;
      case 'button': c.toss(R.T.button, n, x, y, z, v, up * 1.4, a ?? R.C_BUTTONS, undefined, s); break;
      case 'petal': c.puff(g(R.P.petal), n * 0.8, x, y, z, v, up, r, s, a, b, 0, life); break;
      case 'ice': c.sprites.emit(R.P.ice6, x, y, z, 0, 0, 0, 1.2 * s); c.toss(R.T.ice, n * 0.35, x, y, z, v, up * 1.2, a ?? col('#d8efff'), col('#ffffff'), s); c.puff(g(R.P.rime), n * 0.5, x, y, z, v, up, r, s, null, a, 0, life); break;
      case 'fire': c.puff(g(R.P.flame), n * 0.4, x, y, z, v * 0.5, up * 0.6, r, s * 1.3, a, b, 0, life); c.puff(R.P.ember, n * 0.35, x, y, z, v, up, r, s, null, null, 0, life); break;
      case 'star': c.puff(g(R.P.foil), n * 0.6, x, y, z, v, up, r, s, a, b, 0, life); c.puff(R.P.glint, n * 0.2, x, y, z, v * 0.5, up * 0.5, r, s, a); break;
      case 'splash': R.splash(c, x, y, z, s * (0.6 + n * 0.04)); c.puff(g(R.P.drop), n * 0.5, x, y, z, v, up * 1.3, r, s, a, null, 0, life); break;
    }
  }
  /** expanding ground ring */
  ring(x: number, z: number, r: number, color: string, dur = 0.6): void { this.fx?.decals.add(D.RING, x, z, r, col(color), dur, { p: 1 }); }
  /** floating combat text in world space */
  text(x: number, y: number, z: number, s: string, color = '#fff3d0', size = 1): void { this.fx?.texts.add(s, x, y, z, col(color), size * 0.8, 1.2, 1, 2); }
  /** a push on the camera. Blows that keep coming count for less and less, so a battery of mortars does not make the room tremble; `must` = one that has to be felt (the Lamp, a boss). */
  addShake(a: number, must = false): void { const k = a * vfxSettings.shake * (must ? 1 : 1 - 0.85 * this.tired); if (!must) this.tired = Math.min(1, this.tired + 0.12 + a * 0.6); this.shake = Math.min(1, this.shake + k); this.kick = Math.min(1, Math.max(this.kick, k) + Math.min(this.kick, k) * 0.35); }
  /** the push the camera gets this frame, 0..1; reading it takes it */
  takeKick(): number { const k = this.kick; this.kick = 0; return k; }
  /** light that decays over `dur` seconds and also lights smoke */
  flash(x: number, y: number, z: number, color: string, intensity: number, radius: number, dur = 0.25): void { this.fx?.flash(x, y, z, color, intensity, radius, dur); }

  private enemy(id: number, c: ViewCtx): Enemy | undefined { if (this.mapTick !== c.state.tick) { this.mapTick = c.state.tick; this.byId.clear(); for (const e of c.state.enemies) this.byId.set(e.id, e); } return this.byId.get(id); }
  /** 1 = done by a player at this screen, less = by a friend */
  private loud(by: number): number { return this.ctx!.localSlots.includes(by) ? 1 : 0.4; }
  /** the same for the looks, which are quieter in themselves. A tower is nobody's: it speaks as its builder would */
  private near(ctx: ViewCtx, by: number): number { return by >= 100 || ctx.localSlots.includes(by) ? 1 : 0.55; }
  /** shake falls off with distance from what the player looks at */
  private quake(a: number, x: number, z: number, must = false): void { const f = this.ctx!.engine.focus, d = len2(f.x - x, f.z - z); this.addShake(a / (1 + d * 0.045), must); }

  update(ctx: ViewCtx): void {
    const c = this.init(ctx), dt = ctx.dt; c.begin(dt); this.shake = Math.max(0, this.shake - dt * 2); this.tired = Math.max(0, this.tired - dt * 0.5); this.hits = this.deaths = this.pickups = this.numbers = this.spawns = this.splashes = 0;
    if (dt > 0) { this.enemyStatus(ctx, c, dt); this.heroes(ctx, c, dt); this.dolls.update(ctx, c, dt); this.mechs(ctx); this.ambient(ctx, c, dt); this.each(ctx, c); }
    if (this.goldT > 0) this.goldT -= dt;
    c.end(dt);
  }

  // ------------------------------------------------------------------ continuous
  /** what the looks draw all the time round whoever stands: beams, threads, moons */
  private each(ctx: ViewCtx, c: Core): void {
    for (const h of ctx.state.heroes) if (h.state !== 'gone') lookOf(ctx, h.id)?.each?.(c, ctx, h); for (const t of ctx.state.towers) lookOf(ctx, 100 + t.id)?.each?.(c, ctx, t);
  }
  private enemyStatus(ctx: ViewCtx, c: Core, dt: number): void {
    const L = ctx.state.enemies, a = ctx.alpha, q = c.sprites.k * dt * Math.min(1, 40 / Math.max(1, L.length * 0.5)); tmp.length = 0; let lights = 0, wet = 0;
    for (const e of L) {
      const f = e.flags; if (f & EF.INSIDE || !(f & MARKS)) continue;
      const x = e.px + (e.x - e.px) * a, z = e.pz + (e.z - e.pz) * a, s = R.PEST[e.type].size * e.scale, y = c.ground.y(x, z) + Math.max(0, e.alt), h = 0.45 * s;
      if (f & EF.STITCHED) tmp.push(e);
      if (f & EF.BURNING) { // the flame itself belongs to the pest (view/pests/overlay): here are its sparks and its light
        if (Math.random() < 2.2 * q) c.puff(R.P.ember, 1 / c.sprites.k, x, y + h, z, 0.5, 1.4, 0.3 * s, 1);
        if (lights < 5) { lights++; ctx.engine.lights.flash(x, y + h + 0.6, z, col('#ff8a34'), 2.4 + Math.sin(c.now * 9 + e.id) * 0.3, 3.6, 0.7); }
      }
      if (f & EF.INKED && wet < 70) { wet++; X.inked(c, e.id, x, y, z, 0.85 * s, c.now, wet < 24); }
      if (f & EF.LOADED && Math.random() < 0.9 * dt) c.toss(R.T.coin, 1, x, y + h * 1.6, z, 0.9, 3, col(R.BRASS));
      if (f & EF.HURRY && Math.random() < 3 * q) c.puff(R.P.dust, 1 / c.sprites.k, x, y + 0.08, z, 0.4, 0.4, 0.15 * s, 0.8, c.dust, null, 0, 0.7);
      if (f & EF.ROLLING && Math.random() < 6 * q) c.puff(R.P.dust, 1 / c.sprites.k, x, y + 0.1, z, 0.7, 0.5, 0.2, 0.9, c.dust, null, 0, 0.8);
      if (f & EF.BURROWED) { const g = c.y(x, z); if (Math.random() < 6 * q) c.puff(R.P.sawdust, 1, x, g + 0.06, z, 0.9, 1.6, 0.3, 1.4, c.dust, c.dustDark); if (Math.random() < 4 * q) c.toss(R.T.pebble, 1, x, g + 0.06, z, 0.8, 1.9, c.dustDark, c.dust, 0.7); if (Math.random() < 3.4 * q) c.puff(R.P.dust, 1, x, g + 0.05, z, 0.4, 0.3, 0.25, 1, c.dust); }
    }
    if (tmp.length > 1) this.stitches(c, a);
  }
  /** Nål's stitch: visible red thread through the whole party, nearest neighbour first */
  private stitches(c: Core, a: number): void {
    let cur = tmp.pop()!; const red = col(R.THREAD);
    while (tmp.length) {
      let b = 0, bd = 1e9; for (let i = 0; i < tmp.length; i++) { const d = (tmp[i].x - cur.x) ** 2 + (tmp[i].z - cur.z) ** 2; if (d < bd) { bd = d; b = i; } }
      const n = tmp[b]; tmp[b] = tmp[tmp.length - 1]; tmp.length--;
      if (bd < 500) { const x0 = cur.px + (cur.x - cur.px) * a, z0 = cur.pz + (cur.z - cur.pz) * a, x1 = n.px + (n.x - n.px) * a, z1 = n.pz + (n.z - n.pz) * a; c.thread(x0, c.ground.y(x0, z0) + Math.max(0, cur.alt) + 0.5 * R.PEST[cur.type].size * cur.scale, z0, x1, c.ground.y(x1, z1) + Math.max(0, n.alt) + 0.5 * R.PEST[n.type].size * n.scale, z1, red, 0.055, 0.1, 0.25, 0.05); }
      cur = n;
    }
  }
  private heroes(ctx: ViewCtx, c: Core, dt: number): void {
    const a = ctx.alpha;
    for (const h of ctx.state.heroes) {
      if (h.state === 'gone') continue; const x = h.px + (h.x - h.px) * a, z = h.pz + (h.z - h.pz) * a, y = c.y(x, z), walk = Math.random();
      if (h.dashT > 0 || h.flags & HF.DASHING) { const gold = h.hero === 'saga' && this.dolls.darting(h.id, c.now), pc = col(gold ? X.GOLD : R.PLAYER[h.color % 4]); if (gold) c.trail(9020 + h.id, x, y + 1.0, z, 0.22, col('#ffffff'), 0.34, RB.STREAK, 1, 1); c.trail(9000 + h.id, x, y + 0.75, z, 0.5, pc, 0.3, RB.LIGHT, 1, 1); c.trail(9010 + h.id, x, y + 1.3, z, 0.07, col('#ffffff'), 0.22, RB.STREAK, 1, 1); if (Math.random() < 14 * dt) c.puff(R.P.dust, 1, x, y + 0.1, z, 0.8, 0.5, 0.15, 1, c.dust, null, 0, 0.8); }
      if (h.moving > 0.3 && dt > 0 && ctx.def.waterY !== null && c.ground.isWater(x, z)) c.wade(x, z, (h.x - h.px) * 30, (h.z - h.pz) * 30, 0.55);
      if (h.moving > 0.5 && !(h.flags & HF.DASHING) && walk < 2.6 * dt * c.sprites.k) { if (ctx.def.waterY !== null && c.ground.y(x, z) < ctx.def.waterY - 0.02) R.splash(c, x, ctx.def.waterY, z, 0.55); else c.puff(R.P.dust, 1, x, y + 0.05, z, 0.35, 0.25, 0.1, 0.55, c.dust, null, 0, 0.7); }
      if (h.flags & HF.HASTE && Math.random() < 3 * dt) c.puff(R.P.foil, 1, x, y + 0.5, z, 0.3, 0.9, 0.35, 0.9);
    }
    for (const s of ctx.state.soldiers) if (s.kind === 'stag') { // the Wild Hunt: brush strokes of light behind the stag, more deer drawn in light on either side
      const x = s.px + (s.x - s.px) * a, z = s.pz + (s.z - s.pz) * a, y = c.y(x, z), sx = Math.sin(s.dir), sz = Math.cos(s.dir), g = col('#fbffd0'), g2 = col('#c4ee7a'), k = 8000 + s.id * 8;
      c.trail(k, x - sx * 0.4, y + 1.1, z - sz * 0.4, 1.3, g2, 0.62, RB.LIGHT, 1, 1); c.trail(k + 1, x + sz * 0.55, y + 2.2, z - sx * 0.55, 0.14, g, 0.5, RB.STREAK, 1, 1); c.trail(k + 2, x - sz * 0.55, y + 2.2, z + sx * 0.55, 0.14, g, 0.5, RB.STREAK, 1, 1);
      for (let i = 0; i < 4; i++) { const sd = i & 1 ? 1 : -1, lag = 1.3 + (i >> 1) * 1.7, wide = 1.5 + (i >> 1) * 0.5, ph = c.now * 11 + i * 1.7, up = Math.abs(Math.sin(ph)) * 0.7, px = x - sx * lag + sz * sd * wide, pz = z - sz * lag - sx * sd * wide, py = c.y(px, pz); yawQ(s.dir); const w = 0.95 - (i >> 1) * 0.12; mulQ(0, Q.y, 0, Q.w, Math.sin(Math.cos(ph) * 0.14), 0, 0, Math.cos(Math.cos(ph) * 0.14)); c.light.push(SH.DEER, px, py + up, pz, Q.x, Q.y, Q.z, Q.w, w, w, w, i < 2 ? g : g2, undefined, 1); c.trail(k + 4 + i, px - sx * 0.7, py + up + 0.95, pz - sz * 0.7, 0.42 * w, i < 2 ? g : g2, 0.36, RB.LIGHT, 1, 1); }
      ctx.engine.lights.flash(x, y + 1.8, z, g, 16, 9, 3); this.hoof += dt; const st = this.hoof > 0.21; if (st) this.hoof = 0; R.stagWake(c, x, z, sx, sz, dt, st);
    }
  }

  /** states of the whole diorama: quilt over the Lamp, a Lamp in trouble, wing dust while the Hawkmoth darkens the room */
  private ambient(ctx: ViewCtx, c: Core, dt: number): void {
    const s = ctx.state, l = ctx.def.lamp, hp = s.lampHp / Math.max(1, s.lampMaxHp), reach = s.lamp?.r ?? 0;
    this.reach += (reach - this.reach) * (1 - Math.exp(-4 * dt)); if (this.reach > 0.5) c.decals.push(D.LAMPLIGHT, l.x, c.y(l.x, l.z), l.z, this.reach, this.reach, 0, col('#ffd257'), hp > 0 ? 0.35 + 0.65 * ctx.engine.night : 0, 0, c.now, 0.37);
    if (s.lampShield > 0) this.quilt(c, l.x, l.y - 0.2, l.z, 1.35, 7, Math.min(1, s.lampShield / 12) * 0.55 + 0.45, 0.5);
    if (hp < 0.4 && hp > 0) { const q = (0.4 - hp) * 2.5; if (Math.random() < (1 + 3 * q) * dt) c.puff(R.P.smoke, 1, l.x, l.y + 0.35, l.z, 0.1, 0.9, 0.12, 0.6 + q * 0.4); if (Math.random() < 0.9 * q * dt) { c.puff(R.P.spark, 6, l.x, l.y + 0.1, l.z, 2, 2.4, 0.1); c.flash(l.x, l.y + 0.3, l.z, '#ffb060', 5, 6, 0.12, 0.6); } }
    if (s.dim > 0.05) { const b = ctx.def.bounds, R2 = b.type === 'rect' ? b.hx : b.r, n = c.sprites.count(16 * s.dim * dt); for (let i = 0; i < n; i++) { const x = rnd(-1, 1) * R2, z = rnd(-1, 1) * (b.type === 'rect' ? b.hz : b.r); if (c.ground.edge(x, z) > 0) c.sprites.emit(R.P.scale, x, c.y(x, z) + rnd(3, 6), z, 0, -0.4, 0, 1.3, col('#caa860'), col('#4a3644'), 0, 1.7); } }
  }
  /** a loose ring of quilt squares, tugging at their stitches */
  private quilt(c: Core, x: number, y: number, z: number, r: number, n: number, k: number, size: number): void {
    for (let i = 0; i < n; i++) { const a = c.now * 0.9 + i / n * 6.283, s = size * k, w = 0.2 * Math.sin(c.now * 2.3 + i * 1.9), cx = Math.sin(a), cz = Math.cos(a); yawQ(a + w); const qy = Q.y, qw = Q.w; mulQ(0, qy, 0, qw, Math.sin(0.785 + w * 0.3), 0, 0, Math.cos(0.785 + w * 0.3)); c.rich.push(RS.PATCH, x + cx * r, y + 0.12 * Math.sin(c.now * 1.7 + i * 2.4), z + cz * r, Q.x, Q.y, Q.z, Q.w, s, s, s, R.C_BUTTONS[i % 6], R.C_BUTTONS[(i + 2) % 6]); }
  }

  // ------------------------------------------------------------------ mechanisms and telegraphs
  private mechs(ctx: ViewCtx): void { const M = ctx.state.mechs; for (let i = 0; i < M.length; i++) { const m = M[i]; if (m.warnT > 0) { if (!this.warned.has(i)) { this.warned.set(i, 1); this.telegraph(ctx, i, m.warnT); } } else if (m.activeT <= 0 || m.cd > 0) this.warned.delete(i); } }
  private pathOf(ctx: ViewCtx, i: number): Path { this.paths ??= ctx.def.paths.map((p, k) => new Path(p.pts, p.width, k)); return this.paths[Math.min(i, this.paths.length - 1)]; }
  /** paint the danger area on the ground for `dur` seconds; it fills up as time runs out */
  private telegraph(ctx: ViewCtx, i: number, dur: number): void { const d = ctx.def.mechs[i]; if (!d) return; const good = !!d.effect.buffRate && !d.effect.dps && !d.effect.burst; for (const s of d.shapes) this.shape(ctx, s, dur, col(good ? R.GOOD : R.MACHINE), good); }
  /** hazard marking for any mechanism shape */
  shape(ctx: ViewCtx, s: MechShape, dur: number, color: THREE.Color, good = false): void {
    const q = good ? 2 : 0;
    const c = this.init(ctx); if (s === 'all') { const b = ctx.def.bounds, r = b.type === 'rect' ? b.hx : b.r, hz = b.type === 'rect' ? b.hz : b.r; c.decals.add(D.WARNALL, 0, 0, r, color, dur, { hz, p: q }); return; }
    if ('r' in s) { c.decals.add(D.WARN, s.x, s.z, s.r, color, dur, { p: q }); return; }
    const p = this.pathOf(ctx, s.path), a = Math.max(0, Math.min(s.from, s.to)), b = Math.min(p.length, Math.max(s.from, s.to)), tot = b - a, n = Math.max(1, Math.round(tot / 2.6)); let A = p.at(a);
    for (let k = 0; k < n; k++) { const s1 = tot * (k + 1) / n, B = p.at(a + s1); c.decals.band(A.x, A.z, A.tx, A.tz, B.x, B.z, B.tx, B.tz, tot * k / n, s1, p.width / 2 + 0.35, tot, color, dur, q); A = B; }
  }
  /** straight lane from (x,z) toward dir */
  lane(x: number, z: number, dir: number, len: number, hw: number, dur: number, color = R.ENAMEL): void { const c = this.fx; if (!c) return; const sx = Math.sin(dir), sz = Math.cos(dir), n = Math.max(1, Math.round(len / 3)); for (let k = 0; k < n; k++) { const a = len * k / n, b = len * (k + 1) / n; c.decals.band(x + sx * a, z + sz * a, sx, sz, x + sx * b, z + sz * b, sx, sz, a, b, hw, len, col(color), dur, 1); } }

  // ------------------------------------------------------------------ events
  onEvent(e: SimEvent, ctx: ViewCtx): void {
    const c = this.init(ctx), S = ctx.state, few = this.hits > 14 || S.enemies.length > 140, plot = 'plot' in e ? ctx.def.plots[e.plot] : undefined, l = ctx.def.lamp;
    switch (e.e) {
      case 'hit': {
        const en = this.enemy(e.id, ctx); if (en && en.flags & EF.INSIDE) break; this.hits++; const B = R.BLOW; if (this.hits < 50) { if (!this.flight?.(e.x, e.y, e.z, B)) { B.x = B.y = B.z = 0; if (e.src === 'melee') { B.x = Math.random() - 0.5; B.z = Math.random() - 0.5; } } if (e.src === 'blade') R.BLADE.heavy = this.dolls.blow(e.x, e.z, c.now, B); R.hit(c, e.src, e.x, e.y, e.z, e.crit, en && R.PEST[en.type], few, R.isHard(en?.type) || !!en && en.shield > 0); B.x = B.y = B.z = 0; } const m = vfxSettings.damageNumbers;
        if (m !== 'off' && (m === 'all' || e.crit) && e.dmg >= 0.5 && this.numbers < 40) { this.numbers++; const s = en ? R.PEST[en.type].size * en.scale : 1; c.texts.damage(e.id, e.x, e.y + 0.35 + s * 0.35, e.z, e.dmg, e.crit, col(e.crit ? '#ffc21e' : INK[e.src] ?? '#fff3d0')); }
        break;
      }
      case 'die': { this.deaths++; R.death(c, e.type, e.x, e.y, e.z, e.scale, this.deaths > 4 || S.enemies.length > 120); // the body falls first (view/pests); a boss takes over two seconds
        if (BOSSES[e.type]) { const x = e.x, z = e.z; this.quake(0.5, x, z, true); c.later(R.FALL, () => this.quake(0.9, x, z, true)); } else if (e.type === 'stag') this.quake(0.25, e.x, e.z); break; }
      case 'spawn': break; // it comes out of its gate; the gate does the talking
      case 'split': { const y = c.y(e.x, e.z) + 0.5; c.sprites.emit(R.P.pop, e.x, y, e.z, 0, 0, 0, 1.4); c.puff(R.P.lint, 6, e.x, y, e.z, 3, 2.4, 0.3, 1.1); break; }
      case 'shieldbreak': { const y = c.y(e.x, e.z) + 0.6; c.sprites.emit(R.P.crit, e.x, y, e.z, 0, 0, 0, 1.1, col('#ffffff'), col('#e07a5a')); c.toss(R.T.scrap, 5, e.x, y, e.z, 2.6, 4, col('#e0705a'), undefined, 1.1); c.puff(R.P.fibre, 5, e.x, y, e.z, 2.4, 2.4, 0.2, 1.2, col('#ff9a7a')); break; }
      case 'shot': this.shot(e, c); break;
      case 'impact': { const mine = landBy(e.kind); if (mine) mine(c, e, ctx); else this.impact(e, c); break; }
      case 'chain': { const mine = lookOf(ctx, 100 + e.tower)?.chain; if (mine) mine(c, e, ctx); else this.chain(e.pts, c); break; }
      case 'pulse': { const mine = lookOf(ctx, 100 + e.tower)?.pulse; if (mine) mine(c, e, ctx); else this.pulse(e, ctx, c); break; }
      case 'build': if (plot) R.build(c, plot.x, plot.z, plot.kind === 'std'); break;
      case 'upgrade': if (plot) R.upgrade(c, plot.x, plot.z, e.level); break;
      case 'sell': if (plot) { R.sell(c, plot.x, plot.z, e.gold); this.text(plot.x, c.y(plot.x, plot.z) + 2.4, plot.z, `+${Math.round(e.gold)}`, '#ffd061', 1.1); } break;
      case 'broke': if (plot) { R.broke(c, plot.x, plot.z); this.quake(0.3, plot.x, plot.z); } break;
      case 'jam': { const t = S.towers.find((q) => q.id === e.tower); if (t) { R.jam(c, e.kind, t.x, t.z, e.dur); if (e.kind === 'knock') this.quake(0.3, t.x, t.z); } break; }
      case 'free': { const t = S.towers.find((q) => q.id === e.tower); if (t) R.free(c, t.x, t.z); break; }
      case 'lampup': R.upgrade(c, l.x, l.z, 4); c.sprites.emit(R.P.rays, l.x, l.y, l.z, 0, 0, 0, 3.4, col('#ffe27a'), null, 0.1, 2); break;
      case 'flare': c.overlay.rays(e.x, l.y, e.z, '#ffe9a0', 1.6); c.decals.add(D.RING, e.x, e.z, e.r, col('#ffd45a'), 0.9, { p: 1 }); c.decals.add(D.RING, e.x, e.z, e.r * 0.8, col('#fff6d0'), 0.9, { p: 1, delay: 0.1 }); c.decals.add(D.BURST, e.x, e.z, e.r, col('#ffe27a'), 0.8, { p: 1 }); c.sprites.emit(R.P.crit, e.x, l.y, e.z, 0, 0, 0, 4, col('#fff6c0'), col('#ff8a1e'), 0, 1.6); c.flash(e.x, l.y, e.z, '#ffe2a0', 60, 24, 1); this.addShake(0.6); break;
      case 'pour': { const h = S.heroes[e.by]; if (plot && h) this.pour(h.x, h.z, plot.x, plot.z, c); break; }
      case 'coin': if (this.deaths < 8) c.puff(R.P.foil, 1 + Math.min(3, e.value * 0.3), e.x, c.y(e.x, e.z) + 0.5, e.z, 1.2, 2.6, 0.1, 1); break;
      case 'pickup': this.picked(e, ctx, c); break;
      case 'income': { const t = S.towers.find((q) => q.id === e.tower); if (t) { R.income(c, t.x, t.z, e.value); c.texts.add(`+${Math.round(e.value)}`, t.x, c.y(t.x, t.z) + 2.7, t.z, col('#ffd061'), 0.95, 1.6, 0.95, 3); } break; }
      case 'lamp': if (c.now - this.lampFlick > 0.18) { this.lampFlick = c.now; R.lampHit(c, l.x, l.y, l.z, e.x, e.z, e.dmg); c.overlay.edge(l.x, l.y, l.z, '#ff3b2a', Math.min(1.4, 0.75 + e.dmg * 0.06), 0.6); this.addShake(Math.min(0.55, 0.26 + e.dmg * 0.03), true); } break;
      case 'gate': { const p = ctx.def.paths[e.gate]; if (p) { const q = this.pathOf(ctx, e.gate).at((p.gate?.s ?? 3) + 0.4); R.horn(c, q.x, q.z, q.tx, q.tz, false); } break; }
      case 'wave': if (e.boss) this.addShake(0.2); break;
      case 'waveclear': R.waveClear(c, l.x, l.y, l.z, e.perfect); break;
      case 'entrance': { const sx = Math.sin(e.dir), sz = Math.cos(e.dir); R.horn(c, e.x - sx, e.z - sz, sx, sz, true); c.overlay.tone(e.x, c.y(e.x, e.z), e.z, '#2a1838', 0.24, e.dur + 0.3, 6); break; }
      case 'boss': { const b = this.enemy(e.id, ctx); if (b) { R.bossEntrance(c, b.x, b.z); this.addShake(0.8, true); } break; }
      case 'act': this.act(e, ctx, c); break;
      case 'tell': if (e.len > 0) this.lane(e.x, e.z, e.dir, e.len, e.r, e.dur); else c.decals.add(D.WARN, e.x, e.z, e.r, col(R.ENAMEL), e.dur); for (const id of e.towers ?? []) { const t = S.towers.find((q) => q.id === id); if (t) { c.decals.add(D.WARN, t.x, t.z, 1.75, col(R.ENAMEL), e.dur); c.sprites.emit(R.P.pop, t.x, c.y(t.x, t.z) + 1.6, t.z, 0, 0, 0, 2.2, col('#ffffff'), col(R.ENAMEL)); } } break;
      case 'steal': { const y = c.y(e.x, e.z); c.toss(R.T.coin, Math.min(8, 2 + e.value / 6), e.x, y + 0.8, e.z, 1.6, 5, col(R.BRASS)); c.texts.add(`−${Math.round(e.value)}`, e.x, y + 2.6, e.z, col('#ff6a55'), 0.95, 1.3, 1, 3); break; }
      case 'escaped': { const y = c.y(e.x, e.z); c.puff(R.P.dust, 4, e.x, y + 0.2, e.z, 2, 0.8, 0.3, 1.1, c.dust); if (e.value > 0) c.texts.add(`−${Math.round(e.value)}`, e.x, y + 2.2, e.z, col('#ff6a55'), 1.1, 1.6, 1, 3); break; }
      case 'heal':
        if (e.what === 'lamp') { c.puff(R.P.firefly, 7, l.x, l.y - 0.4, l.z, 0.8, 1.6, 0.7, 1.3); c.sprites.emit(R.P.pop, l.x, l.y, l.z, 0, 0, 0, 2.2, col('#ffffff'), col('#ffc93c')); }
        else if (e.what === 'tower') c.wheel(R.P.glint, 3, e.x, e.z, 0.8, 1.4, 0.2, 1.4, 0.4, 0.9);
        else if (!few) c.puff(R.P.firefly, 2, e.x, c.y(e.x, e.z) + 0.5, e.z, 0.4, 0.9, 0.4, 1, col('#d8ff8a'), col('#6fd04a')); break;
      case 'charmfx': R.charmFx(c, e.id, e.x, e.z, e.r); if (e.id === 'powderkegs') this.quake(0.35, e.x, e.z); break;
      case 'phase':
        if (e.phase === 'victory') { // dawn breaks behind the Lamp: rays, rings of light, petals from above
          c.overlay.rays(l.x, l.y, l.z, '#ffe9a8', 6); c.sprites.emit(R.P.crit, l.x, l.y, l.z, 0, 0, 0, 4.2, col('#fff3b0'), col('#ff9a2e'), 0, 1.7); this.addShake(0.35);
          for (let i = 0; i < 5; i++) c.later(i * 0.5, () => { if (i < 3) c.decals.add(D.RING, l.x, l.z, 6 + i * 2.5, col(i & 1 ? '#fff6d0' : '#ffd45a'), 1.2, { p: 1, alpha: 0.8 }); c.puff(R.P.firefly, 9, l.x, l.y, l.z, 3, 3.4, 1, 1.5); for (let n = c.sprites.count(16); n > 0; n--) { const px = l.x + rnd(-13, 13), pz = l.z + rnd(-10, 10); c.sprites.emit(n % 3 ? R.P.petal : R.P.paper, px, c.y(px, pz) + rnd(6, 11), pz, rnd(-0.5, 0.5), -0.4, rnd(-0.5, 0.5), 1.4, n % 3 ? null : col(n & 1 ? '#ffc93c' : '#2f8fd0'), null, rnd(0, 0.5), 1.5); } });
        } else if (e.phase === 'defeat') { // the Lamp goes out: one white drawing, then dusk and a thin thread of smoke
          c.sprites.emit(R.P.crit, l.x, l.y, l.z, 0, 0, 0, 3.6, col('#ffffff'), col('#5a4a9a'), 0, 1.5); c.decals.add(D.RING, l.x, l.z, 14, col('#8a7ad0'), 1.2, { p: 1 }); c.overlay.tone(l.x, l.y, l.z, '#141030', 0.72, 4.5, 3.2); this.addShake(0.7); c.toss(R.T.ice, 9, l.x, l.y, l.z, 4, 5, col('#ffe6b0'), col('#ffffff'), 1.1);
          for (let i = 0; i < 16; i++) c.sprites.emit(R.P.wisp, l.x, l.y, l.z, rnd(-0.12, 0.12), rnd(1, 1.6), rnd(-0.12, 0.12), 2.2, null, null, 0.4 + i * 0.2, 1.8); } break;
      case 'swing': { const k = this.loud(e.by); X.swing(c, e, S.heroes[e.by]?.color ?? 0, k); this.dolls.stroke(e, c.now); if (e.step === 3 && k > 0.9) { const x = e.x + Math.sin(e.dir) * 2.4, z = e.z + Math.cos(e.dir) * 2.4; c.later(0.17, () => this.quake(0.16, x, z)); } break; }
      case 'sign': this.dolls.sign(e, this.loud(e.by)); break;
      case 'burst': { const mine = lookOf(ctx, e.by)?.bursts?.[e.kind]; if (mine) { mine(c, e, ctx, this.near(ctx, e.by)); break; } const k = this.loud(e.by); switch (e.kind) {
        case 'seam': X.seamBurst(c, e.x, e.z, e.r, e.dir, k); this.quake(0.24 * k, e.x, e.z); break;
        case 'shards': X.mended(c, e.x, e.z, e.r, k); this.quake(0.5 * k, e.x, e.z); break;
        case 'splash': X.inkSplash(c, e.x, e.z, e.r, few || ++this.splashes > 4); break;
        case 'blot': X.blotShut(c, e.x, e.z, e.r, k); this.quake(0.34 * k, e.x, e.z); break;
        case 'sign': X.signLands(c, e.x, e.z, e.r, k); this.quake(0.2 * k, e.x, e.z); break;
        default: { const any = burstBy(e.kind), b: { x: number; z: number; r: number } = e; if (any) any(c, e, ctx, this.near(ctx, e.by)); else this.ring(b.x, b.z, b.r, '#fff0d0'); } } break; }
      case 'dash': R.dash(c, e.x, e.z, e.dir); break;
      case 'react': react(c, e.k, e.x, e.y, e.z, Math.max(1, REACTIONS[e.k]?.r ?? 1)); break;
      case 'wake': lookOf(ctx, 100 + e.id)?.wake?.(c, e, ctx); break;
      case 'tower': (e.k === 'port' ? LOOKS.portal /* its id is whoever fell in */ : lookOf(ctx, 100 + e.id))?.tower?.(c, e, ctx); break;
      case 'cast': { const mine = lookOf(ctx, e.by)?.cast; if (mine) { mine(c, e, ctx, this.near(ctx, e.by)); break; } } if (e.again) break; if (e.slot !== 'r') { if (e.hero === 'saga') { this.dolls.dart(e.by, c.now); X.dart(c, e.x, e.z, e.dir, this.loud(e.by)); this.quake(0.14 * this.loud(e.by), e.x, e.z); break; } if (e.hero === 'rune') { X.fullStop(c, e.x, e.z, e.dir, this.loud(e.by)); break; }
        R.heroQ(c, e.hero, e.x, e.z, e.dir, e.hero === 'flint' ? 7.5 : 20, this.loud(e.by)); this.quake((e.hero === 'tinn' ? 0.4 : 0.12) * this.loud(e.by), e.x, e.z); break; }
        R.heroR(c, e.hero, e.x, e.z, e.dir, 7, this.loud(e.by)); if (e.hero === 'rune') X.lastChapter(c, e.x, e.z, this.loud(e.by)); this.quake((e.hero === 'flint' ? 0.7 : 0.4) * this.loud(e.by), e.x, e.z); if (e.hero === 'tinn') this.banners.push({ x: e.x, z: e.z, t: 0, dir: e.dir });
        if (e.hero === 'naal') { c.later(0.4, () => { for (let i = 0; i < 6; i++) R.mend(c, l.x + Math.cos(i) * 1.2, l.y - 1, l.z + Math.sin(i) * 1.2, false); }); c.decals.add(D.QUILT, l.x, l.z, 6, col('#d8283a'), 2.4, { p: 1, delay: 0.3, color2: col('#2f7fb8'), alpha: 0.9 }); } break;
      case 'mechwarn': if (!this.warned.has(e.index)) { this.warned.set(e.index, 1); this.telegraph(ctx, e.index, e.dur); } break;
      case 'mech': this.mech(e.index, ctx, c); break;
      case 'charm': { const h = S.heroes[e.by]; if (h) R.charm(c, h.x, h.z, 1); break; }
      case 'ping': { const h = S.heroes[e.by], pc = col(R.PLAYER[(h?.color ?? 0) % 4]); this.pins.push({ x: e.x, z: e.z, t: 0, c: pc }); c.decals.add(D.PING, e.x, e.z, 2.3, pc, 5); c.sprites.emit(R.P.star, e.x, c.y(e.x, e.z) + 0.5, e.z, 0, 1, 0, 1.4, col('#ffffff'), pc, 0.14); if (this.pins.length > 8) this.pins.shift(); break; }
    }
  }
  private chain(pts: [number, number, number][], c: Core): void {
    const bc = col('#3f8cff'), p0 = pts[0]; if (!p0) return; c.flash(p0[0], p0[1], p0[2], '#a8ccff', 12, 7, 0.18, 0.4); c.sprites.emit(R.P.zap, p0[0], p0[1], p0[2], 0, 0, 0, 0.8);
    for (let i = 1; i < pts.length; i++) { const p = pts[i - 1], q = pts[i]; c.bolt(p[0], p[1], p[2], q[0], q[1], q[2], bc, i === 1 ? 0.2 : 0.15, 0.3, i === 1 ? 3 : 1); c.sprites.emit(R.P.zap, q[0], q[1], q[2], 0, 0, 0, 1.15); c.puff(R.P.cold, 3, q[0], q[1], q[2], 6, 4, 0.08, 1.1); if (i < 4) c.flash(q[0], q[1] + 0.4, q[2], '#9cc4ff', 9, 6, 0.2, 0.4); }
  }
  private pulse(e: Extract<SimEvent, { e: 'pulse' }>, ctx: ViewCtx, c: Core): void {
    const { x, z, r } = e, y = c.y(x, z);
    if (e.type === 'globe') R.frostPulse(c, x, z, r);
    else if (e.type === 'musicbox') { const t = ctx.state.towers.find((q) => q.id === e.tower); R.musicPulse(c, x, z, r, t?.branch === 'b' && t.level >= BRANCH_LEVEL); }
    else if (e.type === 'lavender') { c.wheel(R.P.lavender, 5 + r * 1.2, x, z, 0.6, 0.4, r * 1.6, 0.3, 0.3, 1.25); c.puff(R.P.lavender, 3, x, y + 1.9, z, 0.7, 0.7, 0.3, 0.9); }
    else if (e.type === 'leyden') { c.decals.add(D.STATIC, x, z, r, col('#6fa8ff'), 0.6); for (let i = 0; i < 5; i++) { const a = i / 6 * 6.28 + Math.random(), q = r * rnd(0.6, 0.95), bx = x + Math.cos(a) * q, bz = z + Math.sin(a) * q, by = c.y(bx, bz); c.bolt(x, y + 2.4, z, bx, by + 0.1, bz, col('#3f8cff'), 0.15, 0.3, 1); c.sprites.emit(R.P.zap, bx, by + 0.2, bz, 0, 0, 0, 0.7); } c.flash(x, y + 2, z, '#9cc4ff', 14, r + 3, 0.22, 0.5); }
    else if (e.type === 'toybox') c.wheel(R.P.foil, 8, x, z, 0.6, 1.6, 1, 2.6, 0.6);
    else c.decals.add(D.RING, x, z, r, col(R.GOOD), 0.6, { p: 1, alpha: 0.9 });
  }
  /** one coin arcs from the hero's hand into the plot */
  private pour(x0: number, z0: number, x1: number, z1: number, c: Core): void {
    const y = c.y(x0, z0) + 1.1, t = 0.34, dx = x1 - x0 + rnd(-0.3, 0.3), dz = z1 - z0 + rnd(-0.3, 0.3), y1 = c.y(x1, z1) + 0.35;
    c.debris.spawn(POUR, x0, y, z0, dx / t, (y1 - y) / t + 15 * t / 2, dz / t, col(R.BRASS), col(R.BRASS), 1.2);
    if (Math.random() < 0.35) c.later(t, () => { c.sprites.emit(R.P.glint, x1 + rnd(-0.4, 0.4), y1 + 0.2, z1 + rnd(-0.4, 0.4), 0, 0.5, 0, 0.8); c.puff(R.P.foil, 2, x1, y1, z1, 1, 1.6, 0.2, 0.8); });
  }
  private picked(e: Extract<SimEvent, { e: 'pickup' }>, ctx: ViewCtx, c: Core): void {
    const h = ctx.state.heroes[e.by], x = h ? h.x : e.x, z = h ? h.z : e.z, y = c.y(x, z); if (this.pickups++ < 6) R.pickup(c, e.kind, x, y + 1, z);
    if (e.kind === 'oil') { c.texts.add(`+${Math.round(e.value)}`, x, y + 2.1, z, col('#ffc23c'), 0.85, 1.1, 1, 2); return; }
    if ((e.kind !== 'coin' && e.kind !== 'bigcoin') || !ctx.localSlots.includes(e.by)) return;
    const live = this.goldT > 0, t = this.goldText; this.gold = live ? this.gold + e.value : e.value; this.goldT = 0.7; // one running total per pocketful
    if (live && t && t.t < t.life * 0.7) { t.s = `+${Math.round(this.gold)}`; t.t = 0.12; t.pop = 0; t.x = x + 0.2; t.z = z; } else this.goldText = c.texts.add(`+${Math.round(this.gold)}`, x + 0.2, y + 2.1, z, col('#ffd061'), 0.62, 1, 0.9, 2);
  }
  private shot(e: Extract<SimEvent, { e: 'shot' }>, c: Core): void {
    const sx = Math.sin(e.dir), sz = Math.cos(e.dir), hero = e.owner >= 0 && e.owner < 100;
    const gun = (n: number, d: SpriteDef, v: number, s: number, a?: string, b?: string): void => { for (let i = c.sprites.count(n); i > 0; i--) c.sprites.emit(d, e.x + sx * 0.2, e.y, e.z + sz * 0.2, sx * rnd(0.4, 1) * v + rnd(-0.4, 0.4), rnd(0, 0.8), sz * rnd(0.4, 1) * v + rnd(-0.4, 0.4), s, a ? col(a) : null, b ? col(b) : null); };
    const puff = (n: number, s: number, a: string, b: string): void => gun(n, R.P.smoke, 1.6, s, a, b), muzzle = (s: number, a?: string, b?: string): void => c.sprites.emit(R.P.star, e.x + sx * 0.3, e.y, e.z + sz * 0.3, sx, 0, sz, s, a ? col(a) : null, b ? col(b) : null);
    switch (e.kind) {
      case 'bolt': gun(2, R.P.finespark, 6, 1); break;
      case 'firearrow': gun(2, R.P.finespark, 4, 1); break;
      case 'button': case 'bead': muzzle(1.05); puff(3, 0.75, '#fff3dc', '#d3bfa4'); c.flash(e.x, e.y + 0.3, e.z, '#ffc070', 5, 4, 0.12); break;
      case 'iron': muzzle(1.6, '#ffffff', '#ffb03a'); gun(4, R.P.steam, 1.5, 1.2); gun(5, R.P.spark, 5, 1); this.quake(0.14, e.x, e.z); break;
      case 'mothball': puff(2, 0.7, '#ffffff', '#cfdfee'); break;
      case 'web': gun(2, R.P.fibre, 2.4, 1, '#ffffff'); break;
      case 'spit': gun(3, R.P.drop, 3, 1.2, '#e6d44a'); break;
      case 'longshot': muzzle(0.8, '#ffffff', '#ffb02e'); break;
      default: break;
    }
  }
  private impact(e: Extract<SimEvent, { e: 'impact' }>, c: Core): void {
    const { x, z } = e, y = Math.max(e.y, c.ground.y(x, z)); if (c.ground.isWater(x, z) && e.y < c.y(x, z) + 0.3) { R.splash(c, x, c.y(x, z), z, 0.8 + e.r * 0.5); if (e.r < 0.8) return; }
    switch (e.kind) {
      case 'button': R.mortar(c, x, y, z, Math.max(1.4, e.r), false); this.quake(0.2 + e.r * 0.03, x, z); break;
      case 'bead': R.mortar(c, x, y, z, Math.max(1, e.r), true); this.quake(0.08, x, z); break;
      case 'iron': R.ironSlam(c, x, y, z, Math.max(2.5, e.r)); this.quake(0.7, x, z); break;
      case 'ink': X.inkHit(c, x, e.y, z, Math.max(1, e.r), this.hits > 14 || ++this.splashes > 5); break;
      case 'mothball': c.sprites.emit(R.P.pop, x, y + 0.4, z, 0, 0, 0, 2.4, col('#ffffff'), col('#a8c8e8')); c.wheel(R.P.mist, 7, x, z, 0.4, 0.3, 3.4, 0.6, 0, 1.5, col('#ffffff'), col('#bcd0e8')); c.toss(R.T.pebble, 4, x, y + 0.2, z, 3, 4, col('#ffffff'), undefined, 0.9); c.decals.add(D.RING, x, z, Math.max(1.6, e.r), col('#e6f4ff'), 0.4, { p: 1 }); break;
      case 'web': R.web(c, x, z, Math.max(1.4, e.r), 3); break;
      case 'spit': c.puff(R.P.drop, 7, x, y + 0.2, z, 2.4, 2.8, 0.1, 1.4, col('#e6d44a')); c.sprites.emit(R.P.thud, x, y + 0.3, z, 0, 0, 0, 1.2, col('#fff6a0'), col('#a8962a')); c.decals.add(D.STICKY, x, z, Math.max(0.8, e.r), col('#b8a02a'), 2.4); break;
      case 'spark': c.sprites.emit(R.P.zap, x, y, z, 0, 0, 0, 0.9); break;
      case 'firearrow': c.sprites.emit(R.P.star, x, y + 0.15, z, 0, 1, 0, 0.8, null, col('#ff4a10')); c.puff(R.P.flame, 1, x, y, z, 0.1, 0.3, 0.05, 1); break;
      default: c.puff(R.P.dust, 1.4, x, y + 0.05, z, 0.8, 0.6, 0.05, 0.8, c.dust, null, 0, 0.8); if (e.r > 1) { R.groundWave(c, x, z, e.r, c.dust, 0.6); c.sprites.emit(R.P.star, x, y + 0.4, z, 0, 1, 0, 1.6); c.toss(R.T.button, 3, x, y + 0.2, z, 2.6, 4, R.C_BUTTONS); } break;
    }
  }
  private act(e: Extract<SimEvent, { e: 'act' }>, ctx: ViewCtx, c: Core): void {
    const en = this.enemy(e.id, ctx), y = c.y(e.x, e.z), s = en ? R.PEST[en.type].size * en.scale : 1.5;
    switch (e.act) {
      case 'windup': for (let i = 0; i < 3; i++) c.later(i * e.dur / 3, () => { const q = this.ctx && this.enemy(e.id, this.ctx); if (!q) return; const g = c.y(q.x, q.z) + 0.1; c.puff(R.P.dust, 2, q.x, g, q.z, 2.2, 0.8, 0.5, 1.3, c.dust); c.toss(R.T.pebble, 2, q.x, g, q.z, 2, 3, c.dustDark, c.dust); }); c.sprites.emit(R.P.glint, e.x, y + s * 0.9 + 0.3, e.z, 0, 0, 0, 1.8, col('#ff8a6a')); break;
      case 'charge': R.groundWave(c, e.x, e.z, 3 + s * 0.6, c.dust, 1); c.sprites.emit(R.P.rays, e.x, y + s * 0.4, e.z, 0, 0, 0, 1.4 + s * 0.3); this.quake(0.3, e.x, e.z); break;
      case 'roar': c.decals.add(D.RIPPLE, e.x, e.z, 7 + s, col('#ff8a5a'), 1, { p: 0.4 }); c.decals.add(D.BURST, e.x, e.z, 6 + s, col('#ffd0a0'), 0.5, { p: 1 }); for (let i = 0; i < 3; i++) c.sprites.emit(R.P.pop, e.x, y + s * 0.8, e.z, 0, 0, 0, 2 + s * 0.4, col('#ffffff'), col('#ff7a4a'), i * 0.13, 1.3); this.quake(0.7, e.x, e.z); break;
      case 'sweep': c.sprites.emit(SWEEP, e.x, y + 0.5, e.z, Math.sin(en?.dir ?? 0), 0, Math.cos(en?.dir ?? 0), 1.6 + s * 0.5); c.wheel(R.P.skirt, 11, e.x, e.z, 1.2, 0.2, 5, 0.6, 5, 1.6, c.dust); this.quake(0.3, e.x, e.z); break;
      case 'gust': c.wheel(R.P.powder, 14, e.x, e.z, 1.5, 1, 6, 0.8, 3, 2.4, col('#ffe9b0'), col('#c89a4a')); c.wheel(R.P.skirt, 13, e.x, e.z, 1.5, 0.2, 8, 0.4, 3, 1.8, c.dust); c.decals.add(D.RING, e.x, e.z, 7, c.dust, 0.7); c.decals.add(D.BURST, e.x, e.z, 8, col('#ffe9b0'), 0.6, { p: 1, alpha: 0.8 }); this.quake(0.35, e.x, e.z); break;
      case 'dive': c.wheel(R.P.scale, 12, e.x, e.z, 1, 1.8, 2, 1.4, 1, 1.4, col('#f0c766'), col('#6a4a64')); break;
      case 'summon': c.sprites.emit(R.P.pop, e.x, y + 0.6, e.z, 0, 0, 0, 2.4); c.puff(R.P.fibre, 8, e.x, y + 0.5, e.z, 3, 2.6, 0.5, 1.4, col('#ffffff')); c.decals.add(D.WEB, e.x, e.z, 1.6 + s * 0.4, col('#ffffff'), 2.4, { alpha: 0.9 }); break;
      case 'spit': c.puff(R.P.drop, 5, e.x, y + 0.6 * s, e.z, 1.6, 1.6, 0.1, 1.3, col('#e6d44a')); break;
      case 'jam': c.sprites.emit(R.P.star, e.x, y + 0.6 * s, e.z, 0, -1, 0, 1.2, col('#f4ff9a'), col('#7fae1e')); break;
      case 'eat': case 'chew': c.sprites.emit(R.P.star, e.x, y + 0.6 * s, e.z, 0, 0, 0, 0.8); c.puff(R.P.sawdust, 7, e.x, y + 0.5 * s, e.z, 2, 2, 0.4, 1.3); c.toss(R.T.sliver, 3, e.x, y + 0.5 * s, e.z, 2, 3, col('#c99a62')); break;
      default: break;
    }
  }
  private mech(i: number, ctx: ViewCtx, c: Core): void {
    const d = ctx.def.mechs[i]; if (!d) return; const good = !!d.effect.buffRate && !d.effect.dps && !d.effect.burst;
    for (const s of d.shapes) {
      if (s === 'all') continue;
      if ('r' in s) { c.decals.add(D.ACTIVE, s.x, s.z, s.r, col(good ? R.GOOD : R.MACHINE), 0.6); if (d.effect.burst) R.groundWave(c, s.x, s.z, Math.min(7, s.r), c.dust, 1); else c.wheel(R.P.skirt, 10, s.x, s.z, s.r * 0.5, 0.15, 2.5, 0.5, 0, 1, c.dust); }
      else { const p = this.pathOf(ctx, s.path), a = Math.max(0, Math.min(s.from, s.to)), b = Math.min(p.length, Math.max(s.from, s.to)); for (let k = a; k < b; k += 1.6) { const q = p.at(k, rnd(-1, 1)); c.puff(R.P.skirt, 1.2, q.x, c.y(q.x, q.z) + 0.15, q.z, 1.8, 0.8, 0.5, 1, c.dust); } }
    }
    if (good) c.wheel(R.P.foil, 16, d.x, d.z, 0.8, 0.8, 1.2, 3.4, 1.6, 1.1); if (d.effect.burst) this.quake(0.35, d.x, d.z);
  }
  dispose(): void { this.fx?.dispose(); this.fx = null; this.flight = null; this.pins.length = this.banners.length = 0; this.warned.clear(); }
}
const BOSSES: Partial<Record<EnemyId, true>> = { mouse: true, spider: true, centipede: true, hawkmoth: true };
const SWEEP: SpriteDef = { ...R.P.slash, life: [0.34, 0.38], size: [1.6, 1.8], color2: '#ff8a5a', form: [2.2, 0.26, 0, 0] };
const POUR = { ...R.T.coin, life: [0.34, 0.34] as const, bounce: 0, drag: 0 };
