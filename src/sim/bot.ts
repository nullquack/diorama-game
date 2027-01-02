/**
 * A stand-in player: how it fights, what it builds and what it learns are in sim/bot. Reads only `state` and `def`, answers with ordinary input and commands, so it plays by the same rules as everyone else.
 * Used by tools/balance.ts, by the fuzz tests, and available for attract mode or an empty chair in co-op.
 */
import { Rng } from '@/core/rng';
import type { LevelDef } from '@/levels/types';
import { spend, type Job } from './bot/build';
import { act, ease, look, post, stand, watch } from './bot/fight';
import { cards, points } from './bot/grow';
import { navOf, type Nav } from './nav';
import { Path } from './path';
import { HF, type Command, type GameState, type MoveInput, type TowerId } from './types';

export interface BotSkill {
  /** seconds between decisions */ react: number;
  /** 0..1 how well money is spent */ build: number;
  /** 0..1 use of dash and distance */ dodge: number;
  /** odds per decision of using a ready ability */ cast: number;
  /** calls waves early when things look fine */ early: boolean;
  /** uses mechanisms */ mech: boolean;
  /** builds one tower next to where it stands, and that is all it ever does */ idle?: boolean;
  /** how it aims: 0 lets the weapon choose, 2 picks out, 3 glances (bot/fight.ts has what holds without it) */ aim?: 0 | 2 | 3; /** error of the aim, radians */ err?: number; /** error of the spot, u */ spot?: number;
}
export const COMPETENT: BotSkill = { react: 0.2, build: 1, dodge: 0.9, cast: 0.5, early: true, mech: true };
export const MEDIOCRE: BotSkill = { react: 0.6, build: 0.45, dodge: 0.35, cast: 0.07, early: false, mech: false };

/** Presses as little as possible: what the rules must not let through. */
export const PASSIVE: BotSkill = { react: 1, build: 0, dodge: 0, cast: 0, early: false, mech: false, idle: true };

export class Bot {
  input: MoveInput = { mx: 0, mz: 0, pour: false, focus: 0 };
  /** restrict or bias what it builds (balance experiments) */
  bias: Partial<Record<TowerId, number>> = {}; /** exactly one of these, early */ single: TowerId | '' = '';
  /** the same for the Lamp's steps, 0 = never */ lampBias = 1;
  /** never picks these (experiments) */ avoid: readonly string[] = []; /** builds on these plots only */ only: ReadonlySet<number> | null = null;
  // what sim/bot reads and keeps here
  readonly paths: Path[]; readonly nav: Nav; readonly r: Rng; job: Job | null = null; jobT = 0; /** how much road each plot overlooks */ readonly cover: number[]; mind: { x: number; z: number } | null = null; lane = 0;
  /** how far they got in the last wave and in this one, 0..1, and which wave that is */ far = 0; farNow = 0; farW = 0; /** the cards it is reading, and until when */ draftAt = -1; readT = 0; private t = 0;
  constructor(readonly def: LevelDef, readonly slot: number, readonly skill: BotSkill, seed = 1, nav?: Nav) {
    this.paths = def.paths.map((p, i) => new Path(p.pts, p.width, i)); this.nav = nav ?? navOf(def); this.r = new Rng(seed * 7919 + slot * 31);
    this.cover = def.plots.map((p) => { let n = 0; for (const q of this.paths) for (let s = 6; s < q.length - 2; s += 1) { const c = q.at(s); if ((c.x - p.x) ** 2 + (c.z - p.z) ** 2 < 81) n += 1; } return (n / this.paths.length) * (p.bonus ? 1.25 : 1); });
  }
  think(s: GameState): Command[] {
    const h = s.heroes[this.slot], out: Command[] = []; if (!h || h.state !== 'alive' || s.phase === 'victory' || s.phase === 'defeat') { this.input = { mx: 0, mz: 0, pour: false, focus: 0 }; if (h && s.draft) cards(this, s, out); return out; }
    this.t -= 1 / 30; if (this.t > 0) { this.steer(s); return out; } this.t = this.skill.react * this.r.range(0.8, 1.2); const K = this.skill;
    if (s.draft) cards(this, s, out); points(this, s, out); if (K.idle) { this.idle(s, out); return out; }
    watch(this, s); const L = look(this, s), wave = s.phase === 'wave', chewed = wave && s.enemies.some((e) => e.act === 'chew'); this.input.focus = 0; let { goal, pour } = spend(this, s, L, chewed, out);
    if (pour && this.input.pour && !(h.flags & HF.POURING) && s.gold > 0) { pour = false; this.job = null; }   // finished: let go of the button
    if (wave && !goal && !pour) goal = stand(this, s, L, chewed, out);
    if (!wave && !goal && !pour) goal = post(this, s);
    if (wave) goal = act(this, s, L, goal, out);
    if (!wave && !s.draft && K.early && s.buildT > 1 && s.towers.length > 0 && s.gold < 60 && ease(this, s)) out.push({ t: 'ready', on: true }); else if (!wave && s.buildT < 0) out.push({ t: 'ready', on: true });
    if (wave && s.canCall && K.early && !s.draft && !s.bossId && !pour && s.gold < 60 && ease(this, s)) out.push({ t: 'ready', on: true });
    this.mind = goal; this.input.pour = pour; this.steer(s); return out;
  }
  /** One watchtower at the plot nearest to the start, then a long look at the scenery. */
  private idle(s: GameState, out: Command[]): void {
    const h = s.heroes[this.slot]; this.mind = null; this.input = { mx: 0, mz: 0, pour: false, focus: 0 }; if (s.phase === 'build' && s.buildT < 0) out.push({ t: 'ready', on: true }); if (s.towers.length) return; let b = 0, bd = 1e9; this.def.plots.forEach((p, i) => { const d = (p.x - this.def.spawn.x) ** 2 + (p.z - this.def.spawn.z) ** 2; if (p.kind === 'std' && d < bd) { bd = d; b = i; } });
    if (h.nearPlot === b) { if (s.plots[b].want !== 'watch') out.push({ t: 'select', plot: b, tower: 'watch' }); this.input.pour = true; } else { this.mind = this.def.plots[b]; this.steer(s); }
  }
  /** Wedged somewhere? Step aside for a moment. */
  private stuck = 0; private aside = 0; private sx = 0; private sz = 0;
  private steer(s: GameState): void { const h = s.heroes[this.slot], g = this.mind; if (!g || this.input.pour) { this.input.mx = this.input.mz = 0; return; } const d = this.nav.dir(h.x, h.z, g.x, g.z); if (d.d < 0.7) { this.input.mx = this.input.mz = 0; return; } if (this.aside > 0) { this.aside--; this.input.mx = Math.cos(this.lane + s.tick * 0.002 + this.stuck); this.input.mz = Math.sin(this.lane + s.tick * 0.002 + this.stuck); return; } if (Math.hypot(h.x - this.sx, h.z - this.sz) > 0.4) { this.sx = h.x; this.sz = h.z; this.stuck = 0; } else if (++this.stuck > 25) { this.aside = 12; this.stuck = this.r.range(0, 6); this.sx = h.x + 9; }
    this.input.mx = d.x; this.input.mz = d.z; }
}
