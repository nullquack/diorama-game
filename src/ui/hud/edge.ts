/** Markers over things in the world that slide along the edge of the picture when the thing is outside it: gates, what comes through the air, bosses, thieves, friends, pings, towers that stand still. */
import type { Enemy, EnemyId, GameState, JamKind } from '@/sim/types';
import { EF } from '@/sim/types';
import type { LevelDef } from '@/levels/types';
import { ENEMIES } from '@/content';
import { COUNT } from '@/game/skynews';
import { skyUi } from '@/view/boards';
import { Path, gateS } from '@/sim/path';
import { View, el, h, q, setClass, setText, setVar } from '../dom';
import { heroIcon, icon, playerSign, type UiIcon } from '../icons';
import { pestArt } from '../pests-art';
import { NOTICE_H, noticeWidth } from '../notice';
import type { Projected } from './radial';

export const JAM_ICON: Record<Exclude<JamKind, ''>, UiIcon> = { glue: 'oil', web: 'web', sting: 'sting', dust: 'warn', knock: 'wrench', rime: 'warn' };
interface Mark { el: HTMLElement; arrow: HTMLElement; /** half its size, for wide ones */ hw?: number; hh?: number; /** where it is drawn (at the edge it glides) */ x?: number; y?: number; /** signs of gates: place along the rim, and the side it dodged to */ s?: number; dir?: number }
/** the arrow for the air (docs/round4/monsters.md 12.7): it goes when what it points to has been in the picture so long, comes back when that has been out of it so long, and is large nearer to the Hearth than this */ const SEEN = 0.5, LOST = 0.8, NEAR = 15;
/** a gate's notice on screen, CSS px (src/view/gates-signs.ts) */
export interface CardRect { x0: number; y0: number; x1: number; y1: number; behind: boolean }
export class EdgeMarks extends View {
  private m = new Map<string, Mark>(); private pings: { x: number; z: number; t: number; by: number; id: number }[] = []; private pid = 0; private seen = new Set<string>(); private jamMax = new Map<number, number>(); private warned = new Map<number, number>(); private mouths: { x: number; y: number; z: number }[] | null = null;
  private taken: number[] = []; private solid: DOMRect[] = []; private solidT = 0; private dt = 0; /** the panels in the corners */ get panels(): readonly DOMRect[] { return this.solid; }
  /** what every gate says about the wave to come, the same list as on its notice */ private lists: { key: string; boss: boolean; list: { enemy: EnemyId; count: number }[] }[] = []; private away: boolean[] = []; /** per way through the air: how long in the picture, how long out of it, and whether the arrow has done its work */ private sky: { on: number; off: number; done: boolean; age: number }[] = [];
  /** what a hint must not cover: left, top, right, bottom of every notice that can be seen and of every sign for one that cannot */ readonly notices: number[] = [];
  constructor(private o: { def: LevelDef; slot: number; /** where a gate's notice hangs */ notice?(gate: number): CardRect | null; project(x: number, y: number, z: number): Projected; /** the panels in the corners */ corners(): HTMLElement[] }) { super('edges'); }
  protected build(): void { this.m.clear(); this.away = []; this.sky = []; }
  ping(x: number, z: number, by: number): void { this.pings.push({ x, z, t: 4, by, id: ++this.pid }); }
  /** a boss is about to hit these towers */ warn(towers: readonly number[], secs: number): void { for (const id of towers) this.warned.set(id, secs); }
  /** where each gate opens, roads first, then the routes in the air */
  private gate(i: number): { x: number; y: number; z: number } | undefined {
    this.mouths ??= [...this.o.def.paths, ...this.o.def.airPaths].map((p, k) => { const n = gateS(p), { x, z } = new Path(p.pts, p.width).at(n), g = this.o.def.height(x, z); return { x, z, y: k < this.o.def.paths.length ? g + 1.4 : p.gate?.y ?? g + 2.3 }; });
    return this.mouths[i];
  }
  /** `always`: also while it can be seen, `lift` px above the point · `clear`: never under a panel, it stands beside it and points there */
  private put(key: string, x: number, y: number, z: number, html: () => string, cls: string, always = false, color = '', lift = 38, clear = false): Mark | null {
    const p = this.o.project(x, y, z), W = innerWidth, H = innerHeight, pad = 44, top = 58; const off = p.behind || p.x < pad * 0.5 || p.x > W - pad * 0.5 || p.y < 14 || p.y > H - 20; if (!off && !always) return null; this.seen.add(key);
    let k = this.m.get(key); if (!k) { const arrow = h('i.arr'); k = { el: h('div.edge', { class: cls }, h('i.disc', { html: html() }), arrow), arrow }; if (color) k.el.style.setProperty('--pc', color); this.m.set(key, k); this.root.append(k.el); }
    let px = p.x, py = p.y; const cx = W / 2, cy = H / 2; if (p.behind) { px = 2 * cx - px; py = H + 200; } const dx = px - cx, dy = py - cy; let ex = px, ey = Math.max(34, py - lift); const hid = clear && !off && this.solid.some((r) => ex > r.left - 24 && ex < r.right + 24 && ey > r.top - 24 && ey < r.bottom + 24), side = off || hid;
    if (side) { if (off) { const s = Math.min((W / 2 - pad) / (Math.abs(dx) || 1), (dy < 0 ? H / 2 - top : H / 2 - pad) / (Math.abs(dy) || 1)); ex = cx + dx * s; ey = cy + dy * s; } for (const r of this.solid) if (ex > r.left - 34 && ex < r.right + 34 && ey > r.top - 34 && ey < r.bottom + 34) { const right = r.left > cx, low = r.top > cy, ny = low ? r.top - 36 : r.bottom + 36, nx = right ? r.left - 36 : r.right + 36; if (Math.abs(ny - ey) <= Math.abs(nx - ex)) ey = ny; else ex = nx; break; } const T = this.taken; for (let i = 0; i < T.length; i += 4) if (Math.abs(T[i] - ex) < 17 + T[i + 2] && Math.abs(T[i + 1] - ey) < 17 + T[i + 3]) { if (ex < pad * 2 || ex > W - pad * 2) ey = T[i + 1] + (ey > cy ? -36 : 36); else ex = T[i] + (ex > cx ? -36 : 36); } T.push(ex, ey, 17, 17); }
    if (side && k.x !== undefined && k.y !== undefined) { const g = 1 - Math.exp(-14 * this.dt); ex = k.x + (ex - k.x) * g; ey = k.y + (ey - k.y) * g; } k.x = side ? ex : undefined; k.y = side ? ey : undefined; setClass(k.el, 'off', side); k.el.style.transform = `translate(${Math.round(ex)}px, ${Math.round(ey)}px)`; if (side) setVar(k.arrow, '--r', `${Math.round((Math.atan2(hid ? px - ex : dx, hid ? ey - py : -dy) * 180) / Math.PI)}deg`); return k;
  }
  /** The gates hang out their own notices in the calm before a wave. Here only those are drawn that nobody can see: outside the picture or behind a panel. One sign at the edge, with the same pests and numbers. */
  private gates(s: GameState): void {
    const N = this.notices; N.length = 0; if (s.phase !== 'build' || s.draft) return; const W = innerWidth, H = innerHeight;
    for (let i = 0; i < this.lists.length; i++) {
      const l = this.lists[i], air = i - this.o.def.paths.length; if (!l?.list.length) continue; let c = this.o.notice?.(i) ?? null;
      if (!c) { /* no card of its own: as if one hung in the opening */ const at = this.gate(i); if (!at) continue; const a = this.o.project(at.x, at.y, at.z), b = this.o.project(at.x, at.y - NOTICE_H * 0.95, at.z), hgt = Math.max(8, b.y - a.y), hw = (hgt / NOTICE_H) * noticeWidth(Math.min(3, l.list.length)) * 0.5; c = { x0: a.x - hw, x1: a.x + hw, y0: a.y, y1: a.y + hgt, behind: a.behind }; }
      const { x0, y0, x1, y1, behind } = c, mid = (x0 + x1) / 2;
      const part = (l0: number, t0: number, r0: number, b0: number): number => Math.max(0, Math.min(x1, r0) - Math.max(x0, l0)) * Math.max(0, Math.min(y1, b0) - Math.max(y0, t0)); let free = behind ? 0 : part(0, 0, W, H); if (free) for (const r of this.solid) free -= part(r.left, r.top, r.right, r.bottom);
      const share = free / Math.max(1, (y1 - y0) * (x1 - x0)), gone = (this.away[i] = share < (this.away[i] ? 0.85 : 0.7)); if (!gone) { N.push(x0, y0, x1, y1); continue; } /* the arrow of the air points there already */ if (air >= 0 && this.seen.has('sky:' + air)) continue;
      this.sign('n' + i + l.key, l, air >= 0, behind ? W - mid : mid, behind ? H + 400 : (y0 + y1) / 2);
    }
  }
  private sign(key: string, l: { boss: boolean; list: { enemy: EnemyId; count: number }[] }, air: boolean, tx: number, ty: number): void {
    const W = innerWidth, H = innerHeight, cx = W / 2, cy = H / 2; this.seen.add(key); let k = this.m.get(key);
    if (!k) { const arrow = h('i.arr'), card = h('div.gcard', null, h('i.gsg', { html: icon(air ? 'wing' : 'ground', 'sm') }), l.list.slice(0, 3).map((n) => h('span', { class: ENEMIES[n.enemy].boss ? 'boss' : '' }, el(pestArt(n.enemy, true)), n.count > 1 ? h('b.num', null, n.count) : null))); k = { el: h('div.edge.off.gate', { class: `${l.boss ? 'bad' : ''}${air ? ' air' : ''}` }, card, arrow), arrow }; this.m.set(key, k); this.root.append(k.el); k.hw = card.offsetWidth / 2; k.hh = card.offsetHeight / 2; }
    // on the rim of the picture where the line to the gate leaves it; if that place is taken, the nearest free one along the rim. It keeps to the side it dodged to unless the other one is much nearer, and it glides
    const hw = k.hw || 30, hh = k.hh || 18, mx = hw + 18, my = hh + 18, w = Math.max(1, W - 2 * mx), v = Math.max(1, H - 2 * my), round = 2 * (w + v), dx = tx - cx || 1e-3, dy = ty - cy || 1e-3, f = Math.min(w / 2 / Math.abs(dx), v / 2 / Math.abs(dy)), px = dx * f + w / 2, py = dy * f + v / 2;
    const s0 = py <= 0.5 ? px : px >= w - 0.5 ? w + py : py >= v - 0.5 ? w + v + (w - px) : 2 * w + v + (v - py); let ex = 0, ey = 0, to = s0;
    const spot = (at: number): number => { const q = ((at % round) + round) % round; if (q < w) { ex = q; ey = 0; } else if (q < w + v) { ex = w; ey = q - w; } else if (q < 2 * w + v) { ex = 2 * w + v - q; ey = v; } else { ex = 0; ey = round - q; } ex += mx; ey += my; return q; };
    const dodge = (sign: number): number => { for (let n = 8; n < round / 2; n += 8) { spot(s0 + sign * n); if (this.free(ex, ey, hw, hh)) return n; } return round; };
    spot(s0); if (!this.free(ex, ey, hw, hh)) { const a = dodge(1), b = dodge(-1), d = k.dir ?? 0, dir = a - (d > 0 ? 90 : 0) <= b - (d < 0 ? 90 : 0) ? 1 : -1, n = dir > 0 ? a : b; k.dir = dir; if (n < round) to = s0 + dir * n; }
    spot(to); this.taken.push(ex, ey, hw, hh); if (k.s !== undefined) { const d = ((((to - k.s) % round) + round * 1.5) % round) - round / 2; const most = round * 0.3 * this.dt; to = k.s + Math.max(-most, Math.min(most, d * (1 - Math.exp(-9 * this.dt)))); } k.s = spot(to); /* on its way past a panel it is not seen under it */ let over = false; for (const r of this.solid) over ||= ex + hw > r.left && ex - hw < r.right && ey + hh > r.top && ey - hh < r.bottom; setClass(k.el, 'under', over); this.notices.push(ex - hw - 4, ey - hh - 4, ex + hw + 4, ey + hh + 4);
    const ax = tx - ex, ay = ty - ey, d = Math.hypot(ax, ay) || 1, u = Math.min((hw + 9) / (Math.abs(ax / d) || 1e-3), (hh + 9) / (Math.abs(ay / d) || 1e-3)); k.el.style.transform = `translate(${Math.round(ex)}px, ${Math.round(ey)}px)`; k.arrow.style.transform = `translate(${Math.round((ax / d) * u)}px, ${Math.round((ay / d) * u)}px) rotate(${Math.round((Math.atan2(ax, -ay) * 180) / Math.PI)}deg)`;
  }
  /** One arrow for every way through the air, from eight seconds before the first one: a wing in a shield with its point toward the gate, and the seconds that are left. When they are out it follows the one nearest the Hearth, and goes as soon as you have seen that one. */
  private ways(s: GameState, dt: number): void {
    const roads = this.o.def.paths.length, l = this.o.def.lamp; if (s.draft) return;
    for (const r of skyUi.routes) {
      const m = (this.sky[r.k] ??= { on: 0, off: 0, done: false, age: 0 }), soon = r.n > 0 && !r.out && r.eta >= 0 && r.eta <= COUNT; if (!r.n || (!r.out && !soon)) { Object.assign(m, { on: 0, off: 0, done: false, age: 0 }); continue; } m.age += dt;
      const e = r.out ? s.enemies.find((x) => x.id === r.lead) : undefined, at = e ? { x: e.x, y: this.o.def.height(e.x, e.z) + Math.max(0, e.alt), z: e.z } : this.gate(roads + r.k); if (!at || (r.out && !e)) continue;
      const p = this.o.project(at.x, at.y, at.z), seen = !p.behind && p.x > 22 && p.x < innerWidth - 22 && p.y > 14 && p.y < innerHeight - 20; if (seen) { m.on += dt; m.off = 0; } else { m.off += dt; m.on = 0; } if (e) { if (m.on >= SEEN) m.done = true; else if (m.off > LOST) m.done = false; }
      // one that has a mark of its own needs no second arrow
      if (e && (m.done || (!seen && (e.id === s.bossId || ENEMIES[e.type].boss || e.flags & EF.ELITE)))) continue;
      const k = this.put('sky:' + r.k, at.x, at.y, at.z, () => `<i class="shd"></i>${icon('wing', 'sm')}<b class="num"></b>`, `sky${r.full ? '' : ' plain'}`, true, '', 46, true); if (!k) continue; const b = k.el.querySelector('b'); if (b) setText(b, r.out ? r.n : Math.max(1, Math.ceil(r.eta)));
      setClass(k.el, 'near', !!e && Math.hypot(e.x - l.x, e.z - l.z) < NEAR); setClass(k.el, 'out', r.out > 0); setClass(k.el, 'flock', r.boss); const to = k.el.classList.contains('off') ? parseFloat(k.arrow.style.getPropertyValue('--r')) || 0 : 180; setVar(k.el, '--p', `${to}deg`); /* the number keeps out of the way of the point */ setClass(k.el, 'head', Math.abs(to) > 110);
    }
  }
  private free(x: number, y: number, hw: number, hh: number): boolean {
    for (const r of this.solid) if (x + hw + 18 > r.left && x - hw - 18 < r.right && y + hh + 18 > r.top && y - hh - 18 < r.bottom) return false;
    const T = this.taken; for (let i = 0; i < T.length; i += 4) if (Math.abs(T[i] - x) < hw + 6 + T[i + 2] && Math.abs(T[i + 1] - y) < hh + 6 + T[i + 3]) return false; return true;
  }
  /** the wave to come, sorted by the gate it comes out of, dearest first: the way src/view/gates.ts does it */
  private sort(s: GameState): void {
    const roads = this.o.def.paths.length, air = Math.max(1, this.o.def.airPaths.length); this.lists = []; if (s.phase !== 'build') return;
    for (const n of s.nextWave) { const i = ENEMIES[n.enemy].alt > 0 ? roads + (n.path % air) : n.path % roads, l = (this.lists[i] ??= { key: '', boss: false, list: [] }), o = l.list.find((q) => q.enemy === n.enemy); if (o) o.count += n.count; else l.list.push({ enemy: n.enemy, count: n.count }); }
    for (const l of this.lists) if (l) { const worth = (e: EnemyId): number => ENEMIES[e].cost * (ENEMIES[e].boss ? 99 : 1); l.list.sort((a, b) => worth(b.enemy) - worth(a.enemy)); l.key = l.list.map((n) => n.enemy + n.count).join(); l.boss = !!ENEMIES[l.list[0].enemy].boss; }
  }
  /** `last`: the pests to point at because hardly any are left · `mech`: the mechanism a hint is talking about, or -1 */
  update(s: GameState, dt: number, lampHurt: boolean, last: readonly Enemy[], mech = -1): void {
    this.dt = dt;
    if ((this.solidT -= dt) <= 0) { this.solidT = 0.5; this.solid = this.o.corners().map((c) => { const r = c.getBoundingClientRect(); /* a long word may stick out of its panel on the left */ return r.left < innerWidth / 2 && c.scrollWidth > r.width ? new DOMRect(r.x, r.y, c.scrollWidth, r.height) : r; }).filter((r) => r.width > 0 && r.height > 0); this.sort(s); /* a turned phone or a resized window changes the type size */ this.m.forEach((k) => { if (k.hw) { const c = k.el.firstElementChild as HTMLElement; k.hw = c.offsetWidth / 2; k.hh = c.offsetHeight / 2; } }); }
    const y = (x: number, z: number): number => this.o.def.height(x, z); this.seen.clear(); this.taken.length = 0; const l = this.o.def.lamp, d = this.o.def.mechs[mech]; if (d) this.put('mech', d.x, y(d.x, d.z) + 2.6, d.z, () => icon('mech', 'sm'), 'mechm', true);
    if (lampHurt) this.put('lamp', l.x, l.y + 1.4, l.z, () => icon('lamp', 'sm'), 'bad');
    const marks = (big: boolean): void => { for (const e of s.enemies) {
      if (e.flags & EF.INSIDE) continue; const boss = e.id === s.bossId || !!ENEMIES[e.type].boss, loaded = !!(e.flags & EF.LOADED), elite = !!(e.flags & EF.ELITE); if (boss !== big || (!boss && !loaded && !elite && !last.includes(e))) continue;
      this.put((loaded ? 'c' : 'e') + e.id, e.x, y(e.x, e.z) + Math.max(0, e.alt) + 1, e.z, () => (loaded ? icon('coin', 'sm') : pestArt(e.type, true)), boss ? 'bad big' : loaded ? 'loot' : elite ? 'elite' : 'last', loaded, '', 46);
    } }; marks(true); this.ways(s, dt);
    for (const w of s.towers) {
      if (!(w.disabledT > 0)) { this.jamMax.delete(w.id); continue; } const m = Math.max(this.jamMax.get(w.id) ?? 0, w.disabledT); this.jamMax.set(w.id, m); const k = this.put(`j${w.id}${w.jam}`, w.x, y(w.x, w.z) + 2.6, w.z, () => icon(JAM_ICON[w.jam || 'knock'], 'sm'), 'jam', true, '', 20); if (k) setVar(k.el, '--f', q(w.disabledT / m, 60));
    }
    for (const [id, left] of this.warned) { const w = left > dt ? s.towers.find((q) => q.id === id) : undefined; if (!w || w.disabledT > 0) { this.warned.delete(id); continue; } this.warned.set(id, left - dt); this.put('t' + id, w.x, y(w.x, w.z) + 2.6, w.z, () => icon('warn', 'sm'), 'bad warned', true, '', 20); }
    // where the next ones come out, if that is outside the picture
    this.gates(s); if (s.gates && s.phase === 'wave' && !s.draft) for (let i = 0; i < Math.min(s.gates.length, this.o.def.paths.length); i++) { const g = s.gates[i]; if (!g.next || g.eta < 0 || g.eta > 4) continue; const m = this.gate(i); if (m) this.put('g' + i, m.x, m.y, m.z, () => pestArt(g.next as EnemyId, true), g.boss ? 'bad' : 'coming'); }
    for (const x of s.heroes) if (x.state !== 'gone' && x.id !== this.o.slot) this.put('h' + x.id, x.x, y(x.x, x.z) + 1, x.z, () => heroIcon(x.hero, 'sm') + playerSign(x.id), 'mateoff', false, `var(--p${x.color})`);
    marks(false);
    for (const p of this.pings) { p.t -= dt; this.put('p' + p.id, p.x, y(p.x, p.z) + 0.6, p.z, () => icon('ping', 'sm') + playerSign(p.by), 'pinged', true, `var(--p${s.heroes[p.by]?.color ?? 0})`); } this.pings = this.pings.filter((p) => p.t > 0);
    for (const [k, v] of this.m) if (!this.seen.has(k)) { v.el.remove(); this.m.delete(k); }
  }
}
