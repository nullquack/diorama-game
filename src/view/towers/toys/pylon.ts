/**
 * Ley Pylon (`pylon`): a slim four-sided stone, of black basalt, with a gap before the top and a light in the gap. Round it a rope of hemp, thick as a leg, with folded paper that the hum keeps moving: nobody else wears rope.
 * It has no colour of its own. Four crystals stand on posts at its corners: fire, frost, storm, wild (`e1`…`e4`). The chosen one flies up into the gap, grows, and its colour runs down the grooves of the stone; the others wait, small.
 * 1 a stone and four posts · 2 the top is cleft in two halves of unequal height, the crystal hangs in the cleft · 3 the top third has broken off and floats, askew, with a wide gap
 * 4a Ley Knot: three long stones lean together and cross, tied where they meet, like the poles of a tent, and high over them hangs a crystal as large as a Warden · 4b Surge: the stone has come apart in slabs that twist, eight splinters run round it
 * 5a the crystal is twice as large and wears the rope itself: a halo of hemp with paper all round that floats about it · 5b the tower is a twisting stair of five slabs, and crystals of all four kinds stand in a crown over it. From both, arcs of light stand to every tower they help; in the great act they drop to the ground and sweep.
 * The view gives: `tower.mode` 0…3 = which element (without a tower: `mode` in the frame), `targets`/`nt` = the towers it helps, `boost` = how fast 4b runs. waking as in leyden.ts.
 */
import type { Make, V3 } from '../make';
import { cloth, paint } from '../paint';
import { Q, R as RB, type TowerFx } from '../fx';
import type { Build, Frame, Rig } from '../rig';
import { TAU, boing, clamp01, droop, ease, kick } from './common';
import { _a, _b, _c, on } from './play';
import { halo, landed, wake, wakeAnim, wound, type Act } from './leyden';
import { AWAKE, GOLD, LIGHT, branchOf, crystal, face, foot, glaze, lit, out, tierOf, type Light, type Quarry } from './masonry';
import * as THREE from 'three';

/** black basalt, smoothed by hands: neutral, so that all four colours glow on it */
const BASALT: Quarry = { hi: paint('#b3adb4'), mid: paint('#7d7784'), lo: paint('#5a5564'), dark: paint('#1d1a26'), foot: paint('#736c78'), foot2: paint('#625c68'), glaze: '#2e2350' };
/** light that is nobody's: cream, like paper with a lamp behind it */
const PEARL: Light = { deep: '#b98a72', mid: '#ffe4c4', tip: '#fffaf0', c: new THREE.Color('#ffe4c4'), pale: new THREE.Color('#fffaf0'), lamp: '#ffe6cc' };
const EL: readonly Light[] = [LIGHT.ember, LIGHT.frost, LIGHT.storm, LIGHT.wild], HEMP = cloth('#f1e3bd', 0.35), PAPER = paint('#ffffff', 0.1);
type Ley = Act & { mode?: number };
/** corner i of four, seen from above: 0 front left, then round */
const corner = (i: number): number => -Math.PI / 4 - (i * Math.PI) / 2;

// ------------------------------------------------------------------ parts
/** rope of two strands, lying round a stone with four sides (half width a). r = how thick */
function rope(b: Make, y: number, a: number, r: number, twist = 11): void {
  for (const s of [0, 1]) { const P: V3[] = [], n = 44; for (let i = 0; i < n; i++) { const q = (i / n) * TAU, c = Math.cos(q), d = Math.sin(q), k = (a + r * 0.9) * Math.pow(Math.pow(Math.abs(c), 5) + Math.pow(Math.abs(d), 5), -0.2), w = q * twist + s * Math.PI; P.push([d * (k + Math.cos(w) * r * 0.55), y + Math.sin(w) * r * 0.55, c * (k + Math.cos(w) * r * 0.55)]); } glaze(b, { lo: '#b07a5a', k: 0.75, pow: 0.7 }, () => b.tube(HEMP, r * 0.66, P, { closed: true, raw: true, seg: 5 })); }
}
/** folded paper hanging from the rope on face i, two strips. Joint `name` */
function papers(b: Make, name: string, i: number, a: number, y: number, k = 1, n = 2): void { const q = (i * Math.PI) / 2; b.at([Math.sin(q) * (a + 0.17), y, Math.cos(q) * (a + 0.17)], () => b.part(name, [0, 0, 0], () => { for (let s = 0; s < n; s++) b.at([n > 1 ? (s - 0.5) * a * 1.15 : 0, 0, 0], () => { for (let j = 0; j < 4; j++) b.at([(j % 2 ? 0.055 : -0.055) * k, -(0.07 + j * 0.155) * k, 0.012 * j], () => b.box(PAPER, 0.2 * k, 0.21 * k, 0.018, 0, -0.1 * k, 0, { b: 0 }), [0, j % 2 ? 0.5 : -0.5, j % 2 ? 0.32 : -0.32]); }); }), [0, q, 0]); }
/** tassel of the rope */
const tassel = (b: Make, x: number, y: number, z: number, l: number): void => { b.ball(HEMP, 0.075, x, y, z, { seg: 7 }); glaze(b, { lo: '#b07a5a', k: 0.6 }, () => b.facets(HEMP, 7, [[0.1, -l], [0.085, -l * 0.5], [0.045, -0.04]], x, y, z)); };
/** the knot itself: three bights of the same rope, lying over each other like fingers */
const knot = (b: Make, x: number, y: number, z: number): void => glaze(b, { lo: '#b07a5a', k: 0.7, pow: 0.7 }, () => { for (const [q, l, w, o] of [[0.7, 0.3, 0.1, 0.02], [-0.7, 0.3, 0.1, 0.09], [Math.PI / 2, 0.2, 0.085, 0.17]]) b.at([x, y, z + o], () => { for (const s of [-0.5, 0.5]) b.tube(HEMP, (t) => w * 0.72 * (0.7 + 0.3 * Math.sin(t * Math.PI)), [-1, -0.5, 0, 0.5, 1].map((u) => [u * l, s * w * 1.25, 0.15 * (1 - u * u)] as V3), { seg: 6 }); }, [0, 0, q]); });
/** the stone: four sides, [corner radius, height]… from y up */
const stone = (b: Make, R: Quarry, P: readonly (readonly [number, number])[], y: number, k = 0.62): void => glaze(b, { lo: R.glaze, k, hi: '#ece0da', kh: 0.42, pow: 0.9 }, () => b.facets(R.mid, 4, [...P.map(([r, h]) => [r, h, 0.5] as [number, number, number]), [0.01, P[P.length - 1][1] + 0.02, 0.5]], 0, y, 0, 0.05));
/** what the grooves look like on one wall, w wide and h high, from the ground up: a stem that forks twice. Strokes [x0 y0 x1 y1] */
const LINES = (w: number, h: number): [number, number, number, number][] => [[0, 0, 0, h * 0.3], [0, h * 0.3, -w * 0.5, h * 0.46], [-w * 0.5, h * 0.46, -w * 0.5, h * 0.8], [0, h * 0.3, w * 0.42, h * 0.42], [w * 0.42, h * 0.42, w * 0.42, h]];
/** grooves on n walls of a stone: dark where no light runs, and one set for each element on the joints k1…k4, of which one shows. `put(i, f)` stands on wall i */
function grooves(b: Make, R: Quarry, n: number, w: number, h: number, put: (i: number, f: () => void) => void, tag = ''): void {
  const draw = (S: Parameters<Make['stick']>[0], t: number, z: number): void => { for (let i = 0; i < n; i++) put(i, () => { LINES(w, h).forEach(([x0, y0, x1, y1]) => b.stick(S, t, [x0 * (i % 2 ? -1 : 1), y0, z], [x1 * (i % 2 ? -1 : 1), y1, z], { d: 0.05, edge: false, b: 0 })); }); };
  draw(R.dark, 0.085, 0.0); EL.forEach((c, m) => b.part(`k${m + 1}${tag}`, [0, 0, 0], () => draw(lit(c.mid, 0.5, 0.85), 0.055, 0.02)));
}
/** the four posts; where a crystal stands on each comes back */
function posts(b: Make, R: Quarry, y: number, r: number, h: number): V3[] { return EL.map((c, i) => { const a = corner(i), x = Math.sin(a) * r, z = Math.cos(a) * r, p: V3 = [x, y + h + 0.24, z]; b.at([x, y, z], () => { glaze(b, { lo: R.glaze, k: 0.6 }, () => b.facets(R.lo, 4, [[0.2, -0.2, 0.5], [0.15, h * 0.8, 0.5], [0.2, h * 0.86, 0.5], [0.19, h, 0.5]])); b.lathe(R.dark, [[0, 0], [0.12, 0]], 0, h + 0.004, 0, { seg: 8, edge: false }); }, [0, a, 0]); return p; }); }

/** the four crystals e1…e4, made as large as the chosen one and where it hangs, so that the height of the tower counts it */
const stones = (b: Make, gap: V3, size: number): void => EL.forEach((c, i) => b.at(gap, () => b.part('e' + (i + 1), [0, 0, 0], () => crystal(b, c, 0.56 * size, 0.125 * size, { float: true, glow: 0.16, idle: 0.5 }))));

// ------------------------------------------------------------------ life
interface State { /** 0…1 how far up each crystal is */ u: number[]; m: number; /** seconds since the choice changed */ sw: number; fan: number }
const states = new WeakMap<Rig, State>();
/** the four crystals: one up in the gap, turning, the others on their posts; the grooves in its colour. Gives the state back */
function choose(r: Rig, f: Ley, P: readonly V3[], gap: V3, size: number, tags: readonly string[]): State {
  const m = Math.max(0, Math.min(3, f.tower?.mode ?? f.mode ?? 0)); let s = states.get(r); if (!s) { s = { u: [0, 1, 2, 3].map((i) => +(i === m)), m, sw: 99, fan: 0 }; states.set(r, s); } if (s.m !== m) { s.m = m; s.sw = 0; } else s.sw += f.dt; if (f.dt <= 0) { s.u = s.u.map((_, i) => +(i === m)); s.sw = 99; }
  const d = droop(f), w = wound(f); for (let i = 0; i < 4; i++) {
    s.u[i] += (+(i === m) - s.u[i]) * Math.min(1, f.dt * 4.2); const u = ease(clamp01(s.u[i])), e = r.j('e' + (i + 1)), p = P[i], a0 = corner(i), R0 = Math.hypot(p[0], p[2]), a = a0 + (1 - u) * u * 5, q = R0 * (1 - u) + Math.sin(u * Math.PI) * 0.35;
    e.x = Math.sin(a) * q - gap[0] * (1 - u); e.z = Math.cos(a) * q - gap[2] * (1 - u); e.y = (p[1] - gap[1]) * (1 - u) + Math.sin(u * Math.PI) * 0.3 + 0.05 * Math.sin(f.t * 1.4 + i * 1.7) * (0.35 + u) - d * (0.1 + 0.34 * u); e.s = ((0.72 + (size - 0.72) * u) / size) * (1 + 0.2 * kick(s.sw - 0.5, 0.06, 0.3) * u + 0.06 * u * Math.sin(f.t * 2.2) * 0.5 + 0.1 * w * u); e.ry = f.spin * (0.25 + 0.7 * u) + i; e.rz = d * 0.3 * (i % 2 ? 1 : -1);
    for (const t of tags) r.j(`k${i + 1}${t}`).s = Math.max(0.001, +(s.u[i] > 0.5) * (1 - f.dis));
  }
  r.data.charge = Math.max(r.data.charge, clamp01(0.62 + 0.14 * Math.sin(f.t * 2.1 + f.seed) + 0.5 * kick(s.sw - 0.45, 0.06, 0.5)) * (1 - f.dis)); r.data.heat = Math.max(r.data.heat * 0.3, w * (1 - f.dis)); return s;
}
/** paper never hangs still: a trembling from the hum under a slow swing */
function flutter(r: Rig, f: Frame, names: readonly string[], k = 1): void { const d = droop(f); names.forEach((n, i) => { const p = r.j(n); p.rx = -(0.1 + 0.08 * Math.sin(f.t * 1.3 + i * 1.9) + 0.035 * k * Math.sin(f.t * 17 + i * 2.3)) * (1 - d); p.rz = 0.07 * Math.sin(f.t * 1.7 + i) * (1 - d * 0.7); }); }
/** what runs between the pylon and those it helps: thin light along the ground (3), from the awakened an arc through the air that drops and sweeps in the act */
function ley(r: Rig, f: Ley, fx: TowerFx | null, c: Light, from: string, arcs: boolean, ground: boolean, a: number): void {
  if (!on(r, f, fx)) return; const k = 1 - f.dis, o = r.root.position, sweep = a < 1.5 ? 1 : 0, w = wound(f), up = a < 1.5 ? 1 - ease(Math.min(1, a / 0.14)) : ease(clamp01((a - 1.5) / 0.5)); r.at(from, _a);
  for (let i = 0; i < f.nt; i++) { const t = f.targets[i], dx = t.x - o.x, dz = t.z - o.z, l = Math.hypot(dx, dz) || 1, nx = dz / l, nz = -dx / l;
    if (ground) { _b.set(o.x + (dx / l) * 1.15, o.y + 0.07, o.z + (dz / l) * 1.15); _c.set(t.x - (dx / l) * 1.0, o.y + 0.07, t.z - (dz / l) * 1.0); fx.ribbon(RB.BEAM, _b, _c, null, 0.045, 0.045, c.c, (0.5 + 0.15 * Math.sin(f.t * 2 + i)) * k, i); for (let j = 0; j < 2; j++) { const u = (f.t * 0.55 + j * 0.5 + i * 0.3) % 1; _b.set(o.x + (dx / l) * (1.15 + u * (l - 2.15)), o.y + 0.1, o.z + (dz / l) * (1.15 + u * (l - 2.15))); fx.sprite(Q.MOTE, _b, 0.1 * Math.sin(u * Math.PI), c.pale, k, 0, 0, 0.15); } }
    if (arcs) { const y1 = t.y + 1.5 * up + 0.35, s = sweep ? Math.sin(a * TAU * 2 + i) * 1.05 * Math.sin((a / 1.5) * Math.PI) : 0.12 * Math.sin(f.t * 1.1 + i * 2), h = up * (Math.max(_a.y, y1) + 1.2 + 0.5 * w) + (1 - up) * 0.2; _b.set(t.x, y1, t.z); const A = { x: _a.x, y: _a.y * up + (o.y + 0.45) * (1 - up), z: _a.z }; _c.set((A.x + t.x) / 2 + nx * s * 2, h, (A.z + t.z) / 2 + nz * s * 2);
      const b = 0.06 + 0.05 * w + 0.15 * sweep; fx.ribbon(RB.BEAM, A, _b, _c, b, b * 0.22, c.c, (0.8 + 0.2 * sweep) * k, i); if (sweep || w > 0.2) { fx.ribbon(RB.ARC, A, _b, _c, b * 0.8, b * 0.12, c.pale, k, i * 0.37, 0.22); fx.sprite(Q.MOTE, _b, b * 0.5, c.pale, k, 0, 0, 0.2); } if (sweep && a > 0.1) for (let j = 1; j < 5; j++) { const u = j / 5, v = 1 - u, h = 0.35 + 0.5 * Math.abs(Math.sin(a * 23 + j * 2.3 + i)); _d.set(A.x * v * v + 2 * _c.x * u * v + t.x * u * u, o.y + 0.05, A.z * v * v + 2 * _c.z * u * v + t.z * u * u); _e.set(_d.x + nx * Math.cos(a * TAU * 2 + i) * 0.5, _d.y + h, _d.z + nz * Math.cos(a * TAU * 2 + i) * 0.5); fx.ribbon(RB.THREAD, _d, _e, null, 0.13, 0.01, j % 2 ? c.c : c.pale, 0.9 * k * Math.sin(Math.min(1, a / 1.5) * Math.PI), j); } for (let j = 0; j < 3; j++) { const u = (f.t * (0.4 + sweep) + j / 3 + i * 0.21) % 1, v = 1 - u; _b.set(A.x * v * v + 2 * _c.x * u * v + t.x * u * u, A.y * v * v + 2 * _c.y * u * v + y1 * u * u, A.z * v * v + 2 * _c.z * u * v + t.z * u * u); fx.sprite(Q.MOTE, _b, 0.11 * Math.sin(u * Math.PI) + 0.05 * sweep, c.pale, k, 0, 0, 0.2); } } }
}
const _d = new THREE.Vector3(), _e = new THREE.Vector3();
/** small things in the air: sparks that climb the stone, a ring when the choice changes, a glow at night */
function hum(r: Rig, f: Ley, fx: TowerFx | null, s: State, c: Light, at: string, y0: number, h: number, rad: number, size: number): void {
  if (!on(r, f, fx)) return; const k = 1 - f.dis, o = r.root.position, w = wound(f); for (let i = 0; i < 6; i++) { const q = f.t * (0.35 + w) + i / 6, u = q % 1, a = i * 2.1 + u * 2.4 + Math.floor(q); _b.set(o.x + Math.sin(a) * rad * (1 - u * 0.5), o.y + y0 + u * h, o.z + Math.cos(a) * rad * (1 - u * 0.5)); fx.sprite(Q.MOTE, _b, (i % 2 ? 0.055 : 0.08) * Math.sin(u * Math.PI), i % 2 ? c.c : c.pale, k, 0, 0, 0.15); }
  r.at(at, _a); if (s.sw > 0.4 && s.sw < 1.1) { const u = (s.sw - 0.4) / 0.7; _b.set(o.x, o.y + 0.08, o.z); fx.sprite(Q.RING, _b, 1 + u * 2.6, c.c, (1 - u) * k, 0, 0, 0.25 * (1 - u) + 0.04); }
  const g = kick(s.sw - 0.4, 0.05, 0.4) + 0.7 * w, n = f.night; halo(fx, _a, Math.min(1.7, size) * 1.5, c, (0.75 * n + 0.5 * g) * k, -size * 0.75);
}

export const pylon: Build = (b, v) => {
  const t = tierOf(v), br = branchOf(v), R = BASALT, K = t === 5 ? AWAKE : 1, y0 = foot(b, v, R, PEARL, { marks: true, rock: 2.3, k: [0, 0.8, 0.84, 0.88, 1, 1][t] }), F4 = ['s0', 's1', 's2', 's3'];
  let P: V3[] = [], gap: V3 = [0, 0, 0], size = 1.5, top = 0, rad = 0.8; const tags: string[] = [''];
  const wall = (y: number, r: number, lean: number) => (i: number, f: () => void): void => face(b, r, i, y, f, lean, 4);
  const build = (): void => {
    b.drop(1, () => { P = posts(b, R, y0, [0, 0.72, 0.78, 0.82, 0.92, 0.92][t], t === 1 ? 0.16 : 0.26); });
    if (t === 1) { const h = 1.66; b.drop(2, () => { stone(b, R, [[0.52, -0.1], [0.44, h * 0.55], [0.52, h * 0.9], [0.4, h]], y0); grooves(b, R, 4, 0.32, h * 0.86, wall(y0 + 0.06, 0.49, 0.01)); }); b.drop(3, () => { rope(b, y0 + h * 0.66, 0.335, 0.095, 9); for (let i = 0; i < 4; i++) papers(b, 's' + i, i, 0.34, y0 + h * 0.6, 1.05, 1); }); gap = [0, y0 + h + 0.6, 0]; size = 2.0; }
    else if (t === 2) { // cleft: two halves, one higher
      const h = 1.9, a = 0.4; b.drop(2, () => { stone(b, R, [[0.66, -0.1], [0.54, h * 0.6], [0.57, h]], y0); grooves(b, R, 4, 0.4, h * 0.92, wall(y0 + 0.06, 0.6, 0.035)); });
      b.drop(3, () => b.at([0, y0 + h - 0.02, 0], () => glaze(b, { lo: R.glaze, k: 0.25, hi: '#d6ccd4', kh: 0.3 }, () => { b.ext(R.mid, [[-a, 0], [-0.01, 0], [-0.22, 0.36], [-0.27, 1.2], [-0.42, 1.62], [-0.58, 1.2], [-a - 0.07, 0.4]], a * 1.94, { b: 0.05 }); b.ext(R.hi, [[-0.01, 0], [a, 0], [a + 0.07, 0.34], [0.56, 0.7], [0.43, 1.0], [0.25, 0.78], [0.2, 0.3]], a * 1.88, { b: 0.05 }); }))); b.drop(4, () => { rope(b, y0 + h * 0.84, 0.41, 0.11, 11); for (let i = 0; i < 4; i++) papers(b, 's' + i, i, 0.4, y0 + h * 0.77, 1.1); tassel(b, 0.3, y0 + h * 0.76, 0.58, 0.38); }); gap = [0, y0 + h + 0.92, 0]; size = 1.9; }
    else if (t === 3) { const h = 1.94; b.drop(2, () => { stone(b, R, [[0.7, -0.1], [0.54, h * 0.55], [0.63, h * 0.92], [0.5, h]], y0); grooves(b, R, 4, 0.4, h * 0.88, wall(y0 + 0.06, 0.64, 0.03)); b.facets(GOLD, 4, [[0.655, 0, 0.5], [0.68, 0.02, 0.5], [0.655, 0.05, 0.5]], 0, y0 + h * 0.9, 0); }); b.drop(3, () => { rope(b, y0 + h * 0.7, 0.39, 0.12, 11); for (let i = 0; i < 4; i++) papers(b, 's' + i, i, 0.39, y0 + h * 0.64, 1.25); tassel(b, 0.3, y0 + h * 0.63, 0.58, 0.42); });
      gap = [0, y0 + h + 0.84, 0]; size = 2.8; top = y0 + h + 1.5; b.drop(5, () => cap(b, R, top, 0.74, 1.5, 0.17)); }
    else if (br === 1) { const A5 = t === 5, kn = y0 + 1.96, lean = 0.43; for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + Math.PI, l = [3.8, 3.35, 4.15][i]; b.drop(2 + i * 0.5, () => out(b, [Math.sin(a) * 0.94, y0 - 0.06, Math.cos(a) * 0.94], a, -lean, () => b.at([0.16, 0, 0], () => { glaze(b, { lo: R.glaze, k: 0.7, hi: '#e4dae4', kh: 0.5, pow: 0.9 }, () => b.facets(i % 2 ? R.hi : R.mid, 4, [[0.4, -0.1, 0.5], [0.3, l * 0.5, 0.5], [0.37, l * 0.9, 0.5], [0.004, l + 0.04, 0.5]], 0, 0, 0, 0.05)); tags.push('x' + i); grooves(b, R, 1, 0.26, l * 0.46, (_i, f) => b.at([0, 0.2, 0.262], f, [-0.02, 0, 0]), 'x' + i); }))); }
      b.drop(4, () => { rope(b, kn - 0.1, 0.29, 0.12, 9); rope(b, kn + 0.12, 0.28, 0.105, 9); for (let i = 0; i < 4; i++) papers(b, 's' + i, i, 0.4, kn - 0.16, 1.15, i % 2 ? 1 : 2); tassel(b, 0.32, kn - 0.2, 0.6, 0.5); tassel(b, -0.28, kn - 0.2, 0.62, 0.4); knot(b, 0.02, kn + 0.01, 0.56); }); tags.shift(); size = A5 ? 4.1 : 2.6; gap = [0, y0 + 3.6 + size * 0.235, 0]; rad = 1.1;
      if (A5) b.drop(5, () => b.at([0, gap[1] + 0.1, 0], () => b.part('halo', [0, 0, 0], () => { const H = 1.18; for (const s of [0, 1]) { const Q0: V3[] = []; for (let i = 0; i < 48; i++) { const q = (i / 48) * TAU, w = q * 13 + s * Math.PI; Q0.push([Math.sin(q) * (H + Math.cos(w) * 0.07), Math.sin(w) * 0.07, Math.cos(q) * (H + Math.cos(w) * 0.07)]); } glaze(b, { lo: '#b07a5a', k: 0.7, pow: 0.7 }, () => b.tube(HEMP, 0.085, Q0, { closed: true, raw: true, seg: 5 })); } for (let i = 0; i < 6; i++) { const q = (i / 6) * TAU + 0.3; b.at([Math.sin(q) * (H + 0.06), -0.06, Math.cos(q) * (H + 0.06)], () => b.part('hp' + i, [0, 0, 0], () => { for (let j = 0; j < 3; j++) b.at([(j % 2 ? 0.055 : -0.055) * 1.3, -(0.05 + j * 0.155) * 1.3, 0.012 * j], () => b.box(PAPER, 0.26, 0.27, 0.018, 0, -0.13, 0, { b: 0 }), [0, j % 2 ? 0.5 : -0.5, j % 2 ? 0.32 : -0.32]); }), [0, q, 0]); } }, [0.2, 0, 0.14]))); }
    else { const h = 1.12; b.drop(2, () => { stone(b, R, [[0.78, -0.1], [0.66, h * 0.9], [0.6, h]], y0); grooves(b, R, 4, 0.44, h * 0.84, wall(y0 + 0.06, 0.74, 0.08)); }); b.drop(3, () => { rope(b, y0 + h * 0.72, 0.5, 0.125, 11); for (let i = 0; i < 4; i++) papers(b, 's' + i, i, 0.5, y0 + h * 0.66, 0.9); });
      (t === 5 ? [0.62, 0.56, 0.5, 0.45, 0.4] : [0.6, 0.58, 0.56]).forEach((r, i) => b.drop(3 + i * 0.5, () => b.at([0, y0 + h + 0.14 + i * 0.52, 0], () => b.part('t' + i, [0, 0, 0], () => { glaze(b, { lo: R.glaze, k: 0.35 }, () => b.facets(i % 2 ? R.hi : R.mid, 4, [[r * 0.8, 0, 0.5], [r, 0.07, 0.5], [r, 0.3, 0.5], [r * 0.78, 0.4, 0.5], [0.01, 0.42, 0.5]], 0, 0, 0, 0.04)); EL.forEach((c, m) => b.part(`k${m + 1}t${i}`, [0, 0, 0], () => b.facets(lit(c.mid, 0.5, 0.85), 4, [[r * 1.015, 0, 0.5], [r * 1.015, 0.05, 0.5]], 0, 0.16, 0))); tags.push('t' + i); }))));
      const n5 = t === 5 ? 1.0 : 0; gap = [0, y0 + h + 2.2 + n5 * 1.28, 0]; size = 2.2 + n5 * 0.6; top = y0 + h + 2.84; if (t < 5) b.drop(5, () => cap(b, R, top, 0.62, 1.2, -0.13)); else b.drop(5, () => b.at([0, gap[1] + 0.02, 0], () => b.part('crown', [0, 0, 0], () => { for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, big = i % 2 === 0, e = EL[i >> 1]; out(b, [Math.sin(a) * 0.98, 0, Math.cos(a) * 0.98], a, 0.3, () => crystal(b, e, big ? 1.35 : 0.8, big ? 0.19 : 0.13, { float: true, n: 4, glow: 0.2, idle: 0.55 })); } rope(b, -0.3, 0.56, 0.07, 9); }))); EL.forEach((c, m) => b.at([0, y0 + h + 0.96, 0], () => b.part('u' + (m + 1), [0, 0, 0], () => { for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; out(b, [Math.sin(a) * 1.34, 0, Math.cos(a) * 1.34], a, 0, () => b.at([0, 0, 0], () => crystal(b, c, i % 2 ? 0.66 : 0.98, i % 2 ? 0.12 : 0.17, { float: true, n: 4, glow: 0.26, idle: 0.6 }), [0, 0, 1.15])); } }, [0.12, 0, 0.07]))); }
    b.drop(5, () => stones(b, gap, size));
  };
  b.at([0, 0, 0], build, undefined, K); b.anchor('ball', gap[0], gap[1] * K, gap[2]); b.anchor('tip', 0, (t === 1 || t === 2 || t === 5 || br === 1 ? gap[1] : top + 0.6) * K, 0);
  if (t === 5) wake(b, PEARL, R, 3, 1.68, 1.1, 'ball'); else b.light = { anchor: 'ball', color: PEARL.lamp, intensity: [0, 3, 4, 6, 7][t], radius: 6, night: 0.8 };
  return (r, f: Ley, fx) => {
    const s = choose(r, f, P, gap, size, tags), c = EL[s.m], d = droop(f), w = wound(f), a = landed(r, f); flutter(r, f, F4, 1 + 2 * w);
    if (t === 3 || (t === 4 && br === 2)) { const q = r.j('cap'); q.y = 0.07 * Math.sin(f.t * 1.1) - d * 0.5 + 0.18 * w + (s.sw > 0.45 && s.sw < 1.6 ? 0.14 * boing(s.sw - 0.45, 5, 2.4) : 0) - (a < 0.3 ? 0.25 * (1 - a / 0.3) : 0); q.ry = f.spin * (br === 2 ? 0.4 : 0.14); q.rz = d * 0.16; }
    if (t >= 4 && br === 2) { const k = f.boost || 1, fan = f.spin * (0.9 + 0.5 * k) + f.whirl * 1.5; for (let i = 0; i < (t === 5 ? 5 : 3); i++) { const q = r.j('t' + i); q.ry = Math.sin(f.t * 0.5 + i * 1.1) * 0.5 + f.spin * 0.12 * (i % 2 ? -1 : 1) + w * i; q.y = (0.035 * Math.sin(f.t * 1.5 + i * 1.2) - d * (0.1 + 0.12 * i)) + 0.1 * w * (i + 1); q.rz = d * 0.07 * (i % 2 ? 1 : -1); } for (let i = 0; i < 4; i++) { const u = r.j('u' + (i + 1)); u.s = Math.max(0.001, +(s.u[i] > 0.5) * (1 - 0.35 * f.dis) * (1 + 0.15 * w)); u.ry = fan; u.y = 0.06 * Math.sin(f.t * 1.3) - d * 0.55; }
      if (on(r, f, fx)) for (let i = 0; i < 3; i++) { const n = Math.floor(f.t * 7 + i * 1.3), h = Math.abs(Math.sin(n * 91.3 + i * 47.7) * 43758.5) % 1; if (h > 0.45 + 0.4 * w) continue; const q = fan + i * 2.1 + n, o = r.root.position, y = o.y + (gap[1] - 1.3) * K; _a.set(o.x + Math.sin(q) * 1.28 * K, y, o.z + Math.cos(q) * 1.28 * K); _b.set(o.x + Math.sin(q) * 0.4, y + 0.3, o.z + Math.cos(q) * 0.4); fx.ribbon(RB.ARC, _a, _b, null, 0.035, 0.03, c.pale, 1 - f.dis, h, 0.14); } }
    if (t === 5) { const g = clamp01(Math.max(w, a < 1.5 ? 1 : 0)), o = r.j(br === 1 ? 'halo' : 'crown'), up = a < 0.5 ? kick(a, 0.05, 0.3) : 0; o.ry = f.spin * (br === 1 ? 0.3 : -0.35); o.y = 0.09 * Math.sin(f.t * 1.2) - d * 0.8 + 0.25 * w - 0.3 * up; o.s = 1 + 0.14 * g + 0.2 * up; o.rx = 0.06 * Math.sin(f.t * 0.8) + d * 0.2; if (br === 1) for (let i = 0; i < 6; i++) { const p = r.j('hp' + i); p.rx = -(0.14 + 0.1 * Math.sin(f.t * 1.5 + i * 1.3) + 0.9 * up + 0.5 * w) * (1 - d); p.rz = 0.08 * Math.sin(f.t * 1.9 + i * 2); } wakeAnim(r, f, fx, c, 3, 'ball', 2.4); } ley(r, f, fx, c, 'tip', t === 5, t >= 3, a); hum(r, f, fx, s, c, 'ball', y0, (gap[1] - y0) * K, rad, size * 0.72);
  };
};
/** the floating top: a pyramid that stands on its narrow end, hangs askew by `tilt` and has lost a corner; tied with a thinner rope. Joint `cap` */
function cap(b: Make, R: Quarry, y: number, r: number, h: number, tilt = 0): void { b.at([0, y, 0], () => b.part('cap', [0, 0, 0], () => b.at([-tilt * 0.5, 0, 0], () => { glaze(b, { lo: R.glaze, k: 0.45, hi: '#fff0e2', kh: 0.62 }, () => b.facets(R.mid, 4, [[r * 0.28, 0, 0.5], [r * 0.94, 0.3, 0.5], [r, 0.42, 0.5], [r * 0.5, h * 0.76, 0.5], [0.01, h, 0.5]], 0, 0, 0, 0.03)); b.facets(GOLD, 4, [[r * 0.985, 0, 0.5], [r * 1.02, 0.015, 0.5], [r * 0.99, 0.045, 0.5]], 0, 0.33, 0); rope(b, 0.64, r * 0.58, 0.075, 7); b.at([-Math.sign(tilt) * r * 1.02, 0.62, 0.14], () => glaze(b, { lo: R.glaze, k: 0.3 }, () => b.facets(R.hi, 4, [[0.01, -0.2, 0.5], [0.15, 0, 0.5], [0.1, 0.16, 0.5], [0.01, 0.3, 0.5]], 0, 0, 0, 0.1)), [0.3, 0.4, 0.3]); }, [0, 0, tilt]))); }
