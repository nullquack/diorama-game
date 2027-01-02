/**
 * The furnace. The first smiths found the head of the first dragon here, with the fire still in its throat, and built round it: red stone for scales, brass for lips and lids, the two horns bored through for chimneys.
 * The Hearth burns between its jaws. It sleeps with its eyes nearly shut; when the hammer is called, it looks.
 */
import * as THREE from 'three';
import type { Engine } from '@/render/engine';
import { LAYER, U, setLayer } from '@/render/shared';
import { PREMULTIPLIED, THROAT, heat } from './fx';
import { Motes } from '@/render/water';
import { ball, box, cyl, extrude, lathe, ring, shade, sheet, tube, xform, type Batch, type Built, type V2, type V3 } from '@/kit';
import { clamp01, damp, lerp, smooth } from '@/core/math';
import { PLACES as P, ground } from './land';
import { BONE, GOLD } from './marvels';

const TEAL = '#3fb09e', DARK = '#3c3352', KZ = 0.66;
/** the skull, flattened front to back: radius at height */
const prof: V2[] = [[3.70, 0], [4.02, 0.8], [4.06, 1.8], [3.86, 2.9], [3.52, 4.0], [3.20, 5.0], [2.86, 5.8], [2.30, 6.45], [1.35, 6.9], [0, 7.0]];
const rad = (y: number): number => { let i = 0; while (i < prof.length - 2 && prof[i + 1][1] < y) i++; const [a, u] = prof[i], [b, v] = prof[i + 1]; return lerp(a, b, clamp01((y - u) / (v - u))); };
/** a point on its face: x across, y up → z of the skin and how the surface leans */
const skin = (x: number, y: number): { z: number; pitch: number; yaw: number } => { const r = rad(y), z = Math.sqrt(Math.max(0.01, r * r - x * x)) * KZ, dz = (Math.sqrt(Math.max(0.01, rad(y + 0.2) ** 2 - x * x)) * KZ - z) / 0.2; return { z, pitch: Math.atan2(dz, 1), yaw: Math.atan2(x * KZ, Math.sqrt(Math.max(0.05, r * r - x * x))) }; };
/** the open mouth: half width at height, 0 above and below */
const MW = 2.25, M0 = 0.62, M1 = 4.35; const maw = (y: number): number => (y < M0 || y > M1 ? 0 : MW * Math.pow(Math.max(0, 1 - ((y - M0) / (M1 - M0)) ** 2.4), 0.5) * (0.86 + 0.14 * smooth(M0, 1.8, y)));
const mir = (p: V2[], s: number): V2[] => p.map(([x, y]): V2 => [s * x, y]);
const fang = (r: number, h: number): ReturnType<typeof lathe> => lathe([[r, 0], [r * 0.9, h * 0.25], [r * 0.55, h * 0.66], [0, h]], 8, { bevel: 0, crease: 180 });

export interface Furnace { update(dt: number, t: number, heat: number): void; lamp(hp: number, hitAge: number): void; /** 0 asleep … 1 wide awake: the wonder */ wake: number; dispose(): void }
export function buildFurnace(b: Batch): (built: Built, engine: Engine) => Furnace {
  const F = P.furnace, g = ground(F.x, F.z + 1.5) - 0.05, Y = 0.62; const S = { hp: 1, hit: 99, blink: 0, next: 2, air: 0, breath: 0, lid: 0.7, wake: 0 };
  const eyeX = 1.62, eyeY = 5.25, EY = skin(eyeX, eyeY), eyeZ = EY.z + 0.16, eyeR: V3 = [-0.30, EY.yaw * 0.5, 0];
  b.at([F.x, g, F.z], F.rot, () => {
    b.add(box(8.6, 0.55, 5.6, { bevel: 0.1 }), 'granite', { at: [0, 0.12, 0.2], color: '#7c74a6' }); b.add(box(7.6, 0.4, 5.0, { bevel: 0.08 }), 'granite', { at: [0, 0.55, 0.05], color: '#958dbe' }); for (const s of [-1, 1]) for (const z of [-1.6, 0.2, 2.0]) b.add(ball(0.13, 8, 0.8), 'brass', { at: [s * 4.05, 0.42, z], color: GOLD });
    b.at([0, Y, 0], () => {
      // the skull, hollowed where the mouth is
      b.add(lathe(Array.from({ length: 29 }, (_, k): V2 => [Math.max(0, rad(k * 0.25) - 0.10), k * 0.25]), 60, { bevel: 0, crease: 180 }).scale(1, 1, KZ).warp((p) => { if (p[2] > 0.6 && Math.abs(p[0]) < maw(p[1]) + 0.05) p[2] -= 1.75; }).smooth(50), 'mortar', { color: '#5e2c38' });
      // scales: each row lies over the next one below, pale on the brow, dark toward the back
      const RH = 0.50, tones = ['#c4523e', '#b64738', '#d0624a', '#a83e3a', '#bd4c3c']; for (let j = 13; j >= 0; j--) { const y = 0.16 + j * RH, r = rad(y), r2 = rad(Math.min(6.95, y + 0.2)), n = Math.max(7, Math.round((r * 5.3) / 0.98)); for (let k = 0; k < n; k++) { const a = ((k + (j & 1) * 0.5) / n) * Math.PI * 2; if (Math.cos(a) < -0.3) continue; const x = Math.sin(a) * r, z = Math.cos(a) * r * KZ; if (z > 0.6 && Math.abs(x) < maw(y - 0.1) + 0.34) continue; if (z > 0 && Math.hypot(Math.abs(x) - eyeX, y - eyeY) < 0.55) continue;
        const L = Math.hypot(Math.cos(a) * r, Math.sin(a) * r * KZ) * ((Math.PI * 2) / n) * 0.53, h = RH * 0.72, nx = Math.sin(a) * KZ, nz = Math.cos(a); b.add(extrude([[-L, h], [-L, -h * 0.25], [-L * 0.55, -h * 0.85], [0, -h * 1.12], [L * 0.55, -h * 0.85], [L, -h * 0.25], [L, h]], 0.15, { bevel: 0.03 }), 'granite', { at: [x, y, z], rot: [Math.atan2((r2 - r) * Math.hypot(Math.sin(a), Math.cos(a) * KZ), 0.2) - 0.13, Math.atan2(nx, nz), 0], color: Math.abs(x) < 1.0 && y > 5.9 ? shade('#e08a4c', 0.9 + 0.1 * (k % 2)) : shade(b.rng.pick(tones), 0.84 + 0.26 * clamp01(z / 2.2)), jitter: 0.04 }); } }
      // lips: stone outside, brass inside, drawn back from the teeth
      const lip = (o: number, z: number, n = 24): V3[] => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * (i / n), y = M0 + 0.15 + Math.sin(a) * (M1 - M0 - 0.1 + o), x = -Math.cos(a) * (MW + o) * (1 - 0.10 * Math.sin(a) ** 2), r = rad(Math.min(6.4, y)); return [x, y, Math.sqrt(Math.max(0.3, r * r - x * x)) * KZ + z]; });
      b.add(tube(lip(0.30, 0.10), (t) => 0.30 + 0.10 * Math.sin(t * Math.PI), { around: 9, seg: 44 }), 'granite', { color: '#8e3438' }); b.add(tube(lip(0.02, 0.24), 0.13, { around: 8, seg: 44 }), 'brass', { color: GOLD });
      // upper teeth hang along the arch, two of them long
      const L0 = lip(-0.08, 0.16, 48); for (let k = 1; k < 12; k++) { const i = Math.round((k / 12) * 48), p = L0[i], a = Math.PI * (i / 48), big = k === 3 || k === 9, len = big ? 1.35 : 0.42 + 0.16 * (k % 2), r = big ? 0.24 : 0.17; b.add(fang(r, len), 'bone', { at: p, rot: [0.14, 0, Math.PI + (Math.PI / 2 - a) * (big ? 0.25 : 0.62)], color: BONE }); }
      // the lower jaw runs out under the star and carries it: a bowl of stone with brass on its rim and a row of teeth
      const J: V2[] = [[-2.30, 1.2], [-2.34, 2.2], [-1.94, 2.95], [-1.15, 3.5], [0, 3.72], [1.15, 3.5], [1.94, 2.95], [2.34, 2.2], [2.30, 1.2]]; b.add(sheet(24, 5, (u, v) => { const q = u * 8, i = Math.min(7, Math.floor(q)), f = q - i, c = (k: number): V2 => J[Math.max(0, Math.min(8, k))], m = (d: 0 | 1): number => { const A = c(i - 1)[d], B = c(i)[d], C = c(i + 1)[d], D = c(i + 2)[d]; return 0.5 * (2 * B + (C - A) * f + (2 * A - 5 * B + 4 * C - D) * f * f + (3 * B - A - 3 * C + D) * f ** 3); }, k = 1 - 0.42 * v * v; return [m(0) * k, 0.66 - 1.15 * Math.sin(v * 1.5), 1.1 + (m(1) - 1.1) * k]; }, { thick: 0.16 }), 'granite', { color: '#b04438' });
      b.add(tube(J.map(([x, z]): V3 => [x, 0.68, z]), 0.17, { around: 8, seg: 40 }), 'brass', { color: GOLD }); b.add(extrude([...J, [2.2, 0.9], [-2.2, 0.9]].map(([x, z]): V2 => [x * 0.95, -z]), 0.12, { bevel: 0 }).rot(-Math.PI / 2, 0, 0), 'coal', { at: [0, 0.5, 0], color: '#33202c' });
      for (let k = 0; k < 26; k++) { const a = b.rng.next(), x = b.rng.range(-1.7, 1.7), z = b.rng.range(0.9, 2.9 - 0.3 * Math.abs(x)); b.add(ball(0.16 + 0.14 * a, 6, 0.7), b.rng.next() < 0.6 ? 'glow.fire' : 'coal', { at: [x, 0.56 + 0.1 * a, z], color: a < 0.5 ? '#ff6a1c' : '#ffa040' }); }
      for (let k = 0; k < 9; k++) { const q = (k + 0.5) / 9, x = (q - 0.5) * 4.1, z = 3.58 - 0.20 * x * x * 0.9, big = k === 1 || k === 7; b.add(fang(big ? 0.2 : 0.14, big ? 1.0 : 0.34), 'bone', { at: [x, 0.72, Math.max(2.1, z)], rot: [big ? 0.1 : 0.2, 0, -x * (big ? 0.06 : 0.03)], color: BONE }); }
      // the snout: one ridge from between the eyes to the nostrils, plates of brass along it
      b.add(ball(1, 18).warp((p) => { const t = clamp01((p[2] + 0.2) / 1.2); p[0] *= 0.98 - 0.22 * t; p[1] = p[1] * (0.95 - 0.25 * t); }).scale(1.06, 0.92, 1.5).smooth(50), 'granite', { at: [0, 5.02, 1.62], rot: [0.34, 0, 0], color: '#c05040' });
      for (const s of [-1, 1]) { b.add(ring(0.24, 0.10, 16, 8).rot(Math.PI / 2, 0, 0), 'brass', { at: [s * 0.46, 4.92, 2.86], rot: [0.1, s * 0.5, 0], color: GOLD }); b.add(ball(0.2, 9, 0.9), ['glow.fire', { emissive: 2.2 }], { at: [s * 0.44, 4.92, 2.76], color: '#ff6a1c' }); b.anchor('breath', [s * 0.5, 4.95, 3.0]); } for (let k = 0; k < 4; k++) b.add(extrude([[-0.34 + k * 0.03, -0.2], [0.34 - k * 0.03, -0.2], [0.18, 0.22], [0, 0.44], [-0.18, 0.22]], 0.12, { bevel: 0.03 }), 'brass', { at: [0, 5.60 + k * 0.42, 2.62 - k * 0.36], rot: [-0.86, 0, 0], color: shade(GOLD, 1 - 0.06 * k) });
      // brows, low and slanted; sockets of iron
      for (const s of [-1, 1]) { b.at([s * eyeX, eyeY, eyeZ], [eyeR[0], s * eyeR[1], 0], () => { b.add(cyl(0.80, 0.70, 0.5, 22).rot(Math.PI / 2, 0, 0).move(0, 0, -0.34), 'iron', { color: DARK }); b.add(ring(0.66, 0.11, 26, 8).rot(Math.PI / 2, 0, 0), 'brass', { at: [0, 0, 0.16], color: GOLD }); });
        b.add(extrude(mir([[-1.02, -0.22], [-0.3, -0.10], [0.62, 0.20], [1.28, 0.74], [0.96, 0.80], [0.2, 0.56], [-0.8, 0.24]], s), 0.62, { bevel: 0.07 }), 'copper.patina', { at: [s * (eyeX + 0.02), eyeY + 0.52, eyeZ + 0.10], rot: [-0.24, s * 0.34, 0], color: TEAL }); b.add(fang(0.2, 1.1), 'brass', { at: [s * (eyeX + 1.02), eyeY + 1.06, eyeZ - 0.26], rot: [-0.7, 0, -s * 0.95], color: GOLD }); }
      // horns: the two chimneys, ribbed, with brass where they are joined and a red light in the end
      const HC = '#dcc6ac', HD = '#a98a80'; for (const s of [-1, 1]) { const H: V3[] = [[s * 1.3, 5.5, 0.1], [s * 2.35, 6.9, 0.0], [s * 3.75, 7.7, -0.2], [s * 4.75, 8.9, -0.3], [s * 4.6, 10.5, -0.1]], R = (t: number): number => 0.92 - 0.54 * t; b.add(tube(H, R, { around: 12, seg: 30 }), 'bone', { color: HC }); for (let k = 0; k < 11; k++) { const t = 0.16 + k * 0.078, q = Math.min(3.999, t * 4), n = Math.floor(q), f = q - n, A = H[n], C = H[n + 1], p = [0, 1, 2].map((d) => { const a = H[Math.max(0, n - 1)][d], b1 = A[d], c = C[d], e = H[Math.min(4, n + 2)][d]; return 0.5 * (2 * b1 + (c - a) * f + (2 * a - 5 * b1 + 4 * c - e) * f * f + (3 * b1 - a - 3 * c + e) * f ** 3); }) as V3, gold = k % 4 === 1; b.add(ring(R(t) + 0.01, gold ? 0.14 : 0.07, 18, 6), gold ? 'brass' : 'bone', { at: p, rot: [0, 0, -Math.atan2(C[0] - A[0], C[1] - A[1])], color: gold ? GOLD : HD }); }
        b.add(ring(0.40, 0.11, 16, 7), 'brass', { at: [s * 4.58, 10.52, -0.1], color: GOLD }); b.add(cyl(0.34, 0.34, 0.06, 14), 'glow.fire', { at: [s * 4.58, 10.48, -0.1], color: '#ff6a24' }); b.anchor('smoke', [s * 4.55, 10.8, -0.1]);
        // what makes a head of it from far away: spikes behind the cheeks, over and under the gills, and one from each corner of the jaw
        for (const [y, a, L, r, up] of [[5.35, 1.45, 2.1, 0.36, 0.95], [4.25, 1.62, 2.5, 0.38, 0.50], [0.75, 1.40, 1.5, 0.32, -0.22]]) { const q = rad(y); b.add(tube([[s * Math.sin(a) * (q - 0.3), y, Math.cos(a) * q * KZ], [s * (Math.sin(a) * q + L * 0.55), y + L * up * 0.35, Math.cos(a) * q * KZ - 0.15], [s * (Math.sin(a) * q + L * 0.95), y + L * up, Math.cos(a) * q * KZ - 0.1]], (t) => r * (1 - 0.93 * t), { around: 9, seg: 12 }), 'bone', { color: HC }); b.add(ring(r + 0.03, 0.09, 14, 6), 'brass', { at: [s * (Math.sin(a) * q + 0.12), y + 0.04, Math.cos(a) * q * KZ], rot: [0, 0, -s * (1.35 - up * 0.4)], color: GOLD }); } }
      for (let k = 0; k < 4; k++) b.add(extrude([[-0.5, 0], [0.5, 0], [-0.28, 1.25 - k * 0.14]], 0.16, { bevel: 0.04 }).rot(0, Math.PI / 2, 0), 'copper.patina', { at: [0, 6.52 + 0.20 * k - 0.06 * k * k, 1.15 - k * 0.72], rot: [-0.35 + 0.1 * k, 0, 0], color: TEAL });
      // gills of bronze behind the jaw: they open and close, the fire needs air
      for (const s of [-1, 1]) b.node('gill' + (s > 0 ? 'R' : 'L'), [s * 3.25, 2.6, 0.55], 0, (n) => { for (let k = 0; k < 5; k++) { const a = -0.55 + k * 0.42, L = 2.0 + 0.55 * Math.sin(k * 0.9 + 0.4); n.at([0, 0, -0.14 * k], [0, 0, s * (a - 0.1)], () => { n.add(extrude(mir([[0, -0.20], [L * 0.6, -0.34], [L, 0.02], [L * 0.62, 0.20], [0, 0.20]], s), 0.07, { bevel: 0.02 }), 'copper.patina', { color: k % 2 ? TEAL : '#2f9486' }); n.add(tube([[0, 0, 0.06], [s * L * 0.6, -0.03, 0.06], [s * (L + 0.18), 0.03, 0.03]], (t) => 0.085 - 0.06 * t, { around: 6, seg: 8 }), 'brass', { color: GOLD }); }); } n.add(ball(0.34, 10), 'brass', { at: [0, 0, 0.06], color: GOLD }); }, (o) => { o.rotation.y = s * (0.42 - 0.34 * (0.5 + 0.5 * Math.sin(S.air)) - 0.3 * S.wake); });
      // lids: half shells of brass over eyes that hardly ever close quite
      for (const s of [-1, 1]) b.node('lid' + (s > 0 ? 'R' : 'L'), [s * eyeX, eyeY, eyeZ + 0.02], [eyeR[0], s * eyeR[1], -s * 0.16], (n) => { n.add(lathe([[0.66, 0], [0.64, 0.2], [0.52, 0.40], [0.3, 0.55], [0, 0.6]], 22, { bevel: 0, crease: 180, arc: Math.PI, start: -Math.PI / 2 }), 'granite', { color: '#a33c36' }); });
      for (const s of [-1, 1]) b.anchor('eye', [s * eyeX, eyeY, eyeZ]);
    });
  });
  return (built, engine) => {
    const bin: { dispose(): void }[] = [], frame = xform([F.x, g + Y, F.z], F.rot);
    // eyes of molten glass with a slit that follows the road
    const eyeMat = heat('eye', { uLook: { value: new THREE.Vector2() }, uHeat: { value: 1 }, uAng: { value: 0 }, uWake: { value: 0 } }, { transparent: false, depthWrite: true, blending: THREE.NoBlending });
    const eg = new THREE.CircleGeometry(0.64, 30); eg.deleteAttribute('normal'); bin.push(eyeMat, eg); for (const s of [-1, 1]) { const m = new THREE.Mesh(eg, eyeMat); m.applyMatrix4(frame.clone().multiply(xform([s * eyeX, eyeY, eyeZ], [eyeR[0], s * eyeR[1], 0])).multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.17))); built.group.add(m); }
    // fire in the throat, behind the star
    const fire = heat('throat', { tN: U.tNoise, uK: { value: 1 } }, PREMULTIPLIED);
    const mg = new THREE.PlaneGeometry(THROAT.w, THROAT.h).translate(0, THROAT.y, 0); mg.deleteAttribute('normal'); bin.push(fire, mg); const m0 = new THREE.Mesh(mg, fire); m0.applyMatrix4(frame.clone().multiply(xform([0, M0, 1.05], [-0.10, 0, 0]))); setLayer(m0, LAYER.FX); built.group.add(m0);
    const puffs = built.anchors.smoke.map((at) => new Motes(engine, { kind: 'steam', count: 20, from: at, jitter: 0.1, vel: [0.16, 1.1, 0.0], spread: 0.16, life: 5, size: 1.05, opacity: 0.2, color: '#d8b8b8' })), nose = new Motes(engine, { kind: 'steam', count: 12, from: built.anchors.breath[0], to: built.anchors.breath[1], jitter: 0.12, vel: [0, 0.5, 1.2], spread: 0.3, life: 1.6, size: 0.6, opacity: 0.35, color: '#ffe0cc' }); for (const q of [...puffs, nose]) { built.group.add(q.object); bin.push(q); }
    const lids = [built.nodes.lidL, built.nodes.lidR], base = lids.map((l) => l.quaternion.clone()), rx = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), look = eyeMat.uniforms.uLook.value as THREE.Vector2;
    const api: Furnace = {
      wake: 0, lamp(hp, age) { S.hp = hp; S.hit = age; }, dispose() { for (const d of bin) d.dispose(); },
      update(dt, t, heat) {
        const hurt = S.hit < 1.1 ? 1 - S.hit / 1.1 : 0; S.wake = damp(S.wake, api.wake, api.wake > S.wake ? 9 : 1.6, dt); S.air += dt * (0.8 + 0.7 * heat + 2.5 * hurt + 3 * S.wake); S.breath = 0.5 + 0.5 * Math.sin(S.air); S.next -= dt; if (S.next < 0) { S.next = 3.2 + ((Math.sin(t * 91.7) * 43758.5) % 1 + 1) % 1 * 5; S.blink = 1; } S.blink = Math.max(0, S.blink - dt * 3.2);
        // asleep with one thought awake: half shut by night, a little less so at noon; wide open for the hammer, and for whoever bites the star
        const lid = lerp(0.30, 0.34, heat) + 0.1 * (1 - S.hp); S.lid = damp(S.lid, Math.min(lid, lerp(lid, -0.05, Math.max(S.wake, hurt * 1.4))), 8, dt); const shut = Math.max(S.lid, S.blink > 0 && S.wake < 0.2 ? Math.sin(S.blink * Math.PI) : 0);
        for (let i = 0; i < 2; i++) lids[i].quaternion.copy(base[i]).multiply(rx.setFromAxisAngle(X, lerp(-0.60, 1.35, clamp01(shut + 0.05))));
        look.set(Math.sin(t * 0.31) * 0.7 - 0.25 + 0.3 * Math.sin(t * 0.83), -0.5 + 0.3 * Math.sin(t * 0.47)); if (hurt > 0) look.set(-0.05, -0.95); if (S.wake > 0.1) look.lerp(new THREE.Vector2(-0.95, -0.35), Math.min(1, S.wake * 1.5));
        const m = eyeMat.uniforms; m.uHeat.value = lerp(0.62, 1.0, heat) * (0.55 + 0.45 * S.hp); m.uAng.value = damp(m.uAng.value as number, Math.max(hurt, (1 - S.hp) * 0.7), 6, dt); m.uWake.value = S.wake; fire.uniforms.uK.value = (0.55 + 0.35 * heat) * (0.9 + 0.2 * S.breath) + 0.5 * S.wake; for (const q of puffs) q.amount = 0.35 + 0.65 * heat; nose.amount = 0.25 + 0.75 * S.wake;
      },
    }; return api;
  };
}
