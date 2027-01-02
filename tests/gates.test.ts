/** Every diorama's gates: where they stand, what they block, and that nobody on the cove is touched before the audience has seen them. docs/LEVELS.md, "Gates". */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { LEVEL_ORDER, loadDef } from '@/levels';
import { Path } from '@/sim/path';
import { ENEMY_IDS, type EnemyId } from '@/sim/types';
import { AIR_STYLES, GROUND_STYLES, edgeDistance, gateColliders, planGates } from '@/kit/gates/plan';
import { Batch } from '@/kit/batch';
import { GROUND } from '@/kit/gates/ground';
import { AIR } from '@/kit/gates/air';
import { lookOf } from '@/kit/gates/look';
import { outline } from '@/kit/gates/shapes';
import { Rng } from '@/core/rng';
import { doorDue, frontOf, gateSize, setGateMouths, type GateMouth } from '@/view/gates-emerge';
import { GROW, Room, cardBox, clearings, type Growth } from '@/view/gates-notice';
import { NOTICE_DOWN, NOTICE_LEAN, noticeWidth } from '@/ui/notice';
import type { GateSet } from '@/kit/gates';
import { ENEMIES } from '@/content/enemies';
import type { Collider, LevelDef } from '@/levels/types';
import { Rig } from './sim-util';

const ART = import.meta.glob('../src/levels/*/gates.ts');
const hits = (c: Collider, x: number, z: number, pad = 0): boolean => { const dx = x - c.c[0], dz = z - c.c[1]; if ('r' in c) return Math.hypot(dx, dz) < c.r + pad; const s = Math.sin(c.rot), k = Math.cos(c.rot); return Math.abs(dx * k - dz * s) < c.h[0] + pad && Math.abs(dx * s + dz * k) < c.h[1] + pad; };

/** What stands in the dark of a gate: rays down the middle 60 % of it, following taper and bend. Faces turned away do not count: they are not drawn. */
function inTheDark(style: string, air: boolean, w: number, depth: number): string[] {
  const h = air ? w * 0.9 : 2.3, b = new Batch({ seed: 'dark', ground: null }), rng = new Rng(style), got = (air ? AIR : GROUND)[style as never] as (typeof GROUND)['tunnel'];
  const t = got!({ b, w, h, depth, look: lookOf('oasis', {}), rng, stand: air ? 2.3 : 0, ground: () => 0, hole: (k, q = {}) => { const l = outline(k, q.w ?? w, q.h ?? h, { ...q, rng }); return air ? l.map(([x, y]) => [x, y - h / 2]) : l; }, door: () => {} }).tube;
  const built = b.build(), tris: THREE.Vector3[] = [], both: boolean[] = [], hit = new THREE.Vector3(), fl = t.floor ?? 0.03, ys = t.hole.map((p) => p[1]), xs = t.hole.map((p) => p[0]), top = Math.max(...ys), cy = fl + (top - fl) * 0.48, hw = Math.max(...xs), out: string[] = []; built.group.updateMatrixWorld(true);
  built.group.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const p = m.geometry.getAttribute('position'), ix = m.geometry.index!; for (let i = 0; i < ix.count; i += 3) { const q = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(p, ix.getX(i + k)).applyMatrix4(m.matrixWorld)); if (q.some((v) => v.z < t.z0) && q.some((v) => v.z > t.z1)) { tris.push(...q); both.push((m.material as THREE.Material).side === THREE.DoubleSide); } } });
  const at = (u: number, v: number, k: number): THREE.Vector3 => { const s = (1 + ((t.taper ?? 0.85) - 1) * k) * 0.6; return new THREE.Vector3(u * hw * s + (t.bend?.[0] ?? 0) * k * k, cy + v * (top - cy) * s + (t.bend?.[1] ?? 0) * k * k, t.z0 + (t.z1 - t.z0) * k); };
  for (let i = 0; i < 24; i++) { const a = i * 2.4, q = Math.sqrt((i + 0.5) / 24), u = Math.cos(a) * q, v = Math.sin(a) * q; for (let j = 0; j < 4; j++) { const from = at(u, v, 0.04 + j * 0.23), to = at(u, v, 0.04 + (j + 1) * 0.23), ray = new THREE.Ray(from, to.clone().sub(from).normalize()), far = from.distanceTo(to); for (let k = 0; k < tris.length; k += 3) if (ray.intersectTriangle(tris[k], tris[k + 1], tris[k + 2], !both[k / 3], hit) && hit.distanceTo(from) <= far) { out.push(hit.toArray().map((c) => c.toFixed(2)).join(' ')); break; } } }
  built.dispose(); return out;
}

describe('gates', { timeout: 120000 }, () => {
  it('a star balloon comes folded out of a low opening and is itself three units on', () => {
    const mouth = (h: number): GateMouth => ({ x: 0, y: 2, z: 0, heading: 0, w: 1.6, h, s: 3, air: true, dark: new THREE.Color(), depth: 3 }); setGateMouths([mouth(1.3), mouth(2.4)], 0);
    expect(gateSize('balloon', 1, 2)).toBeCloseTo(0.55); expect(gateSize('balloon', 1, 6.1)).toBe(1); expect(gateSize('balloon', 2, 2), 'room enough').toBe(1); expect(gateSize('wyvern', 1, 2)).toBe(1); expect(gateSize('balloon', 0, 2)).toBe(1);
  });
  it('throws the doors open before anybody walks through the planks', async () => {
    /* seconds from the doors flying open until the front of the body is in the doorway; the sim announces as in sim/gates.ts */
    const ahead = (id: EnemyId, mouth: number, scale: number, due: typeof doorDue): number => { const d = ENEMIES[id], v = Math.max(d.speed, Math.min(2.2, d.speed * 1.6)), inside = (mouth + d.radius) / v, lead = Math.min(3, inside), front = frontOf(d.radius, scale); for (let t = 0; t < 9; t += 1 / 60) { const gap = mouth - v * t - front; if (due(t - (inside - lead), lead, gap, v, false)) return gap / v; } return -9; };
    const old: typeof doorDue = (since, dur) => since >= dur - 0.25; let through = 0;
    const mouths = new Set<number>(); for (const id of LEVEL_ORDER) for (const p of planGates(await loadDef(id))) if (!p.air) mouths.add(Math.round(p.s * 10) / 10);
    for (const id of ENEMY_IDS) if (!ENEMIES[id].boss && ENEMIES[id].alt === 0) for (const mouth of mouths) for (const scale of [1, 1.3]) { if (ahead(id, mouth, scale, old) < 0.05) through++; expect(ahead(id, mouth, scale, doorDue), `${id} ${mouth} ${scale}`).toBeGreaterThan(0.15); }
    expect(through, 'the clock alone is too late').toBeGreaterThan(20); expect(doorDue(0.5, 3, 0, 1, true), 'a boss hammers first').toBe(false); expect(doorDue(2, 3, 0, 1, true)).toBe(true); expect(doorDue(0.1, 3, Infinity, 1, false)).toBe(false);
  });
  it.each(LEVEL_ORDER.map((id) => [id]))('%s: every road and air route begins in a gate on the slab, clear of roads, plots and heroes', async (id) => {
    const def: LevelDef = await loadDef(id), plans = planGates(def), walls = gateColliders(plans); expect(plans.length).toBe(def.paths.length + def.airPaths.length); expect(plans.length).toBeLessThanOrEqual(10);
    for (const p of [...def.paths, ...def.airPaths]) expect(p.gate, id).toBeTruthy();
    for (const g of plans) {
      expect([...GROUND_STYLES, ...AIR_STYLES] as string[]).toContain(g.style); expect(edgeDistance(def.bounds, g.x, g.z), `${g.style} ${g.i}`).toBeLessThan(0); expect(g.s).toBeGreaterThanOrEqual(2.5); expect(Number.isFinite(g.y + g.heading)).toBe(true);
    }
    // the road is free from the doorway on, and no gate stands on another road
    def.paths.forEach((p, i) => { const q = new Path(p.pts, p.width, i); for (let s = plans[i].s; s < q.length; s += 0.5) { const a = q.at(s); for (const w of walls) expect(hits(w, a.x, a.z), `road ${i} at ${s.toFixed(1)}`).toBe(false); } });
    for (const w of walls) { expect(hits(w, def.spawn.x, def.spawn.z, 0.5)).toBe(false); def.plots.forEach((p, i) => expect(hits(w, p.x, p.z, 1), `plot ${i}`).toBe(false)); }
  });
  it.each([...GROUND_STYLES.map((s) => [s, false] as const), ...AIR_STYLES.map((s) => [s, true] as const)])('%s: nothing stands in its dark', (style, air) => {
    for (const depth of [1.5, 3, 4.5]) for (const w of air ? [1.4, 2.3] : [2.6, 3.4]) expect(inTheDark(style, air, w, depth), `${w} wide, ${depth} deep`).toEqual([]);
  });
  it.each(LEVEL_ORDER.map((id) => [id]))('%s: a notice that is drawn larger covers no more of openings and roads than before', async (id) => {
    const def = await loadDef(id), set = ((await ART[`../src/levels/${id}/gates.ts`]()) as { gates(e: never, d: LevelDef): GateSet }).gates(null as never, def), c = clearings(def, set.gates.map((g) => g.plan)); let room = 0, n = 0;
    for (const g of set.gates) if (g.sign) {
      const nail: [number, number, number] = [g.sign.x, g.sign.y + (g.air ? 0 : 1.72), g.sign.z], r = new Room(nail, 0, def.camera.pitch, c), a = (def.camera.pitch * Math.PI) / 180;
      // the same as the audience sees it, worked out the long way: onto the plane of the picture
      const flat = (p: readonly number[]): [number, number] => [p[0], p[1] * Math.cos(a) - p[2] * Math.sin(a)], spot = c.keep.map(flat), on = (k: number, q: Growth, w: number): number => { const b = cardBox(w, q, k), P = [[b[0], b[1]], [b[2], b[3]]].map(([x, y]) => flat([nail[0] + x, nail[1] - y * NOTICE_DOWN, nail[2] + y * NOTICE_LEAN + 0.12])); return spot.filter(([x, y]) => x > P[0][0] && x < P[1][0] && y < P[0][1] && y > P[1][1]).length; };
      for (const m of [1, 2, 3]) { const w = noticeWidth(m), q = r.grow(w); expect(q.k).toBeGreaterThanOrEqual(1); expect(q.k).toBeLessThanOrEqual(GROW); for (let k = 1.05; k <= q.k + 1e-6; k += 0.05) expect(on(k, q, w), `${g.style} ${g.plan.i}, ${m} on it, at ${k.toFixed(2)}`).toBeLessThanOrEqual(on(1, q, w)); if (m < 3) { room += q.k; n++; } }
    }
    if (n) expect(room / n, 'most of them find room').toBeGreaterThan(1.4); set.dispose();
  });
  it('on the cove nobody is hurt before all of it stands in the light, wherever heroes and towers wait', async () => {
    const def = await loadDef('cove'), plans = planGates(def), seen = new Map<string, number>();
    for (const wave of [2, 5, 8]) {
      const r = new Rig(def, { seed: 3 + wave }, false); r.cmd({ t: 'cheat', what: 'wave', v: wave }); def.plots.forEach((p, i) => { if (p.kind !== 'path') r.tower(i, i % 2 ? 'lens' : 'watch', 3); }); const h = r.s.heroes[0], g0 = plans[0]; h.x = h.px = g0.x + 2; h.z = h.pz = g0.z + 3; r.cmd({ t: 'cheat', what: 'start' });
      r.run(45, () => { for (const m of r.sim.w.mobs) { const k = `${wave}:${m.e.id}`; if (seen.has(k) || m.e.hp >= m.e.maxHp) continue; const g = plans[m.air ? def.paths.length + m.path.id : m.path.id]; seen.set(k, m.e.s - g.s - ENEMIES[m.e.type].radius); } });
    }
    expect(seen.size).toBeGreaterThan(15); for (const [k, d] of seen) expect(d, k).toBeGreaterThan(1.1);
  });
});
