/**
 * Gates, the pure half: where each one stands and which way it opens, worked out from the paths. No three.js here, the sim and the tools read it too.
 * A level says `gate: { s, style, w, h }` on every road and air route in def.ts; what says nothing gets the diorama's usual kind (`USUAL`).
 */
import { Path } from '@/sim/path';
import type { LevelId } from '@/sim/types';
import type { Bounds, Collider, GateDef, LevelDef, PathDef } from '@/levels/types';

/** The kit has no model of its own for arch, skull, rift (road) and maw (air): islands that use them build them (`own`), and here they fall back on tunnel, idol and hollow. The name decides how they sound and how wide their walls are. */
export const GROUND_STYLES = ['tunnel', 'mine', 'culvert', 'log', 'burrow', 'hatch', 'drain', 'mousehole', 'book', 'ice', 'shell', 'pipe', 'furnace', 'idol', 'jar', 'crate', 'hedge', 'arch', 'skull', 'rift'] as const;
export const AIR_STYLES = ['hollow', 'loft', 'lantern', 'nest', 'vent', 'cloud', 'wreck', 'maw'] as const;
export type GateStyle = (typeof GROUND_STYLES)[number] | (typeof AIR_STYLES)[number];

/** mouth of a gate nobody has placed */
export const GATE_S = 3;
/** what a diorama uses where its def.ts is silent: [road, air] */
export const USUAL: Record<LevelId, [GateStyle, GateStyle]> = {
  cove: ['tunnel', 'loft'], mill: ['culvert', 'hollow'], stave: ['burrow', 'hollow'], aurora: ['ice', 'nest'], garden: ['hedge', 'lantern'], temple: ['idol', 'nest'], oasis: ['jar', 'loft'],
  raincity: ['hatch', 'loft'], forge: ['mine', 'vent'], aquarium: ['shell', 'vent'], clouds: ['crate', 'cloud'], workshop: ['book', 'vent'], testbed: ['tunnel', 'hollow'],
};

export interface GatePlan {
  /** roads first, then air routes: the index used in GameState.gates and everywhere in the view */ i: number;
  air: boolean; /** index in def.paths or def.airPaths */ path: number; style: GateStyle;
  s: number; w: number; h: number;
  /** the threshold on the ground (road) or the middle of the opening (air), world space */ x: number; y: number; z: number;
  /** the way out: 0 = +Z, PI/2 = +X */ heading: number;
  /** ground under the mouth */ ground: number;
  /** units from the mouth straight back to the edge of the slab (0 when the mouth stands outside it) */ depth: number;
}
/** signed distance to the edge of the slab, − inside */
export function edgeDistance(b: Bounds, x: number, z: number): number {
  if (b.type === 'circle') return Math.hypot(x, z) - b.r; const qx = Math.abs(x) - (b.hx - b.r), qz = Math.abs(z) - (b.hz - b.r); return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - b.r;
}
type Dioramalike = Pick<LevelDef, 'id' | 'paths' | 'airPaths' | 'height' | 'bounds'> & Partial<Pick<LevelDef, 'camera'>>;
/** Where def.ts is silent. A road that comes in at the front with its back to the audience gets a low cellar way, so nothing tall stands before the picture. */
function usual(def: Dioramalike, p: PathDef, air: boolean): GateDef {
  const kind = (USUAL[def.id] ?? USUAL.testbed)[air ? 1 : 0]; if (air) return { s: GATE_S, style: kind, w: 1.5, h: 1.5 };
  const q = new Path(p.pts, p.width).at(p.gate?.s ?? GATE_S), yaw = ((def.camera?.yaw ?? 0) * Math.PI) / 180, away = q.tx * Math.sin(yaw) + q.tz * Math.cos(yaw) < -0.5; return { s: GATE_S, style: away ? 'hatch' : kind, w: 2.9, h: away ? 2 : 2.3 };
}

export function planGates(def: Dioramalike): GatePlan[] {
  const out: GatePlan[] = []; const one = (p: PathDef, path: number, air: boolean): void => {
    const g = { ...usual(def, p, air), ...p.gate }, q = new Path(p.pts, p.width).at(g.s), heading = Math.atan2(q.tx, q.tz), ground = def.height(q.x, q.z);
    let depth = 0; const most = p.gate?.depth ?? 14; while (depth < most && edgeDistance(def.bounds, q.x - q.tx * depth, q.z - q.tz * depth) < 0) depth += 0.05;
    out.push({ i: out.length, air, path, style: g.style as GateStyle, s: g.s, w: g.w, h: g.h, x: q.x, z: q.z, y: air ? g.y ?? ground + 2.3 : ground, heading, ground, depth });
  };
  def.paths.forEach((p, i) => one(p, i, false)); def.airPaths.forEach((p, i) => one(p, i, true)); return out;
}

/** How far the walls of a style reach beyond its opening, each side. */
export const WALL: Partial<Record<GateStyle, number>> = { tunnel: 1.25, mine: 1.3, culvert: 1.4, burrow: 1.2, ice: 1.15, shell: 1.1, furnace: 0.75, log: 0.45, pipe: 0.35, jar: 0.9, idol: 1.05, mousehole: 1.1, book: 0.6, drain: 0.8, crate: 0.35, hatch: 0.6, arch: 0.8, skull: 1.0, rift: 0.35 };
/** Heroes stay out of the tunnels: a box from the edge of the slab to just behind each mouth; a post for what stands on one leg. The doorway itself (s ≥ mouth) is free. */
export function gateColliders(plans: readonly GatePlan[]): Collider[] {
  const out: Collider[] = [];
  for (const g of plans) {
    const sx = Math.sin(g.heading), sz = Math.cos(g.heading);
    if (g.air) { if (g.style !== 'cloud' && g.depth > 0.5 && (g.style !== 'loft' || g.y - g.ground < 3)) out.push({ c: [g.x - sx * 0.8, g.z - sz * 0.8], r: g.style === 'wreck' || g.style === 'hollow' ? 1.0 : g.style === 'loft' ? 0.35 : 0.45 }); continue; }
    const l = Math.max(0.6, g.depth - 0.35); out.push({ c: [g.x - sx * (0.35 + l / 2), g.z - sz * (0.35 + l / 2)], h: [g.w / 2 + (WALL[g.style] ?? 0.7), l / 2], rot: g.heading });
  }
  return out;
}

const done = new WeakSet<LevelDef>();
/** Every road and air route of a diorama gets its gate, and heroes something to bump into. Called once by the level registry; harmless twice. */
export function completeGates(def: LevelDef): LevelDef {
  if (done.has(def)) return def; done.add(def);
  for (const p of def.paths) p.gate = { ...usual(def, p, false), ...p.gate }; for (const p of def.airPaths) p.gate = { ...usual(def, p, true), ...p.gate };
  def.colliders.push(...gateColliders(planGates(def))); return def;
}
