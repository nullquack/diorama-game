/** The interface over the real renderer: `/?lab=ui&screen=hud|menu|cabinet|…` (list in docs/ui.md). Needs no diorama? `/?page=ui&screen=…` shows the same without WebGL. */
import type { LabFactory } from './index';
import { camFromParams } from './index';
import * as THREE from 'three';
import { Rng } from '@/core/rng';
import type { LevelId } from '@/sim/types';
import { loadArt, loadDef } from '@/levels';
import { uiDev } from '@/ui/dev';
import { showTower, type LivePicture } from '@/game/show-tower';
import { showAbility } from '@/game/show-ability';
import type { AbilitySlot, Branch, Form, HeroId, TowerId, TowerLevel } from '@/sim/types';
import { DEFAULT_ATMO } from '@/render/engine';

/** The living pictures of the Armoury and the Wardens on their own, filling the window: `screen=live&tower=watch&level=5&branch=a&steps=3` or `screen=live&hero=flint&slot=r&form=1&rank=3`; `hole=x,y,w,h` puts it into a part of it; `keep` goes on with what is there, `joy` makes the tower glad. */
const live: LabFactory = (engine, first) => {
  engine.setAtmosphere([DEFAULT_ATMO]); let now: LivePicture | null = null; const c = engine.container, rect = { left: 0, top: 0, width: 1, height: 1 };
  const set = (q: URLSearchParams): void => {
    if (q.has('joy')) dispatchEvent(new Event('v-joy')); if (q.has('keep')) return; // the same one, a little later
    const g = (k: string): string => q.get(k) ?? '', n = (k: string, d: number): number => (q.has(k) ? Number(g(k)) : d), [x = 0, y = 0, w = c.clientWidth, h = c.clientHeight] = g('hole') ? g('hole').split(',').map(Number) : []; now?.leave(); Object.assign(rect, { left: x, top: y, width: w, height: h }); engine.setDay(n('day', 0.3));
    now = q.has('hero') ? showAbility(engine, { hero: g('hero') as HeroId, slot: (g('slot') || 'a') as AbilitySlot, form: n('form', 0) as Form, rank: n('rank', 1), color: n('color', 0) }) : showTower(engine, { tower: (g('tower') || 'watch') as TowerId, level: n('level', 1) as TowerLevel, branch: g('branch') as Branch, steps: n('steps', 0), color: n('color', 0) }); now.enter(engine.scene, rect);
  };
  set(first); return { set, update(dt: number) { now?.frame(dt); } };
};

const lab: LabFactory = async (engine, first) => {
  if (first.get('screen') === 'live') return live(engine, first);
  const def = await loadDef((first.get('level') ?? 'testbed') as LevelId), c = def.camera; const cam = [c.yaw, c.pitch, c.dist, 0, 1, 0, c.fov] as Parameters<typeof camFromParams>[2]; camFromParams(engine, first, cam); engine.camera.updateMatrixWorld();
  if (first.has('scene')) { const art = await (await loadArt(def.id))({ def, rng: new Rng(def.id), engine, quality: engine.quality }); engine.scene.add(art.group); engine.setAtmosphere(art.atmosphere); }
  const v = new THREE.Vector3();
  const dev = uiDev(document.getElementById('ui')!, document.getElementById('stage')!, first, def, (x, y, z) => { v.set(x, y, z).project(engine.camera); return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight, behind: v.z > 1 }; }, !first.has('scene')); await dev.face.ready; dev.show(first);
  return { set(q: URLSearchParams) { dev.show(q); }, update(dt: number) { engine.setDay(Number(first.get('day') ?? 0.3)); dev.update(dt); } };
};
export default lab;
