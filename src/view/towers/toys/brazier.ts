/**
 * Flame gate (`brazier`): two horns that bend toward each other over an opening, and fire between them. Dark warm stone, crimson cloth, ember light.
 * 1 two bent horns, a bowl of coals between · 2 the horns meet; a dragon's head of stone hangs there on chains and turns · 3 gold bands, teeth along the horns, the head has come loose and floats in the gate
 * 4a Dragon's Mouth: one large head on a long neck of stone, the glow shows between its rings · 4b Line of Fire: the gate is full of fire, and a broad threshold carries it out through eight small mouths · 5 awakened: the head is alive. It looks about, it blinks, it smokes.
 *
 * `brazierRoad` is the same tower built across a road: posts 1.9 to each side, the foot in two halves, nothing on the ground between them.
 *
 * The fire is a small model of its own (one draw call, `Blaze`), made and moved with the monsters' fire (pests/fire.ts), so that flames are one kind of thing in the whole world.
 */
import * as THREE from 'three';
import type { EnemyId } from '@/sim/types';
import type { Make, V2, V3 } from '../make';
import { cloth, paint, type Surf } from '../paint';
import { Q, R as RB, type TowerFx } from '../fx';
import type { Build, Frame, Rig } from '../rig';
import { Crowd } from '../../pests/crowd';
import { blaze, type Tongue } from '../../pests/fire';
import { horn } from '../../pests/kit';
import { Rig as Bones } from '../../pests/rig';
import { Sculpt as Clay, hex, mixc, sd, ss, type SdfPrim } from '../../pests/sculpt';
import { PestView, type PestModel } from '../../pests/types';
import { clamp01, droop, ease, kick } from './common';
import { colours, deed, gilded } from './falcon';
import { COL, _a, _b, on } from './play';
import { AWAKE, CLOTH, GOLD, IRON, IVORY, LIGHT, OLDGOLD, ROCK, awaken, awakenAnim, beacon, branchOf, breathe, foot, glaze, goldRing, lit, sculpt, shaft, slab, tierOf, vein } from './masonry';

type Fx = Parameters<ReturnType<Build>>[2];
const R = ROCK.basalt, A = LIGHT.ember, RAG = CLOTH.crimson, RAG2 = cloth('#a3184a', 0.5), COAL = lit('#ff5c14', 0.22, 0.85), EMBER = lit('#ff7a1c', 0.14, 0.8), HOT = lit('#ffd76a', 0.5, 0.95), SOOT = paint('#3b2a44');

// ------------------------------------------------------------------ the fire
/** what burns: a fire in the bowl (or a row of it in the gate), a breath, small mouths */
interface Burner { row: boolean; mouths: number; white: boolean }
const BOWL = 1, JET = 2, FLAMES = 3, N_B = 5, BREATH = FLAMES + N_B, N_J = 8, MOUTH = BREATH + N_J;
const ROUND: Tongue[] = ([[0, 0, 0, 1.0, 0.24, 0.3, 0.2], [0.2, 0, 0.05, 0.66, 0.17, 0.8, -0.5], [-0.2, 0, 0.06, 0.74, 0.18, -0.9, 0.3], [0.06, 0, 0.2, 0.46, 0.15, 0.4, 1], [-0.05, 0, -0.18, 0.6, 0.16, -0.3, -1]] as const).map(([x, y, z, h, w, sx, sz], i) => ({ at: [x, y, z], h, w, bone: FLAMES + i, n: 6, m: 6, blow: 0.3, sweep: [sx, sz] }));
const ROW: Tongue[] = ([[0, 0, 0.02, 1.72, 0.3, 0.4, 0.1], [0.34, 0, -0.04, 1.26, 0.25, -0.5, 0.2], [-0.36, 0, 0.05, 1.42, 0.26, 0.5, 0.2], [0.62, 0, 0.06, 0.86, 0.2, -0.7, 0], [-0.64, 0, -0.03, 0.96, 0.2, 0.7, 0]] as const).map(([x, y, z, h, w, sx, sz], i) => ({ at: [x, y, z], h, w, bone: FLAMES + i, n: 7, m: 6, blow: 0.2, sweep: [sx, sz] }));
const SPRAY: Tongue[] = ([[0, 0, 0, 1.5, 0.27, 0.16, 0.2], [0.05, 0, 0, 1.2, 0.23, 0.34, 0.9], [-0.05, 0, 0, 1.28, 0.23, 0.36, -0.9], [0.03, 0, 0.03, 0.86, 0.2, 0.4, 0.5], [-0.03, 0, -0.03, 0.94, 0.19, 0.44, -0.5], [0, 0.34, 0.01, 1.0, 0.26, 0.3, 1.1], [0, 0.42, 0.01, 0.96, 0.25, 0.3, -1.1], [0, 0.6, 0.05, 1.0, 0.27, 0.3, 0.3]] as const).map(([x, y, z, h, w, blow, sx], i) => ({ at: [x, y, z], h, w, bone: BREATH + i, n: 8, m: 7, blow, sweep: [sx, -0.7] })), FAN = [0, 0.26, -0.26, 0.13, -0.15, 0.34, -0.36, 0.06];
const models = new Map<string, PestModel>(), h1 = (n: number): number => { const x = Math.sin(n * 91.7) * 4375.85; return x - Math.floor(x); };
class Flames extends PestView { f = { bowl: new THREE.Vector3(), bowlK: 0, bowlYaw: 0, lean: 0, jet: new THREE.Vector3(), yaw: 0, pitch: 0, len: 0, wide: 1, fan: 1, mouths: [] as { x: number; y: number; z: number; a: number; k: number }[] }; }
function model(o: Burner): PestModel {
  const key = `${o.row}${o.mouths}${o.white}`; let m = models.get(key); if (m) return m; const s = new Clay(), B = o.row ? ROW : ROUND, paintIt = o.white ? { hot: hex('#ffc23a'), outer: hex('#f2401c') } : {};
  blaze(s, B, { sweep: [0.3, 0.2], ...paintIt }); blaze(s, SPRAY.slice(0, 5), { sweep: [0.2, -0.7], ...paintIt }); blaze(s, SPRAY.slice(5), { sweep: [0.2, -0.7], ...paintIt, hot: hex('#ff9a1e') }); /* farther out it is cooler */ for (let i = 0; i < o.mouths; i++) blaze(s, [{ at: [0, 0, 0], h: 1, w: 0.2, bone: MOUTH + i, n: 5, m: 5, blow: 0.2, sweep: [i % 2 ? 0.6 : -0.6, -0.8] }], { sweep: [0, -1], ...paintIt });
  m = { type: `blaze-${key}` as EnemyId, bones: MOUTH + o.mouths, body: s.build(), top: 1, head: [0, 0, 1, 0], foot: [0.3, 0.3], dieDur: 1, dust: '#ffb060', dust2: '#ff5a24', half: 0.5,
    pose(r, v0) {
      const v = v0 as Flames, f = v.f, tw = Math.floor(v.clock * 12 + 1e-4) % 24, t = v.clock; r.root(0, 0, 0, 0, 0, 0, 0, 1); r.root(BOWL, f.bowl.x, f.bowl.y, f.bowl.z, f.bowlYaw, 0, 0, Math.max(0.001, f.bowlK)); r.root(JET, f.jet.x, f.jet.y, f.jet.z, f.yaw, Math.PI / 2 + f.pitch, 0, Math.max(0.001, f.wide)); const L = f.len / Math.max(0.05, f.wide); // the fan is in true angles: a long breath is no narrower than a short one
      B.forEach((q, i) => { const j = FLAMES + i; if (f.bowlK < 0.02) return r.hide(j); const a = h1(tw + i * 7.3), b = h1(tw * 1.7 + i * 3.1 + 5); r.joint(j, BOWL, q.at[0], q.at[1], q.at[2], f.lean + (b - 0.5) * 0.14, 0, (a - 0.5) * 0.18 + 0.06 * Math.sin(t * 3.1 + i), 0, 0, 0, 0.92 + 0.16 * (1 - a), 0.86 + 0.34 * a + 0.08 * Math.sin(t * 6.2 + i * 2.1), 1); });
      SPRAY.forEach((q, i) => { const j = BREATH + i; if (f.len < 0.02) return r.hide(j); const a = h1(tw + i * 5.9 + 40), b = h1(tw * 1.3 + i * 4.7 + 9); const g = FAN[i] * f.fan + (a - 0.5) * 0.09, y = q.at[1] * L; r.joint(j, JET, q.at[0], q.at[1], q.at[2], (b - 0.5) * 0.08, 0, g, -Math.sin(g * 0.8) * y, Math.cos(g * 0.8) * y - q.at[1], 0, (0.9 + 0.2 * (1 - a)) * (i > 4 ? 1.25 : 1), (0.84 + 0.3 * a) * L, 1); });
      for (let i = 0; i < o.mouths; i++) { const q = f.mouths[i], a = h1(tw + i * 3.7 + 11); if (!q || q.k < 0.02) { r.hide(MOUTH + i); continue; } r.root(MOUTH + i, q.x, q.y, q.z, q.a, 1.16 + 0.1 * (a - 0.5), 0, 0.6 + 0.5 * Math.min(1.4, q.k), q.k * (0.84 + 0.34 * a)); }
    } }; models.set(key, m); return m;
}
const FLAT = { ground: (): number => 0, time: 0 }, _i = new THREE.Matrix4();
class Blaze {
  readonly crowd = new Crowd(new Bones(), 1); readonly view = new Flames(); /** how strongly it burns, eased; seconds since it stopped */ burn = 0; off = 9; was = false;
  constructor(r: Rig, o: Burner) { const v = this.view, g = this.crowd.group; v.model = model(o); v.type = v.model.type; v.age = 9; r.root.add(g); g.matrixWorldNeedsUpdate = true; g.userData.crowd = this.crowd; r.root.addEventListener('removed', () => { const c = this.crowd; c.tex.dispose(); for (const b of c.batches.values()) b.play.geometry.dispose(); c.mats.body.dispose(); c.mats.depth.dispose(); }); }
  /** in the tower's own frame: where the point `n` is at this moment */
  at(r: Rig, n: string, v: THREE.Vector3): THREE.Vector3 { return r.at(n, v).applyMatrix4(_i.copy(r.root.matrixWorld).invert()); }
  /** is anybody in front of it? Then it burns; it takes a breath to start and a moment to stop */
  heat(f: Frame): number { const to = f.dis > 0.5 ? 0 : clamp01(Math.max(f.ramp * 3, f.nt > 0 ? 1 : 0)); if (f.dt <= 0 || f.dt > 0.2) this.burn = to; else this.burn += (to - this.burn) * (1 - Math.exp(-f.dt * (to > this.burn ? 14 : 7))); if (to > 0.5) { this.was = true; this.off = 0; } else if (this.was) this.off += f.dt; return this.burn; }
  show(r: Rig, f: Frame): void { const v = this.view, g = v.f, up = clamp01((r.age - 0.62) / 0.25) * (r.gone >= 0 ? clamp01(1 - r.gone / 0.18) : 1); /* lit when the last stone is in its place, out before it folds */ g.bowlK *= up; g.len *= up; for (const m of g.mouths) m.k *= up; v.clock = f.t; v.dt = f.dt; this.crowd.begin(); this.crowd.add(v, FLAT); this.crowd.end(); }
}
const fires = new WeakMap<Rig, Blaze>(); const fire = (r: Rig, o: Burner): Blaze => { let b = fires.get(r); if (!b) fires.set(r, (b = new Blaze(r, o))); return b; };

// ------------------------------------------------------------------ the horns of the gate
/** one horn of the gate, in the plane z = 0: thick at the foot, ringed like a ram's, its point glowing. `teeth` = spikes along the outer side, `bands` = rings of gold at these parts of its length */
function tusk(b: Make, pts: V3[], r0: number, o: { n?: number; tip?: number; teeth?: number[]; bands?: number[]; tooth?: number; pow?: number } = {}): void {
  const C = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), n = o.n ?? 15, tip = o.tip ?? 0.84, rr = (t: number): number => r0 * Math.pow(Math.max(0, 1 - t), o.pow ?? 0.62) + 0.014, P = (t: number): V3 => { const q = C.getPointAt(clamp01(t)); return [q.x, q.y, q.z]; }, run = (a: number, z: number, m: number): V3[] => Array.from({ length: m + 1 }, (_, i) => P(a + ((z - a) * i) / m));
  glaze(b, { lo: '#2f1f4c', hi: '#c2503c', k: 0.72, kh: 0.62, pow: 1.1 }, () => b.tube(R.mid, (t) => rr(t * tip) * (Math.round(t * n) % 2 ? 1.1 : 0.93), run(0, tip, n), { raw: true, seg: 7 })); glaze(b, { lo: '#e03a1c', hi: '#ffe07a', k: 0.7, kh: 0.9 }, () => b.tube(EMBER, (t) => rr(tip - 0.03 + t * (1.03 - tip)) * 1.12, run(tip - 0.03, 1, 4), { raw: true, seg: 6 }));
  const on1 = (t: number, f: (r: number) => void, tilt = 0): void => { const q = C.getPointAt(t), d = C.getTangentAt(t); b.at([q.x, q.y, q.z], () => f(rr(t)), [0, 0, -Math.atan2(d.x, d.y) + tilt]); };
  const s = Math.sign(pts[1][0]) || 1; { const k = P(0.5); b.anchor('k' + (s > 0 ? 1 : 0), k[0] - 0.08, k[1], k[2] + rr(0.5) + 0.1); } b.part('g' + (s > 0 ? 1 : 0), [0, 0, 0], () => { for (const t of [0.24, tip - 0.08]) on1(t, (q) => b.facets(GOLD, 6, [[q * 1.2, -0.05], [q * 1.34, 0], [q * 1.16, 0.06]])); }); // gold for a master
  for (const t of o.bands ?? []) on1(t, (q) => goldRing(b, q * 1.16, 0.03, 7, undefined, GOLD, 0.075)); const L = o.tooth ?? 0.34;
  for (const t of o.teeth ?? []) on1(t, (q) => b.at([0, q * 0.6, 0], () => glaze(b, { lo: '#7a4a58', hi: '#fff0d2', k: 0.7, kh: 0.9 }, () => b.facets(IVORY, 4, [[L * 0.3, 0], [L * 0.2, L * 0.5], [0.01, q * 0.4 + L]]))), -s * 1.2);
}
/** a block under a horn */
const base = (b: Make, x: number, y: number, r: number): void => glaze(b, { lo: R.glaze, k: 0.5 }, () => { b.facets(R.lo, 6, [[r * 1.72, 0, 0.5], [r * 1.6, 0.2, 0.5]], x, y, 0); b.facets(R.hi, 6, [[r * 1.6, 0.19, 0.5], [r * 1.3, 0.3, 0.5], [r * 0.8, 0.31, 0.5]], x, y, 0); });
/** a strip of crimson, split at the end, with a dark hem. Hangs from the origin */
function rag(b: Make, n: string, w: number, l: number): void { b.part(n, [0, 0, 0], () => { b.anchor(n + 'k', 0, -0.03, 0.06); b.anchor(n + 'e', 0, -l * 0.74, 0.12); const P = (u: number, v: number): V3 => [(u - 0.5) * w * (1 - 0.1 * v), -v * l * (1 - 0.16 * v * (1 - Math.abs(u * 2 - 1))), 0.05 * Math.sin(v * 5 + u)]; b.rod(OLDGOLD, 0.03, [-w * 0.6, 0.01, 0], [w * 0.6, 0.01, 0], { seg: 5 }); b.sheet(RAG, 2, 5, (u, v) => P(u, v * 0.84), { fl: (_u, v) => v * 0.5, len: [w, l] }); b.sheet(RAG2, 2, 1, (u, v) => P(u, 0.84 + v * 0.16), { fl: (_u, v) => 0.42 + v * 0.08, len: [w, l * 0.16] }); }); }
const swing = (r: Rig, f: Frame, n: string, i: number, hot: number): void => { const J = r.j(n), w = 1 - 0.9 * f.dis; J.rx = (-0.06 - 0.05 * Math.sin(f.t * 1.5 + i) - hot * (0.3 + 0.1 * Math.sin(f.t * 13 + i))) * w; J.rz = (0.06 * Math.sin(f.t * 1.2 + i * 1.7) + hot * 0.07 * Math.sin(f.t * 11 + i)) * w; };
/** a bowl of iron with coals in it, its foot on the origin */
function bowl(b: Make, r: number, h: number, legs = true): void {
  if (legs) { b.facets(R.lo, 6, [[r * 0.62, 0], [r * 0.34, h * 0.24], [r * 0.3, h * 0.5]]); } b.facets(IRON, 8, [[r * 0.26, h * 0.44, 0.5], [r * 0.82, h * 0.66, 0.5], [r, h, 0.5]]); b.facets(IRON, 8, [[r * 1.1, h * 0.94, 0.5], [r * 1.12, h * 1.02, 0.5], [r * 0.94, h * 1.04, 0.5]]); coals(b, r * 0.92, h * 0.94);
}
const coals = (b: Make, r: number, y: number, n = 7): void => { b.facets(COAL, 8, [[r, 0, 0.5], [r * 0.5, 0.03, 0.5]], 0, y, 0); b.facets(HOT, 8, [[r * 0.5, 0.03, 0.5], [0.01, 0.07, 0.5]], 0, y, 0); for (let i = 0; i < n; i++) { const a = i * 2.4, q = r * 0.82 * Math.sqrt((i + 0.4) / n), s = r * (0.2 + 0.1 * ((i * 0.618) % 1)); b.facets(i % 3 ? SOOT : COAL, 5, [[s, -0.02], [s * 0.8, s * 0.7], [0.01, s * 0.95]], Math.sin(a) * q, y, Math.cos(a) * q, 0.2); } };
/** links from the origin straight down */
const chain = (b: Make, n: number, k = 1): void => { for (let q = 0; q < n; q++) b.at([0, -(q + 0.5) * 0.15 * k, 0], () => b.at([0, 0, 0], () => b.torus(IRON, 0.062 * k, 0.02 * k, 0, 0, 0, { seg: 6, ry: 0.02 * k }), [Math.PI / 2, 0, 0], [0.7, 1, 1.4]), [0, q % 2 ? Math.PI / 2 : 0, 0]); };

// ------------------------------------------------------------------ the dragon
/** Head of a dragon, hewn: brow, deep eyes, a wedge of a snout, horns laid back in a V. It turns about the origin (the back of its skull) and looks toward +Z, about 1.1 long. Joints n, nj (jaw); alive also nl (lids), np (pupils). Anchors nm (mouth), nz (before it), ns (nostril) */
function dragon(b: Make, n: string, k: number, o: { live?: boolean; q?: number; horns?: number } = {}): void {
  const lo = hex(o.live ? '#4a1838' : '#4e2458'), hi = hex(o.live ? '#dc4c3a' : '#a98796'), pale = hex('#fff0d2'), bone = hex('#b98676'), deep = hex('#35122f'), H = o.horns ?? 1;
  b.part(n, [0, 0, 0], () => b.at([0, 0, 0], () => {
    sculpt(b, (q) => {
      const glow = hex('#ff7a3a'), skin = { col: (p: { x: number; y: number; z: number }) => mixc(mixc(lo, hi, ss(-0.16, 0.36, p.y - Math.abs(p.x) * 0.2 + p.z * 0.08)), glow, 0.55 * ss(0.03, -0.1, p.y) * ss(0.1, 0.5, p.z)) }, hole = { col: deep }, P: SdfPrim[] = [
        { d: sd.ell([0, 0.1, 0], [0.33, 0.27, 0.34]), skin }, { d: sd.cone([0, 0.07, 0.2], [0, 0.0, 0.8], 0.25, 0.15), k: 0.12, skin }, { d: sd.ell([0, 0.04, 0.84], [0.2, 0.13, 0.15]), k: 0.1, skin },
        { d: sd.mirror(sd.cone([0.08, 0.27, 0.42], [0.38, 0.36, -0.08], 0.065, 0.1)), k: 0.05, skin }, { d: sd.mirror(sd.cone([0.36, 0.0, 0.0], [0.17, -0.02, 0.56], 0.13, 0.07)), k: 0.06, skin },
        { d: (_x, y, z) => Math.max(y + 0.07, -z), cut: true, k: 0.02, skin }, { d: sd.mirror(sd.ell([0.28, 0.14, 0.36], [0.12, 0.095, 0.16], 0.5)), cut: true, k: 0.02, skin }, { d: sd.mirror(sd.ell([0.11, 0.13, 0.95], [0.055, 0.05, 0.09], 0.3, -0.5)), cut: true, k: 0.02, skin } ];
      q.sdf(P, 0.1, [[-0.62, -0.3, -0.5], [0.62, 0.52, 1.1]]);
      for (const d of [1, -1]) {
        q.ball([0.225 * d, 0.125, 0.33], [0.115, 0.09, 0.125], hole, 7, 4); q.ball([0.1 * d, 0.12, 0.93], [0.04, 0.04, 0.05], hole, 5, 3);
        horn(q, [[0.2 * d, 0.28, -0.1], [0.36 * d, 0.42 + 0.04 * H, -0.3 - 0.05 * H], [0.52 * d, 0.48 + 0.08 * H, -0.5 - 0.22 * H], [0.52 * d, 0.56 + 0.26 * H, -0.62 - 0.42 * H]], 0.12, { col: (p) => mixc(bone, pale, ss(-0.15, -0.6, p.z)) }, 0, { n: 7, m: 6, pow: 0.64 }); horn(q, [[0.38 * d, 0.02, -0.06], [0.54 * d, 0.02, -0.26], [0.6 * d, 0.1, -0.5]], 0.085, { col: (p) => mixc(bone, pale, ss(-0.1, -0.4, p.z)) }, 0, { n: 5, m: 4 });
        for (const [z, l] of [[0.9, 0.15], [0.74, 0.2], [0.57, 0.14], [0.4, 0.12]] as const) { const x = 0.17 + (0.9 - z) * 0.16; horn(q, [[x * 0.9 * d, -0.05, z], [x * 0.98 * d, -0.07 - l, z + 0.01]], 0.045, { col: pale }, 0, { n: 4, m: -2 }); }
      }
      for (let i = 0; i < 3; i++) horn(q, [[0, 0.33 - i * 0.03, 0.02 - i * 0.16], [0, 0.52 - i * 0.05, -0.14 - i * 0.2]], 0.065, { col: (p) => mixc(hi, pale, ss(0.34, 0.5, p.y)) }, 0, { n: 4, m: 3 }); horn(q, [[0, 0.13, 0.86], [0, 0.32, 0.84]], 0.06, { col: pale }, 0, { n: 5, m: 3 });
    }, o.q ?? 1);
    b.ball(HOT, [0.17, 0.09, 0.2], 0, -0.06, 0.2, { seg: 7 }); b.ball(COAL, [0.14, 0.05, 0.3], 0, -0.06, 0.5, { seg: 7 });
    for (const d of [1, -1]) if (o.live) b.at([0.235 * d, 0.145, 0.345], () => { b.ball(lit('#ffd23a', 0.34, 0.95), [0.12, 0.105, 0.085], 0, 0, 0, { seg: 9 }); b.part(n + (d > 0 ? 'p' : 'q'), [0.01 * d, 0, 0], () => b.ball(SOOT, [0.026, 0.092, 0.09], 0, 0, 0.006, { seg: 6 })); b.part(n + (d > 0 ? 'l' : 'm0'), [0, 0.11, 0], () => b.ball(paint('#b03a38'), [0.132, 0.115, 0.1], 0, -0.11, 0.004, { seg: 8 })); }, [0, 0.62 * d, 0]); else b.at([0.262 * d, 0.14, 0.4], () => b.ball(HOT, [0.085, 0.05, 0.05], 0, 0, 0, { seg: 6 }), [0, 0.6 * d, 0.3 * d]);
    b.part(n + 'j', [0, -0.09, 0.05], () => sculpt(b, (q) => {
      const skin = { col: (p: { x: number; y: number; z: number }) => mixc(lo, hi, 0.25 + 0.5 * ss(-0.2, 0.02, p.y)) }; q.loft({ path: (t) => [0, -0.05 - 0.02 * Math.sin(t * 3), -0.02 + 0.84 * t], sec: (t) => [0.27 - 0.13 * t - 0.1 * ss(0.9, 1, t), 0.045, 0.1 - 0.04 * t], n: 7, m: 8, ts: 'lin', up: [0, 1, 0] }, skin); q.loft({ path: (t) => [0, 0.0 - 0.02 * Math.sin(t * 3), 0.05 + 0.7 * t], sec: (t) => [0.18 - 0.08 * t, 0.012, 0.01], n: 5, m: 4, ts: 'lin', up: [0, 1, 0] }, { col: hex('#ff9a3a') });
      for (const d of [1, -1]) { for (const [z, l] of [[0.76, 0.17], [0.58, 0.12], [0.42, 0.1]] as const) horn(q, [[(0.13 + (0.76 - z) * 0.16) * d, -0.02, z], [(0.135 + (0.76 - z) * 0.16) * d, l, z]], 0.04, { col: pale }, 0, { n: 4, m: -2 }); horn(q, [[0.2 * d, -0.08, 0.2], [0.26 * d, -0.22, 0.06], [0.26 * d, -0.28, -0.1]], 0.05, { col: pale }, 0, { n: 4, m: 3 }); }
    }, o.q ?? 1)); b.anchor(n + 'm', 0, -0.1, 0.62); b.anchor(n + 'z', 0, -0.1, 1.62); b.anchor(n + 's', 0.11, 0.17, 1.0); b.anchor(n + 't', -0.11, 0.17, 1.0);
  }, undefined, k));
}
/** a small head for the threshold: wedge, two horns, lit mouth. Looks toward +Z, 0.9 long */
function imp(b: Make, k: number): void { b.at([0, 0, 0], () => { glaze(b, { lo: '#2f1f4c', hi: '#8a5f74', k: 0.7, kh: 0.6 }, () => b.at([0, 0.06, 0], () => b.facets(R.mid, 6, [[0.2, -0.26, 0.5], [0.3, -0.06, 0.5], [0.24, 0.18, 0.5], [0.17, 0.44, 0.5], [0.06, 0.5, 0.5]]), [Math.PI / 2, 0, 0], [1, 1, 0.9])); b.box(HOT, 0.25, 0.1, 0.16, 0, -0.08, 0.4, { edge: false, b: 0 }); b.box(R.lo, 0.3, 0.08, 0.46, 0, -0.19, 0.2, { edge: false, b: 0 }); for (const d of [1, -1]) { b.at([0.13 * d, 0.22, 0.02], () => b.facets(IVORY, 4, [[0.085, -0.05], [0.06, 0.16], [0.008, 0.38]]), [-0.62, 0, -0.16 * d]); b.facets(HOT, 4, [[0.075, -0.03], [0.01, 0.07]], 0.18 * d, 0.2, 0.16); } }, undefined, k); }

const ACT = { W: 1.1, blow: 1.5 };
/** of the great act: how far it draws back (0..1), how hard it blows (0..1) */
const wall = (r: Rig, f: Frame): [number, number] => { const a = deed(r, f, ACT.W); return a < 0 || a > 6 ? [0, 0] : [a < ACT.W ? ease(a / (ACT.W * 0.75)) : 1 - ease((a - ACT.W) / 0.12), a < ACT.W ? 0 : clamp01((a - ACT.W) / 0.1) * (1 - ease((a - ACT.W - ACT.blow) / 0.5))]; };
/** sparks: round dots torn off the fire. They swing as they rise, and go out */
function sparks(r: Rig, f: Frame, fx: Fx, n: number, y: number, rad: number, h: number, size: number): void { if (!on(r, f, fx)) return; const o = r.root.position; for (let i = 0; i < n; i++) { const q = f.t * 0.42 + i / n + f.seed * 0.31, u = q % 1, a = i * 2.4 + Math.floor(q) * 2.1, w = rad * (1 - 0.4 * u), sw = 0.16 * Math.sin(u * 9 + i); _b.set(o.x + Math.sin(a) * w + sw, o.y + y + u * (2 - u) * h, o.z + Math.cos(a) * w + sw * 0.5); fx.sprite(Q.MOTE, _b, size * 0.5 * Math.sin(Math.min(1, u * 1.1 + 0.15) * Math.PI), i % 2 ? A.pale : COL.gold, 1 - f.dis, 0, 0, 0.2); } }
interface Life { /** scale of the head */ k: number; len: number; wide: number; live: boolean; hang?: boolean; float?: boolean; /** the joint that carries it turns already */ neck?: boolean }
/** the head: follows, looks about, draws back before it blows, shakes while it blows, and shuts its mouth on the last of it */
function dragonAnim(r: Rig, f: Frame, fx: Fx, B: Blaze, n: string, o: Life): number {
  const burn = B.heat(f), d = droop(f), [dr, bl] = wall(r, f), b = Math.max(burn, bl), look = (1 - b) * (1 - f.ant) * (1 - f.dis), a = f.ant * (1 - b), J = r.j(n), snap = B.was && b < 0.5 ? kick(B.off - 0.12, 0.05, 0.3) : 0, sh = b * 0.016 * Math.sin(f.t * 43);
  const pit = Math.max(0.1, Math.min(0.62, -f.pitch || 0.3)); J.ry = (o.neck ? 0 : f.aim) + look * 0.3 * Math.sin(f.t * 0.5 + f.seed) * Math.sin(f.t * 0.23) + (o.hang ? 0.06 * Math.sin(f.t * 1.1) : 0); J.rx = (o.neck ? 0.5 : 1) * pit * (0.35 + 0.65 * b) - 0.3 * a - 0.5 * dr + d * 0.6 + sh + 0.16 * bl + look * 0.07 * Math.sin(f.t * 0.9 + f.seed) + 0.14 * snap; J.rz = look * 0.07 * Math.sin(f.t * 0.37 + 1) + d * 0.2 + (o.hang ? 0.05 * Math.sin(f.t * 1.3) : 0) + sh;
  if (o.float) { J.y = 0.08 * Math.sin(f.t * 1.2) - d * 0.5 + 0.1 * a + 0.16 * dr; J.z = -0.14 * b * Math.cos(J.ry) - 0.12 * dr; J.x = -0.14 * b * Math.sin(J.ry); } else if (o.hang) { J.x = -0.1 * b * Math.sin(J.ry); J.z = -0.1 * b * Math.cos(J.ry); J.y = d * -0.08; }
  const jaw = r.j(n + 'j'); jaw.rx = (0.1 + 0.05 * Math.sin(f.t * 1.4) + 0.3 * a + 0.46 * b + 0.12 * bl - 0.1 * snap + 0.03 * b * Math.sin(f.t * 31)) * (1 - 0.8 * f.dis) + 0.3 * dr * 0.5;
  if (o.live) { const bt = (f.t * 0.27 + f.seed * 0.3) % 1, bk = bt < 0.045 ? Math.sin((bt / 0.045) * Math.PI) : 0, lid = Math.max(0.12 + 0.2 * b, bk, f.dis * 1); for (const q of ['l', 'm0']) { const L = r.j(n + q); L.ly = Math.max(0.1, lid); } const sl = 0.03 * Math.sin(Math.floor(f.t * 0.6 + f.seed) * 2.1) * look; for (const q of ['p', 'q']) { const P = r.j(n + q); P.x = sl; P.s = 1 - 0.25 * b; } }
  // the breath comes out of its mouth and goes where the head points
  const v = B.view.f; B.at(r, n + 'm', v.jet); B.at(r, n + 'z', _b); const dx = _b.x - v.jet.x, dy = _b.y - v.jet.y, dz = _b.z - v.jet.z; v.yaw = Math.atan2(dx, dz); v.pitch = -Math.atan2(dy, Math.hypot(dx, dz)) + 0.16; v.len = b * (o.len / 1.5) * (1 + 0.45 * bl); v.wide = (0.55 + 0.45 * b) * o.wide * (1 + 0.4 * bl); v.fan = 1 + 0.25 * bl; v.pitch = Math.min(v.pitch, Math.asin(clamp01(Math.max(0.05, v.jet.y - 0.35) / Math.max(0.5, v.len * 1.62)))); // it licks along the grass and does not go into it
 
  if (on(r, f, fx)) { r.at(n + 'm', _a); const k = o.k; for (let i = 0; i < 3; i++) fx.sprite(Q.GLOW, _a, (1.15 - i * 0.3) * k * (1 + b * 0.35), i > 1 ? A.pale : A.c, (0.02 + 0.04 * f.night + 0.09 * b) * (1 - f.dis), 0, 0, -0.3);
    { const w = Math.max(snap, f.dis * 0.8, o.live ? 0.75 * (1 - b) * (0.6 + 0.4 * Math.sin(f.t * 1.4)) : 0); if (w > 0.06) for (let q = 0; q < 2; q++) { r.at(n + (q ? 's' : 't'), _a); const g = v.yaw + (q ? 0.9 : -0.9) * (q ? 1 : 1), X = Math.sin(g), Z = Math.cos(g), h = (0.5 + 0.5 * w) * k; _b.set(_a.x + X * 0.1 * k - Math.sin(v.yaw) * 0.5 * h, _a.y + 0.75 * h + 0.04 * Math.sin(f.t * 2 + q), _a.z + Z * 0.1 * k - Math.cos(v.yaw) * 0.5 * h); fx.ribbon(RB.SMOKE, _a, _b, { x: _a.x + X * 0.34 * k + Math.sin(v.yaw) * 0.2 * k, y: _a.y + 0.2 * h, z: _a.z + Z * 0.34 * k + Math.cos(v.yaw) * 0.2 * k }, 0.03 * k, 0.15 * k * w, COL.dust, 0.7 * w, q * 0.4 + f.seed * 0.3, 0.12 * k); } }
    if (dr > 0.05) { r.at(n + 'm', _a); for (let i = 0; i < 12; i++) { const u = (f.t * 1.5 + i * 0.618) % 1, g = i * 2.4, q = (1 - u) * 1.7 * k; _b.set(_a.x + Math.sin(g) * q, _a.y + Math.cos(g * 1.7) * q * 0.7, _a.z + Math.cos(g) * q); fx.sprite(Q.MOTE, _b, 0.11 * u * k, i % 2 ? A.pale : COL.gold, dr, 0, 0, 0.2); } }
    if (b > 0.3) { r.at(n + 'z', _a); for (let i = 0; i < 6; i++) { const u = (f.t * 2.1 + i * 0.37) % 1, g = v.yaw + ((i * 0.618) % 1 - 0.5) * 0.9, q = u * o.len; _b.set(_a.x + Math.sin(g) * q, Math.max(r.root.position.y + 0.2, _a.y - q * 0.3 + u * u * 0.9), _a.z + Math.cos(g) * q); fx.sprite(Q.MOTE, _b, 0.1 * (1 - u * 0.6), i % 2 ? A.pale : COL.gold, b, 0, 0, 0.1); } } }
  return b;
}

// ------------------------------------------------------------------ the tower
function make(b: Make, v: Parameters<Build>[1], road: boolean): ReturnType<Build> {
  const t = tierOf(v), br = branchOf(v), K = t === 5 ? AWAKE : 1;
  /** the ground: a foot with steps, or two halves beside the road */
  const G = (o: Parameters<typeof foot>[4], drum = 0, r0 = 0.84, r1 = 0.78): number => {
    if (road) { const h = [0, 0.3, 0.42, 0.5, 0.56, 0.56][t]; b.drop(0, () => { for (const s of [1, -1]) b.at([s * 1.9, 0, 0], () => { glaze(b, { lo: R.glaze, k: 0.6 }, () => { b.facets(R.lo, 6, [[0.62, 0, 0.5], [0.56, h * 0.62, 0.5]]); b.facets(R.hi, 6, [[0.58, h * 0.56, 0.5], [0.54, h, 0.5], [0.01, h, 0.5]]); }); if (t > 2) vein(b, A, 0.62, 0.56, 0, 0.04, h * 0.5, s); }); }); return h; }
    const y = foot(b, v, R, A, o); if (!drum) return y; b.drop(1, () => { shaft(b, R, { y, h: drum, r0, r1, skip: t === 5 ? [0, 2, 6] : [0], gold: t > 3 }); if (t >= 3) for (const i of t === 5 ? [1, 7, 2, 6] : [1, 7]) vein(b, A, r0, r1, i, y + 0.05, drum * 0.85, i); glaze(b, { lo: R.glaze, k: 0.4 }, () => b.facets(R.lo, 8, [[r1, 0, 0.5], [r1 * 1.3, 0.18, 0.5]], 0, y + drum - 0.05, 0)); slab(b, R.hi, 8, r1 * 1.34, 0.12, y + drum + 0.1, 0.04); }); return y + drum + 0.22;
  };
  const W = road ? 1.9 : 0.86, each = (f: (s: number) => void): void => { for (const s of [1, -1]) f(s); };
  if (t === 1) {
    const y = G({ marks: true, rock: 2.2, k: 0.94 }), H = road ? 2.5 : 2.3; b.drop(2, () => each((s) => { base(b, s * W, y - 0.02, 0.26); tusk(b, [[s * W, y + 0.16, 0], [s * (W + 0.28), y + H * 0.36, 0], [s * (W + 0.22), y + H * 0.66, 0], [s * (W * 0.9), y + H * 0.9, 0], [s * (W * 0.42), y + H, 0]], 0.26, { n: 13, tip: 0.8 }); })); b.drop(3, () => { b.at([-W - 0.27, y + 1.5, 0.27], () => rag(b, 's0', 0.38, 1.1), [0, -0.1, 0]); b.at([W + 0.27, y + 1.5, 0.27], () => rag(b, 's1', 0.38, 0.86), [0, 0.1, 0]); });
    const by = road ? y + 1.55 : y; b.drop(4, () => b.at([0, by, 0], () => b.part('bowl', [0, 0, 0], () => { bowl(b, 0.46, 0.66, !road); b.anchor('bm', 0, 0.68, 0); }))); if (road) b.drop(4, () => each((s) => b.at([s * 0.78, y + H - 0.02, 0], () => chain(b, 5, 0.9), [0, 0, -s * 0.62]))); b.light = { anchor: 'bm', color: A.lamp, intensity: 5, radius: 6, night: 1, flicker: 0.3 };
    return (r, f, fx) => { breathe(r, f); const B = fire(r, { row: false, mouths: 0, white: false }), q = B.view.f, burn = B.heat(f), d = droop(f); for (let i = 0; i < 2; i++) swing(r, f, 's' + i, i, burn); const J = r.j('bowl'); J.s = 1 - 0.06 * f.ant + 0.04 * burn * Math.sin(f.t * 31); J.rz = road ? 0.04 * Math.sin(f.t * 1.1) + d * 0.2 : 0;
      B.at(r, 'bm', q.bowl); q.bowlYaw = f.aim; q.bowlK = (1.16 + 0.1 * Math.sin(f.t * 2.2) - 0.36 * f.ant * (1 - burn) - 0.3 * burn) * (1 - f.dis); q.lean = 0.5 * burn - 0.25 * f.ant; q.jet.copy(q.bowl); q.jet.y += 0.16; q.yaw = f.aim; q.pitch = 0.2; q.len = burn * 1.9; q.wide = 0.6 + 0.6 * burn; q.fan = 1; B.show(r, f); beacon(r, f, fx, 'bm', A, 1.8); if (f.dis < 0.5) sparks(r, f, fx, 4, by + 0.8, 0.3, 1.5, 0.15); else if (on(r, f, fx)) { r.at('bm', _a); for (let i = 0; i < 3; i++) { const u = (f.t * 0.4 + i / 3) % 1; _b.set(_a.x + 0.1 * Math.sin(u * 5 + i), _a.y + u * 1.1, _a.z); fx.sprite(Q.PUFF, _b, 0.14 + 0.3 * u, COL.smoke ?? COL.dust, (1 - u) * 0.7, i * 0.3, u, 0.1); } } };
  }
  if (t === 2) {
    const y = G({ steps: true, k: 0.94 }, 0.3), top = road ? 3.9 : 3.72, hy = road ? 2.6 : 2.1; b.drop(2, () => each((s) => { base(b, s * W, y - 0.02, 0.25); tusk(b, [[s * W, y + 0.14, 0], [s * (W + 0.44), y + 0.86, 0], [s * (W + 0.42), y + 1.7, 0], [s * (W * 0.92), top - 0.62, 0], [s * 0.3, top - 0.16, 0], [-s * 0.1, top + 0.12, 0]], 0.25, { n: 17, tip: 0.86 }); }));
    b.drop(3, () => { b.at([0, top - 0.1, 0], () => { b.at([0, 0, 0], () => goldRing(b, 0.17, 0.045, 8, undefined, IRON, 0.14), [0, 0, Math.PI / 2]); b.part('link', [0, -0.16, 0], () => chain(b, Math.round((top - 0.26 - hy - 0.3) / 0.15))); }); b.at([-W - 0.45, y + 1.62, 0.26], () => rag(b, 's0', 0.42, 1.24), [0, -0.1, 0]); b.at([W + 0.45, y + 1.62, 0.26], () => rag(b, 's1', 0.42, 0.98), [0, 0.1, 0]); });
    if (!road) b.drop(3, () => b.at([0, y, 0], () => { b.facets(IRON, 8, [[0.4, 0, 0.5], [0.46, 0.13, 0.5], [0.4, 0.14, 0.5]]); coals(b, 0.4, 0.1, 6); })); b.at([0, hy, -0.14], () => b.drop(5, () => dragon(b, 'h', 0.98, { q: 0.84, horns: 0.35 }))); b.light = { anchor: 'hm', color: A.lamp, intensity: 5, radius: 6, night: 1, flicker: 0.3 };
    return (r, f, fx) => { breathe(r, f); const B = fire(r, { row: false, mouths: 0, white: false }), q = B.view.f, b0 = dragonAnim(r, f, fx, B, 'h', { k: 0.98, len: 3.6, wide: 0.95, live: false, hang: true }); for (let i = 0; i < 2; i++) swing(r, f, 's' + i, i, b0); r.j('link').rz = 0.04 * Math.sin(f.t * 1.3); q.bowl.set(0, y + 0.12, 0); q.bowlYaw = 0; q.lean = 0; q.bowlK = road ? 0 : (0.66 + 0.05 * Math.sin(f.t * 2.3)) * (1 - f.dis) * (1 - 0.5 * f.ant); B.show(r, f); beacon(r, f, fx, 'hm', A, 1.8); sparks(r, f, fx, 4, y + 0.3, 0.4, 1.5, 0.14); };
  }
  if (t === 3) {
    const y = G({ steps: true }, 0.46), top = road ? 4.3 : 4.34, hy = road ? 2.7 : 2.5; b.drop(2, () => each((s) => { base(b, s * W, y - 0.02, 0.28); tusk(b, [[s * W, y + 0.14, 0], [s * (W + 0.56), y + 0.92, 0], [s * (W + 0.54), y + 1.9, 0], [s * (W * 0.94), top - 0.72, 0], [s * 0.24, top - 0.26, 0], [-s * 0.3, top + 0.1, 0], [-s * 0.46, top + 0.56, 0]], 0.28, { n: 19, tip: 0.84, bands: [0.13, 0.5], teeth: [0.3, 0.4, 0.58, 0.67], tooth: 0.36 }); }));
    b.drop(3, () => { b.at([0, top - 0.1, 0], () => goldRing(b, 0.24, 0.05, 8, undefined, GOLD, 0.12), [0, 0, Math.PI / 2]); b.at([-W - 0.56, y + 1.66, 0.3], () => rag(b, 's0', 0.46, 1.4), [0, -0.1, 0]); b.at([W + 0.56, y + 1.66, 0.3], () => rag(b, 's1', 0.46, 1.12), [0, 0.1, 0]); }); if (!road) b.drop(3, () => b.at([0, y, 0], () => { b.facets(IRON, 8, [[0.46, 0, 0.5], [0.52, 0.14, 0.5], [0.46, 0.15, 0.5]]); coals(b, 0.46, 0.11, 7); }));
    b.at([0, hy, -0.2], () => b.drop(5, () => dragon(b, 'h', 1.14, { horns: 0.35 }))); b.light = { anchor: 'hm', color: A.lamp, intensity: 7, radius: 7, night: 0.9, flicker: 0.3 };
    return (r, f, fx) => { breathe(r, f); const B = fire(r, { row: false, mouths: 0, white: false }), q = B.view.f, b0 = dragonAnim(r, f, fx, B, 'h', { k: 1.14, len: 4.1, wide: 1.15, live: false, float: true }); for (let i = 0; i < 2; i++) swing(r, f, 's' + i, i, b0); q.bowl.set(0, y + 0.13, 0); q.bowlYaw = 0; q.lean = 0; q.bowlK = road ? 0 : (0.84 + 0.06 * Math.sin(f.t * 2.3)) * (1 - f.dis) * (1 - 0.5 * f.ant); B.show(r, f); beacon(r, f, fx, 'hm', A, 2); sparks(r, f, fx, 8, y + 0.3, 0.6, 2.6, 0.18); };
  }
  const live = t === 5; let y = 0;
  if (br === 1) { // ---- Dragon's Mouth
    const kh = 1.62; b.at([0, 0, 0], () => {
      y = G({ steps: true }, 0.34, 0.9, 0.84); b.drop(2, () => each((s) => { base(b, s * (W + 0.06), y - 0.02, 0.26); tusk(b, [[s * (W + 0.06), y + 0.14, 0], [s * (W + 0.52), y + 0.66, 0.02], [s * (W + 0.66), y + 1.3, 0.05], [s * (W + 0.42), y + 1.96, 0.14]], 0.27, { n: 13, tip: 0.78, bands: [0.18], teeth: [0.36, 0.54], tooth: 0.3 }); }));
      // the neck: rings of stone over a core that glows. Each joint carries the next
      const P: V3[] = road ? [[W, y, 0], [W + 0.06, y + 1.05, -0.5], [W * 0.66, y + 2.0, -0.66], [W * 0.24, y + 2.5, -0.3], [0, y + 2.5, 0.2]] : [[0, y, -0.1], [0, y + 0.86, -0.62], [0, y + 1.72, -0.66], [0, y + 2.36, -0.24], [0, y + 2.52, 0.34]], rad = [0.56, 0.5, 0.44, 0.4, 0.36];
      const seg = (i: number): void => { const a = P[i], e = P[i + 1], rel: V3 = i ? [a[0] - P[i - 1][0], a[1] - P[i - 1][1], a[2] - P[i - 1][2]] : a, D: V3 = [e[0] - a[0], e[1] - a[1], e[2] - a[2]]; b.part('k' + i, rel, () => {
        b.rod(COAL, rad[i] * 0.78, [0, 0, 0], D, { seg: 7, r2: rad[i + 1] * 0.78 }); const m = 3; for (let q = 0; q < m; q++) { const u = (q + 0.5) / m, r1 = rad[i] + (rad[i + 1] - rad[i]) * u, bx = Math.sin(((i + u) / 4) * Math.PI) * 0.0, c: V3 = [D[0] * u + bx, D[1] * u, D[2] * u], l = Math.hypot(...D) / m, pit = Math.atan2(D[2], D[1]), roll = -Math.atan2(D[0], Math.hypot(D[1], D[2])); b.at(c, () => { glaze(b, { lo: '#3a2454', hi: '#b89a96', k: 0.5, kh: 0.5, facet: 0.2 }, () => b.facets(q % 2 ? R.mid : R.lo, 7, [[r1 * 0.82, -l * 0.42], [r1 * 1.08, -l * 0.12], [r1 * 1.0, l * 0.24], [r1 * 0.8, l * 0.36]])); b.at([0, 0, -r1 * 0.86], () => glaze(b, { lo: '#7a4a58', hi: '#fff0d2', k: 0.7, kh: 0.9, dir: [0, 0, -1] }, () => b.facets(IVORY, 4, [[r1 * 0.34, 0], [r1 * 0.22, r1 * 0.5], [0.01, r1 * 1.0]])), [-1.9, 0, 0]); }, [pit, 0, roll]); }
        if (i < 3) seg(i + 1); else b.at(D, () => dragon(b, 'h', kh, { live, q: live ? 1.12 : 1 }));
        if (i === 2) b.at([D[0] * 0.2, D[1] * 0.2, D[2] * 0.2], () => { b.at([0, 0, 0], () => { b.torus(RAG, rad[2] * 1.12, 0.13, 0, 0, 0, { seg: 9, ry: 0.15 }); }, [Math.atan2(D[2], D[1]), 0, 0.1]); each((s) => b.at([s * rad[2] * 0.7, 0, -rad[2] * 1.05], () => b.part(s > 0 ? 'f0' : 'f1', [0, 0, 0], () => { const l = s > 0 ? 2.1 : 1.6, F = (u: number, w: number): V3 => [s * (0.2 * w + 0.16 * Math.sin(w * 5)) + (u - 0.5) * 0.3 * (1 - 0.1 * w), 0.14 * Math.sin(w * 6 + s) - w * 0.25 + (u - 0.5) * 0.16, -w * l]; b.sheet(RAG, 2, 7, (u, w) => F(u, w * 0.88), { fl: (_u, w) => w * 0.8, len: [0.34, l] }); b.sheet(RAG2, 2, 1, (u, w) => F(u, 0.88 + w * 0.12), { fl: (_u, w) => 0.7 + w * 0.1, len: [0.34, l * 0.12] }); }))); });
      }); };
      b.drop(4, () => seg(0)); if (!road) b.drop(3, () => b.at([0, y, 0], () => goldRing(b, 0.7, 0.045, 8, undefined, GOLD, 0.1)));
    }, undefined, K);
    if (live) awaken(b, A, R, { y: 6.16, r: 0.62, waist: road ? 0 : 1.75, stones: road ? 0 : 5, wr: 1.9, crown: flameCrown(b) }); else b.light = { anchor: 'hm', color: A.lamp, intensity: 8, radius: 8, night: 0.8, flicker: 0.3 };
    return (r, f, fx) => {
      breathe(r, f); const B = fire(r, { row: false, mouths: 0, white: live }), q = B.view.f, b0 = dragonAnim(r, f, fx, B, 'h', { k: kh * K, len: (live ? 5.2 : 4.6) * K, wide: 1.55 * K, live, neck: true }), d = droop(f), [dr] = wall(r, f), a = Math.max(f.ant * (1 - b0) * 0.7, dr), br2 = Math.sin(f.t * 1.1 + f.seed), sn = (1 - f.dis) * (1 - b0);
      const k0 = r.j('k0'), k1 = r.j('k1'), k2 = r.j('k2'), k3 = r.j('k3'); (road ? k3 : k0).ry = f.aim; k0.rx = -0.16 * a + 0.1 * b0 + 0.02 * br2 + d * 0.1; k1.rx = -0.2 * a + 0.12 * b0 + 0.03 * br2 + d * 0.16; k2.rx = -0.12 * a + 0.12 * b0 - 0.03 * Math.sin(f.t * 1.1 + 1) + d * 0.3; k3.rx = 0.24 * a - 0.1 * b0 + 0.02 * br2 + d * 0.3; k1.rz = 0.05 * sn * Math.sin(f.t * 0.7); k2.rz = 0.06 * sn * Math.sin(f.t * 0.7 - 0.8); k3.ry += 0.14 * sn * Math.sin(f.t * 0.43 + 2);
      for (let i = 0; i < 2; i++) { const F = r.j('f' + i); F.ry = (i ? 1 : -1) * (0.1 + 0.16 * Math.sin(f.t * 1.5 + i) + b0 * 0.12 * Math.sin(f.t * 12 + i)); F.rx = -0.1 * Math.sin(f.t * 1.8 + i * 2) - 0.25 * b0 - d * 0.8 + 0.05; }
      q.bowlK = 0; B.show(r, f); if (live) { awakenAnim(r, f, fx, A); crowned(r, f, 0.6); } else beacon(r, f, fx, 'hm', A, 2.2); sparks(r, f, fx, 6, y * K + 0.2, 0.9 * K, 2.4, 0.18);
    };
  }
  // ---- Line of Fire
  const HEADS = road ? 8 : 5, MID = (HEADS - 1) / 2, kh = live ? 1.5 : 1.36, top = 3.66, hy = 3.86; b.at([0, 0, 0], () => {
    y = G({ steps: false }, road ? 0 : 0.2, 0.9, 0.86); b.drop(2, () => each((s) => { base(b, s * (W + 0.1), y - 0.02, 0.3); tusk(b, [[s * (W + 0.1), y + 0.14, 0], [s * (W + 0.6), y + 0.9, 0], [s * (W + 0.62), y + 1.72, 0], [s * (W + 0.3), top - 0.66, 0], [s * (road ? 0.9 : 0.5), top - 0.22, 0], [s * 0.18, top + 0.02, 0.02]], 0.3, { n: 19, tip: 0.94, bands: [0.14, 0.62], teeth: [0.3, 0.42, 0.54], tooth: 0.4, pow: 0.4 }); }));
    b.drop(3, () => { glaze(b, { lo: R.glaze, k: 0.4 }, () => b.facets(R.mid, 7, [[0.16, -0.28], [0.36, -0.1], [0.4, 0.06], [0.28, 0.16]], 0, top, 0)); b.at([-W - 0.64, y + 1.56, 0.34], () => rag(b, 's0', 0.48, 1.34), [0, -0.1, 0]); b.at([W + 0.64, y + 1.56, 0.34], () => rag(b, 's1', 0.48, 1.06), [0, 0.1, 0]); });
    // the threshold: a broad step bent round the front, its edge full of heads
    const arc = (r0: number, r1: number, a: number, m = 10): V2[] => { const q: V2[] = []; for (let i = 0; i <= m; i++) { const g = -a + (2 * a * i) / m; q.push([Math.sin(g) * r1, -Math.cos(g) * r1]); } for (let i = m; i >= 0; i--) { const g = -a + (2 * a * i) / m; q.push([Math.sin(g) * r0, -Math.cos(g) * r0]); } return q; };
    if (!road) b.drop(4, () => { glaze(b, { lo: R.glaze, k: 0.5 }, () => b.at([0, 0.18, 0], () => b.ext(R.lo, arc(0.8, 1.4, 1.5), 0.36, { b: 0.05 }), [-Math.PI / 2, 0, 0])); b.at([0, 0.38, 0], () => b.ext(R.hi, arc(0.8, 1.46, 1.52), 0.1, { b: 0.03 }), [-Math.PI / 2, 0, 0]); b.at([0, 0.44, 0], () => b.ext(COAL, arc(1.12, 1.24, 1.4), 0.03, { b: 0 }), [-Math.PI / 2, 0, 0]); b.at([0, 0.45, 0], () => b.ext(HOT, arc(1.16, 1.2, 1.38), 0.03, { b: 0 }), [-Math.PI / 2, 0, 0]); });
    for (let i = 0; i < HEADS; i++) { const u = i - MID, a = road ? (i % 4 - 1.5) * 0.5 : u * 0.58, x = road ? (i < 4 ? -1.9 : 1.9) : 0, q = road ? 0.6 : live ? 1.24 : 1.34; b.at([x + Math.sin(a) * q, 0.3, Math.cos(a) * q], () => b.drop(4 + (i % 2), () => { b.part('i' + i, [0, 0, 0], () => imp(b, road ? 0.56 : 1.0)); b.anchor('i' + i, 0, -0.02, 0.34); }), [0, a, 0]); }
    if (!road) b.drop(3, () => { b.at([0, y, 0], () => b.facets(SOOT, 8, [[0.74, -0.01, 0.5], [0.7, 0.05, 0.5], [0.01, 0.05, 0.5]])); for (let i = 0; i < 9; i++) { const x = (i - 4) * 0.16; b.facets(i % 2 ? COAL : SOOT, 5, [[0.13, 0], [0.1, 0.1], [0.01, 0.14]], x, y + 0.03, 0.1 * Math.sin(i * 2.3), 0.2); } });
    b.at([0, hy, -0.24], () => b.drop(5, () => dragon(b, 'h', kh, { live, horns: 1.1, q: live ? 0.94 : 0.84 })));
  }, undefined, K);
  if (live) awaken(b, A, R, { y: (hy + 0.35) * K, r: 1.0, waist: road ? 0 : 2.3, stones: road ? 0 : 3, wr: 1.94, crown: ray(b) }); if (live) b.light = { anchor: 'hm', color: A.lamp, intensity: 9, radius: 8, night: 0.8, flicker: 0.3 }; else b.light = { anchor: 'hm', color: A.lamp, intensity: 8, radius: 8, night: 0.8, flicker: 0.3 };
  return (r, f, fx) => {
    breathe(r, f); const B = fire(r, { row: true, mouths: HEADS, white: live }), q = B.view.f, b0 = dragonAnim(r, f, fx, B, 'h', { k: kh * K, len: 4.2 * K, wide: 1.25 * K, live, float: true }), [dr, bl] = wall(r, f), s = f.shot, run = s < 1.6 ? clamp01(s / 0.07) * (1 - ease((s - 0.75) / 0.8)) : 0; for (let i = 0; i < 2; i++) swing(r, f, 's' + i, i, Math.max(b0, run));
    q.bowl.set(0, (y + 0.06) * K, 0); q.bowlYaw = 0; q.lean = 0; q.bowlK = (road ? 0 : 1) * K * (0.9 + 0.05 * Math.sin(f.t * 1.9) - 0.34 * f.ant - 0.3 * dr + 0.3 * kick(s, 0.06, 0.4) + 0.4 * bl) * (1 - f.dis);
    for (let i = 0; i < HEADS; i++) { const late = Math.abs(i - MID) * 0.04, e = s - late, go = e < 1.6 && e > 0 ? clamp01(e / 0.07) * (1 - ease((e - 0.7) / 0.8)) : 0, J = r.j('i' + i); J.z = 0; J.rx = -0.16 * f.ant + 0.1 * go; J.s = 1 + 0.1 * kick(e, 0.04, 0.2); B.at(r, 'i' + i, _b); const m = (q.mouths[i] ??= { x: 0, y: 0, z: 0, a: 0, k: 0 }); m.x = _b.x; m.y = _b.y; m.z = _b.z; m.a = road ? (i % 4 - 1.5) * 0.5 : (i - MID) * 0.58; m.k = K * (0.3 + 0.05 * Math.sin(f.t * 2.7 + i) + 1.5 * go + 1.3 * bl) * (1 - f.dis) * (1 - 0.6 * f.ant * (1 - go)); }
    B.show(r, f); if (live) { awakenAnim(r, f, fx, A); const C = r.j('crown'), H = r.j('h'); C.rx = 1.25; C.rz = 0; C.ry = 0; C.x = -0.75 * Math.sin(H.ry) + H.x; C.z = -0.85 * Math.cos(H.ry) + H.z; C.y += H.y; r.j('star').s = 0.001; } else beacon(r, f, fx, 'hm', A, 2.2); sparks(r, f, fx, 8, y * K + 0.5, 0.7 * K, 2.6, 0.18);
  };
}
/** the crown hangs over the head and goes where it goes */
const crowned = (r: Rig, f: Frame, q: number): void => { const a = f.aim, C = r.j('crown'), S = r.j('star'); C.x += Math.sin(a) * q; C.z += Math.cos(a) * q; S.x += Math.sin(a) * q; S.z += Math.cos(a) * q; C.rx += 0.12 * Math.cos(a); C.rz -= 0.12 * Math.sin(a); };
/** the crown of an awakened one: still flames, large and small */
const flameCrown = (b: Make) => (i: number, big: boolean): void => { const h = big ? 0.78 : 0.48, w = big ? 0.15 : 0.11, s = i % 4 < 2 ? 1 : -1; glaze(b, { lo: '#d81e24', hi: '#ffd84a', k: 0.85, kh: 1 }, () => b.ext(EMBER, ([[-0.7, -0.08], [-1, 0.16], [-0.66, 0.42], [-0.7, 0.62], [-0.2, 0.5], [0.34, 1], [0.5, 0.56], [0.96, 0.26], [0.66, -0.08]] as V2[]).map(([x, y]) => [x * w * s, y * h] as V2), 0.06, { b: 0 })); };

/** the wheel of fire behind the living head over the gate: plain tongues that all lean the same way, so that it seems to turn */
const ray = (b: Make) => (_i: number, big: boolean): void => { const h = big ? 0.72 : 0.42, w = big ? 0.19 : 0.14; b.at([0, 0, 0], () => glaze(b, { lo: '#c2182e', hi: '#ffa63a', k: 0.9, kh: 0.8 }, () => b.ext(EMBER, ([[-1, -0.06], [-0.92, 0.24], [-0.4, 0.56], [0.7, 1], [0.52, 0.62], [0.86, 0.3], [0.9, -0.06]] as V2[]).map(([x, y]) => [x * w, y * h] as V2), 0.07, { b: 0 })), [1.3, 0, 0]); };

export const brazier: Build = (b, v) => worn(make(b, v, false));
/** across a road: Design key `brazier:road` */
export const brazierRoad: Build = (b, v) => worn(make(b, v, true));
/** gold on the horns and a strip in the owner's colour on each, for whoever has mastered it */
function worn(A: ReturnType<Build>): ReturnType<Build> { return (r, f, fx) => { A(r, f, fx); gilded(r, f, ['g0', 'g1']); for (let i = 0; i < 2; i++) if (r.d.anchors[`s${i}k`]) sash(r, f, fx, 's' + i); else colours(r, f, fx, 'k' + i, 0.85, 0.15, i, 1); }; }
const OWN = new THREE.Color();
/** the owner's strip down the middle of a banner; it swings with it */
function sash(r: Rig, f: Frame, fx: TowerFx | null, n: string): void { if (!f.gold || !on(r, f, fx)) return; r.at(n + 'k', _a); r.at(n + 'e', _b); OWN.setHex(f.color); fx.ribbon(RB.THREAD, _a, _b, { x: (_a.x + _b.x) / 2, y: (_a.y + _b.y) / 2, z: (_a.z + _b.z) / 2 + 0.05 }, 0.14, 0.14, OWN, 1, 0.3, 0); }
