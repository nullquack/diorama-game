# CONTRACTS: how the seven designs become one program

For the engineers. Read this file first, then `docs/ROUND4.md`, then the design file(s) your package names. Nobody needs to ask anybody: what is not here stands in a design file, and what stands in two places is settled here.

## 0. How to read this

| question | who answers |
|---|---|
| numbers, names, player texts, behaviour, looks | the seven design files |
| names of types, fields, functions, files; who owns a file; order of work | **this file**. Where a design file says another file name or signature, this one wins |
| a number on a hero's card against the shape table in `controls.md` 7.2 | `heroes.md` |
| the Night Horde | `horde.md` over `controls.md` 16, `heroes.md` 8, `monsters.md` 10 and `world.md` 4.15 |
| blessings, stars, steps and prices of the Armoury, feats, rules of the day and the week, difficulties, when a page opens | `growth.md` over all others |
| who gives how much to a tower, coins on the side, when a tower may be awakened | `towers.md` 2.2 and 7.3 |

**Notation.** `X += { … }` means: these fields are added to `X`, each with the type it has here, **none of them optional** unless it says `?`. `X −= a` means: `a` goes, everywhere, in the same change. A signature with `…` in it repeats the type of today.

Words in code: the old ids stay (`lamp`, `pest`, `charm`, `perk`, `wave`), because the wire, the saves and the tests know them. Only what the player reads is new. New code uses: hero, ability, form, mark, reaction, hand, awakening (`wake`), island.

Three rules for everybody:
1. **Only your own files.** Part D has the list. A change you need in somebody else's file goes into your final report under `needs:` (file, exact line, why); the lead puts them in at the next join (D3). Until then work round it inside your own file.
2. **One thing, one file.** Tower, Warden, island and group of pictures each have their own, and a registry finds them. No new `switch` over ids, no new chain of `if (id === …)`.
3. **The host simulates, guests draw.** Nothing in `src/sim` may read the clock, `Math.random`, the DOM or three.js. Random numbers in a run come from `w.rng`, in the order of the tick. Anything a guest must see is in `GameState` or is a `SimEvent`.

Commands that must be green before you hand in: `npm run typecheck`, `npx vitest run <your tests>`, and once at the end `npm test`.

---

# A. Types

Everything in A is put in by the foundation (C) in one go, so that the wire changes once. **who writes → who reads** stands behind each field.

## A1. `src/sim/types.ts`

### A1.1 Names
```ts
export type HeroId = 'linnea' | 'saga' | 'rune' | 'tinn' | 'flint' | 'naal' | 'tora' | 'embla' | 'ylva' | 'ravn';
export type TowerId = 'watch' | 'thimble' | 'globe' | 'lens' | 'leyden' | 'lavender' | 'toybox' | 'musicbox' | 'moneybox' | 'pins'
  | 'falcon' | 'roost' | 'brazier' | 'wind' | 'titan' | 'runes' | 'orrery' | 'moonwell' | 'souls' | 'portal' | 'pixie' | 'pylon' | 'hex' | 'mortar';
// EnemyId: the nineteen of today, then
  | 'bats' | 'balloon' | 'wyvern' | 'knight' | 'shade' | 'sapper' | 'dragon';
export const HERO_IDS, TOWER_IDS, ENEMY_IDS;      // the same order as above. NEVER reordered: index = bits on the wire, and a hand is 24 bits in the order of TOWER_IDS

export type ElementId = 'fire' | 'frost' | 'storm' | 'wild';
/** index = the code in Enemy.mark, Tower.lent, Hero.petEl, Deal.el; 0 = none */
export const ELEMENTS = ['', 'fire', 'frost', 'storm', 'wild'] as const;
export const elCode = (e: ElementId | ''): number => ELEMENTS.indexOf(e);

export type AbilitySlot = 'a' | 'b' | 'c' | 'r';
export const SLOTS: readonly AbilitySlot[] = ['a', 'b', 'c', 'r'];     // Hero.hold, Hero.again: 1 + index here, 0 = none
export type Form = 0 | 1 | 2;
export type AbilityId = 'rootarrow' | 'arrowrain' | 'huntmark' | 'hunt' | 'goldseam' | 'risingcut' | 'answer' | 'shards' | 'inkline' | 'fullstop' | 'strikeout' | 'chapter'
  | 'punchbolt' | 'anchorbolt' | 'onmymark' | 'holdline' | 'flareup' | 'strike' | 'wisp' | 'bonfire' | 'haulin' | 'stitch' | 'lifeline' | 'patchwork'
  | 'calledhome' | 'temper' | 'rod' | 'greathammer' | 'fetch' | 'breath' | 'swallow' | 'ride' | 'leap' | 'seize' | 'howl' | 'fimbul' | 'shadowstep' | 'tradeplaces' | 'blackout' | 'fourofhim';

export type TowerLevel = 1 | 2 | 3 | 4 | 5;       // 4 = a branch, 5 = that branch awake
export const BRANCH_LEVEL = 4, TOP_LEVEL = 5;     // nobody writes 4 or 5 as a roof any more
export type WaveTheme = 'mixed' | 'rush' | 'column' | 'armour' | 'air' | 'hunt' | 'siege' | 'debut' | 'miniboss' | 'boss' | 'wall' | 'drop';   // moved here from sim/waves.ts, which re-exports it
```

### A1.2 Flags
Each word below is a bit; a flag travels as a whole number, limit `1 << 29`.
```ts
EF += {
  HIDDEN: 1 << 22,   // shade out of sight                          M1 → spot(), view, assist
  LOW: 1 << 23,      // within reach of everything now              M1, H1 (lift, bringDown) → hits(), towers, view
  GUARD: 1 << 24,    // the door is up                              M1 → damage, assist, view
  HUNTED: 1 << 25,   // Linnea's mark                               H1 → assist, view; damage reads Mob.huntT
  BLINDED: 1 << 26,  //                                             H1 states → enemies.ts, bosses.ts (what it forbids: heroes.md 2.2), view
  TOAD: 1 << 27,     // Hex Totem: bites, throws, steals, heals, digs, jumps nothing and holds no door     T3 → enemies.ts, view
}
HF += {
  AIMING: 4,         // looks where the player points (atk 1, 2)    A1 → figures
  RIDING: 512, CATCHING: 1024, FOUR: 2048, TIED: 4096, EMPTYHAND: 8192,      // embla saga ravn naal tora: their own files → figures
}
```
16 and 4 in `HF` were free; 16 stays free.

### A1.3 Hero
Out: `qCd`, `qCdMax`. In (numbers that are never null, so `net/revive.ts` carries them over by itself):
```ts
// --- abilities ---
aCd: number; aCdMax: number; bCd: number; bCdMax: number; cCd: number; cCdMax: number;   // seconds           sim/cast.ts → dials, bot, predictor
aN: number; bN: number; cN: number;          // charges ready now; 0 for an ability that has none               hero files → dials
aR: number; bR: number; cR: number; rR: number;     // rank 0..4, 0 = not taken                                 sim/xp.ts → everybody
aF: number; bF: number; cF: number; rF: number;     // form 0..2                                                sim/xp.ts → everybody
/** 0..1; up to 2 with the star crown7 */ rCharge: number;
hold: number;                                // which ability the player is aiming: 0, 1 + slot                 sim (from MoveInput) → figures, petStep
points: number;                              // not spent                                                       sim/xp.ts only → plates, bot
again: number; againT: number;               // second press: 1 + slot, seconds left                            hero files → Aimer, dials
againX: number; againZ: number;              // where it goes: the hammer, the copy                             hero files → aim picture
// --- motion, predicted ---
over: boolean;                               // in the air or a shadow: stepHeroMotion does not slide           sim/move.ts
dashD: number;                               // length of this hero's dash, u (4.4; Ravn 5.4; dash12a × 1.33)   sim/heroes/dash.ts → startDash on both sides
dashN: number;                               // dashes in store: 1, or 0..2 with dash12b                        sim/move.ts, predicted
// --- companion: Glo, Grim ---
petX: number; petZ: number; petDir: number;  // stands at the hero when there is none                           sim/heroes/{embla,ylva}.ts, petStep → view
petS: number;                                // 0 follows 1 attacks 2 carries 3 holds 4 swallows 5 is ridden
petEl: number;                               // code of ELEMENTS
// --- what the player brought ---
hand: number;                                // 24 bits in the order of TOWER_IDS. Which place a tower has in the ring: the order in setup.players[slot].hand       join → radial, bot, allowed()
craft: string;                               // 24 signs, A1.8. The player's own steps, for building and waking. Never changes in a run      join → priceOf, mayWake, Tower.craft
buy: number;                                 // bits, what the stars say about prices: 1 hammer7, 2 hammer5, 4 hammer6     join → priceOf, mayWake
since: number;                               // waves already cleared when the seat was taken, 0..255            join → progress
ready: number;                               // towers left that come at level 2 (readymade), 0..3               cards → plots, draft
free0: boolean;                              // the free tower of star ship5 is still to come                    plots
twice: boolean;                              // star owl5 is used up                                             draft
kept: string;                                // the card kept by star owl3, '' = none                            draft
woke: string;                                // kinds this player has awakened in this run, ids with commas, '' = none    plots → RunSummary.woken, profile.tasted
```
Cards stay in `Hero.charms`, as today. Companions and hammers need nothing else on the hero. `HeroX` (host only) is in B1.

### A1.4 Enemy, Tower, Zone, Draft, GameState, RunStats
```ts
Enemy += {
  mark: number;      // 0..4, element it wears                                         sim/elements.ts → view, assist gold, Glo
  held: number;      // 0 none 1 rooted 2 lifted 3 down 4 lured 5 in claws or jaws     sim/states.ts → view
}
EnemyAct += 'pant';  JamKind += 'rime';

Tower: level: TowerLevel;
Tower += {
  by: number;        // −1..3, slot of whoever ordered it (an awakening: who woke it)  plots → ring, mayWake, felled
  craft: number;     // that player's steps in it when it was ordered: 0..5, or 12 13 14 = steps 2 3 4 with way 2   plots → towerStats, sheets
  mode: number;      // 0 first 1 strongest 2 flyers; pylon: 0..3 = fire frost storm wild       command mode → pick.ts, pylon, ring
  act: number;       // 0..1 how near the great moment is; written every 15 ticks, only level 5          core.ts → ring at its foot
  lent: number;      // 0..4, the element a pylon gives it                               pylon → elementOf, view
}
PlotState += {
  by: number;        // −1..3, default −1: for whom this price is                     plots → ring (whose order it is: key `owner`, towers.md 2.7), priceOf, Tower.by
}
Zone: dir: number;   // no longer optional
Zone += {            // neutral: 0 0 −1 0 0. Whoever makes a zone goes through w.addZone, which fills them in
  len: number;       // whole length of a line or band, along dir                       inkline rod flamewall. seam keeps r = half its length
  path: number; v: number;       // moving ones: road (−1 none), u per s along it, minus = against the traffic      drake ball twister
  p: number;         // rune: 0 common, 1 great; rod: id of its partner
}

Draft += { more: number[] /* per slot: cards still to take after this one (owl5) */; chest: boolean };    // one entry a slot in options, picked, price, more, always: B8
GameState += {
  xp: number; level: number /* 1..12 */; xpLost: number;       // sim/xp.ts → ring round the portrait, mayRank
  nextTheme: WaveTheme;                                        // written where nextWave is → wave card, strip
};
// GameState.unlocked stays: the union of all hands. Only tools and old tests may read it; a player's own right to build is Hero.hand
RunStats += {
  reactions: number; reactKinds: number /* bit k = reaction k seen */; react: number[] /* six counts */; reactDmg: number;   // elements.ts
  kegs: number;      // felled by a sapper's bang                                      pests → achievements
  chests: number;    //                                                                draft → dust
};
```
Order of the six everywhere, index = `k`: `steam blast wildfire shatter iceroots seeds`.

**`PlotState.by`, exactly.** `select`, `build` and `upgrade` set it to the slot of whoever sent them. Pouring sets it only while it is −1 (to the pourer) and leaves it alone otherwise, so nobody takes an order over by helping. While `poured > 0` it stays. It becomes −1 when the work is finished, the site is sold or cleared, or its owner leaves the game. The cost is always `priceOf(s, by, …)` (A2.3); when `by` changes, the coins that lie there stay, the cost is worked out anew, and what is now too much goes back into the chest. When the work is finished, `Tower.by = by` and `Tower.craft` = that player's sign, for a new tower and for an awakening; for levels 2 to 4 both stay as they were.

### A1.5 Kinds (append, keep the order)
```ts
ProjectileKind += 'hammer' | 'knife' | 'anchor' | 'hook' | 'raven' | 'rootarrow' | 'wave'             // heroes
                | 'falcon' | 'soul' | 'pixie' | 'rocket' | 'star' | 'nugget' | 'seed'                 // towers, reactions
                | 'thorn' | 'starling';                                                               // blessings
ZoneKind += 'thicket' | 'inkline' | 'wisp' | 'rod' | 'signal' | 'blackout' | 'winter' | 'ice' | 'thunder' | 'hammer'
          | 'drake' | 'rune' | 'flamewall' | 'ball' | 'twister' | 'mist' | 'starfall';
SoldierKind += 'copy' | 'icewolf' | 'ghost' | 'rider';     PickupKind += 'silver';   // made by w.extra only; paid and drawn to a Warden like a coin
BurstKind += 'liftoff' | 'landing' | 'flare' | 'overload' | 'burp' | 'icebreak' | 'star';
export type HitSrc = 'arrow' | … | 'ink' | 'hammer' | 'knife' | 'bite' | 'spear' | 'shadow' | 'react' | 'curse' | 'keg';   // a name of its own now; world.ts re-exports it
```
`windup` is the act of every wind-up (balloon uses `summon`, dragon `dive windup gust pant`). Nobody adds a kind in a package: what is missing goes under `needs:`.

### A1.6 MoveInput, Command
```ts
/** Sent every tick. Missing optional fields mean 0: then everything is as before round four, to the letter. */
export interface MoveInput { mx: number; mz: number; pour: boolean; focus: number;
  aim?: number;                  // radians, 1024 steps                 Aimer → basic.ts, startDash, landing, petStep
  dist?: number;                 // u, eighths, 0..31.875
  atk?: 0 | 1 | 2 | 3;           // 0 own (bots, silent guests) 1 rest 2 aimed 3 glance
  hold?: 0 | 1 | 2 | 3 | 4;      // the ability being aimed
}
Command −= 'q' | 'r'
Command +=
  | { t: 'cast'; slot: AbilitySlot; x?: number; z?: number; id?: number }   // bound. x, z: the point of the hand, only for shape `path` the landing that was drawn (controls.md 7.1); none = choose for me. id: monster or tower, −1 − slot = a friend
  | { t: 'rank'; slot: AbilitySlot; form?: 1 | 2 }                          // form only for the third rank
  | { t: 'unrank' }                                                         // star crown4: all points back, once per calm
  | { t: 'mode'; plot: number; mode: number }                               // 0..3
  | { t: 'keep'; id: string } | { t: 'twice' } | { t: 'pass' };             // stars owl3, owl5, owl6, while cards are on the table
```
`{ t: 'pass' }` = coins instead of a card.

### A1.7 SimEvent
```ts
SimEvent −= 'q' | 'r'
SimEvent +=
  /** An ability goes off. x, z the hero, tx, tz the landing. again = the second press. Cut-in only for slot r, not again. */
  | { e: 'cast'; by: number; hero: HeroId; slot: AbilitySlot; rank: number; form: Form; x: number; z: number; tx: number; tz: number; dir: number; again: boolean }
  /** Two elements met on monster id. n = monsters hurt beside it. */
  | { e: 'react'; k: number; id: number; x: number; y: number; z: number; by: number; n: number }
  /** An awakened tower winds up; the blow lands t seconds later. */
  | { e: 'wake'; id: number; t: number; x: number; z: number; x2: number; z2: number; r: number }
  | { e: 'tower'; k: TowerFx; id: number; x: number; z: number; x2: number; z2: number; r: number }
  | { e: 'levelup'; level: number }
  | { e: 'boon'; why: 1 | 2 | 3 }                                                   // "Done well", growth.md 2.5: 1 a crowned one felled, 2 a wave without a scratch, 3 rung in early
  | { e: 'rank'; by: number; slot: AbilitySlot; rank: number; form: Form }
  | { e: 'chest'; x: number; z: number } | { e: 'chestopen'; x: number; z: number }
  | { e: 'lampmend'; by: number }                                                  // star flame6: three steps done, it mends by itself
  | { e: 'bang'; x: number; z: number; r: number; by: number; ok: boolean };       // a sapper's keg; ok false = damp
export type TowerFx = 'gust' | 'quake' | 'mend' | 'soul' | 'port' | 'ley' | 'toad';
'hit'    += g?: number          // 1 = caught by a raised door, missing = 0
'tell'   += road?: number; s?: number      // the strip follows that road from s on, len long
'denied'.why += 'target' | 'hand'
```
`port`: a monster goes from x, z to x2, z2. Besides, `net/client.ts` places any monster that is more than 6 u from where the last picture had it at once instead of sliding it (wind, portal, trade, Full Stop).

### A1.8 Setup
```ts
export interface PlayerSetup { playerId: string; name: string; hero: HeroId; color: number; perks: string[] /* lit stars */;
  hand: TowerId[];       // up to 9, in the order of the ring; cleaned by cleanSeat (A3)       lobby → join
  craft: string;         // 24 signs in the order of TOWER_IDS, /^[0-5cdew]{24}$/: 0–5 steps · c d e = 2 3 4 steps with way 2 · w = none, but the first awakening is free
  talents: string[];     // at most 5
  outfit: 0 | 1 | 2; mastery: number /* 1..20, for the seat */ }
RunSetup: unlockedTowers?: TowerId[]   // stays for tests and bots only: the hand of everybody who brought none. Game.runExtras, Game.again and flow.ts no longer send it
```
`src/sim/setup.ts` (pure, for the game, tests, tools, labs):
```ts
export const CRAFT0 = '1' + '0'.repeat(23);                       // the Ballista has its first step from the start
export function player(p?: Partial<PlayerSetup>): PlayerSetup;    // hand [] craft CRAFT0 talents [] outfit 0 mastery 1, perks [] and the rest as the tests have it today
export const signOf = (craft: string, t: TowerId): number;        // '0'..'5' → 0..5, c d e → 12 13 14, w → 0
export function handOf(setup: RunSetup, slot: number): TowerId[]; // the hand that counts: setup.players[slot].hand, or if that is empty setup.unlockedTowers ?? towersBuilt()
```
An **empty hand** therefore means everything that is built, so all old tests and bots go on as before. `Hero.hand` is made from `handOf` when a seat is taken, and nowhere else. `GameState.unlocked` = the union of all `handOf`.

---

## A2. Content

### A2.1 Abilities and Wardens: `src/content/heroes/def.ts`
```ts
export type R4 = readonly [number, number, number, number];
export interface AbilityDef { id: AbilityId; hero: HeroId; slot: AbilitySlot; name: L; desc: L /* {x} from n */;
  element: ElementId | '' | 'near';   // the mark it leaves. 'near' = borrowed from a tower, heroes.md 2.3 and B4
  cd: R4;                             // seconds; r: seconds of fighting to charge, the same four times
  n: Readonly<Record<string, R4>>;    // mul, r, dur … by rank
  lasts?: string;                     // the key in n that says how long the effect stays: B4, the floor under the rest. Seven have it, heroes.md 9.1
  charges?: number;                   // stored at once, when more than one without a form
  forms: readonly [FormDef, FormDef] }
export interface FormDef { id: string; name: L; desc: L; v: Readonly<Record<string, number>>; element?: ElementId /* only where the form changes it */ }
export interface TalentDef { id: string; level: 4 | 8 | 12 | 16 | 20; name: L; desc: L; v: Readonly<Record<string, number>> }
export type HeroUnlock = { kind: 'start' } | { kind: 'stars' | 'flyers' | 'dust'; n: number } | { kind: 'unhurt'; n: number; stars: number /* and so many stars */ };
export interface HeroDef {
  id: HeroId; name: L; role: L; title: L /* at mastery 20, heroes.md 5 */; desc: L; bow: { name: L; desc: L };
  speed range dmg period arrow arrowSpeed crit critMul pierce bounce bounceMul ap burn burnT knock splash? splashR? ratings      // as today
  element: ElementId | '';            // of the ordinary attack
  melee: boolean; steady: boolean; air: boolean /* the ordinary attack reaches flyers well: all but saga. airCover, lobby */;
  behind?: number; home?: number; tip?: number;          // ravn × from behind · tora speed of the way home · ylva × at the tip
  dash?: { dist?: number; cd?: number; over?: boolean }; // heroes.md 2.8; the rest in sim/heroes/dash.ts
  echo: AbilitySlot;                  // what the blessing echo repeats
  soon?: true;                        // not built yet: C3
  abilities: readonly [AbilityId, AbilityId, AbilityId, AbilityId];
  unlock: HeroUnlock }
```
Out: `HeroDef.object`, `.q`, `.r`, `.stars`, and the table `ABILITY` (its numbers move into `AbilityDef.n`). One file per Warden exports `hero`, `abilities` (four), `talents` (eleven: two at 4 8 16 20, three at 12 from `content/heroes/dash12.ts`). `content/heroes/index.ts` merges them to `HEROES`, `ABILITIES: Record<AbilityId, AbilityDef>`, `TALENTS: Record<string, TalentDef & { hero: HeroId | '' }>`. Import path `@/content/heroes` stays. An ability knows nothing of its drawing: that is A2.2.
```ts
export const abilityOf = (hero: HeroId, slot: AbilitySlot): AbilityDef => ABILITIES[HEROES[hero].abilities[SLOTS.indexOf(slot)]];
export const heroesBuilt = (): readonly HeroId[] => HERO_IDS.filter((id) => !HEROES[id].soon);      // C3
```

### A2.2 Shapes: `src/content/shapes.ts`
`Shape`, `ShapeSpec` exactly as in `controls.md` 7.2, where the table of forty rows is. Two tables: `SHAPES: Record<AbilityId, readonly [ShapeSpec, ShapeSpec, ShapeSpec, ShapeSpec]>` (made with a helper `s4(base, { r: [3, 3.4, 3.6, 4] })`) and `FORM_SHAPES: Record<string, Partial<ShapeSpec>>`. Nobody reads the two tables but
```ts
export function shapeOf(ability: AbilityId, form: Form, rank: number): ShapeSpec;    // the row of this rank with the form's changes laid over it; form 1, 2 = ABILITIES[ability].forms[form − 1]. Cached: the same object for the same three
```
Rank 0 gives the row of rank 1, so that a preview can be drawn for an ability one does not have yet.

### A2.3 Towers: `src/content/towers/def.ts`
```ts
TowerStats += { push: number; arc: number /* degrees, 360 = all round */; cap: number; quick: number; hit: number; free: number };      // 0 in ZERO, meaning: towers.md 9.1
export interface Wake { name: L; desc: L; cost: number; every: number /* s of wave time */; power: number /* × dmg dps hp income, towers.md 2.2 */; v: Readonly<Record<string, number>> }
export interface Way { name: L; desc: L; v: Readonly<Record<string, number>>; less?: Readonly<Record<string, number>> /* what it costs; gone at step 5 */ }
export interface TowerDef { id: TowerId; name: L; desc: L; air: boolean; ground: boolean; levels: [TowerLevelDef, TowerLevelDef, TowerLevelDef]; a: BranchDef; b: BranchDef;   // as today
  element: ElementId | ''; branchElement?: { a?: ElementId | ''; b?: ElementId | '' };
  plot: 'std' | 'path' | 'both'; light?: true; modes?: readonly number[] /* missing = it chooses itself */;
  wake: { a: Wake; b: Wake }; ways: readonly [Way, Way]; sig: L; regalia: L; tier: 0 | 1 | 2 | 3 | 4 /* growth.md 6.1 */; soon?: true /* C3 */ }
export function towerStats(type: TowerId, level: number, branch?: Branch, craft?: number): TowerStats;   // 5 = the branch × power; ways put in here where they are plain numbers
export const stepsOf = (craft: number): number => craft % 10;
export const wayOf = (craft: number): 0 | 1 | 2 | 3 => (stepsOf(craft) < 2 ? 0 : stepsOf(craft) === 5 ? 3 : craft >= 10 ? 2 : 1);      // 3 = both, and without `less`
export const hasSig = (craft: number): boolean => stepsOf(craft) >= 4;   export const inGold = (craft: number): boolean => stepsOf(craft) >= 3;
/** What the next level costs the one who orders it. From GameState and its Hero alone, so the ring, the host and the bot say the same. slot −1 = nobody in particular */
export function priceOf(s: GameState, slot: number, type: TowerId, level: TowerLevel, branch: Branch): number;
export const towersBuilt = (): readonly TowerId[] => TOWER_IDS.filter((id) => !TOWERS[id].soon);      // C3
```
Where a sheet has the same act for both branches, `a` and `b` are the same object. Out: `object`, `unlock`, `towersAfter`. `elementOf(t: Pick<Tower, 'type' | 'branch' | 'level' | 'lent'> | TowerId): ElementId | ''` lives in `content/towers/index.ts` (content may not read sim code; `sim/elements.ts` re-exports it).

**`priceOf`, exactly.** `level` is the one it will have. Everything is multiplied first, rounded once, never under 1 (except a first stone that is free: 0). `n` = `sameKind` of today, `h` = the Hero of `slot`, `g` = `signOf(h.craft, type)`.

| level | price |
|---|---|
| 1 | list × `costMul(s, false)` × (`stepsOf(g) ≥ 1` ? .92 : 1) × (1 + `SAME.build` × (`h.buy & 1` ? max(0, n − 1) : n)); then, if `h.free0`, − 100, not under 0 |
| 2, 3 | list × `costMul(s, true)` |
| 4 | the same × (1 + `SAME.expert` × n of that branch) |
| 5 | `wake.cost` × `costMul(s, true)` × `max(.5, (oldmagic in h.charms ? .75 : 1) × (h.buy & 2 ? .85 : 1))` × (`h.buy & 4` and one of theirs is awake already ? 1.5 : 1) |

`towerCost` and `upgradeCost` of today go. `readymade` changes at which level the tower is **delivered**, not its price. F1 writes `priceOf` with today's numbers (with the neutral fields it gives the price of today to the coin), T1 puts the last three factors in.

### A2.4 The rest
```ts
EnemyDef −= latin;  EnemyDef += { kin: KinId; weak: ElementId; tough: ElementId | ''; xp?: number /* weight where it is not its cost */; soon?: true /* C3 */ }      // enemiesBuilt() in content/enemies.ts, as the other two
export type KinId = 'goblin' | 'slime' | 'stone' | 'gloom' | 'wing';
WaveGroup += { lane?: number };                                     // −1 0 1, the shield wall
ROSTERS[level] += { visit?: { enemy: EnemyId; wave: number; count: number }; most?: Partial<Record<EnemyId, number>>; suits: TowerId[] };      // monsters.md 9, towers.md 3.2
CharmDef += { worth: number /* percent, growth.md 3 */; needs?: string /* what charmFits asks */ };  CharmDef −= evo;
CharmKind = 'plain' | 'style' | 'ability' | 'element' | 'reaction' | 'tower' | 'coin' | 'hearth' | 'own' | 'pact';
export const RETIRED_CHARMS: readonly string[];                     // read from old checkpoints, never dealt, never crash
PerkDef = { id: string; figure: 'bow' | 'wolf' | 'crown' | 'hammer' | 'ship' | 'flame' | 'owl'; name: L; desc: L; cost: number; from?: string /* was requires */; not?: string; x: number; y: number; v: Record<string, number> };
MutatorMods += { react: number; markT: number; cd: number };        // 1 in NO_MODS
DifficultyDef: fields as today, words new.
// content/opens.ts: type Page, opens(p), talentsOpen(p, hero): growth.md 10.1
```

---

## A3. What is saved and carried
`Profile`, `RunSummary`, `RunGains`: `growth.md` 13.1, 10 and 11, word for word; `emptyProfile()` has `gen: 0`; only `migrateProfile` writes 4 (B11). `LATEST_GEN = 4`. `Settings`: `controls.md` 15.1, and `flightPaths: 'always' | 'build' | 'off'` (`'always'`), `autoPoints: boolean` (`false`), `bindsV: number` (4 after `mendSettings`, 0 in `defaultSave()`). Out: `clickMove`.
```ts
export interface CleanProfile { name; hero; color; perks; stars; towers /* = learned */; cleared; kit?;          // as today
  hand: TowerId[]; craft: string; talents: string[]; outfit: 0 | 1 | 2; mastery: number }                        // net/names.ts
LobbyProfile += the same five, all optional;   LobbyPlayer += hand, mastery, outfit; ready as today
export function cleanProfile(v: unknown): CleanProfile;        // the door: what a stranger's card may say
export function cleanSeat(v: unknown): PlayerSetup | null;     // net/names.ts: what stands in a setup
export function benchStars(p: Profile): number;                // content/progress.ts, as today: stars won and on account. playerCard sends it as `stars`
/** the one place a card is made from a save */ export function playerCard(store: Store): LobbyProfile;          // src/ui/card.ts
```
**Two doors, two lists.** A card is a claim and is measured; a seat has been measured already, and whoever reads it again (a guest, a checkpoint, a new host) must come to exactly the same seat.

| field | `cleanProfile`: lobby and latecomer | `cleanSeat`: in `runSetup`, for every one of `players` |
|---|---|---|
| `name color playerId` | as today | as today |
| `hero` | one of `heroesBuilt()`, else `linnea` | in `HERO_IDS`, else `linnea` |
| `perks` | known ids, then `mendPerks(perks, stars)` | known ids, no doubles, ≤ 45, order kept. **No** `mendPerks`: the stars they were paid with are not in a seat |
| `hand` | in `towersBuilt()`, in `towers` or one of the four, no doubles, ≤ 8 (9 with `hammer4`). Nothing left: `[]`, and `guard.setup`, which knows the island, puts `suggestHand` there | in `TOWER_IDS`, no doubles, ≤ 9 |
| `craft` | `/^[0-5cdew]{24}$/`, else `CRAFT0` | the same |
| `talents` | of this Warden or `dash12*`, one a level, ≤ 5, level ≤ `mastery` | known ids, one a level, ≤ 5 |
| `outfit` `mastery` | whole 0..2 · 1..20, else 0 · 1 | the same |

`guard.seat(id, card, color)` copies all of them from the cleaned card. Test: seat → `runSetup` → `readCheckpoint` → `revive` gives deeply equal players, for 200 random cards.

---

## A4. The wire (`src/net/schema.ts`, `protocol.ts`, `value.ts`)
One change for the whole round: `PROTOCOL` 4 → **5**, swarm `VERSION` 1 → **2**. Both move in the foundation, and not again.

**Tables.** Cost is per group: an unchanged group is one bit, a changed one at least a bit per field. So what changes every tick sits apart from what changes once a minute. (This moves some fields from the group `controls.md` and `heroes.md` name.)

| table | row | group |
|---|---|---|
| heroes | `aCd bCd cCd` `q` 60 with `down(…)` · `hold` `i` · `dashN` `i` | 1 |
| | `aCdMax bCdMax cCdMax` `q` 60 · `aN bN cN aR bR cR rR aF bF cF rF points` `i` · `again` `i`, `againT` `q` 60 `down`, `againX againZ` `q` 16 · `over` `b` · `dashD` `q` 64 · `hand since ready buy` `i` · `free0 twice` `b` | 3 |
| | `petX petZ` `q` 64 lerp · `petDir` `a` lerp · `petS petEl` `i` | **4, new** |
| | `rCharge` `q` **512** (0..2) | 2 |
| | `kept`, `woke`, `craft` | extras (strings; `craft` goes once) |
| enemies | `mark` `i`, `held` `i` | 1 |
| towers | `act` `q` 32, `mode` `i`, `lent` `i` | 1 |
| | `by` `i` default −1, `craft` `i` (the number itself, 0..14) | 2 |
| zones | `dir` `a`, `len` `q` 32, `path` `i` default −1, `v` `q` 8, `p` `i` | 2, new |

`plots`, `draft`, `stats` and the new fields of `GameState` itself have no table: they travel in `root`, which sends what has changed, as today. Nothing to write for them. `xpLost` is sent too; it is small and stands still.

**A missing field is its default.** Today `pack()` puts an `undefined` into the extras, which costs bytes and arrives as `null`. New first line in its loop: `if (v === undefined) { q[i] = f.def; continue; }`. `diffState` and the host's `verify` compare `a[k] ?? def` with `b[k]`. So on a guest `hit.g` is 0 where the host sent nothing: test it as a number (`if (e.g)`), never with `!== undefined`. Test: a zone, an event and an enemy with every optional field left out come back with defaults and without extras.

**Events** (index = code): 0–10 as today; `hit` gets a last field `g` `i`; then
```ts
/* 11 */ layout('cast', [...xz, ['by','i',1,0], ['hero','e',HERO_IDS,0], ['slot','e',SLOTS,0], ['rank','i',1,0], ['form','i',1,0], ['tx','q',8,0], ['tz','q',8,0], ['dir','a',0,0], ['again','b',1,0]], ['e']),
/* 12 */ layout('react', [...xyz, ['k','i',1,0], ['id','i',1,0], ['by','i',1,0], ['n','i',1,0]], ['e']),
/* 13 */ layout('wake', [...xz, ['id','i',1,0], ['t','q',60,0], ['x2','q',8,0], ['z2','q',8,0], ['r','q',16,0]], ['e']),
/* 14 */ layout('tower', [...xz, ['k','e',TFX,0], ['id','i',1,0], ['x2','q',8,0], ['z2','q',8,0], ['r','q',16,0]], ['e']),
```
All other new events are generic (31). `PROJ ZONE SOLD BURST SRC ACT JAM PICK` append in the order of A1.5; `SRC` becomes typed `HitSrc[]`.

**Input packet**: `controls.md` 4.2, bit by bit. **Commands**: `isBound` = `dash`, `cast`. `cleanCommand`: `cast` as `controls.md` 7.1; `mode` whole 0..3; `keep` as `charm`; `unrank twice pass` bare; `rank` slot of four, form 1, 2 or left out.
**Words**: `ENEMY_IDS HERO_IDS TOWER_IDS` stand first in `WORDS` and grow by themselves; every other id that is sent again and again as a string goes at the **end**, grouped: cards (64), stars (45), themes, mutators, new field names. Abilities, forms and feats never travel, talents only once, in the setup: they stay out. A test holds the sum at ≤ 512; what is over would silently cost ten times as much.
**A run begins with fresh cards.** `HostRoom.start()`, step by step:
1. Nothing happens when `run`, `waking` or `gathering` is set: a second click is no second start.
2. Those who have been silent go, as today. `gathering = true`, `state.starting = true` (new in `RoomState`; the button rests).
3. To every guest who is there: `{ m: 'card?' }`. They answer with the message that exists, `{ m: 'profile', player }`; it is taken as today, since `run` is not set yet. No guest in the room: on to 4 in the same call.
4. When all have answered, one has left, or 1 s has gone: `gathering = false`, and seats, slots and setup are made from the members who are in the room **now**. Who is missing an answer plays with the card of before. Then `kickOff` as today. If the room was closed meanwhile: nothing.

`Game.again()` and the lobby's start button both go this way; the host's own card is made anew by `playerCard(store)` in the same moment.
**Checkpoint**: `+ p: number` = `PROTOCOL` (swarm: `VERSION`). `readCheckpoint` gives `null` when it is another one or missing: a run that was begun before an update is over, and the page says so with the text it has for a lost run. `capture` and `revive` stop reading private fields: `sim.memory(): { rng, rounds, drafts }` and `sim.recall(state, memory)`. Towers carry `by craft mode lent` straight and `act` → `actCd`.

---

# B. Between the packages

Every function here exists from the foundation on, under this name in this file, as the real thing or as a stub that does nothing harmful. So you can call it on your first day, and it begins to work when its owner hands in.

## B0. Registries: one thing, one file

| what | the list (nobody edits it) | your file | exports |
|---|---|---|---|
| a Warden in words and numbers | `content/heroes/index.ts` | `content/heroes/<hero>.ts` | `hero`, `abilities`, `talents` |
| a Warden's rules | `sim/heroes/index.ts` `HERO_SIM` | `sim/heroes/<hero>.ts` | `sim: HeroSim` (B5) |
| a tower in words and numbers | `content/towers/index.ts` | `content/towers/<tower>.ts` | `tower: TowerDef` |
| a tower's rules | `sim/towers/index.ts` `TOWER_SIM` | `sim/towers/<tower>.ts` | `sim: TowerSim` (B6) |
| a new monster's rules | `sim/monsters/index.ts` `MONSTER_SIM` | `sim/monsters/<id>.ts` | `sim: MonsterSim` (B7) |
| a zone, a kind of soldier, a shot that does not simply fly and hit | `sim/zones.ts`, `sim/soldiers.ts`, `sim/shots.ts` ask the three lists above | in the file of whoever makes it | fields `zones`, `soldiers`, `shots` |
| how a Warden's or tower's doings look | `view/fx/looks.ts` | `view/fx/looks/<hero or tower>.ts` | `look: Look` (B9) |
| a tower's body | `view/towers/toys/index.ts` | `view/towers/toys/<tower>.ts` | `build: Build` |
| a monster's body | `view/pests/index.ts` `FACT` (M2's own) | `view/pests/models/*.ts`, as they lie there | a function `() => PestModel` |
| a Warden's body | `view/figures/specs.ts` | `view/figures/<hero>.ts` | the `HeroSpec`, as today |
| words | `ui/strings.ts` lays the parts together to `S` | `ui/words/<topic>.ts` | `words`, an object of sections |
| icons | `ui/icons.ts` | `ui/icons/<topic>.ts` | `art: Record<string, string>` |
| styles | `ui/style/index.ts` | `ui/style/<page>.css` | |
| sounds | `audio/dsp/sfx.ts` | `audio/dsp/books/<topic>.ts` | `book: Record<string, SfxSpec>` |

- The lists in `sim` are read at play time, never while modules load: files there import each other in circles, as `shots.ts` and `heroes.ts` do today.
- **Private memory.** What only your file needs to remember about a Warden, a tower or a monster does not go into `world.ts`: `const mem = memory(() => ({ … }))` from `sim/memory.ts` (a `WeakMap`, the same helper as in `swarm/sim/arms/common.ts`), then `mem(x).field`. It is lost with the host. What must survive a change of host stands in A1.3 and A1.4 and nowhere else.
- A section of `S` has one home. Two packages never write the same key; `ui/strings.ts` throws in dev when two parts bring the same one.

## B1. `World` and what hangs on it (`src/sim/world.ts`, closed after the foundation)

```ts
World += {
  spot(x, z, r, slot?): Mob[];            // query() without EF.HIDDEN. For CHOOSING a target. query() stays for everything that HITS an area, a line or a spot
  under(x, z, r): Mob[];                  // those in the earth, for titan
  origin: { x: number; z: number; on: boolean }; muted: boolean;      // monsters.md 4. from(x, z, f) and mute(f) set them, run f and put them back
  deal: Deal; with<T>(d: Partial<Deal>, f: () => T): T;               // B2
  per: number;                            // experience per weight point of this wave                  xp.ts
  extra(n: number, x: number, z: number): void;  extraLeft: number;   // coins on the side, towers.md 7.3: as silver coins on the ground, at most 25 a wave for the whole team. Filled up in waveStart
  blow(x: TowerX, f: (mul: number) => void): void;                    // one blow of a tower: uses up one of Temper's and runs f with 2 or 1, and with the deal that lets it jump on. Every TowerSim wraps each of its blows in it
  killer: 'keg' | '';                     // what onKill should count beside the kill                   sapper.ts, B7
}
```
**Query slots.** The buffers go from 4 to 8, and each belongs to somebody, so that no loop is pulled away under another one: 0 shots · 1 Wardens · 2 monsters · 3 `blast` and zones · 4 abilities · 5 towers · 6 elements · 7 yours, inside a callback. Still copy (`[...]`) before you deal damage in a loop.

**`damage()` in this order.** Nobody changes it; each step is a function in somebody's file.

| | step | where |
|---|---|---|
| 1 | dead, in the gate, fresh, in the earth (but `mech`): 0 | world |
| 2 | `mark(w, m, el, by, great)` unless `dot`, `shared`, `deal.el` 0 or `src` is `react mech keg` | `elements.ts` |
| 3 | × 1.4 asleep × `taken(w, m)`: **everything** that makes a monster take more (brittle, hunted, in the dark, back turned, held in the thread, `glassheart`, a curse, Heavy Chain) is in this one number: the largest in full, of each other one half its extra, never over 1.8, on bosses 1.5 (`heroes.md` 2.2, 6) | `states.ts` |
| 4 | × the door: `doorMul(w, m)`, and `g: 1` on the event. Not when `muted` | `monsters/knight.ts` |
| 5 | armour: `m.armour × (crackT > t ? (boss ? .6 : .3) : 1) × (wyvern and LOW ? .5 : 1)`, rolling + 8, curled + 25, less `ap`; dragon out of breath: 0 | world |
| 6 | × `elementMul(w, m, el)` | `elements.ts` |
| 7 | shield, health, credit, event, linked ones, death | world, as today |
| 8 | if `deal.jump` has one left: the nearest other within 3 u gets half, as storm | `sim/towers/core.ts` |

`el` in 2 and 6 = `deal.el`, or if that is −1 `elementOf(tower)` or `weaponEl(w, x)` of `by`. **Direction** for 4: `origin` if it is on, else the place of `by`.

**Fields on `Mob`.** All are in the foundation with the value "never" (`-1`, `0`, `null`).

| fields | written by | read by |
|---|---|---|
| `markT markBy last reactT crackT ripe` | elements | elements, damage, bless |
| `rootT liftT downT downImm lureT lx lz deafT huntT huntBy huntK blindT movedT moved` | states | states, enemies, bosses, aim, damage |
| `past: Float32Array` (8 × path, s, x, z) | states, each .5 s, only while a Rune is in the team | strikeout |
| `plan veilT guardT lowT` | monsters | monsters, flags |
| `arch gustT toadT toadAgain` · `orb: number[]` (by tower id, empty after each wave) | portal wind hex · orrery | the same |
| `xp` | xp | xp |
| `armour base haste …` as today | | |

**`HeroX`**, new: `talents: ReadonlySet<string>` · `attacks: number` (of the weapon, never set back: the weapon cards count with it) · `reactT: number, quick: number` (elements) · `free: number` (jam help, as today in `m.free`) · `seen: { focus: Mob | null; x: number; z: number; aimed: boolean }` (what the hand points at this tick, `heroes/basic.ts`) · `mul: number` (on everything it deals: `glasshearth`, `dampstrings` …) · `least: [number, number, number, number]` (a b c r: how many seconds of rest must still pass whatever helps, B4; counts down 1 a second) · `up: number` (seconds she hangs in the air with them, Skyward Cut; her pace then goes out in `Hero.speed`, ×.6). Out: `strike dart shards again qx qz` (they live in the Wardens' own files now).

**`TowerX`**, new: `el: number` (own, or lent, or tempered: what its hits carry, set by `core.ts` each step) · `reach: number` (×, pylon and `line`, never over 1.5) · `hit: number` (×, pylon.b) · `quick reactT` · `actCd: number` · `store: number` (souls, charges; travels as `ramp`) · `passT: number`; and what Wardens do for it, each thing in one field, all 0 or null at birth:

| field | from | read by |
|---|---|---|
| `signal: { x; z; r; t; rate; far } \| null` | Tinn, On My Mark. The only pace a Warden gives | `pick.ts`, rate in `core.ts` |
| `hard: { k; t }` | Light over the Land, Beacon, Defiance, `lasthope`. A new one counts only if its `k` is larger or the old one is over | `Bench.D` = … × (1 + k) |
| `temper: { n; t; mul; form; by } \| null` | Tora. A new one replaces the old one | `w.blow` |
| `line: { t; far }` | Naal, Lifeline: ignores armour, range × (1 + far), no jam | `core.ts` range, `ap` |
| `free: number` | Battle Cry 8 s, In Her Lee, Dedication, Safe Knot, `temper`: seconds in which it cannot be jammed. The longer one counts | `jamTower` |

Rate of a tower: `min(2.6, everything that stands)` × signal, and 4.0 instead of 2.6 under the Great Bell (`towers.md` 7.3).

`ZoneX`, `Shot`, `SoldierX`, `later[]`: each keeps the `deal` that held when it was made (B2).

---

## B2. Elements (`src/sim/elements.ts`, T1)

```ts
/** What is being dealt, beside the number. Whoever makes a shot, a zone, a soldier or an after() passes it on without thinking about it. */
export interface Deal { el: number /* −1 = look it up from `by`, 0 = none, 1..4 */; great: { left: number } | null; jump: { by: number; left: number } | null /* Temper, B1 step 8 */ }      // neutral: −1 null null
```
- An ability or an act opens one `great: { left: 12 }` in `cast.ts` or `wake.ts`. Everything it sets off, also seconds later, eats of the same twelve.
- Only where the element differs from the owner's you write `w.with({ el: 2 }, () => w.damage(…))`. Wardens' abilities never have to: `cast.ts` sets `deal.el` from `AbilityDef.element` (or the form's). For `'near'` it is `nearElement(s, h.x, h.z)` in the tick of the cast.

```ts
export const MARK, REACT, REACTIONS;                                        // towers.md 1.3, 1.4
export function mark(w: World, m: Mob, el: number, by: number, great: Deal['great']): void;
export function react(w: World, m: Mob, k: number, by: number): void;       // the blow itself falls one tick later (w.after(0)), so that the hit that caused it is over
export function spend(m: Mob): boolean;                                     // takes the mark away, no reaction, no pause. true if there was one
export function elementMul(w: World, m: Mob, el: number): number;           // 1 when el is 0
/** In which order an area hit goes through its list, so that the clock is not spent on the smallest (towers.md 1.3). The list comes back untouched unless el > 0, no great deal is open, the clock of `by` is open and somebody in it wears another mark. Then the one of those with most health goes to the front; everybody else keeps their place. Called in `blast()`, in `sim/zones.ts` and in `within()`, and by nobody else */
export function order(w: World, list: Mob[], el: number, by: number): Mob[];
export function renew(m: Mob): void;                                        // bow5
export { elementOf, elCode, nearElement } from '@/content/towers';           // nearElement(s: GameState, x, z): number = code of the nearest tower with an element (lent counts) within 6 u, 0 = none. The button and the preview ask the same function
```
Numbers that cards, stars and the rule of the day change come in as `w.team.react: ReactMods` and `w.mut.react, markT` (B8). `react` tells `bless.reaction(w, k, m, by)` and counts in `stats`.

---

## B3. Where things land (A1)

Two files know neither `World` nor `LevelDef` nor towers, so that the night can use them too: `src/sim/landing.ts` and `src/sim/aim.ts`. What binds them to Guard the Hearth is `src/sim/foes.ts`. Meaning and behaviour: `controls.md` 6 and 7.

```ts
// ---- src/sim/landing.ts
export interface Aim { x: number; z: number }
export interface Ground { inside(x, z): boolean; stand(x, z): boolean; slide(o: Aim, dx, dz): void; near(x, z, r): Aim | null; road(x, z): { x; z; tx; tz; path; s; d } | null }
export interface Landing { … }                                                                                  // controls.md 7.3
export interface Mark { id: number; x: number; z: number }                                                     // id > 0 monster or tower, −1 − slot a friend
export function landing(g: Ground, h: { hero; x; z; aim; petX; petZ }, slot: AbilitySlot, form: Form, rank: number, at: Aim | null, mark: Mark | null, out?: Landing): Landing;
export function landing2(l: Landing, S: ShapeSpec, out?: Landing): Landing | null;                              // S.also; null = there is none
export function copyAt(l: Landing, S: ShapeSpec, i: number, out: Landing): Landing;                             // i-th of a row or a fan, 0..l.n − 1
export function hits(l: Landing, S: ShapeSpec, x, z, body: number, up: boolean, low: boolean, id: number, path: number): boolean;
export function chosen<T>(l: Landing, S: ShapeSpec, list: readonly T[], of: (t: T) => { id: number; x: number; z: number; worth: number }): T[];   // `first` and `most`: bosses (worth ≥ 5), then the nearest
export function walkStep(g: Ground, p: Aim, dir: number, v: number, left: number): number;                     // one tick of a path, returns the time that is left. move.ts stepHeroMotion and walkPath both go through it
export function walkPath(g: Ground, p: Aim, dir: number, len: number, time: number): void;                     // walkStep until nothing is left
// ---- src/sim/aim.ts
export interface AimFoe extends Aim { id: number; y: number /* middle of the body */; r: number; air: boolean; low: boolean; hidden: boolean; hunted: boolean; guard: number /* the way the door faces, NaN = none */; path: number; left: number /* u of road to the Hearth */; hp: number; worth: number /* controls.md 7.5: boss 5, thief with loot 3, crowned 2, healer 1.5, else 1 */ }
export interface AimTower extends Aim { id: number; jammed: boolean; dmg: number /* Tower.damage */ }
export interface AimFriend extends Aim { slot: number }
export function assist(foes: readonly AimFoe[], hero: Aim, aim: number, ray: (y: number) => Aim | null, o: { cone; range; melee: boolean; last: number }): number;
export function settle(S: ShapeSpec, from: { x; z; aim }, at: Aim, foes: readonly AimFoe[], towers: readonly AimTower[], friends: readonly AimFriend[]): Mark | null;
export function autoAim(foes: readonly AimFoe[], towers: readonly AimTower[], g: Ground, h: Hero, slot: AbilitySlot): { x: number; z: number; id: number; value: number };      // form and rank from h
// ---- src/sim/foes.ts
export function groundOf(def: LevelDef, towers: readonly SoftTower[]): Ground;                                  // the same one for host, guest, preview and bot
export function ahead(e: Enemy, sec: number, def: LevelDef): Aim;                                               // controls.md 7.5
export function foesOf(s: GameState, def: LevelDef, sec: number): AimFoe[];                                     // everybody who can be touched, each where ahead(e, sec, def) puts it. Hidden ones are in it and carry the flag
export function towersOf(s: GameState): AimTower[];   export function friendsOf(s: GameState, slot: number): AimFriend[];
export function within(w: World, l: Landing, S: ShapeSpec): Mob[];                                              // query + hits + chosen + order. Ability files call this and never reckon a distance themselves
```
- **How far ahead.** `settle`, `autoAim` and the brackets get `foesOf(s, def, lag + S.delay)`; the weapon's `assist` gets `foesOf(s, def, 0)`. `lag` is `AimerWorld.lag` (`controls.md` 8.1); on the host, for bots and echoes it is 0. One list a frame is enough for all of them with the same `sec`.
- **`focus` works with the assist off too**: `controls.md` 6, 2b. It is the weapon's target; `castCommand` never reads it.
- `move.ts`: `startDash(h, input)`, `pushHero`, `stepHeroMotion` as today, and `castMove(h: Hero, l: Landing, ab: AbilityDef, rank: number, form: Form): void`: the only way an ability moves a Warden. It is called by `cast.ts` on the host and by `net/predict.ts` on the guest; **a Warden's file never sets `h.x`**. For a `path` it is `pushHero(h, l.pd, l.pl, time)`; for `ride` it sets `petS = 5`; for everything that stays where it is, nothing. Exception, host only: Trade Places.
- While `petS === 5` (ride) or `over`, `stepHeroMotion` does not slide. The pace of the ride (×1.35) is in `stepHeroMotion` too, so both sides have it. `petStep(h: Hero, input: MoveInput, dt: number, g: Ground): void` is in `sim/pets.ts` (H3), changes nothing but `petX petZ petDir`, and is called from the same two places, after the step.

---

## B4. Casting (`src/sim/cast.ts`, A1)

```ts
export interface Cast {
  slot: AbilitySlot; ab: AbilityDef; rank: number; form: string /* '' or the id of the form */;
  l: Landing; l2: Landing | null; mark: { mob?: Mob; tower?: TowerX; hero?: HeroX } | null;
  B: number /* bowDamage at the cast × mul */; mul: number /* 1; echo .7, opening 1.6 */; again: boolean; echo: boolean;
  n(key: string): number;              // ab.n[key] at this rank
  v(key: string, or?: number): number; // the chosen form's number, or `or`
}
export function castCommand(w: World, x: HeroX, c: Command & { t: 'cast' }): void;
export function tickCasts(w: World, x: HeroX): void;                             // dials, charges, windows
export function window(x: HeroX, slot: AbilitySlot, sec: number, px: number, pz: number): void;   // "may be pressed again": Hero.again againT againX againZ
export function startCd(w: World, x: HeroX, slot: AbilitySlot): void;            // for abilities whose rest begins later (Called Home: at the catch)
export function hurry(x: HeroX, slot: AbilitySlot, sec: number): void;           // somebody or something else shortens the rest: wells, Full Moon, cards, stars, a friend. Never under HeroX.least
export function refund(x: HeroX, slot: AbilitySlot, sec: number): void;          // only what the ability's OWN card, form or talent gives back. Takes the same off `least`, so it goes under the floor
export function ready(x: HeroX, slot: AbilitySlot): boolean;
export const maxCharges: (x: HeroX, slot: AbilitySlot) => number;                // ab.charges, form, talent, star crown6
```
What `cast.ts` does, so that no Warden's file has to: rank 0, cooldown, charge, the early press (`left ≤ .10`) · `settle` and `landing` · `denied` · `castMove` · `shotT`, `aim` · the rest (below); slot r: `rCharge −= 1` · the event `cast` · `deal` · `bless.cast` before and `bless.castEnd` after · the echo (the same function again with `echo: true`, without `castMove`) · `again`: calls `HeroSim.again`. It never knows what an ability does.

**The rest**, in one place:
```
cd    = ab.cd[rank − 1]
short = cd × x.m.q × (slot a ? x.m.a : 1) × w.mut.cd × (v('cd', 1) of the form) × (the same of its talents)
floor = max(.6 × cd, ab.lasts ? c.n(ab.lasts) with form and talent counted / .75 : 0)
Cd    = max(short, floor) + what the early press owed;    x.least[slot] = floor
```
`tickCasts` takes one second a second off both. With several charges, rest and floor hold for each charge. `startCd` does the same at its own moment. So nothing that lasts stands more than three quarters of the time, whatever is added up (`heroes.md` 2.2, 7). Slot r has no `least`.

**The element**: `deal.el` = the form's `element`, else the ability's; for `'near'` `nearElement(s, h.x, h.z)` (B2); `''` = 0. Everything the cast sets off keeps it.

`cast` returns `'later'` when the file will call `startCd` itself.

---

## B5. A Warden's rules (`src/sim/heroes/<hero>.ts`: H1, H2, H3)

```ts
export interface HeroSim {
  /** the ordinary attack. Missing: the straight or seeking shot of heroes/basic.ts */
  basic?(w: World, x: HeroX, a: Attack): void;
  /** on top of basic.ts, per hit of the weapon: behind, tip, queue, third stroke. Returns the damage */
  hit?(w: World, x: HeroX, m: Mob, dmg: number, s: Shot | null): number;
  cast: Partial<Record<AbilitySlot, (w: World, x: HeroX, c: Cast) => void | 'later'>>;
  again?(w: World, x: HeroX, c: Cast): void;
  /** every tick while the run is on, also in the calm */ tick?(w: World, x: HeroX): void;
  kill?(w: World, x: HeroX, m: Mob): void;
  dash?(w: World, x: HeroX, at: 'go' | 'end'): void;
  /** the Warden leaves the table: pets home, copies gone */ off?(w: World, x: HeroX): void;
  zones?: Partial<Record<ZoneKind, ZoneSim>>; soldiers?: Partial<Record<SoldierKind, SoldierSim>>; shots?: Partial<Record<ProjectileKind, ShotSim>>;     // B7
  /** heroes.md 6: the condition of a slot, where it has its own. Missing: the value of autoAim. From GameState only */
  bot?: Partial<Record<AbilitySlot, (s: GameState, h: Hero, at: { x: number; z: number; id: number; value: number }, def: LevelDef) => boolean>>;
}
/** one attack, made ready by basic.ts: whom, where, how hard. heroes/basic.ts fires it or hands it to `basic` */
export interface Attack { target: Mob | null; aim: number; px: number; pz: number /* the hand's point */; aimed: boolean; dmg: number; steady: boolean; big: boolean /* Full Draw */; n: number /* x.attacks */ }
```
`heroes/core.ts` (A1): `bowDamage(w, x)`, `rateOf(w, x)`, `weaponEl(w, x): number`, `tickHero`. `heroes/dash.ts` (H1): `dashOf(hero, talents): { dist; cd; n; over }` writes `Hero.dashD dashCdMax dashN`. `talent(x, id): boolean` and `T(id): Record<string, number>` read a talent and its numbers.

### States (`src/sim/states.ts`, H1). Everybody uses these, nobody writes `slowT` or `kb` to get the same effect.
```ts
root(w, m, dur, boss?: { mul: number; dur: number }): number;      // seconds it will hold, 0 = refused
lift(w, m, dur, dmg, r): boolean;    bringDown(w, m, dur, pace = .4): boolean;    lure(w, m, x, z, dur): boolean;    blind(w, m, dur): void;
putBack(w, m, dist, share?: { boss?: number; heavy?: number }): number;     // u it was really moved; holds rules 1 to 3 of heroes.md 2.2
hunt(w, m, by, k, dur): void;    taken(w, m): number;              // B1, step 3. One number for all of it; nobody else multiplies damage for a state of the monster
stepStates(w, m, speed): number | null;                            // called by enemies.ts before think(); null = the state moves it itself (lifted, lured, down)
isFree(m): boolean;                                                // may it throw, steal, heal, dig, hold a door: !blinded && !toad && !lifted
inAir(w, m): boolean;                                              // w.isAir(m) || lifted: may be taken by what hunts only the air (falcons, towers.md 5)
```
`w.stun(m, dur, kind)` and `w.confuse` stay in world.

---

## B6. A tower's rules (`src/sim/towers/<tower>.ts`: T1, T2, T3)

```ts
export interface TowerSim {
  /** each step while it works. Cooldown, rate, range and jams are seen to already */
  step(w: World, x: TowerX, b: Bench): void;
  /** before everybody's step: what it gives to towers and Wardens near it. x.rate x.reach x.hit x.quick x.el of others, h.aura */ aid?(w: World, x: TowerX): void;
  /** each step while it is stuck */ stuck?(w: World, x: TowerX): void;
  /** built, raised, other way: everything of its own starts anew */ fresh?(w: World, x: TowerX): void;
  gone?(w: World, x: TowerX): void;
  /** the wave is over */ calm?(w: World, x: TowerX): void;
  kill?(w: World, x: TowerX, m: Mob, by: number): void;      // somebody fell within its range (souls, moneybox)
  act?: ActSim | { a: ActSim; b: ActSim };
  zones?: …; soldiers?: …; shots?: …;                        // as in B5
}
export interface Bench { range: number; y: number; out: number /* muzzle */; D: number /* everything on damage: rules of the day × hit × (1 + hard.k) */; by: number; way: 0 | 1 | 2 | 3 /* wayOf(craft): test with way & 1, way & 2; `less` is in towerStats already */; list(slot?: number): Mob[] /* spot() in range, made once a step */ }
/** the great act. wake.ts keeps the clock, asks ready() every 3 steps, sends `wake`, and calls go() when the wind-up is over, with a great deal open */
export interface ActSim { warn: number; ready(w: World, x: TowerX, b: Bench): Goal | null; go(w: World, x: TowerX, b: Bench, g: Goal): void; sig?(w: World, x: TowerX, b: Bench, g: Goal): void /* the signature, step 4 (hasSig); wake.ts calls it right after go() */ }
export interface Goal { x: number; z: number; x2: number; z2: number; r: number; m?: Mob }
```
`towers/pick.ts` (T1): `pick(w, x, list, score?): Mob | null` = Tinn's signal, then the follower card, then `Tower.mode`, then `score`; `thickest(w, x, list, r, air)`; `front(w, x)`. `towers/core.ts` (T1): `makeTower refresh removeTower jamTower releaseTower damageBarricade tdmg chain near(w, x, r) coverOf(w, x, r)`. Every blow goes through `w.blow(x, (mul) => …)` (B1). `refresh(w, x, heal)` splits in two: `restat(w, x)` (numbers only, for cards and stars that come in the middle of a run) and `fresh` (soldiers, zone, heat).

`sim/plots.ts` (T1): `allowed(w, slot, plot, tower)` (site, built, and in `Hero.hand`, else `denied` `hand`), `plotCosts`, `pour`, `instant`, `sell`, `setMode`, and
```ts
export function mayWake(s: GameState, slot: number, t: Tower): 'ok' | 'asleep' | 'taken';       // pure, the ring asks it too
```
`asleep`: the sign of `t.type` in **their own** `Hero.craft` is `'0'` (1 to 5, `c d e` and `w` may). `taken`: one is awake with `by === slot` or ordered by them, two with `Hero.buy & 4`. On level 4 `upgrade` asks it; pouring into a level 4 nobody has ordered asks it for the pourer. Every price is `priceOf(s, q.by, …)` (A2.3) and nothing else. When a new tower is finished it calls `bless.order(w, x, tower)`, which takes `free0` and one of `ready` off the Hero and says at which level it stands: at the **end** of the work, so a site that is given up costs nobody their free tower; whoever has two sites begun sees the second one grow dearer when the first is done. A new tower whose price is 0 stands with the first tick of pouring (today `cost <= 0` is `denied` there: only for a level 4 without a branch or an awakening that `mayWake` refuses from now on).

---

## B7. Monsters (`src/sim/monsters/<id>.ts`, M1)

```ts
export interface MonsterSim { born?(w, m): void; think(w, m, speed, mul): number; felled?(w, m, by): void; step?(w, m): void /* every tick, also stunned */; zones?: …; soldiers?: …; shots?: … }
```
The nineteen of today stay in `enemies.ts` and `bosses.ts`. `enemies.ts` asks `MONSTER_SIM` first. It exports `surface(w, m)` (out of the earth, now), `letGo(w, m)` (drops loot, crew, seat), `free` = `isFree(m)` from states before every throw, jam, theft, healing, digging, holding of a door.
Flags `HIDDEN LOW GUARD` are set in `updateMobs` from `monsters/shade.ts hidden(w, m)`, `low(w, m)` = an airborne kind with `!isAir(m)`, or lifted, and `monsters/knight.ts guarding(w, m)`.

Zones and soldiers that are not of today:
```ts
export interface ZoneSim { beat?: number /* seconds between two calls of hit, default .5 */; step?(w, z: ZoneX, dt): void; hit?(w, z: ZoneX, m: Mob): void; end?(w, z: ZoneX): void; flat?: boolean /* reaches only the ground */; shape?: 'disc' | 'line' /* r wide each side of len along dir */ }
export interface SoldierSim { think(w, s: SoldierX): void; holds?: boolean; hurt?: boolean /* can be hurt */ }
```
```ts
/** everything missing = as today: straight or lobbed, pierce, bounce, splash */
export interface ShotSim { step?(w, s: Shot, dt): boolean /* true = it has moved itself */; hit?(w, s: Shot, m: Mob, dmg: number): void /* in place of the common blow */; land?(w, s: Shot, x, y, z): void }
```
`zones.ts`, `soldiers.ts` and `shots.ts` do the walking through lists, the clock, the ending and `with(deal)`. Two owners never claim the same kind; the registry throws at start if they do.

---

## B8. Growth in the run (G1)

`sim/xp.ts`
```ts
waveStart(w, plan: WavePlan): void;  born(w, m, planned: boolean): void;  felled(w, m): void;  lost(w, m): void;  waveDone(w): void;
startRanks(w, x): void;  addRank(w, x, slot, form?): void;  takeBack(w, x): void;
```
`sim/draft.ts`: `openDraft draftTick deal pick reroll keep twice pass chest catchUp` and `memory() recall()` for checkpoints, and
```ts
export function join(w: World, slot: number): void;     // a seat is taken while cards are on the table: an entry for it in options [], picked '', price −1, more 0. The ONLY thing that lengthens these four lists; sim.ts addPlayer calls it and touches none of them
```
`sim/xp.ts` besides: `boon(w, why)` (`growth.md` 2.5: charge for everybody with `rR > 0`, and the event), called from `sim.onKill` (crowned or boss, at most two a wave), `waveDone` (`lampDmg` as it was when the wave began) and the command that rings the wave in (`buildT ≥ 5`).

`sim/bless.ts`: the one place where cards **and** stars act in a fight. Called from fixed spots; an engineer who needs one more asks for it.

| function | called from |
|---|---|
| `attack(w, x, a: Attack): void` | `basic.ts`, once per attack, before it flies: extra shots, fans, weapon marks |
| `hit(w, x, m, dmg, s): number` | `basic.ts onHit`, every hit of the weapon |
| `kill(w, by, m): void` | `sim.onKill` |
| `cast(w, x, c): void` · `castEnd(w, x, c, met: boolean): void` | `cast.ts`; `met` = it reached somebody or something |
| `dash(w, x, at)` · `coin(w, x, value)` · `step(w, x)` | `sim.ts` |
| `reaction(w, k, m, by)` | `elements.ts` |
| `order(w, x, tower): 1 \| 2`, the level it stands at | `plots.ts`, a new tower only |
| `bite(w, m)` · `calm(w)` · `wave(w)` | `lamp.ts`, `sim.ts` |

**`HeroMods`** (`sim/mods.ts`). Names others may read; everything else there is G1's own:
`speed range dmg rate crit critMul ap pierce bounce bounceMul splash splashR steadyT steadyRate steadyPierce steadyDmg restless split splitMul pickup free options freeRerolls luck ult dash` as today · `q` (× rest of a, b, c) · `a` (× rest of a) · `charges` (extra on a) · `rMax` 1 or 2 · `echo echoDelay` · `points` (extra at the start) · `act` (× time between acts, `oldmagic`) · `chop` (every third attack). What the stars say about prices, hands and awakenings is not here but in `Hero.buy` and `Hero.hand`, because the guest's ring needs it too.
**`TeamMods`**: today's without the dropped cards, and `react: ReactMods` · `weak` (+ on the multiplier for weak) · `lasthope`.
```ts
export interface ReactMods { steamR: number; steamMul: number; blastR: number; blastDmg: number; fireN: number; fireT: number; crackMul: number; holdT: number; holdNext: number; seedN: number; seedMark: boolean; chain: number; coins: number }   // neutral: 0 0 1 1 0 1 1 0 0 0 false 0 0
```

`content/growth.ts`: the names in `growth.md` 2.11 and 3.1, and `teamElements(s: GameState): number` (bits 1 2 4 8 = fire frost storm wild).

---

## B9. What is seen

```ts
// src/view/fx/looks.ts
export interface Look {
  /** the ability goes off, also the second press. loud: 1 = mine, .55 = a friend's */ cast?(c: Core, e: Ev<'cast'>, v: ViewCtx, loud: number): void;
  wake?(c: Core, e: Ev<'wake'>, v: ViewCtx): void;                         // the wind-up; the blow is drawn by `after: e.t`
  tower?(c: Core, e: Ev<'tower'>, v: ViewCtx): void;
  shots?: Partial<Record<ProjectileKind, (c: Core, p: Projectile, t: Track, v: ViewCtx) => void>>;     // each frame
  zones?: Partial<Record<ZoneKind, (c: Core, z: Zone, k: number, v: ViewCtx) => void>>;                // each frame, k = 0..1 of its time
  bursts?: Partial<Record<BurstKind, (c: Core, e: Ev<'burst'>, v: ViewCtx, loud: number) => void>>;
  each?(c: Core, v: ViewCtx, x: Hero | Tower): void;                       // each frame for every one that stands: beams, threads, moons
  /** small flat drawings for the sheet, 128 × 128, made while loading. Name → pen; `cell('hoof')` gives the frame for a SpriteDef. The sheet has 24 free cells for all looks together: at most 2 a file. First try the 40 of today (FL) */ cells?: Record<string, (g: Pen) => void>;
  /** small bodies, made while loading. Name → builder; `solid('hammer')` gives the number for c.light.push */ solids?: Record<string, { tris: number; make(b: ShapeBuilder): void }>;
}
```
`vfx.ts`, `projectiles.ts` and `zones.ts` ask the looks first and go on as today for what nobody has taken over. Nothing in a look may make a material, a light or a texture. `react(c, k, x, y, z, r)` for the six reactions: `view/fx/react.ts` (T4), also used at night with another r.

**Towers**: `Variant` 1..7 (6 = a awake, 7 = b awake), `variantOf(level, branch)`. `Frame` gets `act: number` (`Tower.act`), `waking: number` (1 → 0 during the wind-up), `lent: number`, `gold: boolean` (`inGold(craft)`), `color: number` (player colour of `by`). `awaken(b, …)` from `masonry.ts` is laid on by T4. `Design.solid.userData.casts` = false for what throws no shadow.
**Towers are made before they are needed, never in the frame they are bought in.** `view/towers/index.ts` builds ahead, one design a frame while playing, in this order: while loading, the own hand at levels 1 to 3; in the first calm, the hands of friends at 1 to 3; then both branches of whatever stands at level 2 or more; then the awake form (6 or 7) of whatever stands at level 4. Somebody faster than that gets the level below until the design is there. The pools are for 24 × 7 variants, but a run never has more than 4 hands × 9 × 7.
**Monsters**: `PestView` gets `mark held veil guard low toad pauseT`. `EF.TOAD` swaps the body for the toad mesh (M2).
**Figures**: the engine in the tree (`figures/figure.ts`) already has the words and they stand: `CastName` = `a b c r`, the second press `a2 b2 c2 r2`, `ride land catch`; `FigInput.ready: CastName | ''` = the ability whose key is held, from `Hero.hold`. Added: `look: boolean` (AIMING), `empty: boolean` (EMPTYHAND), and `hello2` for outfit 2. `q` and the table `WAS_Q` go when the last of the six has its four (H4). Pets: `view/pets.ts` (H5), one instanced mesh for all Glos, one for all Grims, used by both games.

**What hangs on monsters** (marks, brackets, rings, lines, pause) is drawn by M2 in `view/enemies.ts` and `view/pests/overlay.ts`, and only there. Input: `Enemy.mark`, flags, and two boards that others write, as `plotUi` is today:
```ts
// src/view/boards.ts (foundation)
export const aimUi: AimUi;                                                        // controls.md 8.1. A2 writes, M2 (brackets), view/aim.ts (ground) and cursor read
export const pauseUi: { ids: Set<number>; until: number; hero: boolean };          // hit pause, controls.md 13.1. A2 writes
export const skyUi: { routes: SkyRoute[]; filled: number /* skyRing(id) */ };      // M3 writes: ribbon, card, arrow, horn
```

**View systems** that the foundation puts into `GameView` empty: `createAim` (A2) · `createSkyways` (M3) · `createPets` (H5) · `createGrowth` (U3: chest, level, ring of blessings) · `EndScene` (W1):
```ts
export interface EndScene { start(won: boolean): void; update(dt: number): boolean /* true = show the report */; skip(): void; reset(): void }   // src/view/endings.ts
```

---

## B10. Warnings (M3) and who else uses them
`game/skynews.ts`: `skyNews`, `airCover` as in `monsters.md` 12.2, with `SkyRoute.full: boolean`: the large warning or the plain one (`monsters.md` 12, "How much, and when"). The banner stands only with the full one. One horn a wave, whatever flies and from wherever. `reachesAir(t: Pick<Tower, 'type' | 'branch' | 'level'>): boolean` in `content/towers/index.ts`. The HUD part is `ui/hud/wavebox.ts`, `ui/hud/edge.ts`, `ui/hud/skybanner.ts`. The badges wing and ground: `airBadge(tower): string` in `ui/icons/air.ts`, used by the ring, the hand, the Armoury, the map, the Bestiary and the lobby, so that they look the same everywhere. The horn: `uiBus.sound('horn_air')`, panned by S2.

---

## B11. Pages and the save
- `ui/card.ts`: `playerCard(store): LobbyProfile` (F2, closed). Called by `flow.players()`, `Game.again()`, on `{ m: 'card?' }`, and after every change on a page while a room is open.
- `ui/settings-save.ts` (A2): `mendSettings(s: Settings, was: number): Settings` (`was` = `bindsV` in the raw text, 0 = none). `content/progress.ts` (G2): `migrateProfile(p: Profile, was: number): { profile: Profile; notes: string[]; moved: boolean }` (`was` = the raw `gen`; 4 or more: nothing changes, `moved` false), and `mergeMax(ours: Profile, theirs: Profile): Profile`.
- `store.ts` (F2, closed) does the five steps of `growth.md` 13.2 in that order: read `was` from the raw text · merge and clean · `mendSettings` · `migrateProfile` · rescue under `vitrine.save.v1.r3`, once. Every save is written under `vitrine.save.v1` **and** `vitrine.save.v1.r4`; a save without `gen: 4` beside an r4 key with one is an old tab that has written over us: take r4, add `mergeMax`. An import is never compared with r4. F2 ships it with a `migrateProfile` that changes nothing, leaves `gen` at 0 and says `moved: false`, and with `mendSettings` = same settings, so that nothing is moved half; G2 and A2 fill them in.
- `content/opens.ts` (G2): `Page opens(p) talentsOpen(p, hero)` (`growth.md` 10.1). No page decides by itself whether it exists.
- `content/dust.ts` (G2): `DUST dustOf(summary) towerPrice(tower) stepPrice(tower, step) SUGGEST masteryLevel(xp) masteryNeed(n) talentsFor(level)`. `content/growth.ts` (G1): also `craftOf(p: Profile): string` (`growth.md` 6.5). `applyRun` stays in `progress.ts` and is the only thing that changes a profile after a run (also `tasted`, from `RunSummary.woken`); pages change it through `buyTower buyStep setWay buyHero borrowHero lightStar putOut setTalent setOutfit setHand` in the same file, each `(p: Profile, …) => Profile | null` (null = not allowed). No page writes a field itself.
- `content/hand.ts` (G2): `suggestHand dailyHand`, `checks(hand, roster): { air: number; crowd; shell; hold; react; road }` for the five words. Which hand counts in a run: `handOf` in `sim/setup.ts` (A1.8), nowhere else.
- `content/mutators.ts` (G2): beside `dailySpecimen` also `weekOf(date: string): string` (`2027-W01`) and `weekSpecimen(week: string, levels: readonly LevelId[]): { levelId; seed; mutators: [string, string] }` (`growth.md` 12.3), and `daySeat(p: PlayerSetup, date: string): PlayerSetup`: the same player with `dailyHand(date)` and `craft` = 24 × `'1'` (`growth.md` 12.2).
- `MenuFlow` (`ui/flow.ts`, F2, closed) therefore gets in C2: `open(page: string)` · `weekly()` beside `daily()`, mode `'daily'`, `date` = the week key, own hand · `daily()` sends its seat through `daySeat` (there is no room for the day or the week, as today) · `borrow(hero)`, which writes `profile.borrowed` in the moment the run starts (`heroes.md` 1.3) · no `unlockedTowers`.
- Pages are classes on `Screen` as today: `HandScreen ArmouryScreen` new. Each registers itself in `ui/screens/index.ts` (foundation), so that `flow.open('armoury')` works from anywhere.
- Live pictures on pages: `game/showcase.ts` (F2, closed) asks `game/show-tower.ts` and `game/show-ability.ts` (both U2): `{ enter(scene, rect), frame(dt), leave() }`.

## B12. Sound (S1, S2)
Nobody outside `src/audio` plays a sound of the world: the simulation sends events and S2 listens (`cast_<hero>_<slot>`, `wake_<tower>`, `tower`, `react`, `levelup`, `rank`, `chest…`, `bang`). Interface sounds go through `uiBus.sound(id)`. If you need an id that is in no design file, put it under `needs:`; a missing id is silence, never an error (test in E). S1 owns notes, instruments, rooms, beds; S2 effects and who triggers them.

## B13. Islands (W1 → W2, W3)
`world.md` 3.2 and 3.3 word for word; all additions are optional and come first, in the time of the foundation, since nothing else touches `kit/island`. A level hands over `LevelArt.island` and takes `far` from `ArtContext`. Levels never touch `view`, `render` or `kit`.

## B14. Night Horde (N1, N2)
Shared, not copied: `core/input`, `game/aimer.ts` with a second `AimerWorld` (`swarm/aim-night.ts`, N1; the one for Guard is `game/aim-guard.ts`, A2), `content/shapes.ts`, `sim/landing.ts`, `view/aim.ts` (A2 makes it with the two constructors `createAim(ctx)` and `createNightAim(ctx)`), `view/pets.ts`, `view/fx/react.ts`, `ui/hud/touch.ts`, bodies, figures. Of `src/sim` only `landing.ts`, `aim.ts` and `types.ts` may be imported by `src/swarm/sim`, and the first two import only `types.ts`, `src/content` and each other (`landing` needs `abilityOf` and `shapeOf`). `tests/imports.test.ts` (F1) reads the import lines and holds both, and that nothing under `src/sim` or `src/content` imports `view`, `ui`, `net`, `game` or three.js.
N1 writes `groundOfStage(stage: StageDef): Ground` in `swarm/aim-night.ts`: `road` is always null there.

---

# C. The foundation

Two steps by one engineer each, one after the other: **F1** (rules, wire, content) and **F2** (pictures, pages, sound). When F2 is done, every other package can work without touching a file it does not own. Nothing a player sees or hears changes in the foundation. Only the protocol number does: an old build and a new one no longer meet in a room.

The tree already holds begun work on the island kit, the Hearth, the monsters' bodies, the figure engine, some towers and the land of the islands and arenas (`src/kit/island`, `src/view/hearth`, `src/view/pests`, `src/view/figures`, `src/view/companions`, `src/ui/logo.ts`, `toys/{masonry,watch,globe,drake,roost}.ts`, `src/levels/*`, `src/swarm/stages/*`). It belongs to W1, M2, H4, H5, U1, T4, T5, W2 and W3, who **go on from it** and do not begin again: first look what is there and compare it with the design file, then do what is missing. The lead commits it before anybody starts (D1). F1 and F2 leave it as it is and must compile beside it.

## C1. F1, in this order

0. **Before the first change**, write down where round three stands. Without these numbers nobody can say later what moved.
   - `tests/golden/maps/{cove,stave,forge}.ts`: copies of the three `def.ts` of release 3.2 (commit `9ae49ba`) with what they need, never touched again, so that W2 and W3 cannot move the measure.
   - `tests/golden/round3.json`: on those maps, with each of the six Wardens, one seed each (18 runs), a hash every 300 ticks. The hash is taken over a **named list**, not over the whole state, so that new fields cannot break it: `tick phase wave gold lampHp` · of each Warden `x z rCharge` and the two old cooldowns (today `qCd`; later the slot that ability went to, `controls.md` 7.2) · of each monster `id type x z s hp shield` · of each tower `plot type level branch kills damage` · `stats.kills leaked spent` · `w.rng.state`. Numbers rounded to 1/1024. The input has no `aim`, `atk`, `hold`.
   - in the same file: the result of `node tools/balance.mjs --levels cove,stave,forge --seeds 8` and of `node tools/swarm-bot.mjs --bench`, the bytes a second a guest gets in the last wave of forge with four, and the milliseconds of an average step in "carries a full house" on this machine.
1. `sim/types.ts` with all of A1, `sim/setup.ts`, `content/heroes/def.ts`, `content/towers/def.ts`, `content/shapes.ts` (all forty rows of `controls.md` 7.2, typed out; `FORM_SHAPES` too; `shapeOf`). `priceOf` with today's numbers (A2.3). `EnemyDef.kin weak tough` for all 26 (`monsters.md` 2 and 3).
2. The wire, all of A4, with `PROTOCOL` 5 and swarm `VERSION` 2. New fields get their neutral values.
3. Split without changing a rule:
   - `content/heroes.ts` → `content/heroes/<hero>.ts` × 10, `content/towers.ts` → `content/towers/<tower>.ts` × 24. The old ones carry today's numbers and texts. The new ones carry what the tables give (`towers.md` 5, `heroes.md` 1.1: id, names, element, plot, air, tier, price, unlock), empty strings for the rest, `soon: true`. Every other `Record<HeroId, …>` and `Record<TowerId, …>` the compiler finds (`swarm/content/figures.ts`, view, audio, labs, tools) gets a stand-in row for the new ones: Linnea's or the Ballista's.
   - `heroesBuilt() towersBuilt() enemiesBuilt()` (A2) take the place of `HERO_IDS TOWER_IDS ENEMY_IDS` **everywhere a thing is offered or drawn by lot**: `GameState.unlocked` and the zoo in `sim.ts`, an empty hand, `suggestHand`, `dailyHand`, `dailySpecimen`, the night's `daily()`, `unlocks.ts`, `desk.ts`, `album.ts`, `errands.ts`, `ui/screens/{hero,drawer}.ts`, `radial.ts`, `achievements.ts`, `game/{ready,quickrun}.ts`, `swarm/quickrun.ts`, `prewarmTowers`, all bots, `tools/balance`. The `*_IDS` stay where order means bits: the wire, the hand, tests of completeness, labs.
   - `sim/heroes.ts blade.ts quill.ts` → `sim/heroes/{core,basic,linnea,saga,rune,tinn,flint,naal}.ts`, `sim/cast.ts`. `sim/towers.ts` → `sim/towers/{core,pick}.ts` and one file for each of the ten; orders out of `sim.ts` into `sim/plots.ts`. `updateZones` out of `shots.ts` into `sim/zones.ts`; what a single Warden or tower does in a zone, a shot or a soldier goes into that one's file.
   - `sim/bot.ts` → `sim/bot.ts` (asks the three), `sim/bot/fight.ts`, `build.ts`, `grow.ts`.
4. Today's two abilities sit in their new slots (`controls.md` 7.2) at **rank 2** with today's numbers, no form. `cast.ts` is the real thing for everything that is in B4 but the early press and the second press. Commands `q` and `r` are gone; `tests` and `tools` send `cast`. The keys stay until A2 comes: Q casts the one of a, b, c that has a function in `HERO_SIM`.
5. Roofs: `BRANCH_LEVEL`, `TOP_LEVEL` in all places that say 4 today (`sim.ts` 3, `bot.ts` 3, `content/towers.ts` 6, `content/advise.ts`, `view/towers/rig.ts variantOf`, `view/fx/recipes.ts`, `view/vfx.ts`, `audio/effects.ts`). `towerStats(…, 5)` works; `mayWake` answers `'asleep'` until T1 is in, and so nobody can buy a level 5.
6. Stubs, each with the final signature:

| file | what the stub does |
|---|---|
| `sim/elements.ts` | `mark react spend renew` nothing, `elementMul` 1, `order` gives the list back; `nearElement` is the real thing |
| `sim/states.ts` | `root` = `w.stun(m, min(dur, 1.5), 'stun')`, `putBack` = `w.knock`, `bringDown lift lure blind hunt` false, `inAir` = `w.isAir`, `taken` = today's brittle alone, `stepStates` null |
| `sim/landing.ts`, `aim.ts`, `foes.ts` | `landing`: the point at reach `dist` along `aim`, no walls; `settle` and `autoAim`: today's target; `within`: a disc of `r`; `walkStep`, `groundOf`, `foesOf`, `ahead` are the real thing (today's `slide` and `aimAt`, moved) |
| `sim/xp.ts` | level 1, `startRanks`: every slot that has a function in `HERO_SIM` gets rank 2, form 0; `boon` nothing |
| `sim/bless.ts` | what today's cards and workbench do, moved here call by call; nothing else |
| `sim/draft.ts` | today's draft, moved, with `memory recall`, and the real `join` |
| `sim/towers/wake.ts` | keeps `act` at 0 |
| `sim/monsters/index.ts` | empty list; `doorMul` 1, `hidden` and `guarding` false |
| `content/growth.ts`, `dust.ts`, `hand.ts`, `opens.ts` | `ORDER`, `mayRank` false, `craftOf` = `CRAFT0`, `DUST` all 0; `suggestHand` = the first nine learned that are built; `opens`: `hand armoury weekly` false, the rest true |
| `content/progress.ts`, `ui/settings-save.ts` (F2) | `migrateProfile` and `mendSettings` change nothing, `mergeMax` = ours (B11) |
| `game/skynews.ts` | `skyNews` null, `airCover` by `TOWERS[type].air` |

7. `world.ts`: eight query buffers, `deal`, `with`, `spot` (= `query` for now), `extra`, `blow`, `origin`, `muted`, the order of `damage()` in B1 with the stubs called in their places, all fields on `Mob`, `HeroX`, `TowerX`. `sim.ts`: every call of B8's table and of `HeroSim`, `TowerSim`, `MonsterSim` in its place in the tick, so that nobody has to open it again.
   **Prediction** (`net/predict.ts`): what the replay owns is today's list and `over dashN petX petZ petDir`. `petS` and `dashD` are taken from the host in every picture **before** the replay, and `Hero.speed` as today. A cast that waits for the host is a `Pending` with `leap?: { dir; len; time }` (A1 puts it in the place of `lunge`) and, for `ride`, sets `petS = 5` in the replay from its own input on. `petStep` reads nothing but (Hero, MoveInput, dt, Ground), or it could not be replayed.
   **Change of host** (`net/revive.ts`): the list of what is **not** taken over grows by `again againT againX againZ petX petZ petDir petS dashN over hold`. A slot that was waiting for its second press starts a whole rest (`startCd`), the companion stands at its Warden, `dashN` is full, a tower's runes are laid anew, plots keep `by` unless that slot is gone.
8. Room: `cleanProfile`, `cleanSeat`, `gathering` and `{ m: 'card?' }` in `room-host.ts` and `room-guest.ts` (A4), `playerCard` used by `Game.again()`, `p` in both checkpoints.
9. Old tests: the helper `player()` in `tests/sim-util.ts`; `q`/`r` → `cast`; counts that only count ids.

**Done when** `npm run typecheck` and `npm test` are green · the 18 hashes are the **same** (if the order of `w.rng` had to change somewhere, say where and show the balance numbers instead) · both games run alone and with two in `tools/coop-test.mjs` · the three balance numbers are within ±2 · no new id is offered anywhere.

## C2. F2, in this order

1. `view/boards.ts`, `view/fx/looks.ts` with empty looks for 10 + 24, and `vfx.ts`, `projectiles.ts`, `zones.ts` asking them first. Sheet: `FLAKE_ROWS` 5 → 8, cells handed out in the order of the lists, `Pen` = the small helpers inside `drawSheet`. `c.light` and `c.rich` get the `solids` of all looks while loading.
2. Empty systems in `GameView`: `createAim createSkyways createPets createGrowth`, `EndScene` (`start` false → the report comes as today).
3. Bodies for what is not built: a tower without its file stands as the watch with its flag in the colour of the element; a Warden as Linnea with hair in their colour; a monster as the nearest of its family. Silent, no crash, never shown to players (C3). The seven new monsters get a row in `FACT` (`view/pests/index.ts`); the wyvern that lies under `EXTRA` moves up.
4. `ui/strings.ts` → `ui/words/*.ts`, `ui/icons.ts` and `icons-things.ts` → `ui/icons/*.ts`, `screens.css` → one file a page, by cutting, not rewriting. `ui/hud/notes.ts` → `edge.ts`, `hints.ts`, `slips.ts`. Registry of pages with empty `HandScreen` and `ArmouryScreen`. `MenuFlow` as in B11.
5. `game/aimer.ts` and `view/aim.ts` with the signatures of `controls.md` 8.1 and no inside: a press of an ability key sends `cast` at once with `autoAim`, as the game does today. HUD: `action(a, down, rep)` gets releases too and hands them to the aimer. `hud.ts` mounts `growth.ts`, `skybanner.ts` (empty).
6. `audio/dsp/sfx.ts` → `books/{things,monsters,towers,wardens,screen}.ts`, merged; a missing id is silence and one warning in dev. `LIMIT` rows live beside the sound: `SfxSpec.limit?: [number, number]`; without one the default is `[.08, 3]`.
7. `ui/store.ts`: the five steps, `was`, r3 and r4 (B11), with functions that do nothing yet. `tests/golden/saves/{fresh,middling,full}.json`: whole saves from 3.2 as `growth.md` 13.3 describes them.
8. `node tools/cost.mjs` on forge, raincity and workshop, wave 10, four players, low, medium and high: calls, triangles, programs, and the milliseconds where the machine gives them, into `tests/golden/cost3.json`. That is the line the packages with pictures are measured against.
9. `tests/words.test.ts` with the banned lists of `world.md` 1.2 and `horde.md` 1: counts what is left and fails only if the number **grows**. Z1 turns it to zero.

**Done when** tests are green, `tools/smoke.mjs` runs, and ten screenshots (title, map, HUD, draft, result, each in two sizes) differ from before by nothing one can see.

## C3. What is not built yet must not be seen

`soon: true` in the row of a Warden, a tower or a monster keeps it out of hands, shops, pages, drafts, rosters, bots, daily lists and the lobby. Whoever builds its **rules** removes the line in the same change. An ability without a function in `HERO_SIM` cannot get a rank. Tools and labs see everything. `?soon` in the address shows it in dev. A test of Z1 holds that nobody has the line any more.

---

# D. Packages

## D1. Order

| wave | packages | may start when |
|---|---|---|
| 0 | **F1**, W1, S1 | now. W1 and S1 touch nothing F1 touches |
| 1 | **F2**, A1, H1, T1, M1, G1, G2 · W2, W3 | F1 is in · W1 is in |
| 2 | A2, A3, H2, H3, H4, H5, T2, T3, T4, T5, M2, M3, U1, U2, U3, S2, N1, N2 | F2 is in (H2 H3 T2 T3 N1 do not need it), and what the table in D2 says |
| 3 | **Z1** | everything is in |
| 4 | **Z2** | Z1 is in |

Twenty-eight packages and four steps (F1, F2, Z1, Z2) that one person does alone. If fewer can work at once, take them in this order, which brings what the player asked for first: A1 A2 A3 · M3 (moths and hornets are enough for the air warning) · H1 T1 G1 · the rest.

Size: **M** = about three hours, **L** = half a day. Nobody has more than one L worth of new rules.

**Who puts it together.** Nobody but the lead commits.
1. The lead commits the work that is begun in the tree, as it is, once the typecheck is green. That commit is the base for all.
2. F1 and then F2 work alone in the main tree and are committed on top, each checked against C1 and C2 by somebody who did not write it. W1 and S1 begin at the same time in worktrees from 1 and are joined after F1.
3. Every package gets a **worktree of its own** from the last join, and hands in one patch with files of its own list only. A patch that touches another file is sent back.
4. Joins of wave 1, one at a time, `npm run typecheck` and `npm test` after each: A1, H1, M1, T1, G1, G2. Then wave 2 in the order in which they are ready, those with rules before those with pictures. Whoever starts in wave 2 starts from the join that has everything in their `needs`.
5. `tests/golden.test.ts` must be green in A1's and in H1's **own worktree**, before their join: aiming, landing and states may not move a run without a hand. M1, T1 and G1 move it on purpose (weak and tough, reactions, ranks). The lead turns the 18 into `it.skip` at the join of the first of them, with a line that says which.

## D2. Who builds what

| id | what | read | needs | size |
|---|---|---|---|---|
| **F1** | Foundation: types, wire, registries, stubs for the rules | C1 | – | L |
| **F2** | Foundation: pictures, pages, sound taken apart | C2 | F1 | L |
| **A1** | Where things land, aiming, casting, prediction. `landing settle autoAim assist`, `cast.ts` with early and second press and the floor under the rest, `castMove`, `basic.ts` with `atk`, `predict.ts`, `foes.ts`. `bot/fight.ts`: moves, aims, casts through `autoAim` and `HeroSim.bot`, `heroes.md` 6, `monsters.md` 14 points 1 to 3, 5, 6 | `controls.md` 4–7, 8.5, 8.6, 12 | F1 | L |
| **A2** | Mouse, keys, pad and finger into an `Aimer`; cursor, preview on the ground, camera lean, hit pause; settings and the move of old key binds; chevron at the feet | `controls.md` 1–3, 8, 9, 11, 13.1, 13.2, 14, 15 | F2, A1 | L |
| **A3** | HUD: the row of four with rank and form, plus signs, touch tiles one can pull, the ring round a site (the hand, awakening, two ways, modes, what is not yours), hints, slips, mech and Hearth menu, ability icons | `controls.md` 10, 15.3; `growth.md` 2.7; `towers.md` 2.2, 2.3, 2.7, 3.4, 7; `heroes.md` 10 | F2 | L |
| **H1** | States for everybody, dash and its three talents, Linnea, Saga, Rune | `heroes.md` 2, 3.1–3.3, 4 | F1 | L |
| **H2** | Tinn, Flint, Naal, Tora | `heroes.md` 3.4–3.7, 4 | A1, H1 | L |
| **H3** | Embla with Glo, Ylva with Grim, Ravn with his copies; `petStep` | `heroes.md` 3.8–3.10, 4 | A1, H1 | L |
| **H4** | Bodies and looks of the old six on the new engine, without toy marks: new weapons and clothes, gestures for a b c r, outfits; troops and summoned ones (`icewolf ghost rider copy`) | `heroes.md` 1.2, 3.1–3.6, 5, 9 | F2 | L |
| **H5** | Bodies and looks of Tora, Embla, Ylva, Ravn; Glo and Grim | `heroes.md` 3.7–3.10, 5 | F2 | L |
| **T1** | Elements: marks and six reactions; tower core: modes, clock of the great act, awakening, ways, signature, prices, orders; Ballista; `bot/build.ts` (`towers.md` 8) | `towers.md` 1, 2, 4, 6.1, 7, 8, 9 | F1 | L |
| **T2** | Rules, numbers, texts of thimble pins globe lens leyden lavender falcon brazier titan pixie mortar, in both branches, awake, with ways | `towers.md` 5–7, sheets | T1 | L |
| **T3** | The same for toybox musicbox moneybox wind hex runes portal roost orrery souls moonwell pylon | the same | T1, H1 (`lift`, `putBack`) | L |
| **T4** | Bodies and looks of T1's and T2's twelve; the frame for all: awakening ring, regalia in gold, lent element, sites, building ahead (B9); `fx/react.ts`. All towers of a full board together: ≤ 60 draw calls and .30 M triangles on high, 44 and .20 M on medium, 30 and .12 M on low; no glass pass on low; the far model ≤ 2500 triangles | sheets, `towers.md` 1.7, 2.2 | F2 | L |
| **T5** | Bodies and looks of T3's twelve, inside the same sums | sheets | F2 | L |
| **M1** | Rules of the seven new monsters; weak and tough in the table; what states forbid the old nineteen; texts of monsters | `monsters.md` 1–4, 8 | F1 | L |
| **M2** | 26 bodies (many are begun), crowns, toad, and everything that hangs on a monster: marks, brackets, door, rings, ground ring and line of flyers; deaths | `monsters.md` 5, 6, 12.1, 12.9; `controls.md` 9.5, 13.1; `towers.md` 1.7 | F2 | L |
| **M3** | Composer with themes and promises, rosters, wave card, air warnings in all eight places, ribbons, horn cue, boss cards, advice; gates in the sky | `monsters.md` 8, 9, 11, 12, 13 | F2, M1 | L |
| **G1** | Level, points, ranks, draft by level, chest, 64 blessings, 45 stars in the fight; `bot/grow.ts` | `growth.md` 2, 3, 4, 8 | F1 | L |
| **G2** | The save and its move, stardust, prices, mastery, feats, gains, which page is open when, rules of the day, Island of the week, difficulties, hand of the day | `growth.md` 5, 6, 7, 9–13; `towers.md` 3 | F1 | L |
| **U1** | Door, title, map, loading page, menu with the tags of the day and the week, gifts, room and invitation, failure page | `world.md` 5.1–5.4, 5.11, 5.12, 5.14, 5.16, 5.17; `growth.md` 10.1, 12.2, 12.3 | F2, G2 | L |
| **U2** | Hand, Armoury, Constellations, Wardens with live pictures and borrowing; icons of towers, stars, elements | `world.md` 5.5–5.8; `growth.md` 6, 8, 9; `towers.md` 3, 7; `heroes.md` 1.3, 5 | F2, G2 | L |
| **U3** | Draft and chest on the screen, level, "Done well" and blessings in the world, silver coins, result page with one plate, Bestiary, Feats, pause, how to play, photo | `growth.md` 2.5, 2.10, 3, 10, 11; `world.md` 5.9, 5.10, 5.12, 5.13; `monsters.md` 13 | F2, G1, G2 | L |
| **W1** | Kit of the islands and of the arenas under them, far islands, passers, gates, the Hearth with its steps, both end scenes | `world.md` 2, 3; `horde.md` 13.1 | – | L |
| **W2** | Seven islands: cove mill stave aurora garden temple oasis; arenas meadow pines fells | `world.md` 4, 3.5; `horde.md` 13.1 | W1 | L |
| **W3** | Five islands: raincity forge clouds aquarium workshop (the last two are mostly new); arenas cinders dunes attic | `world.md` 4, 3.5; `horde.md` 13.1 | W1 | L |
| **S1** | Music: crystal for the music box, the room under open sky, beds, one layer more when flyers are out, situations | `world.md` 6.1–6.4, 6.6 | – | M |
| **S2** | Effects: Wardens, towers, acts, reactions, monsters, growth, interface, horn; who plays what and how many at once | `world.md` 6.5; `towers.md` 1.8, 9.4; `heroes.md` 10; `monsters.md` 7, 12.5; `controls.md` 13.3; `growth.md` 2.10; `horde.md` 19 | F2, S1 | L |
| **N1** | Night Horde, rules and wire: hand, abilities a and dash, four Wardens, their weapons, elements, monsters, balance of groups | `horde.md` 3–7, 14–18, 20; `controls.md` 16; `monsters.md` 10 | F1, A1 | L |
| **N2** | Night Horde, looks and words: shots, helpers, areas, finds, arenas' places, Camp, HUD row, pages, all names | `horde.md` 1, 2, 5, 8–13; `world.md` 5.15 | F2 | L |
| **Z1** | Join: `needs:` lists, strict tests, all end-to-end scripts, pictures, budgets, README and docs | D3, E | all | L |
| **Z2** | Bots and balance of both games for one to four | F | Z1 | L |

The files `style-*.md` in this folder tell how the work that is begun is made: `hearth` and `island` for W1 W2 W3, `monsters` for M2, `towers` for T4 T5; H4 and H5 read `monsters` for the same way of working. Whoever goes on from it reads that one too; where it names a number that differs from a design file, the design file wins.

Every package with pictures (H4 H5 T4 T5 M2 M3 U1 U2 U3 W1 W2 W3 N2) runs `node tools/cost.mjs --levels forge` at the end and puts the row, beside that of `cost3.json`, into its report.

### Who owns which file
`+` new in this round: F1 or F2 may have put a stub there by now, then go on from it · `*` one level, `**` everything below · a file named outright beats a pattern, a longer pattern beats a shorter one. What stands under F1 and F2 is **closed** when they are done. `still` is nobody's: no design asks for a change there.

```owners
F1: src/sim/types.ts +src/sim/setup.ts +src/sim/memory.ts src/sim/world.ts src/sim/sim.ts +src/sim/zones.ts src/sim/soldiers.ts src/sim/shots.ts src/sim/bot.ts src/sim/gates.ts src/sim/nav.ts src/sim/path.ts src/sim/lamp.ts +src/sim/heroes/index.ts +src/sim/towers/index.ts +src/sim/monsters/index.ts
F1: src/sim/heroes.ts src/sim/blade.ts src/sim/quill.ts src/sim/towers.ts src/content/heroes.ts src/content/towers.ts
F1: src/content/index.ts src/content/rules.ts +src/content/heroes/def.ts +src/content/heroes/index.ts +src/content/towers/def.ts +src/content/towers/index.ts
F1: src/net/** tests/sim-util.ts tests/net-util.ts tests/swarm-net-util.ts +tests/golden/** tests/net-codec.test.ts tests/net-revive.test.ts tests/net-room.test.ts tests/net-bots.test.ts tests/net-pacer.test.ts tests/sim-core.test.ts tests/sim-rules2.test.ts +tests/golden.test.ts +tests/imports.test.ts
F2: src/app.ts src/main.ts src/view/types.ts src/view/gameview.ts src/view/vfx.ts src/view/projectiles.ts src/view/zones.ts +src/view/boards.ts src/view/fx/** +src/view/fx/looks.ts
F2: src/ui/*.ts +src/ui/card.ts +src/ui/screens/index.ts src/ui/screens/screen.ts +src/ui/style/index.ts src/ui/style/base.css src/ui/style/fonts.css src/ui/style/screens.css src/ui/hud/notes.ts +src/ui/words/common.ts +src/ui/icons/common.ts
F2: +tests/golden/saves/** +tests/golden/cost3.json package.json package-lock.json tsconfig.json .github/** src/ui/style/*.css
F2: src/game/*.ts src/audio/dsp/sfx.ts vite.config.ts tests/vfx.test.ts tests/game-load.test.ts +tests/words.test.ts src/labs/index.ts
A1: +src/content/shapes.ts +src/sim/landing.ts +src/sim/aim.ts +src/sim/foes.ts +src/sim/cast.ts src/sim/move.ts +src/sim/heroes/basic.ts +src/sim/heroes/core.ts +src/sim/bot/fight.ts src/net/client.ts src/net/client-base.ts src/net/host-base.ts src/net/predict.ts src/labs/net.ts src/labs/jitter.ts +tests/landing.test.ts +tests/assist.test.ts +tests/cast.test.ts tests/net-session.test.ts tests/net-smooth.test.ts tests/net-commands.test.ts
A2: src/core/input.ts +src/game/aimer.ts +src/game/aim-guard.ts src/game/game.ts src/game/ground.ts src/game/quickrun.ts +src/view/aim.ts src/view/camera.ts src/view/fx/decals.ts src/view/figures/marker.ts +src/ui/settings-save.ts +src/ui/style/cursors.ts src/ui/screens/settings.ts +src/ui/style/settings.css +src/ui/words/controls.ts +tests/aimer.test.ts tests/input.test.ts +tests/settings-save.test.ts
A3: src/ui/hud/hud.ts src/ui/hud/cluster.ts src/ui/hud/touch.ts src/ui/hud/radial.ts src/ui/hud/plate.ts src/ui/hud/lamp.ts +src/ui/hud/hints.ts +src/ui/hud/slips.ts src/ui/style/hud.css +src/ui/words/hud.ts +src/ui/icons/abilities.ts +tests/hud.test.ts +tests/hints.test.ts
H1: +src/sim/states.ts +src/sim/heroes/dash.ts +src/sim/heroes/linnea.ts +src/sim/heroes/saga.ts +src/sim/heroes/rune.ts +src/content/heroes/dash12.ts +src/content/heroes/linnea.ts +src/content/heroes/saga.ts +src/content/heroes/rune.ts +tests/states.test.ts tests/sim-heroes.test.ts tests/sim-saga-rune.test.ts +tests/abilities-old.test.ts
H2: +src/sim/heroes/tinn.ts +src/sim/heroes/flint.ts +src/sim/heroes/naal.ts +src/sim/heroes/tora.ts +src/content/heroes/tinn.ts +src/content/heroes/flint.ts +src/content/heroes/naal.ts +src/content/heroes/tora.ts +tests/abilities-h2.test.ts
H3: +src/sim/pets.ts +src/sim/heroes/embla.ts +src/sim/heroes/ylva.ts +src/sim/heroes/ravn.ts +src/content/heroes/embla.ts +src/content/heroes/ylva.ts +src/content/heroes/ravn.ts +tests/abilities-h3.test.ts
H4: src/view/figures/** src/view/heroes.ts src/view/soldiers.ts src/view/fx/dolls.ts src/labs/fig-common.ts src/labs/fig-lsr.ts src/labs/fig-tfn.ts +src/view/fx/looks/linnea.ts +src/view/fx/looks/saga.ts +src/view/fx/looks/rune.ts +src/view/fx/looks/tinn.ts +src/view/fx/looks/flint.ts +src/view/fx/looks/naal.ts src/labs/heroes.ts tools/hero-pics.mjs tests/figures.test.ts
H5: src/view/figures/tora.ts src/view/figures/embla.ts src/view/figures/ylva.ts src/view/figures/ravn.ts src/view/companions/** +src/view/pets.ts src/labs/fig-tora.ts src/labs/fig-embla.ts src/labs/fig-ylva.ts src/labs/fig-ravn.ts +src/view/fx/looks/tora.ts +src/view/fx/looks/embla.ts +src/view/fx/looks/ylva.ts +src/view/fx/looks/ravn.ts src/labs/vfx.ts +tests/figures-new.test.ts
T1: +src/sim/elements.ts +src/sim/plots.ts +src/sim/towers/core.ts +src/sim/towers/pick.ts +src/sim/towers/wake.ts +src/sim/towers/watch.ts +src/content/towers/watch.ts +src/sim/bot/build.ts +tests/elements.test.ts tests/sim-towers.test.ts +tests/wake.test.ts
T2: +src/sim/towers/{thimble,pins,globe,lens,leyden,lavender,falcon,brazier,titan,pixie,mortar}.ts +src/content/towers/{thimble,pins,globe,lens,leyden,lavender,falcon,brazier,titan,pixie,mortar}.ts +tests/towers-t2.test.ts
T3: +src/sim/towers/{toybox,musicbox,moneybox,wind,hex,runes,portal,roost,orrery,souls,moonwell,pylon}.ts +src/content/towers/{toybox,musicbox,moneybox,wind,hex,runes,portal,roost,orrery,souls,moonwell,pylon}.ts +tests/towers-t3.test.ts
T4: src/view/towers/** src/view/towers.ts src/view/plots.ts src/view/plots/** +src/view/fx/react.ts +src/view/fx/looks/{watch,thimble,pins,globe,lens,leyden,lavender,falcon,brazier,titan,pixie,mortar}.ts src/labs/towers.ts tests/towers.test.ts
T5: src/view/towers/toys/{toybox,musicbox,moneybox,roost,drake}.ts +src/view/towers/toys/{wind,hex,runes,portal,orrery,souls,moonwell,pylon}.ts +src/view/fx/looks/{toybox,musicbox,moneybox,wind,hex,runes,portal,roost,orrery,souls,moonwell,pylon}.ts +tests/towers-t5.test.ts
M1: src/sim/enemies.ts src/sim/bosses.ts +src/sim/monsters/{bats,balloon,wyvern,knight,shade,sapper,dragon}.ts src/content/enemies.ts tests/sim-pests.test.ts +tests/monsters.test.ts
M2: src/view/enemies.ts src/view/pests/** src/view/fx/recipes.ts src/ui/pests-art.ts src/labs/pests.ts src/labs/pest-stage.ts tests/pests.test.ts
M3: src/sim/waves.ts src/content/rosters.ts src/content/advise.ts +src/game/skynews.ts +src/view/skyways.ts src/view/gates.ts src/view/gates-emerge.ts src/view/gates-notice.ts src/view/gates-signs.ts src/ui/hud/wavebox.ts src/ui/hud/titles.ts +src/ui/hud/edge.ts +src/ui/hud/skybanner.ts +src/ui/style/sky.css +src/ui/words/sky.ts +src/ui/icons/air.ts +tests/waves.test.ts +tests/skynews.test.ts tests/sim-advise.test.ts tests/gates.test.ts
G1: +src/content/growth.ts src/content/charms.ts src/content/workbench.ts +src/sim/xp.ts +src/sim/draft.ts +src/sim/bless.ts src/sim/mods.ts +src/sim/bot/grow.ts +tests/growth.test.ts +tests/blessings.test.ts tests/sim-upgrades.test.ts
G2: src/content/progress.ts src/content/summary.ts src/content/achievements.ts src/content/mutators.ts src/content/difficulty.ts src/content/lamp.ts src/content/text.ts +src/content/dust.ts +src/content/hand.ts +src/content/opens.ts +tests/save-r4.test.ts +tests/hand.test.ts +tests/dust.test.ts +tests/opens.test.ts tests/ui-store.test.ts
U1: index.html src/door/** src/ui/screens/menu.ts src/ui/screens/cabinet.ts src/ui/screens/loading.ts src/ui/screens/lobby.ts src/ui/screens/invite.ts src/ui/screens/fail.ts src/ui/levels-info.ts src/ui/logo.ts src/ui/style/brand.css +src/ui/style/{title,map,loading,lobby}.css +src/ui/words/title.ts +src/ui/icons/places.ts tools/menu-pics.mjs tests/door.test.ts
U2: +src/ui/screens/hand.ts +src/ui/screens/armoury.ts src/ui/screens/bench.ts src/ui/screens/hero.ts +src/game/show-tower.ts +src/game/show-ability.ts +src/ui/style/{hand,armoury,stars,wardens}.css +src/ui/words/hand.ts +src/ui/icons/{towers,heroes,stars}.ts src/labs/ui.ts +tests/pages.test.ts
U3: src/ui/hud/draft.ts +src/ui/hud/growth.ts +src/view/growth.ts src/view/pickups.ts src/ui/charm-links.ts src/ui/screens/{result,drawer,badges,pause,how,photo}.ts +src/ui/style/{draft,report,book,pause}.css +src/ui/words/report.ts +src/ui/icons/{cards,feats}.ts +tests/report.test.ts
W1: src/kit/island/** src/kit/plinth/** src/kit/gates/** src/swarm/stages/kit/** src/levels/types.ts src/view/hearth/** src/view/towers/lamp.ts +src/view/endings.ts src/render/backdrop.ts src/render/painted.ts src/labs/hearth.ts src/labs/gates.ts tools/check-level.mjs +tests/island.test.ts
W2: src/levels/{cove,mill,stave,aurora,garden,temple,oasis}/** src/swarm/stages/{meadow,pines,fells}/**
W3: src/levels/{raincity,forge,clouds,aquarium,workshop}/** src/swarm/stages/{cinders,dunes,attic}/**
S1: src/audio/index.ts src/audio/music.ts src/audio/arranger.ts src/audio/theory.ts src/audio/mix.ts src/audio/bank.ts src/audio/plan.ts src/audio/ambience.ts src/audio/scores/** src/audio/dsp/** tests/audio.test.ts
S2: src/audio/effects.ts src/audio/swarm.ts +src/audio/dsp/books/** src/labs/audio.ts tools/audio/** tools/audio-clicks.mjs tools/audio-render.mjs +tests/effects.test.ts
N1: src/swarm/sim/** src/swarm/net/** +src/swarm/content/elements.ts src/swarm/content/{figures,weapons,pests,kit,meta,profile,settle,shapes,start,daily}.ts src/swarm/*.ts +src/swarm/aim-night.ts tools/swarm-arms.mjs tools/swarm-bot.mjs tools/swarm-arms/** tools/swarm-bot/** tests/swarm-arms.test.ts tests/swarm-core.test.ts tests/swarm-next.test.ts tests/net-swarm-codec.test.ts tests/net-swarm-room.test.ts tests/net-swarm-session.test.ts
N2: src/swarm/view/** src/swarm/ui/** src/swarm/content/{boons,errands,nights,passives,relics,unlocks,vows}.ts src/labs/swarmfx.ts tests/swarm-meta.test.ts tests/swarm-view.test.ts
Z1: README.md docs/*.md public/** tools/*.mjs +tests/soon.test.ts +tests/together.test.ts +tools/old.mjs
Z2: tools/balance/** tools/balance.mjs +tests/tower-worth.test.ts
still: .gitignore docs/round4/** tools/commit.sh src/core/** src/kit/** src/levels/*.ts src/levels/testbed/** src/render/** src/swarm/stages/*.ts src/view/weather.ts src/labs/*.ts tests/cel.test.ts tests/glide.test.ts tests/kit.test.ts tests/land.test.ts tests/water-float.test.ts
```

## D3. Files more than one wants to write

| file | owner | how others get something in |
|---|---|---|
| `sim/types.ts`, `net/*`, `sim/world.ts`, `sim/sim.ts` | F1 | not at all. Everything known is in A and B. A bit, a field, a kind that is missing: `needs:` |
| words | the topic file named above | each topic has its own file and no key twice. Words of content (towers, Wardens, monsters, cards) stand in the row itself |
| icons | the topic file | `icon(id)` finds it in any. Towers' and Wardens' icons are drawn by U2 from the sheets, abilities' by A3, cards' by U3; T, H and G do not draw icons |
| `view/figures/specs.ts`, `toys/index.ts` | F2 has put all ids in; the file with your id is yours | replace the stand-in file with your own |
| `swarm/content/figures.ts`, other tables with a row a Warden or a tower | the owner in D2 | F1 has put stand-in rows in; only the owner fills them |
| `package.json`, `tsconfig.json`, `.github` | F2, then Z1 | no new package is needed for anything in the seven files |
| `view/figures/{act,figure,parts}.ts` | H4 | H5 brings gestures of its own in the spec (`HeroSpec.perf`, `idle`, `late`; they are in the tree) and shared parts from its own file |
| `view/towers/rig.ts`, `masonry.ts` | T4 | T5 copies what it needs into its own file rather than wait |
| `content/enemies.ts` | M1 | numbers that the balance wants: Z2 |
| `content/shapes.ts` | A1 | F1 typed it from the table; H1 to H3 say under `needs:` if a card and a row do not agree |
| sounds | S2 | sheets and cards name them; S2 makes all of them |
| `tests/words.test.ts` | F2, then Z1 | your files must bring the number down, never up |
| pictures in `public/` | Z1 | `tools/menu-pics.mjs` takes them all at the end, in one go |

**What you hand in**: what works, what does not, which commands you ran and how they ended, `needs:`, and anything you decided that no file says. If a test outside your list turns red because of you, mend it in your own files or say so; do not change somebody else's test.

**What Z1 does**: puts the `needs:` in, one owner's list at a time, tests after each · removes what nobody calls any more · takes every `soon` line that is left as an error · end-to-end scripts (E3) · pictures · budgets of `docs/STYLE.md` and `world.md` 7.2 measured on forge, clouds, aquarium in wave 10 with four · the stand-alone build · README, `docs/{DESIGN,gameplay,net,ui,SWARM}.md` in short.

---

# E. Tests

Today: about 390 cases in 40 files. Each package brings its own and keeps them under 20 seconds together; what needs hundreds of runs belongs in `tools/balance`, not in `npm test`.

## E1. New
The lists in the design files are the demand, word for word. Here only who writes which, and the ones that are easily forgotten.

| file | owner | demand in | among them |
|---|---|---|---|
| `golden.test.ts` | F1 | C1 step 0 | the 18 hashes; who keeps them and when the lead puts them to sleep: D1, 5 |
| `imports.test.ts` | F1 | B14 | reads the import lines |
| in `net-codec` `net-revive` `net-room` | F1 | A3, A4, C1 7 | a record with every optional field left out comes back with defaults and **without extras** · a seat through `runSetup`, `readCheckpoint` and `revive` is deeply the same · a checkpoint of another protocol is null · two clicks on start give one run; a guest who does not answer plays with the old card after 1 s; one who leaves while cards are gathered has no seat |
| `landing` `assist` `cast` | A1 | `controls.md` 19: 1–4, 7, 8, 11; `heroes.md` 11 | preview and simulation agree on who is inside, all forms; over a line of 150 ms and 2 % loss a path, a ride on Glo, a leap over a wall and two dashes straight after each other stay within .15 u; the rest never under its floor: with everything in the game that shortens it, nothing in the seven `lasts` stands more than 75 % of 120 s |
| `aimer` `settings-save` | A2 | `controls.md` 19: 5, 6, 9, 10 | `releaseAll()` while holding casts nothing |
| `hud` `hints` | A3 | `controls.md` 10.1, 10.3, 15.3; `growth.md` 2.7 | a release reaches the aimer; the ring shows only the hand, with the price of whoever stands there; every key has a text; never two hints or slips at once, in the order of the table |
| `states` `abilities-old` `-h2` `-h3` | H1 H2 H3 | `heroes.md` 11 | nobody ends nearer the Hearth; bosses never stand still; `taken` with every source lit is 1.8, on bosses 1.5; twelve sewn together take the one blow once, shared out (`share`), and no more; Flare Up among 12 burning ones: nobody gets a share from more than two others; every `{x}` in a text is filled |
| `elements` `wake` `towers-t2` `-t3` | T1 T2 T3 | `towers.md` 10.2 | each of 24 to level 5 both ways; air and ground kept to the letter; change of host in the middle of an act |
| `monsters` | M1 | `monsters.md` 15.4 | door, veil, bang, balloon, wyvern, dragon; each element is weak against somebody and no flyer is weak to what it is tough to |
| `waves` `skynews` | M3 | `monsters.md` 12.12, 15.4 | no wave with flyers without a horn 2.5 to 5.2 s ahead, all islands, 24 seeds |
| `growth` `blessings` | G1 | `growth.md` 16 | the table of levels; each card changes something; **a fourth player comes while cards, and while a chest, lie on the table**, one of the others with `owl5`: everybody can choose, all four lists have four entries; coins on the side never over 25 a wave with four collectors |
| `save-r4` `dust` `hand` `opens` | G2 | `growth.md` 10.1, 13, 16; `towers.md` 10.2 | the three saves in `tests/golden/saves`: 0, 1 050 and 4 060; twice is once; an old tab that wrote over us loses nothing; damaged saves; `swarm` byte for byte; `opens` never takes back a page |
| `pages` `report` | U2 U3 | `world.md` 5.17 | every selector is there; nothing costs more than the card says |
| `figures-new` `towers-t5` `island` `effects` | H5 T5 W1 S2 | budgets in the sheets, `world.md` 3.6 | triangles; no NaN; **every sound id that is played exists and has a limit** |
| `words` | F2, Z1 | `world.md` 1.2, `horde.md` 1 | goes to zero; and no two things with the same name: towers, branches, acts, ways, abilities, forms, talents, cards, stars, weapons of both games, in each language |
| `soon` | Z1 | C3 | nobody has the line |
| `tower-worth` | Z2 | `towers.md` 10.3 | slow suite, `SLOW=1 npx vitest run tests/tower-worth.test.ts` |

Two that belong to nobody else, so Z1 writes them:
- `together.test.ts`. **Everybody at once.** Four players, all ten Wardens in turn, all 24 towers awake, all 26 monsters, elements on, 60 seconds, host and three guests over a line with 120 ms and 2 % loss: no exception, no NaN, guests' `GameState` equal to the host's after 2 s of quiet, a guest receives on average at most a third more than in the same scene of `round3.json` (F1 writes that number down in step 0), and a step ≤ 3 ms on average on the machine that ran F1.
- In the same file, **a new host** in the calm, during a wave, while cards are on the table, while a player holds an ability. The run goes on, and everybody stands as at the last calm: level, points, ranks, forms, cards, hand, steps, souls and charges, companion beside its Warden. What happened in the wave that was cut off is played again.

## E2. Today's that change

| test | what | who |
|---|---|---|
| `sim-heroes` "q and r do something" | every slot with a function does something at every rank | H1 |
| `sim-saga-rune` | dart in slot and with numbers of `controls.md` 7.2, seam and blot with ranks | H1 |
| `sim-upgrades` evolutions, partnerships | forms at the third rank; retired cards from an old checkpoint do no harm; workbench → stars | G1 |
| `sim-towers` | level 5; prices from `towers.md` 5; `glued lens points at nobody` stays | T1 |
| `towers.test` "builds all fifty" | 24 × 7 variants within budget | T4 |
| `pests.test` | 26 bodies, budgets of `monsters.md` 5 | M2 |
| `sim-pests` | sapper, dragon, balloon as in `monsters.md` 15.4 | M1 |
| `sim-advise` | all 26, at every step | M3 |
| `input` | right stick aims, arrows of the pad turn the camera | A2 |
| `ui-store` | `gen 4`, old saves through both moves, the r3 and r4 keys | G2 |
| `figures` | ten; gestures `a b c r` | H4 |
| `audio` | `i:cabinet`, music box → crystal; one score an island | S1 |
| `door` | new names, ten labels under 80 characters | U1 |
| `net-codec` `net-commands` `net-bots` | new groups, events 11–14, `cast` | F1; `net-commands` stays with A1 after that |
| `swarm-arms` `swarm-core` `swarm-meta` `net-swarm-*` | 26 weapons, 10 Wardens, 92 errands, 6 bits | N1, N2 |

## E3. End to end (Z1)
`e2e.mjs`: `.figbtn` 10, E → F for building, `.tool[data-k=bow1]`, cast by key E with a release · `menus.mjs`, `crawl.mjs`, `pages.mjs`: new pages, three sizes, two languages · `first.mjs`: fresh save to the end of cove · **`old.mjs` (new)**: a save from 3.2 with stars, perks, Night things goes in, one card comes, everything is where `growth.md` 13 says, the second start shows no card · `coop-e2e.mjs`: two with different hands; one leaves, comes back; the host leaves · `swarm-*`: as `horde.md` 20 · `soak.mjs` 20 minutes: heap, programs and sounds do not grow · the stand-alone file opens without a net.

---

# F. Balance (Z2)

**Nothing before the bots can play.** A bot that does not aim, rank, draw the hand or read the air measures another game. Until Z1 is done only the shares in `towers.md` 10.3 and the single benches are worth a look.

**Who sets what.** Only Z2 changes numbers, in whatever file they stand (this one right goes before D2), and only these: `tune`, `dmg`/`dps` of towers, basic damage and cooldown of Wardens, `XP_FULL`, `DUST`, `HP_BY` and friends, the knobs the design files name. Prices, limits (3, 5, 8), ranks, lengths of marks and everything that stands in a text stay. A number in the code carries a comment with the run that gave it, as today.

**Order.** Each step keeps what the step before has set. After every one the table goes into `docs/gameplay.md` with seeds and date.

| | run | should come out | turn |
|---|---|---|---|
| 1 | old six, rank 2, no elements, no stars: switches `--no elements,levels,stars` | as `tests/golden/round3.json` ± 3 points | it is a bug, not a number |
| 2 | every tower, `towers.md` 10.3 | the bands there: per 100 coins level 3 7.5 to 15, a branch 9 to 22, awake 9 to 16. And one arrangement that must not stall: `portal.a` awake, `wind.a`, Rune with And Again: no wave longer than 1.6 × the same one without | `dmg` `dps`, then period; for the last one `putBack` |
| 3 | every Warden alone, islands 2, 5, 8, 11, Proper; and each once raising `b` first and once `c` first | nobody over 12 points from the middle; five talents ≤ +4; the two other orders within 8 points of the suggested one | `heroes.md` 11: basic ± 8 %, cooldown, `mul` of r |
| 4 | levels and points, 40 seeds, 1 to 4 players | `growth.md` 2.4 to the wave | `XP_FULL` |
| 5 | blessings, 400 runs; stars, seven pairs | `growth.md` 15.3 | the card's own number −15 % |
| 6 | **refit `tune`**: `--fit --write`, islands 1–3 with `--save fresh`, 4–8 `mid`, 9–12 the middle of `mid` and `full` | the good bot alone on Proper: 75 % on cove, 65 on the next two, 60 to 70 after | `tune` only |
| 7 | the same, with **two, three and four** | good 55–70, middling 25–35, every size of team within 8 points of the next | what grows with the number of players in `content/rules.ts`: health first, then number, never coins |
| 8 | Calm and Full Invasion, one and four | 85–95 / 60–70 · 30–40 / 5–10 (good / middling) | `content/difficulty.ts` |
| 9 | ends: `fresh` on cove, mill, stave · `full` on forge to workshop · a fresh save played by the middling bot for three hours | ≥ 60 · ≤ 85 · three different awakenings seen | `DUST`, `growth.md` 6.3 |
| 10 | full − fresh | +10 to +15 | `growth.md` 15.3, in its order |
| 11 | reactions | 10 to 20 % of all damage | `own` in `elements.ts` |
| 12 | Night Horde, `horde.md` 17.4 and 17.5, for one, two, three and four, all ten Wardens, nights 1, 3, 5, 10 | the table there; own weapon 20 to 30 % at minute 10; `--no hand` 5 to 8 points lower | `rules.hp` (begin at 1.12), then Warden, then weapon |

**How many runs.** Under 100 runs a win rate is right to ± 10 points, 400 to ± 5. Steps 3, 6, 7: at least 24 seeds × islands. Fit on seeds 1–24, check on 101–124; if the two differ by more than 6 points, the fit has learned the seeds.

**New switches** in `tools/balance.mjs`: `--save fresh|mid|full` (`growth.md` 15.2), `--hand suggest|random|<ids>`, `--no elements,levels,stars,talents,cast`, `--aim 0`, `--calm <s>`, and in the tables: damage per slot a b c r, reactions, level at each wave, air leaked.

**Bots.** "Good" = `competent`, "middling" = `mediocre` in the tool; how they aim, cast and err: `controls.md` 17, what that is worth: 18. Ranks, cards, hand, towers and air: `growth.md` 2.8 and 3.11, `towers.md` 8, `monsters.md` 14. `--aim 0` gives all bots the old weapon, the line to compare with.

---

# G. Risks

| | risk | what it looks like | what is done against it, by whom |
|---|---|---|---|
| 1 | **The foundation is late or crooked.** 20 people wait for it | packages begin to edit closed files | F1 goes in on its own and is checked by somebody else against C1 before anybody starts. W1 and S1 do not wait |
| 2 | **The preview lies.** The ring shows one thing, the blow does another | players do not trust aiming, which is the heart of the round | one `landing()` for picture, prediction, bot and blow (B3); test over all forty, all forms. No Warden's file reckons a distance |
| 3 | **A guest feels the delay** on leaps, rides and the hammer | rubber band | `castMove` on both sides; `.15 u` test; what cannot be foretold (Trade Places) is shown at the cast and placed at once |
| 4 | **Everything flickers.** Ten Wardens, 24 towers, acts, reactions, marks | one cannot see the road; decals 224, solids 900, bolts 40 are full and things vanish without a word | friends' effects at .55; one look a file with a budget in the sheet; preview and warnings outside the decal pool (`controls.md` 9); dev counter that says what was dropped; picture of the worst case in Z1 |
| 5 | **Shaders are built in the middle of play** | a stop of 100 ms at the first awakening | no new material or light after loading; looks hand in their bodies and cells while loading; the number of programs is the same at the end (`soak`) |
| 6 | **The sound drowns** | 36 voices, all taken by pixies | `limit` stands beside each sound, default is strict, horn and the Hearth have `prio` 3 |
| 7 | **Saves.** Stars, towers, Night things from a year | the one mistake nobody forgives | `migrateProfile` reads, never deletes; the raw text of the old one is kept once under `vitrine.save.v1.r3`, and every new one also under `.r4`, so that an old tab cannot wipe it out (`growth.md` 13.2); three real saves and 200 broken ones in the test; `old.mjs` in a browser |
| 8 | **Old build meets new** in a room | silent nonsense | `PROTOCOL` 5, `VERSION` 2, names in the signature. And: every change of a **text** in content changes `RULES_HASH`. So release in one go, not text after text |
| 9 | **The hand is a trap**: nothing against flyers, first time on mill | lost without knowing why | `suggestHand`, five words on the page, the line before the wave (`monsters.md` 12.8), and a hero who reaches the air can always win alone on the first three: step 9 in F |
| 10 | **Too much at once for a new player** | four keys, levels, marks, hand | what is not of use yet is not there: `opens(p)` for the pages (`growth.md` 10.1), one thing at a time in the first run (2.7), one plate on the result page (10.2); ranks come one by one, hints one at a time (`controls.md` 15.3), `autoPoints`. `first.mjs`, and five people who have not seen the game |
| 11 | **Balance never settles**: seven things changed together | each fit undoes the last | the order in F, switches to turn each thing off, one person |
| 12 | **The two games drift apart** | fixed in Guard, broken at night | shared files in B14; N1 and N2 own all of `src/swarm`; both games in every end-to-end run |
| 13 | **Islands move the rules** | a new rock in the way of a Warden; bots measure another map | the roads, sites and gates do not move; `tools/check-level.mjs` and the same seed before and after (`world.md` 7.2); W2 and W3 touch `def.ts` only for words and light |
| 14 | **The day's island and night change on release day** | two friends with two builds, two islands; the day's tries look lost | accepted once (`growth.md` 12.2, `horde.md` 13): scores are kept by date and id. Release late in the evening, UTC; line in the release notes |
| 15 | **Hints and "never seen before" stay silent** for old players | changed keys are never explained | hints have new ids (`controls.md` 15.3), monsters `enemy2:<id>`; old keys stay in the save |
| 16 | **A word too many on the wire** | `WORDS` past 512, each name costs ten times as much | test in F1; forms and talents do not travel |
| 17 | **Many hands' Norwegian** | ten voices, some of them translated English | the texts in the design files are final; who needs another one puts it under `needs:` in both languages; Z1 reads all of `ui/words` aloud once |

**If time runs out**, leave out in this order, each can be left without a hole: Island of the week · outfits · live pictures on the Armoury page · ribbons in the sky (ring, horn, card and arrow stay) · signatures of towers · elements at night · talents from 12 up. **Not** to be left out: aiming with preview, four abilities, the air warning, the hand, the move of old saves.
