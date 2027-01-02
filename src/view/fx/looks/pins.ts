/**
 * The Bramble Wall: it shoots at nobody. What it does comes up out of the ground: thorns as long as an arm where somebody bites or stands too close, vines that lie over the road in front of it, and, awake, the roots of an old wood along the whole road.
 * Black thorns with a light tip, leaves in two greens, a red rose here and there. Nothing here leaves the ground.
 */
import * as THREE from 'three';
import type { Tower } from '@/sim/types';
import { solid, type Look } from '../looks';
import { col, len2, rnd } from '../common';
import type { Core } from '../core';
import { D } from '../decals';
import { act, memo, quake } from '../dolls';
import { P } from '../recipes';
import { RB } from '../ribbons';
import { mulQ, Q, yawQ } from '../solids';
import { clamp01, h1, onLand, out3, piece, pop, room, standing, WHITE } from '../towerkit';
import type { ViewCtx } from '../../types';

const WILD = '#6fe05a', DEEP = '#1f9a4c', PALE = '#f4ffc0', BLACK = col('#33203f'), BARK = col('#4b3340'), ROSE = '#e0285a', VINE = col('#23703a'), VINE2 = col('#6cc04c'), LEAF = { ...P.leaf, color: '#8fd65a', color2: '#2f8a45' };
const THORN = solid('pthorn'), ROOT = solid('proot', true), HAND = solid('pleaf');
const mem = memo(() => ({ hp: new Map<number, { hp: number; shotT: number; next: number }>() }));

/** a thorn that stands at x,z, leaning `lean` toward `yaw`, `up` 0..1 out of the ground */
function thorn(c: Core, x: number, z: number, yaw: number, lean: number, s: number, up: number, tip: string): void { if (up < 0.03) return; yawQ(yaw); const qy = Q.y, qw = Q.w; mulQ(0, qy, 0, qw, Math.sin(lean / 2), 0, 0, Math.cos(lean / 2)); c.light.push(THORN, x, c.y(x, z) - s * 1.15 * (1 - up), z, Q.x, Q.y, Q.z, Q.w, s, s, s, BLACK, col(tip), 1); }
/** they shoot up, stand for a moment and are drawn in again */
const jab = (t: number, dur: number): number => pop(t / 0.09, 0.5) * (1 - clamp01((t - dur * 0.55) / (dur * 0.45)) ** 2);

/** everybody who stands too close: a wreath of thorns round the wall */
function wreath(c: Core, x: number, z: number, r: number): void {
  const s0 = rnd(0, 6.28), n = 11; c.decals.add(D.BURST, x, z, r * 1.15, col(ROSE), 0.3, { alpha: 0.7 }); c.puff(LEAF, 3, x, c.y(x, z) + 0.8, z, 2, 1.6, 0.8, 1);
  act(c, 0.5, (_k, t) => { for (let i = 0; i < n; i++) { const a = s0 + i / n * 6.283, d = r * (0.72 + 0.24 * h1(i + s0)), px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d; if (onLand(c, px, pz)) thorn(c, px, pz, a, 0.5, 0.75 + 0.35 * h1(i * 3 + s0), jab(t - 0.02 * (i % 3), 0.46), ROSE); } });
}
/** whoever bites gets it back */
function bitten(c: Core, v: ViewCtx, t: Tower): void {
  let bx = 0, bz = 0, bd = 2.6; for (const e of v.state.enemies) { const d = len2(e.x - t.x, e.z - t.z); if (d < bd && e.alt < 0.5) { bd = d; bx = e.x; bz = e.z; } } if (bd > 2.55) return; const a = Math.atan2(bx - t.x, bz - t.z), y = c.y(bx, bz), tip = t.branch === 'a' ? ROSE : PALE;
  c.sprites.emit({ ...P.clang, color: PALE, color2: t.branch === 'a' ? ROSE : DEEP }, bx - Math.sin(a) * 0.3, y + 0.5, bz - Math.cos(a) * 0.3, Math.sin(a), 0.4, Math.cos(a), 1); c.puff(LEAF, 1, bx, y + 0.5, bz, 1.2, 1.2, 0.2, 0.8);
  act(c, 0.32, (_k, q) => { for (let i = -1; i < 2; i++) { const b = a + i * 0.5, d = Math.max(0.5, bd - 0.55) + 0.1 * Math.abs(i); thorn(c, t.x + Math.sin(b) * d, t.z + Math.cos(b) * d, b, 1.0, i ? 0.6 : 0.95, jab(q, 0.3), tip); } });
}

/** The old wood: what glows along both sides of the road comes up in it, nearest first, and holds on. */
function wood(c: Core, v: ViewCtx, x: number, z: number, x2: number, z2: number, r: number, t0: number, wall: Tower | undefined): void {
  const way = piece(v, x, z, x2, z2), L = way.len, HOLD = 1.8, home = wall ? { x: wall.x, z: wall.z } : { ...way.at(0.75) }, n = Math.min(26, Math.round(L * 1.5)); let cracked = -1;
  act(c, t0 + HOLD + 0.5, (_k, t) => {
    const go = out3(t / (t0 * 0.92)), after = t - t0, dim = after < 0 ? 0.5 + 0.5 * go : clamp01(1 - after / 1.4);
    if (dim > 0.02) for (const s of [-1, 1]) for (const [w, cc, g] of [[0.19, DEEP, 0], [0.085, WILD, 1]] as const) { const a = 0.75 * (1 - go), b = 0.75 + 0.25 * go; c.ribbons.begin(g ? RB.STREAK : RB.BRUSH, w * dim, col(cc), 1, g, s * 0.3 + 0.5); for (let i = 0; i <= 22; i++) { const u = a + (b - a) * i / 22, q = way.at(u, s * r * (1.02 + 0.07 * Math.sin(u * L * 2.3 + s))); c.ribbons.pt(q.x, c.y(q.x, q.z) + 0.1, q.z, 1, i === 0 || i === 22 ? 0.2 : 0.75 + 0.35 * Math.sin(u * 40)); } }
    if (after < 0) { if (Math.random() < c.dt * 40) { const u = Math.random() < 0.6 ? 0.75 * (1 - go) : 0.75 + 0.25 * go, q = way.at(u, (Math.random() < 0.5 ? -1 : 1) * r); c.sprites.emit(P.firefly, q.x, c.y(q.x, q.z) + 0.2, q.z, 0, 1.6, 0, 1.3, col(PALE), col(WILD)); } return; }
    for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, side = i % 2 ? 1 : -1, h = h1(i * 7.3 + x), q = way.at(u, side * r * (0.72 + 0.3 * h)), late = Math.abs(u - 0.75) * L / 34, a = after - late; if (a <= 0 || !onLand(c, q.x, q.z)) continue;
      const up = pop(a / 0.2, 0.45) * (1 - clamp01((after - HOLD - h * 0.2) / 0.3) ** 2), s = (0.95 + 0.55 * h1(i * 3.1)) * (0.35 + 0.65 * up); if (up < 0.04) continue; const yaw = Math.atan2(-q.tz * side, q.tx * side) + (h - 0.5) * 1.1, sway = 0.05 * Math.sin(c.now * 9 + i * 2), y = c.y(q.x, q.z) - 1.7 * s * (1 - up); yawQ(yaw); const qy = Q.y, qw = Q.w; mulQ(0, qy, 0, qw, Math.sin(sway), 0, 0, Math.cos(sway)); c.rich.push(ROOT, q.x, y, q.z, Q.x, Q.y, Q.z, Q.w, s, s, s, BARK, col(WILD), 1);
      if (cracked < i && a < 0.2) { cracked = i; if (i % 3 === 0) c.decals.add(D.CRACK, q.x, q.z, 1.1, c.dustDark, 1.8); c.puff(P.skirt, 2, q.x, c.y(q.x, q.z) + 0.1, q.z, 2.4, 1.2, 0.2, 1.3, c.dust); if (i % 2) c.puff(LEAF, 2, q.x, c.y(q.x, q.z) + 0.8, q.z, 1.6, 3, 0.3, 1.2); }
    }
  });
  c.later(t0, () => { const m = way.at(0.4), y = c.y(home.x, home.z); c.flash(m.x, c.y(m.x, m.z) + 1.5, m.z, WILD, 16, 11, 0.45); quake(v, 0.35, m.x, m.z); c.wheel(P.firefly, 12, home.x, home.z, 0.7, 0.4, 0.5, 2.4, 0.6, 1.7, col(PALE), col(WILD)); c.sprites.emit(P.pop, home.x, y + 1.6, home.z, 0, 0, 0, 3.4, col(PALE), col(WILD)); c.decals.add(D.RING, home.x, home.z, 2.6, col(WILD), 0.5, { p: 1 }); });
}

export const look: Look = {
  each: (c, v, x) => {
    const t = x as Tower, M = mem(c).hp; let s = M.get(t.id); if (!s) M.set(t.id, s = { hp: t.hp, shotT: t.shotT, next: 0 }); if (t.hp < s.hp - 0.01 && c.now >= s.next) { s.next = c.now + 0.28 / room(c, 0.3); bitten(c, v, t); } s.hp = t.hp;
    if (t.shotT !== s.shotT) { s.shotT = t.shotT; if (t.branch === 'a' && t.shotT > 0) wreath(c, t.x, t.z, 1.75); }
  },
  zones: {
    sticky: (c, z) => { // vines with leaves like hands that creep out over the road
      const on = clamp01((z.dur - z.t) / 0.5), n = 9, s0 = h1(z.id) * 6.28; if (on <= 0) return;
      for (let i = 0; i < n; i++) {
        const a0 = s0 + i / n * 6.283 + 0.4 * (h1(i + z.id) - 0.5), l = z.r * (0.82 + 0.16 * h1(i * 5 + z.id)) * out3((z.t - i * 0.05) / 0.9) * on, bend = (h1(i * 9 + z.id) - 0.5) * 1.5, stir = 0.04 * Math.sin(c.now * 0.9 + i); if (l < 0.5) continue; const m = 8, at = (u: number): [number, number] => { const a = a0 + bend * u * u + 0.22 * Math.sin(u * 7 + i) + stir * u, d = 0.5 + (l - 0.5) * u; return [z.x + Math.sin(a) * d, z.z + Math.cos(a) * d]; };
        for (let p = 0; p < 2; p++) { c.ribbons.begin(RB.STREAK, p ? 0.05 : 0.15, p ? VINE2 : VINE, 1, 0); for (let j = 0; j <= m; j++) { const u = j / m, [px, pz] = at(u); c.ribbons.pt(px, c.y(px, pz) + 0.09 + (p ? 0.05 : 0) + 0.05 * Math.sin(u * 9 + i), pz, c.ground.edge(px, pz) > 0.1 ? 1 : 0, (1 - 0.75 * u) * (j === m ? 0.2 : 1)); } }
        for (let j = 1; j < 5; j++) { const u = j / 4.5 + 0.05 * (i % 3), [px, pz] = at(u); if (u > 1 || !onLand(c, px, pz)) continue; const s = (0.62 + 0.34 * h1(i * 3 + j)) * pop((z.t - i * 0.05 - u * 0.7) / 0.25) * on, ya = a0 + (j % 2 ? 1.1 : -1.1) + bend * u; if (s < 0.05) continue; yawQ(ya); const qy = Q.y, qw = Q.w, tip = -0.32 - 0.1 * Math.sin(c.now * 1.3 + i + j); mulQ(0, qy, 0, qw, Math.sin(tip / 2), 0, 0, Math.cos(tip / 2)); c.light.push(HAND, px, c.y(px, pz) + 0.14, pz, Q.x, Q.y, Q.z, Q.w, s, s, s, (i + j) % 3 ? VINE2 : VINE, WHITE, 0); }
        if (i % 3 === 0) { const [px, pz] = at(0.86); if (onLand(c, px, pz)) thorn(c, px, pz, a0 + 2, 0.7, 0.42, on * clamp01(z.t - 0.6), WILD); }
      }
    },
  },
  wake: (c, e, v) => wood(c, v, e.x, e.z, e.x2, e.z2, e.r, e.t, standing(v, e.id)),
  solids: {
    pthorn: { tris: 60, make(b) { // bent like a claw, black, and light where it is sharp
      const N = 4, R = 5, ring = (j: number, i: number): [number, number, number] => { const u = j / N, a = i / R * 6.2832, r = 0.17 * (1 - u) ** 0.85 + 0.004, z = 0.34 * u * u; return [Math.cos(a) * r, 1.15 * u - 0.05, z + Math.sin(a) * r]; }, o: number[] = [], q: number[] = []; for (let j = 0; j < N; j++) for (let i = 0; i < R; i++) { const l = j < N - 1 ? o : q, a = ring(j, i), d = ring(j, i + 1), e = ring(j + 1, i), f = ring(j + 1, i + 1); l.push(...a, ...e, ...d, ...d, ...e, ...f); }
      const g = (p: number[]): THREE.BufferGeometry => { const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); m.computeVertexNormals(); return m; }; b.add(g(o), { tint: 1, rough: 0.5 }).add(g(q), { tint: 2, rough: 0.3, glow: 1 });
    } },
    proot: { tris: 190, make(b) { // a root that comes up, bows over the road and goes looking for a foot
      const C = new THREE.CatmullRomCurve3([[0, -0.5, 0], [0, 0.7, -0.12], [0.05, 1.6, 0.16], [0, 2.1, 0.8], [-0.06, 1.9, 1.5], [0, 1.35, 1.85]].map((p) => new THREE.Vector3(...(p as [number, number, number])))), N = 12, R = 5, F = C.computeFrenetFrames(N), o: number[] = [], pt = (j: number, i: number): number[] => { const u = j / N, p = C.getPointAt(u), a = i / R * 6.2832, r = 0.25 * (1 - u) ** 0.8 * (1 + 0.16 * Math.sin(j * 2.1)) + 0.012, n = F.normals[j], w = F.binormals[j]; return [p.x + (n.x * Math.cos(a) + w.x * Math.sin(a)) * r, p.y + (n.y * Math.cos(a) + w.y * Math.sin(a)) * r, p.z + (n.z * Math.cos(a) + w.z * Math.sin(a)) * r]; };
      for (let j = 0; j < N; j++) for (let i = 0; i < R; i++) { const a = pt(j, i), d = pt(j, i + 1), e = pt(j + 1, i), f = pt(j + 1, i + 1); o.push(...a, ...d, ...e, ...d, ...f, ...e); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o, 3)); g.computeVertexNormals(); b.add(g, { tint: 1, rough: 0.85 });
      for (const [u, s, a] of [[0.34, 0.5, -0.9], [0.5, 0.46, 2.2], [0.64, 0.42, -0.4], [0.78, 0.34, 2.6]] as const) { const p = C.getPointAt(u), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.sin(a), 0.5, -0.5 + 0.3 * Math.cos(a)).normalize()), e = new THREE.Euler().setFromQuaternion(q); b.add(new THREE.ConeGeometry(0.085, s, 4).translate(0, s * 0.5, 0), { tint: 2, rough: 0.4, glow: 1 }, [p.x, p.y, p.z], [e.x, e.y, e.z], 1, true); }
      b.add(new THREE.OctahedronGeometry(0.11, 0), { tint: 2, rough: 0.3, glow: 1 }, [0, 1.3, 1.87], [0.3, 0, 0], [0.7, 1.5, 0.7]);
    } },
    pleaf: { tris: 12, make(b) { // five fingers
      const s = new THREE.Shape(); ([[0, 0], [0.16, 0.2], [0.5, 0.26], [0.27, 0.5], [0.32, 0.86], [0.1, 0.72], [0, 1.1], [-0.1, 0.72], [-0.32, 0.86], [-0.27, 0.5], [-0.5, 0.26], [-0.16, 0.2]] as const).forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); b.add(new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).rotateY(Math.PI), { tint: 1, rough: 0.9 }, [0, 0, 0], [0, 0, 0], 1, true);
    } },
  },
};

