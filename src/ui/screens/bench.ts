/** The Constellations: 45 stars in seven figures round the Pole Star, and the stars one has won to light them with. Nothing here is final: what is lit can be put out again. Rules and places: src/content/workbench.ts and docs/round4/growth.md 8; the page: docs/round4/world.md 5.7. */
import { FIGURE, FIGURE_IDS, PERKS, PERK_IDS, POLE, canBuyPerk, perksCost, returnPerk, type FigureId, type PerkDef } from '@/content/workbench';
import { SUGGEST } from '@/content/dust';
import { benchStars, lightStar, lightSuggested, putAllOut, putOut, starsLeft, totalStars } from '@/content/progress';
import { h, el, t, setClass, setAttr, setText, reducedMotion } from '../dom';
import { S } from '../strings';
import { icon } from '../icons';
import { thingIcon } from '../icons-things';
import { FIGURE_ART } from '../icons/stars';
import { button, uiBus, type UiSound } from '../widgets';
import { Screen, headRow } from './screen';
import { numbers } from './armoury';

const STARS = PERK_IDS.map((id) => PERKS[id] as PerkDef), of = (f: FigureId): PerkDef[] => STARS.filter((x) => x.figure === f);
/** where a figure's name stands on the map, clear of its own stars */
const NAME_AT: Record<FigureId, [number, number]> = { bow: [0.215, 0.295], wolf: [0.2, 0.53], crown: [0.5, 0.185], hammer: [0.965, 0.305], ship: [0.8, 0.69], flame: [0.69, 0.84], owl: [0.256, 0.805] };
/** the part of the map a small screen shows at a time: middle and side */
const FRAME = Object.fromEntries(FIGURE_IDS.map((f) => { const s = of(f), xs = s.map((a) => a.x), ys = s.map((a) => a.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); return [f, { x: (x0 + x1) / 2, y: (y0 + y1) / 2 + 0.012, s: Math.max(x1 - x0, y1 - y0) + 0.13 }]; })) as Record<FigureId, { x: number; y: number; s: number }>;
/** every star has its own note: the figure it belongs to and its place in it */
const note = (what: 'lit' | 'out', id: string): UiSound => `star_${what}:${FIGURE_IDS.indexOf(PERKS[id]!.figure) * 10 + of(PERKS[id]!.figure).findIndex((x) => x.id === id)}` as UiSound;
const EIGHT = Array.from({ length: 16 }, (_, i) => { const a = (i * Math.PI) / 8, r = i % 2 ? 23 : i % 4 ? 36 : 48; return `${(r * Math.sin(a)).toFixed(1)} ${(-r * Math.cos(a)).toFixed(1)}`; }).join('L');
const body = (x: PerkDef): string => `<svg class="starsvg" viewBox="-50 -50 100 100">${x.not ? `<path d="M${EIGHT}Z"/>` : '<circle r="40"/>'}</svg>`;

export class BenchScreen extends Screen {
  private sel = ''; private warn = ''; private sure = false; private finger = false; private fig: FigureId = 'crown';
  private tools = new Map<string, HTMLElement>(); private fills = new Map<string, Element>(); private arts = new Map<FigureId, Element>(); private names = new Map<FigureId, HTMLElement>(); private ors = new Map<FigureId, Element>();
  private sq!: HTMLElement; private side!: HTMLElement; private purse!: HTMLElement; private count!: HTMLElement; private brief!: HTMLElement; private mini!: HTMLElement;
  constructor(ui: ConstructorParameters<typeof Screen>[0]) {
    super(ui, 'page bench'); this.root.addEventListener('pointerdown', (e) => { this.finger = e.pointerType !== 'mouse'; }, true); this.root.addEventListener('keydown', () => { this.finger = false; }, true);
  }
  private get p() { return this.ui.store.profile; }
  private can(x: PerkDef): boolean { const p = this.p.perks; return canBuyPerk(x.id, x.not && p.includes(x.not) ? returnPerk(x.not, p) : p, benchStars(this.p)); }
  /** Drawn in full: something is lit in it, or the next of its stars is within reach, or it is among the next three that are suggested. */
  private near(f: FigureId): boolean {
    const lit = this.p.perks, free = starsLeft(this.p); if (of(f).some((x) => lit.includes(x.id) || (x.from && lit.includes(x.from) && x.cost <= free + 3) || (!x.from && lit.length >= 3 && x.cost <= free))) return true;
    return SUGGEST.filter((id) => !lit.includes(id) && !(PERKS[id]?.not && lit.includes(PERKS[id]!.not!))).slice(0, 3).some((id) => PERKS[id]?.figure === f);
  }

  protected build(): void {
    const W = S.sky, { store } = this.ui; this.tools.clear(); this.fills.clear(); this.arts.clear(); this.names.clear(); this.ors.clear();
    const greet = ['sky1', 'sky2', 'sky3'].find((k) => !store.seen(k)); if (greet && !this.sel) store.once(greet);
    this.sel ||= (STARS.find((x) => SUGGEST.includes(x.id) && this.can(x)) ?? STARS[0]).id; this.sel = this.sel in PERKS ? this.sel : STARS[0].id; this.fig = PERKS[this.sel]!.figure;
    let seed = 7; const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647, n = (v: number): string => (v * 1000).toFixed(0);
    const sand = Array.from({ length: 190 }, () => `<circle cx="${(rnd() * 1000).toFixed(0)}" cy="${(rnd() * 1000).toFixed(0)}" r="${(0.8 + rnd() * rnd() * 2.4).toFixed(1)}" opacity="${(0.25 + rnd() * 0.6).toFixed(2)}"/>`).join('');
    const ticks = Array.from({ length: 72 }, (_, i) => { const a = (i * Math.PI) / 36, r0 = 486, r1 = i % 6 ? 478 : 466; return `M${(500 + r0 * Math.sin(a)).toFixed(0)} ${(500 - r0 * Math.cos(a)).toFixed(0)}L${(500 + r1 * Math.sin(a)).toFixed(0)} ${(500 - r1 * Math.cos(a)).toFixed(0)}`; }).join('');
    const line = (x: PerkDef, cls: string): string => { const a = x.from ? PERKS[x.from]! : POLE; return `<line class="${cls}" data-id="${x.id}" data-f="${x.figure}" pathLength="1" x1="${n(a.x)}" y1="${n(a.y)}" x2="${n(x.x)}" y2="${n(x.y)}"/>`; };
    const ends = FIGURE_IDS.map((f) => { const [a, b] = of(f).filter((x) => x.not); return `<g class="orl" data-f="${f}"><line x1="${n(a.x)}" y1="${n(a.y)}" x2="${n(b.x)}" y2="${n(b.y)}"/></g>`; }).join('');
    const art = el<SVGElement>(`<svg class="skyart" viewBox="0 0 1000 1000" aria-hidden="true"><g class="sand">${sand}</g><g class="astro"><circle cx="500" cy="500" r="486"/><circle cx="500" cy="500" r="462"/><circle cx="500" cy="500" r="330"/><circle cx="500" cy="500" r="160"/><circle cx="500" cy="380" r="342"/><path d="${ticks}M14 500H986M500 14V986"/></g>${FIGURE_IDS.map((f) => `<path class="beast" data-f="${f}" style="color:${FIGURE[f].colour}" d="${FIGURE_ART[f]}"/>`).join('')}${STARS.map((x) => line(x, 'base')).join('')}${ends}${STARS.map((x) => `<g style="color:${FIGURE[x.figure].colour}">${line(x, 'fill')}</g>`).join('')}</svg>`);
    for (const e of art.querySelectorAll('.beast')) this.arts.set((e as SVGElement).dataset.f as FigureId, e); for (const e of art.querySelectorAll('.fill')) this.fills.set((e as SVGElement).dataset.id!, e); for (const e of art.querySelectorAll('.orl')) this.ors.set((e as SVGElement).dataset.f as FigureId, e);
    const tool = (x: PerkDef): HTMLElement => {
      const b = h('button.tool', { class: x.not ? 'end' : '', 'data-k': x.id, 'data-f': x.figure, 'data-auto': !greet && x.id === this.sel, 'data-snd': '', style: { left: `${x.x * 100}%`, top: `${x.y * 100}%`, '--c': FIGURE[x.figure].colour, '--w': x.cost }, html: body(x), on: {
        click: () => { if (this.finger) this.pick(x.id); else { this.pick(x.id); this.press(x.id); } }, focus: () => { if (!this.finger) this.pick(x.id); }, pointerenter: (e: Event) => { if ((e as PointerEvent).pointerType === 'mouse') this.pick(x.id); } } }, h('span.nm', null, h('b', null, t(x.name)), h('i', null, String(x.cost), el(icon('starSolid')))));
      b.removeAttribute('data-snd'); this.tools.set(x.id, b); return b;
    };
    this.sq = h('div.skysq', null, h('i.milk'), art, h('i.pole', { title: t(W.pole), html: '<svg viewBox="0 0 48 48"><path d="M24 2 46 24 24 46 2 24Z"/><path class="c" d="M24 17v14"/></svg>' }), STARS.map(tool), FIGURE_IDS.map((f) => { const s = h('span.fname', { style: { left: `${NAME_AT[f][0] * 100}%`, top: `${NAME_AT[f][1] * 100}%`, '--c': FIGURE[f].colour } }, h('b', null, t(FIGURE[f].name)), h('small', null, t(FIGURE[f].about))); this.names.set(f, s); return s; }), FIGURE_IDS.map((f) => { const [a, b] = of(f).filter((x) => x.not); return h('span.orw', { 'data-f': f, style: { left: `${(a.x + b.x) * 50}%`, top: `${(a.y + b.y) * 50}%` } }, t(W.or)); }));
    const map = h('div.skymap', null, this.sq); let x0 = NaN; map.addEventListener('pointerdown', (e) => { x0 = e.clientX; }); map.addEventListener('pointerup', (e) => { const d = e.clientX - x0; x0 = NaN; if (this.small && Math.abs(d) > 48) this.turn(d < 0 ? 1 : -1); });
    const turn = (d: 1 | -1): HTMLElement => h('button.figflip', { class: d < 0 ? 'l' : 'r', 'data-k': d < 0 ? 'fig-prev' : 'fig-next', 'data-snd': 'dial', 'aria-label': t(d < 0 ? W.prev : W.next), html: icon('back'), on: { click: () => this.turn(d) } });
    this.mini = h('div.minisky', null, turn(-1), h('span.minimap', null, el(`<svg viewBox="0 0 1000 1000" aria-hidden="true">${STARS.map((x) => `<circle data-id="${x.id}" cx="${n(x.x)}" cy="${n(x.y)}" r="${x.not ? 34 : 24}" style="color:${FIGURE[x.figure].colour}"/>`).join('')}<rect x="0" y="0" width="10" height="10" rx="40"/></svg>`)), h('span.mtt', null, h('b'), h('small')), turn(1));
    this.count = h('span.full'); this.brief = h('span.brief'); this.purse = h('span.wallet.num.stars-in', null, h('span', { html: icon('starSolid') }), this.count, this.brief); this.side = h('div.benchside');
    this.root.append(headRow(t(S.bench.title), () => this.close(), this.purse, t(W.sub)), h('div.benchgrid', null, h('div.benchleft', null, this.mini, map), this.side)); this.paint(); this.panel(greet !== undefined);
  }
  /** Every name goes where it covers neither a star nor another name, with the ring of the chosen star or without: below its star, above it, or to one side. Measured again when the sky has another size or another figure is looked at, and once more when the page has settled. */
  private seated = ''; private up = 0; override tick(dt: number): void { this.up += dt; const W = this.sq.clientWidth, k = `${W} ${this.small} ${this.fig} ${this.up > 0.6}`; if (!W || k === this.seated) return; this.seated = k; this.seat(); }
  private seat(): void {
    type Box = [x0: number, y0: number, x1: number, y1: number]; const sq = this.sq.getBoundingClientRect(), z = sq.width || 1, rect = (e: Element): Box => { const r = e.getBoundingClientRect(); return [r.left - sq.left, r.top - sq.top, r.right - sq.left, r.bottom - sq.top]; }, over = (a: Box, b: Box): number => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
    const ring = rect(this.tools.get('bow1')!), bodies = new Map<string, Box>(STARS.map((x) => [x.id, rect(this.tools.get(x.id)!.querySelector('.starsvg')!)])), rem = z / this.sq.clientWidth * parseFloat(getComputedStyle(document.documentElement).fontSize), SIDES = ['b', 't', 'r', 'l'] as const, like = [0, 0.12, 0.2, 0.2];
    for (const f of FIGURE_IDS) {
      const list = of(f), fixed = [...this.names.get(f)!.children, ...this.sq.querySelectorAll(`.orw[data-f="${f}"]`)].map(rect), put = new Map<string, Box>();
      const at = (x: PerkDef, i: number): Box => { const b = bodies.get(x.id)!, n = rect(this.tools.get(x.id)!.querySelector('.nm')!), w = n[2] - n[0], h = n[3] - n[1], cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, g = 0.125 * rem; const q = Math.max(ring[3] - ring[1], b[3] - b[1]) / 2 + g, r = (b[3] - b[1]) / 2 + g; return i === 0 ? [cx - w / 2, cy + r, cx + w / 2, cy + q + h] : i === 1 ? [cx - w / 2, cy - q - h, cx + w / 2, cy - r] : i === 2 ? [cx + r, cy - h / 2, cx + q + w, cy + h / 2] : [cx - q - w, cy - h / 2, cx - r, cy + h / 2]; };
      for (let turn = 0; turn < 3; turn++) for (const x of list) {
        let best = 0, least = Infinity; SIDES.forEach((_, i) => { const r = at(x, i), area = (r[2] - r[0]) * (r[3] - r[1]); let c = like[i] * area * 0.25; for (const [id, b] of bodies) if (id !== x.id) c += over(r, b) * 2; for (const b of fixed) c += over(r, b) * 2; for (const [id, b] of put) if (id !== x.id) c += over(r, b) * 3; if (c < least - 0.5) { least = c; best = i; } });
        put.set(x.id, at(x, best)); const n = this.tools.get(x.id)!.querySelector('.nm')!; SIDES.forEach((q, i) => n.classList.toggle(`at-${q}`, i === best));
      }
    }
  }
  private get small(): boolean { return getComputedStyle(this.mini).display !== 'none'; }
  private turn(d: number): void { const i = (FIGURE_IDS.indexOf(this.fig) + d + 7) % 7, f = FIGURE_IDS[i], s = of(f); this.pick((s.find((x) => this.can(x) && !this.p.perks.includes(x.id)) ?? s.find((x) => !this.p.perks.includes(x.id)) ?? s[0]).id); }

  /** the whole sky as it is now, without building it anew: what has changed moves there by itself */
  private paint(): void {
    const p = this.p, lit = p.perks, free = starsLeft(p), all = benchStars(p), W = S.sky, on = totalStars(p), ahead = all - on;
    setText(this.count, free > 0 || !all ? `${t(W.place, { n: free, m: all })}` : t(W.full)); setText(this.brief, `${free}/${all}`); this.purse.title = ahead > 0 ? t(W.account, { n: ahead }) : '';
    const near = Object.fromEntries(FIGURE_IDS.map((f) => [f, this.near(f)])) as Record<FigureId, boolean>;
    for (const x of STARS) {
      const b = this.tools.get(x.id)!, isLit = lit.includes(x.id), can = !isLit && this.can(x), far = !near[x.figure] && x.figure !== this.fig; setClass(b, 'lit', isLit); setClass(b, 'can', can); setClass(b, 'few', !isLit && !can && (!x.from || lit.includes(x.from))); setClass(b, 'far', far); setClass(b, 'sel', x.id === this.sel); setClass(b, 'here', x.figure === this.fig); setClass(b, 'instead', !!x.not && lit.includes(x.not)); setAttr(b, 'aria-pressed', String(isLit));
      setAttr(b, 'aria-label', `${t(x.name)}. ${t(x.desc)} ${x.cost === 1 ? t(W.costOne) : t(W.cost, { n: x.cost })}. ${isLit ? t(W.lit) : x.from && !lit.includes(x.from) ? t(W.needs, { name: t(PERKS[x.from]!.name) }) : ''}`);
      this.fills.get(x.id)!.classList.toggle('on', isLit); this.mini.querySelector(`circle[data-id="${x.id}"]`)!.setAttribute('class', `${isLit ? 'on' : ''} ${x.figure === this.fig ? 'here' : ''}`);
    }
    for (const f of FIGURE_IDS) { const far = !near[f] && f !== this.fig, whole = of(f).some((x) => x.not && lit.includes(x.id)); this.arts.get(f)!.setAttribute('class', `beast ${far ? 'far' : ''} ${whole ? 'whole' : ''} ${f === this.fig ? 'here' : ''}`); this.names.get(f)!.className = `fname ${far ? 'far' : ''} ${f === this.fig ? 'here' : ''}`; this.ors.get(f)!.classList.toggle('far', far); }
    for (const e of this.sq.querySelectorAll<HTMLElement>('.orw')) e.classList.toggle('far', !near[e.dataset.f as FigureId] && e.dataset.f !== this.fig); for (const e of this.sq.querySelectorAll<SVGElement>('.base')) e.classList.toggle('far', !near[e.dataset.f as FigureId] && e.dataset.f !== this.fig);
    const fr = FRAME[this.fig]; this.sq.style.setProperty('--fx', String(fr.x)); this.sq.style.setProperty('--fy', String(fr.y)); this.sq.style.setProperty('--zs', String(fr.s)); const r = this.mini.querySelector('rect')!; r.setAttribute('x', String((fr.x - fr.s / 2) * 1000)); r.setAttribute('y', String((fr.y - fr.s / 2) * 1000)); r.setAttribute('width', String(fr.s * 1000)); r.setAttribute('height', String(fr.s * 1000));
    setText(this.mini.querySelector('.mtt b')!, t(FIGURE[this.fig].name)); setText(this.mini.querySelector('.mtt small')!, t(FIGURE[this.fig].about));
  }
  /** what is chosen, in words, and the buttons */
  private panel(suggest = false): void {
    const W = S.sky, p = this.p, x = PERKS[this.sel]!, lit = p.perks.includes(x.id), free = starsLeft(p), can = this.can(x), need = x.from && !p.perks.includes(x.from) ? PERKS[x.from]! : null, other = x.not ? PERKS[x.not]! : null, swaps = !lit && !!other && p.perks.includes(other.id), more = lit ? p.perks.length - returnPerk(x.id, p.perks).length - 1 : 0, miss = x.cost - free - (swaps ? perksCost(p.perks) - perksCost(returnPerk(other!.id, p.perks)) : 0);
    const state = lit ? (this.warn === x.id ? h('p.say.bad', null, t(W.more, { n: more })) : h('p.say.on', null, h('span', { html: icon('check') }), t(W.lit))) : need ? h('p.say', null, h('span', { html: icon('lock') }), t(W.needs, { name: t(need.name) })) : swaps && can ? h('p.say', null, t(W.swap, { name: t(other!.name) })) : !can ? h('p.say', null, miss === 1 ? t(W.shortOne) : t(W.short, { n: miss })) : null;
    const go = button(lit ? t(W.putOut) : t(W.light), { kind: lit ? 'green' : 'brass', size: 'big', disabled: !lit && !can, on: () => this.press(x.id) }); go.dataset.k = 'buy'; go.dataset.left = x.id; go.removeAttribute('data-snd'); if (!lit) go.append(h('i.pricet.num', null, String(x.cost), el(icon('starSolid'))));
    const next = lightSuggested(p), sug = button(t(W.suggest), { size: 'small', disabled: !next, auto: suggest && !!next, on: () => this.suggest() }); sug.dataset.k = 'suggest'; const off = button(t(W.reset), { size: 'small', kind: this.sure ? 'red' : 'ghost', disabled: !p.perks.length, on: () => this.reset() }); off.dataset.k = 'reset';
    this.remember(() => this.side.replaceChildren(h('article.pnl.paper', { style: { '--c': FIGURE[x.figure].colour } },
      h('div.bhead', null, h('span.medal', { html: thingIcon(x.id) }), h('div', null, h('small.of', null, t(FIGURE[x.figure].name)), h('h2', null, t(x.name)), h('small.scopew', { class: x.scope }, h('span', { html: icon(x.scope === 'team' ? 'people' : 'person') }), t(x.scope === 'team' ? W.team : W.each)))),
      h('p.what', null, numbers(t(x.desc))), other ? h('p.choice', { class: swaps ? 'lit' : '' }, h('span', { html: thingIcon(other.id) }), h('span', null, h('small', null, t(W.ends)), h('b', null, t(other.name)), h('small.d', null, numbers(t(other.desc))))) : null, state, h('div.go', null, go)),
    h('div.resets', null, this.sure ? h('p', null, t(W.sure)) : null, h('div', null, sug, off))));
  }
  private pick(id: string): void { if (this.sel === id && this.fig === PERKS[id]!.figure) return; this.sel = id; this.fig = PERKS[id]!.figure; this.warn = ''; this.sure = false; this.paint(); this.panel(); }

  private press(id: string): void {
    const p = this.p, x = PERKS[id]!; if (p.perks.includes(id)) { const n = p.perks.length - returnPerk(id, p.perks).length - 1; if (n > 0 && this.warn !== id) { this.warn = id; uiBus.sound('tick'); this.panel(); return; } const q = putOut(p, id); this.warn = ''; if (q) { this.ui.store.setProfile(q); uiBus.sound(note('out', id)); this.paint(); this.panel(); } return; }
    const q = lightStar(p, id); if (!q) { uiBus.sound('deny'); const b = this.tools.get(id)!; b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); return; }
    this.ui.store.setProfile(q); this.warn = ''; this.light([id]);
  }
  private suggest(): void { const had = this.p.perks, q = lightSuggested(this.p); if (!q) { uiBus.sound('deny'); return; } this.ui.store.setProfile(q); this.light(q.perks.filter((id) => !had.includes(id))); }
  private reset(): void { if (!this.sure) { this.sure = true; this.panel(); return; } this.sure = false; const was = this.p.perks[0], q = putAllOut(this.p); if (q) { this.ui.store.setProfile(q); uiBus.sound(was ? note('out', was) : 'switch'); this.paint(); this.panel(); } }
  /** One after the other from the purse to their places; each has its own note, and the last of a figure its whole drawing. */
  private light(ids: readonly string[]): void {
    const calm = reducedMotion(), from = this.purse.firstElementChild!.getBoundingClientRect(), base = this.root.getBoundingClientRect();
    ids.forEach((id, i) => { const b = this.tools.get(id)!, x = PERKS[id]!, wait = calm ? 0 : i * 110; b.style.setProperty('--wait', `${wait + (calm ? 0 : 330)}ms`); (this.fills.get(id) as SVGElement).style.setProperty('--wait', `${wait + (calm ? 0 : 330)}ms`); b.classList.add('new'); setTimeout(() => b.classList.remove('new'), wait + 1400);
      if (!calm) { const to = b.getBoundingClientRect(), s = h('i.flystar', { html: icon('starSolid') }); this.root.append(s); const a = s.animate([{ transform: `translate(${from.left + from.width / 2 - base.left}px,${from.top + from.height / 2 - base.top}px) scale(1)`, opacity: 1 }, { transform: `translate(${to.left + to.width / 2 - base.left}px,${to.top + to.height / 2 - base.top}px) scale(.7)`, opacity: 1 }], { duration: 350, delay: wait, easing: 'cubic-bezier(.5,0,.8,.6)', fill: 'backwards' }); a.onfinish = a.oncancel = () => s.remove(); }
      setTimeout(() => { uiBus.sound(x.not ? 'star_end' as UiSound : note('lit', id)); if (x.not) { const a = this.arts.get(x.figure)!; a.classList.add('blaze'); setTimeout(() => a.classList.remove('blaze'), 1100); } }, wait + (calm ? 0 : 330)); });
    this.paint(); this.panel();
  }
}
