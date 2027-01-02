/**
 * Coins of gold, coins of silver (the ones a tower or a blessing makes on the side), drops of light for the Hearth and charged beads. They hop out of a monster, turn where they lie, wink like a star,
 * and swoop to whoever walks past. One instanced draw per kind, and none for a kind that is not there.
 */
import * as THREE from 'three';
import type { Pickup, PickupKind } from '@/sim/types';
import type { ViewCtx, ViewSystem } from './types';
import { col, rnd, len2 } from './fx/common';
import * as R from './fx/recipes';
import { RB } from './fx/ribbons';
import { trinket } from './plots/coins';
import { Make, star } from './towers/make';
import { glow, metal, uberMaterial } from './towers/paint';

type Thing = 'coin' | 'silver' | 'drop' | 'spark';
const THINGS: readonly Thing[] = ['coin', 'silver', 'drop', 'spark'], CAP: Record<Thing, number> = { coin: 260, silver: 60, drop: 40, spark: 40 }, KIND: Record<PickupKind, Thing> = { coin: 'coin', bigcoin: 'coin', oil: 'drop', spark: 'spark', silver: 'silver' }, SIZE: Record<PickupKind, number> = { coin: 0.27, bigcoin: 0.46, oil: 0.4, spark: 0.36, silver: 0.33 };
/** what it leaves behind on its way to somebody */ const WAKE: Record<Thing, string> = { coin: '#ffd23f', silver: '#cfe0ff', drop: '#7fd0ff', spark: '#6fb8ff' };
const SILVER = metal('#eef0ea', 0.9), PALE = glow('#dde5ee', 0.06, 0.4), COLD = glow('#7f9be0', 0.06, 0.4), SKY = glow('#59bdff', 0.16, 0.5), CORE = glow('#eefaff', 0.5, 0.95), cache = new Map<Thing, THREE.BufferGeometry>();
/** about 1 unit in radius, upright, facing +z. Silver: thinner than gold, with eight corners and a four-pointed star, so that the two are told apart by their outline too. Drop: nothing but light, a small star in the middle */
function shape(k: Thing): THREE.BufferGeometry {
  if (k === 'coin' || k === 'spark') return trinket(k); const had = cache.get(k); if (had) return had; const b = new Make('thing-' + k); b.vary = 0;
  if (k === 'silver') { b.at([0, 0, 0], () => { b.lathe(SILVER, [[0.70, -0.07], [0.78, -0.14], [0.94, -0.14], [1, -0.05], [1, 0.05], [0.94, 0.14], [0.78, 0.14], [0.70, 0.07]], 0, 0, 0, { seg: 8 }); b.lathe(PALE, [[0, -0.07], [0.72, -0.07]], 0, 0, 0, { seg: 8, edge: false }); b.lathe(PALE, [[0.72, 0.07], [0, 0.07]], 0, 0, 0, { seg: 8, edge: false }); }, [Math.PI / 2, 0, 0]); b.ext(COLD, star(4, 0.6, 0.2), 0.24, { b: 0 }); }
  else { b.lathe(SKY, [[0, -0.95], [0.42, -0.86], [0.70, -0.52], [0.72, -0.18], [0.54, 0.22], [0.28, 0.62], [0.1, 0.96], [0, 1.16]], 0, 0, 0, { seg: 12, edge: false }); b.at([0, -0.24, 0], () => b.ext(CORE, star(4, 0.5, 0.17), 1.5, { b: 0 })); }
  const g = b.finish().solid; g.userData.shared = true; for (const a of ['skinIndex', 'skinWeight']) g.deleteAttribute(a); cache.set(k, g); return g;
}
const T = [0.52, 0.3, 0.17], H = [1.35, 0.42, 0.12];
/** height at age t after hopping out: three decaying arcs */
function hop(t: number): number { for (let i = 0; i < 3; i++) { if (t < T[i]) { const k = t / T[i]; return H[i] * 4 * k * (1 - k); } t -= T[i]; } return 0; }

export function createPickups(ctx: ViewCtx): ViewSystem {
  const fx = ctx.vfx.init(ctx), scene = ctx.engine.scene, fly = new Map<number, { t: number; y: number; seen: number }>(); let frame = 0; const sweep = (f: { seen: number }, id: number): void => { if (frame - f.seen > 2) fly.delete(id); };
  const mesh = {} as Record<Thing, THREE.InstancedMesh>; for (const k of THINGS) { const m = new THREE.InstancedMesh(shape(k), uberMaterial(), CAP[k]); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.receiveShadow = true; m.count = 0; m.visible = false; mesh[k] = m; if (k !== 'silver') scene.add(m); } // silver is rare: it joins the scene with the first one that falls
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p3 = new THREE.Vector3(), s3 = new THREE.Vector3();
  const one = (c: ViewCtx, p: Pickup): void => {
    const kind = KIND[p.kind], im = mesh[kind]; if (!kind || im.count >= CAP[kind]) return;
    const a = c.alpha, x = p.px + (p.x - p.px) * a, z = p.pz + (p.z - p.pz) * a, age = Math.max(0, c.now - p.bornT), seed = (p.id * 0.61803) % 1, g = fx.y(x, z), S = SIZE[p.kind]; let sq = 1;
    const jump = hop(age * (0.92 + seed * 0.2)), lie = jump < 0.01, pop = Math.min(1, age / 0.14); let y = g + jump, k = S * (pop < 1 ? pop * (1.6 - 0.6 * pop) : 1), rx = lie ? 0 : age * 13, ry = c.now * (1.9 + seed * 0.8) + seed * 6.28, rz = 0.14 * Math.sin(c.now * 2 + seed * 9);
    if (!lie) sq = 1 + 0.18 * Math.cos(Math.min(1, age / 0.5) * Math.PI);
    if (p.to >= 0) { // the magnet: a little leap backward and up, then a curve into the chest, faster and faster, stretched along the way
      let f = fly.get(p.id); if (!f) { f = { t: 0, y: y - g, seen: 0 }; fly.set(p.id, f); } f.t += c.dt; f.seen = frame; const h = c.state.heroes[p.to], d = h ? len2(h.x - x, h.z - z) : 1, r = Math.min(1, f.t / 0.2); y = g + f.y * (1 - r) + r * (0.3 + 0.7 * Math.exp(-d * 0.25) + 0.95 * Math.sin(Math.min(1, f.t * 2.2) * Math.PI)); ry = seed * 6.28 + f.t * (8 + 26 * f.t); rx = 0; sq = 1 + 0.25 * r; k *= d < 0.9 ? 0.45 + 0.6 * d : 1.08;
      fx.trail(200000 + p.id, x, y + S, z, S * 0.42, col(WAKE[kind]), 0.22, RB.STREAK, 1, 1); if (Math.random() < 6 * c.dt) fx.sprites.emit(R.P.glint, x, y + S, z, 0, 0.3, 0, 0.9);
    } else if (lie) { y += 0.10 + 0.07 * (1 + Math.sin(c.now * 2.4 + seed * 6)); if (kind === 'drop') { const b = Math.max(0, Math.sin(c.now * 4.6 + seed * 6)) ** 6; k *= 1 + 0.1 * b; rz = 0.16 * Math.sin(c.now * 1.7 + seed * 6); ry = 0.5 * Math.sin(c.now * 1.1 + seed * 6); } }
    const w = k / Math.sqrt(sq); m4.compose(p3.set(x, y + S * 1.02, z), q.setFromEuler(e.set(rx, ry, rz)), s3.set(w, k * sq, w)); im.setMatrixAt(im.count++, m4);
    // a star on the rim, regular as a lighthouse, each on its own beat
    if (lie && p.to < 0) { const u = (c.now * 0.55 + seed * 5) % 1; if (u < c.dt * 0.55) fx.sprites.emit(R.P.glint, x - S * 0.45, y + S * 1.65, z + S * 0.3, 0, 0, 0, p.kind === 'coin' ? 1.0 : p.kind === 'silver' ? 1.3 : 1.7, kind === 'silver' || kind === 'drop' ? col('#eaf4ff') : null); }
    if (kind === 'drop' && Math.random() < 2.5 * c.dt) fx.sprites.emit(R.P.firefly, x + rnd(-0.2, 0.2), y + S, z, 0, 0.5, 0, 0.7, col('#dff4ff'), col('#59bdff'));
    if (kind === 'spark') { if (Math.random() < 5 * c.dt) fx.sprites.emit(R.P.cold, x, y + S, z, rnd(-1.6, 1.6), rnd(-0.5, 1.6), rnd(-1.6, 1.6), 0.9); c.engine.lights.flash(x, y + S, z, col('#9cc4ff'), 1.8, 3, 0.5); }
  };
  return {
    update(c) { frame++; for (const k in mesh) mesh[k as Thing].count = 0; for (const p of c.state.pickups) one(c, p); for (const k in mesh) { const m = mesh[k as Thing]; m.visible = m.count > 0; if (m.count) { if (!m.parent) scene.add(m); m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, m.count * 16); m.instanceMatrix.needsUpdate = true; } } if (fly.size) fly.forEach(sweep); },
    warm() { const m = new THREE.InstancedMesh(shape('silver'), uberMaterial(), 1); m.receiveShadow = true; m.setMatrixAt(0, new THREE.Matrix4()); return [m]; },
    dispose() { for (const k in mesh) { const m = mesh[k as Thing]; m.removeFromParent(); m.dispose(); } },
  };
}
