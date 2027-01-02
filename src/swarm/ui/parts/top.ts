/** Along the top edge: light gathered and level, the clock with the way to dawn, what the night is up to, and whoever is large enough to have a name. */
import { elementIcon } from '@/ui/icons/towers';
import { View, el, h, mmss, replay, setClass, setHidden, setHtml, setText, setVar, t } from '@/ui/dom';
import { pestPic } from '@/ui/pictures';
import { ENEMIES } from '@/content';
import { BOSS_AT, EVENTS } from '../../content/nights';
import { MARK_IDS, RESTING } from '../../content/elements';
import { FF, type Foe } from '../../types';
import { eventIcon, sign } from '../icons';
import { N } from '../strings';
import { move, type Ctx } from './ctx';

class BossBar extends View {
  private bar!: HTMLElement; private ghost!: HTMLElement; private was = 1; private lag = 1; private el!: HTMLElement; private worn = -1; id = -1;
  constructor(private f: Foe) { super('n-boss'); this.id = f.id; }
  protected build(): void {
    const E = ENEMIES[this.f.type]; this.bar = h('i.g'); this.ghost = h('i.s'); this.el = h('span.n-bel', { hidden: true });
    this.root.append(h('span.n-bpic', { html: pestPic(this.f.type, false) }), h('div', null, h('p.n-bn', null, h('b', null, E ? t(E.name) : ''), this.el), h('div.n-bbar', null, this.ghost, this.bar)));
  }
  update(f: Foe, dt: number): void { const w = f.mark ?? 0; if (w !== this.worn) { /* the element it wears; an empty ring while it takes none */ this.worn = w; const e = MARK_IDS[w]; setHidden(this.el, !w); setClass(this.el, 'rest', w === RESTING); setHtml(this.el, e ? elementIcon(e) : ''); } const v = Math.max(0, f.hp / f.maxHp); this.lag = v > this.lag ? v : Math.max(v, this.lag - dt * 0.35); move(this.bar, `scaleX(${v.toFixed(3)})`); move(this.ghost, `scaleX(${this.lag.toFixed(3)})`); if (v < this.was - 0.03) replay(this.root, 'hit'); this.was = v; setClass(this.root, 'shut', (f.flags & (FF.SHIELDED | FF.CURLED)) !== 0); }
}
export class TopEdge extends View {
  /** the middle column: clock, event, bosses; announcements hang under them */ mid!: HTMLElement;
  private fill!: HTMLElement; private lv!: HTMLElement; private clock!: HTMLElement; private left!: HTMLElement; private mark!: HTMLElement; private track!: HTMLElement; private ev!: HTMLElement; private evn!: HTMLElement; private evt!: HTMLElement; private evi!: HTMLElement; private hold!: HTMLElement; private holdF!: HTMLElement; private bosses!: HTMLElement; private bars = new Map<number, BossBar>(); private lvl = 0; private shown = 0; private done = 0;
  constructor(private c: Ctx) { super('n-top'); }
  protected build(): void {
    this.lvl = 0; this.bars.clear(); const dawn = this.c.s.dawn || 900; this.fill = h('i.n-xpf'); this.lv = h('b.num'); this.clock = h('b.num.n-clock'); this.left = h('small'); this.mark = h('i.n-you', { html: '<svg viewBox="0 0 12 14"><path d="M6 0c2.500 3.500 5 5.500 5 9a5 5 0 0 1-10 0C1 5.500 3.500 3.500 6 0Z"/></svg>' });
    this.track = h('div.n-way', null, h('i.n-line', null, h('i.n-gone')), BOSS_AT.filter((x) => x < dawn).map((x) => h('i.n-tick', { style: { left: `${(x / dawn) * 100}%` }, html: sign('skull', 'sm') })), h('i.n-sun', { html: sign('dawn', 'sm') }), this.mark); setVar(this.track, '--n', '0');
    this.evi = h('span.n-evi'); this.evn = h('b'); this.evt = h('span.num'); this.holdF = h('i'); this.hold = h('span.n-hold', { hidden: true }, this.holdF); this.ev = h('div.n-event', { hidden: true }, this.evi, this.evn, this.hold, this.evt); this.bosses = h('div.n-bosses');
    this.mid = h('div.n-mid', null, h('div.n-crow', null, this.clock), this.track, this.left, this.ev, this.bosses); this.root.append(h('div.n-xp', null, this.fill, h('i.n-xpe')), h('div.n-lv', null, h('small', null, t({ en: 'Level', no: 'Nivå' })), this.lv), this.mid);
  }
  update(dt: number): void {
    const s = this.c.s, p = s.xpNext > 0 ? Math.min(1, s.xp / s.xpNext) : 0; if (s.level !== this.lvl) { if (this.lvl && s.level > this.lvl) { replay(this.root, 'up'); this.shown = 0; } this.lvl = s.level; setText(this.lv, s.level); }
    this.shown = p < this.shown ? p : this.shown + (p - this.shown) * (1 - Math.exp(-14 * dt)); move(this.fill, `scaleX(${this.shown.toFixed(3)})`);
    const free = s.mode === 'endless' || s.time > s.dawn + 0.5; setText(this.clock, mmss(s.time)); const w = Math.min(1, s.time / (s.dawn || 900)), step = Math.floor(w * 400) / 400; if (step !== this.done) { this.done = step; move(this.track.querySelector<HTMLElement>('.n-gone')!, `scaleX(${step})`); setVar(this.track, '--w', step.toFixed(4)); } setClass(this.track, 'free', free);
    setText(this.left, s.phase === 'victory' ? t(N.dawn.title) : free ? (s.mode === 'endless' ? t(N.start.endless) : s.phase === 'play' && s.bosses.length ? t(N.hud.lastBoss) : t(N.hud.over)) : t(N.hud.toDawn, { t: mmss(Math.ceil(s.dawn - s.time)) })); setClass(this.left, 'soon', !free && s.dawn - s.time < 60);
    const e = s.event; setHidden(this.ev, !e || s.eventT <= 0); if (e) { if (this.ev.dataset.e !== e) { this.ev.dataset.e = e; setHtml(this.evi, eventIcon(e, 'sm')); setText(this.evn, t(EVENTS[e].name)); } setText(this.evt, Math.ceil(s.eventT)); setHidden(this.hold, !s.spot); if (s.spot) move(this.holdF, `scaleX(${Math.min(1, s.spot.p).toFixed(2)})`); }
    for (const id of s.bosses) { let b = this.bars.get(id); const f = foe(s.foes, id); if (!f) continue; if (!b) { b = new BossBar(f).mount(this.bosses); this.bars.set(id, b); } b.update(f, dt); }
    if (this.bars.size > s.bosses.length || (this.bars.size && !s.bosses.length)) for (const [id, b] of this.bars) if (!s.bosses.includes(id)) { b.dispose(); this.bars.delete(id); }
  }
  protected override onDispose(): void { for (const b of this.bars.values()) b.dispose(); this.bars.clear(); }
}
const foe = (l: readonly Foe[], id: number): Foe | undefined => { for (let i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return undefined; };
export { el };
