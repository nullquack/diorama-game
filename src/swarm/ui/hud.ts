/**
 * The interface over a night. Mounted by the glue (src/swarm/run.ts, quickrun.ts): everything it needs comes in through the options, everything the player decides goes out through `send`.
 * Everything hugs the edges; the middle belongs to the Warden. `update` runs every frame and writes only what has changed: transforms, words, a few variables. It never measures the page.
 */
import '@/ui/style';
import './icons/icons.css';
import './style/hud.css';
import './style/cards.css';
import type { InputManager } from '@/core/input';
import { PLAYER_COLORS } from '@/core/palette';
import type { UI } from '@/ui';
import { CountUp, View, h, replay, setClass, setHidden, setText, setVar, t } from '@/ui/dom';
import { icon, playerSign } from '@/ui/icons';
import { installPatterns } from '@/ui/patterns';
import { heroPic } from '@/ui/pictures';
import { rootSize } from '@/ui/scale';
import { uiBus } from '@/ui/widgets';
import type { StageDef } from '../stages/types';
import type { SwarmCommand, SwarmEvent, SwarmHero, SwarmState } from '../types';
import { big, pestName, playerName } from './book';
import { abilityClock } from './abilities';
import { Hand } from './cards';
import { ChestStage } from './chest';
import { installInks, sign } from './icons';
import { Bag } from './parts/bag';
import { canBeHelped, isTouch, mine, type Ctx } from './parts/ctx';
import { Buffs, MeCard, Thumbs } from './parts/me';
import { Announce, CutIn, Fate, Hints, Slips, evolvedNews } from './parts/news';
import { TopEdge } from './parts/top';
import { WorldMarks } from './parts/world';
import { STAGE_NAMES } from './rules';
import { Stall, Waiting } from './stall';
import { N } from './strings';

export interface SwarmHudOptions { ui: UI | null; root: HTMLElement; state: SwarmState; stage: StageDef; slot: number; input: InputManager | null; net: boolean; send(c: SwarmCommand): void; /** where a world place is on the screen (px), for names, arrows and numbers */ project(x: number, y: number, z: number): { x: number; y: number; on: boolean }; /** pause page, leave, stay out … handled by the game */ menu(what: 'pause' | 'resume' | 'leave' | 'invite'): void }
export interface SwarmHud { event(e: SwarmEvent): void; update(s: SwarmState, dt: number, net?: { ping: number; reconnecting: boolean; note: string }): void; /** news on a slip of paper */ toast(text: string): void; /** a page lies over it */ covered: boolean; dispose(): void }

/** A friend in the corner: who, how they are, and when they will be back. */
class Mate extends View {
  private bar!: HTMLElement; private note!: HTMLElement; private name!: HTMLElement; private cam!: HTMLElement; private pip!: HTMLElement; private key = '';
  constructor(readonly slot: number) { super('mate n-mate'); }
  protected build(): void { this.key = ''; this.cam = h('span.mc'); this.name = h('b.mn'); this.bar = h('i'); this.note = h('small.mp'); this.pip = h('i.n-apip', { hidden: true }); this.root.append(this.pip, this.cam, h('span.mx', null, this.name, h('span.n-tbar', null, this.bar), this.note)); }
  /** `own`: there is room to say when their own ability is ready; in a company of four only the great one is told */
  update(x: SwarmHero, help: boolean, time: number, own: boolean): void {
    const k = x.hero + x.name + x.color; if (k !== this.key) { this.key = k; this.cam.innerHTML = heroPic(x.hero); this.name.innerHTML = playerSign(x.id); this.name.append(playerName(x)); setVar(this.root, '--pc', `var(--p${x.color})`); }
    const f = Math.round((x.maxHp > 0 ? Math.max(0, x.hp / x.maxHp) : 0) * 60) / 60; setVar(this.bar, '--hp', f); setClass(this.root, 'down', x.state === 'down'); setClass(this.root, 'low', x.state === 'alive' && f < 0.3); setHidden(this.root, x.state === 'gone'); setClass(this.root, 'charged', x.ult >= 0.999); const A = own && x.state === 'alive' ? abilityClock(x, time) : null; setHidden(this.pip, !A || A.left > 0);
    setText(this.note, x.state !== 'down' ? '' : help && x.reviveP > 0.02 ? t(N.hud.helping) : help ? `${t(N.hud.down)} · ${Math.ceil(x.downT)}` : t(x.downT > 0 ? N.hud.down : N.hud.out));
  }
}

class NightHud extends View implements SwarmHud {
  private c: Ctx; private top!: TopEdge; private bag!: Bag; private me!: MeCard; private buffs!: Buffs; private thumbs!: Thumbs; private world!: WorldMarks; private ann!: Announce; private slips!: Slips; private hints!: Hints; private cuts!: CutIn; private fate!: Fate; private hand!: Hand; private chest!: ChestStage; private stall!: Stall; private wait!: Waiting; private parts: View[] = [];
  private kills!: CountUp; private gold!: CountUp; private mates: Mate[] = []; private people!: HTMLElement; private info!: HTMLElement; private fast!: HTMLButtonElement; private vign!: HTMLElement; private hides = ''; private started = false; private cov = false; private onSize = (): void => { this.c.w = innerWidth; this.c.h = innerHeight; if (!this.c.ui) document.documentElement.style.fontSize = `${rootSize(innerWidth, innerHeight, 1).rem.toFixed(2)}px`; };
  constructor(o: SwarmHudOptions) {
    super('night'); this.c = { ui: o.ui, root: o.root, s: o.state, stage: o.stage, slot: o.slot, input: o.input, get net() { return o.net; }, send: (c) => o.send(c), project: (x, y, z) => o.project(x, y, z), menu: (w) => o.menu(w), w: innerWidth, h: innerHeight } as Ctx;
    if (!o.ui) { o.root.classList.add('v-ui'); PLAYER_COLORS.forEach((c, i) => document.documentElement.style.setProperty(`--p${i}`, c)); installPatterns(); void import('@/ui/style/fonts.css'); } installInks(); this.onSize(); addEventListener('resize', this.onSize);
  }
  protected build(): void {
    for (const p of this.parts) p.dispose(); for (const m of this.mates) m.dispose(); this.mates = []; const c = this.c, on = <T extends View>(v: T, to: Element): T => { v.mount(to); this.parts.push(v); return v; }; this.parts = [];
    const kn = h('b.num'), gn = h('b.num'); this.kills = new CountUp(kn, big); this.gold = new CountUp(gn, big); this.people = h('div.people'); this.info = h('p.netinfo', { hidden: true }); this.vign = h('i.vign');
    const sq = (ic: string, label: string, f: () => void): HTMLButtonElement => h<HTMLButtonElement>('button.sq', { tabindex: -1, title: label, 'aria-label': label, 'data-snd': 'press', html: ic, on: { click: f } }); this.fast = sq(icon('ff'), t(N.hud.speed), () => c.send({ t: 'speed', v: c.s.speed > 1 ? 1 : 2 }));
    const tl = h('div.n-tl'), tr = h('div.n-tr', null, h('div.n-row', null, h('dl.n-score', null, h('div', { title: t(N.hud.kills) }, h('dt', { html: sign('skull', 'sm') }), h('dd', null, kn)), h('div', { title: t(N.hud.gold) }, h('dt', { html: sign('gold', 'sm') }), h('dd', null, gn))), h('div.btns', null, this.fast, sq(icon('pause'), t(N.hud.pause), () => c.menu('pause')))), this.people, this.info), bl = h('div.n-bl');
    this.world = on(new WorldMarks(c, () => [tl, tr, bl, this.buffs.root, this.top.mid, ...this.root.querySelectorAll('.n-dawn')]), this.root); this.root.append(this.vign, tl, tr, bl); this.top = on(new TopEdge(c), this.root); this.bag = on(new Bag(c), tl); this.buffs = on(new Buffs(c), bl); this.me = on(new MeCard(c), bl); this.slips = on(new Slips(), tr); this.thumbs = on(new Thumbs(c), this.root);
    this.ann = on(new Announce(), this.top.mid); this.hints = on(new Hints(c), this.root); this.fate = on(new Fate(c), this.root); this.hand = on(new Hand(c), this.root); this.stall = on(new Stall(c), this.root); this.wait = on(new Waiting(c), this.root); this.chest = on(new ChestStage(c), this.root); this.cuts = on(new CutIn(c), this.root); this.hides = '';
  }
  protected override onDispose(): void { for (const p of this.parts) p.dispose(); for (const m of this.mates) m.dispose(); removeEventListener('resize', this.onSize); }
  get covered(): boolean { return this.cov; } set covered(v: boolean) { this.cov = v; if (this.ann) { this.ann.covered = this.hints.covered = v; } }
  toast(text: string): void { this.slips.add(text, '', '', 5); }

  update(s: SwarmState, dt: number, net?: { ping: number; reconnecting: boolean; note: string }): void {
    const c = this.c; c.s = s; const me = mine(c); if (!me) return;
    if (!this.started) { this.started = true; if (s.time < 3) this.ann.say({ cls: 'night', title: t(STAGE_NAMES[c.stage.id]), sub: `${s.mode === 'daily' ? t(N.start.daily) : s.mode === 'endless' ? t(N.start.endless) : t(N.start.title, { n: s.night })}${c.stage.trick ? ` · ${t(c.stage.trick.name)}: ${t(c.stage.trick.desc)}` : ''}`, dur: 4.2, prio: 5 }); }
    this.top.update(dt); this.bag.update(dt); this.me.update(dt); this.buffs.update(); this.thumbs.update(); if (!this.cov) this.world.update(dt); this.kills.set(s.kills, dt); this.gold.set(me.gold, dt); setClass(this.fast, 'on', s.speed > 1); setHidden(this.fast, c.net);
    if (s.heroes.length > 1) for (let i = 0, k = 0; i < s.heroes.length; i++) { if (i === c.slot) continue; let m = this.mates[k]; if (!m || m.slot !== i) { m?.dispose(); this.mates[k] = m = new Mate(i).mount(this.people); } m.update(s.heroes[i], canBeHelped(s, s.heroes[i]), s.time, s.heroes.length < 4); k++; }
    const note = net ? net.note || (net.ping > 180 ? t(N.hud.ping, { n: Math.round(net.ping / 10) * 10 }) : '') : ''; setHidden(this.info, !note); if (note) { setText(this.info, note); setClass(this.info, 'bad', !!net?.reconnecting); }
    this.hand.update(dt); this.chest.update(dt); this.stall.update(dt); this.fate.update(); this.wait.update(); const table = this.hand.open || this.chest.up || this.stall.up; if (!table) { if (!this.cuts.busy) this.ann.update(dt); this.hints.update(dt); } this.cuts.update(dt, table); this.slips.update(dt);
    const low = me.state === 'alive' && me.hp < me.maxHp * 0.3 && !table, h2 = `${table ? 'table ' : ''}${low ? 'danger ' : ''}${isTouch(c) ? 'is-touch ' : ''}${me.state !== 'alive' ? 'fallen ' : ''}${s.phase === 'victory' || s.phase === 'defeat' ? 'over' : ''}`; if (h2 !== this.hides) { this.hides = h2; this.root.className = `night ${h2}`; }
  }
  event(e: SwarmEvent): void {
    const c = this.c, s = c.s, slot = c.slot, x = e as { e: string; by?: number; slot?: string }; /* the events of the ability; the rules send them once they have it */
    if (x.e === 'cast') { if (x.by === slot) this.hints.done('dash'); return; } if (x.e === 'denied' && x.slot === 'a') { if (x.by === slot) this.me.no('a'); return; }
    switch (e.e) {
      case 'hurt': if (e.by === slot) this.me.hurt(e.dmg); break; case 'heal': if (e.by === slot) this.me.heal(e.v); break;
      case 'pickup': if (e.by === slot && !e.kind.startsWith('glim') && e.kind !== 'coin') this.slips.find(e.kind, e.value); break;
      case 'pick': if (e.by === slot && (e.choice.kind === 'weapon' || e.choice.kind === 'passive')) this.bag.hop(e.choice.id); break;
      case 'evolve': if (e.by === slot) { this.cuts.evolve(e.weapon); this.bag.hop(e.weapon); } else this.slips.add(evolvedNews(c, e.by, e.weapon), sign('crown', 'sm'), 'good'); break;
      case 'event': this.ann.event(e.id); if (e.id === 'siege' || e.id === 'rain') this.world.spot(e.x, e.z, e.dur, e.id); break;
      case 'eventend': { const L = (e.won ? N.eventWon : N.eventLost) as Record<string, { en: string; no: string }>, x = L[e.id]; if (x) this.ann.say({ cls: e.won ? 'good' : '', title: t(x), dur: 1.8, prio: 1 }); break; }
      case 'warn': if (e.what === 'elite') { this.slips.add(e.type ? `${t(N.warn.elite)}: ${t(pestName(e.type)).toLowerCase()}` : t(N.warn.elite), sign('crown', 'sm')); break; } this.ann.say({ cls: e.what === 'dawn' ? 'good' : 'warn', icon: e.what === 'dawn' ? sign('dawn') : e.what === 'dark' ? '' : sign('skull'), title: t(N.warn[e.what]), dur: 2.4, prio: 3 }); break;
      case 'boss': this.ann.boss(e.type, s.dawn - s.time < 90); break; case 'bossdown': this.ann.fallen(e.type); break;
      case 'down': if (e.by !== slot) { const x = s.heroes[e.by]; if (x && canBeHelped(s, x) && mine(c)?.state === 'alive') this.slips.add(t(N.hud.mateDown, { name: playerName(x) }), sign('heart', 'sm'), 'bad', 5); uiBus.sound('deny'); } break;
      case 'up': if (e.who < 0 && e.by === slot) this.cuts.chance(mine(c)?.lives ?? 0); break;
      case 'chest': if (e.by !== slot && s.heroes[e.by]) this.slips.add(t(N.chest.other, { name: playerName(s.heroes[e.by]) }), sign('gold', 'sm')); break;
      case 'ult': if (e.by === slot) this.hints.done('dash'); break; case 'dash': if (e.by === slot) this.hints.done('dash'); break; case 'ping': this.world.ping(e.x, e.z, e.by); uiBus.sound('tick'); break;
      case 'denied': if (e.by === slot && e.why === 'cooldown') this.me.no(mine(c)!.dashCd > 0 ? 'dash' : 'ult'); else if (e.by === slot && e.why === 'gold') uiBus.sound('deny'); break;
      default: break;
    }
  }
}
export function createSwarmHud(o: SwarmHudOptions): SwarmHud { return new NightHud(o).mount(o.root); }
export { replay };
