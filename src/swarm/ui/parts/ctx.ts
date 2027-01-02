/** What every part of the interface over a night is given. The HUD keeps it up to date; parts only read. */
import type { Action, ActionHandler, InputManager } from '@/core/input';
import type { UI } from '@/ui';
import { capHtml } from '@/ui/hud/plate';
import type { StageDef } from '../../stages/types';
import type { SwarmCommand, SwarmHero, SwarmState } from '../../types';

export interface Ctx {
  ui: UI | null; root: HTMLElement; s: SwarmState; stage: StageDef; slot: number; input: InputManager | null; net: boolean;
  send(c: SwarmCommand): void; project(x: number, y: number, z: number): { x: number; y: number; on: boolean }; menu(what: 'pause' | 'resume' | 'leave' | 'invite'): void;
  /** the window, asked for once per change and not once per frame */ w: number; h: number;
}
/** down, and somebody is still on their feet to do something about it */
export const canBeHelped = (s: SwarmState, x: SwarmHero): boolean => x.state === 'down' && x.downT > 0 && s.phase !== 'defeat' && s.phase !== 'victory' && s.heroes.some((o) => o !== x && o.state === 'alive');
export const mine = (c: Ctx): SwarmHero | undefined => c.s.heroes[c.slot];
/** The ability and the hand on the weapon: their keys come with the four abilities of the day game. */
export const KEY_A = 'a' as string as Action, KEY_HAND = 'attack' as string as Action;
export const knows = (c: Ctx, a: Action): boolean => !c.input || a in c.input.binds.solo;
/** the cap of the key for an action; nothing for fingers. Without an InputManager (development) the usual letters. */
const PLAIN: Partial<Record<string, string>> = { a: 'Q', attack: 'LMB', dash: 'Space', r: 'R', interact: 'E', cancel: 'Esc', q: 'Q', sell: 'X' };
export const keyCap = (c: Ctx, a: Action): string => (c.input ? (knows(c, a) ? capHtml(c.input.glyph(0, a)) : '') : PLAIN[a] ? `<kbd class="key">${PLAIN[a]}</kbd>` : '');
export const numCap = (c: Ctx, n: number): string => (c.input ? c.input.number(0, n) : String(n));
export const isTouch = (c: Ctx): boolean => c.input?.device(0) === 'touch';

/** Keys for a layer over the night (cards, chest, stall). Later layers see them first. Without an InputManager the plain keyboard stands in. */
export function listen(c: Ctx, f: (a: Action, down: boolean, repeat: boolean) => boolean): () => void {
  if (c.input) { const h: ActionHandler = (slot, a, down, rep) => slot === 0 && f(a, down, rep); return c.input.push(h); }
  const map: Record<string, Action> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down', Enter: 'confirm', KeyE: 'interact', Escape: 'cancel', KeyR: 'r', KeyX: 'sell', KeyQ: 'q', Space: 'dash', Tab: 'next', ...Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`Digit${i + 1}`, `slot${i + 1}`])) };
  const on = (e: KeyboardEvent): void => { const a = map[e.code]; if (a && f(a, true, e.repeat)) { e.preventDefault(); e.stopImmediatePropagation(); } }; addEventListener('keydown', on, true); return () => removeEventListener('keydown', on, true);
}
/** write a transform only when it changed */
type T = HTMLElement & { __t?: string };
export function move(e: HTMLElement, v: string): void { if ((e as T).__t !== v) { (e as T).__t = v; e.style.transform = v; } }
