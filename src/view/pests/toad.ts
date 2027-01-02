/**
 * What the Hex Totem makes of the small ones (docs/round4/towers.md 6.23): a toad in the colour of whoever it was, and still wearing the hat, if there was one. One mesh for all of them, so a whole summer of toads is one draw.
 * It is nobody's kind, so it stands here and not among the models: view/enemies.ts gives it to a monster for as long as EF.TOAD is set.
 */
import type { EnemyId } from '@/sim/types';
import { lerp } from '@/core/math';
import { hop } from './jelly';
import { crystal, SKIN } from './kit';
import { DETAIL, hex, PAT, Sculpt, type Skin, type V3 } from './sculpt';
import type { PestModel } from './types';

/** what a toad answers to in the crowd: no EnemyId, for it is never born and never falls as one */
export const TOAD = 'toad' as EnemyId;
type Hat = 'hood' | 'pan' | 'nest' | 'rock';
/** whose hat survives the change, and what colour the skin keeps: that of the monster, a shade brighter, for it is small now */
const WAS: Partial<Record<EnemyId, { skin: string; hat?: Hat }>> = {
  beetle: { skin: '#6fd07f', hat: 'hood' }, ant: { skin: '#5fc4a0', hat: 'pan' }, earwig: { skin: '#8fd06a' }, larva: { skin: '#a8d85e', hat: 'pan' }, weevil: { skin: '#6fb860', hat: 'hood' }, mold: { skin: '#9ab870', hat: 'nest' }, sapper: { skin: '#7ad08a' }, knight: { skin: '#5fc07c' }, balloon: { skin: '#f0b04a' },
  dustbunny: { skin: '#35b8f4' }, dustling: { skin: '#48dce0' }, pillbug: { skin: '#9a9cd0' }, woodworm: { skin: '#c080a8', hat: 'rock' }, stag: { skin: '#8a8fc4' }, silverfish: { skin: '#7a62d8' }, spiderling: { skin: '#8a5fe0' }, shade: { skin: '#6a58c8' },
  moth: { skin: '#ff8a3c' }, bats: { skin: '#b070d8' }, hornet: { skin: '#ffbe3c' }, wyvern: { skin: '#4a72e0' },
};
const HATS: Hat[] = ['hood', 'pan', 'nest', 'rock'], HAT = 7, LEG = 3;
/** the colour for `PestView.tint`: three bytes in one number, square roots like all colours of a body */
export function tintOf(t: EnemyId): number { const c = hex(WAS[t]?.skin ?? '#7ad07a').map((v) => Math.round(Math.sqrt(v) * 255)); return c[0] * 65536 + c[1] * 256 + c[2]; }
/** about the size of whoever it was, but nobody becomes a large one */
export const toadSize = (half: number): number => Math.min(1.35, 0.72 + 0.55 * half);

const made = new Map<string, PestModel>();
export function toadModel(lod: 'play' | 'fine' = 'play'): PestModel { let m = made.get(lod); if (!m) { DETAIL.q = lod === 'fine' ? 1.8 : 1; try { m = sculpt(lod === 'fine'); } finally { DETAIL.q = 1; } made.set(lod, m); } return m; }

/* bones: 0 ground, 1 body, 2 what sits on top, 3 4 hind legs, 5 6 fore legs, 7… one for each hat */
function sculpt(fine: boolean): PestModel {
  const s = new Sculpt(), skin = (bone: Skin['bone']): Skin => ({ col: [1, 1, 1], col2: [0.42, 0.50, 0.46], a2: (p) => (p.y < 0.175 && p.z > -0.20 ? 1 : p.y < 0.215 ? 0.4 : 0), pat: PAT.toad, gloss: 0.55, bone }), k = fine ? 2 : 1;
  // a cushion with a mouth: widest at the jaw, low behind
  s.loft({ path: [[0, 0.175, -0.40], [0, 0.235, -0.24], [0, 0.265, -0.02], [0, 0.245, 0.20], [0, 0.210, 0.375]], up: [0, 1, 0], sec: (t) => { const q = Math.sqrt(Math.max(0.0001, 1 - (2 * t - 1) ** 2)), j = Math.max(0, 1 - Math.abs(t - 0.72) * 3); return [(0.335 + 0.075 * j) * Math.pow(q, 0.72), (0.225 - 0.035 * t) * Math.pow(q, 0.85)]; }, n: fine ? 20 : -10, m: fine ? 14 : -7 }, skin((p) => [1, 2, Math.max(0, Math.min(1, (p.y - 0.28) * 6))]));
  { const at = (a: number, out: number, y: number): V3 => [Math.sin(a) * (0.392 + out), 0.222 + 0.040 * Math.cos(a * 1.5) - 0.030 * Math.cos(a * 4) + y, 0.030 + Math.cos(a) * (0.335 + out)]; s.film((u, v) => at(lerp(-1.28, 1.28, u), 0.016, (v - 0.5) * 0.030 * (1 - Math.abs(2 * u - 1) ** 3)), -8 * k, -1, { col: hex('#33203c'), bone: 1 }); } // the widest smile on the road
  for (const d of [1, -1]) {
    s.ball([0.175 * d, 0.435, 0.145], [0.112, 0.105, 0.112], skin(2), fine ? 10 : -6, fine ? 8 : -4); s.lens([0.198 * d, 0.452, 0.190], [0.088, 0.088, 0.066], 0.42 * d, 0.30, { col: hex('#ffd23c'), col2: hex('#2a1a38'), pat: PAT.slit, gloss: 0.2 * d, bone: 2 }, fine ? 12 : -8, 1);
    s.ball([0.325 * d, 0.140, -0.205], [0.120, 0.125, 0.200], skin(LEG + (d > 0 ? 0 : 1)), fine ? 9 : -6, fine ? 7 : -4); foot([0.375 * d, 0.012, -0.030], d, 0.235, LEG + (d > 0 ? 0 : 1));
    s.tube([[0.255 * d, 0.190, 0.200], [0.315 * d, 0.030, 0.290]], [0.062, 0.044], skin(LEG + (d > 0 ? 2 : 3)), fine ? 7 : -4, -1); foot([0.320 * d, 0.012, 0.270], d, 0.165, LEG + (d > 0 ? 2 : 3));
  }
  function foot(at: V3, d: number, l: number, bone: number): void { const p = (a: number, r: number, y = 0): V3 => [at[0] + Math.sin(a) * r, at[1] + y, at[2] + Math.cos(a) * r], o = 0.30 * d; s.facets([p(o + Math.PI, l * 0.25, 0.03), p(o - 0.62, l * 0.92), p(o - 0.30, l * 0.55, 0.014), p(o, l), p(o + 0.30, l * 0.55, 0.014), p(o + 0.62, l * 0.92)], [[0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 5]].map((f) => [f[0], f[2], f[1]]), [0, 0, 0, 0, 0, 0], skin(bone)); }

  // ---- the hats. Whoever had none has a bare head: that bone is nothing
  const Y = 0.500, hood: Skin = { col: hex('#e2342c'), col2: hex('#ffb46a'), pat: PAT.trim, a2: 0.24, gloss: -1, bone: HAT };
  s.loft({ path: [[0, Y - 0.030, 0.060], [0, Y + 0.090, 0.020], [0, Y + 0.180, -0.070], [0, Y + 0.170, -0.210]], up: [0, 0, 1], sec: (t) => { const q = 0.170 * (1 - t) ** 0.8 + 0.006; return [q, q * 0.95]; }, n: fine ? 12 : -6, m: fine ? 8 : -3, ts: 'lin' }, { ...hood, uv: (p) => [p.u, 1 - p.v] });
  s.loft({ path: [[0, Y - 0.020, 0.030], [0, Y + 0.110, 0.030]], up: [0, 0, 1], sec: (t) => [0.165 - 0.018 * t, 0.165 - 0.018 * t], n: fine ? 14 : -7, m: -1, ts: 'lin' }, { ...SKIN.steel(), bone: HAT + 1 }); s.ball([0, Y + 0.108, 0.030], [0.146, 0.020, 0.146], { ...SKIN.steel(), bone: HAT + 1 }, fine ? 14 : -7, -2); s.tube([[0.10, Y + 0.040, -0.100], [0.20, Y + 0.075, -0.330]], [0.026, 0.032], { col: hex('#5a2c26'), bone: HAT + 1 }, -3, -1);
  for (let i = 0; i < 7; i++) { const a = i * 0.898 + 0.3, r = 0.150, t: V3 = [Math.sin(a) * r, Y + 0.010, Math.cos(a) * r + 0.02]; s.tuft(t, [Math.cos(a) * 0.9 + Math.sin(a) * 0.5, 0.42 + 0.2 * (i % 2), -Math.sin(a) * 0.9 + Math.cos(a) * 0.5], 0.24, 0.085, [Math.sin(a), 0.6, Math.cos(a)], { col: hex(i % 3 ? '#a8703a' : '#e8c283'), col2: hex('#fff0c8'), pat: PAT.trim, a2: 0.7, bone: HAT + 2 }, { sides: 3 }); }
  s.ball([0, Y + 0.010, 0.020], [0.175, 0.110, 0.165], { col: hex('#8b86b8'), bone: HAT + 3 }, fine ? 9 : -6, fine ? 6 : -3); s.tube([[0.02, Y + 0.10, 0.02], [0.02, Y + 0.220, 0.02]], [0.045, 0.036], { col: hex('#fff3d8'), bone: HAT + 3 }, -4, -1); crystal(s, [0.02, Y + 0.220, 0.02], [0, 1, 0.1], 0.130, 0.040, SKIN.star(1), HAT + 3, { sides: 3 });
  s.paint(0.01, 0.30, 0.66);
  return {
    type: TOAD, bones: HAT + HATS.length, body: s.build(), top: 0.62, head: [2, 0, 0.58, 0.10], foot: [0.42, 0.44], dieDur: 0.24, dust: '#8cf05a', dust2: '#efffb8', half: 0.42,
    pose(r, v) {
      const h = hop(r, v, { stride: 0.92, leap: 0.46, top: 0.28, soft: 0.8 }), up = Math.max(0, h.up), t = v.clock, off = v.death >= 0 ? 0.6 : up;
      for (const [i, d, z] of [[0, 1, -0.205], [1, -1, -0.205], [2, 1, 0.2], [3, -1, 0.2]] as const) { const hind = i < 2; r.joint(LEG + i, 1, 0.26 * d, 0.16, z, (hind ? 1.35 : -0.75) * off, 0, (hind ? 0.1 : 0.25) * d * off, 0, hind ? 0.02 * off : 0.03 * off, (hind ? -0.10 : 0.06) * off, 1, 1, hind ? 1 + 0.45 * off : 1); }
      const hat = WAS[v.type]?.hat; for (let i = 0; i < HATS.length; i++) if (HATS[i] === hat) r.joint(HAT + i, 2, 0, 0.47, 0.02, -0.10 - 0.25 * up, 0, 0.14 * (v.seed > 0.5 ? 1 : -1) + 0.05 * Math.sin(t * 1.7 + v.seed * 9), 0, 0.10 * up * v.run, 0, 0.92); else r.hide(HAT + i); // it bounces a moment after him
    },
  };
}
