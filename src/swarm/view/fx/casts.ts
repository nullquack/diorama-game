/**
 * The moment an ability is let go: what comes out of the hand, and a word of it where it will land. What the ability does afterwards is drawn where such things are drawn (shots, areas, blows).
 * And what two elements make of each other on somebody with a name: the picture of the tower game (view/fx/react.ts), two at a time at the most, and its word now and then.
 */
import type * as THREE from 'three';
import { clamp } from '@/core/math';
import { col, vfxSettings } from '@/view/fx/common';
import { D } from '@/view/fx/decals';
import { react, reactWord } from '@/view/fx/react';
import { REACT, REACT_IDS } from '../../content/elements';
import { FF, type SwarmEvent } from '../../types';
import type { MakeSystem, SwarmCtx } from '../types';
import { FK, FO } from './flats';
import { WHITE, kitOf } from './kit';
import { P } from './palette';

const GOLD = col('#ffc93c'), PALE = col('#fff2c0'), LIME = col('#c6ee5a'), LEAF = col('#6aa02c'), SKY = col('#a9c4ff'), INK = col('#3a2c78'), LILAC = col('#d8ccff'), BOLT = col('#7ab4ff'), ICE = col('#bfe2ff'), FEATHER = col('#4a3f80'), NIGHT = col('#1d1a3c'), DAWN = col('#ffc46a');
const RINGS: readonly THREE.Color[] = ['#f4f1ea', '#ffb04a', '#ffc93c', '#bfe2ff', '#a8e04a', '#a79bff'].map(col);
/** how far each of them reaches, as in the rules */ const WIDE = REACT_IDS.map((k) => (REACT[k] as { r?: number }).r ?? 3);

export const casts: MakeSystem = (c0) => {
  const kit = kitOf(c0)!, { core } = kit, busy: number[] = [], said: number[] = []; let word = -9;
  function cast(e: Extract<SwarmEvent, { e: 'cast' }>, c: SwarmCtx): void {
    if (!kit.near(e.x, e.z, 3)) return; const own = e.by === kit.slot, q = own ? 1 : 0.55, n = (k: number): number => Math.max(1, Math.round(k * q)), who: string = e.hero, x = e.x, z = e.z, y = core.ground.y(x, z), s = Math.sin(e.dir), k = Math.cos(e.dir), ty = core.ground.y(e.tx, e.tz), far = Math.hypot(e.tx - x, e.tz - z), again = (who === 'tora' || who === 'ravn') && !((c.state.heroes[e.by]?.againAt ?? 0) > c.state.time);
    /** a slash out of the hand, the way it goes */ const slash = (c1: THREE.Color, c2: THREE.Color, size = 1.5, dur = 0.24): void => { const m = kit.flat(FK.SLASH, FO.LYING, x + s * 0.9, y + 0.8, z + k * 0.9, e.dir, 0.42, size, c1, c2, dur); m.a = 0.9 * q; };
    if (who === 'linnea') { slash(PALE, LIME, 1.7); for (let i = -1; i < 2; i++) { const a = e.dir + i * 0.24; core.streak(x + Math.sin(a) * 0.7, y + 0.9, z + Math.cos(a) * 0.7, x + Math.sin(a) * 3.4, y + 0.9, z + Math.cos(a) * 3.4, 0.07, LIME, 0.16); } core.wheel(P.leaf, n(8), x, z, 0.5, 0.7, 2, 2.4, 2.4, 1, LIME, LEAF); }
    else if (who === 'saga') { const m = kit.flat(FK.SWEEP, FO.LYING, 0, 0.7, 0, e.dir, 2.5, 2.5, col('#fff6dc'), GOLD, 0.28, 1.5, 1, 0.3, 6); m.to = e.by; m.a = 0.9 * q; core.wheel(P.skirt, n(6), x, z, 0.5, 0.1, 3, 0.8, 0, 1.2, core.dust); core.wheel(P.foil, n(6), x, z, 0.6, 0.7, 2, 2.4, 3, 1); }
    else if (who === 'rune') { slash(LILAC, INK, 1.6, 0.3); core.puff(P.drop, n(10), x + s * 0.6, y + 1, z + k * 0.6, 3.4, 3.2, 0.3, 1.2, col('#8a5cff'), LILAC); core.wheel(P.paper, n(3), x, z, 0.5, 0.9, 1.6, 2.6, 3, 1, col('#f4ecff'), INK); }
    else if (who === 'tinn') { const m = kit.flat(FK.CONE, FO.LYING, x + s * 0.6, y + 0.8, z + k * 0.6, e.dir, 2.3, 2.3, WHITE, SKY, 0.2, 0.42, 6); m.a = 0.9 * q; kit.ring(x, z, 1.8, SKY, 0.3, WHITE).a = q; core.wheel(P.skirt, n(7), x - s * 0.4, z - k * 0.4, 0.4, 0.1, 3.2, 0.9, 0, 1.2, core.dust); core.flash(x + s, y + 1.2, z + k, '#cfe0ff', 12 * q, 6, 0.16); if (own) kit.bump(x, z, 0.18); }
    else if (who === 'flint') { core.streak(x, y + 1.3, z, e.tx, ty + 0.4, e.tz, 0.11, GOLD, 0.2); core.wheel(P.spark, n(7), x, z, 0.5, 1, 2, 3, 1, 1, PALE, GOLD); core.wheel(P.flame, n(5), e.tx, e.tz, 0.8, 0.2, 2.4, 1.6, 0, 1.3); }
    else if (who === 'naal') { slash(WHITE, DAWN, 1.5); core.sprites.emit(P.star, x + s * 0.7, y + 1.3, z + k * 0.7, 0, 0.4, 0, 1.3 * q + 0.3, PALE, DAWN); core.sprites.emit(P.star, e.tx, ty + 0.9, e.tz, 0, 0.4, 0, 1.1, PALE, DAWN, 0.1); core.wheel(P.glint, n(5), x, z, 0.6, 0.9, 0.8, 1.6, 1.4, 1, PALE); }
    else if (who === 'tora') {
      if (!again) { slash(WHITE, BOLT, 1.9); core.wheel(P.skirt, n(6), x, z, 0.4, 0.1, 3, 0.8, 0, 1.1, core.dust); core.puff(P.cold, n(6), x + s * 0.7, y + 1.5, z + k * 0.7, 3, 3, 0.2, 1, WHITE, BOLT); }
      else { /* it hears her: lightning from where it lay to the open hand */ core.bolt(x, y + 0.5, z, e.tx, ty + 1.5, e.tz, BOLT, 0.14 * q, 0.22, 1); kit.ring(x, z, 2.4, BOLT, 0.35, WHITE, 1).a = q; core.wheel(P.skirt, n(7), x, z, 0.4, 0.1, 3.4, 1, 0, 1.2, core.dust); core.flash(x, y + 1, z, '#9fd0ff', 12 * q, 7, 0.16); }
    }
    else if (who === 'embla') { /* two fingers in the mouth */ for (let i = 0; i < 2; i++) { const m = kit.flat(FK.RING, FO.FACING, 0, 1.75, 0, 0, 0.9 + i * 0.5, 0.9 + i * 0.5, PALE, GOLD, 0.34, 0.1, 0); m.to = e.by; m.t = -i * 0.08; m.grow = 0.7; m.a = 0.75 * q; } kit.ring(e.tx, e.tz, 1.8, GOLD, 0.45, WHITE, 0, 0.06).a = 0.8 * q; core.wheel(P.glint, n(4), x, z, 0.4, 1.7, 0.8, 1.4, 1, 1, PALE); }
    else if (who === 'ylva') { core.wheel(P.powder, n(8), x, z, 0.5, 0.1, 3, 1.4, 0, 1.3, WHITE, ICE); core.wheel(P.rime, n(6), x, z, 0.5, 0.6, 1.6, 2.6, 1.6, 1.3); kit.ring(x, z, 1.9, ICE, 0.32, WHITE).a = q; core.decals.add(D.FROSTRING, e.tx, e.tz, 2.2, ICE, 0.5, { alpha: 0.45 * q }); }
    else if (who === 'ravn') { for (const p of [[x, z, y], [e.tx, e.tz, ty]] as const) { core.wheel(P.paper, n(6), p[0], p[1], 0.4, 0.7, 2, 3, 3, 1.3, FEATHER, NIGHT); core.wheel(P.wisp, n(4), p[0], p[1], 0.4, 0.5, 1.4, 1.2, 2, 1.5, col('#8f7bd6'), NIGHT); } if (far > 0.5) core.streak(x, y + 0.9, z, e.tx, ty + 0.9, e.tz, again ? 0.16 : 0.11, col('#8f7bd6'), 0.22); }
  }
  function meet(e: Extract<SwarmEvent, { e: 'react' }>, c: SwarmCtx): void {
    if (!kit.near(e.x, e.z, 3)) return; const now = c.now, r = WIDE[e.k] ?? 3; let f = null, d = 9; for (const q of c.state.foes) if ((q.mark ?? 0) > 0 || q.flags & (FF.ELITE | FF.BOSS | FF.THIEF)) { const g = (q.x - e.x) ** 2 + (q.z - e.z) ** 2; if (g < d) { d = g; f = q; } } const y = core.ground.y(e.x, e.z) + (f?.alt ?? 0) + clamp(0.5 * (f?.scale ?? 1), 0.5, 1.4);
    while (busy.length && (now - busy[0] > 0.55 || now < busy[0])) busy.shift(); kit.ring(e.x, e.z, r, RINGS[e.k] ?? WHITE, 0.5, WHITE, 1).a = kit.loud(e.by);
    if (!vfxSettings.reduceFlashes && busy.length < 2) { busy.push(now); (core.ctx as unknown as { state: unknown }).state = { enemies: c.state.foes }; react(core, e.k, e.x, y, e.z, r); }
    if (now < word) word = -9; if (now - word > 0.6 && !(now - (said[e.k] ?? -99) < 10 && now >= (said[e.k] ?? -99)) && reactWord(core, e.k, e.x, y + 0.5, e.z, true)) { word = now; said[e.k] = now; }
  }
  return {
    update() { /* only moments */ },
    onEvent(e, c) { if (e.e === 'cast') { if (e.slot === 'a') cast(e, c); } else if (e.e === 'react') meet(e, c); },
  };
};
