/** Instanced crowd renderer: one draw per kind of pest. All poses share a float texture, all kinds share a material. */
import * as THREE from 'three';
import type { EnemyId } from '@/sim/types';
import { HEAD, makeMaterials, TEXW, type PestMaterials } from './shader';
import type { Rig } from './rig';
import type { PestModel, PestView, PoseEnv } from './types';

const CAP = 512;
class Batch {
  n = 0; /** nearest instance to the eye, squared */ near = 1e12; fine: THREE.Mesh | null = null; readonly base = new THREE.InstancedBufferAttribute(new Float32Array(CAP), 1); readonly play: THREE.Mesh;
  constructor(readonly model: PestModel, private readonly mats: PestMaterials, private readonly root: THREE.Object3D) { this.base.setUsage(THREE.DynamicDrawUsage); this.play = this.mesh(model); }
  mesh(model: PestModel): THREE.Mesh {
    const src = model.body, g = new THREE.InstancedBufferGeometry(); g.index = src.index; for (const k in src.attributes) g.setAttribute(k, src.attributes[k]); g.setAttribute('iBase', this.base); g.instanceCount = 0;
    const m = new THREE.Mesh(g, this.mats.body); m.frustumCulled = false; m.receiveShadow = m.castShadow = true; m.customDepthMaterial = this.mats.depth; m.visible = false; m.name = `pest:${model.type}`; this.root.add(m); return m;
  }
}
export class Crowd {
  data: Float32Array; tex: THREE.DataTexture; readonly mats: PestMaterials; readonly batches = new Map<EnemyId, Batch>(); private cur = 0;
  readonly group = new THREE.Group(); /** viewpoint and pixels per unit at distance 1; `fineAt` px per unit and closer uses the fine sculpt */ readonly eye = new THREE.Vector3(); px = 0; fineAt = 125; fine: ((t: EnemyId) => PestModel) | null = null;
  constructor(readonly rig: Rig, rows = 32) { this.data = new Float32Array(TEXW * rows * 4); this.tex = this.mk(rows); this.mats = makeMaterials(this.tex); this.group.name = 'pests'; this.group.matrixAutoUpdate = false; }
  private mk(h: number): THREE.DataTexture { const t = new THREE.DataTexture(this.data, TEXW, h, THREE.RGBAFormat, THREE.FloatType); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; }
  ensure(m: PestModel): Batch { let b = this.batches.get(m.type); if (!b) { b = new Batch(m, this.mats, this.group); this.batches.set(m.type, b); } return b; }
  /** texels written this frame */ get used(): number { return this.cur; }
  begin(): void { this.cur = 0; for (const b of this.batches.values()) { b.n = 0; b.near = 1e12; } }
  /** Pose one pest and append it. Afterwards `rig` still points at it (heads and noses can be looked up). */
  add(v: PestView, env: PoseEnv): void {
    const m = v.model, b = this.ensure(m); if (b.n >= CAP) return; const need = HEAD + m.bones * 3;
    if ((this.cur + need) * 4 > this.data.length) { const o = this.data; this.data = new Float32Array(o.length * 2); this.data.set(o); this.tex.dispose(); this.tex = this.mk(this.data.length / 4 / TEXW); this.mats.bones.value = this.tex; }
    const d2 = (v.x - this.eye.x) ** 2 + (v.y - this.eye.y) ** 2 + (v.z - this.eye.z) ** 2; if (d2 < b.near) b.near = d2;
    const h = this.cur * 4, D = this.data; m.pose(this.rig.at(D, h + HEAD * 4), v, env); // may refine the face
    D[h] = v.hit; D[h + 1] = v.burn; D[h + 2] = v.poison; D[h + 3] = Math.max(v.frost, v.frozen);
    D[h + 4] = v.elite; D[h + 5] = v.shield; D[h + 6] = v.phase; D[h + 7] = v.mouth;
    D[h + 8] = v.seed; D[h + 9] = v.stitch; D[h + 10] = v.brittle; D[h + 11] = v.glow;
    D[h + 12] = v.clock % 1000; D[h + 13] = v.eyes; D[h + 14] = v.blink; D[h + 15] = v.angry;
    D[h + 16] = v.lookX; D[h + 17] = v.lookY; D[h + 18] = v.pupil; D[h + 19] = v.gate; D[h + 20] = v.swX; D[h + 21] = v.swY; D[h + 22] = v.swZ; D[h + 23] = v.veil;
    D[h + 24] = v.mark; D[h + 25] = v.markW; D[h + 26] = v.air * (1 - v.low); D[h + 27] = v.tint;
    (b.base.array as Float32Array)[b.n++] = this.cur; this.cur += need;
  }
  end(): void {
    this.tex.clearUpdateRanges(); for (let r = 0; r * TEXW < this.cur; r++) this.tex.addUpdateRange(r * TEXW * 4, TEXW * 4); // only the rows that were written go to the GPU
    if (this.cur) this.tex.needsUpdate = true; let built = false;
    for (const b of this.batches.values()) {
      if (b.n) { b.base.clearUpdateRanges(); b.base.addUpdateRange(0, b.n); b.base.needsUpdate = true; } const close = !!this.fine && b.n > 0 && this.px / Math.sqrt(b.near) > this.fineAt * (b.fine?.visible ? 0.88 : 1);
      if (close && !b.fine && !built) { b.fine = b.mesh(this.fine!(b.model.type)); built = true; } // one per frame, so photo mode never stalls
      const fine = close && !!b.fine; b.play.visible = b.n > 0 && !fine; (b.play.geometry as THREE.InstancedBufferGeometry).instanceCount = b.n; if (b.fine) { b.fine.visible = fine; (b.fine.geometry as THREE.InstancedBufferGeometry).instanceCount = b.n; }
    }
  }
  dispose(): void { this.group.removeFromParent(); this.tex.dispose(); for (const b of this.batches.values()) { b.play.geometry.dispose(); b.fine?.geometry.dispose(); } this.mats.body.dispose(); this.mats.depth.dispose(); }
}
