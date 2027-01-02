/** Whom a tower goes for. */
import { reachesAir, TOWERS } from '@/content/towers';
import { lerpAngle, wrapAngle } from '@/core/math';
import { followed } from '../bless';
import { memory } from '../memory';
import { EF, type Branch, type Tower, type TowerId } from '../types';
import type { Mob, TowerX, World } from '../world';

/** Can it touch this one: height, and what the tower is made for. Whoever has been thrown up, or brought down, everybody reaches. */
export const reaches = (w: World, x: TowerX, m: Mob): boolean => { const T = TOWERS[x.t.type], air = reachesAir(x.t), ground = (x.t.branch ? T[x.t.branch].ground : undefined) ?? T.ground; return m.e.flags & EF.LOW ? air || ground : w.isAir(m) ? air : ground; };
/** The one that has come furthest; those at the Hearth and thieves before everybody. */
const foremost = (w: World, m: Mob): number => -w.remaining(m) + (m.mode === 'lamp' ? 50 : 0) + (m.mode === 'flee' || m.mode === 'raid' ? 20 : 0);
/** What the player has told this tower to look for (Tower.mode): bosses and then the healthiest; or whoever flies. It goes before everything the tower itself likes; among those it does not tell apart, the tower chooses. 0 = nothing in particular. */
const wish = (w: World, x: TowerX, m: Mob): number => (x.t.mode === 1 ? m.e.hp + m.e.shield + (m.boss ? 1e7 : 0) : x.t.mode === 2 && w.isAir(m) ? 1 : 0);
/** What a tower of this kind aims at before anybody has said anything. */
export const firstMode = (type: TowerId, branch: Branch): number => (branch === 'a' && (type === 'watch' || type === 'pixie') ? 1 : 0);
export function best(w: World, x: TowerX, list: readonly Mob[], score?: (m: Mob) => number): Mob | null {
  const told = x.t.mode > 0 && x.t.type !== 'pylon'; let b: Mob | null = null, bt = -1, bs = -1e9;
  for (const m of list) { if (!reaches(w, x, m)) continue; const q = told ? wish(w, x, m) : 0; if (q < bt) continue; const s = score ? score(m) : foremost(w, m); if (q > bt || s > bs) { bt = q; bs = s; b = m; } } return b;
}
/** What the follower card says of the one this tower has just been pointed at: who, and how much harder it is hit. */
const led = memory(() => ({ id: 0, k: 0 }));
/** On everything that hits this one: 1, or more when a Warden has pointed it out. Bench.on() has it in already. */
export const edge = (x: TowerX, m: Mob): number => { const L = led(x); return L.id === m.e.id ? 1 + L.k : 1; };
/** On My Mark: where, until when and how much faster; how wide the circle is that the player sees, and how much further the tower reaches for it. */
export interface Signal { x: number; z: number; t: number; rate: number; r: number; far: number }
/** The one that holds for this tower right now. */
export const called = (w: World, x: TowerX): Signal | null => (x.signal && x.signal.t > w.time ? x.signal : null);
/** Whoever is in the circle, as far as it touches them: the one nearest to its middle. */
function marked(w: World, x: TowerX, list: readonly Mob[], S: Signal): Mob | null { let b: Mob | null = null, bd = 1e9; for (const m of list) { if (!reaches(w, x, m)) continue; const d = w.dist2(m, S.x, S.z); if (d < bd && d < (S.r + m.r) ** 2) { bd = d; b = m; } } return b; }
/** Whom it shoots at. First what Tinn points at, then what a Warden with the follower card has hit, then what the player has told it (Tower.mode), and in that the tower's own choice: `score`, or if there is none, whoever has come furthest. */
export function pick(w: World, x: TowerX, list: readonly Mob[], score?: (m: Mob) => number): Mob | null {
  const L = led(x); L.id = 0; const S = called(w, x), b = S && marked(w, x, list, S); if (b) return b;
  const f = followed(w, list, x); if (f && reaches(w, x, f.m)) { L.id = f.m.e.id; L.k = f.k; return f.m; } return best(w, x, list, score);
}
/** The middle of the thickest crowd in the list: whoever has most others within r. air: those who fly count too. */
export function thickest(w: World, x: TowerX, list: readonly Mob[], r: number, air: boolean): Mob | null { let b: Mob | null = null, bs = 0; const n = Math.min(list.length, 40); for (let i = 0; i < n; i++) { const a = list[i]; if (!reaches(w, x, a) || (!air && w.isAir(a))) continue; let v = (a.boss ? 2 : 0) + a.e.s / a.path.length; for (let j = 0; j < n; j++) { const o = list[j]; if ((o.e.x - a.e.x) ** 2 + (o.e.z - a.e.z) ** 2 < r * r && (air || !w.isAir(o))) v++; } if (v > bs) { bs = v; b = a; } } return b; }
/** The point of the nearest road straight in front of it. */
export function front(w: World, x: TowerX): { x: number; z: number; path: number; s: number; d: number } | null { let out: { x: number; z: number; path: number; s: number; d: number } | null = null; w.paths.forEach((p, i) => { const n = p.nearest(x.t.x, x.t.z); if (!out || n.d < out.d) { const q = p.at(n.s); out = { x: q.x, z: q.z, path: i, s: n.s, d: n.d }; } }); return out; }
/** Turn towards it, a share k of the way. */
export function face(t: Tower, m: Mob, y0: number, k = 0.3): void { const dx = m.e.x - t.x, dz = m.e.z - t.z; t.aim = wrapAngle(lerpAngle(t.aim, Math.atan2(dx, dz), k)); t.pitch += (Math.atan2(m.y - y0, Math.hypot(dx, dz)) - t.pitch) * k; }
