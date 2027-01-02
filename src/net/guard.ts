/** Guard the Lamp, as the room sees it. */
import type { LevelDef } from '@/levels/types';
import { handSize, rosterInfo, suggestHand } from '@/content/hand';
import { seatFor } from '@/sim/setup';
import type { Sim } from '@/sim/sim';
import type { PlayerSetup, RunSetup } from '@/sim/types';
import { NetClientSession } from './client';
import type { RoomGame } from './game';
import { NetHostSession } from './host';
import { SIGNATURE, defHash, runSetup } from './protocol';
import { BASICS, type CleanProfile } from './names';
import { capture, readCheckpoint, revive, type Checkpoint } from './revive';
import { together } from './room';

const R = (s: unknown): RunSetup => s as RunSetup, H = (s: unknown): NetHostSession => s as NetHostSession;
/** Somebody whose card names no hand gets one that suits the island, out of what they have learned. */
const withHand = (s: PlayerSetup, p: CleanProfile | undefined, mates: readonly PlayerSetup[], level: RunSetup['levelId']): PlayerSetup => (s.hand.length ? s : { ...s, hand: suggestHand([...BASICS, ...(p?.towers ?? [])], rosterInfo(level), mates.flatMap((m) => m.hand), [], handSize(s.perks)) });
export const guard: RoomGame = {
  id: 'guard', sig: SIGNATURE,
  seat: (id, p, color, run): PlayerSetup => { const s: PlayerSetup = { playerId: id, name: p.name, hero: p.hero, color, perks: p.perks, hand: p.hand, craft: p.craft, talents: p.talents, outfit: p.outfit, mastery: p.mastery }; return run && !R(run).unlockedTowers ? withHand(s, p, R(run).players, R(run).levelId) : s; },
  carry: (p, hero) => seatFor(p as PlayerSetup, hero),
  setup: (c, seats, players, x: Partial<RunSetup>): RunSetup => ({ seed: Math.floor(Math.random() * 0x7fffffff), mutators: [], ...x, ...(x.unlockedTowers ? { unlockedTowers: together(players, x.unlockedTowers) } : {}), levelId: c.levelId, mode: c.mode, difficulty: c.difficulty, players: (seats as PlayerSetup[]).map((s, i, all) => (x.unlockedTowers ? s : withHand(s, players[i], all, c.levelId))) }),
  choice: (s) => ({ levelId: R(s).levelId, difficulty: R(s).difficulty, mode: R(s).mode }),
  readSetup: runSetup, place: (s) => R(s).levelId, placeOf: (d: LevelDef) => d.id, hash: defHash,
  host: (s, def: LevelDef, slot, o) => new NetHostSession(R(s), def, slot, o) as unknown as ReturnType<RoomGame['host']>, guest: (s, def: LevelDef, slot, o) => new NetClientSession(R(s), def, slot, o),
  welcome: (s, setup, p) => { const r = R(setup), h = H(s); if (r.unlockedTowers) { h.sim.unlock(p.towers); r.unlockedTowers = [...h.state.unlocked]; } },
  adopt: (setup, sim: Sim) => { if (R(setup).unlockedTowers) R(setup).unlockedTowers = [...sim.state.unlocked]; },
  progress: (s) => { const st = s && H(s).state; return { wave: st?.wave ?? 0, waves: st?.waves ?? 0, key: st?.wave ?? 0 }; },
  capture: (s, setup) => { const h = H(s), p = h.state.phase; return p === 'build' ? capture(h.sim, R(setup)) : p === 'wave' ? undefined : null; },
  readCheck: readCheckpoint, revive: (c, def: LevelDef) => revive(c as Checkpoint, def),
};
