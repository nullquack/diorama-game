/** What the Aimer has to know about the Night Horde. Its counterpart for the towers is game/aim-guard.ts. */
import { FIGURES } from './content/figures';
import { abilityOf } from '@/content/heroes';
import type { AimerWorld, AimHero } from '@/game/aimer';
import type { Aim, Ground } from '@/sim/landing';
import { emptyArm, armStats } from './sim/stats';
import { Grid } from './sim/grid';
import { NIGHT_RANK, aimFoes, groundOf, leftBehind, nightAuto, nightLanding, nightShape } from './sim/lands';
import type { StageDef } from './stages/types';
import type { SwarmHero, SwarmSession } from './types';

export interface NightAim {
  /** may be exchanged while the night goes on, so it is asked for every time */ session(): SwarmSession; stage: StageDef;
  /** the point under the mouse, and the line of sight through it at a height of the world */ point(): Aim | null; ray(y: number): Aim | null;
  /** page, cards, the end of the night */ blocked(): boolean;
}
/** An arena as the landing code wants it: the same walls the rules walk into. */
export const groundOfStage = (stage: StageDef): Ground => groundOf(new Grid(stage));
/** how far somebody's own weapon gets where it has no number of its own for that */ const SEEKS = 12; const arm = emptyArm();
export function ownReach(h: SwarmHero): number { const o = h.weapons.find((w) => w.id === FIGURES[h.hero].weapon); if (!o) return 0; armStats(arm, o, h.stats); return arm.v.reach ?? (o.id === 'quill' ? SEEKS : arm.area); }
/** What a guest's session says besides: seconds until the host hears of it, seconds its monsters are behind that, and the place it has stepped away from just now. */
interface Ahead { early?: number; lag?: number; stood?: Aim | null }

export function nightWorld(o: NightAim): AimerWorld {
  const ground = groundOfStage(o.stage), who: AimHero = { hero: 'linnea', x: 0, z: 0, aim: 0, petX: 0, petZ: 0, again: 0, againT: 0, againX: 0, againZ: 0 }, me = (): SwarmHero | null => { const s = o.session(), h = s.state.heroes[s.slot]; return h && h.state === 'alive' ? h : null; };
  /** the moment at which a word spoken now is heard */ const then = (): number => { const s = o.session(); return s.state.time + ((s as Ahead).early ?? 0); };
  /** where the second press goes: to the hammer on the ground, to the copy */
  const goal = (h: SwarmHero): Aim | null => { const s = o.session().state; if (h.hero === 'tora') return s.shots.find((q) => q.owner === h.id && q.kind === 'sledge' && q.speed === 0) ?? null; return (o.session() as Ahead).stood ?? leftBehind(s, h); };
  const left = (h: SwarmHero): number => Math.max(0, h.aAt - then());
  return {
    hero: () => { const h = me(); if (!h) return null; who.hero = h.hero; who.x = who.petX = h.x; who.z = who.petZ = h.z; who.aim = h.aim; const t = h.againAt - then(), g = t > 0 ? goal(h) : null; who.again = t > 0 ? 1 : 0; who.againT = Math.max(0, t); who.againX = g?.x ?? h.x; who.againZ = g?.z ?? h.z; return who; },
    left: (k) => { const h = me(); return !h ? 99 : k === 'r' ? (h.ult >= 1 && h.ultT <= 0 ? 0 : 99) : k === 'a' ? left(h) : 99; },
    ready: (k) => { const h = me(); return !h ? 0 : k === 'r' ? Math.min(1, h.ult) : k === 'a' ? (h.aMax > 0 ? Math.max(0, 1 - left(h) / h.aMax) : 1) : 0; },
    rank: (k) => (k === 'a' || k === 'r' ? NIGHT_RANK : 0), form: () => 0, range: () => { const h = me(); return h ? ownReach(h) : 0; },
    // drawn with the numbers of the night, by the rules that will land it
    shape: (k) => nightShape(abilityOf(me()?.hero ?? who.hero, k).id), land: (k, at, mark) => nightLanding(ground, me() ?? who, k as 'a' | 'r', at, mark), auto: (k, foes) => { const h = me(); return h ? nightAuto(ground, h, foes, k as 'a' | 'r') : { x: who.x, z: who.z, id: 0 }; },
    foes: (sec) => { const s = o.session().state, h = s.heroes[o.session().slot]; return h ? aimFoes(s.foes, s.heroes, s.time, sec, h) : []; }, towers: () => [],
    friends: () => { const s = o.session(); return s.state.heroes.filter((h) => h.id !== s.slot && h.state === 'alive').map((h) => ({ slot: h.id, x: h.x, z: h.z })); },
    ground, aimPoint: o.point, rayAt: o.ray, blocked: o.blocked,
    send: (c) => { if (c.slot === 'a' || c.slot === 'r') o.session().send({ t: 'cast', slot: c.slot, x: c.x, z: c.z, ...(c.id !== undefined && c.id > 0 ? { id: c.id } : {}) }); },
    get lag() { return (o.session() as Ahead).lag ?? 0; },
  };
}
