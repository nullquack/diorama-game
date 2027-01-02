/** The games of tools/rounds.mjs, one after another. */
import { pathToFileURL } from 'node:url';
import { HERO_IDS, type Difficulty, type HeroId, type SimEvent } from '@/sim/types';
import type { LevelDef } from '@/levels/types';
import { completeGates } from '@/kit/gates/plan';
import { Bot, COMPETENT } from '@/sim/bot';
import { player } from '@/sim/setup';
import { Sim } from '@/sim/sim';
import { TICK } from '@/sim/world';
import { SwarmSim } from '@/swarm/sim';
import { swarmBot } from '@/swarm/sim/bot';
import type { StageDef } from '@/swarm/stages/types';
import type { MoveInput, StageId, SwarmEvent } from '@/swarm/types';
import { fullKit } from '../swarm-bot/play';

const argv = process.argv.slice(2), opt = (k: string, d: string): string => { const i = argv.indexOf(`--${k}`); return i < 0 ? d : argv[i + 1]; }, files = JSON.parse(process.env.VITRINE_ROUNDS ?? '{}') as { islands: Record<string, string>; nights: Record<string, string> };
/** seconds after which a wave is called endless, and a calm */ const LONG = { wave: 420, calm: 240 }, seed = Number(opt('seed', '1')), teams = opt('players', '1,4').split(',').map(Number); let bad = 0, turn = seed;
/** the next so many Wardens in turn, so that a round of all islands has had every one of them */ const crew = (n: number): HeroId[] => Array.from({ length: n }, () => HERO_IDS[turn++ % HERO_IDS.length]);
/** the first number that is none */
function hole(o: unknown, at = 'state'): string { if (typeof o === 'number') return Number.isFinite(o) ? '' : `${at} is ${o}`; if (o && typeof o === 'object') for (const k in o) { const q = hole((o as Record<string, unknown>)[k], `${at}.${k}`); if (q) return q; } return ''; }
const line = (name: string, heroes: HeroId[], wrong: string, end: string, t0: number): void => { if (wrong) bad++; console.log(`${wrong ? 'FAIL' : 'ok  '} ${name.padEnd(20)} ${heroes.join('+').padEnd(26)} ${end}   ${((performance.now() - t0) / 1000).toFixed(0)} s${wrong ? `\n     ${wrong}` : ''}`); };

for (const id in files.islands) for (const n of teams) {
  const def = completeGates(((await import(pathToFileURL(files.islands[id]).href)) as { def: LevelDef }).def), heroes = crew(n), t0 = performance.now(), mode = opt('mode', 'campaign') as 'campaign' | 'endless', most = Number(opt('waves', '20'));
  const sim = new Sim({ levelId: def.id, mode, difficulty: opt('diff', 'proper') as Difficulty, seed: seed * 7 + n, mutators: [], players: heroes.map((hero, i) => player({ playerId: `p${i}`, name: `P${i}`, hero, color: i, craft: '1'.repeat(24) })) }, def), s = sim.state, bots = heroes.map((_, i) => new Bot(def, i, COMPETENT, seed + i)), seen: Record<string, number> = {};
  let wrong = '', since = 0, was = '', longest = 0, cost = 0;
  while (!wrong && s.phase !== 'victory' && s.phase !== 'defeat' && !(mode === 'endless' && s.wave > most)) {
    const key = `${s.phase} ${s.wave}`; if (key !== was) { if (was.startsWith('wave')) longest = Math.max(longest, s.time - since); was = key; since = s.time; }
    const cmds = bots.flatMap((b, slot) => b.think(s).map((cmd) => ({ slot, cmd }))); let ev: SimEvent[] = []; const c0 = performance.now(); try { ev = sim.step(bots.map((b) => b.input), cmds); } catch (e) { wrong = `threw at ${s.time.toFixed(1)} s: ${(e as Error).stack?.split('\n').slice(0, 4).join(' | ')}`; } cost += performance.now() - c0; for (const e of ev) seen[e.e] = (seen[e.e] ?? 0) + 1;
    if (s.tick % 30 === 0) wrong ||= hole(s); const age = (s.tick * TICK) - since; if (!wrong && !s.draft && age > (s.phase === 'wave' ? LONG.wave : LONG.calm)) wrong = `${key} has been going on for ${age.toFixed(0)} s: ${s.enemies.slice(0, 6).map((e) => `${e.type} ${e.act || '-'} s ${e.s.toFixed(1)} hp ${e.hp.toFixed(0)} flags ${e.flags}`).join(', ')}`;
  }
  line(`${id} ${mode === 'endless' ? 'endless ' : ''}x${n}`, heroes, wrong, `${s.phase} in wave ${s.wave} of ${s.waves}, ${(s.time / 60).toFixed(1)} min, longest wave ${longest.toFixed(0)} s, Hearth ${s.lampHp.toFixed(0)}, level ${s.level}, ${s.stats.kills} felled, towers ${s.towers.map((t) => `${t.type}${t.level}${t.branch}`).join(' ')}, cast ${seen.cast ?? 0}, woke ${seen.wake ?? 0}, cards ${s.heroes.map((h) => h.charms.length).join('/')}, ${(cost / s.tick).toFixed(2)} ms a step`, t0);
}
for (const id in files.nights) for (const n of teams) {
  const stage = ((await import(pathToFileURL(files.nights[id]).href)) as { stage: StageDef }).stage, heroes = crew(n), t0 = performance.now(), night = Number(opt('night', '3')), sim = new SwarmSim({ game: 'swarm', stage: id as StageId, night, mode: 'night', seed: seed * 7 + n, vows: [], players: heroes.map((hero, i) => ({ playerId: `b${i}`, name: `B${i}`, hero, color: i, kit: fullKit() })) }, stage), s = sim.state;
  const bots = heroes.map((_, i) => swarmBot(i, seed * 31 + i, 'good')), input: MoveInput[] = heroes.map(() => ({ mx: 0, mz: 0 })); let wrong = '', ev: readonly SwarmEvent[] = [], steps = 0, cost = 0, casts = 0; const last = s.dawn + 300; sim.cheat(0, 'god');
  while (!wrong && s.phase !== 'victory' && s.phase !== 'defeat') {
    const cmds = []; for (const b of bots) { b.hear?.(ev); const t = b.think(s, stage); input[b.slot] = t.move; for (const c of t.commands) { cmds.push({ slot: b.slot, c }); if (c.t === 'cast') casts++; } } const c0 = performance.now(); try { ev = sim.step(input, cmds); } catch (e) { wrong = `threw at ${s.time.toFixed(1)} s: ${(e as Error).stack?.split('\n').slice(0, 4).join(' | ')}`; } cost += performance.now() - c0; steps++;
    if (steps % 30 === 0) wrong ||= hole(s); if (!wrong && (s.time > last || steps > 120000)) wrong = `no end after ${s.time.toFixed(0)} s of night and ${steps} steps, ${s.phase}`;
  }
  line(`night ${night} ${id} x${n}`, heroes, wrong, `${s.phase} at ${(s.time / 60).toFixed(1)} min, level ${s.level}, ${s.kills} felled, cast ${casts}, ${(cost / steps).toFixed(2)} ms a step`, t0);
}
console.log(bad ? `${bad} wrong` : 'all of them hold'); process.exitCode = bad ? 1 : 0;
