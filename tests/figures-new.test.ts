/** The four who came last and the two animals: what their bodies may cost, and everything the five of Naal, Tora, Embla, Ylva and Ravn can do, run headlessly through the real rules and every system that draws. Canvas painting is stubbed. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { HeroId } from '@/sim/types';

beforeAll(() => {
  const px = { data: new Uint8ClampedArray(4 * 1024 * 1024), width: 1024, height: 1024 }, grad = { addColorStop() {} };
  const ctx = new Proxy({}, { get: (_t, k) => (k === 'measureText' ? () => ({ width: 10, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }) : k === 'getImageData' || k === 'createImageData' ? () => px : typeof k === 'string' && k.startsWith('create') ? () => grad : () => undefined), set: () => true });
  (globalThis as unknown as { Path2D: unknown }).Path2D ??= class { moveTo(): void { /* nothing is drawn */ } lineTo(): void { /* nor here */ } closePath(): void { /* nor here */ } };
  (globalThis as unknown as { document: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }), fonts: { load: async () => [], ready: Promise.resolve() } };
});

describe('bodies', () => {
  it('keeps the four within 9000 triangles bare, 11000 with every blessing, 2600 from far away', async () => {
    const { makeHero } = await import('@/view/heroes'), { heroes, HeroFigure } = await import('@/view/figures');
    for (const h of ['tora', 'embla', 'ylva', 'ravn'] as const) { const f = makeHero(h, '#c23a26'), g = new HeroFigure(heroes[h], '#c23a26'), n = (q: { index: { count: number } | null }): number => q.index!.count / 3; console.log(h, n(g.geometry), 'charms', n(f.geometry), 'low', n(f.low!)); expect(n(g.geometry), h).toBeLessThanOrEqual(9000); expect(n(f.geometry), h + ' with blessings').toBeLessThanOrEqual(11000); expect(n(f.low!), h + ' low').toBeLessThanOrEqual(2600); f.dispose(); g.dispose(); }
  }, 60000);
  it('draws every Glo in one call, every Grim of a colour in one, and both are small', async () => {
    const { GloFlock } = await import('@/view/companions/glo'), { Wolves } = await import('@/view/companions/grim'), G = new GloFlock(), W = new Wolves(1, {}), low = W.low.geometry.index!.count / 3; console.log('glo', G.tris, 'grim', low); expect(G.tris[0]).toBeLessThanOrEqual(2600); expect(low).toBeLessThanOrEqual(2600); G.dispose(); W.dispose();
  }, 60000);
});

describe('what the five do', () => {
  it('their small bodies are as small as they say', async () => {
    const { LOOKS } = await import('@/view/fx/looks'), { ShapeBuilder } = await import('@/view/fx/solids'); for (const h of ['naal', 'tora', 'embla', 'ylva', 'ravn'] as const) { expect(Object.keys(LOOKS[h].cells ?? {}).length, h).toBeLessThanOrEqual(2); for (const [n, d] of Object.entries(LOOKS[h].solids ?? {})) { const b = new ShapeBuilder(); d.make(b); expect(b.tris, n).toBeGreaterThan(0); expect(b.tris, n).toBeLessThanOrEqual(d.tris); expect(b.v.every(Number.isFinite), n).toBe(true); } }
  });
  /** a real run with two of the same trade, mine and a friend's, thirty monsters round a spot on the road and eight in the air */
  const stage = async (hero: HeroId, talents: string[] = []) => {
    const THREE = await import('three'), { Vfx } = await import('@/view/vfx'), { createProjectiles } = await import('@/view/projectiles'), { createZones } = await import('@/view/zones'), { createHeroes } = await import('@/view/heroes'), { createSoldiers } = await import('@/view/soldiers'), { createPets } = await import('@/view/pets'), { Sim } = await import('@/sim/sim'), { player } = await import('@/sim/setup'), { def } = await import('@/levels/testbed/def'), { makeTower } = await import('@/sim/towers');
    const sim = new Sim({ levelId: 'testbed', mode: 'campaign', difficulty: 'proper', seed: 7, mutators: [], players: [0, 1].map((i) => player({ playerId: `p${i}`, name: 'P' + i, hero, color: i, talents })) }, def); [0, 1].forEach((i) => { makeTower(sim.w, i, 'watch', 50, 0, 0, 2); });
    const engine = { scene: new THREE.Scene(), quality: { particles: 1, name: 'high' }, atmo: { bounce: '#8a7a5a', exposure: 1 }, air: { bounce: '#8a7a5a', exposure: 1 }, camera: new THREE.PerspectiveCamera(30, 16 / 9, 1, 300), day: 0.3, night: 0, time: 0, focus: new THREE.Vector3(), lights: { flash() {}, add: (o: object) => ({ pos: new THREE.Vector3(), ...o }), remove() {} }, preRender: new Set() }; engine.camera.position.set(-12, 30, 28); engine.camera.lookAt(-12, 0, 2); engine.camera.updateMatrixWorld();
    const c = { engine, def, art: { group: new THREE.Group(), atmosphere: [] }, y: def.height, state: sim.state, alpha: 1, now: 0, dt: 1 / 30, localSlots: [0], vfx: new Vfx() } as unknown as import('@/view/types').ViewCtx, sys = [createHeroes, createSoldiers, createProjectiles, createZones, createPets].map((f) => f(c)); sys.push(c.vfx); const fx = c.vfx.fx!, most: Record<string, number> = {}, bad: string[] = [], drawn = { light: 0, ribbon: 0, sprite: 0, decal: 0 } as Record<string, number>;
    const look = (o: object, k: string, name: string): void => { const q = o as Record<string, (...a: unknown[]) => unknown>, f = q[k].bind(o); q[k] = (...a) => { drawn[name]++; for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) bad.push(`${name}: ${new Error().stack!.split('\n')[2].trim()}`); return f(...a); }; }; look(fx.light, 'push', 'light'); look(fx.rich, 'push', 'light'); look(fx.decals, 'push', 'decal'); look(fx.ribbons, 'pt', 'ribbon'); look(fx.sprites, 'emit', 'sprite');
    const empty = { mx: 0, mz: 0, atk: 0, aim: 0 } as unknown as Parameters<typeof sim.step>[0][number], step = (cmds: import('@/sim/sim').SlotCommand[] = [], input = empty): void => { const ev = sim.step([input, input], cmds); c.state = sim.state; (c as { now: number }).now = sim.state.time; for (const e of ev) for (const q of sys) q.onEvent?.(e, c); for (const q of sys) q.update(c); for (const [n, v] of [['light', fx.light.mesh.count / fx.light.cap], ['rich', fx.rich.mesh.count / fx.rich.cap], ['decal', (fx.decals.mesh.geometry as import('three').InstancedBufferGeometry).instanceCount / 224], ['ribbon', fx.ribbons.mesh.geometry.drawRange.count / 15600]] as const) most[n] = Math.max(most[n] ?? 0, v); };
    const crowd = (hp = 40): { x: number; z: number } => {
      const w = sim.w, s = sim.state, p = w.paths[0], s0 = p.nearest(-12, 2).s, at = { s: s0, ...p.at(s0) }, K = ['silverfish', 'beetle', 'dustbunny', 'ant', 'pillbug'] as const; for (const m of w.mobs) m.dead = true; s.phase = 'wave'; s.lampHp = s.lampMaxHp = 1e6; s.wave = 1;
      s.heroes.forEach((h, i) => { h.x = h.px = at.x + 4 + i; h.z = h.pz = at.z + i; h.dir = h.pdir = h.aim = -Math.PI / 2; h.state = 'alive'; });
      for (let i = 0; i < 30; i++) { const m = w.spawn(K[i % 5], 0, at.s + (i - 15) * 0.35, { hp, out: true }); m.burn = 3; m.burnN = 1; m.burnT = w.time + 5; m.burnBy = 0; } for (let i = 0; i < 8; i++) { const m = w.spawn('moth', 0, 20, { hp, out: true }); m.air = true; m.e.x = m.e.px = at.x + Math.sin(i) * 2; m.e.z = m.e.pz = at.z + Math.cos(i) * 2; } return at;
    };
    return { fx, most, bad, sim, drawn, step, crowd, done: () => { for (const q of [...sys].reverse()) q.dispose?.(); }, cast(slot: 'a' | 'b' | 'c' | 'r', form: 0 | 1 | 2, secs: number, each?: (t: number) => void) {
      const at = crowd(), s = sim.state; s.heroes.forEach((h, i) => { h.aR = h.bR = h.cR = h.rR = 4; h[`${slot}F`] = form; h.aCd = h.bCd = h.cCd = 0; h.aN = h.bN = h.cN = 1; h.rCharge = sim.w.heroes[i].m.rMax; h.again = 0; }); step();
      const t = s.towers[0], tie = hero === 'naal' && slot === 'c', to = tie ? t : at; if (tie) s.heroes.forEach((h, i) => { h.x = h.px = t.x + 3 + i; h.z = h.pz = t.z + 2; }); step([0, 1].map((i) => ({ slot: i, cmd: { t: 'cast', slot, x: to.x, z: to.z, id: 0 } }))); let twice = false; for (let k = 0; k < secs * 30; k++) { const again = !twice && k > 20 && s.heroes[0].again > 0; if (again) twice = true; step(again ? [0, 1].map((i) => ({ slot: i, cmd: { t: 'cast', slot, x: at.x + 1, z: at.z } })) : []); each?.(k / 30); }
    } };
  };
  for (const hero of ['naal', 'tora', 'embla', 'ylva', 'ravn'] as const) it(`${hero}: every ability in every form, twice at once among forty monsters: real numbers, and room left`, async () => {
    const q = await stage(hero);
    for (const slot of ['a', 'b', 'c', 'r'] as const) for (const form of [0, 1, 2] as const) { const was = { ...q.drawn }; q.cast(slot, form, slot === 'r' ? (hero === 'embla' ? 12.6 : 5.6) : 3); expect(q.bad.slice(0, 3), slot + form).toEqual([]); for (const k of ['ribbon', 'sprite', 'decal']) expect(q.drawn[k] - was[k], `${slot}${form} draws (${k})`).toBeGreaterThan(20); }
    for (const k in q.most) expect(q.most[k], k).toBeLessThan(0.95); console.log(hero, JSON.stringify(q.most)); q.done(); let left = 0; (await import('three')).Object3D.prototype.traverse.call(q.fx.sprites.mesh.parent ?? q.fx.sprites.mesh, () => left++); expect(left).toBeLessThan(3);
  }, 120000);

  it('Glo is where the rules have it, and comes home; every other bite is the other way round', async () => {
    const q = await stage('embla'), { GLOS } = await import('@/view/companions/glo'), { PET } = await import('@/sim/pets'), h = (): import('@/sim/types').Hero => q.sim.state.heroes[0]; expect(GLOS.size).toBe(2); q.crowd(4000); let far = 0, out = 0, bites = 0, was = h().shotT;
    for (let i = 0; i < 240; i++) { q.step([], { mx: 0, mz: 0, pour: false, focus: 0 }); const g = GLOS.get(0)!.view; if (h().shotT !== was) { was = h().shotT; bites++; } if (h().petS === PET.attacks) { out++; if (i > 30) far = Math.max(far, Math.hypot(g.x - h().petX, g.z - h().petZ)); } } expect(out, 'it goes out by itself').toBeGreaterThan(60); expect(bites).toBeGreaterThan(5); expect(far, 'and is drawn near to where it bites').toBeLessThan(2.6);
    for (const m of q.sim.w.mobs) m.dead = true; for (let i = 0; i < 90; i++) q.step(); const g = GLOS.get(0)!.view; expect(h().petS).toBe(PET.home); expect(Math.hypot(g.x - h().x, g.z - h().z), 'at home it is with her').toBeLessThan(1.2); expect(q.bad).toEqual([]); q.done(); expect(GLOS.size).toBe(0);
  }, 60000);

  it('Grim keeps at heel when she runs, goes to his prey when she says so, and comes back', async () => {
    const q = await stage('ylva'), { GRIMS } = await import('@/view/companions/grim'), { PET } = await import('@/sim/pets'), h = (): import('@/sim/types').Hero => q.sim.state.heroes[0]; expect(GRIMS.size).toBe(2); for (const m of q.sim.w.mobs) m.dead = true; let worst = 0, near = 9;
    for (let i = 0; i < 120; i++) { q.step([], { mx: i < 60 ? 1 : -1, mz: 0, pour: false, focus: 0 }); const g = GRIMS.get(0)!.saddle, d = Math.hypot(g.x - h().x, g.z - h().z); if (i > 20) worst = Math.max(worst, d); near = Math.min(near, d); } expect(worst, 'never far').toBeLessThan(4.5); expect(near, 'never in her').toBeGreaterThan(0.4);
    let held = 0, gap = 0; q.cast('b', 0, 4, () => { const g = GRIMS.get(0)!; if (h().petS === PET.carries) { held++; if (held > 8) gap = Math.max(gap, Math.hypot(g.saddle.x - h().petX, g.saddle.z - h().petZ)); } }); expect(held, 'he has it').toBeGreaterThan(5); expect(gap).toBeLessThan(2.4); expect(q.bad).toEqual([]); q.done(); expect(GRIMS.size).toBe(0);
  }, 60000);
});
