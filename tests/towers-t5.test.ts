/** The looks of the twelve towers of T5 at work, as looks-towers.test.ts does for T4's: the rules of a run on a straight road, every level, both branches, the great act with its signature, and a board of all 24. Looks for what is not a number, for what never gets drawn, and for what does not fit into the pools. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { LevelDef } from '@/levels/types';
import { BRANCH_LEVEL, TOP_LEVEL, type EnemyId, type SimEvent, type TowerId, type TowerLevel } from '@/sim/types';
import type { Look } from '@/view/fx/looks';
import type { ViewCtx, ViewSystem } from '@/view/types';

const MINE = ['toybox', 'musicbox', 'moneybox', 'wind', 'hex', 'runes', 'portal', 'roost', 'orrery', 'souls', 'moonwell', 'pylon'] as const satisfies readonly TowerId[], ROAD: readonly TowerId[] = ['pins', 'portal'];
beforeAll(async () => {
  await import('@/sim/sim'); // the rules first, as in the game: orrery's look asks sim/towers/orrery, and read from that end the list of towers would miss it
  const px = { data: new Uint8ClampedArray(4 * 1024 * 1024), width: 1024, height: 1024 }, grad = { addColorStop() {} };
  const ctx = new Proxy({}, { get: (_t, k) => (k === 'measureText' ? () => ({ width: 10, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }) : k === 'getImageData' || k === 'createImageData' ? () => px : typeof k === 'string' && k.startsWith('create') ? () => grad : () => {}), set: () => true });
  (globalThis as unknown as { document: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }), fonts: { load: async () => [], ready: Promise.resolve() } };
}, 60000);

interface Set { type: TowerId; level: TowerLevel; branch: '' | 'a' | 'b'; craft: number; /** seconds to the great act, or never */ act?: number }
interface Seen { said: Record<string, number>; bad: string[]; light: number; rich: number; lines: number; pictures: number; lamps: number; kinds: Record<string, number> }
/** `sec` seconds of a fight on a road of 68 units, drawn by the systems of a run. What a look says is counted under `tower.word[.kind]`. */
async function fight(list: Set[], sec: number, o: { n?: number; fly?: number; weak?: boolean } = {}): Promise<Seen> {
  const THREE = await import('three'); await import('@/view/towers/rig'); const { Vfx } = await import('@/view/vfx'), { createProjectiles } = await import('@/view/projectiles'), { createZones } = await import('@/view/zones'), { LOOKS } = await import('@/view/fx/looks'), { Sim } = await import('@/sim/sim'), { player } = await import('@/sim/setup'), { makeTower } = await import('@/sim/towers'), { refresh } = await import('@/sim/towers/core');
  const board = list.length > 1, plots = list.map((q, i) => (ROAD.includes(q.type) ? { x: !board ? 0 : q.type === 'pins' ? -9 : 9, z: 0, kind: 'path' } : board ? { x: -22 + (i % 12) * 4, z: i < 12 ? -4.7 - (i % 2) * 3 : 4.7 + (i % 2) * 3, kind: 'std' } : { x: 0, z: -4.6, kind: 'std' })), height = (x: number, z: number): number => 0.1 * Math.sin(x * 0.3) * Math.cos(z * 0.4);
  const def = { id: 'cove', index: 1, bounds: { type: 'rect', hx: 40, hz: 28, r: 2 }, height, waterY: null, colliders: [], paths: [{ pts: [[34, 0], [-34, 0]], width: 3.4 }], airPaths: [{ pts: [[34, 0], [-34, 0]], width: 3 }], plots, lamp: { x: -34, z: 0, y: 2 }, spawn: { x: 0, z: 0 }, mechs: [], waveCount: 10, startGold: 0, camera: { yaw: 0, pitch: 48, dist: 46 }, roster: { intro: [{ enemy: 'dustbunny', wave: 1, weight: 1 }], miniboss: { enemy: 'dustbunny', wave: 1 }, boss: { enemy: 'dustbunny' }, threat: 1 } } as unknown as LevelDef;
  const sim = new Sim({ levelId: 'cove', mode: 'campaign', difficulty: 'proper', seed: 5, mutators: [], players: [player({ hero: 'tora', color: 1 })], patient: true }, def), w = sim.w, s = sim.state; Object.assign(sim, { waited: [], queue: [{ t: 1e9, enemy: 'beetle', path: 0, hp: 1, elite: false }] }); s.phase = 'wave'; s.buildT = 0; s.lampHp = s.lampMaxHp = 1e6; for (const x of w.heroes) { x.cd = 1e9; x.h.z = 12; }
  list.forEach((q, i) => { const x = makeTower(w, i, q.type, 50, 0, q.craft, q.level); x.t.branch = q.branch; refresh(w, x, true); x.actCd = q.act ?? 1e9; if (q.type === 'souls') x.store = 30; /* a jar that is nearly full: to fill it takes a whole wave */ });
  const n = o.n ?? 18, fly = o.fly ?? 3, span = board ? 46 : 16, K: EnemyId[] = ['dustbunny', 'beetle', 'silverfish', 'ant', 'earwig']; for (let i = 0; i < n + fly; i++) { const m = i < n ? w.spawn(K[i % K.length], 0, 34 - (-span * 0.35 + i / n * span), { lane: (i % 5 - 2) * 0.55, out: true }) : w.spawn('moth', 0, 34 - (i - n) * (board ? 7 : 2.1), { lane: 0, out: true }); m.e.hp = m.e.maxHp *= o.weak ? 1 : 60; }
  const seen: Seen = { said: {}, bad: [], light: 0, rich: 0, lines: 0, pictures: 0, lamps: 0, kinds: {} }, L = LOOKS as Record<string, Look>, keep = new Map<string, Look>();
  const spy = <F extends (...a: never[]) => unknown>(k: string, f: F): F => ((...a: never[]) => { seen.said[k] = (seen.said[k] ?? 0) + 1; return f(...a); }) as F;
  for (const t of MINE) { const l = L[t] as unknown as Record<string, unknown>; keep.set(t, L[t]); const q: Record<string, unknown> = { ...l }; for (const [k, v] of Object.entries(l)) if (typeof v === 'function') q[k] = spy(`${t}.${k}`, v as never); else if (k === 'shots' || k === 'zones' || k === 'lands') q[k] = Object.fromEntries(Object.entries(v as object).map(([a, f]) => [a, spy(`${t}.${k}.${a}`, f as never)])); Object.assign(L, { [t]: q }); }
  const engine = { scene: new THREE.Scene(), quality: { particles: 1, name: 'high' }, atmo: { bounce: '#8a7a5a', exposure: 1 }, air: { bounce: '#8a7a5a', exposure: 1 }, camera: new THREE.PerspectiveCamera(30, 16 / 9, 1, 300), day: 0.3, night: 0, time: 0, focus: new THREE.Vector3(), lights: { flash: (...a: unknown[]) => { seen.lamps++; if (a.slice(0, 3).some((v) => !Number.isFinite(v as number))) seen.bad.push('lamp nowhere'); } }, preRender: new Set() }; engine.camera.position.set(0, 24, 22); engine.camera.lookAt(0, 0, 0); engine.camera.updateMatrixWorld();
  const c = { engine, def, art: { group: new THREE.Group(), atmosphere: [] }, y: height, state: s, alpha: 1, now: 0, dt: 1 / 30, localSlots: [0], vfx: new Vfx() } as unknown as ViewCtx, sys: ViewSystem[] = [createProjectiles, createZones].map((f) => f(c)); sys.push(c.vfx); const fx = c.vfx.fx!;
  try {
    for (let f = 0; f < sec * 30; f++) {
      const ev: SimEvent[] = sim.step([undefined], []); c.state = sim.state; c.now = sim.state.time; engine.time += 1 / 30; for (const e of ev) { const k = 'kind' in e && typeof e.kind === 'string' ? `${e.e}.${e.kind}` : e.e; seen.kinds[k] = (seen.kinds[k] ?? 0) + 1; for (const q of sys) q.onEvent?.(e, c); } for (const q of sys) q.update(c);
      seen.light = Math.max(seen.light, fx.light.mesh.count); seen.rich = Math.max(seen.rich, fx.rich.mesh.count); const g = fx.ribbons.mesh.geometry, v = g.drawRange.count / 3; seen.lines = Math.max(seen.lines, v); seen.pictures = Math.max(seen.pictures, (fx.decals.mesh.geometry as import('three').InstancedBufferGeometry).instanceCount);
      const a = (g.getAttribute('r0') as import('three').InterleavedBufferAttribute).data.array; for (let i = 0; i < v * 16; i++) if (!Number.isFinite(a[i])) { seen.bad.push(`line @${f}`); break; } for (const [k, m] of [['light', fx.light.mesh], ['rich', fx.rich.mesh]] as const) { const b = m.instanceMatrix.array; for (let i = 0; i < m.count * 16; i++) if (!Number.isFinite(b[i])) { seen.bad.push(`${k} @${f}`); break; } }
    }
    const p = (fx.sprites.mesh.geometry.getAttribute('a0') as import('three').InterleavedBufferAttribute).data.array; for (let i = 0; i < p.length; i++) if (!Number.isFinite(p[i])) { seen.bad.push(`sprite, field ${i % 28}`); break; }
  } finally { for (const [t, l] of keep) Object.assign(L, { [t]: l }); for (const q of [...sys].reverse()) q.dispose?.(); }
  return seen;
}

/** who stands beside it, for those that only do something for others */
const WITH: Partial<Record<TowerId, TowerId[]>> = { musicbox: ['watch'], pylon: ['watch', 'titan'], moonwell: ['toybox', 'pins'], toybox: ['watch'] };
describe('looks of the towers of T5', () => {
  for (const type of MINE) it(`${type}: every picture is asked for, with numbers that are numbers`, async () => {
    const { LOOKS } = await import('@/view/fx/looks'), all: Record<string, number> = {}, want: string[] = [], near = (WITH[type] ?? []).map((t): Set => ({ type: t, level: 2, branch: '', craft: 0 }));
    const runs: [Set, number, { weak?: boolean }?][] = [[{ type, level: 1, branch: '', craft: 0 }, 4], [{ type, level: 3, branch: '', craft: 0 }, 5, { weak: true }], ...(['a', 'b'] as const).flatMap((branch): [Set, number, { weak?: boolean }?][] => [[{ type, level: BRANCH_LEVEL, branch, craft: 3 }, 6], [{ type, level: TOP_LEVEL, branch, craft: 4, act: 0.3 }, 7, { weak: branch === 'b' }]])];
    for (const [one, sec, o] of runs) { const s = await fight([one, ...near], sec, o), id = `${type} ${one.level}${one.branch}`; expect(s.bad, id).toEqual([]); expect(s.lines, `${id}: points of lines`).toBeLessThan(2600); expect(s.pictures, `${id}: on the ground`).toBeLessThan(90); for (const k in s.said) all[k] = (all[k] ?? 0) + s.said[k]; if (one.act && !o?.weak) expect(s.kinds.wake, `${id} wakes`).toBeGreaterThan(0); }
    for (const [k, v] of Object.entries(LOOKS[type])) if (k === 'shots' || k === 'zones' || k === 'lands') { for (const q of Object.keys(v as object)) want.push(`${type}.${k}.${q}`); } else if (typeof v === 'function') want.push(`${type}.${k}`);
    expect(want.length).toBeGreaterThan(0); expect(want.filter((k) => !all[k]), 'pictures nobody has asked for').toEqual([]);
  }, 60000);
});
