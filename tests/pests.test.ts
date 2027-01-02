/** Every specimen must sculpt, pose to finite numbers in every state, and stay inside its triangle budget. */
import { writeFileSync } from 'node:fs';
import { afterEach, describe, expect, test } from 'vitest';
import * as THREE from 'three';
import { ENEMIES } from '@/content/enemies';
import { loadDef } from '@/levels';
import { SEG } from '@/sim/world';
import { Sim } from '@/sim/sim';
import { createEnemies } from '@/view/enemies';
import type { ViewCtx } from '@/view/types';
import { runSetup } from './net-util';
import { enemiesBuilt } from '@/content/enemies';
import { EF, ENEMY_IDS, TICK, type Enemy, type EnemyAct, type EnemyId, type SimEvent } from '@/sim/types';
import type { AimUi } from '@/game/aimer';
import { pestArt } from '@/ui/pests-art';
import { pauseUi, showAim } from '@/view/boards';
import { MK } from '@/view/pests/overlay';
import { buildPestSpecimen, pestModel } from '@/view/pests';
import { Rig } from '@/view/pests/rig';
import { PAT } from '@/view/pests/sculpt';
import { PestView } from '@/view/pests/types';

const tris = (g?: { index: { count: number } | null }): number => (g?.index?.count ?? 0) / 3;
/** docs/round4/monsters.md, 5 */
const BUDGET = { play: { tiny: 900, common: 2600, mid: 3800, boss: 9000 }, crowd: { tiny: 300, common: 700, mid: 1100, boss: 9000 }, fine: { tiny: 5000, common: 9000, mid: 14000, boss: 28000 } }, MID: readonly string[] = ['stag', 'knight', 'wyvern', 'balloon'], TINY: readonly string[] = ['bats'];
describe('pests', () => {
  const rows: string[] = [], CROWD: string[] = [];
  for (const t of enemiesBuilt()) test(t, () => {
    const t0 = performance.now(), m = pestModel(t), ms = performance.now() - t0; const sum = (q: typeof m): number => tris(q.body); const n = sum(m), fine = pestModel(t, 'fine'); expect(fine.bones).toBe(m.bones); rows.push(`${t.padEnd(11)} ${String(n).padStart(6)}   bones ${m.bones}   ${Math.round(ms)} ms   fine ${sum(fine)}`);
    for (const g of [m.body]) { const a = g.attributes.position.array as Float32Array; expect(a.every(Number.isFinite)).toBe(true); const b = g.attributes.aBone.array as Uint8Array; for (let i = 0; i < b.length; i += 4) { if (b[i] >= m.bones || (b[i + 2] > 0 && b[i + 1] >= m.bones)) throw new Error(`${t}: vertex on missing bone ${b[i]}/${b[i + 1]}`); } }
    const r = new Rig(), M = new Float32Array(m.bones * 12), env = { ground: (x: number, z: number) => Math.sin(x) * 0.2 + z * 0.05, time: 0 };
    const acts: EnemyAct[] = ['', 'windup', 'charge', 'spit', 'summon', 'eat', 'sweep', 'gust', 'dim', 'dive', 'curl', 'roar', 'steal', 'jam', 'chew', 'pant'];
    for (const act of acts) for (const k of [0, 0.4, 1]) for (const dead of [-1, 0.2, 5]) { const v = new PestView(); Object.assign(v, { type: t, model: m, act, actW: act ? k : 0, actP: k, curl: k, burrow: k, sleep: k, stun: k, attack: k, hit: k, run: k, walk: 3 * k, clock: 5, dt: 1 / 60, age: 1, death: dead, seed: 0.3, speed: 2, turn: 1, x: 3, z: 2, y: 0.3 }); for (let i = 0; i < 3; i++) { m.pose(r.at(M, 0), v, env); v.fresh = false; if (!M.every(Number.isFinite)) throw new Error(`${t}: act ${act} k ${k} dead ${dead} is not finite`); } }
    const kind = ENEMIES[t].boss ? 'boss' : MID.includes(t) ? 'mid' : TINY.includes(t) ? 'tiny' : 'common'; if (!process.env.PEST_TRIS) { expect(n).toBeLessThanOrEqual(BUDGET.play[kind]); expect(sum(fine)).toBeLessThanOrEqual(BUDGET.fine[kind]); } CROWD.push(`${t} ${sum(pestModel(t, 'crowd'))}/${BUDGET.crowd[kind]}`);
  });
  test('a rolling pillbug closes into a ball on the ground', () => {
    const m = pestModel('pillbug'), r = new Rig(), M = new Float32Array(m.bones * 12), P = m.body.attributes.position.array as Float32Array, B = m.body.attributes.aBone.array as Uint8Array;
    for (const walk of [0, 0.7, 1.9]) {
      const v = new PestView(); Object.assign(v, { type: 'pillbug', model: m, curl: 1, run: 1, walk, age: 9, seed: 0.3 }); m.pose(r.at(M, 0), v, { ground: () => 0, time: 0 }); let lo = 9, hi = -9, zl = 9, zh = -9, wide = 0;
      for (let i = 0; i < P.length / 3; i++) { if (B[i * 4 + 3] === PAT.crown) continue; const w = B[i * 4 + 2] / 255; r.pt(B[i * 4], P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); let x = r.px, y = r.py, z = r.pz; if (w > 0) { r.pt(B[i * 4 + 1], P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); x += (r.px - x) * w; y += (r.py - y) * w; z += (r.pz - z) * w; } wide = Math.max(wide, Math.abs(x)); lo = Math.min(lo, y); hi = Math.max(hi, y); zl = Math.min(zl, z); zh = Math.max(zh, z); }
      expect(wide).toBeGreaterThan(0.40); expect(wide).toBeLessThan(0.56); expect(lo).toBeGreaterThan(-0.12); expect(lo).toBeLessThan(0.12); expect(hi - lo).toBeLessThan(1.3); expect(zh - zl).toBeLessThan(1.3); expect(Math.abs((hi - lo) / (zh - zl) - 1)).toBeLessThan(0.25);
    }
  });
  test('no daylight between the plates while a pillbug curls up', () => {
    const m = pestModel('pillbug'), r = new Rig(), M = new Float32Array(m.bones * 12), P = m.body.attributes.position.array as Float32Array, B = m.body.attributes.aBone.array as Uint8Array;
    for (const curl of [0, 0.25, 0.5, 0.6]) { // later on it is one ball
      const v = new PestView(); Object.assign(v, { type: 'pillbug', model: m, curl, age: 9, seed: 0.3 }); m.pose(r.at(M, 0), v, { ground: () => 0, time: 0 }); const lo: number[][] = [], hi: number[][] = []; // front and rear edge of every plate on the midline, as posed
      for (let b = 2; b <= 8; b++) { let f = -9, k = 9, F: number[] = [], K: number[] = []; for (let i = 0; i < P.length / 3; i++) if (B[i * 4] === b && B[i * 4 + 2] === 0 && Math.abs(P[i * 3]) < 0.14 && P[i * 3 + 1] > 0.3 && B[i * 4 + 3] !== PAT.crown) { const z = P[i * 3 + 2]; if (z > f) { f = z; r.pt(b, 0, P[i * 3 + 1], z); F = [r.py, r.pz]; } if (z < k) { k = z; r.pt(b, 0, P[i * 3 + 1], z); K = [r.py, r.pz]; } } lo.push(F); hi.push(K); }
      for (let i = 1; i < lo.length; i++) { const [y0, z0] = lo[i - 1], [y1, z1] = hi[i - 1], len = Math.hypot(y1 - y0, z1 - z0), t = ((lo[i][0] - y0) * (y1 - y0) + (lo[i][1] - z0) * (z1 - z0)) / (len * len); expect(t, `curl ${curl}, plate ${i}`).toBeLessThan(1.02); } // the next one starts before this one ends
    }
  });
  test('portraits find the whole animal and its eyes', () => {
    const d = new THREE.Vector3(0.45, 0.35, 0.82).normalize(), a = new THREE.Vector3(0.88, 0, -0.48).normalize(), b = new THREE.Vector3().crossVectors(d, a);
    for (const t of enemiesBuilt()) { const g = buildPestSpecimen(t), all = g.userData.frame(d, a, b, 0.16, false), eyes = g.userData.frame(d, a, b, 0.16, true); g.userData.dispose(); for (const f of [all, eyes]) expect([f.x, f.y, f.span].every(Number.isFinite), t).toBe(true); expect(eyes.span, t).toBeGreaterThan(0.1); expect(eyes.span, t).toBeLessThan(all.span * 0.7); expect(Math.hypot(eyes.x - all.x, eyes.y - all.y), t).toBeLessThan(all.span * 0.62); }
  });
  test('table', () => { if (process.env.PEST_TRIS) writeFileSync(process.env.PEST_TRIS, [...rows, ...CROWD].join('\n')); });
});

/** The real sim drives the real view system; only the GPU is missing. */
describe('pests in a run', () => {
  test.each([60, 144])('a flock under a beam never strobes (%i Hz)', (hz) => {
    const engine = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(30), renderer: { domElement: { height: 720 } } }, enemies = Array.from({ length: 20 }, (_, i) => ({ id: i + 1, type: 'beetle', x: i, z: 0, px: i, pz: 0, dir: 0, pdir: 0, alt: 0, hp: 50, maxHp: 90, shield: 0, maxShield: 0, path: -1, s: 20, lane: 0, speed: 1, walk: 0, flags: 0, scale: 1, bornT: -9, hitT: -9, act: '', actT: 0, actD: 1 }));
    const ctx = { engine, def: { paths: [], roster: { intro: [], miniboss: { enemy: 'beetle' }, boss: { enemy: 'beetle' } } }, y: () => 0, state: { enemies }, alpha: 1, now: 5 } as unknown as ViewCtx, sys = createEnemies(ctx); let most = 0; const flashes = new Map<number, number>(), was = new Set<number>();
    for (let f = 0; f < hz * 2; f++) { ctx.now += 1 / hz; for (const e of enemies) e.hitT = ctx.now; sys.update(ctx); let n = 0; for (const e of enemies) { const h = sys.debug.view(e.id)!.hit > 0; if (h) { n++; if (!was.has(e.id)) flashes.set(e.id, (flashes.get(e.id) ?? 0) + 1); was.add(e.id); } else was.delete(e.id); } most = Math.max(most, n); }
    expect(most).toBeGreaterThan(0); expect(most).toBeLessThanOrEqual(6); for (const n of flashes.values()) expect(n).toBeLessThanOrEqual(5); sys.dispose!(); // at most five in two seconds each, a few at a time
  });
  test('zoo parade: finite bones, sane feet, body where the sim hits it', async () => {
    const def = await loadDef('testbed'), sim = new Sim(runSetup(1), def), camera = new THREE.PerspectiveCamera(30); camera.position.set(0, 29, 26);
    const engine = { scene: new THREE.Scene(), camera, renderer: { domElement: { height: 720 } }, quality: { msaa: 4 } }; const y = (x: number, z: number): number => def.height(x, z);
    const ctx = { engine, def, art: null, y, state: sim.state, alpha: 1, now: 0, dt: 1 / 60, localSlots: [], vfx: { burst() {} } } as unknown as ViewCtx; const sys = createEnemies(ctx);
    const group = engine.scene.children.find((o) => o.name === 'pests')!; const seen = new Set<string>(); let ms = 0, frames = 0, most = 0, worst = 0, checks = 0;
    const cmds = ['zoo:1', 'spawn:centipede:1', 'spawn:mouse:1', 'spawn:spider:1', 'spawn:hawkmoth:1', 'elite:beetle:4'].map((c) => { const i = c.lastIndexOf(':'); return { slot: 0, cmd: { t: 'cheat' as const, what: c.slice(0, i), v: Number(c.slice(i + 1)) } }; });
    for (let tick = 0; tick < 30 * 45; tick++) {
      const ev = sim.step([], tick === 1 ? (cmds as never) : []) as SimEvent[]; ctx.state = sim.state; for (const e of ev) sys.onEvent!(e, ctx);
      for (const a of [0.5, 1]) { ctx.alpha = a; ctx.now = sim.state.time - TICK * (1 - a); const t0 = performance.now(); sys.update(ctx); ms += performance.now() - t0; frames++; } most = Math.max(most, sim.state.enemies.length);
      if (tick % 15) continue; const mesh = group.children.find((o) => (o as THREE.Mesh).visible) as THREE.Mesh | undefined; if (!mesh) continue;
      const tex = (sys as unknown as { debug: { data: Float32Array; used: number } }).debug; for (let i = 0; i < tex.used * 4; i++) if (!Number.isFinite(tex.data[i])) throw new Error(`tick ${tick}: bone texture holds ${tex.data[i]} at ${i}`);
      for (const e of sim.state.enemies) { seen.add(e.type); if (e.type !== 'centipede' || e.act === 'curl' || e.act === 'sweep' || e.act === 'roar' || e.s < 9) continue; const v = (sys as unknown as { debug: { view(id: number): PestView | undefined } }).debug.view(e.id); const B = v?.mem, segs = (sim as unknown as { w: { mobs: { e: { id: number }; segs: Float32Array }[] } }).w.mobs.find((q) => q.e.id === e.id)?.segs; if (!B || !segs) continue;
        for (let k = 0; k < SEG.n; k++) { let d = 9; for (let q = 0; q < B.length; q += 4) d = Math.min(d, Math.hypot(B[q] - segs[k * 2], B[q + 2] - segs[k * 2 + 1])); worst = Math.max(worst, d); checks++; } }
    }
    expect(most).toBeGreaterThan(0); if (process.env.PEST_TRIS) writeFileSync(process.env.PEST_TRIS + '.run', `species ${seen.size}, most at once ${most}, cpu ${(ms / frames).toFixed(2)} ms/frame, centipede worst gap ${worst.toFixed(2)} over ${checks} checks`);
    expect(seen.size).toBe(enemiesBuilt().length); expect(checks).toBeGreaterThan(20); expect(worst).toBeLessThan(0.6); sys.dispose!(); expect(engine.scene.children.length).toBe(0);
  }, 240000);
});

/** What hangs on a monster: read back from the layers as the graphics card gets them. */
describe('what hangs on a monster', () => {
  const foe = (id: number, type: EnemyId, o: Partial<Enemy> = {}): Enemy => ({ id, type, x: id * 3, z: 0, px: id * 3, pz: 0, dir: 0, pdir: 0, alt: ENEMIES[type].alt, hp: 90, maxHp: 90, shield: 0, maxShield: 0, path: -1, s: 20, lane: 0, speed: 0, walk: 0, flags: 0, scale: 1, bornT: -9, hitT: -9, act: '', actT: 0, actD: 1, mark: 0, held: 0, ...o });
  function table(...enemies: Enemy[]) {
    const engine = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(30), renderer: { domElement: { height: 720 } }, time: 5 }; engine.camera.position.set(0, 20, 20); engine.camera.lookAt(0, 0, 0); engine.camera.updateMatrixWorld();
    const ctx = { engine, def: { paths: [], lamp: { x: 99, z: 99 }, roster: { intro: [], miniboss: { enemy: 'beetle' }, boss: { enemy: 'beetle' } } }, y: () => 0, state: { enemies, heroes: [] }, localSlots: [0], alpha: 1, now: 5 } as unknown as ViewCtx, sys = createEnemies(ctx);
    const rows = (name: string, attr: string): number[][] => { const g = (engine.scene.getObjectByName(name) as THREE.Mesh).geometry as THREE.InstancedBufferGeometry, a = g.getAttribute(attr).array; return Array.from({ length: g.instanceCount }, (_, i) => Array.from(a.slice(i * 4, i * 4 + 4))); };
    return { ctx, sys, enemies, engine, rows, kinds: (k: number) => rows('pest:marks', 'iC').filter((q) => q[0] === k).length, run(sec: number) { for (let i = 0; i < Math.round(sec * 60); i++) { ctx.now += 1 / 60; engine.time += 1 / 60; sys.update(ctx); } } };
  }
  const aim = (o: Partial<AimUi>, more: Partial<NonNullable<AimUi['more']>> = {}): void => showAim({ slot: 1, l: null, spec: null, state: 'ok', ready: 1, inside: [], n: 0, lock: 0, x: 0, z: 0, device: 'kbm', ...o, more: { t: 1, gold: [], also: [], again: { slot: 0, l: null, spec: null, inside: [] }, flash: { slot: 0, l: null, spec: null, t: 0 }, atk: 0, aim: 0, line: 0, shield: false, no: { n: 0, slot: 'a', why: 'locked' }, ...more } });
  afterEach(() => { showAim(null); pauseUi.ids.clear(); pauseUi.until = 0; });

  test('the element it wears comes up, goes with it, and never gives a hidden one away', () => {
    const t = table(foe(1, 'beetle', { mark: 2 }), foe(2, 'ant'), foe(3, 'shade', { mark: 1, flags: EF.HIDDEN })); t.run(0.3); expect(t.kinds(MK.mark)).toBe(1); expect(t.rows('pest:marks', 'iB')[0][0]).toBe(2); t.enemies[0].mark = 0; t.run(0.3); expect(t.kinds(MK.mark)).toBe(0); t.sys.dispose!();
  });
  test('brackets: white for who is inside, gold for who is meant, none for who cannot be touched', () => {
    const t = table(foe(1, 'beetle'), foe(2, 'ant'), foe(3, 'shade', { flags: EF.HIDDEN }), foe(4, 'beetle', { flags: EF.INSIDE }), foe(5, 'moth')); aim({ inside: [1, 2, 3, 4, 5] }, { gold: [2] }); t.run(0.2);
    const b = t.rows('pest:marks', 'iB').filter((_, i) => t.rows('pest:marks', 'iC')[i][0] === MK.aim); expect(b.length).toBe(3); expect(b.map((q) => q[0])).toEqual([0, 1, 0]); aim({ slot: 0, lock: 1 }, { shield: true }); t.run(0.1); expect(t.kinds(MK.aim)).toBe(1); expect(t.rows('pest:marks', 'iB')[0][1]).toBe(2); showAim(null); t.run(0.05); expect(t.kinds(MK.aim)).toBe(0); t.sys.dispose!();
  });
  test('a flyer has ring and line; within reach of the ground the line is gone and the foot tells', () => {
    const t = table(foe(1, 'hornet')); t.run(0.2); expect(t.rows('pest:ground', 'iB').some((q) => q[3] > 2)).toBe(true); expect(t.rows('pest:plumb', 'iA').length).toBe(1); t.enemies[0].flags = EF.LOW; t.enemies[0].alt = 0.3; t.run(0.3); expect(t.rows('pest:plumb', 'iA').length).toBe(0); expect(t.kinds(MK.foot)).toBe(1); t.run(1); expect(t.kinds(MK.foot)).toBe(0); t.sys.dispose!();
    const f = table(...Array.from({ length: 24 }, (_, i) => foe(i + 1, 'bats'))); f.run(0.2); expect(f.rows('pest:plumb', 'iA').length).toBe(8); expect(f.rows('pest:ground', 'iB').length).toBe(24); f.sys.dispose!();
  });
  test('a toad for as long as it lasts, and then himself again', () => {
    const t = table(foe(1, 'ant')); t.run(0.1); t.enemies[0].flags = EF.TOAD; t.run(0.2); expect(t.sys.debug.view(1)!.model.type).toBe('toad'); expect(t.sys.debug.view(1)!.tint).toBeGreaterThan(0); t.enemies[0].flags = 0; t.run(0.1); expect(t.sys.debug.view(1)!.model.type).toBe('ant'); t.sys.dispose!();
  });
  test('hit pause: it stands still while the rules go on, and has caught up a tenth of a second later', () => {
    const t = table(foe(1, 'beetle')); t.run(0.1); const e = t.enemies[0], v = t.sys.debug.view(1)!, x0 = v.x; pauseUi.ids.add(1); pauseUi.until = t.engine.time + 0.08; e.x = e.px = x0 + 0.4; t.run(0.05); expect(v.x).toBe(x0); pauseUi.until = 0; t.run(0.12); expect(Math.abs(v.x - e.x)).toBeLessThan(0.04); t.sys.dispose!();
  });
  test('the door is struck: a ring on the wood, and it is over at once', () => { const t = table(foe(1, 'knight', { flags: EF.GUARD })); t.run(0.1); t.sys.onEvent!({ e: 'hit', id: 1, x: 0, y: 0, z: 0, dmg: 1, crit: false, src: 'arrow', g: 1 }, t.ctx); t.run(0.1); expect(t.kinds(MK.knock)).toBe(1); t.run(0.4); expect(t.kinds(MK.knock)).toBe(0); t.sys.dispose!(); });
  test('everybody has a drawing of his own', () => { expect(new Set(ENEMY_IDS.map((t) => pestArt(t).replace(/--wash:[^"]*/, ''))).size).toBe(ENEMY_IDS.length); });
});
