/**
 * The hand of a player: keys, mouse, stick and thumb become a direction for the weapon and a place for an ability. One for both games; what a game knows comes in through `AimerWorld` (aim-guard.ts, swarm/aim-night.ts).
 * No DOM, no three.js: tests drive it with a made-up input.
 *
 * Hold an ability and it shows where it lands, let go and it goes there; a quick tap is the same thing in a hurry. What the picture shows is worked out by the functions the rules use (sim/landing.ts, sim/aim.ts), and what is sent is what was shown.
 * A press that comes to nothing always says why: `AimMore.no`.
 *
 * It lays two layers on the stack of the input by itself: one at the bottom, under HUD, ring and cards, which starts things, and one on top of everything, only while something is being aimed. So make it before the HUD.
 */
import { HEROES, abilityOf } from '@/content/heroes';
import { shapeOf, type ShapeSpec } from '@/content/shapes';
import type { Action, By, DeviceKind, InputManager } from '@/core/input';
import { assist, autoAim, coneOf, settle, type AimFoe, type AimFriend, type AimTower } from '@/sim/aim';
import { again, chosen, hits, landing, landing2, standOf, turned, type Aim, type Ground, type Landing, type Mark, type Stand } from '@/sim/landing';
import { SLOTS, TICK, type AbilitySlot, type Command, type Form, type Hero, type MoveInput } from '@/sim/types';
import type { Settings } from '@/ui/store';

export type Device = DeviceKind;
/** What the player has chosen about it. */
export type AimSettings = Pick<Settings, 'autoAttack' | 'castMode' | 'assist' | 'camLean' | 'touchSwap'>;
/** The Warden who aims, in the words both games have for one. again: 1 + the slot of a second press that is open, 0 = none; againT: seconds left; againX, againZ: where it goes */
export type AimHero = Stand & { again: number; againT: number; againX: number; againZ: number };
/** Without x, z the game chooses the place. id: a monster or a tower, -1 - slot = a friend */
export type Cast = Omit<Extract<Command, { t: 'cast' }>, 't'>;
/** What the hand does, one frame long: goes into the MoveInput as it is. */
export type Handed = Required<Pick<MoveInput, 'aim' | 'dist' | 'atk' | 'hold' | 'focus'>>;
/** Why nothing came of a press. locked: not learnt yet. cooldown: not ready. target: nobody there */
export type Refusal = 'locked' | 'cooldown' | 'target';

/** All the Aimer knows of the game it is in. Everything is asked for anew each frame: session, Warden and camera may change while a run goes on. */
export interface AimerWorld {
  /** null = nobody to aim for: gone, carried off, lying down */ hero(): AimHero | null;
  /** seconds until this one can go off, 0 = now. The great one has no seconds: 0 when it is charged, else 99 */ left(slot: AbilitySlot): number;
  /** the same as a share, 0..1, 1 = now: what the ring fills to */ ready(slot: AbilitySlot): number;
  /** 0 = not taken */ rank(slot: AbilitySlot): number; form(slot: AbilitySlot): Form;
  /** how far the weapon reaches, units */ range(): number;
  /** monsters, each where it will be so many seconds from now, on this screen */ foes(sec: number): readonly AimFoe[];
  towers(): readonly AimTower[]; /** the other Wardens who are up */ friends(): readonly AimFriend[];
  readonly ground: Ground;
  /** A game with numbers of its own (the night): the shape of an ability as its rules have it, where those rules let it land, and the place they choose when nobody points. All three or none. Missing = the rows of the day. What is drawn must be what they do */
  shape?(slot: AbilitySlot): ShapeSpec; land?(slot: AbilitySlot, at: Aim, mark: Mark | null): Landing; auto?(slot: AbilitySlot, foes: readonly AimFoe[]): Aim & { id: number };
  /** the point under the mouse, on the ground or, beside the island, on the plane the Warden stands on; null = there is no mouse */ aimPoint(): Aim | null;
  /** where the line of sight through the mouse is at this height of the world: assist() asks with the middle of each body. null = it never gets there */ rayAt(y: number): Aim | null;
  send(c: Cast): void;
  /** cards on the table, a page, a photo, the ring round a site, the run is over: nothing may be aimed */ blocked(): boolean;
  /** seconds this screen is behind, and a word needs to arrive: 0 for the host and alone */ readonly lag: number;
  /** Whose is a click on the ground? world: a site or a gadget takes it, no attack comes of it. late: it may still become a walk, it is an attack only once it has been held a moment. Missing = always an attack */ press?(): 'attack' | 'world' | 'late';
  /** the weapon: when it last went off, on any clock, and seconds between two. Missing: a short click is one of .35 s */ weapon?(): { last: number; period: number };
}
/** What the Aimer cannot do by itself. Filled once by whoever owns store and sound (game/game.ts), for both games. */
export interface AimerHooks {
  sound?(id: 'ab_aim' | 'ab_drop' | 'ab_wait' | 'auto_on' | 'auto_off'): void;
  /** nothing came of it */ refused?(slot: AbilitySlot, why: Refusal): void;
  /** the weapon fires by itself from now on, or no longer, on this device. The setting has been changed already; here it is saved and said */ auto?(on: boolean, device: Device): void;
  /** is there anything to turn on and off? Missing = yes */ mayAuto?(): boolean;
}
export const HOOKS: AimerHooks = {};

/** What is being aimed, for whoever draws it (view/aim.ts, brackets, cursor, tiles). Everybody reads it from the board, view/boards.ts. */
export interface AimUi {
  /** 0 = nothing, else 1 + the place in SLOTS */ slot: 0 | 1 | 2 | 3 | 4;
  l: Landing | null; spec: ShapeSpec | null;
  /** ok: let go and it goes off. wait: it has been let go a breath too early and goes off by itself. none: nobody there, or not ready (then `ready` < 1). drop: letting go puts it away */ state: 'ok' | 'wait' | 'none' | 'drop';
  ready: number /* 0..1 */; inside: number[] /* ids */; n: number; /** the monster the assist has chosen, 0 = none */ lock: number;
  /** the hand */ x: number; z: number; device: Device;
  /** the rest of it. Always the same object, so whoever has copied the board still sees it change. Missing only while nobody has ever aimed */ more?: AimMore;
}
export interface AimMore {
  /** seconds since the key went down */ t: number;
  /** among `inside`: those it is meant for, in gold. What it only brushes is white */ gold: number[];
  /** who is in the second shape (`spec.also`) alone: brackets, thin. Counted in `n` */ also: number[];
  /** what a second press would do, while there is one: lies on the ground without anything being held */ again: { slot: 0 | 1 | 2 | 3 | 4; l: Landing | null; spec: ShapeSpec | null; inside: number[] };
  /** it has just gone off without having been shown: once, in a flash. t counts down from FLASH to 0 */ flash: { slot: 0 | 1 | 2 | 3 | 4; l: Landing | null; spec: ShapeSpec | null; t: number };
  /** what the weapon does (MoveInput.atk), where it points, and how far its line goes on the ground: 0 = none is drawn (mouse) */ atk: number; aim: number; line: number;
  /** the chosen one (`lock`) holds a shield and would catch it: no lock, a closed bar */ shield: boolean;
  /** the last press that came to nothing; n counts them */ no: { n: number; slot: AbilitySlot; why: Refusal };
}

/** seconds: the preview is not there before this, so that a tap stays clean (view/aim.ts fades it in) */ export const SHOW = 0.09;
/** seconds the flash of a cast nobody has seen coming stays */ export const FLASH = 0.25;
/** An ability let go this much too early goes off by itself; longer than WAIT nobody waits. The great one counts in charge. */
const EARLY = 0.3, EARLY_R = 0.985, WAIT = 0.45;
/** The pointer back at the own feet puts it away, once it has been further off than that. */
const FEET = 0.8, OUT = 1.25;
/** The same with a finger on a tile, rem: it takes the aim over, it has been away, it is back; and how far it is pulled for the whole reach. */
const PULL = 0.75, GONE = 1.25, BACK = 1, FULL = 4.5;
/** A thumb on the attack stick points from here on. */
const THUMB = 0.14;
/** seconds the last direction of a stick is kept */ const KEEP = 1;
/** seconds of the smoothing of a stick */ const SMOOTH = 0.035;
/** A short click is a shot: so many seconds at least, and no longer than that if the weapon is not ready. */
const SHORT = 3 * TICK, LONGEST = 0.35;
/** With the right button down a left one puts away what is being aimed, unless one is fighting: it has been up this long. And so long a press must last to be an attack after all. */
const RESTED = 0.6, LATE = 0.2;
/** the farthest the line can carry, units */ const FAR = 31.75;
/** a shield catches what comes from within this of where it faces */ const DOOR = (70 * Math.PI) / 180;
/** how often the place the game chooses is chosen anew, seconds */ const THINK = 0.15;
const blank = (): Landing => ({ shape: 'self', x0: 0, z0: 0, x: 0, z: 0, dir: 0, len: 0, r: 0, ang: 0, end: 0, over: 0, pd: 0, pl: 0, path: -1, id: 0, n: 1, row: [] });
const copy = (a: Landing, b: Landing): void => { const row = b.row; Object.assign(b, a); b.row = row; row.length = 0; for (const v of a.row) row.push(v); };
const num = (s: AbilitySlot): 1 | 2 | 3 | 4 => (1 + SLOTS.indexOf(s)) as 1 | 2 | 3 | 4;
const nobody = (): Aim | null => null;
const MOUSE2 = 'Mouse2', KEY: By = { real: true, source: 'kbm', code: '' };
/** On the line a place is 1/64 of a unit: what was shown is what is sent, and what is sent is what arrives. */
const fine = (v: number): number => Math.round(v * 64) / 64;

export class Aimer {
  private readonly more: AimMore = { t: 0, gold: [], also: [], again: { slot: 0, l: null, spec: null, inside: [] }, flash: { slot: 0, l: null, spec: null, t: 0 }, atk: 0, aim: 0, line: 0, shield: false, no: { n: 0, slot: 'a', why: 'locked' } };
  readonly ui: AimUi = { slot: 0, l: null, spec: null, state: 'none', ready: 1, inside: [], n: 0, lock: 0, x: 0, z: 0, device: 'kbm', more: this.more };
  private readonly out: Handed = { aim: 0, dist: 0, atk: 0, hold: 0, focus: 0 };
  private readonly l = blank(); private readonly l2 = blank(); private readonly la = blank(); private readonly lf = blank(); private readonly who = {} as Hero;
  /** the ability in the hand; `go`: it has been let go in this frame; `wait`: seconds it still waits to be ready, 0 = it is held */
  private slot: AbilitySlot | null = null; private by: By = KEY; private go = false; private wait = 0; private away = false; private taken = false; private heard = 0;
  /** the place the game chooses while nobody points: kept for a moment, so that it does not flicker between two */ private readonly free = { x: 0, z: 0, id: 0, t: 0 };
  /** the stick while an ability is held: where it points from the Warden, how far (0..1), and what it was a frame ago */ private readonly stick = { on: false, a: 0, m: 0, was: 0 };
  /** the weapon: pressed; seconds since; `tail`: let go, but the click is not over; `late`: an attack only once it has been held; `last`: when it went off before the press; `up`: seconds since it was let go */
  private readonly gun = { on: false, t: 0, tail: false, late: false, mine: false, /** this press belongs to a site or a gadget */ none: false, /** the thumb pushes */ thumb: false, last: 0, up: 9 };
  /** the direction of the hand, how long ago it was given, and how far it points */ private aim = NaN; private idle = 9; private dist = 0;
  private off: (() => void)[] = []; private top: (() => void) | null = null;

  constructor(private input: InputManager, private world: AimerWorld, protected readonly settings: () => AimSettings, private readonly hooks: AimerHooks = HOOKS) { this.off.push(input.push((s, a, down, rep, by) => s === 0 && this.low(a, down, rep, by))); }
  /** The run is over: take the two layers off the input again. */
  dispose(): void { this.cancel('over'); for (const f of this.off) f(); this.off = []; }

  /** Somebody above has had the key first and hands it on (HUD, the night's own keys). True = it was one of an ability or of the weapon. What is let go is heard from the input itself. */
  action(a: Action, down: boolean, rep = false): boolean { if (!down || rep) return this.slotOf(a) !== null || a === 'attack' || a === 'auto'; return this.press(a, this.input.now ?? KEY); }
  private slotOf(a: Action): AbilitySlot | null { return a === 'a' || a === 'b' || a === 'c' || a === 'r' ? a : a === 'q' ? 'b' : null; }

  // ---- keys --------------------------------------------------------------------------------------------------------
  private low(a: Action, down: boolean, rep: boolean, by: By): boolean { if (!down) { this.release(a, by ?? KEY); return false; } return !rep && this.press(a, by ?? KEY); }
  /** On top of everything while something is being aimed. */
  private high(a: Action, down: boolean, rep: boolean, by: By): boolean {
    if (!this.slot) return false; if (!down) { this.release(a, by); return false; } if (rep) return false;
    if (a === 'cancel') { this.drop(); return true; }
    if (by.code === MOUSE2 && this.by.code !== MOUSE2 && this.wait <= 0 && !this.go) { this.drop(); return true; }   // the right button puts it away, whatever lies on it
    if (a === 'dash') { if (!this.go && this.wait <= 0) this.drop(); return false; }   // and he dashes
    if (a === 'attack' && by.code === 'Mouse0' && this.by.code === MOUSE2 && this.wait <= 0 && !this.gun.on && this.gun.up >= RESTED) { this.drop(); this.gun.mine = true; this.gun.late = true; this.gun.t = 0; return true; }
    return false;
  }
  private press(a: Action, by: By): boolean {
    const W = this.world, slot = this.slotOf(a);
    if (a === 'auto') { if (!W.hero() || W.blocked() || this.hooks.mayAuto?.() === false) return false; const S = this.settings().autoAttack, d = this.input.device(0), on = !S[d]; S[d] = on; this.hooks.sound?.(on ? 'auto_on' : 'auto_off'); this.hooks.auto?.(on, d); return true; }
    if (a === 'attack') {
      if (!W.hero() || W.blocked()) return false; const g = this.gun, what = by.code.startsWith('Mouse') ? W.press?.() ?? 'attack' : 'attack'; g.none = what === 'world'; if (g.none) return true;
      g.mine = true; g.late = what === 'late'; g.t = 0; if (!g.late) this.fire(); return true;
    }
    if (!slot) return false; const h = W.hero(); if (!h || W.blocked()) return false; if (this.heard === this.input.word && this.slot === slot) return true;   // told twice of the same press
    if (W.rank(slot) <= 0) { this.refuse(slot, 'locked'); return true; }
    if (h.again === num(slot)) { const p = this.hand(h, slot, 0); W.send({ slot, x: fine(p.x), z: fine(p.z) }); return true; }   // a second press goes off at once
    if (this.slot && this.go) this.ability(h, this.slot, 0, false);   // let go and the next one pressed in the same frame: first the one, then the other
    if (this.slot && this.wait > 0 && this.slot !== slot) { const k = this.slot; this.rest(); this.refuse(k, 'cooldown'); }
    const n = this.input.device(0) !== 'touch' && this.settings().castMode === 'now'; this.slot = slot; this.by = by; this.go = n; this.wait = 0; this.away = this.taken = false; this.heard = this.input.word; this.stick.on = false; this.stick.m = this.stick.was = 0; this.free.t = 0; this.more.t = 0;
    this.top?.(); this.top = this.input.push((s, b, down, rep, w) => s === 0 && this.high(b, down, rep, w ?? KEY)); return true;
  }
  private release(a: Action, by: By): void {
    const g = this.gun; if (a === 'attack') { g.none = false; if (g.mine) { if (g.on) { g.on = false; g.tail = by.real && g.t < LONGEST; } g.mine = g.late = false; g.up = 0; } return; }
    if (!this.slot || this.slotOf(a) !== this.slot || this.wait > 0 || this.go) return; if (!by.real) this.cancel('lost'); else this.go = true;
  }
  private fire(): void { const g = this.gun; g.on = true; g.tail = g.late = false; g.t = 0; g.last = this.world.weapon?.().last ?? 0; }
  private refuse(slot: AbilitySlot, why: Refusal): void { const no = this.more.no; no.n++; no.slot = slot; no.why = why; this.hooks.refused?.(slot, why); }
  /** The player has thought better of it. */
  private drop(): void { if (!this.slot) return; this.hooks.sound?.('ab_drop'); this.rest(); }
  /** Nothing is in the hand any more. */
  private rest(): void { const u = this.ui, M = this.more; this.slot = null; this.go = false; this.wait = 0; this.top?.(); this.top = null; u.slot = 0; u.l = u.spec = null; u.state = 'none'; u.inside.length = M.gold.length = M.also.length = 0; u.n = 0; u.ready = 1; M.t = 0; }
  /** A page, a photo, the end of the run, another session: whatever is being aimed is put away, nothing is spent. */
  cancel(_why: string): void {
    this.rest(); const g = this.gun, M = this.more; g.on = g.tail = g.late = g.mine = g.thumb = false; this.ui.lock = 0; M.again.slot = 0; M.again.l = M.again.spec = null; M.again.inside.length = 0; M.flash.slot = 0; M.flash.t = 0; M.flash.l = M.flash.spec = null; M.atk = M.line = 0; M.shield = false;
  }

  // ---- a frame ------------------------------------------------------------------------------------------------------
  /** Once a frame, before the input goes to the session. The same object every time. */
  frame(dt: number): Handed {
    const W = this.world, u = this.ui, o = this.out, M = this.more, g = this.gun, d = (u.device = this.input.device(0)), h = W.hero(), blocked = W.blocked(); M.flash.t = Math.max(0, M.flash.t - dt); if (!M.flash.t) { M.flash.slot = 0; M.flash.l = M.flash.spec = null; }
    if (!h) { if (this.slot || u.lock || M.again.slot) this.cancel('gone'); o.atk = o.hold = 0; o.focus = 0; g.up += dt; return o; }
    if (blocked) { if (this.slot) this.cancel('page'); g.on = g.tail = g.mine = g.late = false; }
    const auto = this.settings().autoAttack[d], T = this.input.thumb, thumb = d === 'touch' && T.on && !blocked, far = thumb && Math.hypot(T.x, T.y) > THUMB;
    if (far && !g.thumb) this.fire(); else if (!far && g.thumb) { g.on = false; g.tail = g.t < LONGEST; } g.thumb = far; this.trigger(dt, d, blocked); this.point(h, d, dt);
    const atk: Handed['atk'] = !g.on && !g.tail ? (auto || thumb ? 3 : 1) : d === 'touch' && g.mine ? 3 : 2;   // on glass a button that is no stick does not say where: the nearest
    // whom the weapon means, on the picture as it is
    const who = HEROES[h.hero], range = W.range(), foes = atk === 3 && d === 'kbm' || range <= 0 ? [] : W.foes(0), ray = d === 'kbm' ? W.rayAt.bind(W) : nobody, hand = d === 'kbm' ? 'mouse' : d;
    if (d !== 'kbm' && this.idle > KEEP) this.loose(h, foes, range);
    const aim = Number.isNaN(this.aim) ? h.aim : this.aim; u.lock = atk === 3 || !foes.length ? 0 : assist(foes, h, aim, ray, { cone: coneOf(this.settings().assist, hand, who.melee, !!who.tip), range, melee: who.melee, last: u.lock });
    const f = u.lock ? foes.find((q) => q.id === u.lock) : undefined; M.shield = !!f && !Number.isNaN(f.guard) && Math.abs(turned(Math.atan2(h.x - f.x, h.z - f.z) - f.guard)) < DOOR;
    o.aim = aim; o.dist = d === 'kbm' ? Math.min(FAR, this.dist) : f ? Math.min(FAR, Math.hypot(f.x - h.x, f.z - h.z)) : Math.min(FAR, range); o.atk = atk; o.focus = u.lock; o.hold = 0;
    this.second(h, blocked);
    if (this.slot) this.ability(h, this.slot, dt, far || d === 'pad' && this.input.hand(0).m > 0);
    M.atk = atk; M.aim = o.aim; M.line = d !== 'kbm' && (far || d === 'pad' && this.input.hand(0).m > 0) && !this.slot ? (f ? o.dist : range) : 0; if (!this.slot) { const p = this.at(h); u.x = p.x; u.z = p.z; } return o;
  }
  /** The button of the weapon: level, short click, and the presses that only become an attack when they last. */
  private trigger(dt: number, d: Device, blocked: boolean): void {
    const g = this.gun; g.t += dt; if (!g.mine) g.up += dt;
    if (g.mine && g.late && g.t >= LATE && !blocked) { this.fire(); return; }
    // somebody else has had the press (the ring closes at it), and it is still down: then it is an attack after all
    if (!g.mine && !g.none && !g.on && !blocked && d !== 'touch' && !this.slot && this.input.downFor('attack') >= LATE && this.world.press?.() !== 'world') { g.mine = true; this.fire(); return; }
    if (!g.tail) return; const w = this.world.weapon?.(), most = Math.min(LONGEST, w && w.period > 0 ? w.period * 0.8 : LONGEST); if (g.t - dt >= SHORT && (!w || w.last !== g.last || g.t >= most)) g.tail = false;
  }
  /** Where mouse, stick or thumb point from here: `aim`, `dist`, and how long ago they last did. */
  private point(h: AimHero, d: Device, dt: number): void {
    if (d === 'kbm') { const p = this.world.aimPoint(); if (!p) { this.idle = 9; if (Number.isNaN(this.aim)) this.aim = h.aim; this.dist = this.world.range(); return; } const dx = p.x - h.x, dz = p.z - h.z, l = Math.hypot(dx, dz); if (l > 0.2 || Number.isNaN(this.aim)) this.aim = l > 1e-3 ? Math.atan2(dx, dz) : h.aim; this.dist = l; this.idle = 0; return; }
    const q = this.input.hand(0), on = d === 'touch' ? this.input.thumb.on && q.m > THUMB : q.m > 0; if (!on) { this.idle += dt; return; }
    this.aim = this.idle > 0.1 || Number.isNaN(this.aim) ? q.a : turned(this.aim + turned(q.a - this.aim) * (1 - Math.exp(-dt / SMOOTH))); this.idle = 0;
  }
  /** A stick nobody touches: at the one it is after, else the nearest within reach, else the way one walks. */
  private loose(h: AimHero, foes: readonly AimFoe[], range: number): void {
    let b: AimFoe | null = null, bd = 1e9; for (const f of foes) { if (f.hidden) continue; const v = Math.hypot(f.x - h.x, f.z - h.z) - f.r - (f.id === this.ui.lock ? 1.5 : 0); if (v < bd && v <= range) { bd = v; b = f; } }
    this.aim = b ? Math.atan2(b.x - h.x, b.z - h.z) : this.input.heading ?? (Number.isNaN(this.aim) ? h.aim : this.aim);
  }
  /** The point of the hand, as far as the weapon is concerned. */
  private at(h: AimHero): Aim { const p = this.ui.device === 'kbm' ? this.world.aimPoint() : null; return p ?? { x: h.x + Math.sin(this.out.aim) * this.out.dist, z: h.z + Math.cos(this.out.aim) * this.out.dist }; }

  // ---- an ability ----------------------------------------------------------------------------------------------------
  /** The hero with rank and form of each, as autoAim() wants him, whichever game he is in. */
  private full(h: AimHero): Hero { const w = this.who, W = this.world; w.hero = h.hero; w.x = h.x; w.z = h.z; w.aim = h.aim; w.petX = h.petX; w.petZ = h.petZ; for (const s of SLOTS) { w[`${s}R`] = W.rank(s); w[`${s}F`] = W.form(s); } return w; }
  private spec(h: AimHero, slot: AbilitySlot): ShapeSpec { const W = this.world; return W.shape?.(slot) ?? shapeOf(abilityOf(h.hero, slot).id, W.form(slot), W.rank(slot)); }
  /** Where the hand points with this ability, in the world. Sets `away` as it goes. */
  private hand(h: AimHero, slot: AbilitySlot, dt: number): Aim {
    const W = this.world, d = this.input.device(0), S = this.spec(h, slot), from = standOf(S, h);
    if (d === 'kbm') { const p = W.aimPoint(); if (p) { const l = Math.hypot(p.x - h.x, p.z - h.z); if (l > OUT) this.away = true; return p; } }
    else if (d === 'touch') {
      const q = this.input.pull, l = Math.hypot(q.x, q.y); if (l > PULL && !this.taken) { this.taken = true; this.input.buzz(8); } if (l > GONE) this.away = true;
      if (this.taken) { if (l > 0.2) this.stick.a = this.input.turned(q.x, q.y); return this.out1(from, this.stick.a, S, Math.max(0, Math.min(1, (l - PULL) / FULL))); }
    } else {
      // it springs back when the thumb leaves it, through everything between: what moves that fast does not point
      const q = this.input.hand(0), T = this.stick, fast = dt > 0 && (q.m - T.was) / dt < -3; T.was = q.m; if (q.m > 0 && !fast) { T.on = true; T.a = q.a; T.m = q.m; } if (T.on) return this.out1(from, T.a, S, T.m);
    }
    const F = this.free; if (F.t <= 0) { const foes = W.foes(S.delay + W.lag), q = W.auto?.(slot, foes) ?? autoAim(foes, W.towers(), W.ground, this.full(h), slot); F.x = q.x; F.z = q.z; F.id = q.id; F.t = THINK; } else { F.t -= dt; const f = F.id > 0 ? W.foes(S.delay + W.lag).find((q) => q.id === F.id) : undefined; if (f) { F.x = f.x; F.z = f.z; } } return F;
  }
  /** So far out of its reach, in that direction. Never nothing at all, or a line would not know where to. */
  private out1(from: Aim, a: number, S: ShapeSpec, m: number): Aim { const r = Math.max(0.3, (S.reach || 6) * m); return { x: from.x + Math.sin(a) * r, z: from.z + Math.cos(a) * r }; }
  /** Whoever points at somebody in the air points at his body, and the ground one sees there lies far behind him: for what is meant for one of them alone, the hand is where he is. */
  private upon(at: Aim, S: ShapeSpec, foes: readonly AimFoe[]): Aim {
    if (this.ui.device !== 'kbm' || !(S.shape === 'unit' || S.shape === 'path' && S.snap || S.air && !S.ground)) return at; const W = this.world, a = W.rayAt(0), b = W.rayAt(1); if (!a || !b) return at;
    const bx = b.x - a.x, bz = b.z - a.z, n = bx * bx + bz * bz + 1; let who = 0, best = 1e9; for (const f of W.foes(0)) { if (f.hidden || (f.air ? !S.air : !S.ground) || S.snapAir && !f.air) continue; const wx = f.x - a.x - bx * f.y, wz = f.z - a.z - bz * f.y, k = wx * bx + wz * bz, v = Math.sqrt(Math.max(0, wx * wx + wz * wz - (k * k) / n)) - f.r; if (v < 0.25 && v < best) { best = v; who = f.id; } }
    return who ? foes.find((f) => f.id === who) ?? at : at;
  }
  private ability(h: AimHero, slot: AbilitySlot, dt: number, pushed: boolean): void {
    const W = this.world, u = this.ui, M = this.more, D = u.device, was = M.t; M.t += dt; if (this.wait > 0) { this.wait -= dt; if (this.wait <= 0) { this.rest(); this.refuse(slot, 'cooldown'); return; } } else if (was < SHOW && M.t >= SHOW && !this.go) this.hooks.sound?.('ab_aim');
    const rank = W.rank(slot), form = W.form(slot), S = this.spec(h, slot), from = standOf(S, h), foes = W.foes(S.delay + W.lag), at = this.upon(this.hand(h, slot, dt), S, foes);
    const mark: Mark | null = settle(S, from, at, foes, S.shape === 'tower' ? W.towers() : [], S.ally ? W.friends() : []), l = W.land ? this.own(W.land(slot, at, mark), S) : landing(W.ground, h, slot, form, rank, at, mark, this.l), one = S.shape === 'unit' || S.shape === 'tower';
    const left = W.left(slot), share = W.ready(slot), soon = left <= 0 || (slot === 'r' ? share >= EARLY_R : left <= EARLY), none = one && !mark;
    const was2 = u.state; u.slot = num(slot); u.l = l; u.spec = S; u.ready = left <= 0 ? 1 : Math.min(0.999, share); u.x = at.x; u.z = at.z; this.count(l, S, foes);
    const back = D === 'kbm' ? this.away && this.back(h) : D === 'touch' && this.away && Math.hypot(this.input.pull.x, this.input.pull.y) < BACK;
    u.state = this.wait > 0 ? 'wait' : back ? 'drop' : none || !soon ? 'none' : 'ok'; if (u.state === 'drop' && was2 !== 'drop' && D === 'touch') this.input.buzz(8);
    this.out.hold = this.wait > 0 ? 0 : num(slot); if (D !== 'kbm' && !pushed && Math.hypot(at.x - h.x, at.z - h.z) > 0.4) this.out.aim = Math.atan2(at.x - h.x, at.z - h.z);   // he looks where he is about to throw it
    if (!this.go && this.wait <= 0) return;
    if (this.go) {
      this.go = false; if (back) { this.drop(); return; } if (left > 0) { if (!soon) { this.rest(); this.refuse(slot, 'cooldown'); return; } this.wait = WAIT; u.state = 'wait'; this.out.hold = 0; this.hooks.sound?.('ab_wait'); return; }
    } else if (left > 0) return;
    if (none) { this.rest(); this.refuse(slot, 'target'); return; }
    const to: Aim = S.shape === 'path' ? l : mark ?? at, id = mark?.id ?? 0, F = M.flash; W.send({ slot, x: fine(to.x), z: fine(to.z), ...(id ? { id } : {}) });
    if (M.t < 0.15) { copy(l, this.lf); F.slot = num(slot); F.l = this.lf; F.spec = S; F.t = FLASH; } this.rest(); this.out.hold = 0;
  }
  private own(l: Landing, S: ShapeSpec): Landing { copy(l, this.l); this.l.shape = S.shape; /* a road by day is a line at night */ return this.l; }
  private back(h: AimHero): boolean { const p = this.world.aimPoint(); return !!p && Math.hypot(p.x - h.x, p.z - h.z) <= FEET; }
  /** Who is in it. */
  private count(l: Landing, S: ShapeSpec, foes: readonly AimFoe[]): void {
    const u = this.ui, M = this.more, { inside } = u, { gold, also } = M; inside.length = gold.length = also.length = 0; let list = foes.filter((f) => !f.hidden && hits(l, S, f.x, f.z, f.r, f.air, f.low, f.id, f.path));
    if (S.first !== undefined) { const firsts = chosen(l, S, list, (f) => f); for (const f of firsts) gold.push(f.id); list = foes.filter((f) => !f.hidden && (gold.includes(f.id) || S.first! > 0 && (f.air ? S.air : S.ground) && firsts.some((q) => (q.x - f.x) ** 2 + (q.z - f.z) ** 2 <= (S.first! + f.r) ** 2))); }
    else if (S.most) list = chosen(l, S, list, (f) => f); if ((S.shape === 'unit' || S.shape === 'path') && l.id > 0) { gold.push(l.id); if (!list.some((f) => f.id === l.id)) { const f = foes.find((q) => q.id === l.id); if (f) list.push(f); } }
    for (const f of list) inside.push(f.id); const A = S.also, b = A ? landing2(l, S, this.l2) : null; if (A && b) for (const f of foes) if (!f.hidden && !inside.includes(f.id) && hits(b, A, f.x, f.z, f.r, f.air, f.low, f.id, f.path)) also.push(f.id); u.n = inside.length + also.length;
  }
  /** What a second press would do lies on the ground by itself: home with the hammer, back to the copy, out of the saddle. */
  private second(h: AimHero, blocked: boolean): void {
    const A = this.more.again, W = this.world, slot = h.again > 0 ? SLOTS[h.again - 1] : null, id = slot && !blocked ? abilityOf(h.hero, slot).id : ''; A.inside.length = 0;
    if (!slot || id !== 'calledhome' && id !== 'shadowstep' && id !== 'ride') { A.slot = 0; A.l = A.spec = null; return; }
    const form = W.form(slot), rank = W.rank(slot), S = this.spec(h, slot), l = again(W.ground, h, slot, form, rank, null, this.la); A.slot = num(slot); A.l = l; A.spec = S; if (id === 'calledhome') for (const f of W.foes(S.delay + W.lag)) if (!f.hidden && hits(l, S, f.x, f.z, f.r, f.air, f.low, f.id, f.path)) A.inside.push(f.id);
  }
}
