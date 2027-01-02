/**
 * Upper right: which wave, how far, and between waves what comes next, with the bell to call it. A strip of small leaning boxes is the whole run: the boxes with a knot give a blessing, the marked ones have a boss, and a wing under the next one says that it comes through the air.
 * The card of the next wave (docs/round4/monsters.md 12.3): what kind of wave it is · the band of the air, if anything flies: who, from where, and whether anything that stands here reaches them · what walks · the bell.
 */
import type { EnemyId, GameState, TowerId } from '@/sim/types';
import type { LevelDef } from '@/levels/types';
import { ENEMIES, RULES, earlyBonus } from '@/content';
import { draftAfter } from '@/content/growth';
import { CAMPAIGN } from '@/content/rosters';
import { TOWERS } from '@/content/towers';
import { mutatorMods } from '@/content/mutators';
import type { InputManager } from '@/core/input';
import { getLang } from '@/core/i18n';
import { airAnswer, airHelp, airTowers, flyersOf, skyLook, skySides, type Side } from '@/game/skynews';
import { aimUi } from '@/view/boards';
import { View, el, h, q, replay, setAttr, setClass, setHidden, setHtml, setText, setVar, t } from '../dom';
import { S } from '../strings';
import { pestArt } from '../pests-art';
import { icon, towerIcon, type UiIcon } from '../icons';
import { glyphHtml, uiBus } from '../widgets';

type Kinds = { enemy: EnemyId; n: number }[];
/** seconds the camera looks at a gate when asked to */ const LOOK = 1.6;
/** most pictures of what flies, and of what walks */ const FLY = 3, WALK = 6;
const kindName = (x: { enemy: EnemyId; n: number }): string => t(x.n > 1 ? ENEMIES[x.enemy].plural : ENEMIES[x.enemy].name);
/** in the middle of a Norwegian sentence they are not written large */ const low = (s: string): string => (getLang() === 'no' ? s[0].toLowerCase() + s.slice(1) : s);
/** "4 Moths and 2 Hornets" */
export const kindList = (l: Kinds, counted = true, most = 2): string => { const a = l.slice(0, most).map((x, i) => (counted ? `${x.n} ${low(kindName(x))}` : i || getLang() === 'no' ? low(t(ENEMIES[x.enemy].plural)) : t(ENEMIES[x.enemy].plural))); return a.length > 1 ? `${a.slice(0, -1).join(', ')} ${t(S.air.and)} ${a[a.length - 1]}` : (a[0] ?? ''); };
/** an arrow in a disc that points exactly there (steps of 15 degrees), and the word */
export const sideMark = (k: number, word = true): HTMLElement => { const d = skySides[k]; return h('span.sidem', { 'data-k': k }, h('i.sarr', { style: { '--a': `${Math.round((d?.deg ?? 0) / 15) * 15}deg` } }), word ? h('b', null, t(S.air.sides[d?.side ?? 'far'])) : null); };
/** picture, number, and what it is weak to and what it shrugs off */
const kindEl = (x: { enemy: EnemyId; n: number }, tag = 'li'): HTMLElement => {
  const e = ENEMIES[x.enemy]; return h(tag, { class: `kind${e.boss ? ' boss' : ''}`, title: `${t(e.name)}: ${t(e.trait)}`, 'aria-label': tag === 'li' ? `${x.n} ${kindName(x)}` : undefined }, el(pestArt(x.enemy, true)), h('span.kx', null, h('b.num', null, x.n), h('span.els', null, h('i.up', { class: e.weak, html: icon(`el_${e.weak}` as UiIcon, 'sm') }), e.tough ? h('i.dn', { class: e.tough, html: icon(`el_${e.tough}` as UiIcon, 'sm') }) : null)));
};

export class WaveBox extends View {
  private num!: HTMLElement; private of!: HTMLElement; private left!: HTMLElement; private strip!: HTMLElement; private segs: HTMLElement[] = []; private wave = -1; private endless = false; private wing = 0; private every = 0;
  constructor(private o: { def: LevelDef }) { super('wavebox'); }
  protected build(): void {
    const n = this.o.def.waveCount, mini = this.o.def.roster?.miniboss?.wave; this.wave = -1; this.wing = this.every = 0; this.num = h('b.num.wn'); this.of = h('span.wof'); this.left = h('span.wleft', { role: 'status' });
    this.segs = Array.from({ length: n }, (_, i) => h('i', { class: i + 1 === n ? 'boss' : i + 1 === mini ? 'mini' : '' }, h('i'))); this.strip = h('div.wavebars', { 'aria-hidden': 'true' }, this.segs);
    this.root.append(h('div.wh', null, h('small', null, t(S.common.wave)), this.num, this.of, this.left), this.strip);
  }
  update(s: GameState): void {
    const every = mutatorMods(s.mutators).draftEvery || RULES.draftEvery; if (every !== this.every) { this.every = every; this.segs.forEach((e, i) => setClass(e, 'knot', draftAfter(i + 1, this.segs.length, every))); }
    const endless = s.waves > 900, build = s.phase === 'build'; if (s.wave !== this.wave || endless !== this.endless) { if (this.wave >= 0) replay(this.num, 'tick'); this.wave = s.wave; this.endless = endless; setText(this.num, s.wave); setText(this.of, endless ? '' : `/${s.waves}`); setHidden(this.strip, endless); this.segs.forEach((e, i) => { setClass(e, 'done', i + 1 < s.wave); setClass(e, 'now', i + 1 === s.wave); }); }
    const seg = this.segs[s.wave - 1]; if (seg) setVar(seg, '--f', q(build || !s.waveSize ? 0 : 1 - s.waveLeft / s.waveSize, 60));
    // what we know of the next one, and no more than that
    const next = build ? s.wave : s.canCall ? s.wave + 1 : 0, wing = next && s.nextWave.some((g) => ENEMIES[g.enemy].alt > 0) ? next : 0; if (wing !== this.wing) { this.segs[this.wing - 1]?.querySelector('.wgm')?.remove(); this.segs[this.wing - 1]?.classList.remove('wing'); this.wing = wing; const e = this.segs[wing - 1]; if (e) { e.classList.add('wing'); e.append(h('span.wgm', { html: icon('wing', 'sm') })); } }
    setText(this.left, build ? '' : s.waveLeft === 1 ? t(S.hud.leftOne) : t(S.hud.left, { n: s.waveLeft })); setClass(this.root, 'fight', !build);
  }
}

/** What comes next, and the bell. Also there late in a wave, when the next one may be called on top of the stragglers. */
export class NextBox extends View {
  private head!: HTMLElement; private clock!: HTMLElement; private air!: HTMLButtonElement; private kinds!: HTMLElement; private reach!: HTMLElement; private rkey = ''; private pests!: HTMLElement; private call!: HTMLButtonElement; private txt!: HTMLElement; private bonus!: HTMLElement; private kb!: HTMLElement; private lastSec = -1; private isReady = false; private key = '';
  constructor(private o: { input: InputManager; slot: number; onReady(on: boolean): void }) { super('nextbox'); }
  get button(): HTMLElement { return this.call; }
  protected build(): void {
    this.key = this.rkey = ''; this.head = h('small'); this.clock = h('b.num.clock'); this.pests = h('ul.next', { 'aria-label': t(S.hud.next) }); this.txt = h('span'); this.bonus = h('span.num.bonus'); this.kb = h('span.kb'); this.kinds = h('span.akinds'); this.reach = h('span.areach');
    const over = (on: boolean) => (): void => { skyLook.on = on; };
    this.air = h<HTMLButtonElement>('button.airband', { tabindex: -1, title: t(S.air.look), on: { click: (e: Event) => this.look(e), pointerenter: over(true), pointerleave: over(false), focus: over(true), blur: over(false) } }, h('i.chev', null, h('i')), this.kinds, this.reach);
    this.call = h<HTMLButtonElement>('button.btn.brass.callbtn', { tabindex: -1, on: { click: () => { this.o.onReady(!this.isReady); uiBus.sound('stamp'); } } }, el(icon('bell')), this.txt, this.bonus, this.kb); this.root.append(h('div.nh', null, this.head, this.clock), this.air, this.pests, this.call); this.root.hidden = true; this.air.hidden = true;
  }
  /** a tap on the band: show me where. Never while something is being aimed */
  private look(e: Event): void { if (aimUi.l) return; const k = Number((e.target as Element).closest<HTMLElement>('[data-k]')?.dataset.k ?? this.air.querySelector<HTMLElement>('[data-k]')?.dataset.k ?? 0), d = skySides[k]; if (d) { skyLook.at = { x: d.x, z: d.z, secs: LOOK }; uiBus.sound('press'); } }
  update(s: GameState): void {
    const build = s.phase === 'build', late = s.phase === 'wave' && !!s.canCall && s.wave < s.waves, show = (build && !s.draft) || late; setHidden(this.root, !show); setClass(this.root, 'late', late); if (!show) { this.lastSec = -1; skyLook.on = false; return; }
    const sec = Math.ceil(s.buildT); setText(this.clock, late ? '' : s.buildT < 0 ? t(S.hud.calm) : `0:${String(Math.max(0, sec)).padStart(2, '0')}`); setClass(this.clock, 'soon', build && s.buildT >= 0 && s.buildT <= 5);
    if (build && sec !== this.lastSec) { if (sec <= 5 && sec > 0 && this.lastSec > 0) uiBus.sound('tick'); this.lastSec = sec; }
    this.isReady = !!s.ready[this.o.slot]; const alive = s.heroes.filter((x) => x.state !== 'gone'), wait = this.isReady && alive.length > 1, bonus = build ? earlyBonus(s) : 0;
    setText(this.txt, wait ? t(S.hud.readyN, { a: alive.filter((x) => s.ready[x.id]).length, b: alive.length }) : late ? t(S.hud.callNext) : s.buildT < 0 ? t(S.hud.start) : t(S.hud.callEarly)); setHidden(this.bonus, bonus <= 0 || wait); setText(this.bonus, `+${bonus}`); setClass(this.call, 'is-ready', wait); setHtml(this.kb, glyphHtml(this.o.input.glyph(0, 'ready')));
    const key = `${getLang()}${s.nextTheme}${s.wave}|${s.nextWave.map((g) => `${g.enemy}${g.count}.${g.path}`).join()}|${skySides.map((d) => `${d.side}${Math.round(d.deg / 15)}`).join()}`; if (this.key !== key) { this.key = key; this.fill(s, late ? s.wave + 1 : s.wave); } if (!this.air.hidden) this.answer(s);
  }
  private fill(s: GameState, wave: number): void {
    const ways = flyersOf(s.nextWave, Math.max(1, skySides.length)), m = new Map<EnemyId, number>(), sky = new Map<EnemyId, number>(); for (const g of s.nextWave) { const o = ENEMIES[g.enemy].alt > 0 ? sky : m; o.set(g.enemy, (o.get(g.enemy) ?? 0) + g.count); }
    const list = (o: Map<EnemyId, number>): Kinds => [...o].sort((a, b) => ENEMIES[b[0]].cost - ENEMIES[a[0]].cost).map(([enemy, n]) => ({ enemy, n })), walk = list(m), fly = list(sky);
    setText(this.head, this.title(s, wave)); this.head.className = `th-${s.nextTheme}`;
    this.pests.replaceChildren(...walk.slice(0, WALK).map((x) => kindEl(x))); if (walk.length > WALK) this.pests.append(h('li.more.num', null, `+${walk.length - WALK}`)); setHidden(this.pests, !walk.length);
    setHidden(this.air, !fly.length); if (!fly.length) { skyLook.on = false; return; } const from = ways.flatMap((w, k) => (w.length ? [k] : []));
    this.air.className = `airband from-${(skySides[from[0]]?.side ?? 'far') satisfies Side}`; this.kinds.replaceChildren(h('i.wgd', { html: icon('wing', 'sm') }), ...fly.slice(0, FLY).map((x) => kindEl(x, 'span')), ...(fly.length > FLY ? [h('b.num.more', null, `+${fly.length - FLY}`)] : []), h('span.froms', null, from.map((k) => sideMark(k)))); this.rkey = '';
    setAttr(this.air, 'aria-label', from.map((k) => t(S.air.aria, { side: t(S.air.sides[skySides[k]?.side ?? 'far']), kinds: kindList(ways[k], true, 9) })).join('. '));
  }
  /** can anything here hit them: a hand that stops, and what would help; or the towers that do */
  private answer(s: GameState): void {
    const a = airAnswer(s), help = a === 'none' ? airHelp(s, this.o.slot).own : a ? airTowers(s).slice(0, 3) : [], key = `${getLang()}${a}${help.join()}`; if (key === this.rkey) return; this.rkey = key; setHidden(this.reach, !a); setClass(this.air, 'none', a === 'none'); if (!a) return;
    const names = help.map((x) => t(TOWERS[x].name)).join(', '), word = a === 'none' ? t(S.air.noneYet) : a === 'little' ? t(S.air.little) : t(S.air.enough, { towers: names }); const pic = (x: TowerId): HTMLElement => h('i.tw', { html: towerIcon(x, '', 'sm'), title: t(TOWERS[x].name) });
    this.reach.className = `areach r-${a}`; this.reach.replaceChildren(h('i.rch', { html: icon(a === 'none' ? 'noreach' : 'reach', 'sm') }), ...(a === 'enough' ? [h('span.sr', null, word)] : [h('b', null, word)]), h('span.tws', { class: a === 'none' ? 'want' : '' }, help.map(pic)));
  }
  /** what kind of wave it is; a new one and a boss by name */
  private title(s: GameState, wave: number): string {
    const r = CAMPAIGN[s.levelId as keyof typeof CAMPAIGN]?.roster, th = s.nextTheme, big = [...s.nextWave].sort((a, b) => ENEMIES[b.enemy].cost - ENEMIES[a.enemy].cost)[0]?.enemy;
    const who = th === 'debut' ? r?.intro.find((x) => x.wave === wave)?.enemy : th === 'boss' ? r?.boss.enemy : th === 'miniboss' ? r?.miniboss.enemy : undefined, id = who ?? big; return t(S.themes[th], { name: id ? t(ENEMIES[id].name) : '' });
  }
}
