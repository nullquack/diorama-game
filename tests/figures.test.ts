/** Budgets for the figures on the players' side, and the toy wreck physics. Canvas painting is stubbed: only geometry and bones are looked at. */
import { beforeAll, describe, expect, it } from 'vitest';

beforeAll(() => {
  const px = { data: new Uint8ClampedArray(4 * 512 * 512), width: 512, height: 512 }, grad = { addColorStop() {} };
  const ctx = new Proxy({}, { get: (_t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k === 'getImageData' || k === 'createImageData' ? () => px : typeof k === 'string' && k.startsWith('create') ? () => grad : () => undefined), set: () => true });
  (globalThis as unknown as { Path2D: unknown }).Path2D ??= class { moveTo(): void { /* nothing is drawn */ } lineTo(): void { /* nor here */ } closePath(): void { /* nor here */ } };
  (globalThis as unknown as { document: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
});

describe('figures', () => {
  it('keeps heroes in a run within 9000 triangles without charms, 11000 with all of them, and their silhouettes within 2600', async () => {
    const { makeHero } = await import('@/view/heroes'), { heroes, HeroFigure } = await import('@/view/figures');
    for (const h of ['linnea', 'saga', 'rune', 'tinn', 'flint', 'naal'] as const) { const f = makeHero(h, '#c23a26'), g = new HeroFigure(heroes[h], '#c23a26'); console.log(h, g.geometry.index!.count / 3, 'charms', f.geometry.index!.count / 3, 'low', f.low!.index!.count / 3); expect(g.geometry.index!.count / 3, h).toBeLessThanOrEqual(9000); expect(f.geometry.index!.count / 3, h + ' with charms').toBeLessThanOrEqual(11000); expect(f.low!.index!.count / 3, h + ' low').toBeLessThan(2600); }
  }, 60000);
  it('moves the same at 60 and at 165 pictures a second', async () => {
    const { heroes, HeroFigure } = await import('@/view/figures'), { Act } = await import('@/view/figures/act');
    for (const h of ['linnea', 'saga', 'rune', 'tinn', 'flint', 'naal'] as const) {
      const run = (hz: number): number[] => { const f = new HeroFigure(heroes[h], '#c23a26'), a = new Act(f); let t = 0; const go = (T: number, p: 'idle' | 'run'): void => { for (const e = t + T; t < e - 1e-6; t += 1 / hz) { a.step(1 / hz, p); f.object.position.z += a.i.dist; } }; go(0.5, 'idle'); go(1, 'run'); go(0.35, 'idle'); return f.rig.pos.flatMap((p) => [p.x, p.y, p.z]); };
      const a = run(60), b = run(165); let worst = 0; for (let i = 0; i < a.length; i++) worst = Math.max(worst, Math.abs(a[i] - b[i])); console.log(h, 'worst difference', worst.toFixed(4)); expect(worst, h).toBeLessThan(0.09);
    }
  }, 60000);
  it('keeps the arrow clear of the head through the whole draw, whatever way the hero aims, runs or looks', async () => {
    const { heroes, HeroFigure } = await import('@/view/figures'), { Act } = await import('@/view/figures/act'), THREE = await import('three'), R = 0.25, C = new THREE.Vector3(), q = new THREE.Vector3(), line = new THREE.Line3();
    for (const h of ['linnea', 'flint', 'naal'] as const) for (const pose of ['aim', 'runaim', 'steady', 'q'] as const) {
      let gap = 9, seen = 0, at = '';
      for (const turn of [-2.4, -1.2, 0, 0.8, 1.6, 2.6]) for (const from of [0, 1.6, 3.1, -1.6]) {
        const f = new HeroFigure(heroes[h], '#c23a26'), a = new Act(f), arrow = f.rig.index('arrow');
        for (let t = 0; t < 1.2; t += 1 / 60) { f.showFace(from, 0.30); a.step(1 / 60, pose, turn, 99); if (t < 0.1 || f.pose.ar < 0.3) continue; seen++;
          line.start.copy(f.rig.pos[arrow]); line.end.copy(f.arrowTip); line.closestPointToPoint(C.set(0, 0.25, 0).applyMatrix4(f.rig.world[f.bi.head]), true, q); const d = q.distanceTo(C) - R; if (d < gap) { gap = d; at = `turn ${turn} seen from ${from} t ${t.toFixed(2)}`; } }
        f.dispose();
      }
      if (h !== 'flint' || pose !== 'q') { expect(seen, `${h} ${pose} shows an arrow`).toBeGreaterThan(100); expect(gap, `${h} ${pose} ${at}`).toBeGreaterThan(0.02); }
    }
  }, 60000);
  it('soldiers fall into pieces that lie down on the ground and are gone within four seconds', async () => {
    const { Troop } = await import('@/view/figures/troops'); let s = 5; const rnd = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
    for (const k of ['tin', 'drummer', 'guard', 'nutcracker'] as const) {
      const t = new Troop(k), row = t.take(); expect(t.tris, k).toBeLessThan(k === 'nutcracker' ? 2300 : 2000);
      t.pose({ t: 1, phase: 0, mv: 0, guard: 1, atk: 9, seed: 0.4, born: 9 }); const w = t.shatter(0, -1, 1.1, rnd); let n = 0;
      while (t.settle(w, 1 / 60, () => 0)) { n++; expect(n, k).toBeLessThan(240); if (n === 120) for (const p of w.pieces) { expect(Math.abs(1 - 2 * (p.q.x ** 2 + p.q.z ** 2)), k).toBeLessThan(0.45); expect(p.p.length(), k).toBeLessThan(4); expect(p.p.y, k).toBeGreaterThan(-0.4); } }
      t.release(row); expect(t.mesh.count, k).toBe(0); expect(t.take()).toBe(row); expect(t.mesh.count, k).toBe(row + 1);
    }
  }, 60000);
});

describe('what the five do', () => {
  /** a real run on the testbed with one of them here and a friend with the same trade beside, thirty monsters round a spot on the road and eight in the air; everything that draws is there, only the engine is not */
  const stage = async (hero: import('@/sim/types').HeroId): Promise<{ cast(slot: 'a' | 'b' | 'c' | 'r', form: 0 | 1 | 2, secs: number, each?: () => void): Promise<void>; fx: import('@/view/fx/core').Core; most: Record<string, number>; bad: string[]; sim: import('@/sim/sim').Sim; played: string[] }> => {
    const THREE = await import('three'), { Vfx } = await import('@/view/vfx'), { createProjectiles } = await import('@/view/projectiles'), { createZones } = await import('@/view/zones'), { createHeroes } = await import('@/view/heroes'), { createSoldiers } = await import('@/view/soldiers'), { Sim } = await import('@/sim/sim'), { player } = await import('@/sim/setup'), { def } = await import('@/levels/testbed/def'), { HeroFigure } = await import('@/view/figures');
    const sim = new Sim({ levelId: 'testbed', mode: 'campaign', difficulty: 'proper', seed: 7, mutators: [], players: [0, 1].map((i) => player({ playerId: `p${i}`, name: 'P' + i, hero, color: i })) }, def);
    const engine = { scene: new THREE.Scene(), quality: { particles: 1, name: 'high' }, atmo: { bounce: '#8a7a5a', exposure: 1 }, air: { bounce: '#8a7a5a', exposure: 1 }, camera: new THREE.PerspectiveCamera(30, 16 / 9, 1, 300), day: 0.3, night: 0, time: 0, focus: new THREE.Vector3(), lights: { flash() {}, add: (o: object) => ({ pos: new THREE.Vector3(), ...o }), remove() {} }, preRender: new Set() }; engine.camera.position.set(-12, 30, 28); engine.camera.lookAt(-12, 0, 2); engine.camera.updateMatrixWorld();
    const c = { engine, def, art: { group: new THREE.Group(), atmosphere: [] }, y: def.height, state: sim.state, alpha: 1, now: 0, dt: 1 / 30, localSlots: [0], vfx: new Vfx() } as unknown as import('@/view/types').ViewCtx, sys = [createHeroes, createSoldiers, createProjectiles, createZones].map((f) => f(c)); sys.push(c.vfx); const fx = c.vfx.fx!, most: Record<string, number> = {}, bad: string[] = [], played: string[] = [];
    const play = HeroFigure.prototype.play; HeroFigure.prototype.play = function (n, d) { played.push(n); play.call(this, n, d); };
    const look = (o: object, k: string, name: string): void => { const q = o as Record<string, (...a: unknown[]) => unknown>, f = q[k].bind(o); q[k] = (...a) => { for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) bad.push(`${name}: ${new Error().stack!.split('\n')[2].trim()}`); return f(...a); }; }; look(fx.light, 'push', 'light'); look(fx.rich, 'push', 'rich'); look(fx.decals, 'push', 'decal'); look(fx.ribbons, 'pt', 'ribbon'); look(fx.sprites, 'emit', 'sprite');
    const empty = { mx: 0, mz: 0, atk: 0, aim: 0 } as unknown as Parameters<typeof sim.step>[0][number], step = (cmds: import('@/sim/sim').SlotCommand[] = []): void => { const ev = sim.step([empty, empty], cmds); c.state = sim.state; (c as { now: number }).now = sim.state.time; for (const e of ev) for (const q of sys) q.onEvent?.(e, c); for (const q of sys) q.update(c); for (const [n, v] of [['light', fx.light.mesh.count / fx.light.cap], ['rich', fx.rich.mesh.count / fx.rich.cap], ['decal', (fx.decals.mesh.geometry as import('three').InstancedBufferGeometry).instanceCount / 224]] as const) most[n] = Math.max(most[n] ?? 0, v); };
    return { fx, most, bad, sim, played, async cast(slot, form, secs, each) {
      const w = sim.w, s = sim.state, p = w.paths[0], s0 = p.nearest(-12, 2).s, at = { s: s0, ...p.at(s0) }, K = ['silverfish', 'beetle', 'dustbunny', 'ant', 'pillbug'] as const; for (const m of w.mobs) m.dead = true; s.phase = 'wave'; s.lampHp = s.lampMaxHp = 1e6;
      s.heroes.forEach((h, i) => { h.x = h.px = at.x + 4 + i; h.z = h.pz = at.z + i; h.dir = h.pdir = h.aim = -Math.PI / 2; h.state = 'alive'; h.aR = h.bR = h.cR = h.rR = 4; h[`${slot}F`] = form; h.aCd = h.bCd = h.cCd = 0; h.aN = h.bN = h.cN = 1; h.rCharge = w.heroes[i].m.rMax; h.again = 0; }); s.wave = 1;
      for (let i = 0; i < 30; i++) { const m = w.spawn(K[i % 5], 0, at.s + (i - 15) * 0.35, { hp: 40, out: true }); m.burn = 3; m.burnN = 1; m.burnT = w.time + 5; m.burnBy = 0; } for (let i = 0; i < 8; i++) { const m = w.spawn('moth', 0, 20, { hp: 40, out: true }); m.air = true; m.e.x = m.e.px = at.x + Math.sin(i) * 2; m.e.z = m.e.pz = at.z + Math.cos(i) * 2; } step();
      played.length = 0; step([0, 1].map((i) => ({ slot: i, cmd: { t: 'cast', slot, x: at.x, z: at.z } }))); for (let t = 0; t < secs * 30; t++) { step(); each?.(); }
    } };
  };
  for (const hero of ['linnea', 'saga', 'rune', 'tinn', 'flint'] as const) it(`${hero}: every ability in every form, twice at once among forty monsters: real numbers, and room left`, async () => {
    const q = await stage(hero), { HANDS } = await import('@/view/fx/dolls'); let up = 0;
    for (const slot of ['a', 'b', 'c', 'r'] as const) for (const form of [0, 1, 2] as const) { await q.cast(slot, form, slot === 'r' ? 4.5 : 3, () => { up = Math.max(up, HANDS[0].up); }); expect(q.played.filter((n) => n === slot).length, `${slot}${form}: the gesture of that ability, for both`).toBeGreaterThanOrEqual(2); expect(q.bad.slice(0, 3), slot + form).toEqual([]); }
    for (const k in q.most) expect(q.most[k], k).toBeLessThan(0.95); expect(HANDS[0].live).toBe(true); for (const p of [HANDS[0].tip, HANDS[0].hand, HANDS[0].head]) { expect(Math.hypot(p.x - q.sim.state.heroes[0].x, p.z - q.sim.state.heroes[0].z), 'the hands are where the figure is').toBeLessThan(2.5); }
    if (hero === 'saga') { expect(up, 'she goes up with them').toBeGreaterThan(1.4); expect(up).toBeLessThan(1.8); } else expect(up).toBe(0); console.log(hero, JSON.stringify(q.most));
  }, 120000);
});
