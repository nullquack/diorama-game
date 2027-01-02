/**
 * The words of the old world (docs/round4/world.md 1.2, for the night also horde.md 1): how many are still said somewhere.
 * While the packages rename things one after the other, a number may fall but never rise; when everything has its new name, LEFT is all zeros and stays so.
 * Ids, keys, file names and comments are not looked at, only what a player can read: every `{ en, no }` (and in the door every `[en, no]`) that the tables and the definitions of the islands export.
 */
import { describe, expect, it } from 'vitest';

/** whole words, also beside æ, ø and å, which \b takes for gaps */
const word = (list: string): RegExp => new RegExp(`(?<![\\p{L}\\p{N}])(?:${list})(?![\\p{L}\\p{N}])`, 'giu');
const DAY = {
  en: word('museum|cabinet|diorama|specimen|exhibit|moths?|pests?|lamp|thimble|figures?|drawer|shelf|shelves|dust cloth|curio|curator|conservator|workbench|charms?|plinth|Fig\\.|swarm|attic'),
  no: word('museum|museet|skapet|kabinett|dioramae?t?|eksemplar|utstilling|møll|skadedyr|lampen?|figur(?:en|er|ene)?|fingerbøl|skuff(?:en|er)?|støvtrekk|hyll[ea]|konservator|arbeidsbenk|amulett|sverm|loftet'),
};
const NIGHT = { en: word('sewing|keepsake|curiosit(?:y|ies)|parlour|jam'), no: word('syskrin|tilbehør|kuriositet|syltetøy|rull(?:e|er|ing)?') };
/** What may be said all the same, and why. `at` is looked for in the path of the text: `weapons.ts WEAPONS.marbles.desc`. */
const ALLOWED: { at: RegExp; say: RegExp; why: string }[] = [
  { at: /\b(pillbug|marbles|hay)\b/, say: /^rull(e|er|ing)?$/i, why: 'these three really do roll' },
  { at: /[ .](cry|battle)\b/, say: /^!$/, why: 'a cry is a cry' },
];
/** How many were left when the counting began, before the first package of round four. Lower a number when yours has fallen; nobody raises one. */
const LEFT: Record<string, number> = { interface: 134, 'the door': 22, 'tables of the day': 1, islands: 33, 'interface of the night': 52, 'tables of the night': 0, 'islands of the night': 22 };

type Files = Record<string, Record<string, unknown>>;
interface Shelf { files: Files; night?: boolean; /** texts are pairs: the page that loads the game has no room for more */ pairs?: boolean }
const SHELVES: Record<string, Shelf> = {
  interface: { files: import.meta.glob('../src/ui/strings.ts', { eager: true }) as Files },
  'the door': { files: import.meta.glob('../src/door/words.ts', { eager: true }) as Files, pairs: true },
  'tables of the day': { files: import.meta.glob('../src/content/**/*.ts', { eager: true }) as Files },
  islands: { files: import.meta.glob('../src/levels/*/def.ts', { eager: true }) as Files },
  'interface of the night': { files: import.meta.glob('../src/swarm/ui/strings.ts', { eager: true }) as Files, night: true },
  'tables of the night': { files: import.meta.glob('../src/swarm/content/**/*.ts', { eager: true }) as Files, night: true },
  'islands of the night': { files: import.meta.glob('../src/swarm/stages/*/def.ts', { eager: true }) as Files, night: true },
};
interface Found { at: string; say: string; text: string }
function search({ files, night, pairs }: Shelf): { found: Found[]; texts: number } {
  const found: Found[] = [], seen = new Set<unknown>(); let texts = 0;
  const read = (text: string, at: string, lists: RegExp[]): void => { for (const re of [...lists, /—|!/g]) for (const m of text.matchAll(re)) if (!ALLOWED.some((a) => a.at.test(at) && a.say.test(m[0]))) found.push({ at, say: m[0], text }); };
  const walk = (x: unknown, at: string): void => {
    if (!x || typeof x !== 'object' || seen.has(x)) return; seen.add(x); const two = pairs && Array.isArray(x) && x.length === 2 && x.every((v) => typeof v === 'string'), o = (two ? { en: (x as string[])[0], no: (x as string[])[1] } : x) as Record<string, unknown>;
    if (typeof o.en === 'string' && typeof o.no === 'string') { texts++; read(o.en, at + ' en', night ? [DAY.en, NIGHT.en] : [DAY.en]); read(o.no, at + ' no', night ? [DAY.no, NIGHT.no] : [DAY.no]); return; }
    if (x instanceof Map || x instanceof Set) { [...x].forEach((v, i) => walk(v, `${at}.${i}`)); return; } for (const k of Object.keys(o)) walk(o[k], at ? `${at}.${k}` : k);
  };
  // an index only hands on what other files have: read last, it finds everything seen
  for (const f of Object.keys(files).sort((a, b) => Number(a.endsWith('/index.ts')) - Number(b.endsWith('/index.ts')))) for (const k of Object.keys(files[f])) walk(files[f][k], `${f.replace('../src/', '')} ${k}`);
  return { found, texts };
}

describe('the words of the old world', () => {
  for (const [name, shelf] of Object.entries(SHELVES)) {
    const { found, texts } = search(shelf);
    it(`${name}: ${found.length} left in ${texts} texts, and no new ones`, () => {
      expect(texts, 'nothing was read').toBeGreaterThan(0);
      expect(found.length, `${name}: more old words than before. All of them:\n${found.map((x) => `  ${x.say}  ${x.at}: ${x.text}`).join('\n')}`).toBeLessThanOrEqual(LEFT[name]);
    });
  }
  it('hears what it should and lets the rest pass', () => {
    const hear = (en: string, no: string, k = 'x', night = false): string[] => search({ files: { '../src/a.ts': { [k]: { en, no } } }, night }).found.map((x) => x.say.toLowerCase());
    expect(hear('Guard the Lamp from pests', 'Vokt Lampen mot skadedyr')).toEqual(['lamp', 'pests', 'lampen', 'skadedyr']); expect(hear('Lamplight on a button', 'Møllebyen har skaperglede')).toEqual([]); expect(hear('Now — run!', 'Nå, løp')).toEqual(['—', '!']);
    expect(hear('Burn!', 'Brenn!', 'cry')).toEqual([]); expect(hear('It jams', 'Den ruller', 'marbles', true)).toEqual([]); expect(hear('Cloudberry jam', 'Rull den', 'ant', true)).toEqual(['jam', 'rull']);
  });
});
