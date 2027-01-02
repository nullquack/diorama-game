/** A living figure: one mesh, bones, swinging chains and the shared animator. Heroes are data (`HeroSpec`) plus a few performances. */
import * as THREE from 'three';
import { clamp, clamp01, damp, lerp, smooth, wrapAngle, TAU } from '@/core/math';
import { LAYER, U } from '@/render/shared';
import { FigureBuilder, LOD } from './builder';
import { Chain, chainBones, type Ball, type ChainDef } from './chain';
import { EXPRESSIONS, EYE, MOUTH, type Expression, type FaceStyle } from './face';
import { figUniforms, figureDepth, figureMaterial, type FigUniforms } from './material';
import { BoneTexture, Rig, Springy, type BoneDef, type FrameDelta } from './rig';
import { Pose, contrapposto, ease, env, ring, track, type Stand } from './pose';

export interface Dims {
  hipY: number; hipW: number; legU: number; legL: number; ankleY: number; waistY: number; neckY: number; shoulderY: number; shoulderW: number; armU: number; armL: number /* elbow → palm */; /** line of the eyes and top of the skull above the neck */ eyeY: number; topY: number;
}
export interface WeaponDef {
  /** blade and staff lie along +Z of the weapon bone and are held with the right hand at `trigger` (weight rn), the left at `fore` (weight lb) */
  kind: 'bow' | 'crossbow' | 'blade' | 'staff';
  /** limb tips at rest in weapon space */
  tipU: [number, number, number]; tipL: [number, number, number]; limbAt: number /* pivot distance from the grip */; limbZ?: number;
  /** where the free hand fetches the next arrow (upper frame, arm lengths) */ reach?: [number, number, number];
  brace: number; draw: number; bend: number /* limb rotation at full draw */; len?: number /* of the arrow */;
  /** trigger hand / fore hand positions (crossbow) */
  trigger?: [number, number, number]; fore?: [number, number, number];
  /** blade or staff: where the sharp (or wet) part begins and ends */ root?: [number, number, number]; tip?: [number, number, number];
}
/** a bow made of nothing, for figures that carry something else */
export const NO_BOW = { tipU: [0, 0.1, 0] as [number, number, number], tipL: [0, -0.1, 0] as [number, number, number], limbAt: 0.05, brace: 0.1, draw: 0, bend: 0 };
export interface Style {
  /** run: distance per cycle, stride (planted travel), foot lift, bounce, forward lean, feet width factor */
  cycle: number; stride: number; lift: number; bounce: number; lean: number; width: number; sway: number;
  stance: number /* idle feet half width */; limp?: number;
}
/** the four abilities; a second press of the same one; riding something (held until `stop`), coming down again, catching what comes back. 'q' is what an old figure calls the one of a and b it already had */
export type CastName = 'a' | 'b' | 'c' | 'r' | 'a2' | 'b2' | 'c2' | 'r2' | 'ride' | 'land' | 'catch' | 'q';
export type PerfName = CastName | 'mend' | 'cheer' | 'build' | 'startle' | 'victory' | 'defeat' | 'hello' | /** where figures can be hurt: a blow (`dir` = the way it pushes), flat on the back until told to stop, up again */ 'hurt' | 'fall' | 'rise';
interface Perf { dur: number; run(p: Pose, t: number, f: HeroFigure): void; in?: number; out?: number; /** ends only when told to */ hold?: boolean; /** the second at which it is wound up as far as it goes: while the player still aims, the figure stands there (FigInput.ready), and the cast goes on from there */ wait?: number }
const CASTS: ReadonlySet<string> = new Set<CastName>(['a', 'b', 'c', 'r', 'a2', 'b2', 'c2', 'r2', 'ride', 'land', 'catch', 'q']);
/** abilities are not interrupted by cheering, building or coins: only by another one, or by falling */
export const isCast = (n: string): n is CastName => CASTS.has(n);
/** which of the new slots the first ability of an old figure went to */
const WAS_Q: Record<string, 'a' | 'b'> = { linnea: 'b', saga: 'a', rune: 'b', tinn: 'a', flint: 'b', naal: 'b' };
export interface Grow { head: number; leg: number; arm: number }
/** People, not dolls: everybody is modelled with the large head and short legs of the first season and grows up in the solver. About three heads tall. */
export const GROW: Grow = { head: 0.83, leg: 1.28, arm: 1.11 };
/** … and not everybody gets equally far: Flint stops a hand below the others, Naal has the legs of a dancer. A hero's own `grow` has the last word. */
const GROWS: Record<string, Partial<Grow>> = { flint: { leg: 1.15 }, naal: { leg: 1.37 } };
/** the Wardens as they stand, no two alike. A hero file that says `stand` wins */
export const STANDS: Record<string, Stand> = {
  /** long and easy, leaning on nothing but the bow */ linnea: { side: -1, hip: 0.15, step: 0.9, out: 0.7, turn: 0.50, elbows: [0.5, 0.6] },
  /** like a statue of herself */ saga: { side: 1, hip: 0.17, step: 1.2, out: 0.4, turn: 0.45, elbows: [0.9, 0.5] },
  /** half hanging on the staff, one foot behind the other */ rune: { side: 1, hip: 0.11, step: -0.9, out: -0.3, turn: 0.25, heel: 0.8, elbows: [0.9, 0.3] },
  /** parade rest: the brass leg a little in front, toes out, elbows out */ tinn: { side: 1, hip: 0.09, step: 1.0, out: 0.5, turn: 0.65, elbows: [0.9, 1] },
  /** wide and low, ready to be off */ flint: { side: -1, hip: 0.11, step: 0.8, out: 1.6, turn: 0.65, sink: 0.030, elbows: [0.6, 0.9] },
  /** a dancer: one foot crossed in front, on its toes */ naal: { side: -1, hip: 0.16, step: 1.3, out: -1.1, turn: 0.10, heel: 1, elbows: [0.5, 0.5] },
  /** a smith: as broad as the anvil */ tora: { side: 1, hip: 0.12, step: 0.7, out: 1.4, turn: 0.70, elbows: [0.9, 0.5] },
  /** ready to whistle: one boot kicked out to the side */ embla: { side: 1, hip: 0.16, step: 0.5, out: 1.1, turn: 0.75, elbows: [0.9, 0.6] },
  /** a hunter: a long step forward, the spear planted */ ylva: { side: -1, hip: 0.14, step: 1.9, out: 0.5, turn: 0.35, elbows: [0.9, 0.5] },
  /** all of him hangs from one hip */ ravn: { side: 1, hip: 0.17, step: 1.4, out: -0.4, turn: 0.50, heel: 0.5, elbows: [0.5, 0.5] },
};
const STAND: Stand = { side: 1, hip: 0.12, step: 0.8, out: 0.4, turn: 0.4 };
export interface HeroSpec {
  id: string; name: string; dims: Dims; weapon: WeaponDef; style: Style; face: FaceStyle; /** other proportions than everybody's (GROW): 1 = exactly as modelled */ grow?: Partial<Grow>;
  bones: BoneDef[]; build(b: FigureBuilder, d: Dims): void;
  chains?: ChainDef[]; balls?: Ball[];
  /** how this one stands: on which leg, how much hip (default: STANDS, or the left leg and 7 degrees) */ stand?: Stand;
  /** Personality: called on top of the generic breathing pose. t = seconds idle */
  idle(p: Pose, t: number, f: HeroFigure): void;
  carry(p: Pose, t: number, f: HeroFigure): void /* arms & weapon while running without a target */;
  perf: Partial<Record<PerfName, Perf>>;
  /** what the arms do about a target when it is not drawing a bow; `ar` = direction of the target relative to the hips */
  attack?(p: Pose, i: FigInput, ar: number, f: HeroFigure): void;
  /** how far the hips turn away from the target (default: 0.72 with a bow, 0.25 with a crossbow) */ side?: number;
  dash?(p: Pose, f: HeroFigure): void;
  /** the whole body while the figure is `broken` */ whirl?(p: Pose, f: HeroFigure): void;
  /** the weapon goes to the left hand while the right one is busy with something everybody does the same way */ offhand?(p: Pose, f: HeroFigure): void;
  /** after the core bones are solved, before chains swing: extra rigid bones */
  early?(f: HeroFigure, dt: number): void;
  /** after everything: effects that need final positions */
  late?(f: HeroFigure, dt: number): void;
}
export interface FigInput {
  dir: number; aim: number; moving: number; dist: number; hasTarget: boolean; shotAge: number; shotPeriod: number;
  steady: boolean; dash: number /* 0..1 */; dashDir: number; pouring: boolean; /** shaking a jammed tower free */ freeing: boolean; night: number; ult: number; qReady: number;
  /** sword: which blow of the chain, 1–3 (0 = none yet); it goes for something in the air */ step: number; up: boolean; /** … and it goes all the way round */ full?: boolean;
  /** the player holds this ability's key and aims: the figure winds up and waits ('' or nothing = no) */ ready?: CastName | '';
  /** the player points with the mouse or the stick, so the eyes go there · the hand is empty, what was in it is on its way */ look?: boolean; empty?: boolean;
}
export const idleInput = (): FigInput => ({ dir: 0, aim: 0, moving: 0, dist: 0, hasTarget: false, shotAge: 99, shotPeriod: 0.8, steady: false, dash: 0, dashDir: 0, pouring: false, freeing: false, night: 0, ult: 0, qReady: 1, step: 0, up: false, full: false });

/** from the middle of the palm to the knuckles */
export const KNUCKLE = 0.020;
const COMMON = (d: Dims, w: WeaponDef): BoneDef[] => {
  const s = d.shoulderW, h = d.hipW, sy = d.shoulderY, bo: [number, number, number] = [0, 1, 0];
  const lim = (sg: number): [number, number, number] => (w.kind === 'bow' ? [bo[0], bo[1] + sg * w.limbAt, w.limbZ ?? 0] : [bo[0] + sg * w.limbAt, bo[1] + w.tipU[1], w.limbZ ?? 0]);
  return [
    { name: 'fig', at: [0, 0, 0] }, { name: 'hips', parent: 'fig', at: [0, d.hipY, 0] }, { name: 'chest', parent: 'hips', at: [0, d.waistY, 0] }, { name: 'head', parent: 'chest', at: [0, d.neckY, 0] },
    { name: 'armUL', parent: 'chest', at: [s, sy, 0] }, { name: 'armLL', parent: 'armUL', at: [s, sy - d.armU, 0] }, { name: 'handL', parent: 'armLL', at: [s, sy - d.armU - d.armL, 0] },
    { name: 'armUR', parent: 'chest', at: [-s, sy, 0] }, { name: 'armLR', parent: 'armUR', at: [-s, sy - d.armU, 0] }, { name: 'handR', parent: 'armLR', at: [-s, sy - d.armU - d.armL, 0] },
    ...([['L', s], ['R', -s]] as const).flatMap(([t, x]): BoneDef[] => ['point', 'grip'].flatMap((n): BoneDef[] => [{ name: n + t, parent: 'hand' + t, at: [x, sy - d.armU - d.armL - KNUCKLE, 0] }, { name: n + t + '2', parent: n + t, at: [x, sy - d.armU - d.armL - KNUCKLE - 0.028, 0] }])),
    { name: 'legUL', parent: 'hips', at: [h, d.ankleY + d.legL + d.legU, 0] }, { name: 'legLL', parent: 'legUL', at: [h, d.ankleY + d.legL, 0] }, { name: 'footL', parent: 'legLL', at: [h, d.ankleY, 0] },
    { name: 'legUR', parent: 'hips', at: [-h, d.ankleY + d.legL + d.legU, 0] }, { name: 'legLR', parent: 'legUR', at: [-h, d.ankleY + d.legL, 0] }, { name: 'footR', parent: 'legLR', at: [-h, d.ankleY, 0] },
    { name: 'bow', parent: 'fig', at: bo }, { name: 'limbU', parent: 'bow', at: lim(1) }, { name: 'limbL', parent: 'bow', at: lim(-1) }, { name: 'strU', parent: 'bow', at: bo }, { name: 'strL', parent: 'bow', at: bo }, { name: 'arrow', parent: 'bow', at: bo },
    { name: 'purse', parent: 'fig', at: [0, 0, 0] }, { name: 'coin0', parent: 'fig', at: [0, 0, 0] }, { name: 'coin1', parent: 'fig', at: [0, 0, 0] }, { name: 'coin2', parent: 'fig', at: [0, 0, 0] }, { name: 'hammer', parent: 'fig', at: [0, 0, 0] },
  ];
};
/** Bone names every hero has. */
export type CoreBone = 'pointL' | 'pointL2' | 'gripL' | 'gripL2' | 'pointR' | 'pointR2' | 'gripR' | 'gripR2' | 'fig' | 'hips' | 'chest' | 'head' | 'armUL' | 'armLL' | 'handL' | 'armUR' | 'armLR' | 'handR' | 'legUL' | 'legLL' | 'footL' | 'legUR' | 'legLR' | 'footR' | 'bow' | 'limbU' | 'limbL' | 'strU' | 'strL' | 'arrow' | 'purse' | 'coin0' | 'coin1' | 'coin2' | 'hammer';

const X = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
const nh = X(), nc = X(), a = X(), b = X(), c = X(), pole = X(), endL = X(), endR = X(), tU = X(), tL = X(), nk = X(), sh = X(), q = new THREE.Quaternion(), qu = new THREE.Quaternion(), qb = new THREE.Quaternion(), e = new THREE.Euler(), sc = X(), inv = new THREE.Matrix4(), down = X(), wind = X(), I = new THREE.Quaternion();
const qE = (out: THREE.Quaternion, p: number, y: number, r: number): THREE.Quaternion => out.setFromEuler(e.set(p, y, r, 'YXZ'));

const DEF_REACH: [number, number, number] = [-0.62, -0.92, -0.38];
interface Cached { rig: BoneDef[]; geo: THREE.BufferGeometry; low: THREE.BufferGeometry | null; make(): THREE.BufferGeometry }
const cache = new Map<string, Cached>();

export class HeroFigure {
  readonly object = new THREE.Group();
  /** squashes, stretches and tilts the figure about its feet */
  readonly pivot = new THREE.Group();
  readonly rig: Rig; readonly bones: BoneTexture; readonly uniforms: FigUniforms; readonly material: THREE.MeshStandardMaterial; readonly mesh: THREE.InstancedMesh;
  readonly geometry: THREE.BufferGeometry; readonly chains: Chain[]; readonly bi: Record<CoreBone, number>; readonly d: Dims;
  readonly pose = new Pose(); private tmp = new Pose(); private aimP = new Pose(); private per = new Pose();
  /** clocks */
  t = 0; idleT = 0; phase = 0;
  mv = 0; aimW = 0; steadyW = 0; dashW = 0; pourW = 0; freeW = 0; hipYaw = 0; private back = false; private yawInit = false; private lastAimRel = 0;
  /** squash & stretch */ readonly sq = new Springy(1, 3.3, 0.42);
  /** how the body leans into speeding up and stopping */ private leanF = new Springy(0, 2.2, 0.45); private leanS = new Springy(0, 2.2, 0.5); private spd = 0;
  private foot = [{ x: 0, z: 0, yaw: 0, t: 1, fx: 0, fz: 0, fy: 0 }, { x: 0, z: 0, yaw: 0, t: 1, fx: 0, fz: 0, fy: 0 }]; private feetLive = false;
  perf: { name: PerfName; t: number; t0: number; dur: number } | null = null; /** victory or defeat that waits for an ability to end */ private next: PerfName | null = null; private readyW = 0; private readyN: CastName | '' = '';
  /** the way it stands, and how much of it the idle wants just now: set it in `idle` (1 at the start of every frame, 0 = legs and hips are the idle's own business) */ readonly stand: Stand; rest = 1;
  /** proportions */ readonly grow: Grow; /** set by a performance every frame it is wanted: how hard the figure is smeared (0..1) and where it is going, relative to the hips */ rush = 0; rushDir = 0; private startT = 9; private startDir = 0; private hurtT = 9; private hurtDir = 0;
  private prev = new THREE.Matrix4(); private hasPrev = false; readonly frame: FrameDelta = { m: new THREE.Matrix4(), q: new THREE.Quaternion(), teleport: true };
  readonly rootVel = X(); private lastPos = X();
  /** step callback: world position of a foot plant */
  onStep: ((x: number, z: number, side: number, force: number) => void) | null = null; private wasStance = [true, true];
  ember = 0; glow = 1; flash = 0;
  /** the porcelain is off and flies round: what is left is gold and light, in a shape of its own (spec.whirl) */ broken = false;
  /** world-space points for effects, updated every frame (figure space) */
  readonly arrowTip = X(); readonly headTop = X(); /** both ends of the blade, or of the wet part of the quill */ readonly tipA = X(); readonly tipB = X();
  /** the weapon drawn wider or longer than it is, for the few frames in which it is fastest; set every frame it is needed */ wide = 1; long = 1;
  // ---- face
  /** ask for an expression this frame (performances, idle); wins over what the state suggests */ want: Expression | null = null; /** keeps this face whatever happens (portraits) */ faceLock: Expression | null = null;
  private exprT = 9; private expr: Expression = 'neutral'; private blinkT = 2; private bLift = 0; private bTilt = 0; private irisK = 1; private blushK = 0.35; private gx = 0; private gy = 0; private gT = 0; private gX = 0; private gY = 0; /** where the eyes go, −1..1; null = they wander */ gaze: [number, number] | null = null; /** shut one eye: 1 = left, 2 = right */ wink = 0;

  /** coarse copy sharing the same bones (shadows, silhouette, afterimages); null unless asked for */ readonly low: THREE.BufferGeometry | null; readonly lowMesh: THREE.InstancedMesh | null = null;
  /** world units per figure unit */ readonly size: number;
  /** runs after everything rigid is placed (charms) */ onRigid: ((f: HeroFigure, dt: number) => void) | null = null;
  constructor(readonly spec: HeroSpec, color: THREE.ColorRepresentation, extra: { bones?: BoneDef[]; build?(b: FigureBuilder, d: Dims): void; key?: string; low?: boolean; /** coarser modelling for figures seen from afar (1 = full) */ coarse?: number; /** size in the world; everything inside stays in figure units */ scale?: number } = {}) {
    const key = spec.id + (extra.key ?? ''); let k = cache.get(key);
    if (!k) { const defs = [...COMMON(spec.dims, spec.weapon), ...spec.bones, ...chainBones(spec.chains ?? []), ...(extra.bones ?? [])], make = (all: boolean, lod: number, ao: boolean): THREE.BufferGeometry => { LOD.k = lod; try { const fb = new FigureBuilder(new Rig(defs)); fb.who = spec.id; spec.build(fb, spec.dims); if (all) extra.build?.(fb, spec.dims); const g = fb.build({ ao }); g.userData.byBone = fb.tris; return g; } finally { LOD.k = 1; } }; k = { rig: defs, geo: make(true, extra.coarse ?? 1, true), low: null, make: () => make(false, 2.4, false) }; cache.set(key, k); }
    if (extra.low && !k.low) k.low = k.make(); this.low = extra.low ? k.low : null;
    this.grow = { ...GROW, ...GROWS[spec.id], ...spec.grow }; this.stand = spec.stand ?? STANDS[spec.id] ?? STAND; this.size = extra.scale ?? 1; this.object.scale.setScalar(this.size); this.d = spec.dims; this.geometry = k.geo; this.rig = new Rig(k.rig); this.bones = new BoneTexture(this.rig.n, 1); this.uniforms = figUniforms(this.bones, 0, { id: spec.id, style: spec.face }); this.uniforms.uPlayer.value.set(color);
    this.bi = Object.fromEntries(this.rig.names.map((n, i) => [n, i])) as Record<CoreBone, number>;
    this.material = figureMaterial(this.uniforms); const depth = figureDepth(this.material);
    const mk = (g: THREE.BufferGeometry): THREE.InstancedMesh => { const m = new THREE.InstancedMesh(g, this.material, 1); m.setMatrixAt(0, new THREE.Matrix4()); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.customDepthMaterial = depth; m.name = 'hero ' + spec.id; return m; };
    this.mesh = mk(this.geometry); this.pivot.add(this.mesh);
    if (this.low) { const m = mk(this.low); m.layers.set(LAYER.SHADOW); m.receiveShadow = false; this.mesh.castShadow = false; this.lowMesh = m; this.pivot.add(m); }
    const balls = (spec.balls ?? []).map((w) => ({ b: this.rig.index(w.bone), at: X(...w.at), r: w.r })); this.chains = (spec.chains ?? []).map((w) => new Chain(this.rig, w, w.wave || (w.hang ?? 0) > 0.3 ? balls : [])); this.object.add(this.pivot); this.object.layers.set(LAYER.OPAQUE);
    this.blinkT = 1 + (spec.id.length % 3);
  }
  setColor(col: THREE.ColorRepresentation): void { this.uniforms.uPlayer.value.set(col); }
  play(name: PerfName, dir = 0): void {
    const now = this.perf; if (name === 'startle') { this.startT = 0; this.startDir = dir; this.kick(1.6); if (now) return; } if (name === 'hurt') { this.hurtT = 0; this.hurtDir = dir; this.kick(-1.5); return; }
    const s = this.perfOf(name); if (!s) return; if (now && isCast(now.name) && !isCast(name) && name !== 'fall') { if (name === 'victory' || name === 'defeat') this.next = name; return; } if (now?.name === name && s.hold) return;
    const t = s.wait && this.readyW > 0.5 && this.readyN === name ? s.wait : 0; this.perf = { name, t, t0: t || -1, dur: s.dur };
  }
  /** the figure's own performance, the one that stands in for it, or the one everybody has */
  private perfOf(name: PerfName): Perf | undefined { const P = this.spec.perf; return P[name] ?? (name === 'q' ? P[WAS_Q[this.spec.id] ?? 'a'] ?? P.a : name === 'a' || name === 'b' ? P.q : undefined) ?? GENERIC[name]; }
  /** ends a held performance */ stop(name: PerfName): void { if (this.next === name) this.next = null; if (this.perf?.name === name && this.perfOf(name)?.hold) this.perf = null; }
  kick(v: number): void { this.sq.v += v; }
  /** the running performance passes second x in this very frame */ cue(x: number): boolean { return !!this.perf && this.perf.t0 < x && this.perf.t >= x; }
  /** the blade meets something: it sticks for a moment and then makes up for it. Once per stroke; seconds */ bite(s: number): void { if (this.bitten) return; this.bitten = true; this.biteT = s; } private bitten = false; private biteT = 0; private held = 0; private age0 = 0;
  /** a copy to work on; the elbows of the stance belong to the idle alone */ private arms(o: Pose, k: Pose): Pose { o.copy(k); o.ol = o.or = 0; return o; }
  get rootY(): number { return this.object.position.y; }

  update(dt: number, i: FigInput): void {
    dt = Math.min(Math.max(dt, 1e-5), 0.08); this.t += dt; const k = this.pose; this.want = null; this.wink = 0; this.gaze = null; this.wide = this.long = 1; this.rush = 0;
    if (i.shotAge < this.age0) { this.held = this.biteT = 0; this.bitten = false; } this.age0 = i.shotAge; if (this.biteT > 0) { this.held += Math.min(dt, this.biteT); this.biteT -= dt; } else this.held = Math.max(0, this.held - dt * 0.5); if (this.held > 0) i.shotAge = Math.max(0, i.shotAge - this.held);
    // ---- state weights
    this.mv = damp(this.mv, i.moving, 13, dt); const mv = this.mv;
    const wantAim = !i.pouring && (i.hasTarget || i.shotAge < Math.min(0.5, i.shotPeriod)); this.aimW = damp(this.aimW, wantAim ? 1 : 0, wantAim ? 16 : 4.5, dt); if (i.shotAge < 0.05) this.aimW = Math.max(this.aimW, 0.9);
    this.steadyW = damp(this.steadyW, i.steady ? 1 : 0, 7, dt); this.dashW = damp(this.dashW, i.dash > 0 ? 1 : 0, i.dash > 0 ? 34 : 10, dt); this.pourW = damp(this.pourW, i.pouring ? 1 : 0, 9, dt); this.freeW = damp(this.freeW, i.freeing ? 1 : 0, 9, dt);
    this.idleT = mv > 0.15 || this.aimW > 0.4 || i.pouring || i.freeing ? 0 : this.idleT + dt; const aw = this.aimW;
    // ---- hips: face travel, compromise with the aim, back-pedal when shooting behind
    let hip = i.dir; const side = this.spec.side ?? (this.spec.weapon.kind === 'bow' ? 0.72 : 0.25);
    if (aw > 0.25) {
      if (mv > 0.2) { const dl = wrapAngle(i.aim - side * 0.7 - i.dir); this.back = Math.abs(dl) > (this.back ? 1.75 : 2.15); hip = this.back ? i.dir + Math.PI + wrapAngle(dl - Math.PI) * 0.45 : i.dir + dl * 0.42; } else { hip = i.aim - side; this.back = false; }
    } else this.back = false;
    if (aw <= 0.25 && mv < 0.3 && ((this.perf && isCast(this.perf.name)) || this.readyW > 0.3)) hip = i.aim - side * 0.5; // an ability turns the whole body to where it goes
    if (this.dashW > 0.5) hip = i.dir;
    if (!this.yawInit) { this.hipYaw = hip; this.yawInit = true; }
    const turn = wrapAngle(hip - this.hipYaw), dy = turn * (1 - Math.exp(-(mv > 0.2 ? 15 : 9) * dt)); this.hipYaw = wrapAngle(this.hipYaw + dy); this.object.rotation.y = this.hipYaw; const yawRate = clamp(dy / dt, -8, 8);
    const md = wrapAngle(i.dir - this.hipYaw), mx = Math.sin(md), mz = Math.cos(md); let ar = wrapAngle(i.aim - this.hipYaw); if (ar - this.lastAimRel > Math.PI) ar -= TAU; else if (this.lastAimRel - ar > Math.PI) ar += TAU; if (Math.abs(ar) > 3.4) ar = wrapAngle(ar); this.lastAimRel = ar; this.arNow = ar;
    // ---- base: idle + run
    k.reset(); this.idlePose(k); if (mv > 0.01) { this.runPose(this.tmp.reset(), i, mx, mz, yawRate); k.mix(this.tmp, smooth(0.05, 0.75, mv)); } else this.feet(k, dt, 1);
    if (mv > 0.01) this.feet(this.tmp, dt, 0);
    // ---- upper body aim
    if (aw > 0.01) { if (this.spec.attack) this.spec.attack(this.arms(this.aimP, k), i, ar, this); else this.aimPose(this.arms(this.aimP, k), i, ar); k.mix(this.aimP, aw); }
    if (this.pourW > 0.01) { pourPose(this.arms(this.aimP, k), this.t); this.spec.offhand?.(this.aimP, this); k.mix(this.aimP, this.pourW); }
    if (this.freeW > 0.01) { freePose(this.arms(this.aimP, k), this.t); this.spec.offhand?.(this.aimP, this); k.mix(this.aimP, this.freeW); }
    // ---- performances
    { // an ability held for aiming: wound up, breathing, nothing let go
      const n = i.ready ?? '', sp = n && !this.perf ? this.perfOf(n) : undefined, on = !!sp?.wait; if (on && n !== this.readyN) this.readyN = n; this.readyW = damp(this.readyW, on ? 1 : 0, on ? 15 : 9, dt); const r = this.readyN && this.readyW > 0.01 && !this.perf ? this.perfOf(this.readyN) : undefined; if (r?.wait) { r.run(this.arms(this.per, k), r.wait * (0.94 + 0.03 * Math.sin(this.t * 3.1)), this); k.mix(this.per, this.readyW); }
    }
    const pf = this.perf; if (pf) { const sp = this.perfOf(pf.name)!; pf.t0 = pf.t || -1; pf.t += dt; if (pf.t >= pf.dur && !sp.hold) this.perf = null; else { sp.run(this.arms(this.per, k), pf.t, this); if (GENERIC[pf.name] === sp && pf.name !== 'fall' && pf.name !== 'rise') this.spec.offhand?.(this.per, this); k.mix(this.per, sp.hold ? ease.io(clamp01(pf.t / (sp.in ?? 0.2))) : Math.max(this.readyW, ease.io(clamp01(pf.t / (sp.in ?? 0.08)))) * ease.io(clamp01((pf.dur - pf.t) / (sp.out ?? 0.2)))); } }
    if (!this.perf && this.next) { const n = this.next; this.next = null; this.play(n); }
    if (this.broken) this.spec.whirl?.(k, this); this.uniforms.uBare.value = this.broken ? 1 : 0;
    if (this.dashW > 0.01) { this.dashPose(this.arms(this.per, k)); this.spec.dash?.(this.per, this); k.mix(this.per, this.dashW); }
    // the Lamp is hit somewhere: a jump of the shoulders, a look over there
    this.startT += dt; if (this.startT < 0.8) { const T = this.startT, h = ring(T, 2.0, 5.5) * smooth(0, 0.05, T), w = smooth(0, 0.08, T) * (1 - smooth(0.5, 0.8, T)); k.hy += 0.035 * h; k.lift += Math.max(0, Math.sin(clamp01(T / 0.24) * Math.PI)) * 0.05 * (1 - mv); k.cp -= 0.16 * h; k.np -= 0.10 * h; k.ny = lerp(k.ny, clamp(wrapAngle(this.startDir - this.hipYaw), -1.1, 1.1), w * 0.8 * (1 - 0.6 * aw)); k.er += 0.3 * w; k.el += 0.3 * w; }
    // a blow: thrown the way it pushes, the head comes after
    this.hurtT += dt; if (this.hurtT < 0.36) { const T = this.hurtT, w = smooth(0, 0.035, T) * (1 - smooth(0.11, 0.36, T)) * (1 - k.lay), hd = w * (1 - 2.2 * smooth(0.06, 0.20, T)), r = this.hurtDir - this.hipYaw, s = Math.sin(r), c = Math.cos(r); k.hx += 0.11 * s * w; k.hz += 0.11 * c * w; k.hy -= 0.045 * w; k.cp += 0.52 * c * w; k.cr -= 0.46 * s * w; k.hp += 0.16 * c * w; k.hr -= 0.14 * s * w; k.np -= 0.42 * c * hd; k.nr += 0.36 * s * hd; k.er += 0.5 * w; k.el += 0.5 * w; k.ry += 0.30 * w; k.ly += 0.30 * w; }
    if (this.slopeF || this.slopeS) { const sl = (1 - 0.6 * this.dashW) * (1 - k.lay); k.cp += clamp(this.slopeF, -0.8, 0.8) * 0.34 * sl; k.hp += clamp(this.slopeF, -0.8, 0.8) * 0.12 * sl; k.cr += clamp(this.slopeS, -0.8, 0.8) * 0.22 * sl; k.hy -= Math.min(0.10, Math.abs(this.slopeF) * 0.10 + Math.abs(this.slopeS) * 0.07); }
    // ---- starts and stops: the body lags behind the feet, then overshoots
    const v = i.dist / this.size / dt, acc = clamp((v - this.spd) * 0.10, -0.5, 0.5); this.spd = damp(this.spd, v, 11, dt); this.leanF.step(acc * mz, dt); this.leanS.step(acc * mx, dt); k.cp += this.leanF.x * 0.9; k.np -= this.leanF.x * 0.45; k.cr -= this.leanS.x * 0.8;
    // ---- squash
    const st = clamp(this.sq.step(1, dt), 0.72, 1.32) * (1 + this.dashW * 0.04), w = 1 / Math.sqrt(st); this.pivot.scale.set(w, st, w); this.pivot.position.set(0, k.lift + 0.235 * k.lay, 0.66 * k.lay); this.pivot.rotation.set(-k.lay * (Math.PI / 2 + Math.atan(this.slopeF)), 0, k.lay * Math.atan(this.slopeS));
    // ---- inertia frame
    this.object.updateWorldMatrix(true, true); const W = this.pivot.matrixWorld; inv.copy(W).invert(); if (this.hasPrev) { this.frame.m.multiplyMatrices(inv, this.prev); this.frame.q.setFromRotationMatrix(rot.extractRotation(this.frame.m)); const E = this.frame.m.elements; this.frame.teleport = Math.hypot(E[12], E[13], E[14]) > 1.6; } else this.frame.teleport = true;
    this.prev.copy(W); this.hasPrev = true;
    down.set(0, -1, 0).transformDirection(inv); const uw = U.uWind.value, g = uw.z * (1.2 + uw.w * Math.sin(this.t * 1.3) * Math.sin(this.t * 0.37 + 2)); wind.set(uw.x, 0.1, uw.y).transformDirection(inv).multiplyScalar(g * 1.6);
    if (this.frame.teleport) { this.lastPos.copy(this.object.position); this.rootVel.set(0, 0, 0); } else { a.subVectors(this.object.position, this.lastPos).divideScalar(dt); this.rootVel.lerp(a, 1 - Math.exp(-14 * dt)); this.lastPos.copy(this.object.position); }
    this.solve(k); this.spec.early?.(this, dt); this.onRigid?.(this, dt);
    const speed = this.rootVel.length() / this.size; for (const s of this.chains) s.update(this.rig, dt, this.frame, down, wind, speed); this.spec.late?.(this, dt); this.bones.put(this.rig, 0);
    // ---- smear: only while the dash is on, against the direction of travel
    const S = this.uniforms.uSmear.value; if (this.dashW > 0.02) { const l = -clamp(speed * 0.035, 0, 0.55) * smooth(0.25, 1, this.dashW), ph = i.dir - this.hipYaw; S.set(Math.sin(ph) * l, 0, Math.cos(ph) * l, 0); } else if (this.rush > 0.01) S.set(-Math.sin(this.rushDir) * 0.5 * this.rush, 0, -Math.cos(this.rushDir) * 0.5 * this.rush, 0); else S.set(0, 0, 0, 0);
    this.flash = Math.max(0, this.flash - dt * 6); const f = this.uniforms.uFx.value; f.x = this.flash * this.flash; f.y = this.ember; f.z = this.glow; this.faceStep(k, i, ar, dt);
  }
  /** heads tip back a little, and toward whoever watches from above: how far backward, how far to the side */ lookUp = 0.05; lookSide = 0; private lookTurn = 0; /** 1 = nothing to do but stand or walk */ private calm = 1;
  /** the audience sits in direction `dir` (world angle), high up: show it the face, not the hat */
  showFace(dir: number, k: number): void { const r = wrapAngle(dir - this.hipYaw - this.pose.ny), c = Math.cos(r); k *= 0.7 + 0.3 * c; this.lookUp = k * c + 0.155 * this.calm * (1 - smooth(0, 0.35, this.aimW)) * smooth(0.25, 0.9, c); this.lookSide = k * 0.7 * Math.sin(r); this.lookTurn = k * 1.7 * Math.sin(r) * smooth(-0.85, 0.1, c); }
 
  arNow = 0; /** scratch state for specs */ readonly st: Record<string, number> = {};
  private faceStep(k: Pose, i: FigInput, ar: number, dt: number): void {
    this.calm = damp(this.calm, this.perf || i.hasTarget || i.pouring || i.freeing || i.dash > 0 || i.ready || this.hurtT < 0.4 ? 0 : 1, 7, dt);
    const u = this.uniforms, want: Expression = this.faceLock ?? (this.hurtT < 0.34 ? 'hurt' : this.startT < 0.55 ? 'surprised' : this.want ?? (i.dash > 0 ? 'determined' : i.pouring ? 'happy' : i.freeing ? 'effort' : this.aimW > 0.5 ? (i.steady || i.shotAge < 0.12 ? 'determined' : 'focused') : 'neutral'));
    this.exprT += dt; if (want !== this.expr && this.exprT > 0.07) { this.expr = want; this.exprT = 0; } const x = EXPRESSIONS[this.expr];
    this.bLift = damp(this.bLift, x.lift, 26, dt); this.bTilt = damp(this.bTilt, x.tilt, 26, dt); this.irisK = damp(this.irisK, x.iris, 22, dt); this.blushK = damp(this.blushK, x.blush, 6, dt);
    // blinks are drawn: half shut, shut, half shut, each held for a moment
    this.blinkT -= dt; if (this.blinkT < -0.15) this.blinkT = 1.8 + 2.8 * Math.abs(Math.sin(this.t * 12.9898)) - (Math.sin(this.t * 5.7) > 0.86 ? 1.75 : 0); let eye: number = EYE[x.eye]; const shut = eye >= EYE.closed && eye <= EYE.squeeze; const B = -this.blinkT;
    if (!shut) { if (k.bl > 0.5) eye = EYE.closed; else if (B > 0 && this.exprT > 0.3) eye = B < 0.04 || B > 0.11 ? EYE.half : EYE.closed; else if (this.exprT < 0.045 && this.expr !== 'surprised') eye = EYE.half; }
    u.uFaceA.value.set(this.wink === 1 ? EYE.happy : eye, this.wink === 2 ? EYE.happy : eye, MOUTH[x.mouth], this.blushK);
    // where the eyes go: at the target, at whatever the head turns to, or here and there in quick little jumps
    this.gT -= dt; if (this.gT < 0) { this.gT = 0.7 + 1.9 * Math.abs(Math.sin(this.t * 7.13)); this.gX = Math.sin(this.t * 3.7) * (Math.sin(this.t * 1.9) > 0.1 ? 0.9 : 0.15); this.gY = Math.sin(this.t * 2.3) * 0.45; }
    const tx = this.gaze ? this.gaze[0] : this.aimW > 0.5 ? clamp((ar - k.ny) * 1.6, -1, 1) : this.gX, ty = this.gaze ? this.gaze[1] : this.aimW > 0.5 ? 0 : this.gY; this.gx = damp(this.gx, tx, 38, dt); this.gy = damp(this.gy, ty, 38, dt);
    u.uFaceB.value.set(this.gx * 0.011, this.gy * 0.009, this.bLift, this.bTilt); u.uFaceC.value.w = this.irisK;
  }

  // ---- clips -----------------------------------------------------------------------------------------------------
  private idlePose(p: Pose): void {
    const t = this.t, st = this.spec.style, br = Math.sin(t * 1.9), sw = Math.sin(t * 0.62);
    p.hx = sw * 0.020 * st.sway; p.hy = -0.012 + br * 0.005; p.hr = -sw * 0.035 * st.sway; p.cr = sw * 0.03 * st.sway; p.cp = 0.01 + br * 0.022; p.cy = Math.sin(t * 0.41) * 0.06; p.nr = -sw * 0.05; p.np = -br * 0.016;
    const lk = Math.sin(t * 0.33) * Math.sin(t * 0.71 + 1.3); p.ny = clamp(lk * 1.4, -0.6, 0.6) * 0.8; p.flw = 0.22; p.frw = -0.22; p.uy = p.cy;
    this.rest = 1; this.spec.idle(p, this.idleT, this); contrapposto(p, this.stand, this.rest);
  }
  /** Idle feet stay where they are in the world until the body has turned or drifted too far; then they step. blend=0 just re-seeds them. */
  private feet(p: Pose, dt: number, blend: number): void {
    const st = this.spec.style, D = this.d, sn = Math.sin(this.hipYaw), cs = Math.cos(this.hipYaw), ox = this.object.position.x / this.size, oz = this.object.position.z / this.size, stag = lerp(0.02, 0.09, this.aimW), S = this.stand, w = (S.k ?? 1) * this.rest * (1 - this.aimW) * (1 - 0.5 * this.readyW);
    for (let s = 0; s < 2; s++) {
      const f = this.foot[s], sg = s ? -1 : 1, free = sg !== S.side, lx = sg * (st.stance * (free ? 1 : 1 - 0.38 * w) + (free ? 0.050 * (S.out ?? 0.4) * w : 0) + this.steadyW * 0.05), lz = free ? lerp(sg * stag, 0.072 * (S.step ?? 0.8), Math.min(1, w)) : lerp(sg * stag, -0.012, Math.min(1, w)), wx = ox + lx * cs + lz * sn, wz = oz - lx * sn + lz * cs;
      if (!this.feetLive || !blend || this.frame.teleport) { f.x = f.fx = wx; f.z = f.fz = wz; f.yaw = f.fy = this.hipYaw; f.t = 1; if (!blend) continue; }
      const err = Math.hypot(wx - f.x, wz - f.z) + Math.abs(wrapAngle(this.hipYaw - f.yaw)) * 0.16, o = this.foot[1 - s];
      if (f.t >= 1 && o.t >= 0.75 && err > 0.075) { f.t = 0; f.fx = f.x; f.fz = f.z; f.fy = f.yaw; }
      let up = 0; if (f.t < 1) { f.t = Math.min(1, f.t + dt / 0.17); const u = ease.io(f.t); f.x = lerp(f.fx, wx, u); f.z = lerp(f.fz, wz, u); f.yaw = f.fy + wrapAngle(this.hipYaw - f.fy) * u; up = Math.sin(f.t * Math.PI) * 0.07; if (f.t >= 1) this.onStep?.(f.x * this.size, f.z * this.size, sg, 0.25); }
      const dx = f.x - ox, dz = f.z - oz, X0 = dx * cs - dz * sn - sg * D.hipW, Z0 = dx * sn + dz * cs, yw = clamp(wrapAngle(f.yaw - this.hipYaw), -0.9, 0.9) + sg * lerp(0.25, free ? S.turn ?? 0.4 : 0.14, Math.min(1, w)); if (free && S.heel) { const q = S.heel * w; if (s) p.frp += 0.55 * q; else p.flp += 0.55 * q; }
      if (s) { p.frx += X0; p.frz += Z0; p.fry += up; p.frp += up * 3; p.frw = yw; } else { p.flx += X0; p.flz += Z0; p.fly += up; p.flp += up * 3; p.flw = yw; }
    }
    this.feetLive = blend > 0;
  }
  private runPose(p: Pose, i: FigInput, mx: number, mz: number, yawRate: number): void {
    const s = this.spec.style, sp = clamp(i.moving, 0.25, 1), L = s.cycle * lerp(0.55, 1, sp), S = s.stride * lerp(0.7, 1, sp), duty = S / L; this.phase = (this.phase + i.dist / this.size / L) % 1;
    const ph = this.phase, tw = Math.cos(ph * TAU), lim = s.limp ?? 0;
    for (let k = 0; k < 2; k++) {
      const sg = k ? -1 : 1, f = (ph + k * 0.5) % 1; let along: number, up = 0, pit = 0;
      if (f < duty) { const u = f / duty; along = S * (0.5 - u); pit = lerp(-0.28, 0, clamp01(u * 5)) + smooth(0.55, 1, u) * 0.75; up = smooth(0.7, 1, u) * 0.03; }
      else { const u = (f - duty) / (1 - duty), v = ease.io(u); along = S * lerp(-0.5, 0.5, v) - Math.sin(u * Math.PI) * 0.05 * (1 - u) + Math.sin(u * Math.PI) * 0.06 * u; up = s.lift * (Math.sin(Math.PI * Math.pow(u, 0.72)) + 0.35 * Math.sin(TAU * u) * 0.5); if (k === 1 && lim) up *= 1 - lim; pit = lerp(1.15, -0.3, smooth(0, 0.95, u)) * (1 - 0.15 * u); }
      const st = f < duty; if (st && !this.wasStance[k] && this.mv > 0.4) { const sn = Math.sin(this.hipYaw), cs = Math.cos(this.hipYaw), lx = sg * this.d.hipW * s.width + mx * along, lz = mz * along; this.onStep?.(this.object.position.x + (lx * cs + lz * sn) * this.size, this.object.position.z + (lz * cs - lx * sn) * this.size, sg, sp); } this.wasStance[k] = st;
      const fx = mx * along + sg * this.d.hipW * (s.width - 1), fz = mz * along, yw = clamp(Math.asin(clamp(mx, -1, 1)) * (mz < 0 ? -1 : 1), -0.7, 0.7) + sg * 0.05; if (k) { p.frx = fx; p.frz = fz; p.fry = up; p.frp = pit * mz; p.frw = yw; } else { p.flx = fx; p.flz = fz; p.fly = up; p.flp = pit * mz; p.flw = yw; }
    }
    // body rides the legs: lowest just after contact, floating in the air phase
    const bob = -Math.cos((ph - duty * 0.55) * 2 * TAU); p.hy = bob * s.bounce - 0.035 * sp + (lim ? -lim * 0.05 * Math.max(0, Math.cos((ph - 0.5) * TAU)) : 0); p.lift = Math.max(0, bob) * s.bounce * 0.5; p.hx = -tw * 0.018 * s.sway; p.hr = tw * 0.06 * s.sway; p.hyw = tw * 0.18 * mz; p.hp = s.lean * 0.5 * mz;
    p.cp = s.lean * mz + 0.045 * bob; p.cr = -s.lean * mx * 0.8 - tw * 0.05 * s.sway - clamp(yawRate, -6, 6) * 0.05; p.cy = -tw * 0.26 * mz; p.np = -s.lean * 0.45 - 0.07 * bob; p.ny = clamp(yawRate * 0.06, -0.35, 0.35); p.nr = -clamp(yawRate, -6, 6) * 0.03 + tw * 0.03;
    p.uy = p.cy; p.g0 = ph; p.lz = -0.15 - tw * 0.55; p.ly = -0.72; p.lx = 0.42; p.rz = -0.15 + tw * 0.6; p.ry = -0.66 + Math.abs(tw) * 0.14; p.rx = -0.40; p.lb = 1; this.spec.carry(p, this.t, this);
  }
  /** Draw – hold – release, driven only by the age of the last shot so it can never drift from the rules. */
  private aimPose(p: Pose, i: FigInput, ar: number): void {
    const cross = this.spec.weapon.kind === 'crossbow', T = Math.max(0.16, i.shotPeriod), age = i.shotAge, u = clamp(age / T, 0, 1.4), sd = this.steadyW, idleish = age > T + 0.6 && !i.hasTarget ? 1 : 0;
    p.uy = ar; p.lb = 1; const rec = age < 0.45 ? ring(age, 2.9, 9) * smooth(0, 0.02, age) : 0;
    if (!cross) {
      const twist = 0.92; p.cy = ar - twist; p.cp += 0.03 + sd * 0.05; p.cr += 0.04; p.ny = ar - 0.10 - sd * 0.03; p.np = 0.04 + sd * 0.03; p.nr = 0.10 + sd * 0.05;
      const hold = 1 - idleish, reach = track4(u, 0.10, 0.16, 0.34), nock = smooth(0.46, 0.62, u), dr = ease.io(smooth(0.60, 0.94, u)) * hold;
      p.dr = u < 0.10 ? ring(age, 9, 14) * -0.10 : dr; p.ar = u < 0.40 ? 0 : smooth(0.40, 0.46, u); p.rn = u < 0.02 ? 1 - u * 50 : nock;
      // release: hand flicks back past the ear, then a round arc down to the quiver at the right hip and up to the string
      const Q = this.spec.weapon.reach ?? DEF_REACH; p.rx = lerp(lerp(-0.42, -1.02, smooth(0, 0.10, u)), Q[0], reach); p.ry = lerp(0.10 + 0.26 * Math.sin(clamp01(u / 0.2) * Math.PI), Q[1], reach); p.rz = lerp(-0.50, Q[2], reach);
      const br = smooth(0.46, 0.60, u), wide = Math.max(0, Q[1]) * 3.0 * smooth(0.34, 0.45, u) * (1 - smooth(0.52, 0.64, u)) /* from behind the shoulder the arrow travels around the neck, not through it */; p.rx = lerp(p.rx, -0.30, br) - wide; p.ry = lerp(p.ry, -0.1 + 0.3 * Math.sin(br * Math.PI), br); p.rz = lerp(p.rz, 0.45, br);
      const ext = lerp(1.02, 1.2, Math.max(p.dr, 0)); p.bx = -0.12; p.by = -0.055 - rec * 0.06 + (1 - smooth(0.4, 0.75, u)) * -0.10; p.bz = ext + rec * 0.07; p.bp = rec * 0.42; p.bw = 0; p.br = 0.62 + sd * -0.04 + rec * 0.14; p.er = lerp(0.55, 1, dr); p.el = 0.35;
      p.cp += -0.07 * dr + rec * 0.10; p.hy += -0.018 * dr - sd * 0.060; p.hz += -0.020 * dr + rec * 0.012; if (sd > 0.5) { p.flz += 0.05 * sd; p.frz -= 0.06 * sd; }
    } else {
      p.cy = ar - 0.34; p.ny = ar - 0.04; p.cp += 0.06 + sd * 0.06 - rec * 0.26; p.np = 0.06 + sd * 0.05; p.nr = -0.12 - sd * 0.06;
      const lo = smooth(0.14, 0.32, u) * (1 - smooth(0.68, 0.86, u)) * (1 - idleish), pull = smooth(0.34, 0.62, u); p.rn = 1; p.lb = 1; p.er = 0.35 + lo * 0.5; p.el = 0.1;
      p.dr = age < 0.03 ? 1 - age / 0.03 : pull; p.ar = smooth(0.66, 0.72, u); p.bx = lerp(-0.22, -0.02, lo); p.by = lerp(-0.10, -0.62, lo) + rec * 0.07; p.bz = lerp(0.62, 0.52, lo) - Math.max(0, rec) * 0.30; p.bp = lerp(0, 0.62, lo) - Math.max(0, rec) * 0.36; p.bw = 0; p.br = lerp(0, 0.10, lo); p.g1 = lo * pull; p.g0 = lo;
      p.cp += lo * 0.16 - Math.sin(clamp01((u - 0.34) / 0.28) * Math.PI) * 0.14 * lo; p.np += lo * 0.28; p.hy -= lo * 0.03 + sd * 0.05; p.hz -= Math.max(0, rec) * 0.045;
    }
    p.up = 0.02;
  }
  private dashPose(p: Pose): void { p.cp = 0.98; p.hp = 0.6; p.np = -0.30; p.cy = 0; p.ny = 0; p.nr = 0; p.hy = -0.10; p.hz = 0.02; p.uy = 0; p.lb = 1; p.bx = 0.75; p.by = -0.35; p.bz = -0.75; p.bp = -1.2; p.br = 0.3; p.rn = 0; p.rx = -0.55; p.ry = -0.35; p.rz = -0.9; p.flz = -0.40; p.fly = 0.16; p.flp = 1.3; p.frz = 0.28; p.fry = 0.10; p.frp = -0.2; p.ar = 0; p.dr = 0; }

  // ---- solver ------------------------------------------------------------------------------------------------------
  private solve(p: Pose): void {
    const r = this.rig, B = this.bi, D = this.d, G0 = this.grow, A = (D.armU + D.armL) * G0.arm, W = this.spec.weapon, rise = (G0.leg - 1) * (D.legU + D.legL);
    r.set(B.fig, a.set(0, 0, 0), I);
    r.set(B.hips, a.set(p.hx, D.hipY + rise + p.hy, p.hz), qE(q, p.hp, p.hyw + p.spin, p.hr));
    r.anchor(B.chest, a); r.set(B.chest, a, qE(q, p.cp, p.cy + p.spin, p.cr)); r.anchor(B.head, a); r.set(B.head, a, qE(q, p.np - this.lookUp, p.ny + this.lookTurn + p.spin, p.nr + this.lookSide), sc.setScalar(G0.head));
    this.headTop.set(0, D.topY, 0).applyMatrix4(r.world[B.head]);
    // upper frame
    sh.set(0, D.shoulderY - D.waistY, 0).applyMatrix4(r.world[B.chest]); qE(qu, -p.up, p.uy + p.spin, 0);
    const cross = W.kind === 'crossbow', held = W.kind === 'blade' || W.kind === 'staff', two = cross || held;
    a.set(p.bx * A, p.by * A, p.bz * A).applyQuaternion(qu).add(sh); qE(qb, p.bp, p.bw, p.br).premultiply(qu); if (held) { r.set(B.bow, a, qb, sc.set(this.wide, 1, this.long)); this.tipA.set(...W.root!).applyMatrix4(r.world[B.bow]); this.tipB.set(...W.tip!).applyMatrix4(r.world[B.bow]); } else r.set(B.bow, a, qb);
    // string & limbs
    const bw = r.world[B.bow]; if (held) { r.hide(B.limbU); r.hide(B.limbL); r.hide(B.strU); r.hide(B.strL); r.hide(B.arrow); this.arrowTip.copy(this.tipB); } else {
    const bend = p.dr * W.bend; if (cross) { r.fk(B.limbU, 0, bend, 0); r.fk(B.limbL, 0, -bend, 0); } else { r.fk(B.limbU, -bend, 0, 0); r.fk(B.limbL, bend, 0, 0); }
    const lim = W.limbAt, lz = W.limbZ ?? 0; if (cross) { tU.set(W.tipU[0] - lim, 0, W.tipU[2] - lz); tL.set(W.tipL[0] + lim, 0, W.tipL[2] - lz); } else { tU.set(W.tipU[0], W.tipU[1] - lim, W.tipU[2] - lz); tL.set(W.tipL[0], W.tipL[1] + lim, W.tipL[2] - lz); }
    tU.applyMatrix4(r.world[B.limbU]); tL.applyMatrix4(r.world[B.limbL]); nk.set(0, cross ? W.tipU[1] : 0, cross ? W.brace - p.dr * W.draw : -W.brace - p.dr * W.draw).applyMatrix4(bw);
    r.span(B.strU, tU, nk); r.span(B.strL, tL, nk);
    if (p.ar > 0.02) { if (p.rn > 0.3 || cross) c.copy(nk); r.set(B.arrow, c, r.quat[B.bow], sc.setScalar(p.ar)); this.arrowTip.set(0, 0, W.len ?? 0.55).applyMatrix4(r.world[B.arrow]); } else { r.hide(B.arrow); this.arrowTip.set(0, -99, 0); }
    }
    // arms
    const tl = b; if (two) tl.set(...W.fore!).applyMatrix4(bw); else tl.copy(r.pos[B.bow]); if (p.lb < 1) { a.set(lerp(p.lx, Math.max(p.lx, 0.76), p.ol * smooth(-0.30, -0.60, p.ly)) * A, p.ly * A, p.lz * A).applyQuaternion(qu).add(sh); this.nearHead(a, sh); tl.lerp(a, 1 - p.lb); }
    pole.set(lerp(lerp(0.55, 0.9, p.el), 1, p.ol), lerp(lerp(-0.75, 0.35, p.el), 0.05, p.ol), lerp(-0.55, -0.30, p.ol)).applyQuaternion(r.quat[B.chest]); r.anchor(B.armUL, sh); r.limb(B.armUL, B.armLL, sh, tl, D.armU, D.armL, pole, -1, endL, 1, G0.arm); this.hand(1, B.handL, B.pointL, B.gripL, p.lb, p.lb, p.gl, p.pl, p.wl);
    sh.set(0, D.shoulderY - D.waistY, 0).applyMatrix4(r.world[B.chest]); a.set(lerp(p.rx, Math.min(p.rx, -0.76), p.or * smooth(-0.30, -0.60, p.ry)) * A, p.ry * A, p.rz * A).applyQuaternion(qu).add(sh); this.nearHead(a, sh); if (p.rn > 0) { if (two) { b.set(...W.trigger!).applyMatrix4(bw); if (cross && p.g1 > 0) b.lerp(nk, clamp01(p.g1 * 1.2)); } else b.copy(nk); a.lerp(b, clamp01(p.rn)); }
    pole.set(-lerp(lerp(0.55, 0.85, p.er), 1, p.or), lerp(lerp(-0.75, 0.42, p.er), 0.05, p.or), lerp(lerp(-0.55, -0.6, p.er), -0.30, p.or)).applyQuaternion(r.quat[B.chest]); r.anchor(B.armUR, sh); r.limb(B.armUR, B.armLR, sh, a, D.armU, D.armL, pole, -1, endR, 1, G0.arm); this.hand(-1, B.handR, B.pointR, B.gripR, p.rn, Math.max(p.rn, p.pu, p.hm, two ? 0 : p.ar * 0.8), p.gr, p.pr, p.wr);
    if (p.ar > 0.02 && p.rn <= 0.3 && !two) { qE(q, 0.35, 0, 0).premultiply(qu); r.set(B.arrow, endR, q, sc.setScalar(p.ar)); }
    // legs
    const G = this.ground, cs = Math.cos(this.hipYaw), sn = Math.sin(this.hipYaw), ox = this.object.position.x / this.size, oz = this.object.position.z / this.size, sp = p.spin, cS = Math.cos(sp), sS = Math.sin(sp);
    for (let k = 0; k < 2; k++) {
      const sg = k ? -1 : 1; let fx = sg * D.hipW + (k ? p.frx : p.flx), fz = k ? p.frz : p.flz; if (sp) { const t = fx * cS + fz * sS; fz = -fx * sS + fz * cS; fx = t; } const fy = D.ankleY + (k ? p.fry : p.fly), pit = k ? p.frp : p.flp, yw = (k ? p.frw : p.flw) + sp;
      let gy = 0; if (G && p.lay < 0.5) gy = (1 - 2 * p.lay) * clamp(G((ox + fx * cs + fz * sn) * this.size, (oz - fx * sn + fz * cs) * this.size) / this.size, -0.32, 0.32);
      a.set(fx, fy + gy + Math.max(0, pit) * 0.10, fz); const U_ = k ? B.legUR : B.legUL, L_ = k ? B.legLR : B.legLL, F_ = k ? B.footR : B.footL; pole.set(Math.sin(yw) * 0.95 + sg * 0.10, 0.1, 1).applyQuaternion(r.quat[B.hips]); r.anchor(U_, sh); r.limb(U_, L_, sh, a, D.legU, D.legL, pole, 1, c, 1, G0.leg); r.set(F_, c, qE(q, pit, yw, 0));
    }
    // props
    if (p.pu > 0.02) { qE(q, 0.2, 0, p.pt).premultiply(qu); r.set(B.purse, endR, q, sc.setScalar(p.pu)); a.set(-0.075, 0.03, 0).applyMatrix4(r.world[B.purse]); for (let k = 0; k < 3; k++) { const u = (this.t * 1.9 + k / 3) % 1, bi = B.coin0 + k; if (p.pt > 1.2 && p.pu > 0.8) { b.copy(a); b.y -= u * u * 0.95; b.x += (k - 1) * 0.02 - u * 0.06; if (b.y < 0.02) r.hide(bi); else r.set(bi, b, qE(q, u * 9 + k, k, u * 5), sc.setScalar(smooth(0, 0.1, u))); } else r.hide(bi); } } else { r.hide(B.purse); r.hide(B.coin0); r.hide(B.coin1); r.hide(B.coin2); }
    if (p.hm > 0.02) r.set(B.hammer, endR, r.quat[B.armLR], sc.setScalar(p.hm)); else r.hide(B.hammer);
  }
  /** performances were drawn for a larger head and shorter arms: a hand that means to touch the face, shade the eyes or hold a horn to the lips still does. `t` = where the hand goes, `s` = between the shoulders */
  private nearHead(t: THREE.Vector3, s: THREE.Vector3): void {
    const i = this.bi.head, r = this.rig, g = this.grow, hb = r.pos[i]; nh.copy(t).sub(s).divideScalar(g.arm).add(s); nc.set(0, this.d.eyeY, 0).applyQuaternion(r.quat[i]).add(hb); const w = 1 - smooth(0.28, 0.44, nh.distanceTo(nc)); if (w > 0) t.lerp(nh.sub(hb).multiplyScalar(g.head).add(hb), w);
  }
  /** wrist and fingers. side +1 left; at = the hand is on a weapon (its handle lies in the fingers, not in the palm), hold = it is closed around something */
  private hand(side: 1 | -1, h: number, pt: number, gr: number, at: number, hold: number, add: number, point: number, wrist: number): void {
    const r = this.rig; r.fk(h, 0, 0, -side * wrist); nh.set(side * 0.019 * at, 0.020 * at, 0).applyQuaternion(r.quat[h]).add(r.pos[h]); r.set(h, nh, r.quat[h]);
    const c = clamp01(lerp(0.26 + 0.30 * this.mv, 1, clamp01(hold)) + add), one = c * (1 - point), rest = Math.max(c, point); r.fk(pt, 0, 0, -side * (0.06 + 1.22 * one)); r.fk(pt + 1, 0, 0, -side * (0.10 + 1.55 * one)); r.fk(gr, 0, 0, -side * (0.12 + 1.26 * rest)); r.fk(gr + 1, 0, 0, -side * (0.16 + 1.55 * rest));
  }
  /** ground rise per unit walked forward / to the figure's left: leans into hills */ slopeF = 0; slopeS = 0;
  /** relative ground sampler (set by the view) */
  ground: ((x: number, z: number) => number) | null = null;
  dispose(): void { this.bones.tex.dispose(); this.material.dispose(); (this.mesh.customDepthMaterial as THREE.Material | undefined)?.dispose(); this.mesh.dispose(); this.lowMesh?.dispose(); }
}
const rot = new THREE.Matrix4();
/** 0 until a, eases out to v at b … 1 at c */
const track4 = (u: number, b_: number, v: number, c_: number): number => (u <= 0 ? 0 : u < b_ ? v * ease.out(u / b_) : u < c_ ? lerp(v, 1, ease.io((u - b_) / (c_ - b_))) : 1);
function pourPose(p: Pose, t: number): void { p.cp = 0.30; p.np = 0.30; p.ny = -0.1; p.cy = 0.2; p.uy = 0; p.hy -= 0.05; p.rn = 0; p.rx = -0.22; p.ry = 0.02 + Math.sin(t * 11) * 0.03; p.rz = 0.82; p.er = 0.9; p.pu = 1; p.pt = 1.95 + Math.sin(t * 13) * 0.22; p.ar = 0; p.dr = 0; p.bx = 0.75; p.by = -0.6; p.bz = 0; }
/** both hands on the thing, shaking it */
function freePose(p: Pose, t: number): void { const s = Math.sin(t * 24); p.cp = 0.42 + s * 0.05; p.np = -0.10; p.cy = 0; p.ny = 0; p.uy = 0; p.hy -= 0.09; p.hz = 0.03; p.rn = 0; p.rx = -0.30; p.ry = 0.02 + s * 0.05; p.rz = 0.88; p.er = 0.7; p.bx = 0.75; p.by = -0.45; p.bz = -0.35; p.bp = 0.9; p.ar = p.dr = 0; p.flz += 0.10; p.frz -= 0.12; p.nr = s * 0.06; }

const track2 = track([0, 0], [0.05, -0.15], [0.14, 1, 'out'], [0.34, 1]);
const hm = track([0, 0], [0.16, 1, 'out'], [0.25, -0.35, 'in'], [0.42, 0.95, 'out'], [0.51, -0.35, 'in'], [0.69, 1.1, 'out'], [0.78, -0.4, 'in'], [1, 0.1]);
const ch = track([0, 0], [0.14, -1, 'out'], [0.42, 1.6, 'out'], [0.72, -0.7, 'in'], [0.82, -0.2], [1.1, 1.1, 'out'], [1.36, -0.5, 'in'], [1.6, 0]);
const top = track([0, 0], [0.12, 0.10, 'out'], [0.50, 1, 'in']), stand = track([0, 1], [0.16, 1], [0.46, 0, 'io']);
const vic = track([0, 0], [0.12, -1, 'out'], [0.34, 1.7, 'out'], [0.62, -0.6, 'in'], [0.78, 0, 'back']);
const cw = track([0, 0], [0.15, -1, 'out'], [0.21, 1.25, 'in'], [0.36, 1, 'out'], [0.60, 0]);
/** the weapon waits at the side while the right hand does something */
const aside = (p: Pose): void => { p.rn = 0; p.ar = p.dr = 0; p.bx = 0.78; p.by = -0.50; p.bz = -0.05; p.bp = 0.5; p.br = -0.2; };
const GENERIC: Partial<Record<PerfName, Perf>> = {
  /** a throw of the open hand: gathered at the shoulder, out along the aim, fingers spread */
  a: { dur: 0.60, in: 0.05, out: 0.16, wait: 0.14, run(p, t, f) { const h = cw(t), w = Math.max(0, -h), o = Math.max(0, h), ar = f.arNow; p.uy = ar; aside(p); p.cy = ar - 0.75 * w + 0.60 * o; p.ny = ar; p.cp += -0.10 * w + 0.26 * o; p.hy -= 0.05 * w + 0.03 * o; p.hz += 0.05 * o - 0.03 * w; p.rx = lerp(-0.62, -0.10, clamp01(o)); p.ry = lerp(0.34, 0.06, clamp01(o)); p.rz = lerp(-0.25, 1.02, clamp01(o)); p.er = 0.7; p.gr = -0.5 * o + 0.4 * w; p.wr = -0.5 * o; p.flz += 0.14 * o; p.frz -= 0.12 * o; f.want = o > 0.3 ? 'shout' : 'determined'; if (f.cue(0.20)) f.kick(1.4); } },
  /** the arm straight up, two fingers: listen to me */
  c: { dur: 0.70, in: 0.06, out: 0.18, wait: 0.12, run(p, t, f) { const u = smooth(0.06, 0.22, t), r = ring(Math.max(0, t - 0.20), 3, 6) * smooth(0.18, 0.22, t); aside(p); p.uy = f.arNow; p.cy = f.arNow - 0.25; p.ny = f.arNow; p.np = -0.22 * u; p.cp += -0.10 * u; p.hy += 0.02 * u - 0.05 * (1 - u) + 0.01 * r; p.rx = lerp(-0.55, -0.30, u); p.ry = lerp(-0.30, 1.02, u) + 0.03 * r; p.rz = lerp(0.40, 0.18, u); p.er = 0.6; p.pr = 1; p.gr = 0.5; f.want = t > 0.2 ? 'shout' : 'determined'; if (f.cue(0.20)) f.kick(1.2); } },
  /** called again: a jerk of the arm toward oneself */
  a2: { dur: 0.34, in: 0.03, out: 0.14, run(p, t, f) { const h = track2(t); aside(p); p.uy = f.arNow; p.cy = f.arNow + 0.35 - 0.8 * h; p.ny = f.arNow; p.cp += 0.14 - 0.24 * h; p.rx = lerp(-0.10, -0.66, h); p.ry = lerp(0.08, 0.02, h); p.rz = lerp(1.0, 0.10, h); p.er = 0.7; p.gr = lerp(-0.4, 0.8, h); f.want = 'determined'; if (f.cue(0.06)) f.kick(-1.0); } },
  /** something heavy comes home into the hand */
  catch: { dur: 0.36, in: 0.02, out: 0.18, run(p, t, f) { const h = ring(t, 2.4, 9); p.cp -= 0.20 * h; p.cy -= 0.35 * h; p.hz -= 0.06 * h; p.hy -= 0.05 * h; p.frz -= 0.10 * h; f.want = 'proud'; if (f.cue(0.001)) f.kick(-1.2); } },
  /** in the saddle: knees apart, a hand on the neck, rising and sinking with the wings */
  ride: { dur: 9, hold: true, in: 0.25, run(p, t, f) { const b = Math.sin(f.t * 5.2); aside(p); p.hy += -0.10 + 0.02 * b; p.cp = 0.34 - 0.05 * b; p.np = -0.22 + 0.04 * b; p.uy = p.cy = 0; p.flx += 0.10; p.frx -= 0.10; p.fly = p.fry = 0.16; p.flz = p.frz = 0.02; p.flp = p.frp = 0.4; p.flw = 0.5; p.frw = -0.5; p.rx = -0.24; p.ry = -0.34; p.rz = 0.72; p.gr = 0.6; p.er = 0.5; f.want = 'joy'; } },
  /** down from high up: one deep knee, a fist on the ground, and up */
  land: { dur: 0.50, in: 0.01, out: 0.24, run(p, t, f) { const d = 1 - smooth(0.10, 0.42, t); p.hy -= 0.24 * d; p.cp += 0.55 * d; p.np -= 0.35 * d; p.flz += 0.20 * d; p.frz -= 0.20 * d; p.frp += 1.0 * d; p.rn *= 1 - d; p.rx = lerp(p.rx, -0.30, d); p.ry = lerp(p.ry, -0.95, d); p.rz = lerp(p.rz, 0.55, d); p.gr = 0.8 * d; f.want = 'determined'; if (f.cue(0.001)) f.kick(-3.0); } },
  build: { dur: 1, run(p, t, f) { const h = hm(t); p.hm = 1; p.rn = 0; p.ar = 0; p.dr = 0; p.uy = 0; p.cy = 0.25 * h; p.cp = 0.28 - 0.24 * h; p.np = 0.24; p.ny = 0; p.rx = -0.28; p.ry = lerp(-0.42, 0.85, clamp01(h * 0.5 + 0.35)); p.rz = lerp(0.95, 0.15, clamp01(h)); p.er = 0.5 + h * 0.5; p.bx = 0.8; p.by = -0.55; p.bz = -0.15; p.hy -= 0.04 - 0.04 * h; f.want = t > 0.75 ? 'happy' : 'effort'; for (const k of [0.25, 0.51, 0.78]) if (f.cue(k)) f.kick(-1.0); } },
  cheer: { dur: 1.6, run(p, t, f) { const h = ch(t), j = Math.max(0, h); p.lift += j * 0.30; p.hy += Math.min(0, h) * 0.13; p.uy = p.cy = Math.sin(t * 8) * 0.2; p.ny = p.cy * 0.5; p.np = -0.26 * j; p.cp = -0.12 * j + 0.12 * Math.max(0, -h); p.rn = 0; p.ar = 0; p.dr = 0; p.rx = -0.88; p.ry = lerp(-0.3, 0.72, clamp01(j + 0.3)); p.rz = 0.18; p.er = 0.7; p.el = 0.7; p.bx = 0.88; p.by = lerp(-0.3, 0.66, clamp01(j + 0.3)); p.bz = 0.16; p.bp = -0.3; p.br = -0.5 + Math.sin(t * 16) * 0.12; p.flz = 0.05 * j; p.fly = 0.12 * j; p.flp = 0.7 * j; p.frz = -0.10 * j; p.fry = 0.05 * j; p.frp = 0.8 * j; f.want = 'joy'; if (f.cue(0.16)) f.kick(2.4); if (f.cue(0.72)) f.kick(-2); if (f.cue(1.36)) f.kick(-1.4); } },
  startle: { dur: 0.01, run() { /* additive, see update */ } },
  victory: { dur: 9, hold: true, in: 0.12, run(p, t, f) { const h = vic(t), j = Math.max(0, h) * (t < 0.7 ? 1 : 0), b = Math.sin(f.t * 4.2) * 0.5 + 0.5, w = smooth(0.45, 0.75, t); p.lift += j * 0.34; p.hy += Math.min(0, h) * 0.12 - 0.012 * b * w; p.uy = 0; p.cy = 0.18 * w; p.ny = -0.10 * w; p.np = -0.20 * j - 0.10 * w; p.nr = 0.10 * w; p.cp = -0.12; p.cr = -0.05 * w; p.rn = 0; p.ar = p.dr = 0; p.rx = lerp(-0.7, -0.60, w); p.ry = lerp(-0.1, lerp(0.76, -0.42, w), smooth(0.1, 0.3, t)); p.rz = lerp(0.2, 0.06, w); p.er = lerp(0.6, 0.35, w); p.bx = 0.86; p.by = lerp(-0.1, 0.74, smooth(0.1, 0.3, t)) + 0.03 * b; p.bz = 0.20; p.br = -0.30; p.el = 0.6; p.flp = 0.6 * j; p.frp = 0.7 * j; f.want = t > 0.2 && t < 3.6 ? 'joy' : 'happy'; if (f.cue(0.13)) f.kick(2.6); if (f.cue(0.62)) f.kick(-2.2); } },
  defeat: { dur: 9, hold: true, in: 0.5, run(p, t, f) { const s = ease.io(clamp01(t / 0.9)), br = Math.sin(f.t * 1.5); p.cp = 0.30 * s + br * 0.02; p.np = 0.42 * s; p.nr = 0.10; p.ny = -0.12; p.cy = p.uy = 0; p.hy -= 0.045 * s; p.rn = 0; p.ar = p.dr = 0; p.rx = -0.34; p.ry = -0.98; p.rz = 0.10; p.er = 0; p.bx = 0.62; p.by = -0.88; p.bz = 0.02; p.bp = 0.25; p.br = -0.3; p.flw = 0.1; p.frw = -0.1; f.want = 'sad'; } },
  fall: { dur: 9, hold: true, in: 0.07, run(p, t, f) {
    // staggers, topples, bounces once and stays; one knee up, one hand on the heart, breathing
    const g = top(t), l = smooth(0.30, 0.52, t), b = t > 0.50 ? Math.max(0, Math.sin(clamp01((t - 0.50) / 0.20) * Math.PI)) * 0.075 : 0, br = Math.sin(f.t * 2.1) * l, w = f.spec.weapon.kind; p.lay = g * (1 - b * 0.5); p.lift = b; p.hx = p.hz = p.hyw = p.hr = p.hp = 0; p.hy = -0.075 * smooth(0, 0.12, t) * (1 - l);
    p.cp = lerp(-0.34, 0.10, l) + 0.025 * br; p.cy = p.uy = p.cr = 0; p.np = lerp(-0.30, 0.20, l) + 0.02 * br; p.ny = 0.30 * l; p.nr = 0.14 * l; p.dr = p.ar = p.pu = p.hm = 0; p.rn = 0; p.lb = 1 - smooth(0.16, 0.30, t);
    p.rx = lerp(-1.0, -0.98, l); p.ry = lerp(0.35, 0.16, l); p.rz = lerp(0.30, -0.26, l); p.er = lerp(0.8, 0.25, l); p.lx = lerp(0.9, 0.06, l); p.ly = lerp(0.3, -0.50, l) + 0.01 * br; p.lz = lerp(0.4, 0.50, l) + 0.02 * br; p.el = lerp(0.8, 0.30, l);
    if (w === 'bow') { p.bx = lerp(0.9, 1.45, l); p.by = lerp(0.1, -0.40, l); p.bz = lerp(0.35, -0.44, l); p.bp = 0; p.bw = -Math.PI / 2 * l; p.br = 0.35 * l; } else { p.bx = lerp(0.8, 0.95, l); p.by = lerp(0.1, -0.35, l); p.bz = lerp(0.35, -0.40, l); p.bw = lerp(0.4, Math.PI / 2, l); p.bp = lerp(-0.4, 1.0, l); p.br = 0; }
    p.flx = 0.02 + 0.06 * l; p.flz = 0.02 * l + 0.10 * (1 - l) * g; p.fly = 0.06 * l; p.flp = 0.55 * l; p.flw = 0.35 * l; p.frx = 0.01; p.frz = lerp(0.10 * g, 0.24, l); p.fry = 0.17 * l; p.frp = -0.15 * l; p.frw = -0.10; f.want = t < 0.5 ? 'hurt' : 'dizzy'; if (f.cue(0.50)) f.kick(-1.8); } },
  rise: { dur: 0.9, in: 0.01, out: 0.18, run(p, t, f) {
    // sits up, rolls onto its feet, a hop, and shakes it off
    const g = stand(t), c = smooth(0.02, 0.18, t) * (1 - smooth(0.46, 0.60, t)), h = Math.sin(clamp01((t - 0.50) / 0.26) * Math.PI), s = smooth(0.66, 0.72, t) * (1 - smooth(0.80, 0.90, t)); p.lay = g; p.hx = p.hz = p.hyw = p.hr = 0; p.hp = 0.20 * c; p.hy = -0.17 * c; p.lift = 0.15 * h; p.cp = 0.55 * c - 0.14 * h; p.cy = p.uy = p.cr = 0; p.np = 0.45 * c - 0.18 * h; p.ny = Math.sin(t * 46) * 0.22 * s; p.nr = 0; p.dr = p.ar = p.pu = p.hm = 0; p.rn = 0; p.lb = smooth(0.18, 0.36, t);
    p.rx = lerp(-0.62, -0.95, h); p.ry = lerp(-0.55, 0.45, h); p.rz = lerp(0.55, 0.15, h); p.er = 0.6; p.lx = 0.6; p.ly = -0.5; p.lz = 0.6; p.bx = 0.85; p.by = lerp(-0.45, 0.30, h); p.bz = 0.30; p.bp = 0.3 * (1 - h); p.bw = 0; p.br = -0.3 * h; p.el = 0.6; p.flz = p.frz = 0.10 * c; p.fly = 0.10 * g; p.fry = 0.17 * g + 0.02 * h; p.flp = 0.55 * h; p.frp = 0.65 * h; f.want = t < 0.5 ? 'effort' : 'determined'; if (f.cue(0.50)) f.kick(2.2); if (f.cue(0.76)) f.kick(-1.8); } },
  hello: { dur: 1.7, in: 0.16, out: 0.3, run(p, t, f) { const w = Math.sin(t * 15) * 0.16; p.rn = 0; p.ar = p.dr = 0; p.rx = -0.90 + w * 0.6; p.ry = 0.62; p.rz = 0.30; p.er = 0.85; p.nr = 0.12; p.np = -0.05; p.cr = 0.06; p.uy = 0; p.hy += 0.01 * Math.abs(w); f.want = 'happy'; f.gaze = [0, 0.3]; } },
};
export { ring, track, env, ease };
export { type Perf };
