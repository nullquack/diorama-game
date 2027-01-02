import type * as THREE from 'three';
import type { Path } from '@/sim/path';
import type { EnemyAct, EnemyId } from '@/sim/types';
import type { Rig } from './rig';

/** Eased, view-side state of one pest. Models read it and write bones; nothing here goes back to the sim. */
export class PestView {
  id = 0; type: EnemyId = 'beetle'; model!: PestModel; seen = 0;
  /** per-individual random 0..1 */ seed = 0;
  x = 0; y = 0; z = 0; yaw = 0; pitch = 0; roll = 0; alt = 0; scale = 1;
  /** own clock: stops when frozen, slows when asleep */ clock = 0; dt = 0;
  /** distance walked (interpolated) */ walk = 0; speed = 0; /** 0..1 how much it is moving */ run = 0; /** smoothed turn rate, rad/s */ turn = 0;
  // status blends 0..1
  burn = 0; poison = 0; frost = 0; frozen = 0; sleep = 0; stun = 0; shield = 0; elite = 0; stitch = 0; brittle = 0; confuse = 0; attack = 0; curl = 0; burrow = 0; heal = 0; slow = 0; dazzle = 0; hurry = 0; /** out of sight (the Shade): 0 in plain view … 1 all but gone */ veil = 0;
  /** one bright frame after a hit, and the stagger that follows it. Both rest between hits, so a beam does not make a pest flicker */ hit = 0; hurt = 0; hurtT = -9; seenHit = -9;
  act: EnemyAct = ''; /** eased weight of the current act */ actW = 0; /** 0..1 progress */ actP = 0; hp = 1;
  /** it carries what it took */ loot = 0; /** tears it as it pleases: how far a boss is worn down, 0..1 */ phase = 0;
  // the face, filled by faces.ts
  eyes = 0; blink = 0; angry = 0; lookX = 0; lookY = 0; pupil = 1; mouth = 0;
  /** seconds since birth / death (-1 = alive) */ age = 0; death = -1; stage = 0; deathDir = 1;
  glow = 0; /** trailing health for the bar */ lag = 1;
  // what hangs on it (view/enemies.ts)
  /** the element it wears: 1 fire, 2 frost, 3 storm, 4 wild (Enemy.mark), how far it has come up 0..1, and when it was last put on */ mark = 0; markW = 0; markT = -9;
  /** Enemy.held: 1 rooted, 2 lifted, 3 down, 4 lured, 5 in claws or jaws */ held = 0;
  /** 1 = the door is between it and the world, 0 = it is not; undefined = nobody has said so, and the knight looks at himself */ guard: number | undefined = undefined; /** seconds since something was caught by the door, -1 = long ago */ knock = -1;
  /** a flyer everybody on the ground can reach: eased, and since when */ low = 0; lowT = -9; /** how high it is over the ground it flies over */ over = 0; /** 1 = belongs to the air: the rose edge from below */ air = 0;
  /** the Hex Totem's work, 1 = it is a toad */ toad = 0; /** the colour it brings into a body that is not its own, see `tintOf` in toad.ts */ tint = 0;
  /** brackets: how far they have closed 0..1, and how they look */ aim = 0; aimGold = 0; aimMode = 0;
  /** hit pause: when it was caught, and how far it lags behind its place in the rules, units */ pauseT = -9; offX = 0; offZ = 0; stopped = false; /** 1 = a flyer that circles over the Hearth */ ringed = 0;
  /** inertia of locks and feelers, world space */ swX = 0; swY = 0; swZ = 0; vx = 0; vy = 0; vz = 0; lx = 0; ly = 0; lz = 0;
  /** road under it, for long bodies */ road: Path | null = null; s = 0; lane = 0; /** see gates-emerge.ts */ gate = 0;
  /** model scratch (springs, trails, planted feet) */ mem: Float32Array | null = null;
  fresh = true;
}
export interface PoseEnv { ground(x: number, z: number): number; time: number }
export interface PestModel {
  type: EnemyId; bones: number;
  body: THREE.BufferGeometry;
  /** Write every bone. `r` is positioned at the instance's bone 0. */
  pose(r: Rig, v: PestView, env: PoseEnv): void;
  /** health bar height above ground (or body when flying) */ top: number;
  /** contact shadow half extents x,z */ foot: [number, number];
  /** where the head is (bone, rest point): bubbles, stars and marks hang there */ head: [number, number, number, number];
  /** seconds from 'die' to gone */ dieDur: number;
  /** two colours for puffs and crumbs */ dust: string; dust2: string;
  /** half length, for slope sampling */ half: number;
  flying?: boolean;
  /** long bodies: x,y,z,yaw per piece in world space, for contact shadows and puffs */ blobs?(v: PestView): Float32Array | null;
}
