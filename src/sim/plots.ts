/** Orders for the plots and for the Hearth: who may build what, what it costs, the coins that run in, and what stands there afterwards. */
import { RULES } from '@/content/rules';
import { lampCost } from '@/content/lamp';
import { priceOf, sellValue, TOWERS } from '@/content/towers';
import { holds } from '@/content/hand';
import { clamp } from '@/core/math';
import * as bless from './bless';
import { improveLamp } from './lamp';
import { memory } from './memory';
import { signOf } from './setup';
import { makeTower, refresh, removeTower } from './towers';
import { firstMode } from './towers/pick';
import { awaken } from './towers/wake';
import { BRANCH_LEVEL, HF, TOP_LEVEL, TOWER_IDS, type Branch, type GameState, type Hero, type Tower, type TowerId, type TowerLevel } from './types';
import { TICK, type HeroX, type TowerX, type World } from './world';

/** Parts of a coin that are still in the air, per plot and for the Hearth; and what was awake for somebody whose line has gone down: it is theirs again when they come back. */
const mem = memory(() => ({ carry: [] as number[], lamp: 0, kept: [] as { t: Tower; slot: number; who: string }[] }));
type Why = 'gold' | 'cooldown' | 'locked' | 'hand';
/** Tells the player that it does not work, but not thirty times a second. */
export function deny(w: World, x: HeroX, why: Why): void { if (w.time < x.deniedT) return; x.deniedT = w.time + 0.6; w.emit({ e: 'denied', by: x.h.id, why }); }
export const towerAt = (w: World, plot: number): TowerX | undefined => w.towers.find((t) => t.t.plot === plot);
const over = (s: GameState): boolean => s.phase === 'victory' || s.phase === 'defeat';

/** Does a tower of this kind stand on such a place? */
const fits = (t: TowerId, kind: 'std' | 'path'): boolean => TOWERS[t].plot === 'both' || TOWERS[t].plot === kind;
/** May this player put that tower here? Says why not. Somebody else's hand is no help. */
export function allowed(w: World, slot: number, plot: number, t: TowerId): boolean {
  const p = w.def.plots[plot], T = TOWERS[t], x = w.heroes[slot]; if (!p || !T || !x) return false; if (!fits(t, p.kind)) { deny(w, x, 'locked'); return false; } if (T.soon || !holds(x.h.hand, t)) { deny(w, x, 'hand'); return false; } return true;
}
/** Can this player wake that tower, one that stands at its branch? From the state alone, for the ring asks it too. `asleep`: they have not learned how; `taken`: they have one awake already or are paying for one, or two with the star for that. An order nobody has put a coin into yet keeps no place, and neither does whoever has left the game. */
export function mayWake(s: GameState, slot: number, t: Tower): 'ok' | 'asleep' | 'taken' {
  const h = s.heroes[slot]; if (!h || (h.craft[TOWER_IDS.indexOf(t.type)] ?? '0') === '0') return 'asleep';   // w: the first time is free, and that is no step
  let n = 0; for (const o of s.towers) if (o !== t && o.id !== t.id && ((o.level >= TOP_LEVEL && o.by === slot) || (o.level === BRANCH_LEVEL && s.plots[o.plot]?.by === slot && s.plots[o.plot].poured > 0))) n++; return n >= (h.buy & 4 ? 2 : 1) ? 'taken' : 'ok';
}

/** Whoever is back from a line that had gone down finds what they had awake, and their place is taken again. Somebody new in the same seat does not. */
function home(w: World): void {
  const M = mem(w); if (!M.kept.length) return; M.kept = M.kept.filter(({ t, slot, who }) => { const h = w.state.heroes[slot]; if (!h || h.state === 'gone') return true; if (h.playerId === who && t.by < 0) t.by = slot; return false; });
}
/** Everything on prices that holds for the whole team right now. Runs whenever somebody comes or goes (draft.reteam). */
export function reprice(w: World): void { home(w); const s = w.state, inf = 1 + w.mut.inflation * s.towers.length; s.prices.build = w.team.build * w.mut.towerCost * inf; s.prices.upgrade = w.team.upgrade * w.mut.towerCost * inf; s.prices.sell = clamp(w.team.sell + w.mut.sell, 0.1, 1); s.prices.lamp = w.team.lampCost * w.mut.towerCost; s.prices.early = w.team.early; s.lamp.cost = lampCost(s); }
/** Keep the displayed price and target of every plot current. */
export function plotCosts(w: World): void {
  const s = w.state; for (let i = 0; i < s.plots.length; i++) {
    const q = s.plots[i], t = towerAt(w, i); if (!t) { q.up = false; q.branch = ''; q.cost = q.want ? priceOf(s, q.by, q.want, 1, '') : 0; continue; } const v = t.t;
    if (v.level >= TOP_LEVEL || (v.level === BRANCH_LEVEL && (q.by < 0 || mayWake(s, q.by, v) !== 'ok'))) { q.want = ''; q.up = false; q.cost = 0; q.branch = ''; continue; }
    q.want = v.type; q.up = true; if (v.level === BRANCH_LEVEL) q.branch = v.branch; else if (v.level < BRANCH_LEVEL - 1) q.branch = ''; q.cost = v.level === BRANCH_LEVEL - 1 && !q.branch ? 0 : priceOf(s, q.by, v.type, (v.level + 1) as TowerLevel, q.branch);
  }
}
/** Work on a plot is over, or nobody is behind it any more. */
const free = (w: World, i: number): void => { w.state.plots[i].by = -1; };
/** From now on this is that player's order: the price is theirs, the coins that lie there stay, and what is too much goes back into the chest, also when it was theirs before and they have only thought of something cheaper. */
function claim(w: World, i: number, slot: number): void {
  const s = w.state, q = s.plots[i]; q.by = slot; plotCosts(w); const over = q.poured - q.cost; if (q.want && over > 0) { q.poured -= over; s.gold += over; s.stats.spent -= over; }
}

/** Chooses what the coins poured here will become, or which way a tower goes. */
export function select(w: World, x: HeroX, i: number, tower: TowerId, branch?: Branch): void {
  const s = w.state, q = s.plots[i]; if (!q || over(s)) return; const t = towerAt(w, i);
  if (t) {
    const l = t.t.level; if (l >= TOP_LEVEL) return; if (l === BRANCH_LEVEL && mayWake(s, x.h.id, t.t) !== 'ok') { deny(w, x, 'locked'); return; }
    if (l === BRANCH_LEVEL - 1) { if (branch !== 'a' && branch !== 'b') return; q.branch = branch; } claim(w, i, x.h.id); x.latch = false;
  } else if (allowed(w, x.h.id, i, tower)) { q.want = tower; claim(w, i, x.h.id); x.latch = false; }
}
/** One tick of coins running in. */
export function pour(w: World, x: HeroX, i: number): void {
  const s = w.state, q = s.plots[i], M = mem(w); if (over(s)) return; const t = towerAt(w, i);
  if (q.by < 0 && (t ? t.t.level !== TOP_LEVEL && (t.t.level !== BRANCH_LEVEL - 1 || q.branch) : q.want)) { if (t && t.t.level === BRANCH_LEVEL && mayWake(s, x.h.id, t.t) !== 'ok') { deny(w, x, 'locked'); return; } if (!t && q.want && !allowed(w, x.h.id, i, q.want)) return; claim(w, i, x.h.id); }   // whoever begins it has ordered it, and must be able to
  if (t && t.t.level === BRANCH_LEVEL && q.poured <= 0 && mayWake(s, q.by, t.t) !== 'ok') { deny(w, x, 'locked'); return; }   // the one place of whoever ordered it has gone to another in the meantime
  if (!q.want || (q.cost <= 0 && q.up)) { if (q.up) deny(w, x, 'locked'); return; }
  const left = q.cost - q.poured; if (left > 0 && s.gold <= 0) { deny(w, x, 'gold'); return; }
  const c = M.carry[i] ?? 0; x.h.flags |= HF.POURING; M.carry[i] = c + Math.max(RULES.pourMin, q.cost * RULES.pourShare) * TICK; const n = Math.min(Math.floor(M.carry[i]), left, s.gold);
  if (n > 0) { M.carry[i] = Math.min(1, M.carry[i] - n); q.poured += n; s.gold -= n; s.stats.spent += n; coin(w, x, n, i, q.cost); }
  if (q.poured >= q.cost) { complete(w, i, x); for (const o of w.heroes) if (o.h.nearPlot === i) o.latch = true; }
}
/** A coin for the eye and the ear, every sixteenth of the price. */
function coin(w: World, x: HeroX, n: number, plot: number, cost: number): void { x.pourEv += n; if (x.pourEv >= Math.max(2, cost / 16)) { x.pourEv = 0; w.emit({ e: 'pour', plot, by: x.h.id }); } }
function complete(w: World, i: number, x: HeroX): void {
  const s = w.state, q = s.plots[i], cost = q.cost, owner = w.heroes[q.by] ?? x; q.poured = Math.max(0, q.poured - cost); const t = towerAt(w, i);
  if (q.up && t) {
    const v = t.t; if (v.level >= TOP_LEVEL) return; const br: Branch = v.level >= BRANCH_LEVEL - 1 ? q.branch || 'a' : ''; v.level = (v.level + 1) as TowerLevel; v.branch = br; if (v.level >= TOP_LEVEL) { v.by = owner.h.id; v.craft = signOf(owner.h.craft, v.type); woke(owner.h, v.type); } v.invested += cost; v.builtT = s.time; q.branch = '';
    if (v.level === BRANCH_LEVEL && v.mode === 0) v.mode = firstMode(v.type, br); refresh(w, t, true); if (v.level >= TOP_LEVEL) awaken(t); w.emit({ e: 'upgrade', plot: i, tower: v.type, level: v.level, branch: br, by: x.h.id });
  } else if (!t && q.want) { const level = bless.order(w, owner, q.want); makeTower(w, i, q.want, cost, owner.h.id, signOf(owner.h.craft, q.want), level); x.h.built++; s.stats.built++; w.emit({ e: 'build', plot: i, tower: q.want, by: x.h.id }); }
  free(w, i); reprice(w); plotCosts(w);
}
/** Which kinds this player has woken in this run: a first time that was free is used up by it, and only by it. */
const woke = (h: Hero, t: TowerId): void => { const l = h.woke ? h.woke.split(',') : []; if (!l.includes(t)) h.woke = [...l, t].join(','); };
/** The whole rest of the price at once. */
function pay(w: World, x: HeroX, i: number): void { const s = w.state, q = s.plots[i]; const left = Math.max(0, q.cost - q.poured); if (s.gold < left) { deny(w, x, 'gold'); return; } s.gold -= left; s.stats.spent += left; q.poured += left; complete(w, i, x); }
/** Builds, or raises what stands there, in one go. */
export function instant(w: World, x: HeroX, i: number, o: { tower?: TowerId; branch?: Branch }): void {
  const s = w.state, q = s.plots[i], t = towerAt(w, i); if (!q || over(s)) return;
  if (o.tower) { if (t || !allowed(w, x.h.id, i, o.tower)) return; q.want = o.tower; }
  else {
    if (!t || t.t.level >= TOP_LEVEL) return; if (t.t.level === BRANCH_LEVEL && mayWake(s, x.h.id, t.t) !== 'ok') { deny(w, x, 'locked'); return; }
    if (t.t.level === BRANCH_LEVEL - 1) { if (o.branch === 'a' || o.branch === 'b') q.branch = o.branch; if (!q.branch) { deny(w, x, 'locked'); return; } }
  } claim(w, i, x.h.id); pay(w, x, i);
}
/** Gives back what the tower is worth, or what has been poured into the site. */
export function sell(w: World, x: HeroX, i: number): void {
  const s = w.state, q = s.plots[i], t = towerAt(w, i), by = x.h.id; if (!q || over(s)) return;
  if (t) { const v = sellValue(s, t.t) + q.poured; removeTower(w, t); s.gold += v; s.stats.sold++; w.emit({ e: 'sell', plot: i, gold: v, by }); } else if (q.poured > 0) { s.gold += q.poured; w.emit({ e: 'sell', plot: i, gold: q.poured, by }); }
  q.poured = 0; q.want = ''; free(w, i); reprice(w); plotCosts(w);
}
/** What this tower aims at from now on. */
export function setMode(w: World, x: HeroX, i: number, mode: number): void { const t = towerAt(w, i); if (!t || over(w.state)) return; if (!TOWERS[t.t.type].modes?.includes(mode)) { deny(w, x, 'locked'); return; } t.t.mode = mode; }
/** Somebody has left: what they ordered belongs to nobody now. What they have woken stays awake, and takes up nobody's place; if they come back it is theirs again (home). */
export function leave(w: World, slot: number): void { w.state.plots.forEach((q, i) => { if (q.by === slot) free(w, i); }); const who = w.state.heroes[slot]?.playerId ?? ''; for (const t of w.state.towers) if (t.by === slot && t.level >= TOP_LEVEL) { t.by = -1; mem(w).kept.push({ t, slot, who }); } plotCosts(w); }

// ---------- the Hearth ----------
/** One tick of coins running into its next step. */
export function pourLamp(w: World, x: HeroX): void {
  const s = w.state, l = s.lamp, M = mem(w); if (over(s)) return; if (l.cost <= 0) { if (bless.feedPrice(w) > 0) { x.latch = true; feedLamp(w, x, true); } return; } const left = l.cost - l.poured; if (left > 0 && s.gold <= 0) { deny(w, x, 'gold'); return; }
  x.h.flags |= HF.POURING; M.lamp += Math.max(RULES.pourMin, l.cost * RULES.pourShare) * TICK; const n = Math.min(Math.floor(M.lamp), left, s.gold);
  if (n > 0) { M.lamp = Math.min(1, M.lamp - n); l.poured += n; s.gold -= n; s.stats.spent += n; coin(w, x, n, -1, l.cost); }
  if (l.poured >= l.cost) { improveLamp(w, x.h.id); reprice(w); for (const o of w.heroes) if (o.h.nearLamp) o.latch = true; }
}
/** Coins for its health (star flame6): one mending for each press, whoever in the team has the star. */
export function feedLamp(w: World, x: HeroX, near: boolean): void {
  const s = w.state, price = near && x.h.state === 'alive' ? bless.feedPrice(w) : 0; if (over(s)) return; if (!price) { deny(w, x, 'locked'); return; } if (s.gold < price) { deny(w, x, 'gold'); return; } s.gold -= price; s.stats.spent += price; bless.feed(w, x); quote(w);
}
/** Writes down what mending costs now, for the plate beside the Hearth and for guests. */
export function quote(w: World): void { const p = bless.feedPrice(w), l = w.state.lamp; if (p > 0) l.mend = p; else if (l.mend !== undefined) delete l.mend; }
export function buyLamp(w: World, x: HeroX, near: boolean): void {
  const s = w.state, l = s.lamp; if (over(s) || x.h.state !== 'alive') return; if (l.cost <= 0 || !near) { deny(w, x, 'locked'); return; } const left = Math.max(0, l.cost - l.poured); if (s.gold < left) { deny(w, x, 'gold'); return; } s.gold -= left; s.stats.spent += left; improveLamp(w, x.h.id); reprice(w);
}
