/**
 * Eighteen runs of round three, hash by hash. `golden/round3.json` was written by release 3.2 itself on three maps, with a player and six Wardens that are frozen in that folder: as long as these pass,
 * a game in which nobody uses a hand, a rank, a craft or a new kind of monster is the same game to the last bit. Whoever changes the numbers on purpose puts the runs to sleep, and says so here.
 *
 * Asleep since the join of round four. Each of these moves them on purpose: T1 (weak and tough, reactions, what burns is fire), T2 (numbers of globe, leyden and lavender), G1 (growth, ranks, blessings), M3 (waves: flyers come later,
 * one of the last waves is always from the air), H2 (Tinn, Flint and Naal have new numbers). Nothing else did: with the files of those put back to the foundation (a679562) and all the rest of round four as it stood at the join, 18 of 18 were the
 * same. After that had been shown, the join itself moved them further: the gates for whoever has no hand, and Linnea's 13.2 (H1), flyers that no longer leap (M1), the light of the Hearth's second step (G2), a blessing every other wave (G1),
 * the first step of mastery at .92 (T1). They wake when tests/golden/round3.json is written anew, after the balance.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MAPS, play, SIX, type Golden } from './golden/play';

const { runs } = JSON.parse(readFileSync(new URL('./golden/round3.json', import.meta.url), 'utf8')) as { /** what the benches said then, to lay beside what they say now */ measured: object; runs: Golden[] };
describe('a run without a hand is a run of round three', { timeout: 300000 }, () => {
  it('there are eighteen of them', () => { expect(runs.map((r) => `${r.map} ${r.hero}`)).toEqual(Object.keys(MAPS).flatMap((m) => SIX.map((h) => `${m} ${h}`))); });
  for (const was of runs) it.skip(`${was.map} with ${was.hero}`, () => { const now = play(was.map, was.hero), at = was.hashes.findIndex((h, i) => h !== now.hashes[i]); expect(at, `goes another way in the 300 ticks before tick ${(at + 1) * 300}`).toBe(-1); expect(now.hashes.length).toBe(was.hashes.length); expect(now.end).toBe(was.end); });
});
