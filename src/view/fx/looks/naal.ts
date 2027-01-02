/**
 * Naal: one thread of rose light and a needle that is never seen standing still. She draws lines, and wherever a line of hers runs something holds together.
 * A haul is one straight line that goes taut. A stitch runs from one to the next as fast as the eye, and pulls. The lifeline hangs between her and the tower for as long as it holds, with light walking along it. The great one is a net of stars over the whole land.
 * The bodies that hang in the stitch are joined by vfx.ts for as long as they do; here is only how it is sewn.
 */
import * as THREE from 'three';
import { ABILITIES } from '@/content/heroes';
import { HF, type Enemy, type Hero } from '@/sim/types';
import { solid, type Look } from '../looks';
import { col, len2, rnd } from '../common';
import type { Core } from '../core';
import { D } from '../decals';
import { act, AT, bodyOf, line, memo, moment, quake, tipOf } from '../dolls';
import { P } from '../recipes';
import { RB } from '../ribbons';
import { SH } from '../shapes';
import { lookQ, Q } from '../solids';
import type { ViewCtx } from '../../types';

const ROSE = '#ff9fd2', HOT = '#fff2fa', PINK = '#ff5fb0', DUSK = '#2b1440', WHITE = col('#ffffff'), STEEL = col('#f4ecff');
const HOOK = solid('nhook');
const TICKS = { ...P.needles, color: ROSE, life: [0.16, 0.2] as const }, STITCH = { ...P.clang, color: HOT, color2: PINK, form: [4, 0.11, 0, 0.05] as const, life: [0.2, 0.26] as const }, GLINT = { ...P.glint, color: ROSE }, MOTE = { ...P.firefly, color: HOT, color2: ROSE }, SPARK = { ...P.finespark, color: HOT, color2: PINK };
/** seconds until the hook is there, and how long the line is seen to pull */ const THROW = 0.2, PULLS = 0.5;
/** seconds in which a seam is sewn */ const SEWN = 0.26;

interface Tie { a: number; /** the third corner: a tower, −1 none */ b: number; /** tied to a friend instead: her seat */ friend: number; t: number; cut: number; slack: number; seen: number; /** where its ends were last */ pts: number[] }
interface Net { t: number; x: number; z: number; /** threads that run outward, each so many points x y z */ out: Float32Array[]; /** threads that run round */ round: Float32Array[]; loud: number }
const mem = memo(() => ({ ties: [null, null, null, null] as (Tie | null)[], needles: new Map<number, { x: number; y: number; z: number; dx: number; dz: number; f: number }>(), net: null as Net | null, rush: 0, /** where each one's hook was thrown from, when, and how far it gets before it bites */ throws: [0, 1, 2, 3].map(() => ({ x: 0, z: 0, t: -9, far: 11 })), frame: -1, n: 0 }));

/** a small cross of two threads: here it went through */
function cross(c: Core, x: number, y: number, z: number, s: number, loud: number): void { c.sprites.emit(STITCH, x, y, z, 0, 0, 0, 1.25 * s); if (loud > 0.9) c.sprites.emit(TICKS, x, y, z, 0, 0, 0, 1.1 * s); c.puff(SPARK, 3 * loud, x, y, z, 2.6, 1.6, 0.05); }
/** the bodies a line from here to there goes through, the nearest first */
function onLine(v: ViewCtx, x: number, z: number, tx: number, tz: number, r: number, n: number): Enemy[] { const dx = tx - x, dz = tz - z, l = len2(dx, dz) || 1, sx = dx / l, sz = dz / l, got: [Enemy, number][] = []; for (const e of v.state.enemies) { const a = (e.x - x) * sx + (e.z - z) * sz, b = Math.abs((e.x - x) * sz - (e.z - z) * sx); if (a > -0.4 && a < l + 0.6 && b < r + 0.5) got.push([e, a]); } return got.sort((p, q) => p[1] - q[1]).slice(0, n).map((q) => q[0]); }
/** thread that is under tension: white inside, rose around it, and it trembles */
function taut(c: Core, ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, a: number, shake = 0): void {
  const l = Math.sqrt((bx - ax) ** 2 + (by - ay) ** 2 + (bz - az) ** 2) || 1, n = Math.max(6, Math.min(20, Math.ceil(l * 1.6))), px = -(bz - az) / l, pz = (bx - ax) / l; for (const [kind, k, cc, g] of [[RB.STREAK, 1, ROSE, 1], [RB.STREAK, 0.36, HOT, 1]] as const) { c.ribbons.begin(kind, w * k, col(cc), a, g, 0.3); for (let i = 0; i <= n; i++) { const u = i / n, s = Math.sin(u * Math.PI) * shake * Math.sin(u * 11 + c.now * 74); c.ribbons.pt(ax + (bx - ax) * u + px * s, ay + (by - ay) * u + s * 0.5, az + (bz - az) * u + pz * s, 1, 1); } }
}
/** it lets go: both ends curl back to where they are held */
function snaps(c: Core, p: readonly number[], loud: number): void { const [ax, ay, az, bx, by, bz] = p, mx = (ax + bx) / 2, my = (ay + by) / 2, mz = (az + bz) / 2; c.sprites.emit(STITCH, mx, my, mz, 0, 0, 0, 1.6); c.puff(SPARK, 7 * loud, mx, my, mz, 3.4, 2, 0.1); for (const [x, y, z, s] of [[ax, ay, az, 1], [bx, by, bz, -1]] as const) act(c, 0.3, (k) => { const q = 1 - k * k; line(c, (u) => { const w = u * q, r = k * 0.9 * u * u; AT.x = x + (mx - x) * w + Math.sin(u * 7 + k * 9) * r * s; AT.y = y + (my - y) * w + Math.cos(u * 7 + k * 9) * r; AT.z = z + (mz - z) * w; }, 14, 0, 1, 0.065 * (1 - 0.5 * k), ROSE, 1 - k * k); }); }

/** The net of stars: knots where the threads cross, laid over the land once, while it grows it knows how high the ground is */
function weave(c: Core, v: ViewCtx, x: number, z: number, loud: number): Net {
  const b = v.def.bounds, R = Math.min(34, (b.type === 'rect' ? Math.hypot(b.hx, b.hz) : b.r) * 0.95), N = 12, M = 15, rings = 4, s = rnd(0, 1), out: Float32Array[] = [], round: Float32Array[] = [], put = (a: Float32Array, i: number, px: number, pz: number): void => { a[i * 3] = px; a[i * 3 + 1] = c.ground.edge(px, pz) < -0.2 ? -99 : c.y(px, pz) + 0.5; a[i * 3 + 2] = pz; };
  const knot = (i: number, r: number): [number, number] => { const a = s + (i % N) / N * 6.2832 + 0.16 * Math.sin(i * 2.7 + r), l = r * (1 + 0.10 * Math.sin(i * 1.9 + r * 0.7)); return [x + Math.sin(a) * l, z + Math.cos(a) * l]; };
  for (let i = 0; i < N; i++) { const a = new Float32Array(M * 3); for (let k = 0; k < M; k++) { const [px, pz] = knot(i, R * (0.04 + 0.96 * k / (M - 1))); put(a, k, px, pz); } out.push(a); } for (let q = 1; q <= rings; q++) { const a = new Float32Array((N * 3 + 1) * 3), r = R * q / rings * 0.9; for (let i = 0; i <= N * 3; i++) { const u = (i / 3) % N, j = Math.floor(u), f = u - j, [ax, az] = knot(j, r), [bx, bz] = knot(j + 1, r); put(a, i, (ax + (bx - ax) * f) - (((ax + bx) / 2 - x) * 0.14) * Math.sin(f * Math.PI), (az + (bz - az) * f) - (((az + bz) / 2 - z) * 0.14) * Math.sin(f * Math.PI)); } round.push(a); }
  return { t: 0, x, z, out, round, loud };
}
function net(c: Core, n: Net): void {
  const t = (n.t += c.dt), D0 = 1.9, grow = 1 - (1 - Math.min(1, t / 0.55)) ** 2.4, fade = t < 1.1 ? 1 : 1 - (t - 1.1) / (D0 - 1.1); if (fade <= 0) return; const w = (0.05 + 0.10 * Math.max(0, 1 - t / 0.5)) * (0.7 + 0.3 * n.loud);
  const run = (a: Float32Array, upto: number, wide: number, color: string, al: number): void => { const m = a.length / 3, end = upto * (m - 1); let on = false; for (let i = 0; i <= Math.min(m - 1, Math.ceil(end)); i++) { const k = Math.min(1, Math.max(0, end - i + 1)), j = i * 3, p = i ? j - 3 : j; if (a[j + 1] < -90) { on = false; continue; } if (!on) { c.ribbons.begin(RB.STREAK, wide, col(color), al, 1, 0.3); on = true; } c.ribbons.pt(a[p] + (a[j] - a[p]) * k, a[p + 1] > -90 ? a[p + 1] + (a[j + 1] - a[p + 1]) * k : a[j + 1], a[p + 2] + (a[j + 2] - a[p + 2]) * k, 1, 1); } };
  for (const a of n.out) { run(a, grow, w * 2.2, ROSE, 0.9 * fade * n.loud); run(a, grow, w * 0.8, HOT, fade); } n.round.forEach((a, q) => { const k = Math.min(1, Math.max(0, (t - 0.10 - q * 0.10) / 0.34)); if (k > 0) { run(a, k, w * 1.8, ROSE, 0.85 * fade * n.loud); run(a, k, w * 0.65, HOT, fade); } });
}

export const look: Look = {
  solids: { /** a small bright hook with the eye of a needle */ nhook: { tris: 140, make(b) { const t = new THREE.TorusGeometry(0.19, 0.044, 4, 8, 3.9); b.add(t, { tint: 1, rough: 0.14, metal: 0.8 }, [0, -0.19, 0.34], [0, Math.PI / 2, 2.2]).add(new THREE.CylinderGeometry(0.03, 0.045, 0.62, 5).rotateX(Math.PI / 2), { tint: 1, rough: 0.14, metal: 0.8 }, [0, 0, 0.02]).add(new THREE.TorusGeometry(0.06, 0.018, 3, 6).rotateY(Math.PI / 2), { tint: 2, rough: 0.3, glow: 1 }, [0, 0, -0.34], [0, 0, 0], [1, 1, 1.6]).add(new THREE.ConeGeometry(0.055, 0.16, 4), { tint: 1, rough: 0.1, metal: 0.8 }, [0, -0.36, 0.22], [2.5, 0, 0]); } } },

  cast(c, e, v, loud) {
    const { x, z, tx, tz, dir, form } = e, y = c.y(x, z), sx = Math.sin(dir), sz = Math.cos(dir), m = mem(c), i = e.by & 3, k0 = 0.55 + 0.45 * loud, by = e.by;
    if (e.slot === 'a') { // the line flies out, bites, and everything on it comes along
      const first = onLine(v, x, z, tx, tz, 0.8, form === 1 ? 4 : 1).pop(), w = m.throws[i]; w.x = x; w.z = z; w.t = c.now; w.far = first ? Math.max(0.7, len2(first.x - x, first.z - z)) : len2(tx - x, tz - z);
      const t = tipOf(c, v, by, 'hand'); c.sprites.emit(STITCH, t.x, t.y, t.z, sx, 0, sz, 1.5 * k0); c.decals.add(D.LINE, x + sx * w.far / 2, z + sz * w.far / 2, 0.55, col(ROSE), 0.4, { rot: dir, hz: w.far / 2, alpha: 0.75 * loud });
      c.later(THROW, () => {
        const got = onLine(v, x, z, tx, tz, 0.8, form === 1 ? 4 : 1); if (!got.length) { act(c, 0.22, (k) => { const h = tipOf(c, v, by, 'hand'), q = 1 - k; taut(c, h.x, h.y, h.z, h.x + (tx - x) * q, h.y, h.z + (tz - z) * q, 0.07 * k0, 1, 0.3 * k); }); return; }
        for (const g of got) { const b = bodyOf(c, v, g); cross(c, b.x, b.y + 0.5 * b.s, b.z, 1.6, loud); c.decals.add(D.BURST, b.x, b.z, 1.7, col(ROSE), 0.28, { p: 1, alpha: loud }); } quake(v, 0.12 * loud, got[0].x, got[0].z);
        const hold = form === 2 ? (ABILITIES.haulin.forms[1].v as { dur: number }).dur : PULLS, ids = got.map((g) => g.id); act(c, hold, (k, tt) => { // drawn tight, and whoever hangs on it slides
          const h = tipOf(c, v, by, 'hand'); let ax = h.x, ay = h.y, az = h.z; for (const id of ids) { const g = v.state.enemies.find((q) => q.id === id); if (!g) continue; const b = bodyOf(c, v, g), by_ = b.y + 0.5 * b.s, end = Math.max(0, 1 - (1 - k) * 6), bx = b.x, bz = b.z, r = 0.55 * b.s; taut(c, ax, ay, az, bx, by_, bz, 0.085 * k0, 1 - end, 0.12 * Math.max(0, 1 - tt * 5)); for (let q = 0; q < 2; q++) line(c, (u) => { const a = u * 6.283 + c.now * 5 * (q ? 1 : -1); AT.x = bx + Math.sin(a) * r; AT.z = bz + Math.cos(a) * r; AT.y = by_ + 0.16 * (q ? 1 : -1) + 0.1 * Math.sin(a * 2); }, 12, 0, 1, 0.05, q ? HOT : ROSE, (1 - end) * loud, false); ax = bx; ay = by_; az = bz; if (tt < PULLS && Math.random() < 26 * c.dt) c.sprites.emit(P.skirt, bx, c.y(bx, bz) + 0.1, bz, rnd(-1, 1), 0.5, rnd(-1, 1), 0.9, c.dust); }
        }); c.later(hold, () => { const g = v.state.enemies.find((q) => q.id === ids[0]), h = tipOf(c, v, by, 'hand'), hx = h.x, hy = h.y, hz = h.z; if (g) { const b = bodyOf(c, v, g); snaps(c, [hx, hy, hz, b.x, b.y + 0.5 * b.s, b.z], loud); } });
      });
    } else if (e.slot === 'b') { // one needle through all of them, nearest first, faster than one can count
      const t = tipOf(c, v, by, 'hand'), pts: number[] = [t.x, t.y, t.z], left = v.state.enemies.filter((q) => len2(q.x - tx, q.z - tz) < 5.6), ids: number[] = [], most = form === 1 ? (e.rank > 3 ? 12 : 9) : ABILITIES.stitch.n.n[Math.max(1, e.rank) - 1]; let cx = t.x, cz = t.z;
      left.sort((p, q) => len2(p.x - tx, p.z - tz) - len2(q.x - tx, q.z - tz)); left.length = Math.min(left.length, most); while (left.length) { let b = 0, bd = 1e9; left.forEach((q, k) => { const d = (q.x - cx) ** 2 + (q.z - cz) ** 2; if (d < bd) { bd = d; b = k; } }); const q = left.splice(b, 1)[0], o = bodyOf(c, v, q); ids.push(q.id); pts.push(o.x, o.y + 0.55 * o.s, o.z); cx = q.x; cz = q.z; }
      c.decals.add(D.RING, tx, tz, 5, col(ROSE), 0.4, { p: 1, alpha: 0.7 * loud }); const n = pts.length / 3 - 1; if (n < 1) return; const len: number[] = [0]; for (let k = 1; k <= n; k++) len.push(len[k - 1] + Math.hypot(pts[k * 3] - pts[k * 3 - 3], pts[k * 3 + 1] - pts[k * 3 - 2], pts[k * 3 + 2] - pts[k * 3 - 1])); const L = len[n]; let gone = 0;
      act(c, SEWN + 0.34, (_k, tt) => { const hd = Math.min(1, tt / SEWN) * L, tl = Math.max(0, tt - SEWN) / 0.34, a = tl < 0.4 ? 1 : 1 - (tl - 0.4) / 0.6, w = (tl > 0 && tl < 0.25 ? 0.15 : 0.085) * k0; for (let j = gone + 1; j <= n && len[j] <= hd; j++) { gone = j; cross(c, pts[j * 3], pts[j * 3 + 1], pts[j * 3 + 2], 1.15, loud); }
        for (let j = 1; j <= n; j++) { if (len[j - 1] > hd) break; const u = Math.min(1, (hd - len[j - 1]) / Math.max(1e-3, len[j] - len[j - 1])), p = j * 3; let bx = pts[p - 3] + (pts[p] - pts[p - 3]) * u, by_ = pts[p - 2] + (pts[p + 1] - pts[p - 2]) * u, bz = pts[p - 1] + (pts[p + 2] - pts[p - 1]) * u; const arch = 0.5 * Math.sin(u * Math.PI); if (u >= 1 || arch < 0.02) { taut(c, pts[p - 3], pts[p - 2], pts[p - 1], bx, by_, bz, j === 1 ? w * 0.5 : w, a * (j === 1 ? 1 - tl : 1), tl > 0 ? 0.1 * (1 - tl) : 0); } else { taut(c, pts[p - 3], pts[p - 2], pts[p - 1], bx, by_ + arch * 0.6, bz, w, 1); } if (u < 1) { by_ += arch * 0.6; lookQ(pts[p] - bx, pts[p + 1] - by_, pts[p + 2] - bz); c.light.push(SH.NEEDLE, bx, by_, bz, Q.x, Q.y, Q.z, Q.w, 1.7, 1.7, 1.5, STEEL); c.trail(700900 + i, bx, by_, bz, 0.22 * k0, col(ROSE), 0.14, RB.LIGHT, 1, 1); } } });
      c.later(SEWN, () => { const k = tipOf(c, v, by, 'hand'); c.sprites.emit(P.pop, k.x, k.y, k.z, 0, 0, 0, 1.3, WHITE, col(ROSE)); });
      if (form === 2) c.later(SEWN + 0.02, () => { // drawn tight: everything runs to the knot in the middle
        c.decals.add(D.BURST, tx, tz, 4.2, col(ROSE), 0.3, { p: 1, alpha: loud }); const g = c.y(tx, tz) + 0.9; c.later(0.22, () => { c.sprites.emit(STITCH, tx, g, tz, 0, 0, 0, 3.2 * k0); c.sprites.emit(P.rays, tx, g, tz, 0, 0, 0, 2.2 * k0, col(HOT)); quake(v, 0.18 * loud, tx, tz); }); act(c, 1.4, (k) => { const a = k < 0.8 ? 1 : (1 - k) * 5; for (const id of ids) { const q = v.state.enemies.find((o) => o.id === id); if (!q) continue; const b = bodyOf(c, v, q); taut(c, b.x, b.y + 0.55 * b.s, b.z, tx, g, tz, 0.06 * k0, a, k < 0.2 ? 0.15 : 0.02); } for (let h = 0; h < 2; h++) line(c, (u) => { const s = u * 6.283 * (h ? 1 : -1) + c.now * 3; AT.x = tx + Math.sin(s) * 0.34; AT.y = g + (h ? 0.18 : -0.18) * Math.cos(s); AT.z = tz + Math.cos(s) * 0.34; }, 12, 0, 1, 0.07, h ? HOT : ROSE, a, false); });
      });
    } else if (e.slot === 'c') { // it is thrown, goes round the tower twice, and holds
      let a = -1, bd = 6.3; for (const t of v.state.towers) { const q = (t.x - tx) ** 2 + (t.z - tz) ** 2; if (q < bd) { bd = q; a = t.id; } } let friend = -1; if (a < 0) { bd = 9; for (const h of v.state.heroes) { const q = (h.x - tx) ** 2 + (h.z - tz) ** 2; if (h.id !== by && h.state === 'alive' && q < bd) { bd = q; friend = h.id; } } } let b = -1; const A = v.state.towers.find((t) => t.id === a); if (A && form === 1) { bd = (ABILITIES.lifeline.forms[0].v as { r: number }).r ** 2; for (const t of v.state.towers) { const q = (t.x - A.x) ** 2 + (t.z - A.z) ** 2; if (t !== A && q <= bd) { bd = q; b = t.id; } } }
      m.ties[i] = { a, b, friend, t: 0, cut: 0, slack: 0, seen: c.now, pts: [] }; for (const id of [a, b]) { const t = v.state.towers.find((q) => q.id === id); if (!t) continue; const g = c.y(t.x, t.z), lag = id === b ? 0.16 : 0.08; c.later(lag, () => { c.decals.add(D.RING, t.x, t.z, 2.2, col(ROSE), 0.45, { p: 1 }); c.sprites.emit(STITCH, t.x, g + 1.7, t.z, 0, 0, 0, 2); c.wheel(GLINT, 6 * loud, t.x, t.z, 1.1, 0.4, 0.1, 3, 1, 1.1); act(c, 0.45, (k) => { const q = Math.min(1, k * 2.2); for (let h = 0; h < 2; h++) line(c, (u) => { const s = u * 12.6 + k * 5; AT.x = t.x + Math.sin(s) * 1.15; AT.z = t.z + Math.cos(s) * 1.15; AT.y = g + 0.3 + u * 2.2 + h * 0.07; }, 30, Math.max(0, k * 1.5 - 0.5), q, h ? 0.05 : 0.11, h ? HOT : ROSE, 1); }); }); }
    } else { // light over the land
      moment(c, x, y + 1, z, DUSK, ROSE, loud); m.net = weave(c, v, x, z, loud); m.rush = c.now + (form === 2 ? 12 : ABILITIES.patchwork.n.dur[0]); c.sprites.emit(STITCH, x, y + 2.3, z, 0, 1, 0, 3.4 * k0); c.sprites.emit(P.rays, x, y + 2, z, 0, 0, 0, 3.4 * k0, col(HOT)); c.decals.add(D.RING, x, z, 9, col(ROSE), 0.5, { p: 1, alpha: loud }); c.decals.add(D.BURST, x, z, 5, col(HOT), 0.36, { p: 1, alpha: loud }); c.wheel(MOTE, 16 * loud, x, z, 0.9, 0.5, 3, 3.6, 1.6, 1.4); c.flash(x, y + 2.2, z, ROSE, 26 * loud, 14, 0.4); if (loud > 0.9) c.overlay.rays(x, y + 1, z, ROSE, 0.6);
      for (const t of v.state.towers) { const d = len2(t.x - x, t.z - z), g = c.y(t.x, t.z); c.later(0.12 + Math.min(0.5, d * 0.018), () => { c.decals.add(D.RING, t.x, t.z, 2.5, col(ROSE), 0.6, { p: 1 }); c.sprites.emit(STITCH, t.x, g + 2.6, t.z, 0, 0, 0, 2.6); c.wheel(GLINT, 5 * loud, t.x, t.z, 1, 0.4, 0.1, 3.4, 1.2, 1.1); act(c, 0.7, (k) => { const q = 1 - (1 - Math.min(1, k * 2)) ** 2; line(c, (u) => { const s = u * 6.283 + k * 2; AT.x = t.x + Math.sin(s) * 1.35; AT.z = t.z + Math.cos(s) * 1.35; AT.y = g + 0.2 + q * 2.6; }, 20, 0, 1, 0.10 * (1 - k * 0.6), ROSE, k < 0.6 ? 1 : (1 - k) * 2.5, false); }); }); }
      const l = v.def.lamp; if (l) c.later(0.4, () => { c.decals.add(D.RING, l.x, l.z, 4.2, col(ROSE), 0.7, { p: 1 }); c.sprites.emit(P.rays, l.x, l.y, l.z, 0, 0, 0, 3.4, col(HOT)); c.wheel(MOTE, 12 * loud, l.x, l.z, 1.2, 0.3, 0.2, 2.4, 1.2, 1.5); });
    }
  },

  shots: {
    /** thinner than anything else that flies, and the thread it draws stays for a moment */
    needle(c, p, t, v) {
      const m = mem(c), L = v.localSlots.includes(p.owner) ? 1 : 0.55, l = Math.sqrt(p.vx * p.vx + p.vy * p.vy + p.vz * p.vz) || 1, k = 700000 + (p.id % 9000) * 2; lookQ(p.vx, p.vy, p.vz); const s = p.crit ? 1.75 : 1.4; c.light.push(SH.NEEDLE, t.x, t.y, t.z, Q.x, Q.y, Q.z, Q.w, s, s, s, STEEL); c.trail(k, t.x - p.vx / l * 0.5, t.y - p.vy / l * 0.5, t.z - p.vz / l * 0.5, (p.crit ? 0.24 : 0.17) * (0.6 + 0.4 * L), col(ROSE), 0.30, RB.STREAK, 1, 0.6 + 0.4 * L); if (L > 0.9) c.trail(k + 1, t.x, t.y, t.z, 0.045, WHITE, 0.34, RB.STREAK, 1, 1);
      let q = m.needles.get(p.id); if (!q) { m.needles.set(p.id, q = { x: 0, y: 0, z: 0, dx: 0, dz: 0, f: 0 }); if (t.age < 0.06) c.sprites.emit(TICKS, t.x, t.y, t.z, p.vx / l, 0, p.vz / l, 0.9); } q.x = t.x; q.y = t.y; q.z = t.z; q.dx = p.vx / l; q.dz = p.vz / l; q.f = m.n;
    },
    hook(c, p, t, v) { const w = mem(c).throws[p.owner & 3]; if (c.now - w.t > THROW) return; /* the rules let it fly on; here it stays where it has bitten */ const gone = Math.max(1e-3, len2(t.x - w.x, t.z - w.z)), stop = Math.min(1, w.far / gone), X = w.x + (t.x - w.x) * stop, Z = w.z + (t.z - w.z) * stop; const L = v.localSlots.includes(p.owner) ? 1 : 0.55, h = tipOf(c, v, p.owner, 'hand'), l = len2(p.vx, p.vz) || 1, hx = h.x, hy = h.y, hz = h.z; lookQ(p.vx, 0.05 * l, p.vz, t.age * 14); c.light.push(HOOK, X, t.y, Z, Q.x, Q.y, Q.z, Q.w, 1.7, 1.7, 1.7, STEEL, col(ROSE), 1.2); taut(c, hx, hy, hz, X - p.vx / l * 0.5, t.y, Z - p.vz / l * 0.5, 0.085 * (0.55 + 0.45 * L), 1, 0.16); c.trail(700950 + (p.owner & 3), X, t.y, Z, 0.3 * (0.55 + 0.45 * L), col(ROSE), 0.12, RB.LIGHT, 1, L); },
  },

  each(c, v, x) {
    const h = x as Hero, m = mem(c), i = h.id & 3, L = v.localSlots.includes(h.id) ? 1 : 0.55, px = h.px + (h.x - h.px) * v.alpha, pz = h.pz + (h.z - h.pz) * v.alpha, y = c.y(px, pz);
    if (h.dashT > 0 || h.flags & HF.DASHING) { const s = c.now * 21; c.trail(700800 + i, px + Math.sin(s) * 0.55, y + 0.75 + 0.35 * Math.sin(s * 0.5), pz + Math.cos(s) * 0.55, 0.26 * (0.55 + 0.45 * L), col(ROSE), 0.4, RB.LIGHT, 1, 1); c.trail(700810 + i, px - Math.sin(s) * 0.5, y + 1.1, pz - Math.cos(s) * 0.5, 0.06, WHITE, 0.45, RB.STREAK, 1, 1); if (Math.random() < 26 * c.dt) c.sprites.emit(MOTE, px + rnd(-0.5, 0.5), y + rnd(0.3, 1.5), pz + rnd(-0.5, 0.5), 0, 0.4, 0, 1.2); } // a turn on her toes with the ribbon round her

    // ---- the lifeline
    const T = m.ties[i]; if (T) {
      T.t += c.dt; const A = T.friend >= 0 ? v.state.heroes[T.friend] : v.state.towers.find((t) => t.id === T.a), B = T.b >= 0 ? v.state.towers.find((t) => t.id === T.b) : undefined, held = (h.flags & HF.TIED) !== 0 && h.state === 'alive'; if (held) T.seen = c.now; if (!A || !held && T.t > 0.25 && c.now - T.seen > 0.04) { if (T.pts.length) snaps(c, T.pts, L); m.ties[i] = null; }
      else {
        const H = tipOf(c, v, h.id, 'hand'), hx = H.x, hy = Math.max(y + 0.9, H.y - 0.1), hz = H.z, ax = T.friend >= 0 ? (A as Hero).px + ((A as Hero).x - (A as Hero).px) * v.alpha : A.x, az = T.friend >= 0 ? (A as Hero).pz + ((A as Hero).z - (A as Hero).pz) * v.alpha : A.z, ay = c.y(ax, az) + (T.friend >= 0 ? 1.1 : 1.6), go = Math.min(1, T.t / 0.1), d = len2(ax - hx, az - hz), rope = ABILITIES.lifeline.n.rope[0], loose = d > rope + 0.3; T.slack = Math.max(0, Math.min(1, T.slack + c.dt * (loose ? 4 : -6))); T.pts = [hx, hy, hz, ax, ay, az];
        const seg = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, off: number): void => { // light walks along it from her to them
          const l = Math.sqrt((x1 - x0) ** 2 + (z1 - z0) ** 2) || 1, n = Math.max(8, Math.min(26, Math.ceil(l * 1.8))), sag = 0.25 + 1.1 * T.slack, dim = loose ? 0.45 + 0.3 * Math.sin(c.now * 24) : 1, f = (u: number): void => { AT.x = x0 + (x1 - x0) * u; AT.z = z0 + (z1 - z0) * u; AT.y = Math.max(c.ground.y(AT.x, AT.z) + 0.12, y0 + (y1 - y0) * u - sag * Math.sin(Math.PI * u) * 0.6 + 0.05 * Math.sin(u * 9 + c.now * 5)); };
          c.ribbons.begin(RB.STREAK, 0.15 * (0.55 + 0.45 * L), col(loose ? PINK : ROSE), 0.85 * dim * (0.5 + 0.5 * L), 1, off); for (let k = 0; k <= n * go; k++) { f(k / n); c.ribbons.pt(AT.x, AT.y, AT.z, 1, 1); } c.ribbons.begin(RB.STREAK, 0.05, WHITE, dim, 1, off); for (let k = 0; k <= n * go; k++) { f(k / n); c.ribbons.pt(AT.x, AT.y, AT.z, 1, 1); }
          for (let q = 0; q < 3; q++) { const u = (c.now * 6.5 / Math.max(4, l) + q / 3 + off) % 1, w = 0.9 / l; line(c, f, 6, Math.max(0, u - w), Math.min(1, u + w), 0.24 * (0.5 + 0.5 * L), HOT, dim * (loose ? 0.3 : 1)); } };
        seg(hx, hy, hz, ax, ay, az, 0); if (B) { const by = c.y(B.x, B.z) + 1.6; seg(ax, ay, az, B.x, by, B.z, 0.33); seg(B.x, by, B.z, hx, hy, hz, 0.66); }
        for (const t of [T.friend >= 0 ? null : A, B]) if (t) { const g = c.y(t.x, t.z); for (let q = 0; q < 2; q++) line(c, (u) => { const s = u * 6.283 * 0.8 + c.now * (q ? 1.6 : -1.3) + q; AT.x = t.x + Math.sin(s) * 1.2; AT.z = t.z + Math.cos(s) * 1.2; AT.y = g + 0.5 + q * 1.1 + 0.06 * Math.sin(s * 2); }, 16, 0, 1, 0.055, q ? HOT : ROSE, 0.9 * L); }
        if ((T.cut -= c.dt) < 0) { T.cut = ABILITIES.lifeline.n.beat[0]; let n = 5; const ends = B ? [[hx, hz, ax, az], [ax, az, B.x, B.z], [B.x, B.z, hx, hz]] : [[hx, hz, ax, az]]; for (const [x0, z0, x1, z1] of ends) for (const g of onLine(v, x0, z0, x1, z1, 0.25, 4)) { if (n-- <= 0) break; const b = bodyOf(c, v, g); cross(c, b.x, b.y + 0.55 * b.s, b.z, 0.95, L); } }
      }
    }

    if (m.frame === c.now) return; m.frame = c.now; m.n++;
    for (const [id, q] of m.needles) if (q.f < m.n - 1) { m.needles.delete(id); c.sprites.emit(STITCH, q.x + q.dx * 0.25, q.y, q.z + q.dz * 0.25, 0, 0, 0, 1.1); } // it is not there any more: it went in
    if (m.net) { net(c, m.net); if (m.net.t > 1.9) m.net = null; }
    if (c.now < m.rush && m.rush - c.now < 30) { const left = m.rush - c.now, a = Math.min(1, left / 0.8), on = Math.floor(c.now * 2.2) !== Math.floor((c.now - c.dt) * 2.2); for (const t of v.state.towers) { const g = c.y(t.x, t.z); line(c, (u) => { const s = u * 5.2 + c.now * 2.4 + t.id; AT.x = t.x + Math.sin(s) * 0.85; AT.z = t.z + Math.cos(s) * 0.85; AT.y = g + 3.1 + 0.07 * Math.sin(c.now * 3 + t.id); }, 14, 0, 1, 0.065, ROSE, a); if (on && Math.random() < 0.5) c.sprites.emit(GLINT, t.x + rnd(-0.8, 0.8), g + rnd(1.5, 3.2), t.z + rnd(-0.8, 0.8), 0, 0.6, 0, 1); } }
  },
};
