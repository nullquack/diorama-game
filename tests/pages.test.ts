/** What the pages with things to win promise: that what a price tag says is what is paid, that an ability shown on a page really does something, and that every picture and word is there. */
import { describe, expect, it } from 'vitest';
import { abilityOf } from '@/content/heroes';
import { AIM, LOOP, Round } from '@/game/show-ability';
import { ALOFT } from '@/game/show-tower';
import { FIGURE_IDS, PERK_IDS } from '@/content/workbench';
import { ENEMY_IDS, HERO_IDS, SLOTS, TICK, TOWER_IDS, type SimEvent } from '@/sim/types';
import { art as HEROES_ART } from '@/ui/icons/heroes';
import { FIGURE_ART, art as STARS_ART } from '@/ui/icons/stars';
import { art as TOWERS_ART } from '@/ui/icons/towers';
import { words } from '@/ui/words/hand';

describe('an ability on a page', () => {
  // the height map under every drawing on the ground holds no more than 100 and has 16 bits (view/fx/common.ts): higher up no aim would be seen
  it('the place it is played on is no higher than the height map can say', () => { expect(ALOFT).toBeLessThan(100); expect(ALOFT % 1).toBe(0); });
  for (const hero of HERO_IDS) for (const slot of SLOTS) {
    it(`${hero} ${slot} goes off, and something comes of it`, () => {
      const r = new Round(); r.show({ hero, slot, form: 0, rank: 1, color: 1 }); const seen: Record<string, number> = {}, n = Math.round(LOOP / TICK); let shape = false, moved = false, zones = 0, hurt = 0; const x0 = r.sim.state.heroes[0].x, first = r.sim;
      for (let i = 0; i < n; i++) { const ev: SimEvent[] = r.step(); if (r.aiming && r.l) shape = true; for (const e of ev) seen[e.e] = (seen[e.e] ?? 0) + 1; const s = r.sim.state; zones = Math.max(zones, s.zones.length + s.soldiers.length + s.projectiles.length); moved ||= Math.hypot(s.heroes[0].x - x0, s.heroes[0].z) > 2; hurt = Math.max(hurt, s.enemies.length < 3 ? 1 : 0, ...s.enemies.map((e) => 1 - e.hp / e.maxHp)); }
      if (process.env.SAY) console.log(hero, slot, abilityOf(hero, slot).id, 'inside', r.inside.length, 'zones', zones, 'hurt', hurt.toFixed(2), moved ? 'moved' : '', JSON.stringify(seen));
      expect(shape).toBe(true); expect(seen.cast ?? 0, 'casts').toBeGreaterThan(0); expect(seen.denied ?? 0, 'denied').toBe(0);
      const marks = r.sim.state.enemies.some((e) => e.mark || e.flags || e.held) || Object.keys(seen).length > 1 || r.sim.state.lampShield > 0; expect(hurt > 0 || zones > 0 || moved || marks, JSON.stringify(seen)).toBe(true);
      r.step(); r.step(); expect(r.sim).not.toBe(first); expect(r.t).toBeLessThan(AIM); expect(r.sim.state.time).toBeGreaterThan(first.state.time - 1e-6); expect(ENEMY_IDS).toContain(r.sim.state.enemies[0].type);
    });
  }
});

describe('pictures and words of these pages', () => {
  const sheets = { towers: TOWERS_ART, stars: STARS_ART, heroes: HEROES_ART };
  it('has a drawing for every tower, every great tower, every Warden, every star and every constellation', () => {
    for (const id of TOWER_IDS) { expect(sheets.towers[id], id).toBeTruthy(); for (const b of ['a', 'b'] as const) expect(sheets.towers[`${id}:${b}`], `${id} ${b}`).toBeTruthy(); }
    for (const id of HERO_IDS) expect(sheets.heroes[id], id).toBeTruthy();
    for (const id of PERK_IDS) expect(sheets.stars[id], id).toBeTruthy();
    for (const f of FIGURE_IDS) expect(FIGURE_ART[f], f).toBeTruthy();
  });
  it('has no two that are the same drawing', () => { for (const [name, s] of Object.entries(sheets)) { const seen = new Map<string, string>(); for (const [k, v] of Object.entries(s)) { expect(seen.get(v), `${name}: ${k} looks like ${seen.get(v)}`).toBeUndefined(); seen.set(v, k); } } });
  it('says everything in both languages, with the same gaps to fill', () => {
    const walk = (x: unknown, at: string): void => { if (!x || typeof x !== 'object') return; const o = x as Record<string, unknown>; if (typeof o.en === 'string' && typeof o.no === 'string') { expect(o.en, at).not.toBe(''); expect(o.no, at).not.toBe(''); const gaps = (s: string): string[] => (s.match(/\{[^}]+\}/g) ?? []).sort(); expect(gaps(o.no), at).toEqual(gaps(o.en)); return; } for (const k in o) walk(o[k], `${at}.${k}`); }; walk(words, 'hand');
  });
});
