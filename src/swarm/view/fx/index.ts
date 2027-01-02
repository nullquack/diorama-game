/**
 * Everything that is neither figure nor monster: shots, areas, drops, crates, shrines, what hangs on a Warden, impacts, numbers, the shows. Owned by `fx`.
 *   kit.ts     what all share: the toolbox of the tower game, the batches of this one, moments that live for a while, the shake of the ground
 *   paint.ts   drawings on the ground (danger, light, circles)      flats.ts  flat shapes in the air (sweeps, cones, streaks, beams)
 *   glims.ts   the light one climbs by      numbers.ts  numbers
 *   shapes.ts  the batch of solid things, and their lists; the things themselves are made in forms/ (small: what flies, things: what lies, hangs or falls, places: what one walks to)
 *   shots, areas, drops, places, hung, casts, blows, danger, shows              the systems
 * Pictures of it alone: `/?lab=swarmfx` (src/labs/swarmfx.ts).
 */
import type { MakeSystem } from '../types';
import { areas } from './areas';
import { blows } from './blows';
import { casts } from './casts';
import { danger } from './danger';
import { drops } from './drops';
import { hung } from './hung';
import { dropKit, kitOf, makeKit } from './kit';
import { places } from './places';
import { shots } from './shots';
import { shows } from './shows';
export { kitOf } from './kit';

const start: MakeSystem = (c) => { makeKit(c); return { update: (c) => kitOf(c)?.begin(c) }; };
const finish: MakeSystem = () => ({ update: (c) => kitOf(c)?.end(c.dt) });
/** the kit is taken down last */
const last: MakeSystem = (c0) => ({ update() {}, dispose: () => dropKit(c0) });
export const FX: MakeSystem[] = [start, areas, shots, drops, places, hung, casts, blows, danger, shows, finish, last];
