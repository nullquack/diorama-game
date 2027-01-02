/** Twenty-four towers, five levels and two branches each. Nobody edits this list: a tower in words and numbers is content/towers/<tower>.ts. What a level is worth, what it costs and how it reads on the plate is here. */
import type { L } from '@/core/i18n';
import { clamp01, smooth } from '@/core/math';
import { BRANCH_LEVEL, elCode, ELEMENTS, TOP_LEVEL, TOWER_IDS, type Branch, type ElementId, type GameState, type Tower, type TowerId, type TowerLevel } from '@/sim/types';
import { costMul, sellShare } from '../rules';
import { l, num } from '../text';
import { signOf, stepsOf, wayOf, type TowerDef, type TowerLevelDef, type TowerStats, type Wake } from './def';
import { tower as brazier } from './brazier';
import { tower as falcon } from './falcon';
import { tower as globe } from './globe';
import { tower as hex } from './hex';
import { tower as lavender } from './lavender';
import { tower as lens } from './lens';
import { tower as leyden } from './leyden';
import { tower as moneybox } from './moneybox';
import { tower as moonwell } from './moonwell';
import { tower as mortar } from './mortar';
import { tower as musicbox } from './musicbox';
import { tower as orrery } from './orrery';
import { tower as pins } from './pins';
import { tower as pixie } from './pixie';
import { tower as portal } from './portal';
import { tower as pylon } from './pylon';
import { tower as roost } from './roost';
import { tower as runes } from './runes';
import { tower as souls } from './souls';
import { tower as thimble } from './thimble';
import { tower as titan } from './titan';
import { tower as toybox } from './toybox';
import { tower as watch } from './watch';
import { tower as wind } from './wind';

export * from './def';
export const TOWERS: Record<TowerId, TowerDef> = { watch, thimble, globe, lens, leyden, lavender, toybox, musicbox, moneybox, pins, falcon, roost, brazier, wind, titan, runes, orrery, moonwell, souls, portal, pixie, pylon, hex, mortar };
/** Whatever can be built today. TOWER_IDS is for bits and for tests of completeness, this one for everything that is offered or drawn by lot. */
export const towersBuilt = (): readonly TowerId[] => TOWER_IDS.filter((id) => !TOWERS[id].soon);

// ---------- what it carries and whom it reaches ----------
/** The element of its hits: the tower's own, or the branch's, or the one a pylon lends it. */
export function elementOf(t: Pick<Tower, 'type' | 'branch' | 'level' | 'lent'> | TowerId): ElementId | '' {
  if (typeof t === 'string') return TOWERS[t].element;
  const d = TOWERS[t.type], own = (t.level >= BRANCH_LEVEL && t.branch ? d.branchElement?.[t.branch] : undefined) ?? d.element; return own || ELEMENTS[t.lent] || '';
}
/** Code of the nearest tower with an element (lent counts) within 6 steps, 0 = none. The button, the preview and the cast ask the same function. */
export function nearElement(s: Pick<GameState, 'towers'>, x: number, z: number): number {
  let best = 0, bd = 6; for (const t of s.towers) { const d = Math.hypot(t.x - x, t.z - z); if (d > bd) continue; const e = t.type === 'pylon' ? (t.mode & 3) + 1 : elCode(elementOf(t)); if (e > 0) { best = e; bd = d; } } return best;
}
/** Can it touch what flies: the tower, or what its branch has become. */
export function reachesAir(t: Pick<Tower, 'type' | 'branch' | 'level'>): boolean { const d = TOWERS[t.type]; return (t.level >= BRANCH_LEVEL && t.branch ? d[t.branch].air : undefined) ?? d.air; }

/** Where shots, sparks and smoke leave a tower: [height above ground, distance along aim] for levels 1, 2, 3, a, b (awake as the branch). Matches the models. */
const MUZZLE: Partial<Record<TowerId, [number, number][]>> = {
  watch: [[2.3, 0.8], [2.95, 0.85], [3.55, 0.9], [4.9, 1.5], [4.1, 0.9]],
  thimble: [[1.9, 0.55], [2.3, 0.6], [2.8, 0.65], [3.6, 0.5], [3.4, 0.9]],
  leyden: [[2.65, 0], [3.2, 0], [4.05, 0], [5, 0], [3.9, 0]],
  lavender: [[1.8, 0], [2.2, 0], [2.6, 0], [3.3, 0.6], [2.8, 0]],
  lens: [[2.4, 0.4], [2.8, 0.4], [3.2, 0.4], [3.6, 0.4], [3.6, 0.4]],
  falcon: [[3, 0], [3.5, 0], [4, 0], [4, 0], [4, 0]],
  roost: [[2.6, 0], [2.6, 0], [2.6, 0], [2.6, 0], [2.6, 0]], souls: [[2.4, 0], [2.4, 0], [2.4, 0], [2.4, 0], [2.4, 0]], hex: [[2.6, 0], [2.6, 0], [2.6, 0], [2.6, 0], [2.6, 0]],
};
export const muzzle = (type: TowerId, level: number, branch: Branch = ''): [number, number] => MUZZLE[type]?.[level >= BRANCH_LEVEL ? (branch === 'b' ? 4 : 3) : level - 1] ?? [2, 0];
export const LENS_RAMP = { time: 2.6, max: 3, keep: 0.35 };
/** Range bonus of a `high` plot. */
export const HIGH_BONUS = 0.2;
/** Every money box after the first yields this share of the one before. */
export const MONEY_FALLOFF = 0.65;
export const INTEREST_CAP = 70;


/** What waking does to a pace it gives to others (rate, bow): a bell that is half as quick again is another tower. */
export const WAKE_PACE = 1.15;
const ZERO: TowerStats = { range: 0, period: 0, dmg: 0, dps: 0, radius: 0, count: 0, slow: 1, stun: 0, hp: 0, rate: 0, bow: 0, income: 0, bonus: 0, brittle: 0, ap: 0, push: 0, arc: 0, cap: 0, quick: 0, hit: 0, free: 0 };
const cache = new Map<string, TowerStats>();
const lvl = (type: TowerId, level: number, branch: Branch): TowerLevelDef => { const d = TOWERS[type]; return level >= BRANCH_LEVEL ? (branch === 'b' ? d.b : d.a) : d.levels[Math.max(0, Math.min(2, level - 1))]; };
export const wakeOf = (type: TowerId, branch: Branch): Wake => TOWERS[type].wake[branch === 'b' ? 'b' : 'a'];
/** Full stat block; cached, do not mutate. Level 5 = the branch with the power of its waking. `craft` = the steps of whoever ordered it (Tower.craft): its ways count here where they are plain numbers. */
export function towerStats(type: TowerId, level: number, branch: Branch = '', craft = 0): TowerStats {
  const way = wayOf(craft), k = type + level + branch + way; let s = cache.get(k);
  if (!s) {
    const q = lvl(type, level, branch), n = (s = { ...ZERO }) as unknown as Record<string, number>;
    for (const key in ZERO) { const v = (q as unknown as Record<string, number | undefined>)[key]; if (v !== undefined) n[key] = v; }
    if (level >= TOP_LEVEL) { const p = wakeOf(type, branch).power; s.dmg *= p; s.dps *= p; s.hp *= p; s.income *= p; s.rate *= WAKE_PACE; s.bow *= WAKE_PACE; }
    for (const i of [1, 2] as const) if (way & i) { const w = TOWERS[type].ways[i - 1]; for (const part of way === 3 ? [w.v] : [w.v, w.less ?? {}]) for (const key in part) { const f = key[0] === '+' ? key.slice(1) : key; if (f in ZERO) n[f] = key === f ? n[f] * part[key] : n[f] + part[key]; } }
    cache.set(k, s);
  }
  return s;
}
export const towerName = (type: TowerId, level = 1, branch: Branch = ''): L => (level >= BRANCH_LEVEL && branch ? TOWERS[type][branch].name : TOWERS[type].name);
export const towerDesc = (type: TowerId, level = 1, branch: Branch = ''): L => (level >= BRANCH_LEVEL && branch ? TOWERS[type][branch].desc : TOWERS[type].desc);


// ---------- money ----------
/** List price without discounts. */
export const buildCost = (type: TowerId): number => TOWERS[type].levels[0].cost;
/** List price of going from `level` to the next one (3 → branch → awake). 0 when finished. */
export const upgradeListCost = (type: TowerId, level: number, branch: Branch = ''): number => (level >= TOP_LEVEL ? 0 : level >= BRANCH_LEVEL ? wakeOf(type, branch).cost : lvl(type, level + 1, level + 1 === BRANCH_LEVEL ? branch || 'a' : '').cost);
/** The more of a kind, the dearer the next: every tower that stands adds this share to the price of another of the same kind, and every specialist (a branch) to that of another one just like it. A board of many kinds is cheaper than a row of the same. Barricades keep their price. */
export const SAME = { build: 0.3, expert: 0.45 };
export const sameKind = (s: Pick<GameState, 'towers'>, type: TowerId, branch: Branch = ''): number => (type === 'pins' ? 0 : s.towers.reduce((n, t) => n + (t.type === type && (!branch || t.branch === branch) ? 1 : 0), 0));
/** What the first step of mastery takes off the price of a new one. 1 = nothing: until steps can be bought, everybody pays what everybody paid.
 * OPEN: becomes .92 (contracts.md A2.3) when the armoury is in. The Ballista has its first step from the start (CRAFT0), so its price falls for everybody: in the same change the price tests and tests/golden/round3.json. */
const FIRST_STEP = 1;
/** What the next level costs the one who orders it: `level` is the one it will have. From GameState and its Hero alone, so the ring, the host and the bot say the same. slot -1 = nobody in particular. Everything is multiplied first and rounded once. */
export function priceOf(s: GameState, slot: number, type: TowerId, level: TowerLevel, branch: Branch): number {
  const h = s.heroes[slot], buy = h?.buy ?? 0, mul = costMul(s, level > 1); let c: number, off = 0;
  if (level === 1) { const n = sameKind(s, type); c = buildCost(type) * mul * (h && stepsOf(signOf(h.craft, type)) >= 1 ? FIRST_STEP : 1) * (1 + SAME.build * (buy & 1 ? Math.max(0, n - 1) : n)); if (h?.free0) off = 100; }
  else if (level < BRANCH_LEVEL) c = lvl(type, level, '').cost * mul;
  else if (level === BRANCH_LEVEL) c = lvl(type, level, branch || 'a').cost * mul * (1 + SAME.expert * sameKind(s, type, branch || 'a'));
  else c = wakeOf(type, branch).cost * mul * Math.max(0.5, (h?.charms.includes('oldmagic') ? 0.75 : 1) * (buy & 2 ? 0.85 : 1)) * (buy & 4 && s.towers.some((t) => t.level >= TOP_LEVEL && t.by === slot) ? 1.5 : 1);
  return off ? Math.max(0, Math.round(c) - off) : Math.max(1, Math.round(c));
}
/** Second thoughts: a new tower goes back for its full price this many seconds, as long as nothing has been added to it. */
export const REGRET = 12;
/** Refund for selling. */
export const sellValue = (s: GameState, t: Pick<Tower, 'invested' | 'builtT' | 'level'>): number => (t.level === 1 && s.time - t.builtT < REGRET ? t.invested : Math.round(t.invested * sellShare(s)));
/** What each mine pays after the wave, before its ways (sim/towers/moneybox.ts). */
export function boxIncome(s: GameState): { tower: Tower; value: number }[] {
  const boxes = s.towers.filter((t) => t.type === 'moneybox').sort((a, b) => b.level - a.level || a.id - b.id);
  return boxes.map((tower, i) => { const st = towerStats('moneybox', tower.level, tower.branch); let v = st.income * Math.pow(MONEY_FALLOFF, i); if (tower.branch === 'a') v += Math.min(INTEREST_CAP, s.gold * st.bonus); return { tower, value: Math.round(v) }; });
}

/** Strength of sunlight for lenses, 0.25 (deep night) … 1.15 (noon). */
export function daylight(day: number): number {
  const d = day - Math.floor(day);
  const up = smooth(-0.02, 0.12, d) * 0.45 + 0.7, night = smooth(0.4, 0.68, d), dawn = smooth(0.93, 1, d);
  return (d < 0.4 ? up : 1.15) * (1 - night * (1 - dawn)) + 0.42 * night * (1 - dawn);
}
export const daylight01 = (day: number): number => clamp01((daylight(day) - 0.42) / 0.73);


// ---------- words ----------
export interface StatRow { key: string; label: L; value: L; /** value after the upgrade being considered */ next?: L; /** 1 better, 0 same, -1 worse */ better?: number }
type Row = { key: string; label: L; v: (s: TowerStats) => number; fmt: (v: number) => L; up?: 1 | -1 };
const unit = (en: string, no = en, d = 1) => (v: number): L => { const n = num(v, d); return l(n.en + en, n.no + no); };
const percent = (v: number): L => l(`${Math.round(v * 100)} %`, `${Math.round(v * 100)} %`);
const plus = (v: number): L => l(`+${Math.round(v * 100)} %`, `+${Math.round(v * 100)} %`);
const whole = unit('', '', 0), sec = unit(' s'), one = unit('');
const R = {
  dmg: { key: 'dmg', label: l('Damage', 'Skade'), v: (s: TowerStats) => s.dmg, fmt: whole },
  every: { key: 'period', label: l('Every', 'Hvert'), v: (s: TowerStats) => s.period, fmt: sec, up: -1 as const },
  range: { key: 'range', label: l('Reach', 'Rekkevidde'), v: (s: TowerStats) => s.range, fmt: one },
  area: { key: 'radius', label: l('Blast', 'Treffområde'), v: (s: TowerStats) => s.radius, fmt: one },
  stun: { key: 'stun', label: l('Stun', 'Lammelse'), v: (s: TowerStats) => s.stun, fmt: sec },
  slow: { key: 'slow', label: l('Slows by', 'Bremser'), v: (s: TowerStats) => 1 - s.slow, fmt: percent },
  dps: { key: 'dps', label: l('Damage per second', 'Skade per sekund'), v: (s: TowerStats) => s.dps, fmt: whole },
  hp: { key: 'hp', label: l('Health', 'Helse'), v: (s: TowerStats) => s.hp, fmt: whole },
  brittle: { key: 'brittle', label: l('Extra damage taken', 'Ekstra skade'), v: (s: TowerStats) => s.brittle, fmt: plus },
  push: { key: 'push', label: l('Pushes back', 'Dytter tilbake'), v: (s: TowerStats) => s.push, fmt: one },
  cap: { key: 'cap', label: l('Holds', 'Rommer'), v: (s: TowerStats) => s.cap, fmt: whole },
};
const count = (en: string, no: string): Row => ({ key: 'count', label: l(en, no), v: (s) => s.count, fmt: whole });
const ROWS: Record<TowerId, Row[]> = {
  watch: [R.dmg, R.every, count('Bolts', 'Piler'), R.range],
  thimble: [R.dmg, R.every, R.area, count('Pieces', 'Biter'), R.stun, R.range],
  globe: [R.slow, R.dps, { ...R.stun, label: l('Freeze', 'Frys') }, R.brittle, R.range],
  lens: [{ ...R.dps, label: l('Damage per second, cold', 'Skade per sekund, kald') }, { key: 'hot', label: l('Damage per second, hot', 'Skade per sekund, varm'), v: (s) => s.dps * LENS_RAMP.max, fmt: whole }, count('Beams', 'Stråler'), R.range],
  leyden: [R.dmg, R.every, count('Monsters per bolt', 'Monstre per lyn'), R.stun, R.range],
  lavender: [{ ...R.dps, label: l('Poison per second', 'Gift per sekund') }, { ...R.dmg, label: l('Bottle', 'Flaske') }, R.area, { ...R.stun, label: l('Confusion', 'Forvirring') }, R.range],
  toybox: [count('Knights', 'Riddere'), R.hp, R.dmg, { key: 'rate', label: l('Speed for towers', 'Fart til tårn'), v: (s) => s.rate, fmt: plus }],
  musicbox: [{ key: 'rate', label: l('Speed for towers', 'Fart til tårn'), v: (s) => s.rate, fmt: plus }, { key: 'bow', label: l('Speed for Wardens', 'Fart til voktere'), v: (s) => s.bow, fmt: plus }, { ...R.stun, label: l('Sleep', 'Søvn') }, R.range],
  moneybox: [{ key: 'income', label: l('Coins per wave', 'Mynter per bølge'), v: (s) => s.income, fmt: whole }, { key: 'bonus', label: l('Bonus', 'Bonus'), v: (s) => s.bonus, fmt: plus }, R.range],
  pins: [R.hp, { ...R.dmg, label: l('Thorns', 'Torner') }, R.slow],
  falcon: [count('Birds', 'Fugler'), R.dmg, { ...R.every, label: l('Each of them every', 'Hver av dem hvert') }, { ...R.stun, label: l('On the ground', 'På bakken') }, { ...R.brittle, label: l('Flyers take', 'Flygende tar') }, R.range],
  roost: [R.dmg, R.every, count('Length of the flight', 'Lengde på turen'), R.area, { ...R.dps, label: l('The road burns', 'Veien brenner') }],
  brazier: [R.dps, { key: 'arc', label: l('Width', 'Bredde'), v: (s) => s.arc, fmt: unit('°', '°', 0) }, R.range],
  wind: [{ ...R.push, label: l('Pushes back', 'Dytter tilbake') }, R.every, R.dmg, { ...R.stun, label: l('On the ground', 'På bakken') }, R.range],
  titan: [R.dmg, R.every, R.stun, R.brittle, R.range],
  runes: [R.dmg, R.area, { ...R.cap, label: l('Runes at most', 'Runer på det meste') }, { ...R.every, label: l('A new one every', 'En ny hvert') }, R.stun, R.range],
  orrery: [{ ...R.dmg, label: l('Per hit', 'Per treff') }, count('Moons', 'Måner'), { ...R.range, label: l('Size of the ring', 'Størrelse på ringen') }],
  moonwell: [{ key: 'bow', label: l('Abilities for Wardens', 'Evner for voktere'), v: (s) => s.bow, fmt: plus }, { ...R.hp, label: l('Mends', 'Lapper'), fmt: percent }, { key: 'income', label: l('The Hearth after a wave', 'Stjerneilden etter en bølge'), v: (s) => s.income, fmt: whole }, { key: 'free', label: l('Stuck towers', 'Tårn som sitter fast'), v: (s) => s.free, fmt: unit(' ×') }, R.range],
  souls: [{ ...R.dmg, label: l('Per light', 'Per lys') }, R.every, { ...R.cap, label: l('Holds', 'Rommer') }, R.range],
  portal: [{ ...R.push, label: l('Back', 'Tilbake') }, count('Ready at once', 'Klare på én gang'), { ...R.every, label: l('A new one every', 'En ny hvert') }, R.dmg, { ...R.stun, label: l('Frozen', 'Frosset') }],
  pixie: [count('Lights', 'Lys'), { ...R.dmg, label: l('Each', 'Hvert') }, R.every, R.range],
  pylon: [{ key: 'bonus', label: l('Reach for neighbours', 'Rekkevidde til naboer'), v: (s) => s.bonus, fmt: plus }, count('Gives an element to', 'Gir element til'), { key: 'quick', label: l('Reactions every', 'Reaksjoner hvert'), v: (s) => (s.quick > 0 ? 2.5 * (1 - s.quick) : 0), fmt: sec, up: -1 }, { key: 'hit', label: l('Damage for neighbours', 'Skade til naboer'), v: (s) => s.hit, fmt: plus }, R.range],
  hex: [{ ...R.brittle, label: l('The cursed one takes', 'Den forbannede tar') }, R.dps, count('Toads', 'Padder'), { ...R.stun, label: l('Toad for', 'Padde i') }, R.every, R.range],
  mortar: [{ ...R.dmg, label: l('In the air', 'I lufta') }, { key: 'ground', label: l('On the ground', 'På bakken'), v: (s) => s.dmg * s.bonus, fmt: whole }, R.area, R.every, R.range],
};
/** Rows for a tower's plate. With `next`, rows also show the value after that upgrade and whether it is an improvement. */
export function describeTower(type: TowerId, level: number, branch: Branch = '', next?: { level: number; branch: Branch }): StatRow[] {
  const a = towerStats(type, level, branch), b = next ? towerStats(type, next.level, next.branch) : null; const out: StatRow[] = [];
  for (const r of ROWS[type]) {
    const va = r.v(a), vb = b ? r.v(b) : 0; if (va <= 1e-6 && vb <= 1e-6) continue; if (r.key === 'count' && va <= 1 && vb <= 1) continue;
    const row: StatRow = { key: r.key, label: r.label, value: va > 1e-6 ? r.fmt(va) : l('–', '–') };
    if (b) { row.next = vb > 1e-6 ? r.fmt(vb) : l('–', '–'); const d = (vb - va) * (r.up ?? 1); row.better = Math.abs(d) < 1e-6 ? 0 : d > 0 ? 1 : -1; if (r.key === 'period' && va === 0) row.better = 1; }
    out.push(row);
  }
  return out;
}
