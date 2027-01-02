import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BLAZE, blaze } from '@/kit/island/hang';
import { CRYSTAL_HUES, ROCK_LOOKS, composeIsland } from '@/kit/island';
import { PASSES, Passer, type PasserKind } from '@/kit/island/passer';
import { planGates } from '@/kit/gates';
import { LEVEL_ORDER, loadDef } from '@/levels';
import { Hearth, SPOTS } from '@/view/hearth';
import { Veins, layVeins } from '@/view/hearth/veins';

describe('the island kit', () => {
  it('has the hues and stones of world.md 3.2', () => { expect(CRYSTAL_HUES).toHaveProperty('rose'); expect(CRYSTAL_HUES).toHaveProperty('gold'); expect(ROCK_LOOKS).toHaveProperty('coral'); expect(ROCK_LOOKS).toHaveProperty('marble'); });
  it('composes an island without a single broken number, the lite one much lighter', async () => {
    const def = await loadDef('cove'); const size = (lite: boolean): number => { const { kit } = composeIsland(def, {}, lite); const p = (kit.paint as unknown as { pos: number[] }).pos, c = (kit.crystals as unknown as { pos: number[] }).pos; for (const a of [p, c]) { expect(a.length).toBeGreaterThan(100); expect(a.every(Number.isFinite)).toBe(true); } return p.length + c.length; }; expect(size(true)).toBeLessThan(size(false) * 0.8);
  });
  it('one light for all: blaze', () => { blaze(1, 0.5); expect(BLAZE.value.toArray()).toEqual([1, 0.5]); blaze(0); expect(BLAZE.value.toArray()).toEqual([0, 0]); });
  it.each([...new Set(Object.values(PASSES))] as PasserKind[])('the %s that passes by is light and whole', (kind) => {
    const p = new Passer(kind, 30, 26), a = p.mesh.geometry.getAttribute('position').array as Float32Array, n = p.mesh.geometry.getAttribute('normal').array as Float32Array; expect(p.tris).toBeLessThanOrEqual(900); expect(a.every(Number.isFinite) && n.every(Number.isFinite)).toBe(true);
    const w = (p.mesh.material as THREE.ShaderMaterial).uniforms.uWay.value as THREE.Vector4; expect(w.z + w.w, 'it never comes nearer than six units to the edge').toBeLessThan(-32); p.dispose();
  });
});

describe('the light that runs out at the end', () => {
  it.each(LEVEL_ORDER.map((id) => [id]))('%s: along every road to its gate and out to the rim, never across deep water', async (id) => {
    const def = await loadDef(id), v = layVeins(def, 10), roads = v.filter((x) => x.gate >= 0); expect(roads.length).toBe(def.paths.length); expect(v.length - roads.length, 'side veins').toBeGreaterThanOrEqual(5); expect(SPOTS[id]).toBeDefined();
    for (const x of v) { expect(x.pts.length).toBe(x.s.length); for (let i = 1; i < x.s.length; i++) expect(x.s[i]).toBeGreaterThanOrEqual(x.s[i - 1]); }
    for (const x of v) if (x.gate < 0 && def.waterY !== null) for (const [a, b] of x.pts) expect(def.height(a, b)).toBeGreaterThan(def.waterY - 0.26);
    const plans = planGates(def), gates = plans.map((plan) => ({ plan, air: plan.air, mouth: new THREE.Vector3(plan.x, plan.y, plan.z) })), m = new Veins(def, gates as never, new THREE.Vector3(...Hearth.spot(def)), 10);
    expect(m.tris).toBeLessThanOrEqual(6000); expect((m.mesh.geometry.getAttribute('position').array as Float32Array).every(Number.isFinite)).toBe(true); expect(m.gateAt.length).toBe(plans.length); for (const s of m.gateAt) { expect(s).toBeGreaterThan(5); expect(s).toBeLessThanOrEqual(m.length + 0.01); } expect(m.mesh.visible).toBe(false); m.dispose();
  });
});
