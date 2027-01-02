/**
 * The companions that come with a weapon, whoever holds it: Glo (Embla's dragon), Grim (Ylva's wolf) and the copies of a Warden who is not there (Ravn). Modelled for the tower game, here in their coarse form.
 * What they do is in the rules (kinds `glo`, `grim`, `copy` of Helper); this file only shows it. Kinds are compared as plain words: the rules of an older night simply have none of them.
 * For the great ability `ride` the same dragon grows, and the Warden sits in the saddle: `figures.ride` tells the figure where that is.
 */
import * as THREE from 'three';
import { clamp, clamp01, damp, lerp, lerpAngle, smooth } from '@/core/math';
import { PLAYER_COLORS } from '@/core/palette';
import { Glo, GloFlock, HIDES, TIMES, type GloHide, type GloInput, type Spot } from '@/view/companions/glo';
import { Wolves } from '@/view/companions/grim';
import { idleInput, type FigInput, type HeroFigure } from '@/view/figures';
import { Shades } from '@/view/figures/ravn';
import { makeSwarmHero } from '@/view/figures/swarm';
import { col } from '@/view/fx/common';
import { HERO_SCALE } from '@/view/heroes';
import type { Helper, SwarmEvent, SwarmHero } from '../types';
import type { CrowdView } from './crowd';
import type { FiguresView } from './figures';
import { FK, FO } from './fx/flats';
import { kitOf } from './fx/kit';
import { P } from './fx/palette';
import type { SwarmCtx, SwarmSystem } from './types';

/** figure units → world, as the Wardens at night (figures.ts) */ const SIZE = HERO_SCALE * 1.15;
/** full-grown (the evolved weapon): this much larger, and its horns have turned to gold */ const GROWN = 1.7;
/** the hide of the grown one joins the list of the others, so that the flock can be asked for it by name */ const gilded = (): keyof typeof HIDES => { const all = HIDES as Record<string, GloHide>; all.gilded ??= { ...HIDES.coral, horn: '#ffcf4a' }; return 'gilded' as keyof typeof HIDES; };
/** where paws leave something behind: in snow, in sand */ const SNOW = new Set(['fells', 'pines']), SAND = new Set(['dunes']);
const WHITE = col('#ffffff'), FEATHER = col('#4a3f80'), INK = col('#1d1a3c'), FROST = col('#e4f0ff'), PRINT = col('#8fa8d8'), DUST = col('#d9b27a');

/** one dragon and what it has been told */
interface Dragon { glo: Glo; in: GloInput; seen: number; shotT: number; /** seconds into a breath, −1 none */ breath: number; /** seconds since the last flame of a breath that does not stop */ stream: number; len: number; half: number; grown: boolean; lift: number; show: number; ridden: number }
interface Ghost { /** its row in the shades */ row: number; src: { bones: HeroFigure['bones'] }; seen: number; x: number; z: number; still: number; shades: Shades }
interface Double { shades: Shades; fig: HeroFigure; /** a second figure for a copy that stands while he runs; made when the first one does */ own: HeroFigure | null; in: FigInput }

export function makePets(ctx: SwarmCtx, crowd: CrowdView, figures: FiguresView): SwarmSystem & { /** draws one helper if it is one of these */ take(s: Helper, x: number, z: number, yaw: number, c: SwarmCtx): boolean; finish(c: SwarmCtx): void } {
  const S = ctx.engine.scene, flock = new GloFlock({ coarse: true }), old = new GloFlock({ hide: gilded(), coarse: true }), dragons = new Map<number, Dragon>(), packs: (Wolves | undefined)[] = [], doubles: (Double | undefined)[] = [], ghosts = new Map<number, Ghost>(); let frame = 0; S.add(flock.group, old.group);
  const pack = (i: number, color: number): Wolves => { let w = packs[i]; if (!w) { w = packs[i] = new Wolves(1, { color: PLAYER_COLORS[color % 4], scale: SIZE, coarse: 2.1 }); w.show[0] = 0; w.group.visible = false; w.uniforms.uSmear.value.w = 0.7; /* a little in front of the crowd he runs through */ S.add(w.group); } return w; };
  /** seen: frame in which each wolf was last told where he is */ const wolfAt = [-9, -9, -9, -9], bitAt = [-9, -9, -9, -9];
  pack(0, ctx.state.heroes[0]?.color ?? 0); // one wolf and one shade stand ready from the start: their shaders are made behind the loading page, not when somebody picks the weapon
  const double = (h: SwarmHero): Double | null => { const fig = figures.fig(h.id), i = h.id & 3; let d = doubles[i]; if (d && d.fig !== fig) { d.shades.dispose(); d.own?.dispose(); d = doubles[i] = undefined; for (const [id, g] of ghosts) if (!doubles.some((q) => q?.shades === g.shades)) ghosts.delete(id); } if (!fig?.low) return null; if (!d) { d = doubles[i] = { shades: new Shades(fig, 6), fig, own: null, in: idleInput() }; S.add(d.shades.mesh); } return d; };
  const spot = (): Spot => ({ x: 0, y: 0, z: 0, yaw: 0 }), M = new THREE.Matrix4(), T = new THREE.Matrix4(), HERE = new THREE.Vector3();

  function glo(s: Helper, h: SwarmHero | undefined, x: number, z: number, yaw: number, c: SwarmCtx): void {
    let d = dragons.get(s.id); const dt = c.dt, now = c.now, ridden = !!h && h.hero === ('embla' as string) && h.ultT > 0 && h.state === 'alive', down = h?.state === 'down';
    if (!d) { d = { glo: new Glo((s.id * 0.37) % 1), in: { petX: x, petZ: z, petDir: yaw, petS: 1, petEl: 0, perch: spot(), nest: spot(), size: SIZE, still: 0, moving: 1, ground: () => 0, breathT: -1 }, seen: frame, shotT: s.shotT, breath: -1, stream: 9, len: 5.5, half: 0.6, grown: false, lift: 0, show: 0, ridden: 0 }; d.in.ground = (a, b) => c.y(a, b) + d!.lift; dragons.set(s.id, d); }
    d.grown = !!h?.weapons.some((w) => w.id === ('glo' as string) && w.evolved); const i = d.in, far = Math.hypot(s.x - s.px, s.z - s.pz) * 30; d.seen = frame; d.show = Math.min(1, d.show + dt * 4); d.stream += dt; if (d.breath >= 0) d.breath += dt;
    if (d.stream < 0.55) d.breath = 0.4 + 0.22 * Math.sin(now * 3.1); /* the breath that never ends: the mouth wanders to and fro inside it */ else if (d.breath > TIMES.breath) d.breath = -1;
    if (s.shotT !== d.shotT) { d.shotT = s.shotT; if (d.breath < 0 && !ridden) d.glo.bite(); }
    d.lift = damp(d.lift, far > 4 && !ridden ? 0.45 : 0, 4, dt); // higher up while it travels
    if (ridden) { const hx = lerp(h.px, h.x, c.alpha), hz = lerp(h.pz, h.z, c.alpha); i.petX = hx; i.petZ = hz; i.petDir = lerpAngle(h.pdir, h.dir, c.alpha); i.petS = 5; d.ridden += dt; if (d.breath < 0 && d.ridden > 0.6) d.breath = 0; i.breathLen = 5.5; i.breathHalf = 0.6; }
    else { // never in a straight line: a quarter of a unit to and fro across its way
      const sway = down ? 0 : 0.25 * Math.sin(now * 2.7 + s.id) * clamp01(0.3 + far / 8); i.petX = x + Math.cos(yaw) * sway; i.petZ = z - Math.sin(yaw) * sway; i.petDir = yaw; i.petS = down ? 0 : d.breath >= 0 ? 3 : 1; i.breathLen = d.len; i.breathHalf = d.half; d.ridden = 0; }
    if (down) { const g = c.y(x, z); i.perch.x = i.nest.x = x; i.perch.z = i.nest.z = z; i.perch.y = i.nest.y = g + 0.03; i.perch.yaw = yaw - 0.42; i.nest.yaw = yaw - 0.16; i.still = 0; } i.breathT = d.breath; d.glo.step(dt, i); const v = d.glo.view; v.scale *= d.show * (d.grown && !ridden ? GROWN : 1); (d.grown ? old : flock).put(d.glo);
    const k = v.scale / (SIZE * 0.6), q = clamp(0.5 * k, 0.2, 1.5); crowd.ground.add(v.x, c.y(v.x, v.z), v.z, v.yaw, q, q * 0.8, 0, down ? 0.4 : 0.3);
    if (ridden) { const o = d.glo.seat; figures.ride(h.id, { x: o.x - i.petX, y: o.y - c.y(i.petX, i.petZ), z: o.z - i.petZ, k: smooth(0.14, 0.42, d.ridden), beat: v.beat }); }
  }
  function grim(s: Helper, h: SwarmHero | undefined, x: number, z: number, yaw: number, c: SwarmCtx): void {
    const i = s.owner & 3, w = pack(i, h?.color ?? 0), a = w.all[0], g = c.y(x, z), kit = kitOf(c); if (wolfAt[i] < frame - 1) { bitAt[i] = s.shotT; if (h) w.setColor(PLAYER_COLORS[h.color % 4]); a.onStep = (px, pz, dir, force) => { const snow = SNOW.has(c.stage.id), k = kitOf(ctx); if (!k || !(snow || SAND.has(c.stage.id)) || !k.near(px, pz)) return; k.core.puff(snow ? P.powder : P.skirt, 1, px, c.y(px, pz) + 0.05, pz, 0.5 * force, 0.7 * force, 0.05, 0.5, snow ? FROST : DUST, snow ? PRINT : DUST); }; } wolfAt[i] = frame; w.show[0] = Math.min(1, w.show[0] + c.dt * 5); w.group.visible = true;
    a.ground = (p, q) => c.y(p, q) - g; if (s.shotT !== bitAt[i]) { bitAt[i] = s.shotT; a.play('bite'); if (kit?.near(x, z)) { const sn = Math.sin(yaw), cs = Math.cos(yaw), q = kit.loud(s.owner); for (let k = -1; k < 2; k += 2) { const m = kit.flat(FK.CRESCENT, FO.FACING, x + sn * 1.05, g + 0.75 + k * 0.2, z + cs * 1.05, k > 0 ? 0 : Math.PI, 0.5, 0.34, WHITE, PRINT, 0.14, 1); m.a = q; m.grow = -0.4; } } } else if (a.act === 'bite' && a.t > 0.45) a.play(h?.state === 'down' ? 'sit' : 'follow'); else if (h?.state === 'down' ? a.act !== 'sit' && a.act !== 'bite' : a.act === 'sit') a.play(h?.state === 'down' ? 'sit' : 'follow');
    a.update(Math.max(1e-4, c.dt), x, g, z, yaw); w.sync(); crowd.ground.add(x, g, z, yaw, 0.34 * SIZE, 0.72 * SIZE, 0, 0.42);
  }
  function copy(s: Helper, h: SwarmHero | undefined, x: number, z: number, yaw: number, c: SwarmCtx): void {
    const d = h && double(h); if (!d) return; let g = ghosts.get(s.id); const f = d.fig; f.pivot.updateWorldMatrix(true, false);
    if (!g) { const src = { bones: f.bones }; g = { row: d.shades.mirror(src as HeroFigure, f.pivot.matrixWorld), src, seen: frame, x, z, still: 0, shades: d.shades }; ghosts.set(s.id, g); kitOf(c)?.core.wheel(P.paper, 4, x, z, 0.3, 0.9, 1.2, 1, 0.6, 1.2, FEATHER, INK); }
    g.seen = frame; const moved = Math.hypot(x - g.x, z - g.z); g.still = moved > c.dt * 0.4 ? 0 : g.still + c.dt; g.x = x; g.z = z; let from = f;
    if (g.still > 0.12 && h.moving > 0.05) { // he runs on and this one stays: it needs a body of its own, and throws when the rules say so
      const o = (d.own ??= makeSwarmHero(h.hero, PLAYER_COLORS[h.color % 4])), i = d.in; i.dir = i.aim = yaw; i.moving = 0; i.dist = 0; i.shotAge = Math.max(0, c.now - s.shotT); i.shotPeriod = h.shotPeriod || 0.6; i.hasTarget = i.shotAge < i.shotPeriod + 0.35; i.step = h.combo > 0 ? ((h.combo - 1) % 3) + 1 : 0; o.object.scale.copy(f.object.scale); o.object.position.set(x, c.y(x, z), z); o.update(c.dt, i); o.pivot.updateWorldMatrix(true, false); from = o; }
    g.src.bones = from.bones; const turn = from === f ? yaw - lerpAngle(h.pdir, h.dir, c.alpha) : 0; HERE.setFromMatrixPosition(from.object.matrixWorld); M.makeTranslation(x, c.y(x, z), z).multiply(T.makeRotationY(turn)).multiply(T.makeTranslation(-HERE.x, -HERE.y, -HERE.z)).multiply(from.pivot.matrixWorld); d.shades.move(g.row, M);
  }
  return {
    take(s, x, z, yaw, c) { const k: string = s.kind, h = c.state.heroes[s.owner]; if (k === 'glo') glo(s, h, x, z, yaw, c); else if (k === 'grim') grim(s, h, x, z, yaw, c); else if (k === 'copy') copy(s, h, x, z, yaw, c); else return false; return true; },
    /** before the helpers are gone through */
    update(c) { frame++; const cam = c.engine.camera, H = c.engine.renderer.domElement.height; flock.begin(cam, H); old.begin(cam, H); for (const w of packs) w?.night(c.dark ?? 0); },
    /** … and after: who was not named goes away */
    finish(c) {
      for (const [id, d] of dragons) if (d.seen !== frame) { d.show -= c.dt * 4; if (d.show <= 0) { dragons.delete(id); continue; } d.in.breathT = -1; d.lift += c.dt * 6; d.glo.step(c.dt, d.in); d.glo.view.scale *= d.show * (d.grown ? GROWN : 1); (d.grown ? old : flock).put(d.glo); }
      flock.end(); old.end(); packs.forEach((w, i) => { if (!w || wolfAt[i] === frame || !w.group.visible) return; w.show[0] = Math.max(0, w.show[0] - c.dt * 5); w.group.visible = w.show[0] > 0; w.sync(); });
      for (const [id, g] of ghosts) if (g.seen !== frame) { g.shades.end(g.row); ghosts.delete(id); kitOf(c)?.core.wheel(P.paper, 4, g.x, g.z, 0.9, 0.4, 1, 1.4, 0.6, 1.5, FEATHER, INK); } for (const d of doubles) d?.shades.update(c.dt);
    },
    onEvent(e: SwarmEvent, c) { if (e.e !== 'fire' || (e.weapon as string) !== 'glo' || e.step < 2) return; for (const s of c.state.helpers) if ((s.kind as string) === 'glo' && s.owner === e.by) { const d = dragons.get(s.id); if (!d) continue; d.len = e.r || 5.5; d.half = clamp((e.arc || 1.2) / 2, 0.2, 1.2); if (e.step > 2) d.stream = 0; else d.breath = 0; } },
    warm() { const h = ctx.state.heroes[0], d = h && double(h); return d ? [d.shades.mesh] : []; },
    dispose() { flock.group.removeFromParent(); flock.dispose(); old.group.removeFromParent(); old.dispose(); for (const w of packs) w?.dispose(); for (const d of doubles) { d?.shades.dispose(); d?.own?.dispose(); } dragons.clear(); ghosts.clear(); },
  };
}
