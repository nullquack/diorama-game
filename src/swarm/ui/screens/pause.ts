/** The night waits: what to do on the left, everything one carries on the right, and a sheet that explains whatever is pointed at. */
import { ENEMIES, HEROES } from '@/content';
import { el, h, mmss, setHtml, t } from '@/ui/dom';
import { icon, playerSign } from '@/ui/icons';
import type { LobbyError } from '@/ui/lobby-api';
import { heroPic } from '@/ui/pictures';
import { inviteCard } from '@/ui/screens/invite';
import { Screen } from '@/ui/screens/screen';
import { SettingsScreen } from '@/ui/screens/settings';
import { S } from '@/ui/strings';
import type { UI } from '@/ui';
import { button, uiBus, type BtnOpts } from '@/ui/widgets';
import { tintNight } from '@/ui/levels-info';
import { FIGURES } from '../../content/figures';
import { PASSIVES } from '../../content/passives';
import { RELICS } from '../../content/relics';
import { WEAPONS } from '../../content/weapons';
import { VOWS_BY } from '../../content/vows';
import type { SwarmHero } from '../../types';
import type { NightPauseOptions } from '../api';
import { MAX_PASSIVE, MAX_WEAPON, big, heroName, hopes, passiveName, playerName, relicName, statGroups, tooEarly, weaponName } from '../book';
import { passiveIcon, relicIcon, sign, uiIcon, ultIcon, weaponIcon } from '../icons';
import { STAGE_NAMES } from '../rules';
import { N } from '../strings';
import { pips } from '../parts/bag';

type Tab = 'bag' | 'numbers' | 'invite';
export class NightPause extends Screen {
  private sure: 'restart' | 'quit' | 'room' | null = null; private tab: Tab = 'bag'; private busy = false; private err = ''; private code = ''; private off: (() => void) | null = null; private who = ''; private went = false; private clock = 0; private sheet!: HTMLElement; private shown = '';
  constructor(ui: UI, private o: NightPauseOptions) { super(ui, 'page pause nd-page'); tintNight(o.stage.id); this.watch(); this.clock = window.setInterval(() => { if (this.alive && !this.root.hidden && !this.busy && this.goesOn !== this.went) this.rebuild(); }, 400); }
  private get online(): boolean { return this.o.online || !!this.code; }
  private get company(): boolean { return this.o.lobby ? this.o.lobby.state.players.filter((p) => !p.away).length > 1 : this.o.online; }
  /** friends are playing, so nothing stops for us */ private get goesOn(): boolean { return this.online && (this.company || !this.o.isHost); }
  private watch(): void { this.off ??= this.o.lobby?.onChange(() => { const k = this.o.lobby!.state.players.map((p) => p.id + p.name + p.hero + (p.away ? 'x' : '')).join(); if (this.alive && this.tab === 'invite' && k !== this.who && !this.root.hidden) { this.who = k; this.rebuild(); } }) ?? null; }
  protected override onDispose(): void { this.off?.(); clearInterval(this.clock); }
  private resume(): void { this.close(); this.o.onResume(); }
  private async invite(): Promise<void> { this.sure = null; this.tab = 'invite'; const have = this.o.lobby?.state.status === 'open' ? this.o.lobby.state.code : ''; if (have || !this.o.onInvite) { this.code = have; this.rebuild(); return; } const open = this.o.onInvite; this.busy = true; this.err = ''; this.rebuild(); try { this.code = await open(); this.watch(); uiBus.sound('tie'); } catch (e) { this.err = (e as Error).message; uiBus.sound('deny'); } this.busy = false; if (this.alive) this.rebuild(); }
  protected build(): void {
    const { state: s, stage } = this.o, P = N.pause, me = s.heroes[this.o.slot]; this.went = this.goesOn; const row = (label: string, o: BtnOpts & { k: string }): HTMLElement => { const b = button(label, o); b.dataset.k = o.k; return b; };
    const ask = (k: 'restart' | 'quit' | 'room', f: () => void) => (): void => { if (this.sure === k) { this.close(); f(); } else { this.sure = k; uiBus.sound('deny'); this.rebuild(); } };
    const vows = s.vows.map((v) => VOWS_BY[v]).filter(Boolean);
    this.root.append(h('section.pmenu', null, h('h1', null, t(this.went ? P.titleOn : P.title)), h('p.when', null, `${t(STAGE_NAMES[stage.id])} · ${s.mode === 'endless' ? t(N.start.endless) : s.mode === 'daily' ? t(N.start.daily) : t(N.start.title, { n: s.night })} · ${mmss(s.time)}`), h('p.pstate', { class: this.went ? 'on' : '', role: 'status' }, t(this.went ? P.goesOn : P.stands)),
      h('div.stackb', null, row(t(P.resume), { k: 'resume', kind: 'brass', size: 'big', icon: 'play', auto: true, back: true, on: () => this.resume() }),
        this.o.onInvite || this.o.lobby ? row(t(S.lobby.invite), { k: 'invite', icon: 'invite', cls: this.tab === 'invite' ? 'cur' : '', on: () => { if (this.tab === 'invite' && !this.busy && !this.err) { this.tab = 'bag'; this.rebuild(); } else void this.invite(); } }) : null,
        row(t(P.settings), { k: 'settings', icon: 'gear', on: () => this.ui.open(new SettingsScreen(this.ui)) }),
        this.o.onRestart && !this.company ? row(t(this.sure === 'restart' ? P.restartSure : P.restart), { k: 'restart', kind: this.sure === 'restart' ? 'red' : 'green', icon: 'reroll', on: ask('restart', this.o.onRestart) }) : null,
        this.o.onLobby && this.company ? row(t(this.sure === 'room' ? P.roomSure : P.room), { k: 'room', kind: this.sure === 'room' ? 'red' : 'green', icon: 'people', on: ask('room', this.o.onLobby) }) : null,
        row(t(this.sure === 'quit' ? (this.online && this.company ? P.quitSureOnline : P.quitSure) : this.online && this.company ? P.quitOnline : P.quit), { k: 'quit', kind: this.sure === 'quit' ? 'red' : 'green', icon: 'home', on: ask('quit', this.o.onQuit) })),
      vows.length ? h('ul.nd-vowline', { 'aria-label': t(N.desk.vows) }, vows.map((v) => h('li', { title: t(v.desc) }, el(uiIcon('lock', 'sm')), t(v.name)))) : null),
      this.tab === 'invite' ? this.inviting() : me ? this.bag(me) : h('div'));
  }
  private bag(x: SwarmHero): HTMLElement {
    const P = N.pause, early = tooEarly(this.o.state.time, x), all = Math.max(1, x.weapons.reduce((a, w) => a + w.damage, 0)), top = Math.max(1, ...x.weapons.map((w) => w.damage)), H = hopes(x), F = FIGURES[x.hero]; this.sheet = h('div.nd-sheetb.pnl.paper', { role: 'status', 'aria-live': 'polite' });
    /** a thing one can point at; its words come up in the sheet below */
    const thing = (key: string, cls: string, words: () => Node[], kids: Node[], label: string): HTMLButtonElement => { const show = (): void => { if (this.shown === key) return; this.shown = key; this.sheet.replaceChildren(...words()); for (const b of this.root.querySelectorAll('.nd-th.cur')) b.classList.remove('cur'); b.classList.add('cur'); }; const b = h<HTMLButtonElement>('button.nd-th', { class: cls, 'aria-label': label, 'data-k': key, 'data-snd': 'dial', on: { click: show, focus: show, pointerenter: (e: PointerEvent) => { if (e.pointerType === 'mouse') show(); } } }, kids); (b as unknown as { show(): void }).show = show; return b; };
    const words = (ic: string, title: string, kind: string, text: string, more: (Node | string | null)[] = []): Node[] => [h('span.nd-shp', { html: ic }), h('div', null, h('small.latin', null, kind), h('b.disp', null, title), h('p', null, text), more.length ? h('div.nd-shm', null, more) : null)];
    const ws = x.weapons.map((w, i) => { const d = WEAPONS[w.id], q = H[i], name = t(weaponName(w.id, w.evolved)), hint = w.evolved ? null : h('span.nd-hope', { class: q.ready ? 'ready' : q.have ? 'have' : '' }, el(passiveIcon(q.pal, 'sm')), h('span', null, q.ready ? (early ? t(P.readyAt, { t: early }) : t(P.ready)) : q.have ? t(P.needLevel) : t(P.needPal, { name: t(q.palName) })));
      return thing('w-' + w.id, `wide${w.evolved ? ' evo' : ''}`, () => words(weaponIcon(w.id, w.evolved), name, w.evolved ? `${t(N.cards.kind.evolve)} · ${t(d.name)}` : `${t(N.cards.kind.weapon)} · ${t(N.cards.levelTo, { n: w.level })}`, t(w.evolved ? d.evo.desc : d.desc), w.evolved ? [] : [h('span.nd-shl', null, el(weaponIcon(w.id, true, 'sm')), t(P.becomes, { name: t(q.into) }), ' ', q.ready ? t(early ? P.tooEarly : P.ready, { t: early }) : `${t(P.needs)} ${[w.level < MAX_WEAPON ? t(P.level8) : '', q.have ? '' : t(q.palName)].filter(Boolean).join(` ${t(N.cards.and)} `)}`)]),
        [h('span.nd-ti', { html: weaponIcon(w.id, w.evolved) }), h('span.nd-tt', null, h('b', null, name), w.evolved ? h('small.gold', null, t(N.cards.kind.evolve)) : pips(w.level, MAX_WEAPON, 'lg')), h('span.nd-dmg', null, h('b.num', null, big(w.damage)), h('small', null, `${Math.round((w.damage / all) * 100)}\u00a0%`), h('i', { style: { '--p': (w.damage / top).toFixed(3) } })), hint].filter((n): n is HTMLElement => !!n), `${name}. ${big(w.damage)}`); });
    const ps = x.passives.map((p) => { const d = PASSIVES[p.id], n = t(passiveName(p.id)); return thing('p-' + p.id, 'tok', () => words(passiveIcon(p.id), n, `${t(N.cards.kind.passive)} · ${t(N.cards.levelTo, { n: p.level })}`, t(d.desc), [h('span.nd-shl', null, d.levels.slice(0, p.level).map((l) => t(l)).filter((v, i, a) => a.indexOf(v) === i).join(' · '))]), [h('span.nd-ti', { html: passiveIcon(p.id) }), pips(p.level, MAX_PASSIVE)], n); });
    const rs = x.relics.map((id) => { const d = RELICS[id], n = t(relicName(id)); return thing('r-' + id, 'tok rel', () => words(relicIcon(id), n, t(N.cards.kind.relic), d ? t(d.desc) : '', d ? [h('em', null, t(d.note))] : []), [h('span.nd-ti', { html: relicIcon(id) })], n); });
    const fig = thing('fig', 'figb', () => words(heroPic(x.hero), t(F.ult.name), `${t(HEROES[x.hero].name)} · ${t(N.stats.ult)}`, t(F.ult.desc), [h('span.nd-shl', null, el(ultIcon(x.hero, 'sm')), t(F.trait))]), [h('span.mc', { style: { '--pc': `var(--p${x.color})` }, html: heroPic(x.hero) }), h('span.nd-tt', null, h('b', null, playerName(x)), h('small', null, `${Math.ceil(Math.max(0, x.hp))} / ${Math.round(x.maxHp)}`))], playerName(x));
    const nums = h('dl.nd-sums', null, ([[sign('skull', 'sm'), t(N.hud.kills), big(x.kills)], [sign('gold', 'sm'), t(N.hud.gold), big(x.gold)], [sign('heart', 'sm'), t(P.healed), big(x.healed)], [uiIcon('shield', 'sm'), t(P.taken), big(x.taken)]] as const).map(([ic, l, v]) => h('div', { title: l }, h('dt', null, el(ic), h('span.sr', null, l)), h('dd.num', null, v))));
    const tabs = h('div.seg.nd-tabs', { role: 'tablist' }, (['bag', 'numbers'] as const).map((k) => h('button', { role: 'tab', 'aria-checked': String(this.tab === k), 'aria-selected': String(this.tab === k), 'data-k': 't-' + k, 'data-snd': 'switch', on: { click: () => { this.tab = k; this.rebuild(); } } }, t(k === 'bag' ? P.tabBag : P.tabNumbers))));
    const hurt = this.o.state.stats.hurtBy?.[x.id];
    const body = this.tab === 'numbers' ? h('div.nd-nums', null, statGroups(x).map((g) => h('section', null, h('h3', null, g.title === N.stats.might_ ? t(N.stats.might_) : t(g.title)), h('dl.nd-stats', null, g.rows.map((r) => h('div', { class: r.better > 0 ? 'up' : r.better < 0 ? 'dn' : '' }, h('dt', null, el(r.icon), t(r.label)), h('dd.num', null, r.value)))))), hurt ? h('p.nd-hurtby', null, t(P.hurtBy, { name: t(ENEMIES[hurt]?.name ?? { en: '', no: '' }).toLowerCase() })) : null)
      : h('div.nd-bagp', null, h('section.nd-wcol', null, h('h3', null, t(N.hud.weapons), h('small', null, t(P.damage))), h('div.nd-wl', null, ws)), h('section.nd-pcol', null, h('h3', null, t(N.hud.passives)), h('div.nd-toks', null, ps.length ? ps : h('p.quiet', null, t(P.none))), h('h3', null, t(N.hud.relics)), h('div.nd-toks', null, rs.length ? rs : h('p.quiet', null, t(P.none))), this.sheet));
    this.shown = ''; const first = ws[0] ?? fig; if (this.tab === 'bag') queueMicrotask(() => { if (this.alive && !this.shown) (first as unknown as { show(): void }).show(); });
    return h('div.nd-bagw', null, h('header.nd-bagh', null, fig, nums, tabs), body);
  }
  private inviting(): HTMLElement {
    const L = S.lobby, e = (this.err in S.errors ? this.err : 'unknown') as LobbyError, st = this.o.lobby?.state;
    if (this.busy) return h('aside.pside.pinv', { role: 'status' }, h('h2', null, t(L.inviteOpening)), h('i.dotsrun', null, h('i'), h('i'), h('i')), h('p', null, t(L.patience)));
    if (this.err) return h('aside.pside.pinv', { role: 'alert' }, h('h2', null, t(S.errors[e])), h('p', null, t(S.help[e])), st?.advice ? h('p', null, t(st.advice)) : null, button(t(L.retry), { kind: 'brass', on: () => void this.invite() }));
    const seat = (id: string): number | undefined => this.o.state.heroes.find((x) => x.playerId === id)?.id, code = this.code || st?.code || '';
    return h('aside.pside.pinv.scroll', null, h('h2', null, t(L.invite)), h('p', null, t(L.inviteSub)), inviteCard(code, false, this.ui.store.data.name), st ? h('ul.inhere', null, st.players.map((p, i) => h('li', { style: { '--pc': `var(--p${p.color})` } }, h('span.mc', { html: heroPic(p.hero) }), h('b', null, el(playerSign(seat(p.id) ?? p.slot ?? i)), p.name)))) : null, st && st.players.length > 1 ? null : h('p.quiet', null, t(L.inviteWait)));
  }
}
export { icon, heroName, setHtml };
