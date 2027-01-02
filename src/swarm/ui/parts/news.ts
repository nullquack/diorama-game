/** Words that come and go: announcements in the upper third, slips on the right, four hints for beginners, the picture when a weapon becomes something else, a second chance, and dawn. Nothing here covers the Warden. */
import { View, el, h, mmss, reducedMotion, replay, setClass, setHidden, setText, setVar, t } from '@/ui/dom';
import type { L } from '@/core/i18n';
import { ENEMIES } from '@/content';
import { heroPic, pestPic } from '@/ui/pictures';
import { button, keyEl, richText, uiBus } from '@/ui/widgets';
import { EVENTS } from '../../content/nights';
import { WEAPONS } from '../../content/weapons';
import { CAST_EL, ELEMENT_OF } from '../../content/elements';
import type { DropKind, EnemyId, SwarmEventId, SwarmHero, WeaponId } from '../../types';
import { passiveName, pestName, playerName, weaponName } from '../book';
import { dropIcon, eventIcon, passiveIcon, sign, weaponIcon } from '../icons';
import { N } from '../strings';
import { abilityClock } from '../abilities';
import { KEY_A, KEY_HAND, canBeHelped, isTouch, keyCap, knows, listen, mine, type Ctx } from './ctx';

interface Card { cls: string; icon: string; title: string; sub: string; dur: number; prio: number }
/** One thing is said at a time; the more important one goes first and may cut the other short. */
export class Announce extends View {
  private queue: Card[] = []; private now: { el: HTMLElement; t: number; prio: number } | null = null; covered = false;
  constructor() { super('n-ann'); this.root.setAttribute('role', 'status'); } protected build(): void { this.now = null; }
  say(c: Partial<Card> & { title: string }): void { const k: Card = { cls: '', icon: '', sub: '', dur: 2.6, prio: 1, ...c }; if (this.queue.some((x) => x.title === k.title)) return; this.queue.push(k); this.queue.sort((a, b) => b.prio - a.prio); if (this.queue.length > 3) this.queue.length = 3; if (this.now && k.prio > this.now.prio + 1 && this.now.t > 0.25) this.now.t = 0.25; }
  update(dt: number): void {
    if (this.covered) return; const n = this.now; if (n) { n.t -= dt; if (n.t < 0.2) setClass(n.el, 'out', true); if (n.t <= 0) { n.el.remove(); this.now = null; } return; } const c = this.queue.shift(); if (!c) return;
    const e = h('div.n-say', { class: c.cls }, h('i.bg'), h('i.tail'), c.icon ? h('span.n-si', { html: c.icon }) : null, h('div', null, h('b.disp', null, c.title), c.sub ? h('p', null, c.sub) : null)); this.root.append(e); this.now = { el: e, t: c.dur, prio: c.prio };
  }
  event(id: SwarmEventId): void { const E = EVENTS[id]; this.say({ cls: ['rain', 'calm'].includes(id) ? 'good' : 'warn', icon: eventIcon(id), title: t(E.name), sub: t(E.hint), dur: 2.4, prio: 2 }); }
  boss(type: EnemyId, last: boolean): void { const E = ENEMIES[type]; if (!E) return; uiBus.sound('stamp'); this.say({ cls: 'boss', icon: pestPic(type, false), title: t(E.name), sub: `${t(last ? N.boss.great : N.boss.minor)}`, dur: 3, prio: 4 }); }
  fallen(type: EnemyId): void { this.say({ cls: 'good', icon: sign('medal'), title: t(N.boss.down, { name: t(pestName(type)) }), dur: 2.2, prio: 3 }); }
}
export class Slips extends View {
  private l: { el: HTMLElement; t: number }[] = []; constructor() { super('slips'); } protected build(): void { this.l = []; }
  add(text: string, html = '', cls = '', secs = 3.4): void { const e = h('div.slip', { class: cls, role: 'status' }, html ? el(html) : null, h('span', null, text)); this.root.append(e); this.l.push({ el: e, t: secs }); if (this.l.length > 4) this.l[0].t = Math.min(this.l[0].t, 0.16); }
  update(dt: number): void { for (let i = this.l.length - 1; i >= 0; i--) { const x = this.l[i]; x.t -= dt; if (x.t < 0.16) setClass(x.el, 'out', true); if (x.t <= 0) { x.el.remove(); this.l.splice(i, 1); } } }
  find(k: DropKind, v: number): void { const M: Partial<Record<DropKind, L>> = N.finds, x = M[k]; if (x) this.add(t(x, { n: Math.round(v) }), dropIcon(k, 'sm'), '', 2.2); }
}
/** Three at most, once in a lifetime each; the first one says what is different here. */
type Hint = 'hurt' | 'auto' | 'dash' | 'aim' | 'marks';
export class Hints extends View {
  private step = 0; private cur: Hint | null = null; private age = 0; private wait = 2.5; private from = { x: 0, z: 0, set: false }; private p!: HTMLElement; covered = false;
  constructor(private c: Ctx) { super('n-hint pnl'); this.root.hidden = true; }
  private get on(): boolean { return !!this.c.ui && this.c.ui.store.settings.hints; } private seen(k: string): boolean { return this.c.ui?.store.seen(`night:${k}`) ?? true; }
  protected build(): void { this.p = h('p'); this.root.append(this.p, h('button.hx', { tabindex: -1, on: { click: () => this.done() } }, t(N.hints.gotIt))); if (this.cur) this.write(); }
  private write(): void {
    const T = N.hints, touch = isTouch(this.c), k = this.cur!, i = this.c.input, keys = i && i.device(0) !== 'pad' ? (['up', 'left', 'down', 'right'] as const).map((a) => keyCap(this.c, a)).join('') : i ? '<span class="key pad wide">L</span>' : '';
    const s = k === 'hurt' ? (touch ? T.hurtTouch : T.hurt) : k === 'auto' ? T.auto : k === 'aim' ? T.hordeAim : k === 'marks' ? T.marks : touch ? T.dashTouch : T.dash; const me = mine(this.c), line = me && abilityClock(me, 0) ? t(s) : t(s).replace(/ [^.]*\{a\}[^.]*\./, ''); this.p.replaceChildren(richText(line, { move: keys, dash: keyCap(this.c, 'dash'), a: keyCap(this.c, KEY_A), ult: keyCap(this.c, 'r'), attack: keyCap(this.c, KEY_HAND) }));
  }
  private show(k: Hint): void { this.cur = k; this.age = 0; this.write(); this.root.hidden = false; replay(this.root, 'in'); }
  /** the player has done it, or says so */ done(k = this.cur): void { if (!k || k !== this.cur) return; this.c.ui?.store.once(`night:${k}`); this.cur = null; this.root.hidden = true; this.wait = 3; }
  update(dt: number): void {
    if (!this.on || this.covered || this.c.s.phase !== 'play') { if (this.cur) this.root.hidden = true; return; } const me = mine(this.c); if (!me) return;
    if (this.cur) { this.root.hidden = false; this.age += dt; if (!this.from.set) this.from = { x: me.x, z: me.z, set: true }; if (this.cur === 'hurt' && this.age > 3 && Math.hypot(me.x - this.from.x, me.z - this.from.z) > 5) this.done(); else if (this.cur === 'auto' && this.age > 6) this.done(); else if (this.cur === 'aim' && this.age > 2 && (me as { atk?: number }).atk === 2) this.done(); else if (this.age > 14) this.done(); return; }
    if ((this.wait -= dt) > 0) return; const s = this.c.s; if (!this.seen('hurt') && s.time < 40) this.show('hurt'); else if (!this.seen('auto') && this.seen('hurt') && s.time < 90) this.show('auto'); else if (!this.seen('dash') && this.seen('auto') && s.time > 25) this.show('dash'); /* a thumb finds the other stick by itself */ else if (!this.seen('marks') && s.foes.some((f) => (f.mark ?? 0) > 0) && twoOf(me)) this.show('marks'); else if (!this.seen('aim') && this.seen('dash') && s.time > 45 && !isTouch(this.c) && abilityClock(me, 0) && knows(this.c, KEY_HAND)) this.show('aim'); else this.wait = 1;
  }
}
/** whether this Warden has two elements to put together */
const twoOf = (x: SwarmHero): boolean => { const s = new Set<number>(); for (const w of x.weapons) { const e = ELEMENT_OF[w.id]; if (e) s.add(e); } const a = CAST_EL[x.hero]; if (a) s.add(a); return s.size > 1; };
/** A weapon becomes something else: what went in on the left, what came out on the right. Friends' evolutions are a slip on the right instead. */
export class CutIn extends View {
  private t = 0; private box: HTMLElement | null = null; private wait: (() => void)[] = []; constructor(private c: Ctx) { super('n-cuts'); } protected build(): void { this.box = null; }
  get busy(): boolean { return !!this.box; }
  evolve(w: WeaponId): void { this.wait.push(() => { const d = WEAPONS[w], x = mine(this.c); if (!d || !x) return; uiBus.sound('tie'); this.put(2.5, h('div.n-evo', { role: 'status', style: { '--pc': `var(--p${x.color})` } }, h('i.bg'), h('i.rays'), h('span.n-efrom', null, el(weaponIcon(w)), h('i', null, '+'), el(passiveIcon(d.evo.with))), h('span.n-eto', { html: weaponIcon(w, true) }), h('div.n-etx', null, h('small', null, t(N.evolve.title)), h('b.disp', null, t(d.evo.name)), h('p', null, t(d.evo.desc))))); }); }
  chance(left: number): void { this.wait.unshift(() => { uiBus.sound('open'); this.put(2, h('div.n-chance', { role: 'status' }, h('i.rays'), h('span', { html: sign('again') }), h('div', null, h('b.disp', null, t(N.hud.chance)), h('p', null, left > 0 ? t(N.hud.chanceSub, { n: left }) : t(N.hud.chanceLast))))); }); }
  private put(secs: number, e: HTMLElement): void { this.box?.remove(); this.box = e; this.t = secs; this.root.append(e); }
  /** `quiet`: cards or a chest are on the table; it is shown when they are gone */
  update(dt: number, quiet: boolean): void { if (this.box) { this.t -= dt; if (this.t < 0.22) setClass(this.box, 'out', true); if (this.t <= 0) { this.box.remove(); this.box = null; } return; } if (!quiet) this.wait.shift()?.(); }
}
/** You are down, out, or it is morning: what now. */
export class Fate extends View {
  private k = ''; private off: (() => void) | null = null; private ring!: HTMLElement; private num!: HTMLElement; private title!: HTMLElement; private sub!: HTMLElement;
  constructor(private c: Ctx) { super('n-fate'); this.root.hidden = true; }
  protected build(): void { this.k = ''; } protected override onDispose(): void { this.off?.(); this.off = null; }
  update(): void {
    const s = this.c.s, me = mine(this.c); if (!me) return; const k = s.phase === 'victory' ? 'won' : s.phase === 'defeat' ? 'lost' : s.phase !== 'play' || me.state !== 'down' ? '' : me.downT > 0 ? (canBeHelped(s, me) ? 'down' : '') : 'out';
    if (k !== this.k) { this.k = k; this.off?.(); this.off = null; this.root.replaceChildren(); setHidden(this.root, !k); this.root.className = `n-fate ${k}`; if (k) this.fill(k); }
    if (k === 'down') { setText(this.num, Math.ceil(me.downT)); setVar(this.ring, '--f', Math.round(me.reviveP * 60) / 60); const helped = me.reviveP > 0.02; setText(this.sub, t(helped ? N.hud.youHelped : N.hud.youDownSub)); }
  }
  private fill(k: string): void {
    const s = this.c.s; this.title = h('b.disp'); this.sub = h('p');
    if (k === 'won') { const stay = s.mode === 'night'; this.root.append(h('div.n-dawn', null, h('i.bg'), h('span', { html: sign('dawn') }), h('div', null, h('b.disp', null, t(N.dawn.title)), h('p', null, t(N.dawn.sub))), stay ? (() => { const go = (): void => { this.c.send({ t: 'stay' }); uiBus.sound('open'); }, b = button(t(N.dawn.stay), { kind: 'brass', on: go, title: t(N.dawn.staySub) }), cap = keyCap(this.c, 'r'); b.tabIndex = -1; if (cap && !isTouch(this.c)) b.append(el(cap)); this.off = listen(this.c, (a, d, r) => { if (a !== 'r') return false; if (d && !r) go(); return true; }); return h('div.n-stay', null, b, h('small', null, t(N.dawn.staySub))); })() : null)); return; }
    if (k === 'lost') { this.root.append(h('div.n-dawn.bad', null, h('i.bg'), h('div', null, h('b.disp', null, t(N.lost.title)), h('p', null, t(N.lost.sub))))); return; }
    this.num = h('b.num'); this.ring = h('div.n-help.big', { hidden: k !== 'down' }, this.num); this.title.textContent = t(k === 'down' ? N.hud.youDown : N.hud.youOut); this.sub.textContent = t(k === 'down' ? N.hud.youDownSub : N.hud.youOutSub); this.root.append(h('div.n-downbox', null, this.ring, h('div', null, this.title, this.sub)));
  }
}
export const evolvedNews = (c: Ctx, by: number, w: WeaponId): string => t(N.evolve.mate, { name: playerName(c.s.heroes[by]), what: t(weaponName(w, true)) });
export { keyEl, mmss, passiveName, reducedMotion, heroPic };
