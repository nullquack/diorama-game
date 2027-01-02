/** Where the ability and the great one lie on the ground at night. The day's own code answers that (src/sim/landing.ts, aim.ts) with the night's numbers laid over the row of rank two; the rules, the bots, the guest who runs ahead and the preview all ask here. */
import { abilityOf } from '@/content/heroes';
import { shapeOf, type ShapeSpec } from '@/content/shapes';
import { autoAim, type AimFoe } from '@/sim/aim';
import { hits, landing, middle, type Aim, type Ground, type Landing, type Mark } from '@/sim/landing';
import type { AbilityId, AbilitySlot, Hero } from '@/sim/types';
import { PESTS, veiled } from '../content/pests';
import { FF, SHF, type Foe, type Helper, type SwarmHero, type SwarmState } from '../types';
import type { Grid } from './grid';
import { HERO_R, glide, startSwarmLeap } from './move';

/** the row of the day that the night starts from */ export const NIGHT_RANK = 2;
/** what is different at night, in units (horde.md 4): half widths, like the day's own */
export const NIGHT: Partial<Record<AbilityId, Partial<ShapeSpec>>> = {
  rootarrow: { reach: 14, fan: [3, 0.3], first: 2.2 }, inkline: { span: 6 }, punchbolt: { reach: 18, r: 1.3 }, flareup: { r: 3.6 }, haulin: { r: 1.2, first: undefined, most: 6 },
  calledhome: { r: 2.2 }, fetch: { reach: 9, pet: false }, leap: { end: 2.6 }, hunt: { shape: 'line', reach: 24, r: 7.7 }, shards: { r: 4 }, greathammer: { r: 4.2, also: undefined }, ride: { r: 5.5 }, fimbul: { r: 7 }, bonfire: { r: 6.5 },
};
const rows = new Map<AbilityId, ShapeSpec>();
export function nightShape(id: AbilityId): ShapeSpec { let s = rows.get(id); if (!s) rows.set(id, s = { ...shapeOf(id, 0, NIGHT_RANK), ...NIGHT[id] }); return s; }
/** the one ability of this figure */ export const shapeA = (h: Pick<SwarmHero, 'hero'>): ShapeSpec => nightShape(abilityOf(h.hero, 'a').id);

/** An arena as the landing code wants it. There is no road at night. */
export function groundOf(g: Grid): Ground {
  const wet = g.stage.land.blocked, p = { x: 0, z: 0 }, stand = (x: number, z: number): boolean => g.inside(x, z, 0.5) && !g.isSolid(x, z) && !wet?.(x, z);
  const at = (x: number, z: number, x0: number, z0: number, r: number): Aim | null => { p.x = x; p.z = z; for (let i = 0; i < 3 && g.pushOut(p, HERO_R); i++); g.clampIn(p, HERO_R); return !wet?.(p.x, p.z) && (p.x - x0) ** 2 + (p.z - z0) ** 2 <= r * r ? { x: p.x, z: p.z } : null; };
  return { inside: (x, z) => g.inside(x, z, 0.5), stand, slide: (o, dx, dz) => glide(o, dx, dz, g), road: () => null,
    near: (x, z, r) => { const q = at(x, z, x, z, r); if (q) return q; for (let k = 0.7; k <= r; k += 0.6) for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, e = at(x + Math.sin(a) * k, z + Math.cos(a) * k, x, z, r); if (e) return e; } return null; } };
}
/** `at`: the hand; `mark`: for a leap exactly that spot. Kept within reach, never refused. */
export function nightLanding(g: Ground, h: Pick<SwarmHero, 'hero' | 'x' | 'z' | 'aim'>, slot: 'a' | 'r', at: Aim | null, mark: Mark | null = null): Landing {
  const id = abilityOf(h.hero, slot).id, S = nightShape(id), l = landing(g, { hero: h.hero, x: h.x, z: h.z, aim: h.aim, petX: h.x, petZ: h.z }, slot, 0, NIGHT_RANK, at, mark), s = Math.sin(l.dir), c = Math.cos(l.dir);
  l.r = S.r; l.end = S.end ?? 0; l.n = S.fan?.[0] ?? 1;
  if (S.shape === 'line') { l.len = S.reach; l.x = l.x0 + s * S.reach; l.z = l.z0 + c * S.reach; } else if (S.shape === 'cross') { const m = middle(l), w = (S.span ?? 0) / 2; l.len = w * 2; /* across the way she looks */ const k = (l.x - l.x0) * c - (l.z - l.z0) * s < 0 ? -w : w; l.x0 = m.x - c * k; l.z0 = m.z + s * k; l.x = m.x + c * k; l.z = m.z - s * k; }
  else if ((S.shape === 'place' || S.shape === 'unit') && l.len > S.reach) { l.x = h.x + (l.x - h.x) * S.reach / l.len; l.z = h.z + (l.z - h.z) * S.reach / l.len; l.len = S.reach; } return l;
}

/** Those that carry the figure along, in the rules and on the screen of a guest who runs ahead: through them, over them, or there at once. Everything else leaves it where it is. */
export const CARRIES: Partial<Record<AbilityId, 'through' | 'over' | 'there'>> = { goldseam: 'through', leap: 'over', shadowstep: 'there' };
export function bears(h: SwarmHero, id: AbilityId, l: Landing): void { const k = CARRIES[id]; if (k === 'there') arrives(h, l.x, l.z); else if (k) startSwarmLeap(h, l.pd, l.pl, nightShape(id).time!, k === 'over'); }
/** there at once; a dash it was in the middle of is over, and says so: only the end of a dash takes the sign away by itself */
export function arrives(h: SwarmHero, x: number, z: number): void { h.x = h.px = x; h.z = h.pz = z; h.dashT = 0; h.flags &= ~SHF.DASHING; }

/** The copy one trades places with. There may be others of his about, his knives' own and those of his great one: it is the one that was left when the ability went off. */
export function leftBehind(s: SwarmState, h: SwarmHero): Helper | null { const at = h.aAt - h.aMax; let b: Helper | null = null, d = 1e9; for (const q of s.helpers) if (q.kind === 'copy' && q.owner === h.id) { const e = Math.abs(q.bornT - at); if (e < d) { d = e; b = q; } } return b; }

/** The crowd as the aiming code sees it, each where it will be in `sec` seconds. What nobody can see cannot be chosen. */
export function aimFoes(foes: readonly Foe[], heroes: readonly SwarmHero[], time: number, sec: number, from: Aim): AimFoe[] {
  const out: AimFoe[] = []; for (const f of foes) {
    if (f.hp <= 0 || f.flags & FF.RISING || f.act === 'burrow') continue; const v = f.flags & (FF.FROZEN | FF.STUNNED | FF.ASLEEP) ? 0 : Math.min(f.speed, 7) * sec, x = f.x + Math.sin(f.dir) * v, z = f.z + Math.cos(f.dir) * v, r = PESTS[f.type].r * f.scale, air = f.alt > 0.5; let hidden = false;
    if (f.type === 'shade') { let d = 1e9; for (const h of heroes) if (h.state === 'alive') d = Math.min(d, Math.hypot(h.x - f.x, h.z - f.z)); hidden = veiled(f.type, (f.flags & FF.BURNING) !== 0, time - f.hitT, d); }
    out.push({ id: f.id, x, z, y: f.alt + 0.6 * f.scale, r, air, low: false, hidden, hunted: false, guard: NaN, path: -1, left: Math.hypot(x - from.x, z - from.z), hp: f.hp, worth: f.flags & FF.BOSS ? 5 : f.flags & FF.THIEF ? 3 : f.flags & FF.ELITE ? 2 : f.type === 'mold' ? 1.5 : 1 });
  } return out;
}
/** so many places are tried */ const TRIES = 14; /** the line is drawn so far in front of her, against those who are closer than this */ const LINE = { at: 2.6, see: 6 };
/** Where it goes when nobody has pointed, and how many are in it there, by the shape it has at night; a crowned one counts for two, a boss for five, somebody who only stands beside it for half. */
export function nightAuto(g: Ground, h: SwarmHero, foes: readonly AimFoe[], slot: 'a' | 'r'): { x: number; z: number; id: number; value: number } {
  const id = abilityOf(h.hero, slot).id, S = nightShape(id); if (S.auto === 'self' || S.auto === 'away') { const w = { hero: h.hero, x: h.x, z: h.z, aim: h.aim, petX: h.x, petZ: h.z, aF: 0, aR: NIGHT_RANK, rF: 0, rR: NIGHT_RANK } as unknown as Hero; return autoAim(foes, [], g, w, slot as AbilitySlot); }
  const far = (f: Aim): number => Math.hypot(f.x - h.x, f.z - h.z), none = { x: h.x + Math.sin(h.aim) * S.reach * 0.6, z: h.z + Math.cos(h.aim) * S.reach * 0.6, id: 0, value: 0 };
  if (S.shape === 'cross') { let n = 0, x = 0, z = 0; for (const f of foes) { const d = far(f); if (f.hidden || f.air || d > LINE.see || d < 0.1) continue; n += f.worth; x += (f.x - h.x) / d; z += (f.z - h.z) / d; } const l = Math.hypot(x, z); return n && l > 1e-6 ? { x: h.x + x / l * LINE.at, z: h.z + z / l * LINE.at, id: 0, value: n } : none; }
  const size = S.r + (S.end ?? 0), near = foes.filter((f) => !f.hidden && (f.air ? S.air : S.ground) && far(f) <= S.reach + size + f.r), less = (a: AimFoe, b: AimFoe): number => b.worth - a.worth || a.left - b.left || a.id - b.id; if (!near.length) return none; let list = [...near].sort(less);
  /** what Glo carries comes down where they stand closest: one answer for all of them */ let drop = 0; if (S.shape === 'unit') for (const c of list) { let v = 0; for (const f of near) if ((f.x - c.x) ** 2 + (f.z - c.z) ** 2 <= (2.4 + f.r) ** 2) v += f.worth; drop = Math.max(drop, v); }
  // those with a name, and then somebody from near and far
  if (S.shape !== 'unit' && list.length > TRIES) { let k = 0; while (k < TRIES / 2 && list[k].worth > 1) k++; const rest = list.slice(k), n = TRIES - k; list = list.slice(0, k); for (let i = 0; i < n; i++) list.push(rest[Math.floor(i * rest.length / n)]); }
  let b = none, bv = -1e9; for (const c of list) { const v = (S.shape === 'unit' ? (c.worth > 1 ? c.worth : drop + Math.min(0.9, c.hp * 1e-5)) : inside(nightLanding(g, h, slot, c), S, near)) - 0.02 * far(c); if (v > bv || (v === bv && c.id < b.id)) { bv = v; b = { x: c.x, z: c.z, id: c.id, value: Math.max(0, v) }; } } return b;
}
function inside(l: Landing, S: ShapeSpec, foes: readonly AimFoe[]): number {
  let v = 0, n = 0; if (S.first !== undefined) { const had = new Set<AimFoe>(); for (let i = 0; i < l.n; i++) { const a = l.dir + (i - (l.n - 1) / 2) * (S.fan?.[1] ?? 0), s = Math.sin(a), c = Math.cos(a); let t: AimFoe | null = null, td = S.reach; for (const f of foes) { const dx = f.x - l.x0, dz = f.z - l.z0, d = dx * s + dz * c; if (d > 0 && d < td && Math.abs(dx * c - dz * s) <= S.r + f.r && !had.has(f)) { td = d; t = f; } } if (!t) continue; had.add(t); v += t.worth; for (const f of foes) if (f !== t && (f.x - t.x) ** 2 + (f.z - t.z) ** 2 <= (S.first + f.r) ** 2) v += f.worth * 0.5; } return v; }
  for (const f of foes) if (hits(l, S, f.x, f.z, f.r, f.air, f.low, f.id, f.path)) { v += f.worth * (S.snapAir && f.air ? 1.4 : 1); n++; } return S.most && n > S.most ? v * S.most / n : v;
}
