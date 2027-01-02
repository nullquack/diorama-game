/** The element somebody with a name wears: the plate with its sign, .55 u wide over a boss and .36 over a crowned one; an empty ring while it takes none. */
import { MK, type Marks } from '@/view/pests/overlay';
import { col } from '@/view/fx/common';
import { RESTING } from '../../content/elements';
import { FK, FO } from '../fx/flats';
import { kitOf } from '../fx/kit';
import type { SwarmCtx } from '../types';

const PALE = col('#f2ead8'), DARK = col('#2a2440');
export function wearSign(marks: Marks, c: SwarmCtx, mark: number | undefined, x: number, y: number, z: number, boss: boolean, seed: number): void {
  if (!mark) return; const r = boss ? 0.275 : 0.18; if (mark === RESTING) { kitOf(c)?.flats.push(FK.RING, FO.OWN, x, y, z, 0, r, r, PALE, DARK, 0.75, 0, seed, 0.13, 0); return; } marks.add(MK.mark, x, y, z, r, 1, seed, 0.72, mark);
}
