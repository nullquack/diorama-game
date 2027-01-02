/**
 * An ability on a page, played over and over on a piece of road with three monsters on it, with its real shape and effect (docs/round4/world.md, 5.8).
 * Nothing is acted here: the rules of the game run on a board of twelve steps, the hand is laid on the ground as in a run, the ability goes off, and the same systems draw it. So whatever a Warden learns to do is shown here without anybody having to draw it a second time.
 */
import * as THREE from 'three';
import { abilityOf } from '@/content/heroes';
import { shapeOf, type ShapeSpec } from '@/content/shapes';
import type { LevelDef, Roster } from '@/levels/types';
import type { Engine } from '@/render/engine';
import { autoAim } from '@/sim/aim';
import { foesOf, groundOf, towersOf } from '@/sim/foes';
import { hits, landing, type Landing } from '@/sim/landing';
import { Sim } from '@/sim/sim';
import { player } from '@/sim/setup';
import { makeTower } from '@/sim/towers';
import { SLOTS, TICK, type AbilitySlot, type EnemyId, type Form, type HeroId, type SimEvent, type TowerId } from '@/sim/types';
import { createAim } from '@/view/aim';
import { aimUi, showAim } from '@/view/boards';
import { createEnemies } from '@/view/enemies';
import { createHeroes } from '@/view/heroes';
import { createPets } from '@/view/pets';
import { createProjectiles } from '@/view/projectiles';
import { createSoldiers } from '@/view/soldiers';
import { createTowers } from '@/view/towers';
import type { ViewCtx, ViewSystem } from '@/view/types';
import { Vfx } from '@/view/vfx';
import { createZones } from '@/view/zones';
import { ALOFT, Aloft, Kept, baked, frameTo, place, type LivePicture, type Place, type ShowRect } from './show-tower';

export interface AbilityPicture { hero: HeroId; slot: AbilitySlot; form: Form; rank: number; color: number }

/** seconds: the whole round, how long the hand lies on the ground before it goes off, and when it is pressed once more if it can be */ export const LOOP = 2.6, AIM = 0.5, AGAIN = 1.55;
/** the piece of road, from its middle to either end */ const HALF = 6;
const SLIME: EnemyId = 'dustbunny', WING: EnemyId = 'moth', ROSTER: Roster = { intro: [{ enemy: SLIME, wave: 1, weight: 1 }, { enemy: WING, wave: 1, weight: 1 }], miniboss: { enemy: SLIME, wave: 1 }, boss: { enemy: SLIME }, threat: 1 };
/** Twelve steps of road, the Hearth just beyond the left end, a place for a tower behind it. The monsters come from the right. */
const board = (): LevelDef => ({ id: 'cove', index: 1, name: { en: '', no: '' }, place: { en: '', no: '' }, blurb: { en: '', no: '' }, bounds: { type: 'rect', hx: HALF + 2, hz: 3.4, r: 1 }, height: () => ALOFT, waterY: null, colliders: [], paths: [{ pts: [[22, 0], [-14, 0]], width: 3 }], airPaths: [{ pts: [[22, 0], [-14, 0]], width: 3 }], plots: [{ x: 0.3, z: -2.55, kind: 'std' }], lamp: { x: -14, z: 0, y: ALOFT + 2 }, spawn: { x: 0, z: 0 }, mechs: [], roster: ROSTER, waveCount: 3, startGold: 0, camera: { yaw: 0, pitch: 38, dist: 11 } });
/** where the road begins, as x */ const FROM = 22;

/** how far apart she and they stand: near enough that it reaches, and that both are in the picture */
function apart(S: ShapeSpec): number { switch (S.shape) { case 'self': return Math.max(1.5, Math.min(2.6, S.r * 0.55)); case 'cone': return S.reach * 0.6; case 'path': return S.reach * 0.66; case 'tower': return 3.2; case 'road': return 4.6; default: return S.moves ? 3.4 : Math.min(5, S.reach * 0.6); } }

/** One ability and the board it is played on. No pictures in here: the tests run all forty through it. */
export class Round {
  readonly def = board(); sim!: Sim; what!: AbilityPicture; S!: ShapeSpec; /** seconds into the round */ t = 0; /** what the hand would hit */ l: Landing | null = null; inside: number[] = []; /** from her to them */ gap = 4;
  private tick = 30; private ids = 0; private fired = false; private twice = false; private mark = 0; private at = { x: 0, z: 0 };
  show(w: AbilityPicture): void { this.what = w; const ab = abilityOf(w.hero, w.slot); this.S = shapeOf(ab.id, w.form, w.rank); this.gap = apart(this.S); this.again(); }
  private again(): void {
    const { hero, color, slot, form, rank } = this.what, S = this.S, sim = (this.sim = new Sim({ levelId: 'cove', mode: 'campaign', difficulty: 'proper', seed: 7 + this.ids, mutators: [], players: [player({ hero, color })], patient: true }, this.def)), w = sim.w, s = sim.state, x = w.heroes[0], h = x.h, self = S.shape === 'self';
    s.tick = this.tick; s.time = w.time = this.tick * TICK; w.nextId = ++this.ids * 1000; s.day = 0.25; this.t = 0; this.fired = this.twice = false; this.l = null; this.inside = [];
    const hx = self ? 0 : -this.gap / 2 - 0.5; h.x = h.px = h.petX = hx; h.z = h.pz = h.petZ = self ? 0 : 0.35; h.petX -= 0.9; h.petZ += 0.7; h.dir = h.pdir = h.aim = Math.PI / 2; h[`${slot}R`] = rank; h[`${slot}F`] = form; h.rCharge = 1; if (slot !== 'r') { h[`${slot}N`] = 1; h[`${slot}Cd`] = 0; }
    const air = !S.ground && S.air ? [1, 0, 1] : S.auto === 'flyer' ? [0, 1, 0] : [0, 0, 0], off = self ? [this.gap, -this.gap * 0.9, this.gap * 1.7] : [-0.9, 0.35, 1.7].map((q) => hx + 0.5 + this.gap + q), lanes = [0.55, -0.65, 0.15];
    air.forEach((a, i) => w.spawn(a ? WING : SLIME, 0, FROM - off[i], { lane: lanes[i], out: true }));
    const T: TowerId | '' = S.gold === 'marked' ? 'globe' : S.auto === 'tower' || ['onmymark', 'answer', 'patchwork'].includes(abilityOf(hero, slot).id) ? 'watch' : ''; if (T) makeTower(w, 0, T, 50, 0, 0, 2);
    w.ev = [];
  }
  private aim(): void {
    const { hero, slot, form, rank } = this.what, S = this.S, s = this.sim.state, h = s.heroes[0], g = groundOf(this.def, s.towers), foes = foesOf(s, this.def, S.delay), a = autoAim(foes, towersOf(s), g, h, slot); this.at = { x: a.x, z: a.z }; this.mark = a.id;
    this.l = landing(g, { hero, x: h.x, z: h.z, aim: h.aim, petX: h.petX, petZ: h.petZ }, slot, form, rank, this.at, a.id ? { id: a.id, x: a.x, z: a.z } : null, this.l ?? undefined); const l = this.l;
    this.inside = S.shape === 'tower' ? (a.id ? [a.id] : []) : foes.filter((f) => hits(l, S, f.x, f.z, f.r, f.air, f.low, f.id, f.path)).map((f) => f.id);
  }
  /** one tick of the game */
  step(): SimEvent[] {
    if (this.t >= LOOP) this.again(); const x = this.sim.w.heroes[0], slot = this.what.slot, cmds: Parameters<Sim['step']>[1] = []; x.cd = 9; this.t += TICK; this.tick++;
    if (!this.fired) { this.aim(); if (this.t >= AIM) { this.fired = true; cmds.push({ slot: 0, cmd: { t: 'cast', slot, x: this.at.x, z: this.at.z, id: this.mark } }); } }
    else if (!this.twice && this.t >= AGAIN && x.h.again > 0 && this.what.hero !== 'embla') { this.twice = true; cmds.push({ slot: 0, cmd: { t: 'cast', slot, x: this.at.x, z: this.at.z } }); }
    return this.sim.step([undefined], cmds);
  }
  /** the hand lies on the ground */ get aiming(): boolean { return !this.fired; }
}

// ---- the same, drawn
class Board {
  readonly round = new Round(); readonly group = new THREE.Scene(); private readonly land: Place; private readonly ctx: ViewCtx; private readonly all: ViewSystem[]; private left = 0;
  constructor(engine: Engine, first: AbilityPicture) {
    this.round.show(first); this.land = place(engine, HALF, true); this.group.add(this.land.group);
    const own = Object.create(engine, { scene: { value: this.group } }) as Engine, state = this.round.sim.state; // whatever the systems hang up, hangs in a room of its own
    const c: ViewCtx = (this.ctx = { engine: own, def: this.round.def, art: { group: new THREE.Group(), atmosphere: [] }, y: this.round.def.height, state, alpha: 1, now: state.time, dt: 0, localSlots: [0], vfx: new Vfx() });
    this.all = [createTowers, createHeroes, createEnemies, createSoldiers, createProjectiles, createZones, createPets, createAim].map((f) => f(c)); this.all.push(c.vfx);
  }
  frame(dt: number): void {
    const R = this.round, c = this.ctx, S = R.S; this.left += Math.min(dt, 0.1); while (this.left >= TICK) { this.left -= TICK; const ev = R.step(); c.state = R.sim.state; for (const e of ev) for (const s of this.all) s.onEvent?.(e, c); }
    const h = c.state.heroes[0]; if (R.aiming && R.l) showAim({ slot: (SLOTS.indexOf(R.what.slot) + 1) as 1, l: R.l, spec: S, state: 'ok', ready: 1, inside: R.inside, n: R.inside.length, lock: 0, x: R.l.x, z: R.l.z, device: 'kbm', more: { t: R.t + 0.1, gold: [], also: [], again: { slot: 0, l: null, spec: null, inside: [] }, flash: { slot: 0, l: null, spec: null, t: 0 }, atk: 0, aim: h.aim, line: 0, shield: false, no: { n: 0, slot: 'a', why: '' as never } } }); else this.quiet();
    c.alpha = this.left / TICK; c.dt = dt; c.now = c.state.time - (1 - c.alpha) * TICK; for (const s of this.all) s.update(c);
  }
  /** numbers, cracks and smoke of the one before grow old at once, with nobody there to make new ones */
  wipe(): void { const c = this.ctx, was = c.state; c.state = { ...was, heroes: [], enemies: [], towers: [], soldiers: [], projectiles: [], zones: [], pets: [], mechs: [] } as typeof was; c.dt = 8; try { c.vfx.update(c); } finally { c.state = was; c.dt = 0; } }
  quiet(): void { showAim(null); delete aimUi.more; }
  dispose(): void { this.quiet(); for (const s of [...this.all].reverse()) s.dispose?.(); this.land.dispose(); this.group.removeFromParent(); this.group.clear(); }
}
let asked: AbilityPicture = { hero: 'linnea', slot: 'a', form: 0, rank: 1, color: 0 };
const kept = new Kept<Board>((e) => new Board(e, asked)), eye = new THREE.Vector3();

export function showAbility(engine: Engine, what: AbilityPicture): LivePicture {
  const sky = new Aloft(engine); let b: Board | null = null, rect: Readonly<ShowRect> | null = null, ready = (): boolean => true;
  return {
    enter(_scene, r) { rect = r; asked = what; b = kept.take(engine); b.wipe(); b.round.show(what); b.frame(0.04); b.quiet(); ready = baked(engine, b.group); b.group.visible = false; },
    frame(dt) { if (!b || !rect || !(b.group.visible || ready())) return; b.group.visible = true; sky.enter(HALF + 1.5, 8); const big = what.hero === 'embla' && what.slot === 'r'; frameTo(engine, rect, eye.set(0, ALOFT + (big ? 1.4 : 0.7), 0), { tall: big ? 8.4 : 6.6, wide: b.round.gap + (b.round.S.shape === 'self' ? 5.4 : 4.3), yaw: -10, pitch: 38, fov: 26 }); engine.dof.aperture = 0.25; b.frame(dt); },
    leave() { b?.quiet(); b = null; sky.leave(); kept.give(); },
  };
}
