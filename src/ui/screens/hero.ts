/** The Wardens: ten figures, the chosen one alive in the middle of the page, and what they can do. An ability that has the focus is played there, over and over, as it is in a run. Somebody who has not joined yet can be looked at like everybody else, and borrowed once. docs/round4/world.md 5.8, heroes.md 1.3, 4 and 5, growth.md 9. */
import type { AbilityId, AbilitySlot, HeroId } from '@/sim/types';
import { HEROES, TALENTS, abilityOf, abilityText, heroesBuilt } from '@/content';
import { masteryLevel, masteryNeed } from '@/content/dust';
import { talentsOpen } from '@/content/opens';
import { OUTFIT_AT, borrowHero, flyersFelled, heroOpen, setOutfit, setTalent, totalStars, unhurtCount, type Profile } from '@/content/progress';
import { masteryOf } from '@/swarm/content/figures';
import { el, h, t } from '../dom';
import { S } from '../strings';
import { ARMS, hasUiIcon, icon } from '../icons';
import { elementIcon, reachIcon } from '../icons/towers';
import { thingIcon } from '../icons-things';
import { heroPic } from '../pictures';
import { button, uiBus } from '../widgets';
import type { MenuFlow } from '../flow';
import { capHtml } from '../hud/plate';
import { Pane, Wallet, filled, numbers } from './armoury';
import { Screen, headRow } from './screen';

/** as they stand on the page: the three everybody has, and then in the order they usually join */
const ORDER: readonly HeroId[] = ['linnea', 'saga', 'rune', 'tinn', 'flint', 'naal', 'tora', 'embla', 'ylva', 'ravn'], SLOTS: readonly AbilitySlot[] = ['a', 'b', 'c', 'r'], STEPS = [4, 8, 12, 16, 20] as const;
/** heroes.md 5: the colours each is known by, and those of the two outfits */
const CLOTH: Record<HeroId, readonly [string, string, string]> = {
  linnea: ['#3f7d54 #84401f #e8a951', '#b5532a #6b2d1c #f2c35a', '#1f4a5c #10303d #7ef0c0'], saga: ['#e8eef8 #7aabec #f2bd4b', '#3a3440 #b0402c #ffc46a', '#dff3ee #2b6f72 #f2bd4b'], rune: ['#2b3a86 #7d5fe6 #e4eaf6', '#ece6f7 #6a52c8 #1d1a3a', '#3a1622 #c83a4e #ffb3a8'], tinn: ['#b43a30 #f4f4fb #b9c4e0', '#f4f1e8 #2b3f7d #e0b04c', '#2a3550 #6f8fb8 #ffd35c'], flint: ['#ff7a2c #ffc93c #33304a', '#2c5fd8 #bfe6ff #2a2f4a', '#3a3438 #ff6a2c #1e1a20'],
  naal: ['#8e2b50 #f0a8b8 #4e3268', '#f6d6c8 #e88aa0 #fff3df', '#3a3f78 #b9c6ff #e8f0ff'], tora: ['#2b4a9a #f4d888 #ffc93c', '#b8683a #3d2a2a #7fe0d0', '#4a4f63 #cfd6e6 #ffe45c'], embla: ['#2f5a45 #ff5c4d #8e2b3c', '#6b4a2f #5fa84a #c9b27a', '#2a2540 #4a3f9a #b7a6ff'], ylva: ['#e9f0fb #9aa0b4 #e2473c', '#7a4e30 #6a4a3a #d8b48a', '#f6dcae #2c3040 #e2473c'], ravn: ['#2f3b68 #1c2140 #9ff2e0', '#dfe3ea #8a93a8 #ff9fb0', '#14161c #ffffff #3fa0c8'],
};
/** what each level gives, for the ladder */
const gift = (n: number): 'talent' | 'frame' | 'outfit' | 'hello' | 'trail' | 'title' | 'dust' => (n === 20 ? 'title' : n % 4 === 0 ? 'talent' : n % 2 ? 'dust' : n === 2 ? 'frame' : n === 10 ? 'hello' : n === 18 ? 'trail' : 'outfit');
const GIFT_ICON = { talent: 'up', frame: 'person', outfit: 'flag', hello: 'mouse', trail: 'dash', title: 'crown' } as const;
type Tab = 'a' | 't' | 'o';

export class HeroScreen extends Screen {
  private hero: HeroId; private color: number; private tab: Tab = 'a'; private act: AbilitySlot | null = null; private pane: Pane; private purse: Wallet | null = null; private leave = 0;
  /** `at`: open it on this one, without choosing them yet */
  constructor(private f: MenuFlow, at?: HeroId) { super(f.ui, 'page herosel'); const d = f.ui.store.data; this.hero = at ?? d.hero; this.color = d.color; this.pane = new Pane(this.root, f, () => this.root.querySelector('.jarfig')); f.look(f.levelId, 'hero'); }
  private get p(): Profile { return this.ui.store.profile; }
  private show(id: HeroId): void { if (this.hero === id) return; this.hero = id; this.act = null; if (!talentsOpen(this.p, id)) this.tab = 'a'; this.rebuild(); }

  /** what is missing until they join, in short for the list and in full for the foot of the page */
  private missing(id: HeroId): { short: string; full: string; ic: 'starSolid' | 'dust' | 'heart' | 'wing' } {
    const H = S.hero, p = this.p, u = HEROES[id].unlock, of = (n: number, m: number): string => t(H.ofN, { n, m });
    switch (u.kind) {
      case 'stars': return { short: of(totalStars(p), u.n), full: t(H.unlock, { n: u.n }), ic: 'starSolid' };
      case 'flyers': { const n = Math.min(u.n, flyersFelled(p)); return { short: of(n, u.n), full: t(H.unlockFly, { n: u.n - n }), ic: 'wing' }; }
      case 'dust': return { short: String(u.n), full: t(H.unlockDust, { n: u.n }), ic: 'dust' };
      case 'unhurt': { const stars = totalStars(p), ok = unhurtCount(p) >= u.n; return stars < u.stars ? { short: of(stars, u.stars), full: ok ? t(H.unlock, { n: u.stars }) : t(H.unlockUnhurt), ic: 'starSolid' } : { short: of(unhurtCount(p), u.n), full: t(H.unlockScratch), ic: 'heart' }; }
      default: return { short: '', full: '', ic: 'starSolid' };
    }
  }
  private sign(x: 'starSolid' | 'dust' | 'heart' | 'wing'): string { return x === 'dust' ? thingIcon('dust') : x === 'wing' ? reachIcon('wing') : icon(x); }

  protected build(): void {
    const H = S.hero, p = this.p, id = this.hero, open = heroOpen(p, id), pc = `var(--p${this.color})`, built = heroesBuilt(), list = [...ORDER.filter((x) => built.includes(x)), ...built.filter((x) => !ORDER.includes(x))]; this.purse = new Wallet(p);
    /* side by side: where the arrow keys go between the three columns */ const wide = innerWidth > innerHeight;
    const figs = h('div.figs', { role: 'radiogroup', 'aria-label': t(H.title) }, list.map((x, i) => { const ok = heroOpen(p, x), m = ok ? null : this.missing(x), lv = masteryLevel(p.heroXp[x] ?? 0), here = x === id;
      return h('button.figbtn', { role: 'radio', 'aria-checked': String(here), class: ok ? '' : 'notyet', 'data-k': x, 'data-right': wide && i % 2 ? (talentsOpen(p, id) ? `tab-${this.tab}` : 'ab-a') : '', 'data-down': wide && i === list.length - 1 ? 'c0' : '', 'data-auto': here, 'data-snd': 'dial', style: { '--hc': CLOTH[x][0].split(' ')[0] }, 'aria-label': `${t(HEROES[x].name)}. ${ok ? t(H.atLevel, { n: lv }) : m!.full}`, on: { click: () => this.show(x), focus: () => { if (this.ui.root.classList.contains('v-nav')) this.show(x); } } },
        h('span.mc', { style: { '--pc': here ? pc : 'var(--ink-4)' }, html: heroPic(x) }), ok ? h('i.lv.num', null, String(lv)) : null, h('b.figname', null, t(HEROES[x].name)), ok ? null : h('small.num', null, h('span', { html: this.sign(m!.ic) }), m!.short)); }));
    const ribbons = h('div.ribbons', { role: 'radiogroup', 'aria-label': t(H.colour) }, [0, 1, 2, 3].map((i) => h('button', { role: 'radio', 'aria-checked': String(i === this.color), 'aria-label': t(H.colours[i]), title: t(H.colours[i]), 'data-k': 'c' + i, 'data-up': id, 'data-left': i ? '' : id, 'data-right': i < 3 ? '' : open ? 'take' : 'borrow', 'data-snd': 'switch', style: { '--pc': `var(--p${i})` }, on: { click: () => { this.color = i; if (this.hero === this.ui.store.data.hero) this.f.setHero(this.hero, i); this.rebuild(); } } })));
    const fig = h('div.jarfig', null, this.pane.live ? null : [h('i.rays'), h('span.stand', { html: heroPic(id) })]), word = h('p.acting', { 'aria-hidden': 'true' });
    const jar = h('div.jarcol', { style: { '--pc': pc }, class: open ? '' : 'islocked' }, fig, word, ribbons);
    const tabs = talentsOpen(p, id) ? h('div.htabs', { role: 'tablist' }, (OUTFITS ? (['a', 't', 'o'] as const) : (['a', 't'] as const)).map((k) => h('button', { role: 'tab', 'aria-selected': String(this.tab === k), 'data-k': `tab-${k}`, 'data-left': k === 'a' ? id : '', 'data-snd': 'switch', on: { click: () => { this.tab = k; this.act = null; this.rebuild(); } } }, t(H.tabs[k]), k === 't' && this.waiting(id) ? h('i.newdot', { title: t(H.waiting) }) : null))) : null;
    const body = this.tab === 't' && tabs ? this.talents() : this.tab === 'o' && tabs ? this.outfits() : this.abilities();
    this.root.append(headRow(t(H.title), () => this.close(), h('div.hrow', null, this.purse.root)), h('div.herogrid', null, figs, jar, h('div.herocol', null, h('article.pnl.paper.hlabel', null, this.top(), tabs, h('div.scroll.cue', { class: `tab-${this.tab}` }, body)), this.foot(open)))); this.stage();
  }
  /** who it is: always there, whatever tab is open */
  private top(): HTMLElement {
    const H = S.hero, p = this.p, id = this.hero, d = HEROES[id], xp = p.heroXp[id] ?? 0, lv = masteryLevel(xp); let into = xp; for (let n = 1; n < lv; n++) into -= masteryNeed(n); const need = masteryNeed(lv), night = masteryOf(this.ui.store.data.swarm.heroes[id]?.xp ?? 0).level;
    const pips = (k: number): HTMLElement => h('span.hpips', { role: 'img', 'aria-label': `${k}/5` }, [1, 2, 3, 4, 5].map((i) => h('i', { class: i <= k ? 'on' : '' })));
    return h('header.wwho', null, h('div.names', null, h('h2', null, t(d.name)), h('small.latin', null, lv >= 20 ? t(d.title) : t(d.role)), h('span.armp', { title: t(H.weapon) }, h('span', { html: icon(ARMS[id]) }), h('b', null, t(d.bow.name)), d.element ? h('i.em', { class: `e-${d.element}`, title: t(S.hand.element[d.element]), html: elementIcon(d.element) }) : null)), h('p', null, t(d.desc)),
      h('div.hlevel', null, h('i.hex.num', null, String(lv)), h('span.bar', { style: { '--v': lv >= 20 ? 1 : into / need } }), h('small', null, lv >= 20 ? t(H.top, { title: t(d.title) }) : t(H.toNext, { n: need - into, m: lv + 1 })), h('small.nightly', { title: t(H.night, { n: night }), 'aria-label': t(H.night, { n: night }) }, h('span', { html: icon('moon') }), String(night))),
      h('dl.rates', null, ([['power', H.power], ['reach', H.reach], ['crowd', H.crowd], ['control', H.control], ['support', H.support]] as const).map(([k, l]) => h('div', null, h('dt', null, t(l)), h('dd', null, pips(d.ratings[k]))))));
  }
  private abilities(): HTMLElement {
    const H = S.hero, id = this.hero;
    return h('ul.abils', null, SLOTS.map((k) => { const a = abilityOf(id, k), key = capHtml(this.ui.input.glyph(0, k)), e = a.element && a.element !== 'near' ? a.element : '', great = k === 'r';
      return h('li', null, h('button.abil', { class: `${great ? 'great' : ''} ${this.act === k ? 'on' : ''}`, 'data-k': `ab-${k}`, 'data-left': id, 'data-snd': 'dial', on: { click: () => this.play(k, true), focus: () => { if (this.ui.root.classList.contains('v-nav')) this.play(k); }, blur: () => { if (this.ui.root.classList.contains('v-nav')) this.rest(); }, pointerenter: (ev: Event) => { if ((ev as PointerEvent).pointerType === 'mouse') this.play(k); }, pointerleave: (ev: Event) => { if ((ev as PointerEvent).pointerType === 'mouse') this.rest(); } } },
        h('span.abpic', { html: hasUiIcon(a.id as AbilityId) ? icon(a.id as never) : icon('star') }, key ? el(key) : null), h('span.abt', null, h('b', null, t(a.name), e ? h('i.em', { class: `e-${e}`, html: elementIcon(e) }) : null, h('small', null, filled(great ? H.charge : H.secs, { n: a.cd[0] }))), h('span.abd', null, numbers(t(abilityText(a, 1))))))); }));
  }
  /** the chosen ability stands on the page instead of the figure, for as long as it has the focus; a tap keeps it there */
  private play(k: AbilitySlot, keep = false): void { clearTimeout(this.leave); const finger = matchMedia('(hover: none)').matches; if (keep && this.act === k && !this.ui.root.classList.contains('v-nav') && finger) { this.act = null; } else this.act = k; this.stage(); if (this.act && finger) this.root.querySelector(`[data-k="ab-${k}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  private rest(): void { clearTimeout(this.leave); this.leave = window.setTimeout(() => { if (this.alive && this.act) { this.act = null; this.stage(); } }, 260); }
  private stage(): void {
    const k = this.act; for (const b of this.root.querySelectorAll<HTMLElement>('.abil')) b.classList.toggle('on', b.dataset.k === `ab-${k}`); const w = this.root.querySelector('.acting'); if (w) w.textContent = k ? t(abilityOf(this.hero, k).name) : '';
    this.pane.show(k ? { hero: this.hero, slot: k, form: 0, rank: 1, color: this.color } : { hero: this.hero, color: this.color });
  }
  /** a level that offers a talent has been reached, and none is chosen for it */
  private waiting(id: HeroId): boolean { const lv = masteryLevel(this.p.heroXp[id] ?? 0), has = this.p.talents[id] ?? []; return STEPS.some((n) => n <= lv && !has.some((x) => TALENTS[x]?.level === n)); }
  private talents(): HTMLElement[] {
    const H = S.hero, id = this.hero, p = this.p, lv = masteryLevel(p.heroXp[id] ?? 0), has = p.talents[id] ?? [], name = t(HEROES[id].name);
    const ladder = h('ol.ladder', null, Array.from({ length: 20 }, (_, i) => i + 1).map((n) => { const g = n > 1 ? gift(n) : null, say = g ? t(H.gifts[g], { name }) : ''; return h('li', { class: `${n <= lv ? 'gained' : ''} ${g === 'talent' || g === 'title' ? 'dia' : ''} ${n === lv ? 'cur' : ''}`, title: say ? `${t(H.atLevel, { n })}: ${say}` : t(H.atLevel, { n }) }, h('i', g === 'talent' || g === 'title' || !g ? null : { html: g === 'dust' ? thingIcon('dust') : icon(GIFT_ICON[g]) }, g === 'talent' || g === 'title' || !g ? String(n) : null)); }));
    return [ladder, ...STEPS.map((n) => { const all = Object.values(TALENTS).filter((x) => x.level === n && (!x.hero || x.hero === id)), on = lv >= n, mine = all.find((x) => has.includes(x.id));
      return h('section.choice', { class: on ? (mine ? 'made' : 'isopen') : 'isshut' }, h('h3', null, h('i.dia.num', null, String(n)), on ? (mine ? null : t(H.talent)) : t(H.atLevel, { n })), h('div', { role: 'radiogroup', 'aria-label': t(H.atLevel, { n }) }, all.map((x, i) => h('button.tal', { role: 'radio', 'aria-checked': String(mine === x), 'aria-disabled': String(!on), 'data-k': `t${n}-${i}`, 'data-left': i ? '' : id, on: { click: () => { const q = setTalent(this.p, id, x.id); if (!q) { uiBus.sound('deny'); return; } this.ui.store.setProfile(q); uiBus.sound('stamp'); this.rebuild(); } } }, h('b', null, t(x.name)), h('small', null, numbers(t(x.desc))))))); })];
  }
  private outfits(): HTMLElement {
    const H = S.hero, id = this.hero, p = this.p, lv = masteryLevel(p.heroXp[id] ?? 0), on = p.outfit[id] ?? 0;
    return h('div.wardrobe', { role: 'radiogroup', 'aria-label': t(H.tabs.o) }, ([0, 1, 2] as const).map((n) => { const ok = lv >= OUTFIT_AT[n], c = CLOTH[id][n].split(' '); return h('button.outfit', { role: 'radio', 'aria-checked': String(on === n), 'aria-disabled': String(!ok), 'data-k': `o${n}`, 'data-left': n ? '' : id, style: { '--a': c[0], '--b': c[1], '--c': c[2] }, on: { click: () => { const q = setOutfit(this.p, id, n); if (!q) { uiBus.sound('deny'); return; } this.ui.store.setProfile(q); uiBus.sound('tie'); this.rebuild(); } } },
      h('i.stripes'), h('b', null, n ? t(H.outfits[id][n - 1]) : t(H.day)), h('small', null, on === n ? [h('span', { html: icon('check') }), t(H.wearing)] : ok ? '' : [h('span', { html: icon('lock') }), t(H.atLevel, { n: OUTFIT_AT[n] })])); }));
  }
  private foot(open: boolean): HTMLElement {
    const H = S.hero, p = this.p, id = this.hero, name = t(HEROES[id].name), u = HEROES[id].unlock;
    if (open) { const b = button(t(H.choose, { name }), { kind: 'brass', size: 'big', snd: 'tie', on: () => { this.f.setHero(this.hero, this.color); this.close(); } }); b.dataset.k = 'take'; b.dataset.left = 'c3'; return h('div.go', null, b); }
    const m = this.missing(id), lend = borrowHero(p, id, this.f.levelId) !== null, rich = u.kind === 'dust' && p.dust >= u.n; const b = u.kind === 'dust' ? button(t(H.toArmoury), { kind: 'brass', size: rich ? 'big' : undefined, on: () => this.f.open('armoury') }) : null; if (b) b.dataset.k = 'armoury';
    const borrow = lend ? button(t(H.borrow), { kind: b ? 'green' : 'brass', snd: 'tie', on: () => this.f.borrow(id) }) : null; if (borrow) borrow.dataset.k = 'borrow'; const bar = this.part(id);
    return h('div.go.isshut', null, h('p.need', null, h('span', { html: this.sign(m.ic) }), h('span', null, h('b', null, m.full), bar)), b || borrow ? h('div.pair', null, borrow ? h('span.lend', null, borrow, h('small', null, t(H.borrowSub))) : null, b) : null);
  }
  /** how far along that is */
  private part(id: HeroId): HTMLElement | null { const p = this.p, u = HEROES[id].unlock, v = u.kind === 'stars' ? totalStars(p) / u.n : u.kind === 'flyers' ? flyersFelled(p) / u.n : u.kind === 'dust' ? p.dust / u.n : u.kind === 'unhurt' ? (totalStars(p) < u.stars ? totalStars(p) / u.stars : 0) : 1; return h('i.bar', { style: { '--v': Math.min(1, v) } }); }
  override tick(dt: number): void { this.purse?.tick(dt); this.pane.place(); }
  override onReturn(): void { this.rebuild(); } protected override onDispose(): void { clearTimeout(this.leave); this.pane.close(); }
}
/** The tab with the outfits. The choice is kept and sent along (`PlayerSetup.outfit`); as long as no figure wears it, this can be false and the tab is gone. */
const OUTFITS = true;
