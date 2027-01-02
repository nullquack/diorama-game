/** What a figure carries into the night, and what may be believed of it. Nobody trusts a stranger's bag: what a player says they bring is checked against what exists, and cut to size. */
import { PASSIVE_IDS, STAGE_IDS, WEAPON_IDS, type HeroId, type PassiveId, type SwarmKit, type WeaponId } from '../types';
import { HERO_IDS } from '@/sim/types';
import { ERRANDS_BY } from './errands';
import { FIGURES, MASTERY_MAX, masteryOf } from './figures';
import { META_BY } from './meta';
import type { SwarmProfile } from './profile';
import { RELICS } from './relics';
import { START_PASSIVES, START_WEAPONS } from './start';
import { openPassives, openRelics, openWeapons } from './unlocks';

const list = (v: unknown): unknown[] => (Array.isArray(v) ? v.slice(0, 80) : []);
const whole = (v: unknown, lo: number, hi: number): number => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo; };
export const emptyKit = (): SwarmKit => ({ meta: {}, mastery: 1, trait: 0, weapons: [], passives: [], relics: [] });
/** Never throws. Unknown things out, levels clamped, what everybody has from the start in, a trait only when its mastery has been reached. */
export function checkKit(kit: unknown, hero: HeroId): SwarmKit {
  const k = (kit && typeof kit === 'object' ? kit : {}) as Partial<Record<keyof SwarmKit, unknown>>, meta: Record<string, number> = {}, raw = (k.meta && typeof k.meta === 'object' ? k.meta : {}) as Record<string, unknown>;
  for (const id of Object.keys(META_BY)) if (Object.prototype.hasOwnProperty.call(raw, id)) { const n = whole(raw[id], 0, META_BY[id].max); if (n) meta[id] = n; }
  const mastery = whole(k.mastery, 1, MASTERY_MAX), want = whole(k.trait, 0, 2), trait = want && mastery >= FIGURES[hero].traits[want - 1].at ? want : 0, w = list(k.weapons), p = list(k.passives), r = list(k.relics);
  return { meta, mastery, trait, weapons: WEAPON_IDS.filter((id: WeaponId) => START_WEAPONS.includes(id) || id === FIGURES[hero].weapon || w.includes(id)), passives: PASSIVE_IDS.filter((id: PassiveId) => START_PASSIVES.includes(id) || p.includes(id)), relics: Object.keys(RELICS).filter((id) => !RELICS[id].start && r.includes(id)) };
}
export function kitOf(p: SwarmProfile, hero: HeroId): SwarmKit { const mastery = masteryOf(p.heroes[hero]?.xp ?? 0).level, t = p.heroes[hero]?.trait ?? 0, trait = t && mastery >= (FIGURES[hero].traits[t - 1]?.at ?? 99) ? t : 0; return { meta: { ...p.meta }, mastery, trait, weapons: openWeapons(p), passives: openPassives(p), relics: openRelics(p).filter((id) => !RELICS[id].start) }; }

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v); const num = (v: unknown, hi = 1e12): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(hi, v)) : 0);
const counts = (v: unknown, ok: (k: string) => boolean, hi = 1e12): Record<string, number> => Object.fromEntries(Object.entries(isObj(v) ? v : {}).filter(([k, n]) => ok(k) && num(n) > 0).map(([k, n]) => [k, num(n, hi)])); const names = <T extends string>(v: unknown, ok: (k: string) => boolean): T[] => [...new Set((Array.isArray(v) ? v : []).filter((k): k is T => typeof k === 'string' && ok(k)))];
export function migrateSwarm(raw: unknown): SwarmProfile {
  const o = isObj(raw) ? raw : {}, stage = (k: string): boolean => (STAGE_IDS as string[]).includes(k), weapon = (k: string): boolean => (WEAPON_IDS as string[]).includes(k), hero = (k: string): boolean => (HERO_IDS as string[]).includes(k), rec = <T>(v: unknown, ok: (k: string) => boolean, f: (q: Record<string, unknown>) => T): Record<string, T> => Object.fromEntries(Object.entries(isObj(v) ? v : {}).filter(([k, q]) => ok(k) && isObj(q)).map(([k, q]) => [k, f(q as Record<string, unknown>)])), last = isObj(o.last) ? o.last : {}, trait = (v: unknown): number => (v === 1 || v === 2 ? v : 0);
  const meta: Record<string, number> = {}; for (const [k, n] of Object.entries(counts(o.meta, (q) => Object.prototype.hasOwnProperty.call(META_BY, q)))) meta[k] = Math.min(META_BY[k].max, Math.floor(n));
  return { v: 1, gold: Math.floor(num(o.gold)), earned: Math.floor(num(o.earned)), meta, heroes: rec(o.heroes, hero, (q) => ({ xp: num(q.xp), trait: trait(q.trait), dawns: num(q.dawns), best: num(q.best) })), nights: counts(o.nights, stage, 10), best: rec(o.best, stage, (q) => ({ time: num(q.time), score: num(q.score), level: num(q.level) })), endless: rec(o.endless, stage, (q) => ({ time: num(q.time), score: num(q.score) })), daily: counts(o.daily, (k) => /^\d{4}-\d\d-\d\d$/.test(k)), errands: counts(o.errands, (k) => !!ERRANDS_BY[k]), done: names(o.done, (k) => !!ERRANDS_BY[k]),
    weapons: names(o.weapons, weapon), passives: names(o.passives, (k) => (PASSIVE_IDS as string[]).includes(k)), relics: names(o.relics, (k) => !!RELICS[k]), figures: names(o.figures, hero), stages: names(o.stages, stage), seenRelics: names(o.seenRelics, (k) => !!RELICS[k]), evolved: names(o.evolved, weapon), kills: counts(o.kills, (k) => /^[a-z]+$/.test(k)), secrets: names(o.secrets, stage), runs: Math.floor(num(o.runs)), dawns: Math.floor(num(o.dawns)), time: num(o.time),
    last: { stage: (stage(String(last.stage)) ? last.stage : 'meadow') as SwarmProfile['last']['stage'], night: Math.max(1, Math.min(10, Math.floor(num(last.night)) || 1)), hero: (hero(String(last.hero)) ? last.hero : 'linnea') as HeroId, vows: names(last.vows, (k) => k.length < 24) },
    paid: (Array.isArray(o.paid) ? o.paid : []).filter((q): q is Record<string, unknown> => isObj(q) && typeof q.run === 'string' && q.run.length < 40 && hero(String(q.hero))).slice(-8).map((q) => ({ run: q.run as string, hero: q.hero as HeroId, gold: num(q.gold), xp: num(q.xp), won: q.won === true, time: num(q.time), kills: counts(q.kills, (k) => /^[a-z]+$/.test(k)), errands: counts(q.errands, (k) => k.length < 24) })) };
}
