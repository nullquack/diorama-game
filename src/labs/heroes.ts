/**
 * Figure studio. `?lab=heroes&hero=linnea&pose=aim&day=0.2&t=1.2&yaw=20&shot=1`
 *   show=turn (default) | round | all | poses (key poses of one hero, &hero=) | line (one pose, all heroes, front and three-quarter) | faces (all expressions of one hero) | anim | far | display | soldiers (&kind=tin) | stag
 *   swarm: the figures of the second game with their weapons
 *   show=pics: the pictures for the interface over a chequered ground; also on window.__heroPics as data URIs
 */
import * as THREE from 'three';
import type { LabFactory } from './index';
import { camFromParams } from './index';
import { DEFAULT_ATMO } from '@/render/engine';
import { patchMaterial } from '@/render/patch';
import { buildHeroFigure, heroes, HeroFigure, PLAYER_COLORS, type DisplayPose } from '@/view/figures';
import { Act, type ActPose } from '@/view/figures/act';
import { CharmRack } from '@/view/figures/charms';
import { EXPRESSIONS, type Expression } from '@/view/figures/face';
import { heroPicture, PICTURES } from '@/view/figures/picture';
import { makeSwarmHero } from '@/view/figures/swarm';
import { makeHero } from '@/view/heroes';
import { Troop, type TroopKind } from '@/view/figures/troops';
import { Stags } from '@/view/figures/stag';
import { syncFx } from '@/view/fx/common';
import type { HeroId } from '@/sim/types';

const ORDER: HeroId[] = ['linnea', 'saga', 'rune', 'tinn', 'flint', 'naal', 'tora', 'embla', 'ylva', 'ravn'], MID = (ORDER.length - 1) / 2;
const TURN: Partial<Record<ActPose, number>> = { runaim: 1.2, aim: 0.6 };
const KEYS: [ActPose, number][] = [['idle', 1.6], ['run', 0.62], ['run', 0.80], ['aim', 0.52], ['aim', 0.72], ['runaim', 0.7], ['steady', 0.9], ['dash', 0.22], ['a', 0.14], ['a', 0.36], ['b', 0.20], ['b', 0.45], ['c', 0.16], ['c', 0.45], ['r', 0.22], ['r', 0.60], ['cheer', 0.42], ['build', 0.36], ['pour', 1.0], ['free', 0.8], ['startle', 0.14], ['hello', 0.6], ['victory', 1.2], ['defeat', 1.6]];
class Actor {
  readonly fig: HeroFigure; readonly act: Act;
  constructor(hero: HeroId, color: number, readonly pose: ActPose, readonly yaw: number, game = false, charms: string[] = [], night = false) { this.fig = night ? makeSwarmHero(hero, PLAYER_COLORS[color]) : game ? makeHero(hero, PLAYER_COLORS[color]) : new HeroFigure(heroes[hero], PLAYER_COLORS[color]); if (game && !night) { const r = new CharmRack(hero); r.set(charms); this.fig.onRigid = (f, dt) => r.update(f, dt); } this.act = new Act(this.fig, yaw); }
  step(dt: number): void { this.act.step(dt, this.pose, TURN[this.pose]); const i = this.act.i, o = this.fig.object.position; o.x += Math.sin(this.yaw) * i.dist; o.z += Math.cos(this.yaw) * i.dist; }
}
const lab: LabFactory = (engine, P) => {
  const day = Number(P.get('day') ?? 0), D = DEFAULT_ATMO; engine.setAtmosphere([D, { ...D, t: 0.5, sunAz: 100, sunEl: 14, sunColor: '#ff9a52', sunI: 3, skyMid: '#f1b58a' }, { ...D, t: 0.8, sunAz: -50, sunEl: 40, sunColor: '#8fb0ff', sunI: 0.9, skyTop: '#0b1430', skyMid: '#22345c', skyLow: '#2f3b58', skyI: 0.5, night: 1, back: { top: '#0a0c14', low: '#141a28' } }, { ...D, t: 1, night: 1 }]);
  const show = P.get('show') ?? 'turn', hero = (P.get('hero') ?? 'linnea') as HeroId, pose = (P.get('pose') ?? 'idle') as ActPose, color = Number(P.get('color') ?? 0), at = Number(P.get('t') ?? 1.2), yaw = Number(P.get('yaw') ?? 0) * Math.PI / 180;
  const game = P.has('game') || P.has('charms'), charms = (P.get('charms') ?? '').split(',').filter(Boolean), mk = (h: HeroId, c: number, p: ActPose, y: number): Actor => new Actor(h, c, p, y, game, charms, P.has('swarm')); const shelf: ReturnType<typeof buildHeroFigure>[] = [];
  const g = new THREE.Mesh(new THREE.CircleGeometry(show === 'far' ? 30 : 14, 64).rotateX(-Math.PI / 2), patchMaterial(new THREE.MeshStandardMaterial({ color: show === 'far' ? '#7f9a55' : '#b9a48a', roughness: 0.92 }))); g.receiveShadow = true; engine.scene.add(g); engine.sceneRadius = show === 'far' ? 20 : 6;
  const actors: { a: Actor; x: number; z: number; to: number }[] = []; const put = (a: Actor, x: number, z: number, to: number): void => { a.fig.object.position.set(x, 0, z); engine.scene.add(a.fig.object); actors.push({ a, x, z, to }); };
  if (show === 'turn') { put(mk(hero, color, pose, yaw), 0, 0, at); camFromParams(engine, P, [18, 12, 5.2, 0, 0.82, 0, 26]); }
  else if (show === 'round') { [0, 90, 180, 270].forEach((y, i) => put(mk(hero, color, pose, yaw + y * Math.PI / 180), (i - 1.5) * 1.35, 0, at)); camFromParams(engine, P, [0, 10, 9.5, 0, 0.8, 0, 26]); }
  else if (show === 'all') { ORDER.filter((h) => heroes[h]).forEach((h, i) => put(mk(h, i % 4, pose, yaw), (i - MID) * 1.35, 0, at)); camFromParams(engine, P, [8, 14, 13.5, 0, 0.8, 0, 26]); }
  else if (show === 'poses') { const cols = Number(P.get('cols') ?? 10); KEYS.forEach(([p, t], i) => { const r = Math.floor(i / cols), a = mk(hero, color, p, yaw || 0.35); put(a, ((i % cols) - (cols - 1) / 2) * 1.75, -r * 2.6, t); a.fig.object.position.y = 0; }); camFromParams(engine, P, [0, 16, cols * 1.72, 0, 1.15, 0, 14]); }
  else if (show === 'line') { ORDER.forEach((h, i) => { put(mk(h, i % 4, pose, 0.1), (i - MID) * 2.4 - 0.55, 0, at); put(mk(h, i % 4, pose, 2.6), (i - MID) * 2.4 + 0.6, 0, at); }); camFromParams(engine, P, [0, 10, 25, 0, 0.8, 0, 26]); }
  else if (show === 'faces') { const E = Object.keys(EXPRESSIONS) as Expression[]; E.forEach((x, i) => { const a = mk(hero, color, 'idle', yaw || 0.3); a.fig.faceLock = x; put(a, ((i % 6) - 2.5) * 0.95, -Math.floor(i / 6) * 1.6, 1.2); a.fig.object.position.y = Math.floor(i / 6) * 0.95; }); camFromParams(engine, P, [0, 4, 9.2, 0, 1.55, 0, 26]); }
  else if (show === 'pics' && P.has('try')) { (window as unknown as { __heroPicture: unknown }).__heroPicture = (h: HeroId, o: object) => heroPicture(engine.renderer, h, { ...PICTURES[h].q, ...o }); }
  else if (show === 'pics') { const box = document.createElement('div'); box.style.cssText = 'position:fixed;inset:0;z-index:99;display:grid;grid-template-columns:150px 1fr 1fr;gap:6px;align-content:start;padding:8px;background:repeating-conic-gradient(#8fb8d8 0 25%, #a9cbe4 0 50%) 0 0/24px 24px'; document.body.append(box); const got: Record<string, string> = {}; (window as unknown as { __heroPics: unknown }).__heroPics = got;
    const only = P.get('only')?.split(','); requestAnimationFrame(() => { for (const h of ORDER) if (!only || only.includes(h)) for (const k of ['face', 'q', 'r'] as const) { const c = heroPicture(engine.renderer, h, PICTURES[h][k]); got[h + '-' + k] = c.toDataURL('image/webp', 0.88); c.style.cssText = 'width:100%;height:auto;display:block'; box.append(c); } (window as unknown as { __heroPicsDone: boolean }).__heroPicsDone = true; }); }
  else if (show === 'far') { ORDER.filter((h) => heroes[h]).forEach((h, i) => { put(mk(h, i % 4, 'idle', 0), (i - MID) * 3, -3, at); put(mk(h, i % 4, 'runaim', i * 1.6), (i - MID) * 3, 2, at); }); camFromParams(engine, P, [0, 48, 46, 0, 0, 0, 30]); }
  else if (show === 'anim') { const n = Number(P.get('n') ?? 8), t0 = Number(P.get('t0') ?? 0.15), t1 = Number(P.get('t1') ?? 1.2), per = Math.min(n, Number(P.get('cols') ?? 8)); for (let k = 0; k < n; k++) put(mk(hero, color, pose, yaw), ((k % per) - (per - 1) / 2) * 1.9, -Math.floor(k / per) * 2.6, t0 + (t1 - t0) * (k / Math.max(1, n - 1))); camFromParams(engine, P, [0, 10, per * 1.72, 0, 0.95, 0, 14]); }
  else if (show === 'display') { ORDER.forEach((h, i) => { const d = buildHeroFigure(h, i % 4); d.object.position.set((i - MID) * 1.6, 0, 0); d.object.rotation.y = yaw; engine.scene.add(d.object); shelf.push(d); }); camFromParams(engine, P, [0, 10, 14.5, 0, 0.95, 0, 26]); for (let t = 0; t < at * 60; t++) for (const d of shelf) d.update(1 / 60, pose as DisplayPose); }
  else if (show === 'soldiers') { // columns: idle, two march phases, on guard, blow, fallen (at 0.25 s and settled); `kind=` for one row up close
    const only = P.get('kind'), kinds = (['tin', 'drummer', 'guard', 'nutcracker'] as TroopKind[]).filter((k) => !only || k === only); syncFx(engine);
    kinds.forEach((k, r) => { const t = new Troop(k); engine.scene.add(t.mesh); console.log('[v] tris ' + k + ' ' + t.tris); let sd = 5; const rnd = (): number => (sd = (sd * 16807) % 2147483647) / 2147483647, z = (kinds.length - 1) * 0.9 - r * 1.9;
      [[0, 0, 0, 9], [1, 0.25, 0, 9], [1, 0.75, 0, 9], [0, 0, 1, 9], [0, 0, 1, 0.09], [0, 0, 1, 0.3]].forEach(([mv, ph, gd, atk], i) => { const row = t.take(); t.pose({ t: 1.2 + i * 0.4, phase: ph, mv, guard: gd, atk, seed: 0.2 + i * 0.1, born: 9 }); t.put(row); t.place(row, (i - 3.5) * 1.35, 0, z, yaw, 1); });
      [0.22, 1.9].forEach((T, i) => { const row = t.take(); t.pose({ t: 1, phase: 0, mv: 0, guard: 1, atk: 9, seed: 0.4, born: 9 }); const w = t.shatter(0, -1, 1.1, rnd); for (let q = 0; q < T; q += 1 / 60) t.settle(w, 1 / 60, () => 0); t.put(row); t.place(row, (i + 2.5) * 1.35, 0, z, yaw, 1); }); });
    camFromParams(engine, P, only ? [12, 12, 11.5, 0, 0.55, 0, 26] : [10, 22, 17, 0, 0.6, 0, 26]);
  } else if (show === 'stag') { syncFx(engine); const st = new Stags(); engine.scene.add(st.group); console.log('[v] tris stag ' + st.tris); [0.05, 0.3, 0.55, 0.8].forEach((ph, i) => st.put(i, (i - 1.5) * 3.4, 0, 0, yaw || 1.2, 1.05, ph, i === 3 ? 0.55 : 1, 0)); st.sync(); camFromParams(engine, P, [0, 14, 20, 0, 1.6, 0, 30]); }
  let done = false;
  if (P.has('shot')) { for (const k of actors) { const y = k.a.fig.object.position.y; k.a.act.to(k.to, k.a.pose, TURN[k.a.pose]); k.a.fig.object.position.y = y; } done = true; }
  if (P.has('by') && actors[0]) console.log('[v] by bone ' + Object.entries(actors[0].a.fig.geometry.userData.byBone as Record<string, number>).sort((x, y) => y[1] - x[1]).slice(0, 16).map(([n, t]) => n + ' ' + t).join(', '));
  console.log('[v] tris ' + actors.slice(0, 6).map((k) => k.a.fig.spec.id + ' ' + Math.round(k.a.fig.geometry.userData.tris) + (k.a.fig.low ? ' low ' + k.a.fig.low.index!.count / 3 : '')).join(', '));
  return { set(q: URLSearchParams) { if (q.has('cam')) camFromParams(engine, q, [18, 12, 5.2, 0, 0.82, 0, 26]); }, update(dt) { engine.setDay(day); if (!done) { for (const k of actors) k.a.step(dt); for (const d of shelf) d.update(dt, pose as DisplayPose); } } };
};
export default lab;
