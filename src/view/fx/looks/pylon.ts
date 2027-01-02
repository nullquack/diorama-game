/**
 * The Ley Pylon: it has no shot of its own, and one sees it on others. Whoever carries its element wears a small hoop of it for a moment each time he strikes. In the great act the lines come down to the ground, and three times spikes of that element run out along every one of them.
 * Fire red, frost teal, storm violet, wild green: the four of everybody (view/fx/react.ts), and nothing of its own but the claws.
 */
import * as THREE from 'three';
import { TOP_LEVEL, type Tower } from '@/sim/types';
import { solid, type Look } from '../looks';
import { col, len2, rnd } from '../common';
import type { Core } from '../core';
import { D } from '../decals';
import { act, AT, brush, gather, memo, quake } from '../dolls';
import { P, T } from '../recipes';
import { RB } from '../ribbons';
import { mulQ, Q, yawQ } from '../solids';
import { clamp01, h1, onLand, pop, room, standing } from '../towerkit';
import type { ViewCtx } from '../../types';

/** deep, itself, its heart: fire frost storm wild, as Tower.mode and, one higher, Tower.lent count them */
const EL = [['#b8143c', '#ff7a2e', '#ffdc7a'], ['#2b3aa8', '#3fd2da', '#eefffa'], ['#3a2aa0', '#8a7cff', '#e9e2ff'], ['#1f7a3a', '#6fe05a', '#e8ffb8']] as const;
const SPIKE = solid('lspike'), FLAME = { ...P.flame, size: [0.4, 0.6] as const }, LEAF = { ...P.leaf, color: '#8fe06a', color2: '#2f8a48' };
const worn = memo(() => new Map<number, { shot: number; at: number }>());

/** What each of the four throws up where the line runs. */
function spray(c: Core, el: number, x: number, y: number, z: number, k: number): void {
  if (el === 0) c.puff(FLAME, 2 * k, x, y + 0.2, z, 1.2, 2, 0.3, 1.2); else if (el === 1) { c.puff(P.rime, 2 * k, x, y + 0.4, z, 2, 2.4, 0.2, 1.3); if (Math.random() < 0.35) c.toss(T.ice, 1, x, y + 0.3, z, 3, 4, col('#d4fbff'), col(EL[1][1]), 1); } else if (el === 2) c.sprites.emit(P.zap, x, y + 0.6, z, 0, 0, 0, 1.3, col(EL[2][2]), col(EL[2][1])); else c.puff(LEAF, 2 * k, x, y + 0.4, z, 2.6, 3.6, 0.2, 1.3);
}
/** One beat along one line: spikes run out from the pylon and sink again behind themselves. */
function beat(c: Core, x: number, z: number, x2: number, z2: number, r: number, el: number, k: number): void {
  const L = len2(x2 - x, z2 - z) || 1, ux = (x2 - x) / L, uz = (z2 - z) / L, D0 = 1.1, D1 = Math.max(D0 + 0.5, L - 1.1), V = 30, STEP = 0.62, n = Math.floor((D1 - D0) / STEP), [lo, mid, hi] = EL[el], s0 = rnd(0, 9); let mark = 0; for (const s of [-1, 1]) c.wheel(P.skirt, 2 * k, x + ux * L * 0.5 + uz * s, z + uz * L * 0.5 - ux * s, 0.4, 0.14, 3, 0.4, 0, 1, c.dust);
  act(c, (D1 - D0) / V + 0.36, (_q, t) => {
    const hd = Math.min(D1, D0 + t * V); while (mark < n && D0 + mark * STEP < hd) { if (mark % 2 === 0) { const d = D0 + mark * STEP; spray(c, el, x + ux * d, c.y(x + ux * d, z + uz * d), z + uz * d, k); } mark++; }
    const f = (u: number): void => { const d = D0 + (D1 - D0) * u; AT.x = x + ux * d; AT.z = z + uz * d; AT.y = c.y(AT.x, AT.z) + 0.14; }, a = clamp01((t * V - 7) / (D1 - D0)), b = (hd - D0) / (D1 - D0); if (b > a + 0.02) brush(c, f, 9, a, b, r * 0.62, mid, 1, hi, lo, 0.4);
    for (let i = 0; i < n; i++) { const d = D0 + (i + 0.5) * STEP, q = t - (d - D0) / V; if (q <= 0 || q > 0.34) continue; const up = pop(q / 0.07, 0.5) * (1 - clamp01((q - 0.14) / 0.2) ** 2), side = (i % 2 ? 1 : -1) * r * (0.18 + 0.4 * h1(i + s0)), px = x + ux * d + uz * side, pz = z + uz * d - ux * side; if (up < 0.05 || !onLand(c, px, pz)) continue; yawQ(Math.atan2(uz * side, -ux * side)); const qy = Q.y, qw = Q.w, lean = 0.34; mulQ(0, qy, 0, qw, Math.sin(lean / 2), 0, 0, Math.cos(lean / 2)); const s = 0.75 + 0.5 * h1(i * 3 + s0); c.light.push(SPIKE, px, c.y(px, pz) - 0.05, pz, Q.x, Q.y, Q.z, Q.w, s * 0.9, s * up * 1.5, s * 0.9, col(mid), col(hi), 1); }
  }); if (el === 2) c.bolt(x + ux * D0, c.y(x, z) + 0.5, z + uz * D0, x + ux * D1, c.y(x2, z2) + 0.5, z + uz * D1, col(mid), 0.07, 0.24, 2); c.flash(x + ux * L * 0.5, c.y(x, z) + 1.2, z + uz * L * 0.5, mid, 9 * k, L * 0.6 + 2, 0.2);
}

export const look: Look = {
  each: (c, v, x) => { // who of them has just struck with what it has lent them
    const t = x as Tower; if (t.disabledT > 0) return; const W = worn(c), now = c.now, r2 = (t.range + 0.3) ** 2; for (const o of v.state.towers) {
      if (!o.lent || o.disabledT > 0 || (o.x - t.x) ** 2 + (o.z - t.z) ** 2 > r2) continue; let w = W.get(o.id); if (!w) W.set(o.id, w = { shot: o.shotT, at: -9 }); if (w.shot === o.shotT) continue; w.shot = o.shotT; if (now - w.at < 0.5) continue; w.at = now; const [, mid, hi] = EL[(o.lent - 1) & 3], y = c.y(o.x, o.z), k = room(c, 0.15);
      act(c, 0.34, (q) => { const e = 1 - (1 - q) ** 2, R = 0.75 + 0.55 * e, h = 0.25 + 1.9 * e; c.ribbons.begin(RB.STREAK, 0.085 * (1 - q * q), col(mid), 1, 1); for (let i = 0; i <= 16; i++) { const a = i / 16 * 6.2832; c.ribbons.pt(o.x + Math.sin(a) * R, y + h + 0.1 * Math.sin(a * 3 + q * 9), o.z + Math.cos(a) * R, 1, 0.5 + 0.5 * Math.sin(a * 2 + q * 6)); } }); if (k > 0.5) c.puff({ ...P.firefly, life: [0.3, 0.55] as const }, 3, o.x, y + 1.4, o.z, 1.6, 2, 0.6, 1, col(hi), col(mid));
    }
  },
  tower: (c, e, v) => { // three times along each line
    if (e.k !== 'ley') return; const t = standing(v, e.id), el = (t?.mode ?? 0) & 3, k = room(c, 0.7); for (let i = 0; i < 3; i++) c.later(i * 0.75, () => { const q = standing(v, e.id), n = ((q?.mode ?? el) & 3); beat(c, e.x, e.z, e.x2, e.z2, e.r, n, i ? k : 1); });
    c.later(0.1, () => { const y = c.y(e.x2, e.z2); c.decals.add(D.RING, e.x2, e.z2, 1.7, col(EL[el][1]), 0.45, { p: 1 }); c.puff(P.firefly, 4, e.x2, y + 1.2, e.z2, 1.6, 3, 0.5, 1.3, col(EL[el][2]), col(EL[el][1])); });
  },
  wake: (c, e, v) => { // the lines sink to the ground
    const t = standing(v, e.id), el = (t?.mode ?? 0) & 3, [lo, mid, hi] = EL[el], y = c.y(e.x, e.z), top = y + 2.4 + 0.35 * (t?.level ?? TOP_LEVEL); gather(c, e.x, top, e.z, 4.5, hi, 12, e.t); c.decals.add(D.RING, e.x, e.z, e.r, col(mid), e.t + 0.15, { p: 1, alpha: 0.7 }); c.overlay.tone(e.x, y, e.z, lo, 0.22, e.t, e.r * 0.8);
    const L = v.state.towers.filter((o) => o.id !== e.id && len2(o.x - e.x, o.z - e.z) <= e.r + 0.05 && o.type !== 'pins' && o.type !== 'pylon').slice(0, 6); act(c, e.t, (k) => { for (const o of L) { c.ribbons.begin(RB.STREAK, 0.05 + 0.1 * k, col(mid), 1, 1); for (let i = 0; i <= 10; i++) { const u = i / 10, px = e.x + (o.x - e.x) * u, pz = e.z + (o.z - e.z) * u, g = c.y(px, pz) + 0.12, hang = top * (1 - u) + (c.y(o.x, o.z) + 2) * u + Math.sin(u * Math.PI) * 0.8; c.ribbons.pt(px, hang + (g - hang) * Math.min(1, k * k * 1.3) * Math.min(1, u * 5 + 0.2), pz, 1, 0.6 + 0.4 * Math.sin(u * 20 - k * 24)); } } });
    c.later(e.t, () => { c.sprites.emit({ ...P.rays, form: [16, 0.4, 0, 0] as const }, e.x, top, e.z, 0, 0, 0, 3.4, col(hi)); c.decals.add(D.RING, e.x, e.z, 2.6, col(mid), 0.35, { p: 1 }); c.flash(e.x, top, e.z, mid, 18, e.r + 3, 0.3); quake(v, 0.3, e.x, e.z); });
  },
  solids: { lspike: { tris: 26, make(b) { b.add(new THREE.ConeGeometry(0.2, 1, 5, 2, true).translate(0, 0.5, 0), { tint: 1, rough: 0.4, glow: 1 }, [0, 0, 0], [0, 0, 0], 1, true).add(new THREE.ConeGeometry(0.1, 0.62, 3, 1, true).translate(0, 0.31, 0), { tint: 2, rough: 0.3, glow: 1 }, [0.17, 0, 0.05], [0, 0.4, -0.3], 1, true); } } },
};
