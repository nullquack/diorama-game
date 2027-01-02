/** The one ability of each figure (slot a): button, shape, reach and landing as by day, numbers of its own (docs/round4/horde.md 4). Where it lies: lands.ts. Damage in goblins' health, so that it stays worth pressing all night; from level twenty half as much again, by itself. */
import { abilityOf } from '@/content/heroes';
import type { Ground, Landing } from '@/sim/landing';
import type { AbilityId } from '@/sim/types';
import { TRAIT } from '../content/figures';
import { FF, type Area, type Helper, type Shot, type SwarmHero } from '../types';
import type { FoeX, HurtOpts } from './api';
import { beetle, blast, blow, boom, hold, slowTo, standing, thick, toward } from './arms/common';
import { decoy } from './arms/wardens';
import type { Hand } from './hand';
import { aimFoes, arrives, bears, groundOf, nightAuto, nightLanding, nightShape } from './lands';
import type { World } from './world';

/** seconds until it is ready again, before haste; what haste counts for; pressed so much too early it goes off all the same; a second press sooner than `again` after the first is still the first, from a nervous finger; from that level on … so many times as much */
export const CAST = {
  cd: { rootarrow: 8, goldseam: 8.5, inkline: 9, punchbolt: 9.5, flareup: 6, haulin: 8.5, calledhome: 8.5, fetch: 9, leap: 8, shadowstep: 8.5 } as Partial<Record<AbilityId, number>>,
  haste: 0.5, early: 0.1, again: 0.3, from: 20, late: 1.5, /** nobody can touch whoever has just come down */ safe: 0.15,
};
const N = {
  rootarrow: { dmg: 3, near: 1.5, root: 1.5, speed: 60 }, goldseam: { cut: 1.2, burst: 3 }, inkline: { dmg: 1.4, dur: 2.4, big: 1, ink: 5 }, punchbolt: { dmg: 3.8, knock: 4.5, speed: 70 },
  flareup: { dmg: 3.2, share: 0.5, near: 1.7, most: 2, burn: 3, dps: 0.5 }, haulin: { dmg: 2, at: 2.2, held: 0.8, pull: 0.22 }, calledhome: { land: 1.8, stun: 0.4, home: 3.4, w: 1.5, wait: 3, far: 8, more: 1.25, speed: 26 },
  fetch: { r: 2.4, dmg: 3.2, bite: 5, up: 0.55, pet: TRAIT.embla.helpers, see: 9 }, leap: { dmg: 3.4, slow: 0.6, slowT: 2, air: 1.4, down: 2 }, shadowstep: { r: 1.6, dmg: 1.6, dur: 3.5, k: 0.5 },
} as const;
/** his copy stands for so long, and so long he can trade places with it */ export const copyStays = (h: SwarmHero): number => N.shadowstep.dur * h.stats.lasting;
/** what an ability still has lying about: gone when its owner goes */
interface Out { /** the hammer where it fell, or the one on its way home */ hammer: Shot | null; /** pressed again before it had landed */ early: boolean; copy: Helper | null; /** the first press */ at: number }
const outs = new WeakMap<SwarmHero, Out>(); const out = (h: SwarmHero): Out => { let o = outs.get(h); if (!o) outs.set(h, o = { hammer: null, early: false, copy: null, at: -9 }); return o; };
const grounds = new WeakMap<World, Ground>(); export const groundIn = (w: World): Ground => { let g = grounds.get(w); if (!g) grounds.set(w, g = groundOf(w.grid)); return g; };
/** so many seconds between two of them in these hands */
export const restOf = (h: SwarmHero): number => (CAST.cd[abilityOf(h.hero, 'a').id] ?? 8) / (1 + CAST.haste * (h.stats.haste - 1));
type P = { x: number; z: number };
interface Cx { w: World; me: Hand; h: SwarmHero; l: Landing; /** radii */ K: number; B(n: number): number; q(knock?: number, from?: P, way?: boolean): HurtOpts; /** whom the hand means */ id: number; at: P | null }

/** `at`: the place under the hand, null = the game chooses. Says itself when it cannot. */
export function castA(w: World, me: Hand, at: P | null, id: number): void {
  const h = me.h, now = w.now; if (h.state !== 'alive') return; if (h.againAt > now) { pressAgain(w, me); return; } const left = h.aAt - now; if (left > CAST.early + 1e-6) { w.emit({ e: 'denied', by: h.id, why: 'cooldown', slot: 'a' }); return; }
  const ab = abilityOf(h.hero, 'a').id, S = nightShape(ab), g = groundIn(w); let meantId = id > 0 && w.byId(id) ? id : 0;
  if (!at) { const a = nightAuto(g, h, aimFoes(w.state.foes, w.state.heroes, now, S.delay, h), 'a'); at = a; meantId = a.id; }
  let mark: { id: number; x: number; z: number } | null = null; if (S.snapAir) { const m = w.nearest(at.x, at.z, S.snap ?? 2, (q) => !q.flying); if (m && Math.hypot(m.f.x - h.x, m.f.z - h.z) <= S.reach + 0.5) mark = { id: m.f.id, x: m.f.x, z: m.f.z }; }
  const l = nightLanding(g, h, 'a', at, mark), rest = restOf(h), B = (n: number): number => beetle(w) * n * (0.5 + 0.5 * h.stats.might) * (w.state.level >= CAST.from ? CAST.late : 1);
  w.src = 'cast'; out(h).at = now; h.aMax = rest; h.aAt = now + Math.max(0, left) + rest; w.emit({ e: 'cast', by: h.id, hero: h.hero, slot: 'a', x: h.x, z: h.z, tx: l.x, tz: l.z, dir: l.dir }); h.aim = l.dir;
  DO[ab]?.({ w, me, h, l, K: Math.sqrt(h.stats.area), B, q: (knock = 0, from, way = false) => ({ ...blow(me, 'cast', { crit: h.stats.crit, critMul: h.stats.critMul, knock }, from), way }), id: meantId, at });
}
/** home with the hammer, back to the copy */
function pressAgain(w: World, me: Hand): void {
  const h = me.h, o = out(h); if (w.now < o.at + CAST.again - 1e-6) return; w.src = 'cast'; if (h.hero === 'tora') { if (!o.hammer) { o.early = true; return; } comesHome(w, me); return; }
  const c = o.copy; h.againAt = 0; if (!c || c.ttl <= 0) return; const x = h.x, z = h.z; o.copy = null; c.ttl = 0; w.emit({ e: 'cast', by: h.id, hero: h.hero, slot: 'a', x, z, tx: c.x, tz: c.z, dir: toward(x, z, c.x, c.z) }); arrives(h, c.x, c.z); me.safe = Math.max(me.safe, w.now + 0.3);
}
/** the host has changed, the night moved house, or it is day: whatever was still out there is not any more */
export function castsOver(h: SwarmHero, now: number): void { if (h.againAt > now) h.aAt = Math.min(h.aAt, now + h.aMax); h.againAt = 0; const o = outs.get(h); if (o) { o.hammer = null; o.early = false; if (o.copy) o.copy.ttl = 0; o.copy = null; } }

const DO: Partial<Record<AbilityId, (c: Cx) => void>> = {
  // three arrows, each for somebody else: what it hits stays where it is, and so do the nearest of them
  rootarrow(c) {
    const { w, me, h, l, B, K } = c, S = nightShape('rootarrow'), R = N.rootarrow, step = S.fan![1], taken: FoeX[] = []; for (let i = 0; i < l.n; i++) {
      const dir = l.dir + (i - (l.n - 1) / 2) * step, s = Math.sin(dir), k = Math.cos(dir); let m: FoeX | null = null, d = S.reach; for (const q of w.lane(h.x, h.z, dir, S.reach, S.r)) { if (taken.includes(q)) continue; const e = (q.f.x - h.x) * s + (q.f.z - h.z) * k; if (e < d) { d = e; m = q; } }
      d = Math.max(0.5, d); w.shoot({ kind: 'arrow', owner: me.slot, src: 'cast', x: h.x, z: h.z, dir, speed: R.speed, r: 0.3, life: d / R.speed, dmg: 0, pierce: 1e9, evolved: true }); if (!m) continue; const t = m; taken.push(t); let x = t.f.x, z = t.f.z;
      w.after(d / R.speed, () => { if (!t.dead) { x = t.f.x; z = t.f.z; if (!w.hurt(t, B(R.dmg), c.q(0.4, h, true))) w.ail(t, 'root', R.root * h.stats.lasting); } boom(w, me.slot, 'cast', x, z, S.first! * K); const q = c.q(0, { x, z }); for (const e of w.query(x, z, S.first! * K)) if (e !== t && !w.hurt(e, B(R.near), q)) w.ail(e, 'root', R.root * h.stats.lasting); });
    }
  },
  // through them, and the seam she leaves bursts
  goldseam(c) {
    const { w, me, h, l, B } = c, S = nightShape('goldseam'), time = S.time!, x = h.x, z = h.z; bears(h, 'goldseam', l); me.safe = Math.max(me.safe, w.now + time + CAST.safe); const len = Math.max(0.5, l.len);
    w.after(time * 0.6, () => { const q = c.q(0.3, { x, z }, true); for (const m of w.lane(x, z, l.dir, len, l.r)) w.hurt(m, B(N.goldseam.cut), q); w.smash(l.x, l.z, 1.6, me.slot); });
    w.area({ kind: 'seam', owner: me.slot, src: 'cast', x, z, dir: l.dir, len, r: l.r, dur: S.delay, evolved: true, onEnd: () => { const s = Math.sin(l.dir), k = Math.cos(l.dir); for (const e of [0.15, 0.5, 0.85]) { boom(w, me.slot, 'cast', x + s * len * e, z + k * len * e, l.r); w.smash(x + s * len * e, z + k * len * e, l.r, me.slot); } const q = c.q(1.2, { x: x + s * len / 2, z: z + k * len / 2 }); for (const m of w.lane(x, z, l.dir, len, l.r)) w.hurt(m, B(N.goldseam.burst), q); } });
  },
  // nobody on foot gets over it. Whoever is pressed against it stands on the side it came from
  inkline(c) {
    const { w, me, l, B, h } = c, I = N.inkline, /** along the line, not the way she looks */ dir = toward(l.x0, l.z0, l.x, l.z), s = Math.sin(dir), k = Math.cos(dir), side = new Map<number, number>();
    w.after(nightShape('inkline').delay, () => { w.area({ kind: 'inkline', owner: me.slot, src: 'cast', x: (l.x0 + l.x) / 2, z: (l.z0 + l.z) / 2, dir, len: l.len, r: l.r, dur: I.dur * h.stats.lasting, step: (a: Area) => {
      for (const m of w.lane(l.x0, l.z0, dir, l.len, l.r + 0.35)) {
        const d = (m.f.x - l.x0) * k - (m.f.z - l.z0) * s, had = side.get(m.f.id); if (had === undefined) { const foot = !m.flying, big = m.boss || m.type === 'stag'; side.set(m.f.id, foot && !big ? (d < 0 ? -1 : 1) : 0); if (foot) { if (w.hurt(m, B(I.dmg), c.q(0, a))) continue; w.ail(m, 'ink', I.ink); if (big) slowTo(w, m, 0.5, I.big); } }
        const q = side.get(m.f.id)!; if (!q || m.flying) continue; const keep = l.r + m.r * 0.6; if (d * q < keep) { const p = w.free(m.f.x + k * (keep * q - d), m.f.z - s * (keep * q - d), Math.min(0.9, m.r)); m.f.x = p.x; m.f.z = p.z; }
      } } }); });
  },
  // one bolt through the lot of them
  punchbolt(c) { const { w, me, h, l, B } = c, S = nightShape('punchbolt'), R = N.punchbolt; w.after(S.delay, () => { if (standing(me)) w.shoot({ kind: 'ball', owner: me.slot, src: 'cast', x: h.x, z: h.z, dir: l.dir, speed: R.speed, r: S.r, life: S.reach / R.speed, dmg: B(R.dmg), pierce: 1e9, knock: R.knock, crit: h.stats.crit, critMul: h.stats.critMul, evolved: true }); }); },
  // whoever burns goes off; the rest have caught fire
  flareup(c) {
    const { w, me, l, B, K } = c, F = N.flareup, x = l.x, z = l.z, r = l.r * K, all = [...w.query(x, z, r)], off = all.filter((m) => m.burnT > 0), takes = new Map<FoeX, number>(); w.smash(x, z, r, me.slot); boom(w, me.slot, 'cast', x, z, r, off.length > 0);
    for (const o of off) { boom(w, me.slot, 'cast', o.f.x, o.f.z, F.near * K); for (const m of w.query(o.f.x, o.f.z, F.near * K)) if (m !== o) takes.set(m, Math.min(F.most, (takes.get(m) ?? 0) + 1)); } for (const o of off) if (!takes.has(o)) takes.set(o, 0);
    const q = c.q(0.6, { x, z }); for (const o of off) o.burnT = 1e-3; /* its fire is used up */ for (const [m, n] of takes) if (!m.dead) w.hurt(m, B(F.dmg) * ((off.includes(m) ? 1 : 0) + n * F.share), q); for (const m of all) if (!m.dead && !off.includes(m)) w.ail(m, 'burn', F.burn, B(F.dps), me.slot);
  },
  // up to six on one line, laid down in front of her. Who is being hauled already stays with whoever was first
  haulin(c) {
    const { w, me, h, l, B } = c, S = nightShape('haulin'), R = N.haulin; w.area({ kind: 'thread', owner: me.slot, src: 'cast', x: l.x0, z: l.z0, dir: l.dir, len: S.reach, r: 0.3, dur: 0.45, evolved: true });
    w.after(S.delay, () => {
      const s = Math.sin(l.dir), k = Math.cos(l.dir), got = w.lane(l.x0, l.z0, l.dir, S.reach, S.r).filter((m) => m.haulT <= w.now).map((m) => ({ m, d: (m.boss ? -50 : 0) + (m.f.x - l.x0) * s + (m.f.z - l.z0) * k })).sort((a, b) => a.d - b.d || a.m.f.id - b.m.f.id).slice(0, S.most); let i = 0;
      for (const { m } of got) { m.haulT = w.now + R.pull + R.held; if (w.hurt(m, B(R.dmg), c.q(0, h))) continue; const a = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.55; i++; w.carry(m, h.x + s * R.at + k * a, h.z + k * R.at - s * a, R.pull); hold(w, m, R.pull + R.held * h.stats.lasting); } w.smash(h.x + s * R.at, h.z + k * R.at, 1.2, me.slot);
    });
  },
  // the hammer lands there, and waits to be called
  calledhome(c) {
    const { w, me, h, l, B, K } = c, R = N.calledhome, o = out(h), delay = nightShape('calledhome').delay, rest = h.aMax; o.hammer = null; o.early = false; h.againAt = w.now + delay + R.wait; h.aAt = h.againAt + 1.5 + rest;
    w.shoot({ kind: 'sledge', owner: me.slot, src: 'cast', x: h.x, z: h.z, dir: l.dir, speed: Math.hypot(l.x - h.x, l.z - h.z) / delay, r: 0.9, life: delay, dmg: 0, lob: true, evolved: true, onEnd: () => { const x = l.x, z = l.z;
      if (h.state === 'gone') return; blast(w, x, z, l.r * K, B(R.land), c.q(0.6), true, (m) => w.ail(m, 'stun', R.stun)); if (!standing(me)) { ends(w, h); return; }
      const lies = o.hammer = w.shoot({ kind: 'sledge', owner: me.slot, src: 'cast', x, z, h: 0, dir: l.dir, speed: 0, r: R.w * 0.7, life: R.wait + 1, dmg: 0, evolved: true }); if (lies.life <= 0) { ends(w, h); return; }
      h.againAt = w.now + R.wait; if (o.early) { comesHome(w, me); return; } w.after(R.wait, () => { if (o.hammer === lies && lies.life > 0) comesHome(w, me); });
    } });
  },
  // Glo takes the largest of them and lets go of it where they stand closest. Who wears a crown is not carried: he bites
  fetch(c) {
    const { w, me, h, l, B, K } = c, S = nightShape('fetch'), R = N.fetch, x = l.x, z = l.z, pet = R.pet, ok = (m: FoeX): boolean => !m.dead && !m.hid && Math.hypot(m.f.x - h.x, m.f.z - h.z) < S.reach + m.r + 0.5; let t: FoeX | null = null, bites: FoeX | null = null;
    const named = c.id ? w.byId(c.id) : null; if (named && ok(named)) { if (named.boss || named.elite) bites = named; else t = named; } if (!t && !bites) for (const m of w.query(x, z, S.snap ?? 1.8)) { if (!ok(m)) continue; if (m.boss || m.elite) { if (!bites || m.f.hp > bites.f.hp) bites = m; } else if (!t || m.f.maxHp > t.f.maxHp || (m.f.maxHp === t.f.maxHp && m.f.id < t.f.id)) t = m; }
    if (!t && !bites) { t = w.nearest(x, z, S.reach, (m) => m.boss || m.elite || !ok(m)); if (!t) return; } const M = me.mem; w.after(S.delay, () => {
      if (t && !t.dead) { const m = t, s = thick(w, h.x, h.z, R.see, R.r, 1)[0], /** they walk on while it hangs there: he lets go where they will be */ c0 = s && w.nearest(s.x, s.z, 1, (q) => q === m), v = c0 && !(c0.f.flags & (FF.FROZEN | FF.STUNNED)) ? Math.min(6, c0.f.speed) * R.up : 0, p = !s ? { x, z } : { x: s.x + Math.sin(c0?.f.dir ?? 0) * v, z: s.z + Math.cos(c0?.f.dir ?? 0) * v }; if (w.carry(m, p.x, p.z, R.up, 2.6)) { M.haul = m.f.id; M.haulT = w.now + R.up; w.after(R.up, () => { boom(w, me.slot, 'cast', p.x, p.z, R.r * K, true); blast(w, p.x, p.z, R.r * K, B(R.dmg) * pet, c.q(1), true, undefined, false); }); return; } bites = m; }
      if (bites && !bites.dead) { M.haul = bites.f.id; M.haulT = w.now + 0.4; w.hurt(bites, B(R.bite) * pet, c.q(0.5, h)); boom(w, me.slot, 'cast', bites.f.x, bites.f.z, 1.2); }
    }); M.haul = (t ?? bites)!.f.id; M.haulT = w.now + S.delay + 0.05;
  },
  // over their heads and down hard; what flies comes down with her
  leap(c) {
    const { w, me, h, l, B, K } = c, S = nightShape('leap'), R = N.leap, time = S.time!; bears(h, 'leap', l); me.safe = Math.max(me.safe, w.now + time + CAST.safe);
    w.after(time, () => { if (!standing(me)) return; const r = S.end! * K, x = h.x, z = h.z, q = c.q(1, { x, z }); boom(w, me.slot, 'cast', x, z, r, true); w.smash(x, z, r, me.slot); for (const m of w.query(x, z, r)) { const air = m.flying; if (w.hurt(m, B(R.dmg) * (air ? R.air : 1), q)) continue; if (air) w.bring(m, R.down); w.ail(m, 'slow', R.slowT * h.stats.lasting, R.slow); } });
  },
  // a step aside, and a copy for them to go for
  shadowstep(c) {
    const { w, me, h, l, B, K } = c, R = N.shadowstep, o = out(h), x = h.x, z = h.z, dur = copyStays(h); if (o.copy) o.copy.ttl = 0; bears(h, 'shadowstep', l); me.safe = Math.max(me.safe, w.now + CAST.safe); blast(w, l.x, l.z, R.r * K, B(R.dmg), c.q(0.4), false);
    o.copy = decoy(w, me, x, z, dur, R.k, false, null); h.againAt = w.now + dur;
  },
};
/** the hammer is back, or lost: from here on she waits */
function ends(w: World, h: SwarmHero): void { const o = out(h); o.hammer = null; h.againAt = 0; h.aAt = w.now + h.aMax; }
function comesHome(w: World, me: Hand): void {
  const h = me.h, o = out(h), lies = o.hammer, R = N.calledhome; h.againAt = 0; if (!lies) return; const x = lies.x, z = lies.z, far = Math.hypot(h.x - x, h.z - z); lies.life = 0; if (!standing(me)) { ends(w, h); return; }
  const B = beetle(w) * R.home * (0.5 + 0.5 * h.stats.might) * (w.state.level >= CAST.from ? CAST.late : 1) * (far > R.far ? R.more : 1); w.emit({ e: 'cast', by: h.id, hero: h.hero, slot: 'a', x, z, tx: h.x, tz: h.z, dir: toward(x, z, h.x, h.z) });
  const s = o.hammer = w.shoot({ kind: 'sledge', owner: me.slot, src: 'cast', x, z, dir: toward(x, z, h.x, h.z), speed: R.speed, r: R.w, life: 4, dmg: B, pierce: 1e9, knock: 0.6, crit: h.stats.crit, critMul: h.stats.critMul, evolved: true, returns: 0, home: 1, onEnd: () => ends(w, h) }); if (s.life <= 0) ends(w, h);
}
