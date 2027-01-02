/** Specimen lab.  `show=all` board · `type=beetle&flags=burning,elite` close-up · `show=set&types=a,b` · `show=crowd` 200 walkers.
 *  extras: `die=1.2` killed 1.2 s ago · `act=eat&actp=0.5` · `alt=2` · `day=0|0.75` · `bg=paper|grass|sand|snow|dirt|stone|dark` · `walk=0` · `move=12` walk a winding road, camera follows
 *  `spin=30` yaw deg · `hp=0.5` · `shield=0.4` · `hit=0.03` · `born=0.2` (age) · `pre=1` seconds simulated before the first picture.
 *  `specimen=beetle,moth` the self-animating drawer version (buildPestSpecimen) · `pics=whole|face` the portraits for the interface (pestPicture), `&elite` gilded, `&px=160` size; `pics=mini` the test at 30 px, in colour and as bare silhouettes, on light and dark.
 *  `bg=isle` a floating island in good light (pest-stage.ts) · `put=beetle:0,1,20|moth:1,0,-30,1.6` a scene: type:x,z,yaw deg,height,how far into its step,letters: 1 2 3 4 the element it wears · a aimed at, g golden, l lower corners, s behind a shield · c crowned · h half its health · D within reach (LOW) · H hidden · T toad · G door up · K the door is struck · B burning · F frozen · R letting down a rope.
 *  Every parameter can be changed through set(), so tools/shot.mjs --views can photograph the whole cabinet from one load. */
import * as THREE from 'three';
import type { LabFactory } from './index';
import { camFromParams } from './index';
import { ENEMIES } from '@/content/enemies';
import { patchMaterial } from '@/render/patch';
import { DEFAULT_ATMO } from '@/render/engine';
import { Path } from '@/sim/path';
import { EF, ENEMY_IDS, TICK, type Enemy, type EnemyId, type SimEvent } from '@/sim/types';
import { showAim } from '@/view/boards';
import { createEnemies } from '@/view/enemies';
import { buildPestSpecimen, pestPicture, type PestSpecimen } from '@/view/pests';
import { Vfx } from '@/view/vfx';
import { pestStage, STAGE_LIGHT, type PestStage } from './pest-stage';
import type { ViewCtx } from '@/view/types';
import type { AtmoKey } from '@/levels/types';

const BG: Record<string, string> = { paper: '#e9e0cd', grass: '#6d8a45', sand: '#d9bd86', snow: '#e8eef4', dark: '#3a3430', dirt: '#8f6d49', stone: '#4b4a4d' };
const WIND: [number, number][] = [[-26, -10], [-17, -7], [-10, 0], [-2, 3.5], [7, 0], [13, -6], [22, -4], [30, 4]];
const HOLD = EF.FROZEN | EF.ASLEEP | EF.STUNNED | EF.ATTACKING;
const lab: LabFactory = (engine, base0) => {
  const d0 = DEFAULT_ATMO; const keys: AtmoKey[] = [d0, { ...d0, t: 0.45, sunAz: 100, sunEl: 14, sunColor: '#ff9a52', sunI: 3, skyMid: '#f1b58a' }, { ...d0, t: 0.75, sunAz: -60, sunEl: 42, sunColor: '#8fb0ff', sunI: 1.1, skyTop: '#0b1430', skyMid: '#22345c', skyLow: '#2f3b58', skyI: 0.6, night: 1, back: { top: '#0a0c14', low: '#141a28' } }, { ...d0, t: 1 }];
  engine.setAtmosphere(keys);
  let hilly = false, stage: PestStage | null = null; const height = (x: number, z: number): number => (stage ? stage.height(x, z) : hilly ? 0.6 + 0.5 * Math.sin(x * 0.25) * Math.cos(z * 0.22) : 0);
  const mat = patchMaterial(new THREE.MeshStandardMaterial({ roughness: 0.95 })); const floors = [false, true].map((h) => { hilly = h; const n = h ? 160 : 1, g = new THREE.PlaneGeometry(90, 90, n, n).rotateX(-Math.PI / 2), gp = g.attributes.position; for (let i = 0; i < gp.count; i++) gp.setY(i, height(gp.getX(i), gp.getZ(i))); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; engine.scene.add(m); return m; });
  type Spot = { pr?: Path }; const enemies: Enemy[] = [], spots: Spot[] = []; const state = { enemies, time: 0, heroes: [] } as unknown as ViewCtx['state'];
  const ctx = { engine, def: { paths: [{ pts: WIND, width: 3 }], roster: { intro: [], miniboss: { enemy: 'beetle', wave: 6 }, boss: { enemy: 'beetle' }, threat: 1 }, height }, art: null, y: height, state, alpha: 1, now: 0, dt: 0, localSlots: [], vfx: new Vfx() } as unknown as ViewCtx;
  const b0 = performance.now(), sys = createEnemies(ctx), boot = performance.now() - b0; let t = 0, acc = 0, day = 0, walk = true, frames = 0, cpu = 0, dieAt = 1e9, hit = -1, still = 0, follow: { cam: THREE.Vector3; road: Path } | null = null;
  (window as unknown as Record<string, unknown>).__pests = { ctx, sys, get stats() { return {  bootMs: Math.round(boot), cpuMs: +(cpu / Math.max(1, frames)).toFixed(3), n: enemies.length }; } };

  function sim(dt: number): void {
    t += dt; acc += dt; state.time = t; ctx.now = t; ctx.dt = dt;
    while (acc >= TICK - 1e-6) {
      acc -= TICK;
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i], pr = spots[i].pr, st = e.flags & HOLD || !walk ? 0 : e.speed * TICK; e.px = e.x; e.pz = e.z; e.pdir = e.dir; e.walk += st;
        if (pr) { e.s += st; if (e.s > pr.length - 0.6) e.s = 0; const q = pr.at(e.s); e.x = q.x; e.z = q.z; e.dir = Math.atan2(q.tx, q.tz); if (e.s < st + 1e-6) { e.px = e.x; e.pz = e.z; e.pdir = e.dir; } }
        if (e.act && still < 0 && t - e.actT > e.actD + 0.6) e.actT = t; if (e.act && still >= 0) e.actT = t - still * e.actD;
      }
    }
    for (let i = 0; i < enemies.length; i++) { const e = enemies[i]; if (spots[i].pr) continue; const f = e.flags & HOLD || !walk ? 0 : e.speed * TICK; e.px = e.x - Math.sin(e.dir) * f; e.pz = e.z - Math.cos(e.dir) * f; } // treadmill: `moved` stays honest
    if (hit >= 0) for (const e of enemies) e.hitT = t - hit;
    if (follow && enemies[0]) engine.camera.position.set(follow.cam.x + enemies[0].x, follow.cam.y, follow.cam.z + enemies[0].z), engine.focus.set(enemies[0].x, 0, enemies[0].z);
    if (t >= dieAt) { dieAt = 1e9; for (const e of enemies) sys.onEvent!({ e: 'die', id: e.id, type: e.type, x: e.x, y: e.alt, z: e.z, dir: e.dir, scale: e.scale, by: 0 } as SimEvent, ctx); enemies.length = 0; spots.length = 0; }
    for (const id of knocked) sys.onEvent!({ e: 'hit', id, x: 0, y: 0, z: 0, dmg: 1, crit: false, src: 'arrow', g: 1 } as SimEvent, ctx); const s0 = performance.now(); sys.update(ctx); cpu += performance.now() - s0; frames++;
  }
  let drawer: PestSpecimen[] = [], sheet: HTMLElement | null = null;
  const pictures = (p: URLSearchParams): void => {
    sheet?.remove(); sheet = null; if (!p.get('pics')) return; const px = Number(p.get('px') ?? 200), b = (sheet = document.createElement('div')); b.style.cssText = 'position:fixed;inset:0;z-index:99;background:conic-gradient(#fffdf6 25%,#e9e2d2 0 50%,#fffdf6 0 75%,#e9e2d2 0) 0 0/40px 40px;display:flex;flex-wrap:wrap;align-content:flex-start;gap:4px;padding:8px';
    if (p.get('pics') === 'mini') {
      const all = ENEMY_IDS.map((id) => pestPicture(engine.renderer, id, { size: 120, line: 3, yaw: Number(p.get('yaw') ?? 62), pitch: 42 })); b.style.background = '#fffdf6'; b.style.zoom = p.get('zoom') ?? '1';
      for (const [bg, f] of [['#e9e0cd', 'none'], ['#e9e0cd', 'brightness(0)'], ['#28324f', 'none'], ['#28324f', 'brightness(0) invert(1)']]) { const row = document.createElement('div'); row.style.cssText = `display:flex;gap:6px;padding:8px;background:${bg};width:100%`; for (const a of all) { const c = document.createElement('canvas'); c.width = c.height = 30; const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(a, 0, 0, 30, 30); c.style.filter = f; row.append(c); } b.append(row); }
      document.body.append(b); return;
    }
    const t0 = performance.now(); for (const id of ENEMY_IDS) b.append(pestPicture(engine.renderer, id, { size: px, crop: p.get('pics') === 'face' ? 'face' : 'whole', elite: p.has('elite'), line: Math.max(1.5, px / 110) })); (window as unknown as { __picMs: number }).__picMs = Math.round(performance.now() - t0); document.body.append(b);
  };
  const aims: Record<'a' | 'g' | 'l' | 's', number[]> = { a: [], g: [], l: [], s: [] }; let knocked: number[] = [];
  const FLAG: Record<string, number> = { c: EF.ELITE, D: EF.LOW, H: EF.HIDDEN, T: EF.TOAD, G: EF.GUARD, B: EF.BURNING, F: EF.FROZEN };
  function letter(e: Enemy, c: string): void {
    if (c >= '1' && c <= '4') e.mark = Number(c); else if (c === 'a' || c === 'g' || c === 'l' || c === 's') aims[c].push(e.id); else if (c === 'h') e.hp = e.maxHp * 0.5; else if (c === 'K') knocked.push(e.id); else if (c === 'R') { e.act = 'summon'; e.actD = 2; } else if (c === 'T') { e.alt = 0; e.flags |= EF.TOAD; } else e.flags |= FLAG[c] ?? 0; if (c === 'c') e.scale = 1.32;
  }
  function set(q: URLSearchParams): void { aims.a = []; aims.g = []; aims.l = []; aims.s = []; knocked = []; showAim(null);
    const p = new URLSearchParams(base0); if (q !== base0) { if (q.has('type') || q.has('types') || q.has('show') || q.has('put')) for (const k of ['type', 'types', 'show', 'put']) p.delete(k); q.forEach((v, k) => p.set(k, v)); }
    enemies.length = 0; spots.length = 0; dieAt = 1e9; hit = -1; follow = null; for (let i = 0; i < 40; i++) sim(1 / 10); // clear the table
    for (const g of drawer) g.userData.dispose(); drawer = (p.get('specimen') ?? '').split(',').filter(Boolean).map((y, i, l) => { const g = buildPestSpecimen(y as EnemyId); g.position.x = (i - (l.length - 1) / 2) * Number(p.get('gap') ?? 2.4); g.rotation.y = 0.6; engine.scene.add(g); return g; });
    const show = p.has('specimen') ? 'none' : p.get('show') ?? (p.has('put') ? 'scene' : p.has('types') ? 'set' : p.has('type') ? 'one' : 'all'); hilly = show === 'crowd'; { const isle = p.get('bg') === 'isle'; if (isle !== !!stage) { stage?.dispose(); stage = null; if (isle) { stage = pestStage(engine, Number(p.get('isle') ?? 7), (p.get('hue') ?? 'aether') as never); engine.scene.add(stage.group); } engine.setAtmosphere(isle ? STAGE_LIGHT(d0) : keys); } } floors[0].visible = !hilly && !stage; floors[1].visible = hilly && !stage; if (!stage) mat.color.set(BG[p.get('bg') ?? 'paper'] ?? '#' + p.get('bg')); day = Number(p.get('day') ?? 0); walk = p.get('walk') !== '0'; still = p.has('actp') ? Number(p.get('actp')) : -1;
    let flags = 0; for (const f of (p.get('flags') ?? '').split(',').filter(Boolean)) flags |= (EF as Record<string, number>)[f.toUpperCase()] ?? 0;
    const spin = Number(p.get('spin') ?? 35) * Math.PI / 180, age = p.has('born') ? Number(p.get('born')) : 9, pre = Number(p.get('pre') ?? 1);
    const mk = (type: EnemyId, x: number, z: number, yaw: number, pr?: Path, path = -1): void => {
      const D = ENEMIES[type], alt = D.alt ? Number(p.get('alt') ?? (show === 'one' ? 0.9 : D.alt)) : 0; spots.push({ pr });
      enemies.push({ id: enemies.length + 1, type, x, z, px: x, pz: z, dir: yaw, pdir: yaw, alt, hp: D.hp * Number(p.get('hp') ?? 1), maxHp: D.hp, shield: D.shield * Number(p.get('shield') ?? 1), maxShield: D.shield, path, s: pr ? (path < 0 ? (enemies.length * 7.3) % pr.length : Number(p.get('move')) || 12) : 20, lane: 0, speed: walk ? D.speed : 0, walk: enemies.length * 0.37, flags, scale: flags & EF.ELITE ? 1.32 : 1, hitT: -9, bornT: t + pre - age, act: (p.get('act') ?? '') as Enemy['act'], actT: t, actD: 1.2, mark: 0, held: 0 });
      if (pr) { const e = enemies[enemies.length - 1], a = pr.at(e.s); e.x = e.px = a.x; e.z = e.pz = a.z; e.dir = e.pdir = Math.atan2(a.tx, a.tz); }
    };
    if (show === 'one') { const type = (p.get('type') ?? 'beetle') as EnemyId, L = ENEMIES[type]; camFromParams(engine, p, [0, 28, 5 + L.radius * 5.5, 0, 0.35 * L.height + (L.alt ? 0.9 : 0), 0, 26]); if (p.has('move')) { const road = new Path(WIND, 3); follow = { cam: engine.camera.position.clone(), road }; mk(type, 0, 0, 0, road, 0); } else mk(type, 0, 0, spin); }
    else if (show === 'scene') { camFromParams(engine, p, [0, 12, 10, 0, 0.8, 0, 26]); for (const q of (p.get('put') ?? '').split('|').filter(Boolean)) { const [y, l] = q.split(':'), [x = 0, z = 0, a = 0, h = 0, w = 0] = (l ?? '').split(',').slice(0, 5).map(Number), sig = (l ?? '').split(',')[5] ?? ''; mk(y as EnemyId, x, z, (a * Math.PI) / 180); const e = enemies[enemies.length - 1]; if (h) e.alt = h; e.walk += w; for (const c of sig) letter(e, c); } showAim({ slot: 1, l: null, spec: null, state: 'ok', ready: 1, inside: aims.a, n: aims.a.length, lock: aims.s[0] ?? 0, x: 0, z: 0, device: 'kbm', more: { t: 9, gold: aims.g, also: aims.l, again: { slot: 0, l: null, spec: null, inside: [] }, flash: { slot: 0, l: null, spec: null, t: 0 }, atk: 0, aim: 0, line: 0, shield: aims.s.length > 0, no: { n: 0, slot: 'a', why: 'locked' } } }); }
    else if (show === 'set') { const l = (p.get('types') ?? 'silverfish,beetle,ant').split(',') as EnemyId[], gap = Number(p.get('gap') ?? 2.2), per = Number(p.get('per') ?? 4); l.forEach((y, i) => mk(y, (i % per - (Math.min(per, l.length) - 1) / 2) * gap, (Math.floor(i / per) - (Math.ceil(l.length / per) - 1) / 2) * gap * 0.9, spin)); camFromParams(engine, p, [0, 38, 13, 0, 0.2, 0, 26]); }
    else if (show === 'crowd') { const n = Number(p.get('n') ?? 200); const ps = [11, 14, 17, 20].map((r, i) => new Path(Array.from({ length: 33 }, (_, k) => { const a = (k / 32) * Math.PI * 2 + i; return [Math.sin(a) * r * 1.25, Math.cos(a) * r * 0.8] as [number, number]; }), 3)); const small = ENEMY_IDS.filter((y) => !ENEMIES[y].boss); for (let i = 0; i < n; i++) mk(small[i % small.length], 0, 0, 0, ps[i % 4]); camFromParams(engine, p, [0, 48, 46, 0, 0, 0, 30]); }
    else if (show === 'none') camFromParams(engine, p, [0, 28, 14, 0, 0.5, 0, 26]);
    else { // board, roughly by size
      const rows: EnemyId[][] = [['silverfish', 'ant', 'beetle', 'sapper', 'spiderling', 'dustling', 'dustbunny', 'moth', 'bats'], ['pillbug', 'earwig', 'larva', 'woodworm', 'weevil', 'knight', 'mold', 'shade', 'hornet', 'balloon', 'wyvern', 'stag'], ['mouse', 'spider', 'hawkmoth', 'dragon'], ['centipede']], Z = [8.5, 5, -1.5, -8.5];
      rows.forEach((r, j) => { const w = j === 2 ? 9.5 : j === 1 ? 3.1 : 2.6; r.forEach((y, i) => mk(y, (i - (r.length - 1) / 2) * w, Z[j], j === 3 ? Math.PI / 2 : 0.5)); }); camFromParams(engine, p, [0, 42, 46, 0, 0, 0.5, 30]);
    }
    if (p.has('hit')) hit = Number(p.get('hit')); const die = p.has('die') ? Number(p.get('die')) : -1; const lead = Math.max(pre, die + 0.6); if (die >= 0) dieAt = t + lead - die; engine.setDay(day);
    pictures(p); for (let left = lead; left > 1e-4; left -= 1 / 30) sim(Math.min(left, 1 / 30)); cpu = 0; frames = 0;
  }
  set(base0);
  return { set, update(dt) { engine.setDay(day); sim(dt); }, dispose() { sys.dispose?.(); } };
};
export default lab;
