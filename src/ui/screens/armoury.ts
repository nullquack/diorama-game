/** The Armoury: twenty towers to learn and five steps in each, for stardust; and a nest with an egg in it. What one has is in colour, what one can have now has an edge of light, the rest is an outline with what it takes. Prices and rules: src/content/dust.ts; the page: docs/round4/world.md 5.6 and growth.md 6.
 *  Shared with the other pages of this kind: `wallet`, `towerPic`, `numbers`, `hold`, `Pane`. */
import { getLang } from '@/core/i18n';
import { HEROES, TOWERS } from '@/content';
import { TIER_AFTER, stepPrice, towerPrice } from '@/content/dust';
import { benchStars, buyHero, buyStep, buyTower, clearedCount, goalOf, handMax, heroOpen, knowsTower, savedFor, setGoal, setWay, starsLeft, stepsIn, towerOpen, unlockedTowers, type Profile } from '@/content/progress';
import { TOWER_IDS, type HeroId, type TowerId } from '@/sim/types';
import type { AbilityPicture } from '@/game/show-ability';
import type { TowerPicture } from '@/game/show-tower';
import { CountUp, el, h, reducedMotion, replay, t, type Child } from '../dom';
import { S } from '../strings';
import { icon, towerIcon } from '../icons';
import { elementIcon, reachIcon } from '../icons/towers';
import { thingIcon } from '../icons-things';
import { fileReady, fileUrl, wantFile } from '../files';
import { heroPic } from '../pictures';
import { button, uiBus, type UiSound } from '../widgets';
import type { MenuFlow } from '../flow';
import { HeroScreen } from './hero';
import { Screen, headRow } from './screen';

// ---------- shared ----------
/** The stars that are free, of all one has, and the stardust: what every page shows that one can buy or place something on. Numbers roll when they change (`set`, `tick`). */
export class Wallet {
  readonly root: HTMLElement; private s: CountUp; private d: CountUp; private p: Profile; readonly dustAt: HTMLElement;
  constructor(p: Profile, only?: 'dust') {
    this.p = p; const s = h('b.num'), d = h('b.num'); this.s = new CountUp(s); this.d = new CountUp(d); this.dustAt = h('span.wi', { html: thingIcon('dust') });
    this.root = h('div.wallet', null, only ? null : h('span.wc', { title: t(S.sky.place, { n: starsLeft(p), m: benchStars(p) }) }, h('span.wi', { html: icon('starSolid') }), s, h('small.num', null, `/${benchStars(p)}`)), h('span.wc', { title: t(S.armoury.have, { n: p.dust }), 'data-k': 'dust' }, this.dustAt, d)); this.tick(0);
  }
  set(p: Profile): void { this.p = p; } tick(dt: number): void { this.s.set(starsLeft(this.p), dt); this.d.set(this.p.dust, dt); }
}
let painted: boolean | null = null;
/** A tower as it stands on a page: the painted picture where there is one, otherwise the drawing. */
export function towerPic(id: TowerId, cls = ''): HTMLElement {
  const f = `towers/${id}.webp`, s = h('span.tpic', { class: cls }), show = (): void => { s.innerHTML = `<img src="${fileUrl(f)}" alt="" draggable="false">`; s.classList.add('painted'); };
  if (fileReady(f)) show(); else { s.innerHTML = towerIcon(id); if (painted !== false) void wantFile(f).then((ok) => { painted = ok; if (ok) show(); }); } return s;
}
/** A sentence with its numbers in bold: they are what one compares. */
export const numbers = (s: string): Child[] => s.split(/((?:\d+(?:[.,]\d+)?)(?:\s?%)?)/).map((x, i) => (i % 2 ? h('b', null, x) : x));
/** a rule of a tower in words, with the numbers it has in src/content/towers */
export const filled = (s: Parameters<typeof t>[0], v: Readonly<Record<string, number>>): string => t(s, Object.fromEntries(Object.entries(v).map(([k, n]) => [k, getLang() === 'no' ? String(n).replace('.', ',') : n])));
/** Press and hold, or Enter once: `--hold` on the button runs from 0 to 1, and then it is done. A tap that is too short says so. */
export function hold(b: HTMLElement, o: { can(): boolean; done(): void; short?(): void; no?(): void; ms?: number }): void {
  let t0 = 0, raf = 0, went = 0, key = false; const ms = o.ms ?? 500; b.classList.add('holdable'); b.removeAttribute('data-snd');
  const stop = (): void => { cancelAnimationFrame(raf); t0 = 0; key = false; b.style.setProperty('--hold', '0'); };
  const run = (): void => { const p = (performance.now() - t0) / ms; b.style.setProperty('--hold', String(Math.min(1, p))); if (p < 1) { raf = requestAnimationFrame(run); return; } stop(); went = performance.now(); o.done(); };
  const start = (k: boolean): void => { if (t0) return; if (!o.can()) { if (k) o.no?.(); return; } key = k; t0 = performance.now(); uiBus.sound('tick'); raf = requestAnimationFrame(run); };
  b.addEventListener('pointerdown', (e) => { if (e.button === 0) start(false); }); for (const e of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(e, () => { if (!key) stop(); }); b.addEventListener('blur', stop); b.addEventListener('contextmenu', (e) => e.preventDefault());
  b.addEventListener('v-hold', ((e: CustomEvent) => { if (e.detail) start(true); }) as EventListener); b.addEventListener('click', () => { if (performance.now() - went < 400) return; if (o.can()) o.short?.(); else o.no?.(); });
}
/** A hole in the plate behind a page, and what stands in it: a Warden, a tower or an ability at work, drawn in 3D behind the page. Without an engine there is no hole, and the page shows its picture. */
export class Pane {
  private what: TowerPicture | AbilityPicture | { hero: HeroId; color: number } | null = null; private last = '';
  constructor(private root: HTMLElement, private f: MenuFlow, private at: () => HTMLElement | null) { if (this.live) root.classList.add('pane'); }
  get live(): boolean { return !!this.f.o.live && !!this.f.o.portrait; }
  show(w: TowerPicture | AbilityPicture | { hero: HeroId; color: number } | null): void { const was = this.what; this.what = w; if (!this.live) return; const figure = (x: typeof w): boolean => !!x && 'hero' in x && !('slot' in x); if (was && figure(was) && !figure(w)) this.f.o.portrait!(null, null, 0); if (was && !figure(was) && figure(w)) this.f.o.live!(null, null); this.last = ''; this.due = was && w && 'tower' in was && 'tower' in w ? performance.now() + 130 : 0; this.place(); }
  /** a tower is put together when the hand has come to rest on it, not for everyone that is passed on the way */ private due = 0;
  /** to be called every frame: the hole follows its place on the page */
  place(): void {
    if (!this.live || performance.now() < this.due) return; const e = this.at(), r = e?.isConnected ? e.getBoundingClientRect() : null, w = this.what, k = r ? `${r.left | 0} ${r.top | 0} ${r.width | 0} ${r.height | 0}` : ''; if (k === this.last) return; this.last = k; const s = this.root.style;
    s.setProperty('--hx', `${r?.left ?? 0}px`); s.setProperty('--hy', `${r?.top ?? 0}px`); s.setProperty('--hw', `${r?.width ?? 0}px`); s.setProperty('--hh', `${r?.height ?? 0}px`); if (!w || !r) { this.f.o.live!(null, null); this.f.o.portrait!(null, null, 0); return; }
    if ('tower' in w || 'slot' in w) this.f.o.live!(w, r); else this.f.o.portrait!(w.hero, r, w.color);
  }
  close(): void { this.what = null; if (this.live) { this.f.o.live!(null, null); this.f.o.portrait!(null, null, 0); } }
}
/** what it can hit, and the element it strikes with */
export const signs = (id: TowerId): HTMLElement => { const d = TOWERS[id], R = S.hand.reach, e = d.element; return h('div.signs', null, e ? h('span.sgn.elem', { class: `e-${e}` }, h('span', { html: elementIcon(e) }), t(S.hand.element[e])) : null, h('span.sgn', null, badges(id), t(d.air && d.ground ? R.both : d.air ? R.air : d.ground ? R.ground : R.none))); };
/** a wing and/or a foot */
export const badges = (id: TowerId): HTMLElement | null => { const d = TOWERS[id]; return d.air || d.ground ? h('span.reachb', { html: (d.air ? reachIcon('wing') : '') + (d.ground ? reachIcon('foot') : '') }) : null; };
/** five small lights, one for each step taken */
export const lights = (n: number, ready = false): HTMLElement => h('span.lights', { role: 'img', 'aria-label': `${n}/5`, class: ready ? 'ready' : '' }, [1, 2, 3, 4, 5].map((i) => h('i', { class: i <= n ? 'on' : i === n + 1 ? 'nx' : '' })));

// ---------- the page ----------
/** the order on the shelves: what everybody has, and then by price */
const SHELVES: readonly (readonly TowerId[])[] = [['watch', 'thimble', 'pins', 'globe', 'falcon', 'brazier', 'toybox', 'lavender'], ['moneybox', 'wind', 'runes', 'lens', 'pylon'], ['leyden', 'musicbox', 'moonwell', 'mortar', 'roost', 'pixie'], ['titan', 'souls', 'orrery', 'portal', 'hex']];
const SLAB = '<svg class="cloudlet" viewBox="0 0 100 34" preserveAspectRatio="none" aria-hidden="true"><path class="u" d="M8 12c6 12 20 20 42 20s36-8 42-20Z"/><path class="o" d="M4 12C4 5 24 1 50 1s46 4 46 11-20 11-46 11S4 19 4 12Z"/></svg>';
export const EGG = '<svg class="egg" viewBox="0 0 96 84" aria-hidden="true"><g class="shell"><path class="f" d="M48 8c14 0 24 20 24 36S61 70 48 70 24 60 24 44 34 8 48 8Z"/><path class="spot" d="M40 22c4-3 8 0 7 4s-8 5-9 1 0-4 2-5ZM58 36c4-1 6 3 4 7s-6 4-7 0 1-6 3-7ZM34 44c3-1 5 2 4 5s-5 3-6 0 0-4 2-5Z"/><path class="tone" d="M62 14c8 9 10 20 10 30 0 16-11 26-24 26-6 0-12-2-16-6 22 4 36-18 30-50Z"/><path d="M48 8c14 0 24 20 24 36S61 70 48 70 24 60 24 44 34 8 48 8Z"/><path class="crack" pathLength="1" d="M25 40l9-5 7 7 8-9 7 8 7-7 8 6"/></g><path class="nest" d="M6 54c8 6 18 8 42 8s34-2 42-8c0 18-14 28-42 28S6 72 6 54Z"/><path d="M6 54c8 6 18 8 42 8s34-2 42-8c0 18-14 28-42 28S6 72 6 54ZM10 62l22 12M20 62l30 16M44 64l26 12M86 62 64 74M76 62 46 78M4 50l12 10M92 50 80 60"/></svg>';

export class ArmouryScreen extends Screen {
  private sel: TowerId | 'embla' = 'falcon'; private step = 1; private purse!: Wallet; private towers!: HTMLElement; private detail!: HTMLElement; private pane: Pane; private note = ''; private busy = 0; private fresh: TowerId | '' = ''; 
  /** `at`: this tower is the one that is looked at */
  constructor(private f: MenuFlow, at?: TowerId) {
    super(f.ui, 'page armoury'); const p = f.ui.store.profile, g = goalOf(p), id = g.slice(2) as TowerId; this.sel = at ?? (g.startsWith('h:') ? 'embla' : TOWER_IDS.includes(id) ? id : unlockedTowers(p).find((x) => stepsIn(p, x) < 5) ?? 'watch'); this.step = this.firstStep();
    this.pane = new Pane(this.root, f, () => this.root.querySelector('.window'));
  }
  private get p(): Profile { return this.ui.store.profile; }
  private firstStep(): number { return this.sel === 'embla' || !knowsTower(this.p, this.sel) ? 0 : Math.min(5, stepsIn(this.p, this.sel) + 1); }
  protected build(): void {
    const A = S.armoury, p = this.p, towers = TOWER_IDS.filter((x) => knowsTower(p, x)).length; this.purse = new Wallet(p); this.towers = h('div.towers.scroll'); this.detail = h('div.sidep');
    const hand = unlockedTowers(p).length > handMax(p) ? h('button.btn.green.small', { 'data-k': 'hand', 'data-snd': 'open', on: { click: () => this.f.open('hand') } }, h('span', null, t(S.hand.title))) : null;
    this.root.append(headRow(t(A.title), () => this.close(), h('div.hrow', null, hand, this.purse.root), t(towers === TOWER_IDS.length ? A.all : p.dust > 0 && !p.learned.length ? A.first : A.sub)), h('div.armgrid', null, this.towers, this.detail)); this.shelves(); this.panel();
  }
  override onDispose(): void { this.pane.close(); } override onReturn(): void { this.refresh(); this.pane.place(); }
  /** the one that is chosen when the page opens lies in sight, also on a phone */ private found = false;
  override tick(dt: number): void { if (!this.found && this.towers.clientHeight) { this.found = true; const T = this.towers, e = T.querySelector<HTMLElement>('.sel'), a = T.getBoundingClientRect(), b = e?.getBoundingClientRect(); if (b && (b.bottom > a.bottom || b.top < a.top)) T.scrollTop += (b.top + b.bottom - a.top - a.bottom) / 2; } this.purse.tick(dt); this.pane.place(); }
  private price(id: TowerId): { cost: number; what: 't' | 'm' } | null { const p = this.p; return !knowsTower(p, id) ? (towerOpen(p, id) ? { cost: towerPrice(id), what: 't' } : null) : stepsIn(p, id) < 5 ? { cost: stepPrice(id, stepsIn(p, id) + 1), what: 'm' } : null; }
  private after(tier: number): string { const n = TIER_AFTER[tier]; return n ? (n === 1 ? t(S.armoury.afterOne) : t(S.armoury.after, { n })) : t(S.armoury.start); }

  /** what the arrow keys find in the plate beside the shelves */
  private door(id: TowerId): string { return knowsTower(this.p, id) ? `m${Math.min(5, stepsIn(this.p, id) + 1)}` : towerOpen(this.p, id) ? 'learn' : 'm1'; }
  private cell(id: TowerId): HTMLElement {
    const p = this.p, D = TOWERS[id], own = knowsTower(p, id), open = own || towerOpen(p, id), n = own ? stepsIn(p, id) : 0, price = this.price(id), can = !!price && p.dust >= price.cost, A = S.armoury;
    return h('button.tower', { class: `${own ? 'own' : open ? 'isopen' : 'isshut'} ${can && !own ? 'can' : ''} ${id === this.sel ? 'sel' : ''} ${this.fresh === id ? 'filling' : ''} ${n === 5 ? 'gold' : ''}`, 'data-k': id, 'data-right': SHELVES[0].at(-1) === id ? this.door(id) : SHELVES.some((x) => x.at(-1) === id) ? 'embla' : '', 'data-auto': id === this.sel, 'data-snd': 'dial', 'aria-label': `${t(D.name)}. ${own ? `${t(A.learned)}. ${t(A.steps)}: ${n}/5` : open ? t(A.learn, { n: towerPrice(id) }) : this.after(D.tier)}`, on: { click: () => this.choose(id), focus: () => this.choose(id) } },
      el(SLAB), towerPic(id), this.fresh === id ? towerPic(id, 'ontop') : null, goalOf(p) === `t:${id}` || p.goal === `m:${id}` ? h('i.pinned', { html: icon('flag'), title: t(A.goalOn) }) : null, h('b.tn', null, t(D.name)), own ? lights(n, can) : h('span.pricet.num', { class: p.dust >= towerPrice(id) ? 'ok' : '' }, open ? [h('span', { html: thingIcon('dust') }), String(towerPrice(id))] : h('span', { html: icon('lock') })));
  }
  private shelves(): void {
    const p = this.p, A = S.armoury, has = heroOpen(p, 'embla'), at = this.towers.scrollTop, u = HEROES.embla.unlock, cost = u.kind === 'dust' ? u.n : 0;
    this.towers.replaceChildren(...SHELVES.map((s, i) => { const tier = i ? i + 1 : 0, shut = savedFor(p) < TIER_AFTER[tier]; return h('section.shelf', { class: `s${i} ${shut ? 'dim' : ''}` }, h('h2', null, shut ? h('span', { html: icon('lock') }) : null, this.after(tier)), s.map((id) => this.cell(id))); }),
      h('button.nest', { class: `${has ? 'own' : ''} ${!has && p.dust >= cost ? 'can' : ''} ${this.sel === 'embla' ? 'sel' : ''}`, 'data-k': 'embla', 'data-right': 'learn', 'data-snd': 'dial', on: { click: () => { if (has && this.sel === 'embla') this.ui.open(new HeroScreen(this.f, 'embla')); else this.choose('embla'); }, focus: () => this.choose('embla') } }, has ? h('span.facep', { html: heroPic('embla') }) : el(EGG), h('b', null, has ? t(HEROES.embla.name) : t(A.embla)), has ? null : h('span.pricet.num', { class: p.dust >= cost ? 'ok' : '' }, h('span', { html: thingIcon('dust') }), String(cost))));
    this.towers.scrollTop = at;
  }
  private choose(id: TowerId | 'embla'): void { if (this.sel === id) return; this.root.querySelector('.towers .sel')?.classList.remove('sel'); this.sel = id; this.step = this.firstStep(); this.note = ''; this.root.querySelector(`.towers [data-k="${id}"]`)?.classList.add('sel'); this.panel(); }

  /** the chosen one, large, and what can be done with it */
  private panel(): void { this.remember(() => this.detail.replaceChildren(...(this.sel === 'embla' ? this.nest() : this.tower(this.sel)))); this.stage(); }
  private stage(): void { const id = this.sel; if (id === 'embla') { this.pane.show({ hero: 'embla', color: this.ui.store.data.color }); return; } const have = knowsTower(this.p, id) ? stepsIn(this.p, id) : 0, n = Math.max(have, this.step); this.pane.show({ tower: id, level: knowsTower(this.p, id) && (this.step === 1 || have > 0) ? 5 : 4, branch: this.p.ways[id] === 2 && this.step !== 1 ? 'b' : 'a', steps: n, color: this.ui.store.data.color } as TowerPicture); }
  private goal(key: string): HTMLElement { const A = S.armoury, on = this.p.goal === key; return h('button.goal', { 'data-k': 'goal', 'data-left': key.slice(2), 'aria-pressed': String(on), 'data-snd': 'switch', on: { click: () => { const q = setGoal(this.p, on ? '' : key); if (q) { this.ui.store.setProfile(q); this.refresh(); } } } }, h('span', { html: icon('flag') }), t(on ? A.goalOn : A.goal)); }
  /** the large button: hold it, and it is yours */
  private learn(cost: number, done: () => void): HTMLElement {
    const A = S.armoury, short = cost - this.p.dust, b = button(short > 0 ? t(A.short, { n: short }) : t(A.learn, { n: cost }), { kind: 'brass', size: 'big', cls: short > 0 ? 'short' : '' }); b.dataset.k = 'learn'; b.dataset.left = this.sel; b.setAttribute('aria-disabled', String(short > 0)); b.append(h('span.dusty', { html: thingIcon('dust') })); if (short > 0) b.style.setProperty('--have', String(this.p.dust / cost));
    const label = b.querySelector('span'), deny = (): void => { uiBus.sound('deny'); replay(b, 'no'); }; hold(b, { can: () => this.p.dust >= cost && !this.busy, done, no: deny, short: () => { if (this.busy || !label) return; replay(b, 'no'); const was = label.textContent; label.textContent = t(A.hold); setTimeout(() => { label.textContent = was; }, 1300); } }); return b;
  }
  private tower(id: TowerId): HTMLElement[] {
    const A = S.armoury, p = this.p, D = TOWERS[id], own = knowsTower(p, id), open = own || towerOpen(p, id), n = own ? stepsIn(p, id) : 0;
    const view = h('div.window', { class: own ? '' : 'new' }, el(SLAB), towerPic(id, own ? '' : 'veil'), this.fresh === id ? [h('i.sweep'), towerPic(id, 'ontop')] : null, n === 5 ? h('span.seal.num', null, t(A.names[4])) : null);
    const top = h('div.dhead', null, h('h2', null, t(D.name)), h('small', null, t(D.role))), say = this.note ? h('p.learnt', { role: 'status' }, this.note) : null;
    return [view, h('div.tcard', { class: own ? 'known' : '' }, top, signs(id), h('p.line', null, t(D.desc)), say, own ? null : open ? h('div.go', null, this.learn(towerPrice(id), () => this.buy(id))) : h('p.shutp', null, h('span', { html: icon('lock') }), this.after(D.tier)), this.stair(id, own, n), own ? null : h('p.peek', { role: 'status' }), n === 5 ? h('p.mastered', null, t(A.done)) : null, own ? (n < 5 ? this.goal(`m:${id}`) : null) : this.goal(`t:${id}`))];
  }
  private stair(id: TowerId, own: boolean, have: number): HTMLElement {
    const A = S.armoury, p = this.p, D = TOWERS[id];
    return h('ol.stair', { 'aria-label': t(A.steps), class: own ? '' : 'later' }, [1, 2, 3, 4, 5].map((i) => {
      const done = i <= have, next = own && i === have + 1, cost = stepPrice(id, i), can = next && p.dust >= cost; const deny = (b: HTMLElement): void => { uiBus.sound('deny'); replay(b, 'no'); };
      const more = i === 1 && own && !done && !p.tasted.includes(id) && clearedCount(p) ? ` ${t(A.taste)}` : '', text = [...this.gives(id, i), i === 3 && done ? h('b.felled', null, t(A.felled, { n: p.felled[id] ?? 0 })) : null, more];
      const b = h('button.mstep', { 'data-k': `m${i}`, 'data-left': id, 'aria-label': `${t(A.step, { n: i })}: ${t(A.names[i - 1])}. ${t(A.texts[i - 1], { 'cost%': '8 %' })} ${done ? t(A.learned) : `${cost} ${t(S.armoury.have, { n: '' }).trim()}`}`, on: { focus: () => this.look(i) } }, h('i.gem.num', null, done ? el(icon('check')) : String(i)), h('b.stepn', null, t(A.names[i - 1])), done ? null : h('span.pricet.num', { class: can ? 'ok' : '' }, h('span', { html: thingIcon('dust') }), String(cost)), h('span.mtt', null, text));
      hold(b, { can: () => can && !this.busy, done: () => this.take(id, i), no: () => { this.look(i); if (!own) { this.note = t(A.locked); deny(b); } else if (!done) deny(b); }, short: () => { this.look(i); replay(b, 'no'); this.hint(b, t(A.hold)); } });
      return h('li', { class: `${done ? 'isdone' : next ? 'nextup' : 'later'} ${can ? 'can' : ''} ${i === this.step ? 'isopen' : ''}`, 'data-i': i }, b, i === 2 ? h('div.vways', { role: 'radiogroup', 'aria-label': t(A.names[1]) }, ([1, 2] as const).map((w) => { const W = D.ways[w - 1], on = have >= 5 || (have >= 2 && (p.ways[id] ?? 1) === w); return h('button.vway', { 'data-k': `way-${w}`, 'data-left': w === 1 ? id : 'way-1', role: 'radio', 'aria-checked': String(on), 'aria-disabled': String(have < 2 || have > 4), on: { focus: () => this.look(2), click: () => { const q = setWay(this.p, id, w); if (!q) { if (have < 2) uiBus.sound('deny'); return; } this.ui.store.setProfile(q); uiBus.sound('switch'); this.panel(); } } }, h('b', null, t(W.name)), h('small', null, numbers(filled(W.desc, W.v)))); })) : null);
    }));
  }
  /** what a step gives, in words */
  private gives(id: TowerId, i: number): Child[] { const A = S.armoury, D = TOWERS[id]; return i === 4 ? [t(A.texts[3]), ' ', h('b', null, t(D.sig))] : i === 3 ? [t(D.regalia)] : i === 1 ? [numbers(t(A.texts[0], { 'cost%': '8 %' }))] : i === 2 && !knowsTower(this.p, id) ? [`${t(D.ways[0].name)}, ${t(S.sky.or)} ${t(D.ways[1].name)}.`] : [t(A.texts[i - 1])]; }
  private hint(b: HTMLElement, s: string): void { const c = b.querySelector('.stepn'); if (!c || c.textContent === s) return; const was = c.textContent; c.textContent = s; setTimeout(() => { c.textContent = was; }, 1300); }
  /** another step comes to the front; the tower shows what it would be with it */
  private look(i: number): void { if (this.step === i) return; this.step = i; for (const l of this.detail.querySelectorAll<HTMLElement>('.stair li')) l.classList.toggle('isopen', Number(l.dataset.i) === i); const k = this.detail.querySelector('.peek'); if (k && this.sel !== 'embla') k.replaceChildren(h('b', null, t(S.armoury.names[i - 1])), ' ', ...(this.gives(this.sel, i) as (Node | string)[])); this.stage(); }
  private nest(): HTMLElement[] {
    const A = S.armoury, p = this.p, H = HEROES.embla, has = heroOpen(p, 'embla'), u = H.unlock, cost = u.kind === 'dust' ? u.n : 0;
    return [h('div.window', { class: 'new' }, this.pane.live ? null : [el(SLAB), has ? h('span.facep', { html: heroPic('embla') }) : el(EGG)]), h('div.tcard', null, h('div.dhead', null, h('h2', null, t(H.name)), h('small', null, t(H.role))), h('p.line', null, t(H.desc)), has ? h('div.go', null, button(t(S.hero.title), { kind: 'brass', size: 'big', on: () => this.ui.open(new HeroScreen(this.f, 'embla')) })) : h('div.go', null, this.learn(cost, () => this.hatch())), has ? null : this.goal('h:embla'))];
  }

  private refresh(): void { this.purse.set(this.p); const inside = this.towers.contains(document.activeElement); if (inside) this.remember(() => this.shelves()); else this.shelves(); this.panel(); }
  /** grains from the purse to the tower, .5 s; the page waits for them before it shows what they have done */
  private pour(then: () => void): void {
    const to = this.detail.querySelector('.window')?.getBoundingClientRect(), from = this.purse.dustAt.getBoundingClientRect(), base = this.root.getBoundingClientRect(); uiBus.sound('coin'); this.purse.set(this.p); if (reducedMotion() || !to) { then(); return; } this.busy = 1;
    for (let i = 0; i < 16; i++) { const g = h('i.grain', { html: thingIcon('dust') }), a = i * 2.4, x = to.left + to.width / 2 + Math.sin(a) * to.width * 0.16, y = to.top + to.height * (0.84 - (i / 16) * 0.5), x0 = from.left + from.width / 2, y0 = from.top + from.height / 2; this.root.append(g); const f = (px: number, py: number, s: number): string => `translate(${px - base.left}px,${py - base.top}px) scale(${s})`; const n = g.animate([{ transform: f(x0, y0, 0.7), opacity: 1 }, { transform: f((x0 + x) / 2 - 40 + ((i * 37) % 80), (y0 + y) / 2 + ((i * 23) % 50), 1.15), opacity: 1, offset: 0.55 }, { transform: f(x, y, 0.5), opacity: 0.9 }], { duration: 430, delay: i * 26, easing: 'cubic-bezier(.45,0,.7,1)', fill: 'backwards' }); n.onfinish = n.oncancel = () => g.remove(); }
    setTimeout(() => { this.busy = 0; if (this.alive) then(); }, 480);
  }
  private buy(id: TowerId): void {
    const p = this.p, q = buyTower(p, id); if (!q) { uiBus.sound('deny'); return; } this.ui.store.setProfile(q); this.note = q.hands.includes(id) ? t(S.armoury.toHand) : '';
    this.pour(() => { this.fresh = reducedMotion() ? '' : id; this.step = this.firstStep(); uiBus.sound('tie'); this.refresh(); this.root.querySelector<HTMLElement>('[data-k=m1]')?.focus({ preventScroll: true }); setTimeout(() => { uiBus.sound('learn' as UiSound); dispatchEvent(new Event('v-joy')); this.fresh = ''; if (!this.alive) return; for (const e of this.root.querySelectorAll('.filling')) e.classList.remove('filling'); for (const e of this.root.querySelectorAll('.ontop,.sweep')) e.remove(); }, reducedMotion() ? 0 : 850); });
  }
  private take(id: TowerId, i: number): void {
    const q = buyStep(this.p, id); if (!q || stepsIn(q, id) !== i) { uiBus.sound('deny'); return; } this.ui.store.setProfile(q.ways[id] || i !== 2 ? q : setWay(q, id, 1) ?? q);
    this.pour(() => { this.step = i; uiBus.sound(`master_${i}` as UiSound); this.refresh(); dispatchEvent(new Event('v-joy')); /* the living tower answers (game/show-tower.ts) */ this.step = i; const li = this.detail.querySelector(`.stair li[data-i="${i}"]`); li?.classList.add('just'); this.detail.querySelector('.window')?.classList.add(i === 1 ? 'wakes' : 'glows'); this.root.querySelector<HTMLElement>(`[data-k=${i === 2 ? 'way-1' : `m${i}`}]`)?.focus({ preventScroll: true }); });
  }
  private hatch(): void { const q = buyHero(this.p, 'embla'); if (!q) { uiBus.sound('deny'); return; } this.ui.store.setProfile(q); this.pour(() => { for (const e of this.root.querySelectorAll('.egg')) e.classList.add('hatch'); uiBus.sound('tie'); setTimeout(() => { uiBus.sound('learn' as UiSound); if (!this.alive) return; this.refresh(); this.ui.open(new HeroScreen(this.f, 'embla')); }, reducedMotion() ? 0 : 1250); }); }
}
