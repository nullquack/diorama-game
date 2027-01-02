/**
 * The monsters as ink drawings, face to face (96×96): what stands in the wave card, on the arrow at the edge and wherever the painted portrait is not there yet. `w` shapes are flat colour with a hard-edged shade
 * laid over them; the shade is left out where drawings are small, and CSS fattens the line there. At 20 px only the outline is left, so each is told by its outline: a kin shares its head (ears, drop, slab, smoke, wings) and everybody
 * wears the one thing that nobody else has.
 */
import type { EnemyId } from '@/sim/types';
import { draw } from './icons';

const { p, k, s, c } = draw;
const w = (d: string): string => `<path class="w" d="${d}"/><path class="sh" d="${d}"/>`;
/** flat colour with its line · the same in cream */
const b = (d: string): string => w(d) + p(d), q = (d: string): string => `<path class="w2" d="${d}"/>${p(d)}`;
const oval = (x: number, y: number, rx: number, ry = rx): string => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0Z`;
/** mirror the right half onto the left */
const m = (x: string): string => `${x}<g transform="matrix(-1 0 0 1 96 0)">${x}</g>`;
const legs = (...d: string[]): string => `<path class="l" d="${d.join('')}"/>`;
/** a pair of eyes: cream with a slit · only light · solid and round */
const slit = (x: number, y: number, r = 6): string => m(`<path class="w2" d="${oval(48 + x, y, r, r * 0.9)}"/>` + s(oval(48 + x - 1, y + 0.5, r * 0.42, r * 0.72)));
const light = (x: number, y: number, r = 5, lean = 3): string => m(`<path class="w2" d="M${48 + x - r} ${y + lean * 0.4}Q${48 + x} ${y - r} ${48 + x + r} ${y - lean}Q${48 + x + r * 0.7} ${y + r} ${48 + x - r * 0.3} ${y + r}Q${48 + x - r} ${y + r * 0.6} ${48 + x - r} ${y + lean * 0.4}Z"/>`);
const dots = (x: number, y: number, r = 3.6): string => m(c(48 + x, y, r, 's'));

// ---- goblins: ears out to both sides, a nose that hangs, one tooth
const ears = (y: number, l = 1): string => m(b(`M66 ${y - 6}C${74 + 6 * l} ${y - 16} ${84 + 7 * l} ${y - 17} ${87 + 6 * l} ${y - 12}C${84 + 6 * l} ${y + 2} ${78 + 4 * l} ${y + 9} 65 ${y + 10}Z`));
const head = (y: number, r = 1): string => b(`M48 ${y - 21 * r}C64 ${y - 21 * r} 71 ${y - 10} 70 ${y + 2}C69 ${y + 15 * r} 60 ${y + 22 * r} 48 ${y + 22 * r}C36 ${y + 22 * r} 27 ${y + 15 * r} 26 ${y + 2}C25 ${y - 10} 32 ${y - 21 * r} 48 ${y - 21 * r}Z`);
const nose = (y: number): string => b(`M44 ${y - 4}C40 ${y + 8} 42 ${y + 13} 48 ${y + 13}C54 ${y + 13} 56 ${y + 8} 52 ${y - 4}`);
const goblin = (y: number, l = 1): string => ears(y, l) + head(y) + slit(11, y - 2, 6.5) + nose(y + 1);
// ---- gloom: points of smoke along the lower edge · wings: a skin between three fingers
const wing = (y: number, span = 1): string => m(b(`M54 ${y}C${58 + 8 * span} ${y - 18} ${66 + 14 * span} ${y - 26} ${78 + 14 * span} ${y - 24}C${80 + 13 * span} ${y - 8} ${78 + 12 * span} ${y + 4} ${74 + 12 * span} ${y + 14}C${70 + 10 * span} ${y + 4} ${66 + 6 * span} ${y + 4} ${64 + 5 * span} ${y + 14}C61 ${y + 6} 58 ${y + 8} 54 ${y + 14}Z`));
const horns = (y: number): string => m(b(`M57 ${y + 4}C60 ${y - 6} 68 ${y - 12} 76 ${y - 12}C74 ${y - 4} 72 ${y + 4} 65 ${y + 10}Z`));

const ART: Record<EnemyId, string> = {
  // a pointed hood
  beetle: ears(60) + head(60) + b('M24 56C24 30 40 14 66 5C60 16 68 32 72 56C58 46 38 46 24 56Z') + slit(11, 62, 6.5) + nose(65),
  // the spear, longer than he is, and a saucepan
  ant: p('M84 92V22') + b('M84 3L92 17L84 28L76 17Z') + `<g transform="translate(-9 0)">${goblin(66, 0.5) + q('M28 54V40C28 32 68 32 68 40V54Z') + p('M22 54H74')}</g>`,
  // a mask, and a sack larger than himself
  earwig: b('M34 44C10 34 8 8 36 6C34 2 52 0 52 6C84 4 92 30 66 44Z') + k('M42 8c2 5 8 5 10 0') + ears(66) + head(66) + `<path class="s" d="M26 62C34 54 42 57 48 60C54 57 62 54 70 62C68 73 58 74 48 68C38 74 28 73 26 62Z"/>` + `<path class="w2" d="${oval(37, 64, 4)}${oval(59, 64, 4)}"/>` + nose(72),
  // two eyes between rim and lid of a barrel
  larva: m(b('M68 24C78 12 86 10 92 14C90 26 82 34 70 36Z')) + b('M26 30C18 48 18 66 26 84H70C78 66 78 48 70 30Z') + q('M24 22C32 15 64 15 72 22V31H24Z') + p('M20 48H76M20 68H76') + s('M30 34H66V45H30Z') + `<path class="w2" d="${oval(40, 39.5, 4.4)}${oval(56, 39.5, 4.4)}"/>` + legs('M36 85v7', 'M60 85v7'),
  // the ladle in the air, and it drips
  weevil: `<g transform="translate(-6 4)">${goblin(64, 0.7) + q('M30 47C26 32 36 30 38 32C42 22 56 22 58 32C62 30 70 34 66 47Z')}</g>` + p('M82 90L82 34') + b('M66 14H96C96 30 90 36 81 36C72 36 66 30 66 14Z') + s('M72 38C69 46 70 50 73 50C76 50 77 46 74 38Z'),
  // a hat of twigs and feathers, antlers of it
  mold: p('M34 46C26 34 22 24 20 8M26 27L12 18M62 46C70 34 74 24 76 8M70 27L84 18') + q('M48 2C58 14 58 30 52 42H44C38 30 38 14 48 2Z') + k('M48 10v28') + ears(62) + head(62) + b('M24 54C32 42 64 42 72 54C60 50 36 50 24 54Z') + slit(11, 62, 5.5) + nose(66),
  // behind a door
  knight: m(b('M72 28C82 18 88 18 93 22C90 34 84 40 74 40Z')) + b('M22 90V38C22 12 74 12 74 38V90Z') + k('M35 22V90M61 22V90') + p('M22 76H74') + s('M30 36H66V51H30Z') + `<path class="w2" d="${oval(40, 43.5, 5)}${oval(56, 43.5, 5)}"/>` + q(oval(48, 65, 7)),
  // a keg over his head, and it burns
  sapper: goblin(74, 0.8) + b('M22 24C20 32 20 40 22 48H74C76 40 76 32 74 24Z') + p('M34 24V48M62 24V48M48 24C48 14 54 12 60 12') + q('M68 0L71 8L80 9L73 14L76 22L68 17L60 22L62 14L56 9L65 8Z'),
  // a hill of jelly with a wave on top
  dustbunny: b('M8 84C4 56 16 32 42 24C44 14 54 8 66 10C60 14 60 20 62 26C82 36 92 58 88 84C76 90 20 90 8 84Z') + dots(13, 56, 5) + p('M40 68C44 73 52 73 56 68') + k('M20 62C20 50 26 42 34 37'),
  // a drop
  dustling: b('M26 74C16 52 34 38 46 14C50 10 56 12 54 18C60 38 80 52 70 74C62 86 34 86 26 74Z') + dots(9, 58, 5) + p('M44 69C46 72 50 72 52 69'),
  // plates
  pillbug: m(b('M62 22C64 12 72 8 78 12C80 20 76 28 68 32Z')) + b('M6 78C6 40 24 20 48 20C72 20 90 40 90 78Z') + p('M20 78C22 52 32 38 48 38C64 38 74 52 76 78M34 78C35 64 40 56 48 56C56 56 61 64 62 78') + dots(7, 68, 3) + k('M14 54C20 38 30 30 40 27'),
  // two spades and a candle
  woodworm: b('M22 78C20 50 32 36 48 36C64 36 76 50 74 78C64 86 32 86 22 78Z') + b('M30 42C32 30 64 30 66 42C56 48 40 48 30 42Z') + q('M44 32V16H52V32Z') + s('M48 2C53 8 53 14 48 15C43 14 43 8 48 2Z') + dots(10, 56, 3) + q('M48 56L52 64L60 65L54 71L56 79L48 75L40 79L42 71L36 65L44 64Z') + m(b('M70 62C78 50 88 50 94 56L92 88C82 92 74 88 70 82Z') + k('M79 62v20M86 60v22')),
  // ram's horns round two slits
  stag: m(b('M58 22C78 6 96 24 92 46C90 62 72 64 70 50C76 54 82 48 79 40C76 32 66 34 60 38Z')) + b('M30 28C38 18 58 18 66 28L70 62L60 88H36L26 62Z') + `<path class="w2" d="M33 46L45 52V57L33 53ZM63 46L51 52V57L63 53Z"/>` + p('M33 46L45 52V57L33 53ZM63 46L51 52V57L63 53Z') + k('M48 20V42M38 74L48 68L58 74'),
  // the dragon's head of a stave church
  centipede: b('M14 92C8 60 18 30 44 20C40 14 42 8 48 4C52 10 56 14 62 16C76 20 90 32 94 44C90 52 84 52 78 48L74 54L66 50C60 50 56 54 58 60C66 64 76 62 82 58C80 70 66 76 54 72C48 78 46 84 48 92Z') + `<path class="w2" d="M52 32C58 26 66 28 70 34C64 40 56 40 52 32Z"/>` + c(62, 33, 3, 's') + k('M24 88C20 64 26 44 40 32M34 88C32 70 36 56 44 46') + c(85, 41, 2, 's'),
  // night with a tail
  silverfish: b('M10 88C4 64 14 44 30 38C26 26 28 12 34 6C38 14 44 20 48 24C52 20 60 14 66 8C70 18 70 30 66 40C76 52 76 66 64 72C70 76 80 74 92 62C90 82 78 92 58 88C50 92 48 84 40 90C34 84 24 92 10 88Z') + light(10, 46, 7, 4),
  spiderling: m(legs('M62 50C74 36 82 32 90 40', 'M64 56C78 50 88 54 92 64', 'M62 64C74 64 82 72 84 84', 'M58 46C64 30 68 24 76 18')) + b(oval(48, 56, 22, 21)) + light(8, 52, 6, 2) + `<path class="w2" d="${oval(40, 42, 2.4)}${oval(56, 42, 2.4)}"/>`,
  // an empty hood
  shade: b('M48 4C66 10 76 28 74 48C88 52 92 64 90 78C84 72 78 72 74 76C76 84 72 90 66 92C62 84 58 84 54 92C50 84 46 84 42 92C38 84 34 84 30 92C24 90 20 84 22 76C18 72 12 72 6 78C4 64 8 52 22 48C20 28 30 10 48 4Z') + s('M48 22C60 24 64 36 60 50C56 60 40 60 36 50C32 36 36 24 48 22Z') + light(6, 42, 5, 2),
  // eight eyes under a crown
  spider: m(legs('M62 42C72 18 82 8 88 20L93 44', 'M66 52C80 36 90 42 94 60', 'M64 62C78 58 88 70 90 90', 'M58 66C68 72 72 82 70 93')) + b(oval(48, 52, 23, 22)) + q('M30 34L26 10L38 22L48 4L58 22L70 10L66 34C56 28 40 28 30 34Z') + light(9, 50, 6.5, 2) + `<path class="w2" d="${oval(33, 42, 2.6)}${oval(63, 42, 2.6)}${oval(43, 39, 2.4)}${oval(53, 39, 2.4)}${oval(42, 62, 2)}${oval(54, 62, 2)}"/>`,
  // hair of fire
  moth: wing(58, 1) + b('M27 60C26 44 30 34 26 20C34 24 38 28 40 32C40 20 44 10 52 3C52 14 58 20 60 30C64 26 68 22 74 20C69 32 71 44 69 60C67 74 58 82 48 82C38 82 29 74 27 60Z') + light(11, 56, 7, 5) + p('M38 70C44 75 52 75 58 70'),
  // a W with two ears
  bats: wing(50, 1.1) + m(b('M52 36C54 22 62 14 70 12C72 24 70 36 64 44Z')) + b(oval(48, 52, 18, 17)) + dots(7, 50, 3.6) + q('M43 60L45.500 67L48 60L50.500 67L53 60Z'),
  // stripes, a sting, and somebody on its back
  hornet: m(b('M56 46C72 28 90 26 94 36C94 48 76 56 58 54Z')) + b('M48 44C62 44 66 56 62 70C58 82 52 88 48 95C44 88 38 82 34 70C30 56 34 44 48 44Z') + p('M33 60H63M35 72H61') + `<g transform="translate(19.200 -8) scale(.6)">${goblin(54, 0.9)}</g>`,
  // patches, a basket and ears over the edge
  balloon: b('M48 3C74 3 90 20 88 38C86 54 68 64 60 70H36C28 64 10 54 8 38C6 20 22 3 48 3Z') + k('M34 6C26 22 26 50 42 69M62 6C70 22 70 50 54 69') + q('M48 20C58 28 60 38 54 44H42C36 38 38 28 48 20Z') + p('M38 70L36 78M58 70L60 78') + b('M32 78H64L60 94H36Z') + m(s('M62 78L74 71L68 82Z')),
  // arms that are wings
  wyvern: wing(46, 1.15) + b('M48 8C58 12 62 24 58 36L54 46C62 56 60 72 52 82L56 94L46 86C38 76 34 58 42 46L38 36C34 24 38 12 48 8Z') + m(b('M54 14C60 8 66 4 72 4C70 12 66 20 59 24Z')) + light(6, 27, 4.4, 3) + k('M44 56h9M44 64h9M45 72h7'),
  // a round face that was asleep
  hawkmoth: m(b('M62 30C82 20 94 32 94 56C88 76 76 86 62 88Z') + k('M84 40C86 54 82 68 76 78')) + b('M20 10C30 16 40 16 48 16C56 16 66 16 76 10C80 26 78 40 74 52C76 74 64 92 48 92C32 92 20 74 22 52C18 40 16 26 20 10Z') + m(`<path class="w2" d="${oval(61, 42, 13)}"/>` + p(oval(61, 42, 13)) + c(60, 42, 5.5, 's')) + q('M43 50L48 62L53 50Z') + k('M36 72l4 4 4-4 4 4 4-4 4 4 4-4'),
  // a belly with a crown
  mouse: m(b('M72 44C84 36 90 36 94 42C92 54 84 60 74 60Z')) + b('M48 32C68 32 78 44 77 62C76 82 64 93 48 93C32 93 20 82 19 62C18 44 28 32 48 32Z') + q('M24 38L20 8L34 22L48 4L62 22L76 8L72 38C58 31 38 31 24 38Z') + slit(14, 54, 6) + b('M40 52C34 66 38 76 48 76C58 76 62 66 56 52') + q('M32 82L35 68L40 82ZM64 82L61 68L56 82Z'),
  // horns like burnt branches
  dragon: m(p('M62 26C72 20 76 12 76 2M71 17L84 14M76 10L70 4')) + wing(50, 1.2) + b('M48 16C62 16 68 26 66 40C65 50 60 56 60 68C60 82 54 92 48 92C42 92 36 82 36 68C36 56 31 50 30 40C28 26 34 16 48 16Z') + light(10, 38, 6, 5) + m(c(53, 78, 2.2, 's')) + k('M48 22V44M42 86h12'),
};
/** One flat colour each, near that of the living one: goblins green to ochre, slimes sky blue, stone slate, gloom violet, wings warm. */
export const PEST_WASH: Record<EnemyId, string> = {
  beetle: '#8cc05a', ant: '#62b886', earwig: '#a3c656', larva: '#d59a58', weevil: '#7fb04c', mold: '#8fb98a', knight: '#c98a4f', sapper: '#d8664a', mouse: '#9db487',
  dustbunny: '#4cc2f2', dustling: '#6fe0e0', pillbug: '#a6a9cf', woodworm: '#b98aa8', stag: '#9297bd', centipede: '#8fa3a8',
  silverfish: '#7a68d6', spiderling: '#9470e0', shade: '#5f55b4', spider: '#6a4fc0', moth: '#ff8a3c', bats: '#c084de', hornet: '#ffbe3c', balloon: '#f0a860', wyvern: '#5f86e6', hawkmoth: '#8f7ad8', dragon: '#dcd9ea',
};
/** `small` for wave previews and list rows, otherwise the full plate. */
export const pestArt = (id: EnemyId, small = false): string => `<svg class="ico pest${small ? ' sm' : ''}" style="--wash:${PEST_WASH[id]}" viewBox="0 0 96 96" aria-hidden="true" focusable="false">${ART[id]}</svg>`;
