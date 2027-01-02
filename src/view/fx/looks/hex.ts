/**
 * The Hex Totem: it looks at somebody, and from then on that one is looked at. Two threads, green and plum, wind over to whoever it has cursed, and an eye hangs over the head for as long as the curse lasts.
 * The small ones become toads: a clap of green smoke, and something else sits there. With Evil Eye the curse leaves the one who falls and jumps to the next. Awake the great eye opens over the totem, and everybody is seen at once.
 */
import * as THREE from 'three';
import { hasSig, towerStats } from '@/content/towers';
import { TOP_LEVEL, type Enemy, type Tower } from '@/sim/types';
import { solid, type Look } from '../looks';
import { FL } from '../atlas';
import { col, len2, rnd } from '../common';
import type { Core } from '../core';
import { D } from '../decals';
import { act, bodyOf, BODY, memo, quake } from '../dolls';
import { P } from '../recipes';
import { RB } from '../ribbons';
import { M } from '../sprites';
import { clamp01, h1, pop, room, some, standing } from '../towerkit';
import type { ViewCtx } from '../../types';

const LEAFLIGHT = '#8cf05a', PALE = '#efffb8', PLUM = '#9a5cf0', DARK = '#2c163c', BILE = '#4fae3c', GOLD = '#ffe6a0';
const EYE = solid('hxeye'), /** seconds a curse holds, and how far it jumps (sim/towers/hex.ts) */ CURSED = 5, JUMP = 6;
const PUFF = { ...P.smoke, life: [0.3, 0.55] as const, size: [0.17, 0.3] as const, gravity: -1, drag: 3, color: '#a6e86a', color2: '#4d8f3e' }, PLUMP = { ...PUFF, color: '#c79af2', color2: '#6d3fb8' }, POP = { ...P.pop, color: PALE, color2: LEAFLIGHT }, STAR = { ...P.thud, color: PALE, color2: LEAFLIGHT, form: [7, 0.5, 0, 0.05] as const };
const BUBBLE = { mode: M.SPRITE, frames: [FL.BUBBLE], life: [0.5, 0.9] as const, size: [0.08, 0.17] as const, gravity: -1.4, drag: 1, turb: 0.3, color: LEAFLIGHT, color2: PALE, glow: 1 };

interface Mark { id: number; from: number; until: number; x: number; y: number; z: number; s: number; h: number }
interface Totem { shot: number; on: Mark[]; toads: { id: number; until: number; x: number; z: number; burst: boolean }[] }
const totems = memo(() => new Map<number, Totem>());
const own = (c: Core, t: Tower): Totem => { const m = totems(c); let T = m.get(t.id); if (!T) m.set(t.id, T = { shot: t.shotT, on: [], toads: [] }); return T; };
const eyeY = (c: Core, t: Tower): number => c.y(t.x, t.z) + 1.7 + 0.3 * t.level;

/** An eye that faces whoever looks at the picture. open 0..1 */
function eye(c: Core, x: number, y: number, z: number, s: number, open: number, iris: THREE.Color, lid: THREE.Color): void { if (s < 0.02) return; const q = c.ctx.engine.camera.quaternion; c.light.push(EYE, x, y, z, q.x, q.y, q.z, q.w, s, s * Math.max(0.06, open), s, iris, lid, 1); }
/** two threads that wind round each other, from a to b; the piece tl..hd of them is there */
function spell(c: Core, ax: number, ay: number, az: number, bx: number, by: number, bz: number, tl: number, hd: number, w: number, arch: number): void {
  const l = len2(bx - ax, bz - az) || 1, nx = -(bz - az) / l, nz = (bx - ax) / l, turns = 1.5 + l * 0.25; for (let s = 0; s < 2; s++) { c.ribbons.begin(RB.STREAK, w, col(s ? PLUM : LEAFLIGHT), 1, 1); const n = 14; for (let i = 0; i <= n; i++) { const u = tl + (hd - tl) * i / n, a = u * turns * 6.283 + s * Math.PI - c.now * 9, r = 0.3 * Math.sin(u * Math.PI) ** 0.6; c.ribbons.pt(ax + (bx - ax) * u + nx * Math.sin(a) * r, ay + (by - ay) * u + arch * Math.sin(u * Math.PI) + Math.cos(a) * r, az + (bz - az) * u + nz * Math.sin(a) * r, 1, (0.2 + 0.8 * i / n) * (i === n ? 0.5 : 1)); } }
}
/** it goes over from one place to somebody, and there the eye opens */
function lay(c: Core, v: ViewCtx, T: Totem, ax: number, ay: number, az: number, e: Enemy, until: number, hard: boolean): void {
  const FLY = 0.2, old = T.on.find((m) => m.id === e.id); bodyOf(c, v, e); const m: Mark = old ?? { id: e.id, from: c.now + FLY, until, x: BODY.x, y: BODY.top, z: BODY.z, s: BODY.s, h: e.hp }; m.until = until; if (!old) { if (T.on.length > 11) T.on.shift(); T.on.push(m); }
  act(c, FLY + 0.16, (_k, t) => spell(c, ax, ay, az, m.x, m.y - 0.3 * m.s, m.z, clamp01((t - 0.16) / FLY), clamp01(t / FLY), hard ? 0.12 : 0.085, 1.1));
  c.later(FLY, () => { c.sprites.emit(STAR, m.x, m.y - 0.2, m.z, 0, 0, 0, 1.5 * (0.6 + 0.4 * room(c, 0.5))); c.puff(BUBBLE, 4, m.x, m.y - 0.3, m.z, 1.2, 1.6, 0.3 * m.s); });
}
/** Not what it was any more. */
function toad(c: Core, x: number, z: number, r: number): void {
  const y = c.y(x, z), k = room(c, 0.6), s = (0.75 + r) * (0.55 + 0.45 * k); c.puff(PUFF, 5 * k * k, x, y + 0.45, z, 3.4 * s, 2, 0.2, s); c.puff(PLUMP, 2 * k * k, x, y + 0.5, z, 2.6 * s, 2.4, 0.2, s); c.sprites.emit(STAR, x, y + 0.5, z, 0, 0, 0, 2.4 * s * (0.6 + 0.4 * k)); c.sprites.emit(P.rays, x, y + 0.5, z, 0, 0, 0, 1.3 * s, col(PALE)); c.decals.add(D.RIPPLE, x, z, 1.25 * s, col(LEAFLIGHT), 0.5, { p: 1 }); c.puff(BUBBLE, 3, x, y + 0.3, z, 1.5, 2.4, 0.2, 1.2);
}
/** a toad has burst, and everybody round it knows */
function splat(c: Core, x: number, z: number, r: number): void { const y = c.y(x, z); c.decals.add(D.BLOTCH, x, z, r, col(BILE), 1.4, { color2: col(PALE) }); c.decals.add(D.RING, x, z, r, col(LEAFLIGHT), 0.3, { p: 1 }); c.puff(PUFF, 4, x, y + 0.4, z, 4.5, 2.5, 0.2, 1.1); c.puff({ ...P.drop, size: [0.1, 0.2] as const }, 9, x, y + 0.5, z, 4.5, 5, 0.1, 1, col(LEAFLIGHT), col(PALE)); }

export const look: Look = {
  each: (c, v, x) => {
    const t = x as Tower, T = own(c, t), now = c.now; if (t.shotT !== T.shot) { const ago = v.state.time - t.shotT; T.shot = t.shotT; const e = ago < 0.3 ? v.state.enemies.find((q) => q.id === t.targetId) : undefined; if (e) lay(c, v, T, t.x, eyeY(c, t), t.z, e, now + CURSED, t.branch === 'b'); }
    let w = 0; const L = T.on, fell: Mark[] = []; for (const m of L) {
      const e = v.state.enemies.find((q) => q.id === m.id), left = m.until - now; if (!e || e.hp <= 0) { if (left > 0) fell.push(m); continue; } if (left <= 0) { c.sprites.emit(POP, m.x, m.y + 0.5 * m.s, m.z, 0, 0, 0, 0.8); continue; } L[w++] = m; bodyOf(c, v, e); m.x = BODY.x; m.y = BODY.top; m.z = BODY.z; m.s = BODY.s; const on = pop((now - m.from) / 0.2, 0.7); if (now < m.from) continue;
      const big = 0.42 + 0.16 * Math.min(2, m.s), blink = Math.abs(((now * 0.45 + h1(m.id)) % 1) - 0.5) < 0.03 ? 0.15 : 1; eye(c, m.x, m.y + 0.5 + 0.07 * Math.sin(now * 3 + m.id), m.z, big * on * clamp01(left / 0.15 + 0.2), blink * (0.55 + 0.45 * clamp01(left)), col(LEAFLIGHT), col(DARK)); if (some(c, 2.2)) c.sprites.emit(BUBBLE, m.x + rnd(-0.3, 0.3) * m.s, m.y - 0.3, m.z + rnd(-0.3, 0.3) * m.s, 0, 0.6, 0, 1);
    } L.length = w;
    if (t.branch === 'b') for (const m of fell.slice(0, 3)) { let b: Enemy | null = null, bs = -1; for (const o of v.state.enemies) { if (o.hp <= 0 || len2(o.x - m.x, o.z - m.z) > JUMP || L.some((q) => q.id === o.id)) continue; const s = o.hp + o.shield; if (s > bs) { bs = s; b = o; } } if (b) lay(c, v, T, m.x, m.y + 0.5, m.z, b, m.until + 2, true); }
    if (T.toads.length) { let n = 0; for (const q of T.toads) { const e = v.state.enemies.find((o) => o.id === q.id); if (now > q.until) continue; if (!e || e.hp <= 0) { if (q.burst) splat(c, q.x, q.z, 1.6); continue; } q.x = e.x; q.z = e.z; T.toads[n++] = q; } T.toads.length = n; }
  },
  tower: (c, e, v) => { if (e.k !== 'toad') return; toad(c, e.x, e.z, e.r); const t = standing(v, e.id); if (!t) return; const burst = t.level >= TOP_LEVEL && hasSig(t.craft); let b: Enemy | null = null, bd = 0.5; for (const o of v.state.enemies) { const d = len2(o.x - e.x, o.z - e.z); if (d < bd) { bd = d; b = o; } } const T = own(c, t); if (b && T.toads.length < 40) { const q = T.toads.find((o) => o.id === b!.id), until = c.now + (v.state.time - t.shotT < 0.2 ? 5 : towerStats('hex', t.level, t.branch, t.craft).stun); if (q) q.until = until; else T.toads.push({ id: b.id, until, x: b.x, z: b.z, burst }); } },
  wake: (c, e, v) => { // it opens its great eye
    const t = standing(v, e.id), y = t ? eyeY(c, t) + 1.9 : c.y(e.x, e.z) + 4, cam = c.ctx.engine.camera.position, to = len2(cam.x - e.x, cam.z - e.z) || 1, fx = (cam.x - e.x) / to * 1.5, fz = (cam.z - e.z) / to * 1.5, g = c.y(e.x, e.z), SEE = 1.1, n = 16, s0 = rnd(0, 6.28); c.overlay.tone(e.x, g, e.z, DARK, 0.42, e.t, e.r);
    act(c, e.t + SEE, (_k, q) => { const open = q < e.t ? 0.08 + 0.3 * clamp01((q / e.t - 0.35) * 1.6) : (0.38 + 0.8 * pop((q - e.t) / 0.12, 0.5)) * (1 - clamp01((q - e.t - SEE * 0.6) / (SEE * 0.4)) ** 2), s = 2.3 * pop(q / 0.25, 0.3) * (1 + 0.1 * (q > e.t ? 1 - clamp01((q - e.t) * 3) : 0)); eye(c, e.x + fx, y + 0.1 * Math.sin(q * 5), e.z + fz, s * (q > e.t + SEE * 0.75 ? 1 - clamp01((q - e.t - SEE * 0.75) / (SEE * 0.25)) : 1), open, col(LEAFLIGHT), col(PLUM)); });
    act(c, e.t, (k) => { for (let i = 0; i < n; i++) { const a = s0 + i / n * 6.283 + k * 1.2, d = e.r * (1 - 0.1 * (i % 2)), l = 0.5 + 0.9 * k; c.ribbons.begin(RB.STREAK, 0.09, col(i % 2 ? PLUM : LEAFLIGHT), k, 1); for (let j = 0; j <= 3; j++) { const px = e.x + Math.sin(a + j * 0.05) * (d - j * l / 3), pz = e.z + Math.cos(a + j * 0.05) * (d - j * l / 3); c.ribbons.pt(px, c.y(px, pz) + 0.12, pz, 1, 1 - j * 0.3); } } });
    c.later(e.t, () => {
      c.decals.add(D.RING, e.x, e.z, e.r / 0.94, col(LEAFLIGHT), 0.6, { p: 1 }); c.decals.add(D.RING, e.x, e.z, e.r * 0.8, col(PLUM), 0.55, { p: 1, delay: 0.07 }); c.decals.add(D.BURST, e.x, e.z, e.r, col(PALE), 0.45, { p: 1 }); c.wheel(PUFF, 14, e.x, e.z, 1.4, 0.3, e.r * 2.6, 0.5, 2.4, 2); c.sprites.emit({ ...P.rays, form: [22, 0.35, 0, 0] as const }, e.x + fx, y, e.z + fz, 0, 0, 0, 5, col(PALE)); c.flash(e.x, y, e.z, LEAFLIGHT, 24, e.r + 5, 0.45); quake(v, 0.35, e.x, e.z);
      if (!t) return; const T = own(c, t); c.later(0.02, () => { let n2 = 0; for (const o of v.state.enemies) { if (o.hp <= 0 || n2 > 9 || len2(o.x - e.x, o.z - e.z) > e.r || (T.toads.some((q) => q.id === o.id))) continue; n2++; lay(c, v, T, e.x, y, e.z, o, c.now + CURSED, true); } });
    });
  },
  solids: { hxeye: { tris: 60, make(b) { // an almond, a slit in it, three lashes: flat, toward the viewer
    const almond = (w: number, h: number, z: number, lk: { color?: string; tint?: 0 | 1 | 2; glow?: number }): void => { const s = new THREE.Shape(); s.moveTo(-w, 0); s.quadraticCurveTo(0, h * 2, w, 0); s.quadraticCurveTo(0, -h * 2, -w, 0); b.add(new THREE.ShapeGeometry(s, 4), { rough: 0.6, ...lk }, [0, 0, z]); };
    almond(1, 0.6, 0, { tint: 2 }); almond(0.8, 0.44, 0.03, { color: PALE, glow: 1 }); b.add(new THREE.CircleGeometry(0.38, 10), { tint: 1, glow: 1, rough: 0.5 }, [0, 0, 0.06]).add(new THREE.PlaneGeometry(0.15, 0.62), { color: '#1b0c28', rough: 0.9 }, [0, 0, 0.09]).add(new THREE.PlaneGeometry(0.1, 0.12), { color: GOLD, glow: 1 }, [0.15, 0.14, 0.1]);
    for (const a of [-0.55, 0, 0.55]) b.add(new THREE.ConeGeometry(0.11, 0.5, 3, 1, true), { tint: 2, rough: 0.8 }, [Math.sin(a) * 0.95, 0.78 - Math.abs(a) * 0.3, 0], [0, 0, -a], [1, 1, 0.3], true);
  } } },
};
