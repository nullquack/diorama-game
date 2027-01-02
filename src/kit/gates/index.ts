/**
 * Gates: the openings pests come out of, and the painted dark behind them.
 *
 *   const gates = placeGates(engine, def, { all: { accent: '#e8b11f' }, looks: [{ sign: -1 }] });   // in art.ts; reads `gate:` from def.ts
 *   group.add(gates.group); return { …, gates };                                                    // the view does the rest: eyes, signs, doors, dust
 *
 * `looks[i]` belongs to gate i: roads first, then the air routes. All gates of a diorama are one mesh, all their dark one more. How to choose and place them: docs/LEVELS.md, "Gates".
 */
import * as THREE from 'three';
import { Rng } from '@/core/rng';
import type { Engine } from '@/render/engine';
import type { LogicalLight } from '@/render/lights';
import type { Bounds, LevelArt, LevelDef } from '@/levels/types';
import type { LevelId } from '@/sim/types';
import { Batch, type Built } from '../batch';
import { box, extrude, type V3 } from '../geo';
import { AIR_STYLES, edgeDistance, planGates, type GatePlan, type GateStyle } from './plan';
import { GROUND } from './ground';
import { AIR } from './air';
import { Inside } from './inside';
import { darkTube, outline, type MouthKind, type Outline } from './shapes';
import { paintGreens, type Greens } from './greens';
import { lookOf, type GateLook, type Raise, type Raised } from './look';

export { GROUND_STYLES, AIR_STYLES, GATE_S, USUAL, planGates, completeGates, gateColliders, edgeDistance, type GatePlan, type GateStyle } from './plan';
export type { GateLook } from './look';

export interface Gate {
  plan: GatePlan; style: GateStyle; air: boolean; look: GateLook;
  /** threshold (road) or middle of the opening (air), world space */ mouth: THREE.Vector3; /** unit vector of the way out */ out: THREE.Vector3;
  /** the colour pests wear in there and how far in one can see */ dark: THREE.Color; depth: number;
  /** places dust falls from, world space */ crumbs: THREE.Vector3[]; /** foot (roads) or hanging point (air) of the sign, null = none */ sign: THREE.Vector3 | null;
  debris: NonNullable<Raised['debris']>;
  /** 0 shut … 1 thrown open; nothing happens to gates without doors */ open(k: number, t?: number): void; readonly hasDoor: boolean;
  /** light at the far end, 0 off … 1.6 blazing; colour defaults to look.glow */ glow(k: number, color?: THREE.Color): void;
  /** who looks out: how many pairs 0..3 (the fraction is one pair opening), how far they have come 0..1, size in units, shape 0 round 1 cross 2 cluster 3 beads */ eyes(n: number, near: number, size: number, shape: number, color: THREE.Color): void;
}
export interface GateSet { group: THREE.Group; gates: Gate[]; tris: number; update(dt: number, t: number, night: number): void; dispose(): void }
export interface GateOpts { /** for every gate */ all?: Partial<GateLook>; /** per gate: roads first, then air routes */ looks?: (Partial<GateLook> | undefined)[]; /** ground the stones stand on; default def.height */ ground?: (x: number, z: number) => number; /** level art has its own model for these: only dark, eyes and sign are made */ own?: number[]; /** where the audience sits, radians (0 = +Z); signposts look there. Default the level's camera */ face?: number; /** moss and turf in the diorama's own two greens, light and deep */ greens?: Greens }

/** Everything that would hang over the edge of the slab is cut flush with it: just inside the skin of its side, so nothing shows through below ground, with a face that looks outward. */
function trim(group: THREE.Group, b: Bounds, gap = 0.2): void {
  const e = 0.02, v = new THREE.Vector3(), n = new THREE.Vector3(); group.updateMatrixWorld(true); group.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh) return; const p = m.geometry.getAttribute('position') as THREE.BufferAttribute, nr = m.geometry.getAttribute('normal') as THREE.BufferAttribute | undefined, inv = m.matrixWorld.clone().invert(); let any = false;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); const d0 = edgeDistance(b, v.x, v.z); let d = d0; if (d <= -gap) continue;
      for (let k = 0; k < 3 && d > -gap; k++) { n.set((edgeDistance(b, v.x + e, v.z) - edgeDistance(b, v.x - e, v.z)) / (2 * e), 0, (edgeDistance(b, v.x, v.z + e) - edgeDistance(b, v.x, v.z - e)) / (2 * e)); v.addScaledVector(n, -(d + gap)); d = edgeDistance(b, v.x, v.z); }
      v.applyMatrix4(inv); p.setXYZ(i, v.x, v.y, v.z); any = true; if (nr && d0 > 0.05) { n.normalize().transformDirection(inv); nr.setXYZ(i, n.x, n.y, n.z); }
    }
    if (any) { p.needsUpdate = true; if (nr) nr.needsUpdate = true; m.geometry.computeBoundingSphere(); m.geometry.computeBoundingBox(); }
  });
}

type Slab = Pick<LevelDef, 'id' | 'paths' | 'airPaths' | 'height' | 'bounds'> & Partial<Pick<LevelDef, 'camera'>>;
export function raiseGates(engine: Engine | null, id: LevelId, plans: readonly GatePlan[], bounds: Bounds | null, height: (x: number, z: number) => number, o: GateOpts = {}): GateSet {
  const group = new THREE.Group(); group.name = 'gates'; const b = new Batch({ seed: `gates-${id}`, ground: height }); const gates: Gate[] = [], pos: number[] = [], dat: number[] = [], idx: number[] = [], seats: ConstructorParameters<typeof Inside>[3] = []; let inside: Inside; const hinges: { gate: number; name: string; set: (o: THREE.Group, k: number, t: number) => void }[] = [];
  for (const p of plans) {
    const look = lookOf(id, { seed: p.i + 1, ...o.all, ...o.looks?.[p.i] }), m = new THREE.Matrix4().makeRotationY(p.heading).setPosition(p.x, p.y, p.z), out = new THREE.Vector3(Math.sin(p.heading), 0, Math.cos(p.heading)), v = new THREE.Vector3(); const rng = new Rng(`${id}:${p.style}:${look.seed}`); const own = o.own?.includes(p.i);
    const T = own ? new Batch({ seed: 1, ground: null }) : b, stand = p.y - p.ground; const r: Raise = {
      b: T, w: p.w, h: p.h, depth: Math.max(0.9, p.depth), look, rng, stand, ground: (x, z) => { v.set(x, 0, z).applyMatrix4(m); return height(v.x, v.z) - p.y; },
      hole: (kind: MouthKind, q = {}): Outline => { const l = outline(kind, q.w ?? p.w, q.h ?? p.h, { ...q, rng }); return p.air ? l.map(([x, y]) => [x, y - p.h / 2]) : l; },
      door: (at: V3, rot, fn, set) => { if (own) return; const name = `gate${p.i}-${hinges.length}`; T.node(name, at, rot, fn); hinges.push({ gate: p.i, name, set }); },
    };
    const make = (p.air ? AIR[p.style] ?? AIR.hollow : GROUND[p.style] ?? GROUND.tunnel)!; let got!: Raised; T.within(m, () => { got = make(r); }); if (look.tube) got.tube = { ...got.tube, ...look.tube };
    darkTube(got.tube, p.i, m, pos, dat, idx); const D = -got.tube.z1, world = (q: V3): THREE.Vector3 => new THREE.Vector3(...q).applyMatrix4(m);
    // three pairs of eyes at most: middle, left and lower, right and higher
    const spots: V3[] = p.air ? [[0, 0.02, 0], [-p.w * 0.2, -p.h * 0.2, -0.2], [p.w * 0.2, p.h * 0.18, -0.35]] : [[0.05, p.h * 0.36, 0], [-p.w * 0.25, p.h * 0.24, -0.25], [p.w * 0.24, p.h * 0.6, -0.45]]; const roof = look.stand === 'roof', back = roof ? 0.5 : Math.min(D - 0.25, 1.35);
    spots.forEach((q, k) => seats.push({ gate: p.i, at: world([q[0], q[1] + (roof ? 0.1 : 0), -back + q[2] * (roof ? 0.1 : 0.6)]), out: out.clone().multiplyScalar(back - (roof ? 0.15 : 0.35)), seed: p.i * 3.1 + k * 1.7 + 0.3, rank: k }));
    const sg = look.sign ? world([got.sign[0] * (p.air ? 1 : look.sign) + (look.signAt?.[0] ?? 0), got.sign[1] + (look.signAt?.[1] ?? 0), got.sign[2] + (look.signAt?.[2] ?? 0)]) : null; if (sg && !p.air) sg.y = height(sg.x, sg.z) + (look.signAt?.[1] ?? 0);
    // a narrow stone with a sign in it: it stands there by itself, and a notice hung on it still finds its hook at 1.72
    if (sg && !p.air) b.at([sg.x, sg.y, sg.z], o.face ?? 0, () => { b.add(extrude([[-0.27, -0.35], [0.28, -0.35], [0.25, 0.7], [0.20, 1.42], [0.03, 1.80], [-0.13, 1.66], [-0.23, 1.10]], 0.24, { bevel: 0.05 }), 'stone', { at: [0, 0, -0.16], color: look.stone }); b.add(extrude([[0, -0.20], [0.045, -0.045], [0.14, 0], [0.045, 0.045], [0, 0.20], [-0.045, 0.045], [-0.14, 0], [-0.045, -0.045]], 0.05, { bevel: 0.008 }), 'wood.paint', { at: [0, 1.22, -0.03], color: look.accent }); b.add(box(0.30, 0.06, 0.05, { bevel: 0.01 }), 'wood.paint', { at: [0.01, 0.82, -0.03], color: look.accent }); });
    const dark = new THREE.Color(look.dark).multiplyScalar(0.55), i = p.i; let opened = -1;
    const glowC = new THREE.Color(look.glow);
    gates.push({
      plan: p, style: p.style, air: p.air, look, mouth: new THREE.Vector3(p.x, p.y, p.z), out, dark, depth: Math.max(0.5, Math.min(D - 0.15, 2.4)), crumbs: got.crumbs.map(world), sign: sg, debris: got.debris ?? 'dust',
      get hasDoor() { return hinges.some((q) => q.gate === i); },
      open(k, t = 0) { if (k === opened && k === 0) return; opened = k; for (const d of doorOf[i] ?? []) d.set(d.o, k, t); },
      glow(k, c) { const u = inside.u.uGlow.value[i], q = c ?? glowC; u.set(q.r, q.g, q.b, k); },
      eyes(n, near, size, shape, c) { inside.look.value[i].set(n, near, size, shape); inside.tint.value[i].set(c.r, c.g, c.b, 1); inside.eyes.visible = inside.look.value.some((q) => q.x > 0.02); },
    });
  }
  const built: Built = b.build(), doorOf: Record<number, { o: THREE.Group; set: (o: THREE.Group, k: number, t: number) => void }[]> = {}; for (const q of hinges) { const n = built.nodes[q.name]; if (n) (doorOf[q.gate] ??= []).push({ o: n, set: q.set }); }
  if (bounds) { const own = new THREE.Group(); for (const c of [...built.group.children]) if (!hinges.some((q) => q.name === c.name)) own.add(c); trim(own, bounds); built.group.add(...own.children); }
  const paint = o.greens ? paintGreens(built.group, o.greens) : [];
  inside = new Inside(pos, dat, idx, seats); for (const g of gates) { const l = g.look, i = g.plan.i, c = new THREE.Color(); c.set(l.tone); inside.u.uTone.value[i].set(c.r, c.g, c.b, Math.max(0.8, g.depth * 0.8)); inside.u.uDeep.value[i].set(g.dark.r, g.dark.g, g.dark.b, Math.max(0.8, g.depth + 0.2)); g.open(0); }
  if (bounds) { const e = inside.mesh; const holder = new THREE.Group(); holder.add(e); trim(holder, bounds); holder.remove(e); }
  group.add(built.group, inside.mesh, inside.eyes); const lights: LogicalLight[] = engine ? built.install(engine) : [];
  return { group, gates, tris: built.tris + idx.length / 3, update(dt, t, night) { built.update(dt, t, night); }, dispose() { group.removeFromParent(); built.dispose(); inside.dispose(); for (const m of paint) m.dispose(); for (const l of lights) engine?.lights.remove(l); } };
}
/** All gates of a diorama, where def.ts puts them. */
export const placeGates = (engine: Engine, def: Slab, o: GateOpts = {}): GateSet => raiseGates(engine, def.id, planGates(def), def.bounds, o.ground ?? def.height, { face: ((def.camera?.yaw ?? 0) * Math.PI) / 180, ...o });
/** The gates of a finished diorama; puts up the usual kind where its art made none. They belong to the art from then on. */
export function gatesOf(engine: Engine, def: LevelDef, art: LevelArt): GateSet { if (!art.gates) { art.gates = placeGates(engine, def); art.group.add(art.gates.group); } return art.gates; }
/** One gate on its own, mouth at the origin, way out +Z: for labs, menus, and level art that wants one more opening for show. */
export function buildGate(style: GateStyle, o: { w?: number; h?: number; depth?: number; palette?: Partial<GateLook>; seed?: number; level?: LevelId; y?: number; engine?: Engine } = {}): GateSet & { gate: Gate; mouth: THREE.Vector3; inner: THREE.Object3D } {
  const air = (AIR_STYLES as readonly string[]).includes(style), plan: GatePlan = { i: 0, air, path: 0, style, s: 3, w: o.w ?? (air ? 1.5 : 2.9), h: o.h ?? (air ? 1.5 : 2.3), x: 0, z: 0, y: air ? o.y ?? 2.3 : 0, heading: 0, ground: 0, depth: o.depth ?? 3 };
  const s = raiseGates(o.engine ?? null, o.level ?? 'testbed', [plan], null, () => 0, { all: { ...o.palette, seed: o.seed ?? 1 } }); return { ...s, gate: s.gates[0], mouth: s.gates[0].mouth, inner: s.group.children[1] };
}
