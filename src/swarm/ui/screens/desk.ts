/** The Camp: where to on the left (six islands under a moon), who goes out on the right, what is promised and the big button below, with the three signs that lead to the other pages. With `room` only the place and the night are chosen, for everybody in it. */
import { HEROES } from '@/content';
import { heroesBuilt } from '@/content/heroes';
import { el, h, mmss, t } from '@/ui/dom';
import type { MenuFlow } from '@/ui/flow';
import { icon } from '@/ui/icons';
import { photo, tintNight } from '@/ui/levels-info';
import { heroPic } from '@/ui/pictures';
import { Screen, headRow } from '@/ui/screens/screen';
import { S } from '@/ui/strings';
import { button } from '@/ui/widgets';
import { FIGURES, MASTERY_MAX, masteryOf, masteryText } from '../../content/figures';
import { META } from '../../content/meta';
import { NIGHTS, nightOpen, rulesOf, twist } from '../../content/nights';
import { VOWS_BY } from '../../content/vows';
import { WEAPONS } from '../../content/weapons';
import { plainStats } from '../../sim/stats';
import { hasStage } from '../../stages';
import { STAGE_IDS, type HeroId, type StageId, type SwarmMode } from '../../types';
import { nightAbility } from '../abilities';
import { big, weaponName } from '../book';
import { bigMoon, cloudArt, dropIcon, isleArt, metaIcon, moonArt, passiveIcon, placeArt, rimArt, shrineIcon, sign, starArt, uiIcon, ultIcon, vowIcon, weaponIcon } from '../icons';
import { ERRANDS, STAGE_NAMES, daily, errandFor, how, isDone, openFigures, openStages, readStages, stageDef, today, type Daily, type ErrandDef } from '../rules';
import { N } from '../strings';
import { AlbumScreen, found } from './album';
import { BoxScreen, purse, within } from './box';
import { ErrandScreen, count, near } from './errands';
import { VowScreen, vowCount, vowPay } from './vows';

/** the islands along the arc: middle of the picture and its width, in per cent, and the middle on a narrow phone; who lies to the left, to the right, above and below. The Night Palace hangs by itself under the top of it. */
const ARC: Record<StageId, [x: number, y: number, w: number, mx: number, my: number, left: string, right: string, up: string, down: string]> = {
  meadow: [13, 59, 20, 18, 68, '', 's-pines', '', 's-attic'], pines: [32, 33, 18, 19, 31, 's-meadow', 's-fells', '', 's-attic'], fells: [50, 22, 18, 48, 15, 's-pines', 's-dunes', '', 's-attic'],
  dunes: [68, 34, 18, 80, 39, 's-fells', 's-cinders', 's-daily', 's-attic'], cinders: [87, 60, 20, 82, 74, 's-dunes', 's-daily', 's-daily', 's-attic'], attic: [50, 65, 22, 50, 56, 's-meadow', 's-cinders', 's-fells', ''],
};
export class DeskScreen extends Screen {
  private hero: HeroId; private color: number; private stage: StageId; private night: number; private mode: SwarmMode = 'night'; private vows: string[]; private date = today(); private day: Daily = daily(this.date);
  constructor(private f: MenuFlow, private room = false) {
    super(f.ui, `page nd-page nd-desk${room ? ' room' : ''}`); const d = f.ui.store.data, p = d.swarm, figs = openFigures(p), st = openStages(p), n = room && f.o.lobby ? f.o.lobby.state.night : { ...p.last, mode: 'night' as SwarmMode };
    this.hero = figs.includes(p.last.hero) ? p.last.hero : figs.includes(d.hero) ? d.hero : figs[0]; this.color = d.color; this.stage = st.includes(n.stage) && hasStage(n.stage) ? n.stage : 'meadow'; /* the last one was won: the next is laid out */ this.night = Math.max(1, Math.min(!room && p.nights[n.stage] === n.night ? n.night + 1 : n.night, nightOpen(p, this.stage))); this.mode = n.mode === 'endless' ? 'endless' : 'night'; this.vows = [...n.vows]; tintNight(this.stage);
    void readStages().then(() => { if (!this.alive || this.root.hidden) return; const early = (document.activeElement as HTMLElement | null)?.dataset?.k === 'back'; this.rebuild(); if (early) this.ui.nav.focusFirst(); });
  }
  override onReturn(): void { this.rebuild(); }
  private get place(): StageId { return this.mode === 'daily' ? this.day.stage : this.stage; }
  private go(): void {
    const n = this.mode === 'daily' ? { stage: this.day.stage, night: this.day.night, mode: this.mode, vows: this.day.vows } : { stage: this.stage, night: this.night, mode: this.mode, vows: this.vows };
    if (this.room) { this.f.o.lobby?.setNight(n); this.keep(); this.close(); return; } this.keep(); this.f.setHero(this.hero, this.color); this.close();
    this.f.beginSwarm({ ...n, ...(this.mode === 'daily' ? { seed: this.day.seed, date: this.date, hero: this.day.hero } : { hero: this.hero /* a figure can be open here and not in the tower defence: what the save says of it is set right behind us */ }) });
  }
  private keep(): void { if (this.mode !== 'daily') this.ui.store.update((d) => { d.swarm.last = { stage: this.stage, night: this.night, hero: this.hero, vows: [...this.vows] }; }); }
  protected build(): void {
    const D = N.desk, p = this.ui.store.data.swarm;
    const place = openStages(p).includes(this.place) || this.mode === 'daily', built = hasStage(this.place) && !!stageDef(this.place), fig = openFigures(p).includes(this.hero) || this.mode === 'daily', ok = built && place && (this.room || fig), v = this.mode === 'daily' ? this.day.vows : this.vows;
    const start = button(t(this.room ? D.choose : D.start), { kind: 'brass', size: 'big', icon: this.room ? 'check' : 'moon', auto: true, disabled: !ok, snd: 'tie', on: () => this.go() }); start.dataset.k = 'go'; start.dataset.left = 'vows'; start.dataset.up = this.mode === 'endless' ? 'end' : this.mode === 'daily' ? 's-daily' : 'n' + this.night;
    const pay = Math.round(rulesOf({ stage: this.place, night: this.mode === 'daily' ? this.day.night : this.night, vows: v }).pay * 100) / 100;
    this.root.append(headRow(t(this.room ? D.arena : D.title), () => { this.keep(); this.close(); }, this.room ? null : purse(p.gold), this.room ? undefined : t(D.sub)), h('div.nd-dgrid', null, this.where(), this.room ? null : this.who()), h('div.foot.nd-foot', null, this.room ? null : this.signs(),
      h('button.nd-vowb', { 'data-k': 'vows', 'data-right': 'go', 'data-snd': 'open', disabled: this.mode === 'daily', class: v.length ? 'some' : '', on: { click: () => this.ui.open(new VowScreen(this.ui, this.vows, (x) => { this.vows = x; })) } }, v.length ? h('span.nd-vis', null, v.map((x) => el(vowIcon(x)))) : h('span.nd-vis', null, el(sign('vow'))), h('span', null, h('b', null, vowCount(v.length)), h('small', null, this.mode === 'daily' ? v.map((x) => t(VOWS_BY[x].name)).join(', ') : v.length ? t(D.pay, { n: vowPay(v) }) : t(D.vowsSub)))),
      h('p.nd-pay', { title: t(N.report.gold) }, el(dropIcon('coin', 'sm')), t(D.payX, { n: t({ en: String(pay), no: String(pay).replace('.', ',') }) })), start));
  }
  /** Knapsack, quests, Chronicle: how far one has come in each, and a mark where something waits */
  private signs(): HTMLElement {
    const D = N.desk, p = this.ui.store.data.swarm, w = within(p), nr = near(p, 0.8).length, steps = Object.values(p.meta).reduce((a, b) => a + b, 0), all = found(this.ui);
    const nav = (k: string, ic: string, label: string, n: number, m: number, mark: number, title: string, on: () => void): HTMLElement => h('button.nd-nav', { 'data-k': k, 'data-snd': 'open', title: mark ? title : label, on: { click: on } }, h('span', { html: ic }), h('div', null, h('b', null, label), h('small.num', null, `${n}/${m}`)), mark ? h('i.num', { 'aria-label': title }, mark > 9 ? '9+' : String(mark)) : null);
    return h('div.nd-navs', null, nav('box', sign('sack'), t(D.box), steps, META.reduce((a, x) => a + x.max, 0), w, w === 1 ? t(D.affordable1) : t(D.affordable, { n: w }), () => this.ui.open(new BoxScreen(this.ui))), nav('errands', sign('slab'), t(D.errands), ERRANDS.filter((e) => isDone(p, e.id)).length, ERRANDS.length, nr, t(D.errandsNear, { n: nr }), () => this.ui.open(new ErrandScreen(this.ui))), nav('album', sign('book'), t(D.album), all.n, all.m, 0, '', () => this.ui.open(new AlbumScreen(this.ui))));
  }
  // ------------------------------------------------------------------------------------------------ who
  private who(): HTMLElement {
    const D = N.desk, p = this.ui.store.data.swarm, isDay = this.mode === 'daily', hero = isDay ? this.day.hero : this.hero, open = openFigures(p), F = FIGURES[hero], c = HEROES[hero], lit = open.includes(hero) || isDay, rec = p.heroes[hero], m = masteryOf(rec?.xp ?? 0), pc = `var(--p${this.color})`, W = F.weapon, all = heroesBuilt(), abil = nightAbility(hero), st = plainStats(); F.stats(st, 1);
    const figs = h('div.nd-figs', { role: 'radiogroup', 'aria-label': t(D.figure), style: { '--c': String(all.length > 6 ? 5 : all.length), '--all': String(all.length) } }, all.map((id) => h('button', { role: 'radio', 'aria-checked': String(id === hero), disabled: isDay && id !== hero, 'aria-label': t(HEROES[id].name), title: t(HEROES[id].name), class: open.includes(id) ? '' : 'locked', 'data-k': 'f-' + id, 'data-snd': 'dial', on: { click: () => { this.hero = id; this.rebuild(); } } }, h('span.mc', { style: { '--pc': id === hero ? pc : 'var(--ink-4)' }, html: heroPic(id) }), open.includes(id) ? null : h('i.nd-lk', { html: icon('lock', 'sm') }))));
    const line = (ic: string, l: string, x: string, sub = ''): HTMLElement => h('li', null, h('span.abi', { html: ic }), h('div', null, h('small', null, l), h('b', null, x), sub ? h('p', null, sub) : null));
    const worn = rec?.trait ?? 0, trait = (i: 1 | 2): HTMLElement => { const q = F.traits[i - 1], can = m.level >= q.at, on = worn === i; return h('button.nd-trait', { 'aria-pressed': String(on), disabled: !can || !lit, 'data-k': 'tr' + i, 'data-snd': 'switch', title: t(q.desc), on: { click: () => { this.ui.store.update((d) => { const r = (d.swarm.heroes[hero] ??= { xp: 0, trait: 0, dawns: 0, best: 0 }); r.trait = on ? 0 : i; }); this.rebuild(); } } }, h('i.nd-tick', { html: on ? icon('check', 'sm') : can ? '' : icon('lock', 'sm') }), h('span', null, h('b', null, t(q.name), can ? null : h('small', null, t(D.atLevel, { n: q.at }))), h('span', null, t(q.desc)))); };
    const lock = lit ? null : this.locked(t(how('figure', hero)), errandFor('figure', hero));
    const bust = h('div.nd-bust', { style: { '--pc': pc }, class: lit ? '' : 'dark' }, h('i.rays'), h('div.nd-bpic', { html: heroPic(hero) }));
    const ribbons = h('div.ribbons', { role: 'radiogroup', 'aria-label': t(D.colour) }, [0, 1, 2, 3].map((i) => h('button', { role: 'radio', 'aria-checked': String(i === this.color), 'aria-label': t(S.hero.colours[i]), title: t(S.hero.colours[i]), 'data-k': 'c' + i, 'data-snd': 'switch', style: { '--pc': `var(--p${i})` }, on: { click: () => { this.color = i; this.rebuild(); } } })));
    const num = (ic: string, l: string, v: string): HTMLElement => h('div', { title: l }, h('dt', null, el(ic), h('span', null, l)), h('dd.num', null, v));
    const head = h('div.nd-pass', null, bust, h('div', null, h('h2', null, t(c.name)), h('p.nd-line', null, t(c.desc)), h('dl.nd-hs', null, num(sign('heart', 'sm'), t(D.health), String(F.hp)), num(passiveIcon('slippers', 'sm'), t(D.pace), `${Math.round((F.speed / 6) * 100)}\u00a0%`), num(passiveIcon('thimble', 'sm'), t(N.stats.armour), String(st.armour))),
      h('div.nd-ms', { title: t(masteryText) }, h('small', null, t(D.mastery, { n: m.level })), h('div.nd-xbar', null, h('i', { style: { transform: `scaleX(${m.level >= MASTERY_MAX || !m.need ? 1 : (m.into / m.need).toFixed(3)})` } })), ribbons)));
    return h('section.nd-who', null, figs, head, h('article.pnl.paper.nd-figp', null, h('div.scroll.cue', null, lock, h('ul.nd-abl', null, line(weaponIcon(W), t(D.weapon), t(weaponName(W)), t(WEAPONS[W].desc)), abil ? line(uiIcon(abil.icon), t(D.ability), t(abil.name), t(abil.desc)) : null, line(ultIcon(hero), t(D.great), t(F.ult.name), t(F.ult.desc))), h('p.nd-always', null, h('small', null, t(D.trait)), t(F.trait)), h('h3', null, t(D.traits), h('small', null, t(D.wear))), trait(1), trait(2))));
  }
  private locked(text: string, e: ErrandDef | null = null): HTMLElement { return h('div.nd-locked', null, el(icon('lock')), h('div', null, h('small', null, t(N.desk.opensWith)), h('p', null, text, e && !e.secret && e.goal > 1 ? h('b.num', null, ` ${count(this.ui.store.data.swarm, e).replace(/ /g, '\u00a0')}`) : null))); }
  // ------------------------------------------------------------------------------------------------ where
  private where(): HTMLElement {
    const D = N.desk, p = this.ui.store.data.swarm, open = openStages(p), at = this.place, isDay = this.mode === 'daily', def = stageDef(at), built = hasStage(at) && !!def, lit = open.includes(at) || isDay, b = p.best[at], won = p.nights[at] ?? 0, top = nightOpen(p, at), end = p.endless[at], sec = p.secrets.includes(at), best = p.daily[this.date];
    const isle = (id: StageId): HTMLElement => {
      const o = open.includes(id) && hasStage(id), k = p.nights[id] ?? 0, [x, y, w, mx, my, left, right, up, down] = ARC[id], pic = h('i.nd-top', { html: placeArt(id) }); photo(pic, id);
      return h('button.nd-stp', { role: 'radio', 'aria-checked': String(id === at), 'aria-label': t(STAGE_NAMES[id]), class: o ? '' : 'locked', style: { '--x': `${x}%`, '--y': `${y}%`, '--w': String(w), '--mx': `${mx}%`, '--my': `${my}%` }, 'data-k': 's-' + id, 'data-left': left || 's-' + id, 'data-right': (right === 's-daily' && this.room ? '' : right) || 's-' + id, 'data-up': (up === 's-daily' && this.room ? '' : up) || null, 'data-down': down || null, 'data-snd': 'dial', on: { click: () => { this.stage = id; if (isDay) this.mode = 'night'; this.night = Math.min(10, nightOpen(p, id)); if (this.mode === 'endless' && !(k > 0)) this.mode = 'night'; tintNight(id); this.rebuild(); } } },
        h('span.nd-isle', null, el(isleArt(id)), pic), h('b', null, h('span', null, t(STAGE_NAMES[id]))), o ? k ? h('i.nd-won.num', { title: `${t(D.won)}: ${k}` }, k >= 10 ? el(sign('crown', 'sm')) : `${k}/10`) : null : h('i.nd-lk', { html: icon('lock', 'sm') }));
    };
    const arc = h('div.nd-arc', { class: isDay ? 'day' : '' }, el(starArt()), el(bigMoon(isDay ? 10 : won)), el(cloudArt(true)), el(cloudArt()), el(rimArt()), h('div.nd-stps', { role: 'radiogroup', 'aria-label': t(D.arena) }, STAGE_IDS.map(isle), this.room ? null : h('button.nd-stp.day', { role: 'radio', 'aria-checked': String(isDay), 'data-k': 's-daily', 'data-left': 's-fells', 'data-down': 's-cinders', 'data-snd': 'dial', on: { click: () => { this.mode = 'daily'; tintNight(this.day.stage); this.rebuild(); } } }, h('span.nd-dayi', { html: sign('day') }), h('b', null, h('span', null, t(D.daily))), best ? h('i.nd-won', { html: icon('check', 'sm') }) : null)));
    const badge = (ic: string, s: string, cls = '', title = ''): HTMLElement => h('li', { class: cls, title: title || null }, el(ic), h('span', null, s));
    const about = h('div.nd-about', { class: lit && built ? '' : 'dark' }, h('div', null, h('h2', null, t(STAGE_NAMES[at]), h('small.latin', null, isDay ? t(D.daily) : def ? t(def.place) : ' ')), !built ? h('p', null, t(D.building)) : !lit ? this.locked(t(how('stage', at))) : h('p', null, isDay ? [t(D.dailyDesc), ' ', t(this.day.line)] : t(def.blurb))),
      built && lit ? h('ul.nd-marks', null, isDay ? badge(sign('medal', 'sm'), best ? t(D.dailyBest, { n: big(best) }) : t(D.dailyNone, { n: this.day.gold })) : badge(sign('time', 'sm'), b ? t(D.best, { t: mmss(b.time), n: b.level }) : t(D.never)), !isDay && end ? badge(icon('moon', 'sm'), t(D.bestEndless, { t: mmss(end.time) })) : null, badge(shrineIcon('secret', 'sm'), t(sec ? D.secret : D.secretNot), sec ? '' : 'dim'), badge(icon('warn', 'sm'), t(def.trick.name), '', t(def.trick.desc))) : null);
    const n = isDay ? this.day.night : this.night, tw = this.mode === 'endless' ? { name: D.endless, desc: D.endlessDesc } : twist(n), can = won > 0;
    const moons = h('div.nd-moons', { role: 'radiogroup', 'aria-label': t(D.nights) }, NIGHTS.map((x) => { const o = isDay ? x.n === n : lit && built && x.n <= top, w = x.n <= won; return h('button', { role: 'radio', 'aria-checked': String(this.mode !== 'endless' && x.n === n), 'aria-label': `${t(D.nightOf, { n: x.n })}. ${t(x.name)}${w ? `. ${t(D.won)}` : ''}`, disabled: !o, title: o ? t(x.name) : t(D.nightLock, { n: x.n - 1 }), class: w ? 'won' : '', 'data-k': 'n' + x.n, 'data-down': 'go', 'data-snd': 'dial', on: { click: () => { this.night = x.n; if (this.mode === 'endless') this.mode = 'night'; this.rebuild(); } } }, h('span', { html: moonArt(w ? 10 : 0) }), h('b.num', null, String(x.n))); }),
      h('button.end', { role: 'radio', 'aria-checked': String(this.mode === 'endless'), disabled: !can || isDay, title: t(can ? D.endlessDesc : D.endlessLock), 'data-k': 'end', 'data-down': 'go', 'data-snd': 'dial', on: { click: () => { this.mode = 'endless'; this.rebuild(); } } }, h('span', { html: icon(can ? 'infinity' : 'lock', 'sm') }), h('b', null, t(D.endless))));
    return h('section.nd-where', null, arc, about, moons, h('p.nd-tw', { role: 'status' }, h('b', null, this.mode === 'endless' ? t(tw.name) : `${t(N.start.title, { n })}: ${t(tw.name)}`), h('span', null, t(tw.desc))));
  }
}
