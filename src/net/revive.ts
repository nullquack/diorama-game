/**
 * A run can outlive the machine it was played on. While the pests are away the host keeps a picture of the world; when its page goes away, by mistake or for good,
 * that picture becomes a new Sim, on the same machine or on a friend's, at the beginning of the wave. Pests, arrows and coins on the ground are not part of it.
 */
import { clamp } from '@/core/math';
import type { LevelDef } from '@/levels/types';
import { startCd } from '@/sim/cast';
import { reteam } from '@/sim/draft';
import { setDash } from '@/sim/heroes/dash';
import { heroMods } from '@/sim/mods';
import { Sim } from '@/sim/sim';
import { makeTower, refresh } from '@/sim/towers';
import { resumeAct } from '@/sim/towers/wake';
import { SLOTS, type GameState, type RunSetup } from '@/sim/types';
import { PROTOCOL, runSetup } from './protocol';

/** `p`: the rules it was made under. A run that was begun before an update cannot be gone on with after it. */
export interface Checkpoint { p: number; setup: RunSetup; state: GameState; more: ReturnType<Sim['memory']> }
/** Seconds to find one's feet after starting over. */
const BREATH = 12;

/** Only during the calm: `null` in the middle of a wave. */
export function capture(sim: Sim, setup: RunSetup): Checkpoint | null {
  const s = sim.state; if (s.phase !== 'build') return null;
  return structuredClone({ p: PROTOCOL, setup, state: { ...s, enemies: [], projectiles: [], pickups: [], soldiers: [], zones: [] }, more: sim.memory() });
}
/** From storage or from a peer: the shape is checked here, the content where it is used. */
export function readCheckpoint(v: unknown): Checkpoint | null {
  const c = v as Checkpoint | null; if (typeof c !== 'object' || c === null || c.p !== PROTOCOL) return null; const setup = runSetup(c.setup), s = c.state, m = c.more; if (!setup || typeof s !== 'object' || s === null || typeof m !== 'object' || m === null) return null;
  const list = [s.heroes, s.towers, s.plots, s.mechs, s.unlocked]; if (list.some((a) => !Array.isArray(a) || a.length > 60) || s.heroes.length !== setup.players.length || !Number.isInteger(s.wave) || s.wave < 1 || s.wave > 9999 /* every wave is planned from the first one on: a silly number would take for ever */) return null; const day = c.setup as { patient?: unknown };
  return { p: PROTOCOL, setup: day.patient === true ? { ...setup, patient: true } : setup, state: s, more: { rng: Number(m.rng) || 1, rounds: Number(m.rounds) || 0, drafts: Math.min(9, Number(m.drafts) || 0) } };
}
/** Take over what looks like what is there already. */
function take<T extends object>(to: T, from: Partial<T> | undefined, but: readonly string[] = []): void {
  if (typeof from !== 'object' || from === null) return; for (const k in to) { const v = from[k], w = to[k]; if (but.includes(k) || typeof v !== typeof w || Array.isArray(v) !== Array.isArray(w) || (typeof v === 'number' && !Number.isFinite(v)) || (v === null) !== (w === null)) continue; to[k] = structuredClone(v) as T[typeof k]; }
}
/** What belongs to the moment and not to the run: whoever takes over begins it anew. */
const MOMENT = ['id', 'playerId', 'name', 'color', 'hero', 'state', 'flags', 'targetId', 'dashT', 'dashV', 'again', 'againT', 'againX', 'againZ', 'petX', 'petZ', 'petDir', 'petS', 'dashN', 'over', 'hold'] as const;
/** What belongs to the player and not to the figure (Sim.reseat): in the seat it is right, in the picture it may still be that of somebody who has left. */
const BROUGHT = ['hand', 'craft', 'buy', 'since', 'woke'] as const;
/** What these have saved up (TowerX.store: lights, charges, runes, waves, where the moons are) travels as Tower.ramp. The others show something else with it. */
const KEEPS: ReadonlySet<string> = new Set(['souls', 'portal', 'runes', 'moneybox', 'orrery']);
export function revive(c: Checkpoint, def: LevelDef): Sim {
  const a = c.state, sim = new Sim(structuredClone(c.setup), def), s = sim.state, w = sim.w;
  take(s, a, ['levelId', 'mode', 'difficulty', 'seed', 'mutators', 'phase', 'heroes', 'towers', 'enemies', 'projectiles', 'pickups', 'soldiers', 'zones', 'mechs', 'plots', 'ready', 'nextWave', 'gates', 'draft', 'prices', 'speed', 'unlocked']);
  sim.unlock(a.unlocked); w.time = s.time; if (s.buildT >= 0) s.buildT = Math.max(s.buildT, BREATH);
  s.mechs.forEach((m, i) => { take(m, a.mechs[i]); m.warnT = m.activeT = 0; }); s.plots.forEach((p, i) => take(p, a.plots[i]));
  w.heroes.forEach((x, i) => {
    const h = x.h, was = a.heroes[i], same = was?.playerId === h.playerId; take(h, was, same ? MOMENT : [...MOMENT, ...BROUGHT]); if (!same) h.since = Math.min(255, s.wave - 1);   // somebody else has sat down there since the picture was taken
    h.px = h.petX = h.x; h.pz = h.petZ = h.z; h.pdir = h.petDir = h.dir; h.charms = h.charms.filter((id) => typeof id === 'string');
    x.m = heroMods(h.hero, h.charms, x.perks); setDash(x); const open = SLOTS[was?.again - 1]; if (open) startCd(w, x, open);   // the second press is lost with the machine it was waiting on
    if (was?.state === 'gone') sim.removePlayer(i);   // and the places they were saving for are free again
  });
  reteam(w); let top = 1;
  for (const was of a.towers) {
    if (!def.plots[was?.plot] || sim.towerAt(was.plot) || !s.unlocked.includes(was.type)) continue; const x = makeTower(w, was.plot, was.type, was.invested, was.by ?? -1, was.craft ?? 0, was.level), t = x.t; t.branch = was.branch; t.mode = was.mode ?? 0; t.lent = was.lent ?? 0; refresh(w, x, true);
    t.aim = was.aim; t.builtT = was.builtT; t.kills = was.kills; t.damage = was.damage; t.id = was.id; t.act = was.act ?? 0; resumeAct(x); if (KEEPS.has(t.type)) t.ramp = x.store = clamp(Number(was.ramp) || 0, 0, 256); top = Math.max(top, was.id);
  }
  w.nextId = Math.max(w.nextId, top + 1); sim.recall(a, c.more); return sim;
}
