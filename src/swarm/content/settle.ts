/** What a night gives: gold, practice, errands, arenas, places in the album. Pure: a profile and the end of a night in, a new profile and the report out. */
import type { StageId } from '../types';
import { ERRANDS, type ErrandDef, type Gift } from './errands';
import { FIGURES, masteryOf } from './figures';
import { rulesOf } from './nights';
import type { NightReport, PaidNight, Settle, SwarmProfile } from './profile';
import { STAGE_IDS } from '../types';
import { daily } from './daily';
import { openStages } from './unlocks';

/** gold for having been there: a minute, a boss, the morning */ export const WAGE = { minute: 12, boss: 20, dawn: 100 }; /** the very first night always pays for a first step at the sewing box */ export const FIRST_NIGHT = 60;
/** practice for the figure: a minute, a boss, the morning; every further night a seventh more */ export const PRACTICE = { minute: 14, boss: 25, dawn: 80, night: 0.14 };
const add = <T>(l: readonly T[], ...x: readonly T[]): T[] => [...new Set([...l, ...x])];
/** so many nights with friends are remembered as paid */ const PAID = 8;
export const settle: Settle = (p0, s, slot, date) => {
  /* the same night a second time, after another has become host or after having been away: everything below is counted for the whole night, and what it has paid before is taken off */
  const run = s.heroes.length > 1 && s.mode !== 'daily' ? `${s.stage}:${s.night}:${s.seed}` : '', had = run ? p0.paid.find((q) => q.run === run && q.hero === s.heroes[slot].hero) ?? null : null, now: PaidNight = { run, hero: s.heroes[slot].hero, gold: 0, xp: 0, won: false, time: s.time, kills: { ...s.stats.byType }, errands: {} };
  const me = s.heroes[slot], won = s.phase === 'victory' || (s.mode === 'endless' && s.time > s.dawn), rules = rulesOf(s), min = s.time / 60, bosses = s.stats.bosses, p: SwarmProfile = { ...p0, heroes: { ...p0.heroes }, nights: { ...p0.nights }, best: { ...p0.best }, endless: { ...p0.endless }, daily: { ...p0.daily }, errands: { ...p0.errands }, kills: { ...p0.kills } };
  const extra = s.mode === 'daily' && date && p.daily[date] === undefined ? daily(date).gold : 0, all = now.gold = Math.max(p.runs ? 0 : FIRST_NIGHT, had?.gold ?? 0, Math.round((me.gold + min * WAGE.minute + bosses * WAGE.boss + (won ? WAGE.dawn : 0)) * rules.pay) + extra), gold = all - (had?.gold ?? 0), dawn = won && !had?.won; const unlocked: NightReport['unlocked'] = [], old = p.heroes[me.hero] ?? { xp: 0, trait: 0, dawns: 0, best: 0 }, before = masteryOf(old.xp).level;
  now.xp = Math.max(had?.xp ?? 0, Math.round((min * PRACTICE.minute + bosses * PRACTICE.boss + (won ? PRACTICE.dawn : 0)) * (1 + (s.night - 1) * PRACTICE.night))); now.won = won || !!had?.won; const xp = now.xp - (had?.xp ?? 0), after = masteryOf(old.xp + xp).level; p.heroes[me.hero] = { ...old, xp: old.xp + xp, dawns: old.dawns + (dawn ? 1 : 0), best: Math.max(old.best, s.time) }; for (const t of FIGURES[me.hero].traits) if (before < t.at && after >= t.at) unlocked.push({ kind: 'trait', id: t.id });
  p.gold += gold; p.earned += gold; if (!had) p.runs++; if (dawn) p.dawns++; p.time += Math.max(0, s.time - (had?.time ?? 0)); for (const k in s.stats.byType) { const id = k as keyof typeof s.stats.byType; p.kills[id] = (p.kills[id] ?? 0) + Math.max(0, (s.stats.byType[id] ?? 0) - (had?.kills[id] ?? 0)); } p.evolved = add(p.evolved, ...me.weapons.filter((w) => w.evolved).map((w) => w.id)); p.seenRelics = add(p.seenRelics, ...me.relics); if (s.stats.secret) p.secrets = add(p.secrets, s.stage);
  const was = openStages(p0), b = p.best[s.stage], best = s.time > (b?.time ?? 0); if (won && s.mode !== 'daily' && s.night > (p.nights[s.stage] ?? 0)) { p.nights[s.stage] = s.night; if (s.night < 10) unlocked.push({ kind: 'night', id: `${s.stage}:${s.night + 1}` }); }
  p.best[s.stage] = { time: Math.max(b?.time ?? 0, s.time), score: Math.max(b?.score ?? 0, s.score), level: Math.max(b?.level ?? 0, s.level) }; if (s.mode === 'endless') { const e = p.endless[s.stage]; p.endless[s.stage] = { time: Math.max(e?.time ?? 0, s.time), score: Math.max(e?.score ?? 0, s.score) }; } if (s.mode === 'daily' && date) p.daily[date] = Math.max(p.daily[date] ?? 0, s.score);
  // errands: those that count nights first, then those that look at the profile; a gift may finish another one, so look twice
  const view = { s, h: me, won }, done: string[] = [], gifts: Gift[] = []; for (const e of ERRANDS) if (e.night && !p.done.includes(e.id)) { const v = e.night(view); if (v > 0) p.errands[e.id] = e.how === 'best' ? Math.max(p.errands[e.id] ?? 0, v) : (p.errands[e.id] ?? 0) + Math.max(0, v - (had?.errands[e.id] ?? 0)); if (v > 0 && e.how === 'sum') now.errands[e.id] = v; }
  if (run) p.paid = [...p0.paid.filter((q) => q !== had), now].slice(-PAID);
  const r = claim(p, p0.runs ? HANDED : HANDED + 1, ORDER); Object.assign(p, r.profile); done.push(...r.done); gifts.push(...r.gifts); for (const g of gifts) if (g.kind !== 'gold' && !(g.kind === 'stage' && was.includes(g.id))) unlocked.push({ kind: g.kind, id: g.id });
  const open: StageId[] = openStages(p); for (const id of STAGE_IDS) if (open.includes(id) && !was.includes(id)) { p.stages = add(p.stages, id); if (!unlocked.some((u) => u.kind === 'stage' && u.id === id)) unlocked.push({ kind: 'stage', id }); }
  return { profile: p, report: { stage: s.stage, night: s.night, mode: s.mode, won, time: s.time, score: s.score, hero: me.hero, gold, mastery: { before, after, xp }, errands: done, unlocked, best } };
};
const BOX = ERRANDS.filter((e) => e.id.startsWith('box')); /** figures and arenas are handed over before everything else */ const ORDER = [...ERRANDS].sort((a, b) => big(b.gives) - big(a.gives)); function big(l: readonly Gift[]): number { return l.some((g) => g.kind === 'figure' || g.kind === 'stage') ? 1 : 0; }
/** so many errands are handed over after one night; what else is finished waits for the next: something new every time */ export const HANDED = 2;
/** Errands that are finished now, with what they give already in the profile. By default only those that are done at the sewing box: call it after a purchase. After a night `settle` looks at all of them and hands over `most`. */
export function claim(p0: SwarmProfile, most = 99, which: readonly ErrandDef[] = BOX): { profile: SwarmProfile; done: string[]; gifts: Gift[] } {
  let p = p0; const done: string[] = [], gifts: Gift[] = []; for (let more = true, n = 0; more && n < 4; n++) { more = false; for (const e of which) if (done.length < most && !p.done.includes(e.id) && (e.have ? e.have(p) : p.errands[e.id] ?? 0) >= e.goal) { more = true; done.push(e.id); gifts.push(...e.gives); p = give({ ...p, done: [...p.done, e.id] }, e.gives); } } return { profile: p, done, gifts };
}
function give(p: SwarmProfile, l: readonly Gift[]): SwarmProfile { const q = { ...p }; for (const g of l) switch (g.kind) { case 'weapon': q.weapons = add(q.weapons, g.id); break; case 'passive': q.passives = add(q.passives, g.id); break; case 'relic': q.relics = add(q.relics, g.id); break; case 'figure': q.figures = add(q.figures, g.id); break; case 'stage': q.stages = add(q.stages, g.id); break; case 'gold': q.gold += g.n; q.earned += g.n; break; } return q; }
