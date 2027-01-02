/**
 * What the own hand aims, drawn on the ground: paper white with dark ink round it and a thin colour inside, so that it is never taken for a danger (docs/round4/controls.md, 9). Reads `aimUi` (view/boards.ts), for both games, and draws the landing that is sent when the key is let go; nothing is worked out here a second time.
 * It has a pool of decals of its own (the same shader as all the others, one more draw call and only while something is aimed), so it never competes with the effects of a full wave. Everything is made at loading.
 * Only the own hand is ever drawn: four previews would hide the road. Friends show a raised hand and a longer tip on the ring at their feet.
 */
import * as THREE from 'three';
import { ABILITIES, HEROES, abilityOf } from '@/content/heroes';
import type { Spread } from '@/sim/landing';
import type { ShapeSpec } from '@/content/shapes';
import { nearElement } from '@/content/towers';
import { clamp, damp } from '@/core/math';
import { PLAYER_COLORS } from '@/core/palette';
import { FLASH, SHOW, type AimUi } from '@/game/aimer';
import { copyAt, landing2, middle, type Aim, type Landing } from '@/sim/landing';
import { Path } from '@/sim/path';
import { ELEMENTS, SLOTS, type ElementId, type Form, type HeroId } from '@/sim/types';
import { CAST_EL, ULT_EL } from '@/swarm/content/elements';
import type { SwarmCtx, SwarmSystem } from '@/swarm/view/types';
import { aimUi } from './boards';
import { AIM_EDGE as E, D, Decals } from './fx/decals';
import type { ViewCtx, ViewSystem } from './types';
import { vfxSettings } from './vfx';

/** the line: paper, a little warm */ const PAPER = new THREE.Color().setRGB(1, 0.97, 0.9), GOLD = new THREE.Color().setRGB(1, 0.78, 0.26), WHITE = new THREE.Color().setRGB(0.9, 0.95, 1);
/** What the fill is when the ability carries an element: between the middle and the tip of its colour, so that it stays light on snow and clear in the dark. */
const EL: Readonly<Record<ElementId, THREE.Color>> = { fire: new THREE.Color('#ff7a3a'), frost: new THREE.Color('#62caff'), storm: new THREE.Color('#9d90ff'), wild: new THREE.Color('#7fe268') };
/** seconds the preview takes to come in; how much of it is left while it waits, while it is not ready, and when nothing would come of it */
const RISE = 0.06, WAIT = 0.55, HALF = 0.68, FAINT = 0.3;
/** a second press lies there by itself, and as quietly as this */ const AGAIN = 0.4;
const SMALL = 3, CUT = 1, CROSS = 2, THREAD = 2, SIGHT = 3;

/** What both games know of what is around. */
interface Around {
  dt: number; time: number; hero: HeroId; /** where the figure is drawn, between two steps of the rules */ x: number; z: number; /** where the rules had it when the hand was read */ sx: number; sz: number;
  y(x: number, z: number): number; tint(slot: number): THREE.Color; form(slot: number): Form;
  /** a monster by its id, where it is drawn */ foe(id: number): { x: number; z: number; r: number } | null;
  /** towers that stand there */ towers: readonly (Aim & { id: number; range: number; type: string })[]; friends: readonly Aim[]; hearth: Aim | null; roads: readonly Path[];
  melee: boolean;
}

class Aiming {
  private readonly d: Decals; private show = 0; private lit = 1; private slot = 0; private age = 0; private a!: Around; private readonly one = {} as Landing; private readonly two = {} as Landing; private readonly last = new THREE.Color(1, 1, 1);
  constructor(scene: THREE.Scene, y: (x: number, z: number) => number) { this.d = new Decals(scene, { y }, 96, 11); this.one.row = []; this.two.row = []; }
  dispose(): void { this.d.dispose(); }

  draw(a: Around | null): void {
    const u = aimUi, M = u.more; this.a = a!; if (!a || !M) { this.show = 0; this.d.flush(0); return; } const calm = vfxSettings.reduceFlashes; this.age = calm ? 0 : a.time % 900;
    if (u.slot !== this.slot) { this.slot = u.slot; this.lit = 1; }
    if (u.slot && u.l && u.spec) {
      const want = u.state === 'wait' ? WAIT : u.state === 'drop' ? FAINT : u.state === 'none' ? (u.ready < 1 && !this.nobody(u) ? HALF : FAINT) : 1; this.lit = damp(this.lit, want, 20, a.dt); this.show = clamp((M.t - SHOW) / RISE, 0, 1);
      if (this.show > 0) this.whole(u, this.show * this.lit, calm);
    } else this.show = 0;
    const g = M.again, f = M.flash; if (g.slot && g.l && g.spec) this.second(g.l, g.spec, g.slot);
    if (f.slot && f.l && f.spec) { const k = f.t / FLASH; this.last.copy(a.tint(f.slot)); this.shape(f.l, f.spec, k * (2 - k), 1, this.last, f.l, a.form(f.slot), 0); }
    if (M.line > 0) this.sight(M.aim, M.line);
    this.d.flush(0);
  }
  /** `unit` and `tower` with nobody there */
  private nobody(u: AimUi): boolean { return (u.spec!.shape === 'unit' || u.spec!.shape === 'tower') && !u.l!.id; }

  // ---- parts ---------------------------------------------------------------------------------------------------------
  private disc(x: number, z: number, r: number, al: number, k: number, c2: THREE.Color, p = 0, c = PAPER): void { this.d.push(D.AIMDISC, x, this.a.y(x, z), z, r + E, r + E, 0, c, al, k, this.age, 0, c2, p); }
  /** from a to b, `hw` to either side */
  private lane(x0: number, z0: number, x1: number, z1: number, hw: number, al: number, k: number, c2: THREE.Color, p: number, c = PAPER): void { const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz); if (l < 0.15) return; const x = (x0 + x1) / 2, z = (z0 + z1) / 2; this.d.push(D.AIMLANE, x, this.a.y(x, z), z, hw + E, l / 2 + E, Math.atan2(dx, dz), c, al, k, this.age, 0, c2, p); }
  private thread(x0: number, z0: number, x1: number, z1: number, al: number, c = PAPER): void { this.lane(x0, z0, x1, z1, 0.16, al, 1, c, THREAD, c); }
  private reach(x: number, z: number, r: number, beyond: boolean, al: number): void { this.d.push(D.AIMREACH, x, this.a.y(x, z), z, r + E, r + E, 0, PAPER, al * (beyond ? 0.8 : 0.4), 1, 0, 0, PAPER, beyond ? 1 : 0); }

  // ---- the whole -------------------------------------------------------------------------------------------------------
  private whole(u: AimUi, al: number, calm: boolean): void {
    const a = this.a, l = u.l!, S = u.spec!, c2 = a.tint(u.slot), M = u.more!, form = a.form(u.slot), drop = u.state === 'drop';
    // thought better of it: it closes at the feet
    if (drop) { this.disc(a.x, a.z, 0.62, 0.95, 1, PAPER, CUT); this.shape(l, S, al * 0.8, u.ready, c2, u, form, M.gold[0] ?? 0); return; }
    const from = this.stand(l, S), far = S.shape === 'place' || S.shape === 'path' || S.shape === 'cross' || S.shape === 'unit' || S.shape === 'tower'; if (far) this.reach(from.x, from.z, S.reach, l.over > 0.05, al);
    this.shape(l, S, al, u.ready, c2, u, form, M.gold[0] ?? 0);
    // as it comes in, one fine ring closes on the edge: the eye is led to it. It never stands for the size
    const into = clamp((M.t - SHOW) / 0.2, 0, 1); if (!calm && into < 1 && (l.shape === 'place' || l.shape === 'self') && l.r > 0) { const p = l.shape === 'self' ? a : l, k = 1 - into; this.d.push(D.AIMREACH, p.x, a.y(p.x, p.z), p.z, l.r * (1 + 0.35 * k * k) + E, l.r * (1 + 0.35 * k * k) + E, 0, PAPER, al * into * 0.7, 1, 0, 0, PAPER, 1); }
  }
  /** Where it starts from, in the picture: the figure moves between two steps of the rules, and what hangs on it moves with it. The companion is drawn where he is. */
  private stand(l: Landing, S: ShapeSpec | Spread): Aim { const a = this.a; return S.pet ? { x: l.x0, z: l.z0 } : { x: a.x, z: a.z }; }
  private shape(l: Landing, S: ShapeSpec, al: number, k: number, c2: THREE.Color, hand: Aim, form: Form, first: number): void {
    const a = this.a; this.part(l, S, al, k, c2, hand, first);
    if (S.also) { const b = landing2(l, S, this.two); if (b) this.part(b, S.also, al * 0.55, k, c2, hand, 0); }
    // what belongs to one ability alone
    if (l.shape === 'global' && !S.air && !S.ground) { if (a.hearth) this.disc(a.hearth.x, a.hearth.z, 1.5, al * 0.9, k, c2, SMALL); for (const t of a.towers) this.disc(t.x, t.z, 1.35, al * 0.75, k, c2, SMALL); for (const f of a.friends) this.disc(f.x, f.z, 0.9, al * 0.75, k, c2, SMALL); }
    const id = this.id; if (id === 'onmymark') for (const t of a.towers) if (!MUTE.has(t.type) && Math.hypot(t.x - l.x, t.z - l.z) <= t.range * 1.15) { const d = Math.hypot(t.x - l.x, t.z - l.z) || 1, s = l.r / d; this.disc(t.x, t.z, 1.2, al * 0.6, 1, c2, SMALL); if (d > l.r + 1.2) this.thread(t.x + ((l.x - t.x) / d) * 1.2, t.z + ((l.z - t.z) / d) * 1.2, l.x - (l.x - t.x) * s, l.z - (l.z - t.z) * s, al * 0.6); }
    if (l.shape === 'tower' && l.id > 0 && (S.most ?? 0) > 1) { const r = form ? ABILITIES[id as 'temper'].forms[form - 1].v.r ?? 7 : 7; let b: Aim | null = null, bd = r; for (const t of a.towers) { const d = Math.hypot(t.x - l.x, t.z - l.z); if (t.id !== l.id && d <= bd) { bd = d; b = t; } } if (b) { this.disc(b.x, b.z, 1.5, al * 0.8, k, c2, SMALL); this.between(l, b, 1.5, 1.5, al * 0.6); } }
  }
  /** the ability that is being drawn just now */ private id = '';
  named(id: string): void { this.id = id; }
  private between(p: Aim, q: Aim, r0: number, r1: number, al: number, c = PAPER): void { const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); if (d < r0 + r1 + 0.3) return; this.thread(p.x + (dx / d) * r0, p.z + (dz / d) * r0, q.x - (dx / d) * r1, q.z - (dz / d) * r1, al, c); }
  private part(l: Landing, S: Spread | ShapeSpec, al: number, k: number, c2: THREE.Color, hand: Aim, first: number): void {
    const a = this.a, from = this.stand(l, S), dx = S.pet ? 0 : a.x - a.sx, dz = S.pet ? 0 : a.z - a.sz;
    switch (l.shape) {
      case 'self': if (l.r > 0) this.disc(from.x, from.z, l.r, al, k, c2); else if (S.reach > 0) this.reach(from.x, from.z, S.reach, true, al); else this.disc(from.x, from.z, 1.15, al, k, c2, SMALL); return;
      case 'place': {
        const r = S.moves ? 0.7 : l.r, over = l.over > 0.05;
        for (let i = 0; i < l.n; i++) { const c = S.row || S.fan ? copyAt(l, S, i, this.one) : l; if (i > 0 && !S.row) break; this.disc(c.x, c.z, r, i ? al * 0.7 : al, k, c2, over ? CUT : S.moves ? SMALL : 0); if (i) { const b = copyAt(l, S, i - 1, this.one), px = b.x, pz = b.z, q = copyAt(l, S, i, this.one); this.between({ x: px, z: pz }, q, r, r, al * 0.5); } }
        if (S.moves) this.between(from, l, 0.95, r, al * 0.9); if (over) this.beyond(l, hand, r, al); return;
      }
      case 'line': case 'cone': {
        for (let i = 0; i < l.n; i++) {
          const c = l.n > 1 ? copyAt(l, S, i, this.one) : l, x0 = c.x0 + dx, z0 = c.z0 + dz, sn = Math.sin(c.dir), cs = Math.cos(c.dir);
          if (l.shape === 'cone') { this.d.push(D.AIMCONE, x0, a.y(x0, z0), z0, c.len + E, c.len + E, c.dir, PAPER, al, k, this.age, 0, c2, c.ang); continue; }
          // it ends at the first one: what lies behind him is only where it would have gone
          const f = S.first !== undefined && l.n === 1 && first ? a.foe(first) : null, stop = f ? clamp((f.x - x0) * sn + (f.z - z0) * cs, 0.8, c.len) : c.len;
          // his ring takes over where the lane meets it: no line runs through it
          const off = f ? (f.x - x0) * cs - (f.z - z0) * sn : 0, gap = f && S.first ? Math.sqrt(Math.max(0, (S.first + E) ** 2 - off * off)) : 0, to = gap ? stop - gap + 0.1 : stop, on = stop + (gap ? gap - 0.1 : 0.25);
          if (to > 0.4) this.lane(x0, z0, x0 + sn * to, z0 + cs * to, c.r, al, k, c2, 0); if (on < c.len - 0.6) this.lane(x0 + sn * on, z0 + cs * on, x0 + sn * c.len, z0 + cs * c.len, c.r, al * 0.34, 1, c2, 0);
          if (f && S.first) this.disc(f.x, f.z, S.first, al * 0.75, 1, c2, SMALL); if (c.end > 0) this.disc(x0 + sn * c.len, z0 + cs * c.len, c.end, al, k, c2);
        } return;
      }
      case 'path': {
        // what it cuts reaches as far past the landing as it is wide (`hits`): a road wider than the landing closes round it, a narrow one ends at its edge
        const r = Math.max(0.7, l.end), hw = Math.max(l.r, 0.35), wide = hw > r, q = Math.hypot(l.x - from.x, l.z - from.z), s = q < 0.2 ? 0 : wide ? (q + r + 0.15) / q : q > r ? (q - r * 0.9) / q : 0; if (s > 0) this.lane(from.x, from.z, from.x + (l.x - from.x) * s, from.z + (l.z - from.z) * s, hw, al, k, c2, 1);
        this.disc(l.x, l.z, r, wide ? al * 0.8 : al, k, c2, l.over > 0.05 ? CUT : wide ? SMALL : 0); if (l.over > 0.05) this.beyond(l, hand, r, al); return;
      }
      case 'cross': {
        for (let i = 0; i < l.n; i++) { const c = l.n > 1 ? copyAt(l, S, i, this.one) : l, m = middle(c), w = Math.hypot(c.x - c.x0, c.z - c.z0) / 2; this.d.push(D.AIMPLATE, m.x, a.y(m.x, m.z), m.z, w + E, Math.max(c.r, 0.5) + E, c.dir, PAPER, al, k, this.age, 0, c2, 0); }
        if (l.over > 0.05) this.beyond(middle(l), hand, 0.9, al); return;
      }
      case 'unit': {
        if (!l.id) { this.disc(hand.x, hand.z, 0.6, al, 1, PAPER, CROSS); return; } const f = l.id > 0 ? a.foe(l.id) : null, r = l.r > 0 ? l.r : (f?.r ?? 0.5) + 0.45, p = f ?? l; this.disc(p.x, p.z, r, al, k, l.r > 0 ? c2 : GOLD, SMALL, l.r > 0 ? PAPER : GOLD); this.between(from, p, 0.95, r, al * 0.85, GOLD); return;
      }
      case 'tower': {
        if (!l.id) { this.disc(hand.x, hand.z, 0.6, al, 1, PAPER, CROSS); return; } const r = l.id > 0 ? 1.5 : 1; this.disc(l.x, l.z, r, al, k, c2, SMALL); this.between(from, l, 0.95, r, al * 0.85); return;
      }
      case 'road': this.road(l, S.r, al, c2); return;
      case 'global': if (S.air || S.ground) for (let i = 0; i < a.roads.length; i++) this.road({ ...l, path: i }, a.roads[i].width / 2, al * 0.5, c2); return;
    }
  }
  /** The hand points further than it goes: a thread from where it lands to where one would have liked it. */
  private beyond(l: Aim, hand: Aim, r: number, al: number): void { const d = Math.hypot(hand.x - l.x, hand.z - l.z); if (d < r + 0.3) return; this.between(l, hand, r, 0.24, al * 0.75); this.disc(hand.x, hand.z, 0.2, al * 0.75, 1, PAPER, SMALL); }
  /** All of a road, in pieces that follow it. */
  private readonly seg = new Float32Array(12);
  private road(l: Landing, hw: number, al: number, c: THREE.Color): void {
    const p = this.a.roads[l.path]; if (!p) return; const tot = p.length, n = Math.min(40, Math.max(1, Math.round(tot / 3.2))), g = this.seg; let A = { ...p.at(0) };
    for (let i = 0; i < n; i++) { const s = (tot * (i + 1)) / n, B = { ...p.at(s) }, x = (A.x + B.x) / 2, z = (A.z + B.z) / 2; g[0] = A.x; g[1] = A.z; g[2] = B.x; g[3] = B.z; g[4] = A.tx; g[5] = A.tz; g[6] = B.tx; g[7] = B.tz; g[8] = tot - (tot * i) / n; g[9] = tot - s; g[10] = hw; g[11] = tot; const r = Math.hypot(B.x - A.x, B.z - A.z) / 2 + hw + 0.4; this.d.push(D.AIMROAD, x, this.a.y(x, z), z, r, r, 0, PAPER, al, 1, this.age, 0, c, 0, g); A = B; }
  }
  /** What a second press would do: nobody holds anything, and it lies there. */
  private second(l: Landing, S: ShapeSpec, slot: number): void {
    const a = this.a, c2 = a.tint(slot), al = AGAIN * (1 - 0.55 * this.show);
    if (l.shape === 'line') { const d = Math.hypot(a.x - l.x0, a.z - l.z0) || 1, k = Math.max(0, d - 0.9) / d; this.lane(l.x0, l.z0, l.x0 + (a.x - l.x0) * k, l.z0 + (a.z - l.z0) * k, l.r, al, 1, c2, 0); this.disc(l.x0, l.z0, 0.8, al * 1.3, 1, c2, SMALL); return; }
    this.disc(l.x, l.z, 0.7, al * 1.6, 1, S.moves ? c2 : WHITE, SMALL); this.between(a, l, 0.95, 0.7, al * 1.6);
  }
  /** Pad and finger have no cursor: a thread from the hand as far as the weapon goes, and for a blade the piece of the ground it sweeps. */
  private sight(dir: number, len: number): void {
    const a = this.a, s = Math.sin(dir), c = Math.cos(dir); if (a.melee) { this.d.push(D.AIMCONE, a.x, a.y(a.x, a.z), a.z, len + E, len + E, dir, PAPER, 0.24, 1, 0, 0, PAPER, 0.655); return; } if (len < 1.8) return; this.lane(a.x + s * 1.3, a.z + c * 1.3, a.x + s * len, a.z + c * len, 0.3, 0.85, 1, PAPER, SIGHT);
  }
}
/** towers that shoot at nobody: they do not hear "On My Mark" (sim/heroes/tinn.ts) */
const MUTE = new Set<string>(['lavender', 'musicbox', 'moneybox', 'pins', 'brazier', 'runes', 'portal', 'moonwell', 'pylon']);
const tintOf = (el: ElementId | '', own: THREE.Color, near: boolean): THREE.Color => (el ? EL[el] : near ? WHITE : own);
const mine = (c: number): THREE.Color => new THREE.Color(PLAYER_COLORS[c % 4]).lerp(new THREE.Color(1, 1, 1), 0.35);

export function createAim(ctx: ViewCtx): ViewSystem {
  const A = new Aiming(ctx.engine.scene, ctx.y), roads = ctx.def.paths.map((p, i) => new Path(p.pts, p.width, i)), own = [0, 1, 2, 3].map(mine), hearth = { x: ctx.def.lamp.x, z: ctx.def.lamp.z }; let time = 0;
  return {
    update(c) {
      time += c.dt; const h = c.state.heroes[c.localSlots[0]]; if (!h || !aimUi.more || h.state !== 'alive') { A.draw(null); return; } const jump = Math.hypot(h.x - h.px, h.z - h.pz) > 3, k = jump ? 1 : c.alpha, D = HEROES[h.hero], form = (i: number): Form => (i ? h[`${SLOTS[i - 1]}F`] as Form : 0);
      A.named(aimUi.slot ? abilityOf(h.hero, SLOTS[aimUi.slot - 1]).id : '');
      A.draw({
        dt: c.dt, time, hero: h.hero, x: h.px + (h.x - h.px) * k, z: h.pz + (h.z - h.pz) * k, sx: h.x, sz: h.z, y: c.y, form, melee: D.melee,
        tint: (i) => { const ab = abilityOf(h.hero, SLOTS[i - 1]), f = form(i), el = (f ? ab.forms[f - 1].element : undefined) ?? ab.element; return el === 'near' ? tintOf(ELEMENTS[nearElement(c.state, h.x, h.z)] ?? '', WHITE, true) : tintOf(el, own[h.color % 4], false); },
        foe: (id) => { const e = c.state.enemies.find((q) => q.id === id); return e ? { x: e.px + (e.x - e.px) * c.alpha, z: e.pz + (e.z - e.pz) * c.alpha, r: 0.45 * e.scale } : null; },
        towers: c.state.towers, friends: c.state.heroes.filter((q) => q !== h && q.state === 'alive'), hearth, roads,
      });
    },
    dispose: () => A.dispose(),
  };
}
/** The same over the ground of the night. */
export function createNightAim(ctx: SwarmCtx): SwarmSystem {
  const A = new Aiming(ctx.engine.scene, ctx.y), own = [0, 1, 2, 3].map(mine); let time = 0;
  return {
    update(c) {
      time += c.dt; const h = c.state.heroes[c.slot]; if (!h || !aimUi.more || h.state !== 'alive') { A.draw(null); return; } const k = Math.hypot(h.x - h.px, h.z - h.pz) > 3 ? 1 : c.alpha;
      A.named(aimUi.slot ? abilityOf(h.hero, SLOTS[aimUi.slot - 1]).id : '');
      A.draw({
        dt: c.dt, time, hero: h.hero, x: h.px + (h.x - h.px) * k, z: h.pz + (h.z - h.pz) * k, sx: h.x, sz: h.z, y: c.y, form: () => 0, melee: HEROES[h.hero].melee,
        tint: (i) => tintOf(ELEMENTS[(i === 4 ? ULT_EL : CAST_EL)[h.hero] ?? 0], own[h.color % 4], false), foe: (id) => { const f = c.state.foes.find((q) => q.id === id); return f ? { x: f.x, z: f.z, r: 0.5 } : null; },
        towers: [], friends: [], hearth: null, roads: [],
      });
    },
    dispose: () => A.dispose(),
  };
}
