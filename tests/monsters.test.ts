/** The seven who came in round four: door, veil, bang, balloon, swoop, the dragon's round, the flock; who is weak to what; and what blinding, a throw and a toad forbid everybody. */
import { describe, expect, it } from 'vitest';
import { ELITE, ENEMIES, enemiesBuilt, KIN, whyTough, whyWeak } from '@/content/enemies';
import { TOWERS } from '@/content/towers';
import { LEVEL_ORDER, loadDef } from '@/levels';
import type { LevelDef } from '@/levels/types';
import { BALLOON, dropPoint } from '@/sim/monsters/balloon';
import { ASH } from '@/sim/monsters/dragon';
import { DOOR } from '@/sim/monsters/knight';
import { FUSE } from '@/sim/monsters/sapper';
import { VEIL } from '@/sim/monsters/shade';
import { SWOOP } from '@/sim/monsters/wyvern';
import { addSoldier } from '@/sim/soldiers';
import { blind, bringDown, lift, lure, putBack } from '@/sim/states';
import { EF, ELEMENTS, ENEMY_IDS, type EnemyId, type HitSrc, type SimEvent, type TowerId } from '@/sim/types';
import type { Mob, SoldierX } from '@/sim/world';
import { finite, flat, Rig } from './sim-util';

const rig = (def?: LevelDef): Rig => new Rig(def).noHero();
const gone = (m: Mob): number => m.e.maxHp - m.e.hp;
const of = <K extends SimEvent['e']>(l: SimEvent[], e: K): Extract<SimEvent, { e: K }>[] => l.filter((q) => q.e === e) as Extract<SimEvent, { e: K }>[];
/** somebody who stands there, hits nobody and lasts */
const guard = (r: Rig, x: number, z: number, hp = 1e5): SoldierX => addSoldier(r.sim.w, 'guard', x, z, x, z, hp, { owner: -1 });
const stand = (m: Mob, hp = 1e6): Mob => { m.e.hp = m.e.maxHp = hp; m.base = 0; return m; };

describe('weak and tough', () => {
  it('every element bites somebody, nobody is weak to what it is tough to, and nothing that flies shrugs off what the towers for the air carry', () => {
    const E = ELEMENTS.filter((e) => e); for (const e of E) { expect(ENEMY_IDS.filter((id) => ENEMIES[id].weak === e).length, e).toBeGreaterThan(2); expect(ENEMY_IDS.every((id) => ENEMIES[id].weak === e), e).toBe(false); }
    for (const id of ENEMY_IDS) { const d = ENEMIES[id]; expect(d.weak, id).not.toBe(d.tough); expect(KIN[d.kin].name.en, id).toBeTruthy(); if (d.alt > 0 && !d.boss) expect(d.tough, id).toBe(''); }
  });
  it('can say why', () => {
    for (const id of ENEMY_IDS) { const d = ENEMIES[id], tough = whyTough(id); expect(whyWeak(id).en, id).toBeTruthy(); expect(whyWeak(id).no, id).toBeTruthy(); expect(!!tough, id).toBe(!!d.tough); }
    expect(whyWeak('beetle').en).toBe('cloth, straw and tar'); expect(whyWeak('larva').no).toBe('tønna er våt'); expect(whyTough('mouse')!.en).toBe('eats brambles'); expect(whyTough('dragon')!.no).toBe('det er alt hun har'); expect(whyWeak('moth').en).toBe('ice on the wings');
  });
  it('all twenty-six are in the game', () => { expect(enemiesBuilt().length).toBe(26); expect(new Set(ENEMY_IDS.map((id) => ENEMIES[id].name.en)).size).toBe(26); });
});

describe('the door', () => {
  const A = ENEMIES.knight.armour, front = 100 * DOOR.mul - A, full = 100 - A;
  /** one blow of 100 from that side; 0 = straight ahead of it, in degrees */
  const from = (r: Rig, m: Mob, deg: number, src: HitSrc = 'arrow'): number => { const w = r.sim.w, h = m.e.hp, a = m.e.dir + (deg * Math.PI) / 180; w.from(m.e.x + Math.sin(a) * 5, m.e.z + Math.cos(a) * 5, () => w.damage(m, 100, src, -1)); return h - m.e.hp; };
  const knight = (o: { elite?: boolean } = {}): { r: Rig; m: Mob } => { const r = rig(), m = stand(r.spawn('knight', 30, o)); r.run(1); m.armour = A; return { r, m }; };
  it('stops three quarters from the front and nothing from behind', () => {
    const { r, m } = knight(); expect(m.e.flags & EF.GUARD).toBeTruthy(); expect(from(r, m, 0)).toBeCloseTo(front, 3); expect(from(r, m, 65)).toBeCloseTo(front, 3); expect(from(r, m, -65)).toBeCloseTo(front, 3); expect(from(r, m, 75)).toBeCloseTo(full, 3); expect(from(r, m, 180)).toBeCloseTo(full, 3);
    const hits = of(r.sim.w.ev, 'hit').slice(-5); expect(hits.map((h) => h.g ?? 0)).toEqual([1, 1, 1, 0, 0]);
  });
  it('is a castle gate when it is crowned', () => { const { r, m } = knight({ elite: true }); expect(from(r, m, 85)).toBeCloseTo(front, 3); expect(from(r, m, 95)).toBeCloseTo(full, 3); });
  it('asks where the tower stands, or where it landed', () => {
    const r = rig(), ahead = r.tower(2, 'watch'), behind = r.tower(0, 'watch'), m = stand(r.spawn('knight', 30)), w = r.sim.w; r.sim.w.towers.forEach((t) => { t.cd = 1e9; }); r.run(1); const hit = (by: number): number => { const h = m.e.hp; w.damage(m, 100, 'arrow', 100 + by); return h - m.e.hp; };
    expect(hit(ahead.t.id)).toBeCloseTo(front, 3); expect(hit(behind.t.id)).toBeCloseTo(full, 3); const h = m.e.hp; w.from(m.e.x - 1, m.e.z, () => w.blast(m.e.x - 1, m.e.z, 2, 100, 'blast', 100 + ahead.t.id, { flat: true })); expect(h - m.e.hp).toBeCloseTo(full, 3);
  });
  it('is no help against what comes from nowhere: smoke, flames on its skin, thorns, whatever is muted', () => {
    const { r, m } = knight(), w = r.sim.w; let was = m.e.hp; w.mute(() => w.damage(m, 100, 'smoke', -1)); expect(was - m.e.hp).toBeCloseTo(100, 3);
    const t = r.tower(2, 'watch'); t.cd = 1e9; was = m.e.hp; w.burn(m, 10, 1, 100 + t.t.id); w.poison(m, 10, 1, 100 + t.t.id); r.run(1.2); const both = was - m.e.hp; /* the door is wood: poison is wild and bites it deeper */ expect(both).toBeGreaterThan(20); expect(both).toBeLessThan(24);
    const q = rig(), wall = q.tower(3, 'pins', 3), k = q.spawn('knight', 27); k.e.hp = k.e.maxHp = 1e6; wall.t.hp = wall.t.maxHp = 1e6; const pricks = of(q.run(5), 'hit').filter((e) => e.src === 'thorn'); expect(pricks.length).toBeGreaterThan(2); expect(pricks.every((e) => !e.g)).toBe(true);
  });
  it('drops when its mind is elsewhere, and is up again .8 s later', () => {
    const t0 = (f: (r: Rig, m: Mob) => void): void => { const { r, m } = knight(); f(r, m); r.run(0.1); expect(m.e.flags & EF.GUARD).toBe(0); expect(from(r, m, 0)).toBeCloseTo(full, 3); };
    t0((r, m) => { r.sim.w.stun(m, 1, 'stun'); }); t0((r, m) => { r.sim.w.stun(m, 1, 'freeze'); }); t0((r, m) => { m.blindT = r.sim.w.time + 1; }); t0((r, m) => { r.sim.w.knock(m, 1.2); }); t0((r, m) => { m.confT = r.sim.w.time + 1; });
    const { r, m } = knight(); r.sim.w.stun(m, 0.5, 'stun'); r.run(m.stunT - r.sim.w.time + 0.6); expect(m.e.flags & EF.GUARD).toBe(0); r.run(0.4); expect(m.e.flags & EF.GUARD).toBeTruthy(); r.sim.w.knock(m, 0.3); r.run(0.1); expect(m.e.flags & EF.GUARD).toBeTruthy();
  });
  it('a blow from the front that stuns does not open it for itself', () => { const { r, m } = knight(), w = r.sim.w, h = m.e.hp; w.from(m.e.x + 3, m.e.z, () => w.blast(m.e.x + 0.5, m.e.z, 2, 100, 'blast', -1, { stun: 1, flat: true })); void r; expect(h - m.e.hp).toBeLessThan(front + 1); });
  it('a stone that lands behind it does not care where it was thrown from, and a blocked one hardly moves it', () => {
    const r = rig(), ahead = r.tower(2, 'watch'), m = stand(r.spawn('knight', 30)), w = r.sim.w; ahead.cd = 1e9; r.run(1); const hit = (dx: number): number => { const h = m.e.hp; w.blast(m.e.x + dx, m.e.z, 2, 100, 'blast', 100 + ahead.t.id, { flat: true, knock: 2 }); return h - m.e.hp; }; expect(hit(1)).toBeCloseTo(front, 3); expect(m.kb).toBeCloseTo(0.5, 5); m.kb = 0; expect(hit(-1)).toBeCloseTo(full, 3); expect(m.kb).toBeCloseTo(2, 5); expect(w.origin.on).toBe(false);
  });
  it('who walks behind the door is in cover', () => {
    const r = rig(), w = r.sim.w, t = r.tower(2, 'watch'), m = stand(r.spawn('knight', 30)), back = r.dummy('beetle', 27); t.cd = 1e9; r.run(1); const arrow = (): void => { w.fire('needle', 100 + t.t.id, m.e.x + 6, 0.8, 0, m, 24, 50, 'needle', { pierce: 3, reach: 14 }); r.run(0.8); }; arrow(); expect(gone(m)).toBeGreaterThan(0); expect(gone(back)).toBe(0); w.stun(m, 2, 'stun'); arrow(); expect(gone(back)).toBeGreaterThan(0);
  });
  it('faces whoever holds it, so that the others get behind', () => { const r = rig(), m = r.spawn('knight', 26); m.e.hp = m.e.maxHp = 1e6; guard(r, m.e.x + 2, 1.6); let side = 0; r.run(3, () => { if (m.held) side = Math.max(side, Math.abs(Math.sin(m.e.dir - Math.PI / 2))); }); expect(side).toBeGreaterThan(0.5); });
});

describe('the veil', () => {
  const shade = (s = 24, o: { elite?: boolean } = {}): { r: Rig; m: Mob } => { const r = new Rig(), h = r.s.heroes[0]; h.x = h.px = 0; h.z = h.pz = 22; const m = stand(r.spawn('shade', s, o)); return { r, m }; };
  const unseen = (m: Mob): boolean => !!(m.e.flags & EF.HIDDEN);
  it('nobody aims at it, and a stone that falls there hits it all the same, which brings it out', () => {
    const { r, m } = shade(), w = r.sim.w; r.run(0.2); expect(unseen(m)).toBe(false); r.run(0.4); expect(unseen(m)).toBe(true); expect(w.spot(m.e.x, m.e.z, 3)).toHaveLength(0); expect(w.query(m.e.x, m.e.z, 3)).toHaveLength(1);
    expect(w.blast(m.e.x, m.e.z, 2, 50, 'blast', -1)).toBe(1); expect(gone(m)).toBeGreaterThan(20); r.run(0.05); expect(unseen(m)).toBe(false); expect(w.spot(m.e.x, m.e.z, 3)).toHaveLength(1); r.run(VEIL.after - 0.2); expect(unseen(m)).toBe(false); r.run(0.7); expect(unseen(m)).toBe(true);
  });
  it('a Warden uncovers it at four units and not at six, for everybody', () => {
    const { r, m } = shade(), h = r.s.heroes[0], at = (d: number): void => { h.x = h.px = m.e.x; h.z = h.pz = m.e.z + d; }; r.sim.w.heroes[0].cd = 1e9; r.run(1); at(6); r.run(0.3); expect(unseen(m)).toBe(true); at(4); r.run(0.1); expect(unseen(m)).toBe(false); at(8); r.run(0.3); expect(unseen(m)).toBe(false); r.run(0.3); expect(unseen(m)).toBe(true);
    const two = (): number[] => { const q = new Rig(flat(), { n: 2 }); q.s.heroes[0].z = q.s.heroes[0].pz = 22; q.s.heroes[1].x = q.s.heroes[1].px = 4; q.s.heroes[1].z = q.s.heroes[1].pz = 3; for (const x of q.sim.w.heroes) x.cd = 1e9; q.spawn('shade', 12); const l: number[] = []; q.run(14, () => { l.push(q.s.enemies.find((e) => e.type === 'shade')?.flags ?? -1); }); return l; };
    const a = two(); expect(a).toEqual(two()); expect(a.some((f) => f & EF.HIDDEN)).toBe(true); expect(a.filter((f) => !(f & EF.HIDDEN)).length).toBeGreaterThan(60);
  });
  it('walks openly out of the gate, and is always seen in the light of the Hearth, burning, marked, held or hunted', () => {
    const { r } = shade(); const m = r.sim.w.spawn('shade', 0, 0, { lane: 0 }); let first = -1; r.run(8, () => { if (first < 0 && unseen(m)) first = m.e.s; }); expect(first).toBeGreaterThanOrEqual(m.path.gate + VEIL.gate);
    for (const f of [(q: Mob, t: number) => { q.burnT = t + 9; q.burn = 1e-6; }, (q: Mob, t: number) => { q.e.mark = 1; q.markT = t + 9; }, (q: Mob, t: number) => { q.huntT = t + 9; }, (q: Mob, t: number) => { q.e.s = 54; q.path.at(54, 0, q.e as never); void t; }]) { const a = shade(); a.r.run(1); expect(unseen(a.m)).toBe(true); f(a.m, a.r.sim.w.time); a.r.run(0.2); expect(unseen(a.m)).toBe(false); a.r.run(1); expect(unseen(a.m)).toBe(false); }
  });
  it('a tower that carries a light sees it while it works', () => {
    const light = (Object.keys(TOWERS) as TowerId[]).filter((t) => TOWERS[t].light); expect(light).toContain('lens'); const { r, m } = shade(30), t = r.tower(1, 'lens'); m.armour = 1e9; t.cd = 1e9; r.run(0.5); expect(unseen(m)).toBe(false); m.e.hitT = -9; const q = shade(30), u = q.r.tower(1, 'lens'); u.t.disabledT = 99; u.t.jam = 'glue'; q.r.run(1); expect(unseen(q.m)).toBe(true);
  });
  it('is quicker unseen', () => { const { r, m } = shade(); m.base = 2; r.run(1); expect(m.e.speed).toBeCloseTo(2 * VEIL.pace, 1); });
});

describe('the keg', () => {
  const dmg = FUSE.dmg;
  it('felled among its own, the bang is ours: everybody else on the ground is hurt, walls and soldiers are not', () => {
    const r = rig(), w = r.sim.w, t = r.tower(0, 'watch'); t.cd = 1e9; const wall = r.tower(3, 'pins', 3), m = stand(r.spawn('sapper', 27)), near = r.dummy('beetle', 28), far = r.dummy('beetle', 22), fly = r.dummy('moth', 27), s = guard(r, m.e.x, 1.6); wall.t.hp = wall.t.maxHp; r.run(0.05);
    w.damage(m, 1e9, 'arrow', 100 + t.t.id); const at = { ...m.e }; expect(m.dead).toBe(true); r.run(0.15); expect(gone(near)).toBe(0); const ev = r.run(0.3), b = of(ev, 'bang'); expect(b).toHaveLength(1); expect(b[0]).toMatchObject({ ok: true, by: 100 + t.t.id, r: FUSE.r }); expect(b[0].x).toBeCloseTo(at.x, 3);
    expect(gone(near)).toBeGreaterThan(dmg * 0.6 - 1); expect(gone(near)).toBeLessThanOrEqual(dmg); expect(gone(far)).toBe(0); expect(gone(fly)).toBe(0); expect(wall.t.hp).toBe(wall.t.maxHp); expect(s.s.maxHp - s.s.hp).toBeLessThan(FUSE.men / 4); /* the goblin's own teeth */ expect(t.t.damage).toBeGreaterThan(dmg * 0.5); expect(near.e.mark).toBe(0);
  });
  it('whoever it fells is counted', () => { const r = rig(), w = r.sim.w, m = r.spawn('sapper', 27); r.spawn('silverfish', 27.6); r.run(0.05); const k = r.s.stats.kills; w.kill(m, -1); r.run(0.4); expect(r.s.stats.kegs).toBe(1); expect(r.s.stats.kills).toBe(k + 2); });
  it('frost makes the powder damp, fire makes it hot', () => {
    const go = (prep: (r: Rig, m: Mob) => void, el = 0): SimEvent[] => { const r = rig(), w = r.sim.w, m = r.spawn('sapper', 27); r.run(0.05); prep(r, m); w.with({ el }, () => w.damage(m, 1e9, 'bolt', -1)); return r.run(0.4); }; const r0 = (l: SimEvent[]): [boolean, number] => { const b = of(l, 'bang'); expect(b).toHaveLength(1); return [b[0].ok, b[0].r]; };
    expect(r0(go(() => { /* dry */ }))).toEqual([true, FUSE.r]); expect(r0(go((r, m) => { r.sim.w.stun(m, 2, 'freeze'); }))[0]).toBe(false); expect(r0(go(() => { /* a cold blow */ }, ELEMENTS.indexOf('frost')))[0]).toBe(false); expect(r0(go(() => { /* a hot one */ }, ELEMENTS.indexOf('fire')))[1]).toBeCloseTo(FUSE.r * FUSE.hot, 5); expect(r0(go((r, m) => { m.burnT = r.sim.w.time + 5; }))[1]).toBeCloseTo(FUSE.r * FUSE.hot, 5); expect(r0(go((r, m) => { m.burnT = r.sim.w.time + 5; m.freezeT = m.burnT; }))[0]).toBe(false);
    const g = rig(), w = g.sim.w, cold = g.tower(0, 'globe'); cold.cd = 1e9; const m = g.spawn('sapper', 27); g.run(0.05); w.damage(m, 1e9, 'frost', 100 + cold.t.id); expect(of(g.run(0.4), 'bang')[0].ok).toBe(false);
  });
  it('five in a row set each other off, one after the other, and then it is over', () => {
    const r = rig(), w = r.sim.w, l = Array.from({ length: 5 }, (_, i) => r.spawn('sapper', 20 + i * 0.5)); for (const m of l) m.base = 0; r.run(0.05); const at: number[] = []; w.kill(l[0], -1); r.run(3, () => { for (const e of w.ev) if (e.e === 'bang') at.push(w.time); }); expect(l.every((m) => m.dead)).toBe(true); expect(at).toHaveLength(5); expect(at[1] - at[0]).toBeGreaterThan(0.2); expect(at[4] - at[1]).toBeGreaterThan(0.2); expect(at[4]).toBeLessThan(at[0] + 2); expect(r.s.stats.kegs).toBe(4); finite(r.s);
  });
  it('at a wall it lights the fuse, says so, and takes the wall and everybody around with it', () => {
    const r = rig(), wall = r.tower(3, 'pins', 3), m = r.spawn('sapper', 24), mate = r.dummy('beetle', 28.2), hp = wall.t.hp; mate.laneT = mate.e.lane = 1; const ev: SimEvent[] = []; for (let i = 0; i < 120 && !m.dead; i++) ev.push(...r.run(1 / 30));
    expect(m.dead).toBe(true); const tell = of(ev, 'tell').filter((e) => e.id === m.e.id); expect(tell).toHaveLength(1); expect(tell[0].dur).toBeGreaterThanOrEqual(0.8); expect(tell[0].towers).toEqual([wall.t.id]); expect(of(ev, 'act').some((e) => e.act === 'windup')).toBe(true); expect(hp - wall.t.hp).toBeGreaterThan(FUSE.wall * r.sim.w.biteMul - 1); expect(hp - wall.t.hp).toBeLessThan(FUSE.wall * r.sim.w.biteMul + 20); expect(gone(mate)).toBeGreaterThan(15); expect(of(ev, 'bang')).toHaveLength(1); r.run(0.5); expect(r.s.stats.leaked).toBe(0);
  });
  it('soldiers step aside, and it goes off among them', () => {
    const r = rig(), m = r.spawn('sapper', 20), s = guard(r, -4, 0.6), ev: SimEvent[] = []; let held = false; for (let i = 0; i < 150 && !m.dead; i++) { ev.push(...r.run(1 / 30)); held ||= !!m.held; } expect(m.dead).toBe(true); expect(held).toBe(false); expect(of(ev, 'tell')).toHaveLength(1); expect(s.s.maxHp - s.s.hp).toBeCloseTo(FUSE.men * r.sim.w.biteMul, 0);
  });
  it('a stun puts the match out: it has to begin again, and says so again', () => {
    const r = rig(); r.tower(3, 'pins', 3); const m = r.spawn('sapper', 27), ev: SimEvent[] = []; for (let i = 0; i < 90 && m.phase !== 1; i++) ev.push(...r.run(1 / 30)); expect(m.phase).toBe(1); ev.push(...r.run(0.5)); r.sim.w.stun(m, 1.2, 'stun'); ev.push(...r.run(1)); expect(m.dead).toBe(false); expect(m.phase).toBe(0); ev.push(...r.run(0.3)); expect(of(ev, 'tell')).toHaveLength(2); r.run(1.2); expect(m.dead).toBe(true);
  });
  it('thrown or lured away from the wall it does nothing to it: the match is out, and it has to run up and begin again', () => {
    const at = (f: (w: Rig['sim']['w'], m: Mob) => void): { tells: number; early: number; left: number; r: Rig } => {
      const r = rig(), w = r.sim.w, wall = r.tower(3, 'pins', 3), m = r.spawn('sapper', 27); wall.t.hp = wall.t.maxHp = 1e4; m.e.hp = m.e.maxHp = 1e6; for (let i = 0; i < 90 && m.phase !== 1; i++) r.run(1 / 30); const lit = m.e.s, ev: SimEvent[] = [...r.ev]; ev.push(...r.run(0.3)); f(w, m); ev.push(...r.run(0.1));
      const out = m.phase; ev.push(...r.run(0.65)); const early = of(ev, 'bang').length, hp = wall.t.hp; if (out === 0) expect(hp).toBe(1e4); for (let i = 0; i < 400 && !m.dead; i++) { expect(m.phase === 1 ? Math.abs(m.e.s - lit) : 0).toBeLessThan(FUSE.touch); ev.push(...r.run(1 / 30)); } expect(m.dead).toBe(true); return { tells: of(ev, 'tell').length, early, left: wall.t.hp, r };
    };
    const hit = 1e4 - FUSE.wall * rig().sim.w.biteMul; for (const f of [(w: Rig['sim']['w'], m: Mob) => { w.knock(m, 3); }, (w: Rig['sim']['w'], m: Mob) => { expect(putBack(w, m, 6)).toBeGreaterThan(5); }, (w: Rig['sim']['w'], m: Mob) => { expect(lure(w, m, m.e.x - 4, 4, 1.5)).toBe(true); }]) { const a = at(f); expect(a.tells).toBe(2); expect(a.early).toBe(0); expect(a.left).toBeCloseTo(hit, 3); }
    const nudge = at((w, m) => { w.knock(m, 0.3); }); expect(nudge.tells).toBe(1); expect(nudge.early).toBe(1); expect(nudge.left).toBeCloseTo(hit, 3);   // it takes more than a shove
  });
  it('a shove at the Hearth does not make a kill of it', () => { const r = rig(), m = r.spawn('sapper', 56); m.e.hp = m.e.maxHp = 1e6; for (let i = 0; i < 90 && m.phase !== 1; i++) r.run(1 / 30); expect(m.mode).toBe('lamp'); r.sim.w.knock(m, 0.3); const ev = r.run(1.2); expect(m.dead).toBe(true); expect(of(ev, 'bang')).toHaveLength(1); expect(r.s.lampHp).toBeCloseTo(100 - m.lamp, 3); expect(r.s.stats.kills).toBe(0); expect(of(ev, 'die')).toHaveLength(0); });
  it('at the Hearth it goes off once: counted as through, nothing to pick up', () => { const r = rig(), m = r.spawn('sapper', 52), g = r.s.goldEarned; const ev = r.run(5); expect(m.dead).toBe(true); expect(of(ev, 'bang')).toHaveLength(1); expect(r.s.stats.leaked).toBe(1); expect(r.s.stats.kills).toBe(0); expect(r.s.lampHp).toBeCloseTo(100 - m.lamp, 3); expect(r.s.stats.lampBy.sapper).toBeCloseTo(m.lamp, 3); expect(r.s.goldEarned).toBe(g); expect(r.s.pickups).toHaveLength(0); });
  it('pushes past whoever is slow', () => { const r = rig(); for (let i = 0; i < 6; i++) { const q = r.spawn('mold', 20 + i); q.e.hp = q.e.maxHp = 1e6; } const m = r.spawn('sapper', 17); r.run(8); expect(m.e.s).toBeGreaterThan(17 + 8 * m.base * 0.75); });
  it('crowned: two kegs', () => { const r = rig(), w = r.sim.w, m = r.spawn('sapper', 27, { elite: true }), near = r.dummy('beetle', 29.6); near.armour = 0; r.run(0.05); w.kill(m, -1); const b = of(r.run(0.4), 'bang')[0]; expect(b.r).toBe(FUSE.crowned.r); expect(gone(near)).toBeGreaterThan(dmg); });
});

describe('the flock', () => {
  it('swings as one, does not queue, and bites once each', () => {
    const r = rig(), l = Array.from({ length: 8 }, () => r.spawn('bats', 10)); r.run(2); const s = l.map((m) => m.e.s); expect(Math.max(...s) - Math.min(...s)).toBeLessThan(0.9); let lo = 9, hi = -9; r.run(6, () => { const mid = l.reduce((a, m) => a + m.e.lane, 0) / 8; lo = Math.min(lo, mid); hi = Math.max(hi, mid); }); expect(hi - lo).toBeGreaterThan(1); for (const m of l) expect(Math.abs(m.e.lane)).toBeLessThanOrEqual(m.path.width / 2);
    const q = rig(), b = q.spawn('bats', 52); q.run(9); const loss = q.s.lampMaxHp - q.s.lampHp; expect(loss).toBeGreaterThan(b.lamp * 2); expect(loss / b.lamp).toBeLessThan(6); const x = rig(), f = x.spawn('bats', 20); x.sim.w.stun(f, 2, 'stun'); x.run(1); expect(f.e.alt).toBeCloseTo(0.5, 1);
  });
});

describe('the balloon', { timeout: 60000 }, () => {
  const crew = (r: Rig): Mob[] => r.sim.w.mobs.filter((m) => m.d.id === 'beetle' && !m.dead);
  it('lets three down on the road, in good time, and is light afterwards', () => {
    const r = rig(), w = r.sim.w, P = dropPoint(w, w.airPaths[0])!; expect(P.s).toBeGreaterThanOrEqual(60 * BALLOON.from); expect(P.s).toBeLessThanOrEqual(60 * BALLOON.to); const m = r.spawn('balloon', P.s - 2); stand(m); m.base = 1.5; const v0 = ((): number => { r.run(0.5); return m.e.speed; })(); const ev: SimEvent[] = []; let n0 = -1; r.run(6, () => { ev.push(...w.ev); if (n0 < 0 && crew(r).length) n0 = w.time; });
    const l = crew(r), t = of(ev, 'tell'), a = of(ev, 'act').find((e) => e.act === 'summon')!; expect(l).toHaveLength(3); expect(a.dur).toBe(BALLOON.hover); expect(t).toHaveLength(1); expect(t[0]).toMatchObject({ r: BALLOON.r }); expect(t[0].x).toBeCloseTo(P.x, 3); for (const k of l) { expect(k.e.hp).toBe(k.e.maxHp); expect(k.e.alt).toBeLessThan(0.1); expect(k.mode).toBe('road'); expect(k.bounty).toBeCloseTo(ENEMIES.beetle.bounty * BALLOON.pay * w.pay, 4); expect(k.e.s).toBeGreaterThan(P.rs); }
    r.run(1); expect(m.mode).toBe('road'); expect(m.e.speed).toBeGreaterThan(v0 * 1.25); expect(m.e.alt).toBeGreaterThan(ENEMIES.balloon.alt + 0.2); w.kill(m, -1); r.run(0.2); expect(crew(r)).toHaveLength(3);
  });
  it('they fall before they walk', () => { const r = rig(), w = r.sim.w, P = dropPoint(w, w.airPaths[0])!, m = r.spawn('balloon', P.s - 0.2); m.e.hp = 1e6; let fell = 0, moved = 0; const at = new Map<number, number>(); r.run(4, () => { for (const k of crew(r)) { if (k.e.alt > 0.1) { fell = Math.max(fell, k.e.alt); const s = at.get(k.e.id); if (s !== undefined) moved = Math.max(moved, k.e.s - s); at.set(k.e.id, k.e.s); } } }); expect(fell).toBeGreaterThan(1.5); expect(moved).toBe(0); });
  it('shot down early they land hard; shot down late there is nobody left in it', () => {
    const r = rig(), w = r.sim.w, m = r.spawn('balloon', 20, { hp: 2 }); r.run(0.5); w.kill(m, -1); const l = crew(r); expect(l).toHaveLength(3); for (const k of l) { expect(k.e.hp / k.e.maxHp).toBeCloseTo(BALLOON.hurt, 5); expect(k.stunT - w.time).toBeCloseTo(BALLOON.stun, 1); expect(k.hpMul).toBe(2); expect(Math.hypot(k.e.x - m.e.x, k.e.z - m.e.z)).toBeLessThan(BALLOON.fall); } const s = l.map((k) => k.e.s); r.run(1.2); l.forEach((k, i) => { expect(k.e.s).toBe(s[i]); expect(k.e.alt).toBeLessThan(0.1); }); r.run(1.5); l.forEach((k, i) => { expect(k.e.s).toBeGreaterThan(s[i]); });
  });
  it('hauled down it loses everybody at once and goes on empty', () => { const r = rig(), w = r.sim.w, m = r.spawn('balloon', 22); stand(m); m.base = 1.5; r.run(0.3); m.downT = w.time + 1; r.run(0.1); expect(crew(r)).toHaveLength(3); expect(m.phase).toBe(3); r.run(12); expect(crew(r)).toHaveLength(3); expect(m.dead).toBe(false); });
  it('blinded it keeps them, and lets them down when it sees again', () => { const r = rig(), w = r.sim.w, P = dropPoint(w, w.airPaths[0])!, m = r.spawn('balloon', P.s - 0.2); m.e.hp = m.e.maxHp = 1e6; for (let i = 0; i < 60 && m.phase !== 2; i++) r.run(1 / 30); expect(m.phase).toBe(2); blind(w, m, 1); r.run(0.8); expect(crew(r)).toHaveLength(0); r.run(3.5); expect(crew(r)).toHaveLength(3); for (const k of crew(r)) expect(k.e.hp).toBe(k.e.maxHp); });
  it('a Warden who pulls it out of the sky gets all three at once, and hurt', () => { const r = rig(), w = r.sim.w, m = r.spawn('balloon', 22); stand(m); r.run(0.3); expect(bringDown(w, m, 1.5)).toBe(true); r.run(0.1); expect(crew(r)).toHaveLength(3); for (const k of crew(r)) expect(k.e.hp / k.e.maxHp).toBeCloseTo(BALLOON.hurt, 5); r.run(0.6); expect(m.e.alt).toBeLessThan(0.5); expect(m.e.flags & EF.LOW).toBeTruthy(); });
  it('stunned above the road it waits, and the ground reaches it', () => { const r = rig(), w = r.sim.w, P = dropPoint(w, w.airPaths[0])!, m = r.spawn('balloon', P.s - 0.2); m.e.hp = m.e.maxHp = 1e6; for (let i = 0; i < 60 && m.phase !== 2; i++) r.run(1 / 30); expect(m.phase).toBe(2); w.stun(m, 2, 'stun'); r.run(1); expect(crew(r)).toHaveLength(0); expect(m.e.alt).toBeLessThan(1.25); expect(m.e.flags & EF.LOW).toBeTruthy(); r.run(3.5); expect(crew(r)).toHaveLength(3); });
  it('crowned it brings four, and one of them wears a crown', () => { const r = rig(), m = r.spawn('balloon', 20, { elite: true }); r.sim.w.kill(m, -1); const l = crew(r); expect(l).toHaveLength(4); expect(l.filter((k) => k.elite)).toHaveLength(1); });
  it('shot down early its crew never lands nearer the Hearth than it may be let down, wherever it was', async () => {
    let n = 0, far = 0; for (const id of LEVEL_ORDER) {
      const def = await loadDef(id), r = rig(def), w = r.sim.w; for (let i = 0; i < def.airPaths.length; i++) { const A = w.airPaths[i], P = dropPoint(w, A)!; for (let s = A.gate + 2; s < P.s; s += 2) {
        const m = w.spawn('balloon', i, s, { out: true }), from = w.mobs.length, where = `${id} ${i} at ${s.toFixed(0)}`; w.kill(m, -1); const l = w.mobs.slice(from); expect(l, where).toHaveLength(3); const k = l[0], left = k.path.length - k.e.s; expect(left, where).toBeGreaterThanOrEqual(BALLOON.near - 0.01); n++;
        if (Math.hypot(k.path.at(k.e.s).x - m.e.x, k.path.at(k.e.s).z - m.e.z) > BALLOON.fall) { far++; expect(k.path.id, where).toBe(P.road); expect(k.e.s, where).toBeCloseTo(P.rs, 3); } for (const q of l) q.dead = true; r.run(1 / 30);
      } }
    } expect(n).toBeGreaterThan(200); expect(far).toBeLessThan(n / 2);
  });
  it('finds a place on every route of every island, and gets its crew onto the road there', async () => {
    let routes = 0; for (const id of LEVEL_ORDER) {
      const def = await loadDef(id), n = def.airPaths.length; routes += n; for (let i = 0; i < n; i++) {
        const r = rig(def), w = r.sim.w, A = w.airPaths[i], P = dropPoint(w, A), where = `${id} ${i}`; expect(P, where).toBeTruthy(); const q = A.at(P!.s), R = w.paths[P!.road], left = R.length - P!.rs; expect(Math.hypot(q.x - P!.x, q.z - P!.z), where).toBeLessThan(7); expect(left, where).toBeGreaterThanOrEqual(BALLOON.near - 0.3); expect(left, where).toBeLessThanOrEqual(BALLOON.far + 0.3);
        const m = w.spawn('balloon', i, P!.s - 1, { hp: 1e6, out: true }); r.run(9); const l = crew(r); expect(l.length, where).toBe(3); for (const k of l) { expect(k.e.path, where).toBe(P!.road); expect(k.e.alt, where).toBeLessThan(0.1); } expect(m.phase, where).toBe(3); expect(m.e.s, where).toBeGreaterThanOrEqual(P!.s); expect(m.e.s, where).toBeLessThan(P!.s + 6 + 9 * m.base * 1.6); finite(r.s);
      }
    } expect(routes).toBeGreaterThanOrEqual(25);
  });
});

describe('the swoop', () => {
  const wyvern = (r: Rig, s = 26, o: { elite?: boolean } = {}): Mob => { const m = r.spawn('wyvern', s, o); m.e.hp = m.e.maxHp = 1e6; m.ab = 0.2; return m; };
  it('comes down on soldiers, says so, strikes and sits there within reach of everybody', () => {
    const r = rig(), w = r.sim.w, far = guard(r, 6, 6), near = guard(r, 2, 4); for (const g of [near, far]) g.hx = g.s.x; const m = wyvern(r), ev: SimEvent[] = []; let low = 0, struck = -1; const s0 = m.e.s; r.run(5, () => { ev.push(...w.ev); if (m.e.flags & EF.LOW) low++; if (struck < 0 && near.s.hp < near.s.maxHp) struck = w.time; });
    const t = of(ev, 'tell'); expect(t).toHaveLength(1); expect(t[0].dur).toBeGreaterThanOrEqual(0.8); expect(t[0].r).toBe(SWOOP.r); expect(Math.hypot(t[0].x - 2, t[0].z - 4)).toBeLessThan(0.7); expect(of(ev, 'act').filter((e) => e.id === m.e.id).map((e) => e.act)).toEqual(['windup', 'dive']); expect(near.s.maxHp - near.s.hp).toBeGreaterThan(SWOOP.men * w.biteMul * 0.9); expect(far.s.hp).toBe(far.s.maxHp); expect(low / 30).toBeGreaterThan(SWOOP.low * 0.9); expect(low / 30).toBeLessThan(SWOOP.low + 1.2); expect(m.mode).toBe('road'); expect(m.e.s).toBeGreaterThanOrEqual(s0); expect(m.ab).toBeGreaterThan(4);
  });
  it('takes a wall where there is nobody, and leaves towers, Wardens and the hunt alone', () => {
    const r = rig(), w = r.sim.w, wall = r.tower(3, 'pins', 3), m = wyvern(r, 24), hp = wall.t.hp; r.run(4); expect(hp - wall.t.hp).toBeCloseTo(SWOOP.wall * w.biteMul, 3); void m;
    const q = new Rig(), h = q.s.heroes[0]; h.x = h.px = -3; h.z = h.pz = 3; q.tower(1, 'watch').cd = 1e9; q.sim.w.heroes[0].cd = 1e9; const copy = guard(q, -2, 2, 50); copy.s.kind = 'copy'; const fly = wyvern(q), ev = q.run(3).filter((e) => e.e === 'tell'); expect(ev).toHaveLength(0); expect(fly.phase).toBe(0);
  });
  it('its scales are half as hard down there, and a tower that reaches only the ground hits it', () => {
    const r = rig(), w = r.sim.w; guard(r, 0, 4); const m = wyvern(r); const hit = (): number => { const h = m.e.hp; w.mute(() => w.damage(m, 30, 'arrow', -1)); return h - m.e.hp; }; r.run(0.1); expect(hit()).toBeCloseTo(30 - ENEMIES.wyvern.armour, 3); for (let i = 0; i < 90 && m.phase !== 3; i++) r.run(1 / 30); expect(m.phase).toBe(3); expect(hit()).toBeCloseTo(30 - ENEMIES.wyvern.armour / 2, 3); expect(w.isAir(m)).toBe(false); expect(w.blast(m.e.x, m.e.z, 1, 10, 'blast', -1, { ground: true })).toBe(1);
  });
  it('a stun on the way breaks it off; nothing falls on anybody afterwards', () => { const r = rig(), g = guard(r, 3, 4), m = wyvern(r); for (let i = 0; i < 60 && m.phase !== 1; i++) r.run(1 / 30); r.sim.w.stun(m, 1, 'stun'); r.run(3); expect(g.s.hp).toBe(g.s.maxHp); expect(m.phase).toBe(0); expect(m.mode).toBe('road'); expect(m.ab).toBeGreaterThan(4); });
  it('not blind, not at the Hearth, and the first only after four seconds', () => {
    const r = rig(); guard(r, -6, 4); const m = r.spawn('wyvern', 18); m.e.hp = m.e.maxHp = 1e6; m.base = 0.6; let t = -1; r.run(7, () => { if (t < 0 && m.phase === 1) t = r.sim.w.time; }); expect(t).toBeGreaterThanOrEqual(SWOOP.first - 0.1); expect(t).toBeLessThan(SWOOP.first + 0.6);
    const b = rig(); guard(b, -3, 3); const k = wyvern(b); k.blindT = b.sim.w.time + 2; b.run(1.8); expect(k.phase).toBe(0); b.run(0.5); expect(k.phase).toBeGreaterThan(0); const h = rig(), y = wyvern(h, 58); guard(h, 27, 3); h.run(1); expect(y.mode).toBe('lamp'); y.ab = 0; h.run(4); expect(y.phase).toBe(0);
  });
});

describe('the Ash Dragon', { timeout: 120000 }, () => {
  interface Seen { lands: { left: number; x: number; z: number; t: number }[]; tells: Extract<SimEvent, { e: 'tell' }>[]; acts: string[]; rimed: number; knocked: number; ev: SimEvent[]; m: Mob; r: Rig; panted: number }
  const fly = (def: LevelDef, sec: number, o: { s?: number; n?: number; hp?: (t: number) => number; towers?: TowerId; level?: number; each?: (r: Rig, m: Mob) => void; /** go on at the Hearth */ on?: boolean } = {}): Seen => {
    const r = new Rig(def, { n: o.n ?? 1 }), w = r.sim.w; for (const h of r.s.heroes) { h.x = h.px = def.spawn.x; h.z = h.pz = def.spawn.z; } if (o.towers) def.plots.forEach((p, i) => { if (p.kind === 'std') { const t = r.tower(i, o.towers!, o.level ?? 1); t.cd = 1e9; } }); if ((o.n ?? 1) < 2) r.noHero(); w.hpMul = 1;
    const m = w.spawn('dragon', 0, o.s ?? 0, { lane: 0, out: o.s !== undefined }); m.e.hp = m.e.maxHp = 1e6; const S: Seen = { lands: [], tells: [], acts: [], rimed: 0, knocked: 0, ev: [], m, r, panted: 0 };
    for (let i = 0; i < sec * 30 && (o.on || m.mode !== 'lamp') && !m.dead; i++) { m.e.hp = m.e.maxHp * (o.hp?.(w.time) ?? 1); r.run(1 / 30); o.each?.(r, m); for (const e of r.ev) { S.ev.push(e); if (e.e === 'tell' && e.id === m.e.id) { S.tells.push(e); if (e.len === 0 && e.dur === ASH.warn) S.lands.push({ left: m.path.length - m.e.s, x: e.x, z: e.z, t: w.time }); } if (e.e === 'act' && e.id === m.e.id) S.acts.push(e.act); } let a = 0, b = 0; for (const t of r.s.towers) { if (t.jam === 'rime') a++; if (t.jam === 'knock') b++; } S.rimed = Math.max(S.rimed, a); S.knocked = Math.max(S.knocked, b); if (m.e.act === 'pant') S.panted++; }
    finite(r.s); return S;
  };
  /** her own way runs beside the road, and some of the towers stand close to it */
  const wide = (): LevelDef => { const d = flat({ airPaths: [{ pts: [[-30, 6], [0, 6], [30, 0]], width: 3 }] }); return { ...d, plots: [...d.plots, ...[[-8, -3], [-5, -3], [-2, 3], [-11, 3], [-14, -3], [-7, 3]].map(([x, z]) => ({ x, z, kind: 'std' as const }))] }; };
  it('comes down, breathes along the road, gets her breath back, and goes on not much further ahead', () => {
    let s0 = -1, back = -1; const S = fly(wide(), 30, { s: 12, towers: 'watch', each: (_r, m) => { if (m.mode === 'raid' && s0 < 0) s0 = m.e.s; if (s0 >= 0 && back < 0 && m.mode === 'road') back = m.e.s; } }); expect(S.acts.slice(0, 5)).toEqual(['dive', 'windup', 'gust', 'pant', 'gust']); expect(S.lands[0].t).toBeGreaterThan(ASH.first - 0.1); expect(S.lands[0].t).toBeLessThan(ASH.first + 0.6);
    const [land, strip] = S.tells; expect(land).toMatchObject({ r: ASH.land, dur: ASH.warn }); expect(land.towers.length).toBeGreaterThan(0); expect(strip).toMatchObject({ r: ASH.breath.half, len: 12, dur: ASH.breath.warn, road: 0 }); expect(strip.towers.length).toBeGreaterThan(0); for (const t of S.tells) expect(t.dur).toBeGreaterThanOrEqual(0.8); expect(S.rimed).toBe(ASH.breath.most); expect(S.knocked).toBeGreaterThan(0); expect(S.knocked).toBeLessThanOrEqual(ASH.shaken); expect(back - s0).toBeGreaterThanOrEqual(0); expect(back - s0).toBeLessThanOrEqual(6.5);
    expect(new Set(of(S.ev, 'jam').map((e) => e.kind))).toEqual(new Set(['knock', 'rime'])); const named = new Set(S.tells.flatMap((t) => t.towers)); for (const j of of(S.ev, 'jam')) expect(named.has(j.tower)).toBe(true);
  });
  it('whoever is named feels it, and nobody else: to the very end of the strip, and however the towers change while she comes down', () => {
    for (const far of [-9, -7, -6.6]) {   // the strip runs from x = -19 to -7
      const def = flat({ airPaths: [{ pts: [[-30, 6], [0, 6], [30, 0]], width: 3 }], plots: [{ x: -10, z: 3, kind: 'std' }, { x: far, z: 3, kind: 'std' }, { x: far, z: 0, kind: 'path' }, { x: -19, z: -3, kind: 'std' }, { x: -20, z: 2.9, kind: 'std' }, { x: -18, z: 2.9, kind: 'std' }] });
      let wall: Rig['s']['towers'][number] | null = null, hp = 0; const S = fly(def, 20, { s: 11, each: (r, m) => { m.base = 0; if (!wall) { r.tower(0, 'watch', 1); r.tower(1, 'watch', 3); r.tower(3, 'watch', 1); r.tower(4, 'watch', 2); for (const t of r.sim.w.towers) t.cd = 1e9; wall = r.tower(2, 'pins', 3).t; wall.hp = wall.maxHp = hp = 1e5; } const late = r.sim.towerAt(3); if (late && m.e.act === 'dive') late.t.invested = 1e5; } });
      const strip = S.tells.find((t) => t.len > 0)!, land = S.tells[0], w = wall!, name = (k: string): number[] => of(S.ev, 'jam').filter((e) => e.kind === k).map((e) => e.tower).sort((a, b) => a - b); expect(S.lands, `${far}`).toHaveLength(1); expect(strip.x).toBeCloseTo(-19, 1); expect(Math.max(...strip.towers.map((t) => S.r.s.towers.find((q) => q.id === t)!.x)), `${far}`).toBe(far);
      expect(strip.towers, `${far}`).toContain(w.id); expect(name('rime'), `${far}`).toEqual(strip.towers.filter((t) => t !== w.id).sort((a, b) => a - b)); expect(hp - w.hp, `${far}`).toBeCloseTo(ASH.breath.wall * S.r.sim.w.biteMul, 2); expect(land.towers.length, `${far}`).toBeGreaterThan(0); expect(name('knock'), `${far}`).toEqual([...land.towers].sort((a, b) => a - b));
    }
  });
  it('out of breath she is soft, and the ground reaches her all the while', () => {
    let ground = 0, n = 0, soft = 0, hard = 0; fly(wide(), 22, { s: 12, each: (r, m) => { const w = r.sim.w, hit = (): number => { const h = m.e.hp; w.mute(() => w.damage(m, 100, 'arrow', -1)); return h - m.e.hp; }; if (m.mode === 'raid' && m.e.alt < 0.5) { n++; if (!w.isAir(m)) ground++; } if (m.e.act === 'pant') soft = hit(); else if (m.mode === 'road' && !hard) hard = hit(); } }); expect(hard).toBeCloseTo(100 - ENEMIES.dragon.armour, 1); expect(soft).toBeCloseTo(100 * ASH.soft, 1); expect(ground).toBe(n); expect(n / 30).toBeGreaterThan(8);
  });
  it('a stun does not stop her, neither on the way down nor down there', () => { const at = (stun: boolean): number[] => { const S = fly(wide(), 20, { s: 12, each: (r, m) => { if (stun && m.mode === 'raid') m.stunT = r.sim.w.time + 0.5; } }); return S.tells.map((t) => t.dur).concat(of(S.ev, 'act').filter((e) => e.id === S.m.e.id).length); }; expect(at(true)).toEqual(at(false)); });
  it('breathes twice when she is furious, and brings bats', () => {
    const S = fly(wide(), 24, { s: 12, towers: 'watch', hp: () => 0.25 }); const strips = S.tells.filter((t) => t.len > 0); expect(S.acts[0]).toBe('roar'); expect(strips.length).toBeGreaterThanOrEqual(2); expect(strips[1].dur).toBe(ASH.breath.twice); expect(Math.cos(strips[0].dir - strips[1].dir)).toBeLessThan(-0.9); expect(strips[0].len).toBeLessThanOrEqual(16); expect(strips[1].s! + strips[1].len).toBeCloseTo(strips[0].s!, 3); expect(S.rimed).toBeLessThanOrEqual(2);
    const bats = of(S.ev, 'spawn').filter((e) => e.type === 'bats'); expect(bats).toHaveLength(ASH.bats[2]); for (const b of bats) expect(Math.hypot(b.x - strips[0].x, b.z - strips[0].z)).toBeLessThan(2.5); expect(S.r.sim.w.mobs.filter((m) => m.d.id === 'bats').every((m) => m.bounty === 0 && m.mode === 'road')).toBe(true);
  });
  it('soldiers and walls in the strip feel it, those beside it do not', () => {
    let wall = 0, hp = 0; const men: SoldierX[] = []; const S = fly(wide(), 17, { s: 12, each: (r, m) => { if (!hp) { const t = r.tower(3, 'pins', 3); hp = t.t.hp = t.t.maxHp = 1e5; } const t = r.s.towers.find((q) => q.type === 'pins'); wall = t ? hp - t.hp : hp; if (m.e.act === 'windup' && !men.length) { men.push(guard(r, m.e.x + 4, 0.5), guard(r, m.e.x + 4, 7)); for (const g of men) { g.hx = g.s.x; } } } }); expect(S.lands.length).toBe(1); expect(men[0].s.maxHp - men[0].s.hp).toBeGreaterThan(20); expect(men[1].s.hp).toBe(men[1].s.maxHp); expect(wall).toBeGreaterThan(0);
  });
  it('lands three times in a fight on every island she belongs to, never with less than twelve steps of her own way left', async () => {
    for (const id of ['forge', 'clouds', 'workshop'] as const) { const def = await loadDef(id); for (let i = 0; i < def.airPaths.length; i++) { const S = fly({ ...def, airPaths: [def.airPaths[i]] }, 100, { on: true, towers: 'watch', hp: (t) => Math.max(0.1, 1 - t / 80), each: (r) => { r.s.lampHp = r.s.lampMaxHp; } }), where = `${id} ${i}`; expect(S.lands.length, where).toBeGreaterThanOrEqual(3); expect(S.acts.filter((a) => a === 'pant').length, where).toBeGreaterThanOrEqual(3); for (const l of S.lands) expect(l.left, where).toBeGreaterThanOrEqual(ASH.route); expect(S.rimed, where).toBeLessThanOrEqual(ASH.breath.most); expect(of(S.ev, 'jam').some((e) => e.kind === 'rime'), where).toBe(true);
      // and every tower named for a breath is rimed by it
      let want = new Set<number>(), n = 0; for (const e of S.ev) { if (e.e === 'jam' && e.kind === 'rime') want.delete(e.tower); if ((e.e === 'tell' && e.len > 0) || (e.e === 'act' && e.act === 'pant')) { expect([...want], where).toEqual([]); if (e.e === 'tell') { want = new Set(e.towers); n += want.size; } } } expect(n, where).toBeGreaterThan(0); } }
  });
  it('whatever a Warden does to her down there, her round goes its way', () => {
    const at = (f: (r: Rig, m: Mob) => void): string => { const seen: { at: { x: number; z: number } | null } = { at: null }; let p = '', off = 0; const S = fly(wide(), 20, { s: 12, each: (r, m) => { const a = m.e.act; if (a === 'windup') f(r, m); if (a === 'pant' && !p) p = `${m.e.x.toFixed(1)},${m.e.z.toFixed(1)}`; const q = seen.at; if (a === 'windup' && !q) seen.at = { x: m.e.x, z: m.e.z }; if (q && (a === 'windup' || a === 'pant')) off = Math.max(off, Math.hypot(m.e.x - q.x, m.e.z - q.z)); } }); return `${p} ${off.toFixed(1)} ${S.acts.join()} ${S.tells.map((t) => t.dur).join()}`; }; const calm = at(() => { /* nothing */ });
    expect(at((r, m) => { bringDown(r.sim.w, m, 2); })).toBe(calm); expect(at((r, m) => { putBack(r.sim.w, m, 6); })).toBe(calm); expect(at((r, m) => { putBack(r.sim.w, m, 20, undefined, 'road'); })).toBe(calm); expect(at((r, m) => { putBack(r.sim.w, m, 20, undefined, { x: m.e.x - 4, z: m.e.z + 3, s: m.e.s - 3 }); })).toBe(calm); expect(at((r, m) => { lift(r.sim.w, m, 1, 0, 0); })).toBe(calm); expect(at((r, m) => { r.sim.w.knock(m, 3); })).toBe(calm);
  });
  it('a board that reaches only the ground is not helpless: of what towers that reach both can do to her in a fight, nearly half is done while she is down', () => {
    let down = 0, all = 0, sec = 0, n = 0, was = 0; fly(wide(), 75, { s: 4, towers: 'watch', level: 3, hp: (t) => Math.max(0.05, 1 - t / 75), each: (r, m) => { m.base = 0.6; for (const x of r.sim.w.towers) if (x.cd > 1e6) x.cd = 0; const d = r.s.towers.reduce((a, x) => a + x.damage, 0), hit = d - was; was = d; n++; all += hit; if (!r.sim.w.isAir(m)) { down += hit; sec++; } } });
    expect(sec / n).toBeGreaterThan(0.37); expect(sec / n).toBeLessThan(0.5); expect(down / all).toBeGreaterThan(0.45);
  });
});

describe('round the Hearth', () => {
  it('a blow carries the new flyers off through the air, not in one leap, and they come back and bite', () => {
    for (const id of ['bats', 'wyvern', 'balloon', 'dragon'] as const) for (const f of [(w: Rig['sim']['w'], m: Mob) => { w.knock(m, 2); }, (w: Rig['sim']['w'], m: Mob) => { putBack(w, m, 3); }]) {
      const r = rig(), w = r.sim.w, l = Array.from({ length: id === 'dragon' ? 1 : 6 }, (_, i) => r.spawn(id, 53 - i * 0.7)); r.s.lampHp = r.s.lampMaxHp = 1e6; for (const m of l) m.e.hp = m.e.maxHp = 1e6; for (let i = 0; i < 360 && l.some((m) => m.mode !== 'lamp'); i++) r.run(1 / 30); r.run(id === 'dragon' ? 0.3 : 2); expect(l.every((m) => m.mode === 'lamp'), id).toBe(true); const s = l.map((m) => m.e.s), hp = r.s.lampHp; let step = 0, back = 0; for (const m of l) f(w, m);
      r.run(0.2, () => { l.forEach((m, i) => { step = Math.max(step, Math.hypot(m.e.x - m.e.px, m.e.z - m.e.pz)); back = Math.max(back, s[i] - m.e.s); }); }); expect(back, id).toBeGreaterThan(id === 'dragon' ? 0.1 : 0.7); r.run(6, () => { for (const m of l) step = Math.max(step, Math.hypot(m.e.x - m.e.px, m.e.z - m.e.pz)); }); expect(step, id).toBeLessThan(1.05); expect(r.s.lampHp, id).toBeLessThan(hp);
    }
  });
});

describe('what they may not do', () => {
  it('blind, a tar thrower throws nothing, not even what it had in its hand', () => { const go = (blind: boolean): number => { const r = rig(); r.tower(1, 'watch').cd = 1e9; const m = r.spawn('weevil', 26); m.e.hp = m.e.maxHp = 1e6; m.ab = 0; r.run(0.2); expect(m.e.act).toBe('spit'); if (blind) m.blindT = r.sim.w.time + 9; return of(r.run(3), 'jam').length; }; expect(go(false)).toBe(1); expect(go(true)).toBe(0); });
  it('blind, nobody mends, steals, stings or digs', () => {
    const go = (id: EnemyId, off: boolean, s: number, sec: number, prep: (r: Rig, m: Mob) => void, did: (r: Rig, m: Mob, e: SimEvent[]) => boolean): boolean => { const r = rig(), m = r.spawn(id, s); m.e.hp = m.e.maxHp = 1e6; prep(r, m); if (off) blind(r.sim.w, m, 99); let yes = false; r.run(sec, () => { yes ||= did(r, m, r.sim.w.ev); }); return yes; };
    const all: Record<string, (off: boolean) => boolean> = {
      mends: (off) => { let a: Mob; return go('mold', off, 19, 3, (r, m) => { m.base = m.ab = 0; a = r.dummy('beetle', 20, 1000); a.e.hp = 400; }, () => a.e.hp > 400); },
      steals: (off) => go('earwig', off, 28, 4, (r) => { r.sim.w.pickup('coin', 0, 5, 9, 0); r.s.pickups[0].x = r.s.pickups[0].px = 0; r.s.pickups[0].z = r.s.pickups[0].pz = 5; }, (_r, _m, e) => e.some((q) => q.e === 'steal')),
      stings: (off) => go('hornet', off, 24, 8, (r) => { r.tower(1, 'watch').cd = 1e9; }, (_r, _m, e) => e.some((q) => q.e === 'jam')),
      digs: (off) => go('woodworm', off, 18, 5, (_r, m) => { m.ab = 0.5; }, (_r, m) => !!(m.e.flags & EF.BURROWED)),
    };
    for (const k in all) { expect(all[k](false), k).toBe(true); expect(all[k](true), k).toBe(false); }
  });
  it('a toad lets go of the tower, falls out of the sky, stops rolling, bites nobody, and hops on slowly', () => {
    const r = rig(), w = r.sim.w, t = r.tower(1, 'watch'); t.cd = 1e9; const m = r.spawn('hornet', 27); m.e.hp = m.e.maxHp = 1e6; for (let i = 0; i < 200 && !t.t.jam; i++) r.run(1 / 30); expect(t.t.jam).toBe('sting'); m.toadT = w.time + 3; r.run(1); expect(t.t.jam).toBe(''); expect(m.e.alt).toBeLessThan(0.2); expect(m.e.flags & EF.TOAD).toBeTruthy();
    const p = r.spawn('pillbug', 20); p.e.hp = p.e.maxHp = 1e6; p.ab = 0; r.run(0.8); expect(p.roll).toBeGreaterThan(0); p.toadT = w.time + 2; r.run(0.5); expect(p.roll).toBe(0); expect(p.e.speed).toBeLessThan(p.base * 0.31);
    const q = rig(), b = q.spawn('beetle', 58.5); q.run(1); expect(b.mode).toBe('lamp'); b.toadT = q.sim.w.time + 4; q.run(0.1); const hp = q.s.lampHp; q.run(3.5); expect(q.s.lampHp).toBe(hp); q.run(2); expect(q.s.lampHp).toBeLessThan(hp);
  });
  it('a toad with a keg lights nothing, and a toad with a door holds none', () => { const r = rig(); r.tower(3, 'pins', 3); const m = r.spawn('sapper', 27.9), k = r.spawn('knight', 15); m.toadT = k.toadT = r.sim.w.time + 3; r.run(2.5); expect(m.phase).toBe(0); expect(m.dead).toBe(false); expect(k.e.flags & EF.GUARD).toBe(0); r.run(3); expect(m.dead).toBe(true); });
  it('whoever hangs in the air has no thoughts of its own', () => { const r = rig(), w = r.sim.w, m = r.spawn('weevil', 26); r.tower(1, 'watch').cd = 1e9; m.e.hp = m.e.maxHp = 1e6; m.ab = 0.3; const s = m.e.s; expect(lift(w, m, 1.5, 0, 0)).toBe(true); let top = 0; const ev = r.run(m.liftT - w.time - 0.05, () => { top = Math.max(top, m.e.alt); }); expect(m.e.s).toBe(s); expect(top).toBeGreaterThan(1.5); expect(of(ev, 'act')).toHaveLength(0); expect(of(ev, 'jam')).toHaveLength(0); });
  it('all twenty-six survive a minute in each other\'s company, twice the same', () => {
    const run = (): string => { const r = new Rig(), w = r.sim.w; r.tower(1, 'watch', 2); r.tower(3, 'pins', 2); r.tower(5, 'toybox', 2); r.tower(2, 'lavender'); let n = 0; r.s.lampMaxHp = r.s.lampHp = 1e6; r.run(60, () => { if (n++ % 22 === 0) { const id = ENEMY_IDS[(n / 22 | 0) % ENEMY_IDS.length] as EnemyId; w.spawn(id, 0, 0, { elite: n % 5 === 0 && !ENEMIES[id].boss }); } }); finite(r.s); return r.s.enemies.map((e) => `${e.type}${e.x.toFixed(6)},${e.z.toFixed(6)},${e.hp.toFixed(4)},${e.flags}`).join('|') + w.rng.state; }; expect(run()).toBe(run());
  });
  it('a crowned one is called that', () => { expect(ELITE.name).toEqual({ en: 'Crowned', no: 'Kronet' }); });
});
