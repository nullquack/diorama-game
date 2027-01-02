/**
 * What the team wins on the way, as it is seen on the island (docs/round4/growth.md 2.10, 3.2, 3.10): the chest a boss leaves behind, the light of a new level,
 * the light of something done well, and the light a blessing comes in. The ring of stars around a Warden is the figure's own (figures/charms.ts).
 * A chest is known from its events alone: where one fell is not in the state, so whoever comes late sees it first when it opens.
 */
import * as THREE from 'three';
import { clamp01, TAU } from '@/core/math';
import type { ViewCtx, ViewSystem } from './types';
import { blessing } from './figures/charms';
import { col, rnd } from './fx/common';
import { D } from './fx/decals';
import * as R from './fx/recipes';
import { circle, Make, star } from './towers/make';
import { cloth, glow, metal, uberMaterial, wood } from './towers/paint';

const GOLD = '#ffc93c', W = 0.9, DEEP = 0.58, TALL = 0.4, HINGE: readonly [number, number] = [TALL - 0.01, -DEEP / 2 + 0.02];
const OAK = wood('#6b4226'), DARK = wood('#4a2c1c'), SILVER = metal('#eceee8', 0.84), VELVET = cloth('#27348f'), LIGHT = glow('#ffd873', 0.5, 0.85), CRYSTAL = glow('#1f86ff', 0.34, 0.6), HEART = glow('#bfe6ff', 0.6, 0.9);
let parts: readonly [THREE.BufferGeometry, THREE.BufferGeometry] | null = null;
/** dark oak with silver bands and one blue crystal in the lock: the box, foot at 0, front toward +z, and the lid, which turns about its own origin */
export function chestParts(): readonly [THREE.BufferGeometry, THREE.BufferGeometry] {
  if (parts) return parts; const bake = (b: Make): THREE.BufferGeometry => { const g = b.finish().solid; g.userData.shared = true; for (const a of ['skinIndex', 'skinWeight']) g.deleteAttribute(a); return g; };
  const b = new Make('chest-box'), at = W / 2 - 0.15; b.vary = 0.05; b.box(OAK, W, TALL, DEEP, 0, 0.03, 0, { b: 0.02 }); b.box(LIGHT, W - 0.12, 0.024, DEEP - 0.12, 0, TALL + 0.034, 0, { edge: false });
  for (const x of [-at, at]) b.box(SILVER, 0.13, TALL + 0.03, DEEP + 0.05, x, 0.02, 0, { b: 0.015 }); b.box(SILVER, W + 0.04, 0.08, DEEP + 0.04, 0, 0, 0, { b: 0.012 }); b.box(DARK, W + 0.012, 0.025, DEEP + 0.012, 0, 0.235, 0, { edge: false });
  for (const x of [-W / 2, W / 2]) b.box(SILVER, 0.05, 0.09, 0.2, x, 0.27, 0, { b: 0.012 });
  // the lid: a barrel lying down, three bands over it. Its profile is drawn in y and z
  const half = (r: number, k: number): [number, number][] => Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * Math.PI; return [Math.cos(a) * r, Math.sin(a) * r * k] as [number, number]; });
  const l = new Make('chest-lid'), mid = DEEP / 2 - 0.02, r = DEEP / 2 + 0.012; l.vary = 0.05; l.at([0, 0.01, mid], () => { l.ext(OAK, half(r, 0.84), W, { b: 0 }); }, [0, Math.PI / 2, 0]);
  for (const x of [-at, 0, at]) l.at([x, 0.018, mid], () => { l.ext(SILVER, half(r + 0.03, 0.87), x ? 0.14 : 0.2, { b: 0 }); }, [0, Math.PI / 2, 0]); l.box(VELVET, W - 0.12, 0.03, DEEP - 0.1, 0, -0.008, mid);
  // the lock hangs from the lid: a silver star plate and the crystal in it
  l.at([0, -0.02, mid + r + 0.035], () => { l.ext(SILVER, circle(0.135, 8), 0.05, { b: 0.01 }); l.at([0, 0, 0.035], () => { l.ext(CRYSTAL, star(4, 0.125, 0.06), 0.07, { b: 0 }); l.ext(HEART, star(4, 0.05, 0.022), 0.1, { b: 0 }); }); });
  return parts = [bake(b), bake(l)];
}

interface Chest { x: number; y: number; z: number; yaw: number; /** seconds since it fell */ t: number; landed: number; /** seconds since the lid went, -1 = shut */ open: number; /** seconds since there was nothing more to take */ gone: number; seed: number; card: boolean }
/** the arcs of the fall: how long, how high */ const ARCS: readonly (readonly [number, number])[] = [[0.34, 0.46], [0.15, 0.1]], DROP = 0.5, FROM = 1.5;
/** height over the ground at age t: up out of the boss, down, one bounce, one small one */
export function chestFall(t: number): number {
  if (t < DROP) { const k = t / DROP; return FROM * (1 - k) + 5.2 * k * (1 - k); } t -= DROP; for (const [d, h] of ARCS) { if (t < d) { const k = t / d; return h * 4 * k * (1 - k); } t -= d; } return 0;
}
/** the lid: thrown open in .18 s, a little too far, and back */
export const chestLid = (open: number): number => (open < 0 ? 0 : open < 0.18 ? 2.05 * (open / 0.18) ** 2 : 1.85 + 0.2 * Math.exp(-(open - 0.18) * 9) * Math.cos((open - 0.18) * 22));
const MAX = 3, calm = (): boolean => document.documentElement.classList.contains('v-calm');

export function createGrowth(ctx: ViewCtx): ViewSystem {
  const c = ctx.vfx.init(ctx), list: Chest[] = [], [boxes, lids] = chestParts().map((g) => { const m = new THREE.InstancedMesh(g, uberMaterial(), MAX); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.count = 0; m.visible = false; ctx.engine.scene.add(m); return m; });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3(), s = new THREE.Vector3(), lidAt = new THREE.Matrix4(), turn = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1); let time = 0;
  const drop = (x: number, z: number, t: number): Chest => { const cam = c.ctx.engine.camera.position; if (list.length >= MAX) list.shift(); const k: Chest = { x, y: ctx.def.height(x, z), z, yaw: Math.atan2(cam.x - x, cam.z - z) + rnd(-0.3, 0.3), t, landed: 0, open: -1, gone: -1, seed: Math.random(), card: false }; list.push(k); return k; };
  const nearest = (x: number, z: number): Chest | undefined => list.filter((k) => k.open < 0).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
  /** a column of light, a step behind what it is for, seen from the camera: it lights the face and never covers it */
  const beam = (x: number, y: number, z: number, tall: number, w: number, dur: number, back: number): void => { const cam = c.ctx.engine.camera.position, dx = x - cam.x, dz = z - cam.z, d = Math.hypot(dx, dz) || 1, bx = x + (dx / d) * back, bz = z + (dz / d) * back; c.stroke(bx, y, bz, bx, y + tall, bz, w, col('#ffd75e'), dur); c.stroke(bx, y, bz, bx, y + tall * 0.72, bz, w * 0.45, col('#fffbe6'), dur * 0.75); };
  function open(x: number, z: number): void {
    const k = nearest(x, z) ?? drop(x, z, 9); k.open = 0; k.t = Math.max(k.t, 2); const y = k.y + 0.4;
    if (!calm()) { beam(k.x, y, k.z, 4.6, 0.4, 0.6, 0.3); c.decals.add(D.RING, k.x, k.z, 3.2, col(GOLD), 0.45, { p: 1, alpha: 0.7, delay: 0.1 }); }
    c.sprites.emit(R.P.rays, k.x, y + 0.35, k.z, 0, 0, 0, 1.7, col('#ffe9a6'), null, 0.08, 1.3); c.puff(R.P.glint, 20, k.x, y + 0.2, k.z, 2.4, 4.4, 0.4, 1.15, null, null, 0.1, 1.5); c.flash(k.x, y + 0.9, k.z, '#ffd98a', 7, 6, 0.6);
  }
  function update(v: ViewCtx): void {
    const S = v.state; if (S.time < time - 0.5) list.length = 0; time = S.time; let n = 0;
    for (let i = list.length - 1; i >= 0; i--) {
      const k = list[i]; k.t += v.dt; const up = chestFall(k.t), fell = k.t >= DROP; let sx = 1, sy = 1, size = Math.min(1, k.t / 0.12), tilt = fell ? 0 : 0.5 * (1 - k.t / DROP), spin = fell ? 0 : (1 - k.t / DROP) * 3.4;
      if (fell && !k.landed) { k.landed = k.t; c.wheel(R.P.skirt, 12, k.x, k.z, 0.5, 0.12, 2.8, 0.6, 0, 1.2, c.dust); c.decals.add(D.RING, k.x, k.z, 1.9, c.dust, 0.35); c.puff(R.P.glint, 4, k.x, k.y + 0.5, k.z, 1.2, 2, 0.4, 1); }
      if (k.landed) { const a = k.t - k.landed, w = Math.exp(-a * 7) * Math.cos(a * 24) * 0.2; sy = 1 - w; sx = 1 + w * 0.5; }
      if (k.open >= 0) { k.open += v.dt; const w = Math.exp(-k.open * 9) * Math.sin(k.open * 30) * 0.12; sy *= 1 + w; sx *= 1 - w * 0.4; if (k.open > 1.5 && !S.draft && k.gone < 0) { k.gone = 0; c.wheel(R.P.dust, 7, k.x, k.z, 0.35, 0.2, 1.2, 0.8, 0, 1, c.dust); c.puff(R.P.glint, 6, k.x, k.y + 0.4, k.z, 0.9, 2.2, 0.3, 1); } }
      else if (k.landed) { // it waits, and wants to be seen: a ring that breathes, a pool of light and now and then a star on the crystal
        const b = 0.5 + 0.5 * Math.sin(v.now * 2.6 + k.seed * 6), x = k.x, z = k.z; c.decals.push(D.POOL, x, k.y, z, 1.5, 1.5, 0, col('#ffb52e'), 0.3 + 0.16 * b, 0.25, v.now, k.seed); c.decals.push(D.ACTIVE, x, k.y, z, 1.2 + 0.06 * b, 1.2, 0, col(GOLD), 0.65 + 0.35 * b, 0.12, v.now, k.seed);
        const u = (v.now * 0.7 + k.seed) % 1; if (u < v.dt * 0.7) c.sprites.emit(R.P.glint, x + Math.sin(k.yaw) * 0.38, k.y + 0.5, z + Math.cos(k.yaw) * 0.38, 0, 0.2, 0, 1.5, col('#cfeaff')); if (Math.random() < 2.4 * v.dt) c.sprites.emit(R.P.firefly, x + rnd(-0.6, 0.6), k.y + 0.15, z + rnd(-0.5, 0.5), 0, 0.9, 0, 0.9);
      }
      if (k.gone >= 0) { k.gone += v.dt; size = 1 - clamp01(k.gone / 0.24) ** 2; if (k.gone > 0.24) { list.splice(i, 1); continue; } }
      const K = Math.max(0.001, size) * 1.15; m4.compose(p.set(k.x, k.y + up, k.z), q.setFromEuler(e.set(tilt, k.yaw + spin, tilt * 0.6)), s.set(K * sx, K * sy, K * sx)); boxes.setMatrixAt(n, m4);
      turn.compose(p.set(0, HINGE[0] + 0.03, HINGE[1]), q.setFromEuler(e.set(-chestLid(k.open), 0, 0)), one); lids.setMatrixAt(n, lidAt.multiplyMatrices(m4, turn)); n++;
    }
    for (const m of [boxes, lids]) { m.count = n; m.visible = n > 0; if (n) m.instanceMatrix.needsUpdate = true; }
  }
  return {
    update,
    onEvent(ev, v) {
      const H = v.state.heroes;
      switch (ev.e) {
        case 'chest': drop(ev.x, ev.z, 0); break;
        case 'chestopen': open(ev.x, ev.z); break;
        // the cards are on their way: petals in their colours out of the box
        case 'draft': { const k = list.find((x) => x.open >= 0 && !x.card), d = v.state.draft; if (!k || !d) break; k.card = true; const seen = [...new Set(v.localSlots.flatMap((i) => d.options[i] ?? []))]; for (const id of seen) c.puff(R.P.petal, 6, k.x, k.y + 0.6, k.z, 2.2, 5, 0.25, 1.2, col(blessing(id).color), col('#ffffff'), 0.12); break; }
        case 'levelup': {
          if (calm()) break; const L = v.def.lamp, top = ev.level >= 12; c.decals.add(D.RING, L.x, L.z, 14, col(GOLD), 0.6, { p: 1, alpha: 0.35 }); if (top) c.decals.add(D.RING, L.x, L.z, 14, col('#fff0c0'), 0.7, { p: 1, alpha: 0.35, delay: 0.16 });
          for (const h of H) { if (h.state === 'gone') continue; const y = c.y(h.x, h.z); beam(h.x, y + 0.05, h.z, 3, 0.3, 0.45, 0.6); c.wheel(R.P.glint, 8, h.x, h.z, 0.6, 0.3, 0.15, 2.6, 0.9, 1.25); c.flash(h.x, y + 1.4, h.z, '#ffd98a', 3.5, 4, 0.4); } break;
        }
        // something done well: nothing but light, rising into every one of them
        case 'boon': for (const h of H) { if (h.state === 'gone') continue; const y = c.y(h.x, h.z); c.decals.add(D.POOL, h.x, h.z, 1.25, col('#ffb52e'), 0.5, { alpha: 0.6 }); c.wheel(R.P.firefly, 6, h.x, h.z, 0.7, 0.2, -0.5, 2.4, 1.2, 1.2); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.4; c.sprites.emit(R.P.glint, h.x + Math.cos(a) * 0.62, y + 0.35, h.z + Math.sin(a) * 0.62, -Math.sin(a) * 0.7, 2.3, Math.cos(a) * 0.7, 1.2, col(GOLD), null, 0.07 * i, 1.5); } c.sprites.emit(R.P.glint, h.x, y + 2.1, h.z, 0, 0.3, 0, 2, null, null, 0.45); } break;
        // the card has become light and comes to rest in the ring, in the colour of its kind
        case 'charm': { const h = H[ev.by]; if (!h) break; const hue = col(blessing(ev.id).color), y = c.y(h.x, h.z); c.decals.add(D.POOL, h.x, h.z, 1.1, hue, 0.6, { alpha: 0.7 }); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; c.sprites.emit(R.P.glint, h.x + Math.cos(a) * 0.55, y + 0.95, h.z + Math.sin(a) * 0.55, -Math.sin(a) * 1.3, 0.1, Math.cos(a) * 1.3, 1.25, hue, null, 0.05 * i, 1.3); } break; }
      }
    },
    warm() { const on = (g: THREE.BufferGeometry): THREE.InstancedMesh => { const m = new THREE.InstancedMesh(g, uberMaterial(), 1); m.castShadow = m.receiveShadow = true; m.setMatrixAt(0, new THREE.Matrix4()); return m; }; return chestParts().map(on); },
    dispose() { for (const m of [boxes, lids]) { m.removeFromParent(); m.dispose(); } },
  };
}
