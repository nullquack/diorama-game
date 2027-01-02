/**
 * Blessings to choose from: a hand of cards, laid out in the calm after every other wave and out of every chest (docs/round4/growth.md 3). On a card stand the picture, one plain sentence and, when it is true,
 * what it does together with something you have; what you have already lies below. Alone it waits for you, with friends there is a clock. A second hand may follow the first (a bargain, a star), and then it is all dealt again.
 */
import type { Command, GameState } from '@/sim/types';
import { elCode } from '@/sim/types';
import { CHARMS, HEROES, PERKS, RARITY_NAME, RULES, charmCount, descOf, kindName, tipLine, tipPartner } from '@/content';
import type { InputManager } from '@/core/input';
import { View, el, h, q, reducedMotion, replay, setClass, setHidden, setHtml, setText, setVar, t } from '../dom';
import { S } from '../strings';
import { icon, playerSign, towerIcon } from '../icons';
import { heroPic } from '../pictures';
import { button, glyphHtml, uiBus } from '../widgets';
import { blessHue, blessIcon, partners } from '../charm-links';
import { warden } from './growth';

/** rounds from here on are somebody's own: they came late and catch up */ const LATE = 100;
export class DraftView extends View {
  private hand!: HTMLElement; private cards: HTMLElement[] = []; private ids: string[] = []; private at = 0; private key = ''; private picked = false; /** seconds since a card was taken that nobody has heard of yet */ private waits = 0; private had = 0;
  private title!: HTMLElement; private sub!: HTMLElement; private timer!: HTMLElement; private mates!: HTMLElement; private own!: HTMLElement; private ownK = ''; private re!: HTMLButtonElement; private price!: HTMLElement; private keepB!: HTMLButtonElement; private twoB!: HTMLButtonElement; private passB!: HTMLButtonElement;
  private off: () => void; private s: GameState | null = null; private round = -1; private shown = false; private grace = 0;
  constructor(private o: { input: InputManager; slot: number; send(c: Command): void; perks(): readonly string[] }) { super('draft'); this.off = o.input.push((slot, a, down, rep) => slot === 0 && this.handle(a, down, rep)); }
  protected onDispose(): void { this.off(); this.o.input.stepping.delete(0); }
  protected build(): void {
    this.round = -1; this.key = this.ownK = ''; this.timer = h('i.dtimer', null, h('i')); this.mates = h('div.dmates'); this.hand = h('div.cards'); this.title = h('h2'); this.sub = h('p.latin'); this.own = h('div.dhave'); this.price = h('b.num');
    const act = (label: string, cls: string, on: () => void, ...more: HTMLElement[]): HTMLButtonElement => { const b = button(label, { kind: 'green', size: 'small', on, cls: 'dact ' + cls }); b.tabIndex = -1; b.append(...more, h('span.kb')); return b; };
    this.re = act(t(S.draft.reroll), 'redraw', () => this.reroll(), h('span.cp', { html: icon('coin', 'sm') }), this.price); this.keepB = act(t(S.draft.keep), 'keeps', () => this.keep()); this.twoB = act(t(S.draft.twice), 'two', () => this.twice()); this.passB = act(t(S.draft.pass, { n: PERKS.owl6?.v.gold ?? 0 }), 'passes', () => this.pass());
    this.root.append(h('i.dbg'), h('header.dhead', null, this.title, this.sub, this.timer), this.hand, h('div.dfoot', null, this.re, this.keepB, this.twoB, this.passB), h('div.dlow', null, this.own, this.mates)); this.root.hidden = !this.shown;
  }
  private has(star: string): boolean { return this.o.perks().includes(star); }
  private handle(a: string, down: boolean, rep: boolean): boolean {
    if (!this.shown || a === 'pause' || a === 'cancel') return false; if (!down) return a === 'interact' || a === 'confirm'; if (this.picked) return true;
    if (a === 'left' || a === 'prev' || a === 'up') this.hi(this.at - 1); else if (a === 'right' || a === 'next' || a === 'down') this.hi(this.at + 1);
    else if (rep) return true; else if (a === 'interact' || a === 'confirm') { if (this.grace <= 0) this.pick(this.at); } else if (a === 'r') this.reroll(); else if (a === 'sell') this.keep(); else if (a === 'c') this.twice(); else if (a === 'b' || a === 'ready') this.pass();
    const m = /^slot(\d)$/.exec(a); if (m && this.grace <= 0 && this.ids[Number(m[1]) - 1]) this.pick(Number(m[1]) - 1); return true;
  }
  private hi(i: number, quiet = false): void {
    const n = this.ids.length; if (!n) return; this.at = (i + n) % n; this.cards.forEach((c, k) => setClass(c, 'hi', k === this.at)); if (!quiet) uiBus.sound('dial');
    const pals = new Set((this.cards[this.at].dataset.pals ?? '').split(' ')); for (const e of this.own.querySelectorAll<HTMLElement>('[data-id]')) setClass(e, 'lit', pals.has(e.dataset.id!)); this.acts();
  }
  private mark(i: number): void { this.picked = true; this.cards.forEach((c, k) => setClass(c, k === i ? 'taken' : 'gone', true)); }
  private pick(i: number): void { const id = this.ids[i]; if (!id || this.picked) return; this.hi(i, true); this.mark(i); this.waits = 0; uiBus.sound('press'); this.fly(this.cards[i]); this.o.send({ t: 'charm', id }); }
  private reroll(): void { const s = this.s; if (!s?.draft || this.picked) return; const pr = s.draft.price?.[this.o.slot] ?? 0; if (pr < 0 || s.gold < pr) { uiBus.sound('deny'); replay(this.re, 'nope'); return; } this.o.send({ t: 'reroll' }); }
  private keep(): void { if (this.keepB.hidden || this.picked) return; uiBus.sound('switch'); this.o.send({ t: 'keep', id: this.ids[this.at] }); }
  private twice(): void { if (this.twoB.hidden || this.picked) return; uiBus.sound('switch'); this.o.send({ t: 'twice' }); }
  private pass(): void { if (this.passB.hidden || this.picked || this.grace > 0) return; this.mark(-1); this.waits = 0; uiBus.sound('coin'); this.o.send({ t: 'pass' }); }
  /** The card turns to light and goes to the Warden, where its star joins the ring. It is a copy: the page itself may be gone in the next moment. */
  private fly(card: HTMLElement): void {
    const home = this.root.parentElement, r = card.getBoundingClientRect(); if (!home || !r.width || reducedMotion() || !card.animate) return; const g = card.cloneNode(true) as HTMLElement, to = `translate(${warden.x - r.left - r.width / 2}px, ${warden.y - r.top - r.height / 2}px)`;
    g.className = `charm flying r${CHARMS[this.ids[this.at]]?.rarity ?? 0}`; g.style.cssText += `;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`; home.append(g);
    g.animate([{ transform: 'none', filter: 'brightness(1)', opacity: 1 }, { transform: 'scale(1.03)', filter: 'brightness(2.6) saturate(.5)', opacity: 1, offset: 0.3 }, { transform: `${to} scale(.05)`, filter: 'brightness(3.5) saturate(.5)', opacity: 0.9 }], { duration: 350, easing: 'cubic-bezier(.5, 0, .7, .4)', fill: 'forwards' }).onfinish = () => g.remove(); setTimeout(() => g.remove(), 900);
  }

  update(s: GameState, dt: number): void {
    this.s = s; const d = s.draft, me = this.o.slot, show = !!d && !!d.options[me]?.length; if (show !== this.shown) { this.shown = show; if (show) this.o.input.stepping.add(0); else this.o.input.stepping.delete(0); setHidden(this.root, !show); if (show) uiBus.sound('open'); }
    if (!d || !show) { this.round = -1; return; } this.grace -= dt; const x = s.heroes[me], ids = d.options[me], k = ids.join(), two = !!x?.twice && (d.more?.[me] ?? 0) > 0;
    if (d.round !== this.round) { this.round = d.round; this.key = this.ownK = ''; this.waitK = ''; this.picked = false; this.had = 0; }
    if (k !== this.key) { if (this.picked || !this.key) this.grace = 0.35; if (this.picked) this.had++; this.picked = false; this.key = k; this.ids = ids; this.deal(s); this.words(d, two); }
    else if (this.picked && d.picked[me] === null && (this.waits += dt) > 1.5) { this.picked = false; for (const c of this.cards) { setClass(c, 'taken', false); setClass(c, 'gone', false); } }   // nobody heard it: the cards are still there
    const pk = d.picked[me]; if (pk !== null && !this.picked) this.mark(this.ids.indexOf(pk)); setClass(this.root, 'done', pk !== null); this.acts(two); this.mine(x?.charms ?? []);
    const others = s.heroes.filter((y) => y.state !== 'gone' && y.id !== me && d.options[y.id]?.length), clock = d.t >= 0 && others.length > 0; setHidden(this.timer, !clock); if (clock) { setVar(this.timer, '--p', q(d.t / RULES.draftTime, 300)); setClass(this.timer, 'soon', d.t < 6); }
    // chosen: now it is the others one waits for, and it says so where one looks
    const slow = pk !== null ? others.filter((y) => d.picked[y.id] === null) : [], wk = slow.map((y) => y.id).join(); if (wk !== this.waitK) { this.waitK = wk; if (wk) { setText(this.title, t(S.draft.picked)); setText(this.sub, t(S.draft.waiting, { names: slow.map((y) => y.name || t(HEROES[y.hero].name)).join(', ') })); setHidden(this.sub, false); } else this.words(d, two); }
    const mk = others.map((y) => `${y.id}${d.picked[y.id] ?? '-'}`).join(); if (this.mates.dataset.k !== mk) { this.mates.dataset.k = mk; this.mates.replaceChildren(...others.map((y) => { const p = d.picked[y.id], c = p ? CHARMS[p] : null; return h('div.dmate', { class: p === null ? '' : 'has', style: { '--pc': `var(--p${y.color})` } }, h('span.mc', { html: heroPic(y.hero) }), h('span', null, h('b', null, el(playerSign(y.id)), y.name || t(HEROES[y.hero].name)), h('small', null, c ? t(c.name) : p === null ? `${t(S.draft.choosing)}…` : t(S.draft.picked))), c ? el(blessIcon(p!, 'sm')) : null); })); }
  }
  private words(d: NonNullable<GameState['draft']>, two: boolean): void {
    const W = S.draft, more = this.had > 0, late = d.round >= LATE; setClass(this.root, 'chest', !!d.chest && !more);
    setText(this.title, t(two ? W.twiceOn : more ? W.again : late ? W.late : d.chest ? W.chest : W.title)); setText(this.sub, t(two ? W.sub : more ? W.againSub : late ? W.lateSub : d.chest ? W.chestSub : W.sub)); setHidden(this.sub, two);
  }
  private waitK = '';
  private two = false;
  /** the row of buttons: what each costs, and whether it may be pressed now */
  private acts(two = this.two): void {
    const s = this.s, d = s?.draft, me = this.o.slot, x = s?.heroes[me]; if (!d || !x) return; if (two !== this.two) { this.two = two; this.words(d, two); } const pr = d.price?.[me] ?? 0, off = this.picked;
    setText(this.price, pr < 0 ? t(S.draft.noReroll) : pr === 0 ? t(S.draft.free) : String(pr)); setClass(this.re, 'poor', pr > s.gold); setClass(this.re, 'bare', pr <= 0); this.re.disabled = pr < 0 || off;
    const kept = x.kept ?? '', here = this.ids[this.at]; setHidden(this.keepB, !this.has('owl3')); setClass(this.keepB, 'on', !!kept && kept === here); setText(this.keepB.querySelector('span')!, t(kept && kept === here ? S.draft.kept : S.draft.keep)); this.keepB.disabled = off; this.cards.forEach((c, i) => setClass(c, 'kept', !!kept && this.ids[i] === kept));
    setHidden(this.twoB, !this.has('owl5') || !!x.twice || this.ids.length < 2); this.twoB.disabled = off; setHidden(this.passB, !this.has('owl6')); this.passB.disabled = off;
  }
  /** what you have already, each once */
  private mine(own: readonly string[]): void {
    const k = own.join(); if (k === this.ownK) return; this.ownK = k; const ids = [...new Set(own)].filter((id) => CHARMS[id]);
    this.own.replaceChildren(h('small', null, t(ids.length ? S.draft.yours : S.draft.none)), ...ids.map((id) => { const n = charmCount(own, id); return h('span.dbit', { 'data-id': id, title: `${t(CHARMS[id].name)}. ${t(descOf(id, this.s!.heroes[this.o.slot].hero))}`, class: `r${CHARMS[id].rarity}` }, el(blessIcon(id, 'sm')), n > 1 ? h('b.num', null, String(n)) : null); })); this.hi(this.at, true);
  }
  private deal(s: GameState): void {
    const x = s.heroes[this.o.slot], own = x?.charms ?? []; this.at = 0;
    this.cards = this.ids.map((id, i) => {
      const c = CHARMS[id]; if (!c) return h('div'); const n = charmCount(own, id), key = this.o.input.number(0, i + 1), desc = t(descOf(id, x?.hero ?? 'linnea')), tip = tipLine(s, id), with_ = tip && c.mark && c.mark !== 'all' ? tipPartner(s, elCode(c.mark)) : null, pals = partners(id, own);
      return h('button.charm', { class: `r${c.rarity}`, tabindex: -1, 'data-id': id, 'data-pals': pals.map((p) => p.with).join(' '), 'aria-label': `${t(c.name)}. ${desc}`, style: { '--i': i, '--kc': blessHue(id) }, on: { pointermove: () => { if (!this.picked && this.at !== i) this.hi(i, true); }, click: () => { if (this.grace <= 0) this.pick(i); } } },
        h('span.cpic', null, h('i.cstars'), h('i.crays'), el(blessIcon(id))), h('small.ckind', null, h('i'), t(kindName(id))),
        h('span.cbody', null, h('b.cname', null, t(c.name)), h('span.cdesc', null, desc),
          tip ? h('span.cpal', null, with_ ? el(towerIcon(with_.tower, with_.branch, 'sm')) : null, h('span', null, t(tip))) : pals.length ? h('span.cpal', null, el(blessIcon(pals[0].with, 'sm')), h('span', null, h('b', null, `${t(CHARMS[pals[0].with].name)}: `), t(pals[0].text))) : null,
          h('span.cfoot', null, h('em.crare', null, t(RARITY_NAME[c.rarity])), c.max > 1 ? h('span.pips', { title: t(S.draft.have, { n, max: c.max }) }, Array.from({ length: c.max }, (_, k) => h('i', { class: k < n ? 'on' : k === n ? 'nx' : '' }))) : h('span', null, t(c.team ? S.draft.uniqueTeam : S.draft.unique)))),
        h('i.cstay', { html: icon('starSolid', 'sm') }), key ? h('span.key.ck', null, key) : null);
    });
    for (const [b, a] of [[this.re, 'r'], [this.keepB, 'sell'], [this.twoB, 'c'], [this.passB, 'b']] as const) setHtml(b.querySelector('.kb')!, glyphHtml(this.o.input.glyph(0, a)));
    this.hand.replaceChildren(...this.cards); this.hand.style.setProperty('--n', String(this.cards.length)); this.hi(0, true);
  }
}
