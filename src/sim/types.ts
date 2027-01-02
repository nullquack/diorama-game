/**
 * THE contract between simulation, view, UI, audio and network.
 * The sim is pure TypeScript (no three.js, no DOM). `GameState` must stay plain data (structured-clonable).
 * Add fields if you must; never rename or remove without checking every reader.
 */
export const TICK = 1 / 30;

export type HeroId = 'linnea' | 'saga' | 'rune' | 'tinn' | 'flint' | 'naal' | 'tora' | 'embla' | 'ylva' | 'ravn';
export type TowerId =
  | 'watch' | 'thimble' | 'globe' | 'lens' | 'leyden' | 'lavender' | 'toybox' | 'musicbox' | 'moneybox' | 'pins'
  | 'falcon' | 'roost' | 'brazier' | 'wind' | 'titan' | 'runes' | 'orrery' | 'moonwell' | 'souls' | 'portal' | 'pixie' | 'pylon' | 'hex' | 'mortar';
export type EnemyId =
  | 'silverfish' | 'beetle' | 'dustbunny' | 'dustling' | 'moth' | 'pillbug' | 'ant' | 'earwig' | 'larva' | 'woodworm'
  | 'weevil' | 'mold' | 'hornet' | 'stag' | 'spiderling' | 'spider' | 'centipede' | 'mouse' | 'hawkmoth'
  | 'bats' | 'balloon' | 'wyvern' | 'knight' | 'shade' | 'sapper' | 'dragon';
export type LevelId = 'cove' | 'mill' | 'stave' | 'aurora' | 'garden' | 'temple' | 'oasis' | 'raincity' | 'forge' | 'aquarium' | 'clouds' | 'workshop' | 'testbed';
export type Difficulty = 'calm' | 'proper' | 'infestation';
export type GameMode = 'campaign' | 'endless' | 'daily';
export type Branch = '' | 'a' | 'b';

/** The order never changes: the index is what travels on the wire, and a hand of towers is 24 bits in the order of TOWER_IDS. What is offered to a player is not this, but heroesBuilt(), towersBuilt(), enemiesBuilt() in the content. */
export const HERO_IDS: HeroId[] = ['linnea', 'saga', 'rune', 'tinn', 'flint', 'naal', 'tora', 'embla', 'ylva', 'ravn'];
export const TOWER_IDS: TowerId[] = ['watch', 'thimble', 'globe', 'lens', 'leyden', 'lavender', 'toybox', 'musicbox', 'moneybox', 'pins', 'falcon', 'roost', 'brazier', 'wind', 'titan', 'runes', 'orrery', 'moonwell', 'souls', 'portal', 'pixie', 'pylon', 'hex', 'mortar'];
export const ENEMY_IDS: EnemyId[] = ['silverfish', 'beetle', 'dustbunny', 'dustling', 'moth', 'pillbug', 'ant', 'earwig', 'larva', 'woodworm', 'weevil', 'mold', 'hornet', 'stag', 'spiderling', 'spider', 'centipede', 'mouse', 'hawkmoth', 'bats', 'balloon', 'wyvern', 'knight', 'shade', 'sapper', 'dragon'];

export type ElementId = 'fire' | 'frost' | 'storm' | 'wild';
/** index = the code in Enemy.mark, Tower.lent, Hero.petEl, Deal.el; 0 = none */
export const ELEMENTS = ['', 'fire', 'frost', 'storm', 'wild'] as const;
export const elCode = (e: ElementId | ''): number => ELEMENTS.indexOf(e);

/** The three abilities and the great one. Hero.hold and Hero.again count from 1 in this order, 0 = none. */
export type AbilitySlot = 'a' | 'b' | 'c' | 'r';
export const SLOTS: readonly AbilitySlot[] = ['a', 'b', 'c', 'r'];
/** 0 = none chosen yet */
export type Form = 0 | 1 | 2;
export type AbilityId = 'rootarrow' | 'arrowrain' | 'huntmark' | 'hunt' | 'goldseam' | 'risingcut' | 'answer' | 'shards' | 'inkline' | 'fullstop' | 'strikeout' | 'chapter'
  | 'punchbolt' | 'anchorbolt' | 'onmymark' | 'holdline' | 'flareup' | 'strike' | 'wisp' | 'bonfire' | 'haulin' | 'stitch' | 'lifeline' | 'patchwork'
  | 'calledhome' | 'temper' | 'rod' | 'greathammer' | 'fetch' | 'breath' | 'swallow' | 'ride' | 'leap' | 'seize' | 'howl' | 'fimbul' | 'shadowstep' | 'tradeplaces' | 'blackout' | 'fourofhim';

/** 4 = a branch, 5 = that branch awake */
export type TowerLevel = 1 | 2 | 3 | 4 | 5;
/** nobody writes 4 or 5 as a roof any more */
export const BRANCH_LEVEL = 4, TOP_LEVEL = 5;
/** What a wave is about: the strip over the board, and where the composer looks for its monsters. */
export type WaveTheme = 'mixed' | 'rush' | 'column' | 'armour' | 'air' | 'hunt' | 'siege' | 'debut' | 'miniboss' | 'boss' | 'wall' | 'drop';

/** Enemy status bit flags (Enemy.flags). */
export const EF = {
  SLOWED: 1, FROZEN: 2, BURNING: 4, POISONED: 8, STUNNED: 16, BURROWED: 32, ROLLING: 64, SHIELDED: 128,
  STITCHED: 256, ASLEEP: 512, ATTACKING: 1024, ELITE: 2048, CONFUSED: 4096, STUCK: 8192, BRITTLE: 16384, HEALING: 32768,
  /** still in the dark of its gate: cannot be seen, targeted or harmed (docs/RULES2.md) */ INSIDE: 65536,
  /** out of the gate and in plain sight, but bows and towers hold their fire until it is `GATE_GRACE` further on */ FRESH: 131072,
  /** carries coins that are yours: a thief on its way out, a mouse with full cheeks */ LOADED: 262144,
  /** one of the last ones: it has noticed, and hurries */ HURRY: 524288,
  /** blinded by the Lamp's light: slow */ DAZZLED: 1048576,
  /** wet with Rune's ink: when it falls, the ink splashes onto its neighbours */ INKED: 2097152,
  /** a shade nobody can see: no bow, tower or assist chooses it, but whatever hits the place hits it */ HIDDEN: 1 << 22,
  /** a flyer within reach of everything that stands on the ground, or somebody lifted into the air */ LOW: 1 << 23,
  /** the door is up: what comes from the front is caught */ GUARD: 1 << 24,
  /** Linnea's mark */ HUNTED: 1 << 25,
  /** in the dark: cannot jam, steal, throw, heal or dig */ BLINDED: 1 << 26,
  /** the Hex Totem's work: bites, throws, steals, heals, digs and jumps nothing, and holds no door */ TOAD: 1 << 27,
} as const;
/** Hero status bit flags (Hero.flags). */
export const HF = { STEADY: 1, DASHING: 2, HASTE: 8, POURING: 32, NEAR_FULL_ULT: 64, /** close to a jammed tower and shaking it free */ FREEING: 128, /** Saga is in pieces: a whirl of porcelain, SHARDS_R wide (content/heroes) */ SHARDS: 256,
  /** looks where the player points (MoveInput.atk 1, 2) */ AIMING: 4, /** Embla is in the saddle */ RIDING: 512, /** Saga: the blade is up to answer */ CATCHING: 1024, /** Ravn: there are four of him */ FOUR: 2048, /** Naal: a thread from the hand to a tower */ TIED: 4096, /** Tora: the hammer is out */ EMPTYHAND: 8192 } as const;

/** Everything that moves carries previous-tick px/pz(/py) so the view can interpolate: lerp(px, x, alpha). */
export interface Hero {
  id: number;               // slot 0..3
  playerId: string;         // peer id or 'local0'...
  name: string;
  hero: HeroId;
  color: number;            // 0..3 player colour index
  x: number; z: number; px: number; pz: number;
  dir: number; pdir: number;   // facing, radians, 0 = +Z, PI/2 = +X  (forward = [sin(dir), cos(dir)])
  aim: number;              // aim direction (bow), same convention
  moving: number;           // 0..1 normalised speed
  state: 'alive' | 'gone';   // heroes cannot be hurt; 'gone' = the player has left the table
  shotT: number;            // sim time of the last shot (for bow animation)
  shotPeriod: number;       // current seconds between shots
  targetId: number;         // enemy id or 0
  range: number;
  dashT: number;            // >0 while dashing
  dashCd: number; dashCdMax: number;
  // --- abilities ---
  aCd: number; aCdMax: number; bCd: number; bCdMax: number; cCd: number; cCdMax: number;   // seconds
  aN: number; bN: number; cN: number;                 // charges ready now; 0 for an ability that has none
  aR: number; bR: number; cR: number; rR: number;     // rank 0..4, 0 = not taken
  aF: number; bF: number; cF: number; rF: number;     // form 0..2
  rCharge: number;          // 0..1; up to 2 with the star crown7
  hold: number;             // which ability the player is aiming: 0, or 1 + its place in SLOTS
  points: number;           // not spent
  again: number; againT: number;     // second press: 1 + slot, seconds left
  againX: number; againZ: number;    // where it goes: the hammer, the copy
  flags: number;            // HF
  charms: string[];         // charm ids, repeated when stacked
  nearPlot: number;         // plot index the hero is standing at, or -1
  nearMech: number;         // mechanism index in reach, or -1
  nearLamp: boolean;        // close enough to the Lamp to improve it (and at no plot)
  pourP: number;            // 0..1 progress of the current pour at nearPlot, or at the Lamp
  kills: number; damage: number; coins: number; built: number;
  freed: number;            // jammed towers this hero has shaken free
  oil: number;              // Lamp health mended with the oil this hero fetched
  // --- motion (everything `stepHeroMotion` in sim/move.ts needs, so clients can predict) ---
  speed: number;            // max walking speed right now, after charms, webs, dust...
  dashDir: number; dashV: number;   // direction and speed of the current dash / knockback
  stillT: number;           // seconds standing still (steady aim from 0.4 s)
  rerolls: number;          // draft rerolls used this run
  step: number;             // Saga: the current stroke of her chain: 1 left, 2 right, 3 the heavy chop, 0 at rest
  over: boolean;            // in the air or a shadow: stepHeroMotion does not slide along walls
  dashD: number;            // length of this hero's dash, units
  dashN: number;            // dashes in store: 1, or 0..2 with the talent for two
  // --- companion (Glo, Grim): stands at the hero when there is none ---
  petX: number; petZ: number; petDir: number;
  petS: number;             // 0 follows, 1 attacks, 2 carries, 3 holds, 4 swallows, 5 is ridden
  petEl: number;            // code of ELEMENTS
  // --- what the player brought ---
  hand: number;             // 24 bits in the order of TOWER_IDS. Which place a tower has in the ring: the order in setup.players[slot].hand
  craft: string;            // 24 signs (PlayerSetup.craft). The player's own steps, for building and waking. Never changes in a run
  buy: number;              // bits, what the stars say about prices: 1 hammer7, 2 hammer5, 4 hammer6
  since: number;            // waves already cleared when the seat was taken, 0..255
  ready: number;            // towers left that come at level 2, 0..3
  free0: boolean;           // the free tower of star ship5 is still to come
  twice: boolean;           // star owl5 is used up
  kept: string;             // the card kept by star owl3, '' = none
  woke: string;             // kinds of tower this player has awakened in this run, ids with commas, '' = none
}

export interface Enemy {
  id: number; type: EnemyId;
  x: number; z: number; px: number; pz: number;
  dir: number; pdir: number;
  alt: number;              // height above ground: >0 flying, <0 burrowed
  hp: number; maxHp: number; shield: number; maxShield: number;
  path: number;             // index into LevelDef.paths (or airPaths when flying)
  s: number;                // arc length travelled along the path
  lane: number;             // lateral offset, units
  speed: number;            // current speed (units/s) after effects
  walk: number;             // accumulated distance, drives leg animation
  flags: number;            // EF
  scale: number;
  hitT: number;             // sim time of the last damage (for flash)
  bornT: number;
  act: EnemyAct;            // special action being performed ('' = just walking)
  actT: number;             // sim time the action started
  actD: number;             // its duration in seconds
  mark: number;             // 0..4, the element it wears (ELEMENTS)
  held: number;             // 0 none, 1 rooted, 2 lifted, 3 down, 4 lured, 5 in claws or jaws
}
/** Special actions, for animation. Each harmful one is preceded by a 'tell' event with the area it will hit. */
export type EnemyAct = '' | 'windup' /* about to charge, dive, breathe */ | 'charge' | 'spit' | 'summon' | 'eat' | 'sweep' /* tail / legs */ | 'gust' /* wings: dust storm */ | 'dim' /* darkens the lights */ | 'dive' | 'curl' | 'roar' /* phase change, and the bow a boss takes in front of its gate */ | 'steal' /* a thief fills its pockets */ | 'jam' /* a saboteur stings a tower */ | 'chew' /* at the Lamp or a barricade */ | 'pant' /* out of breath: the dragon, lying open */;

/** Why a tower stands still: gummed up by a weevil, webbed by a spider, stung by a hornet, dust in the works, knocked out of true by a heavy boss, rimed over. */
export type JamKind = '' | 'glue' | 'web' | 'sting' | 'dust' | 'knock' | 'rime';
export interface Tower {
  id: number; plot: number; type: TowerId;
  level: TowerLevel; branch: Branch;
  x: number; z: number;
  hp: number; maxHp: number;     // only `pins` really takes damage; others stay full
  aim: number; pitch: number;    // turret direction
  targetId: number;
  shotT: number;                 // sim time of last shot/pulse
  period: number;                // seconds between shots/pulses
  ramp: number;                  // 0..1 (lens heat, leyden charge...)
  disabledT: number;             // >0 while out of action
  jam: JamKind;                  // what holds it, '' when it works
  boost: number;                 // attack speed multiplier currently received from music boxes etc.
  range: number;
  builtT: number;                // sim time of build or last upgrade
  invested: number;              // coins spent, for refund
  kills: number; damage: number;
  beams: number[];               // enemy ids currently hit by beam(s) (lens)
  by: number;                    // -1..3, slot of whoever ordered it; an awakening: who woke it
  craft: number;                 // that player's steps in it when it was ordered: 0..5, or 12 13 14 = steps 2 3 4 with the second way
  mode: number;                  // 0 first, 1 strongest, 2 flyers; pylon: 0..3 = fire frost storm wild
  act: number;                   // 0..1 how near the great moment is, only at level 5
  lent: number;                  // 0..4, the element a pylon gives it
}

export type ProjectileKind =
  | 'arrow' | 'bolt' | 'firearrow' | 'needle' | 'pin' | 'longshot' | 'button' | 'bead' | 'iron' | 'mothball' | 'web' | 'spit' | 'rainarrow' | 'spark'
  /** Rune: a drop of ink that finds its own way */ | 'ink' /** Saga: a splinter of porcelain, flies straight: the extra shots that charms give her */ | 'shard'
  /* Wardens */ | 'hammer' | 'knife' | 'anchor' | 'hook' | 'raven' | 'rootarrow' | 'wave'
  /* towers and reactions */ | 'falcon' | 'soul' | 'pixie' | 'rocket' | 'star' | 'nugget' | 'seed'
  /* blessings */ | 'thorn' | 'starling';
export interface Projectile {
  id: number; kind: ProjectileKind;
  x: number; y: number; z: number; px: number; py: number; pz: number;   // y is absolute world height
  vx: number; vy: number; vz: number;
  owner: number;            // hero slot, or 100+tower id, or -1 enemy
  crit: boolean;
}
/** oil: a drop of lamp oil, mends the Lamp by `value` when a hero fetches it. silver: coins on the side (World.extra), paid and drawn to a Warden like a coin */
export type PickupKind = 'coin' | 'bigcoin' | 'oil' | 'spark' | 'silver';
export interface Pickup { id: number; kind: PickupKind; x: number; z: number; px: number; pz: number; value: number; bornT: number; to: number /* hero slot it flies to, -1 idle */ }
export type SoldierKind = 'tin' | 'nutcracker' | 'drummer' | 'guard' | 'stag' /* spectral hunt */ | 'copy' /* Ravn */ | 'icewolf' /* Ylva */ | 'ghost' | 'rider' /* Knights' Hall */;
export interface Soldier { id: number; kind: SoldierKind; owner: number; x: number; z: number; px: number; pz: number; dir: number; pdir: number; hp: number; maxHp: number; shotT: number; moving: number; ttl: number }
export type ZoneKind = 'fire' | 'smoke' | 'drowsy' | 'frost' | 'spore' /* mends pests, wears down soldiers */ | 'web' /* silk over the road: soldiers caught in it cannot strike */ | 'rainarrows' | 'static' | 'sticky' | 'dust' /* towers in it work at half speed */ | 'mech'
  /** Rune, Full Stop: draws pests to its middle until it closes */ | 'blot' /** Rune: ink that stays on the road, slows and stains */ | 'ink'
  /** Saga, Gold Seam: a line in the air, x, z = its middle, r = half its length, dir = its direction. Lasts longer as Gold Wire, and cuts whoever crosses it */ | 'seam'
  /* Wardens */ | 'thicket' | 'inkline' | 'wisp' | 'rod' | 'signal' | 'blackout' | 'winter' | 'ice' | 'thunder' | 'hammer'
  /* towers */ | 'drake' | 'rune' | 'flamewall' | 'ball' | 'twister' | 'mist' | 'starfall';
/** Lingering ground effect. Whoever makes one goes through World.addZone, which fills in the neutral values. */
export interface Zone { id: number; kind: ZoneKind; x: number; z: number; r: number; t: number; dur: number; owner: number; /** of a line or band; 0 for a disc */ dir: number;
  /** whole length of a line or band, along dir (seam keeps r = half its length) */ len: number;
  /** the moving ones: road (-1 none) and units a second along it, minus = against the traffic */ path: number; v: number;
  /** rune: 0 common, 1 great; rod: id of its partner */ p: number }
/** Runtime state of a diorama mechanism. */
export interface Mech { id: string; /** a periodic one that is ready and only waits for company in its area */ waiting?: boolean; cd: number; cdMax: number; warnT: number /* >0: telegraphing, seconds left */; activeT: number /* >0 while acting */; uses: number }

/** Pouring state of a plot (index = LevelDef.plots). `want` is what coins poured here will become. */
export interface PlotState { want: TowerId | ''; branch: Branch; /** true when `want` upgrades the standing tower */ up: boolean; poured: number; cost: number;
  /** -1..3: whose order it is, and so for whom this price is. select, build and upgrade set it; pouring sets it only while it is -1. Back to -1 when the work is finished, given up, or its owner leaves */ by: number }

/** The Lamp as something to improve. Stand at it (`Hero.nearLamp`) and pour, or send `{ t: 'lamp' }`. Names, words and numbers of the steps: content/lamp.ts. */
export interface LampState { level: number /* 0..3 */; poured: number; cost: number /* of the next step, 0 = finished */; r: number /* reach of the light that dazzles and burns, 0 = plain light */; spare: boolean /* step 3: it will flare up once instead of going out */; /** Not Yet (Naal) has happened: once an island */ yet?: boolean; /** star flame6: what mending it costs right now, missing = nobody can */ mend?: number; /** in good health when this wave began, and no boss in it: the Lamp comes down to an ember instead of going out */ holds?: boolean; /** has been down to an ember since this moment (state.time), 0 = has not come to that */ ember?: number }
/** One per road, then one per air route: gates[def.paths.length + i]. What is about to come out of it. */
export interface Gate { next: EnemyId | ''; eta: number /* seconds until it steps into the light, -1 = nothing more this wave */; left: number /* still to come out of here this wave */; boss: boolean }

export interface Draft { round: number; options: string[][] /* per hero slot: charm ids */; picked: (string | null)[]; t: number /* seconds left, -1 = takes all the time you need (alone) */; price: number[] /* per slot: gold for a reroll, 0 = free, -1 = none left */; /** per slot: cards still to take after this one (star owl5) */ more: number[]; /** it came out of a chest */ chest: boolean }

export type Phase = 'build' | 'wave' | 'victory' | 'defeat';
export interface GameState {
  tick: number; time: number;
  levelId: LevelId; mode: GameMode; difficulty: Difficulty; seed: number; mutators: string[];
  phase: Phase;
  wave: number;             // 1-based number of the current wave, or of the next one while building
  waves: number;            // total (Infinity is encoded as 9999 in endless)
  buildT: number;           // seconds left of build phase; -1 = waits for a player
  ready: boolean[];         // per hero slot, wants to start the wave
  day: number;              // 0..1 continuous time of day for the atmosphere (sim eases it with wave progress)
  gold: number; goldEarned: number;
  lampHp: number; lampMaxHp: number; lampHitT: number;
  lampShield: number;       // temporary extra health (Patchwork)
  lamp: LampState;
  gates: Gate[];
  dim: number;              // 0..1 how much the Hawkmoth is darkening the lights
  plots: PlotState[];       // what is being poured into each plot
  prices: { build: number; upgrade: number; sell: number; lamp: number; /** on the bonus for calling a wave early */ early?: number };   // multipliers on list prices / refund share (see content/towers.ts and lamp.ts helpers)
  heroes: Hero[]; enemies: Enemy[]; towers: Tower[]; projectiles: Projectile[]; pickups: Pickup[]; soldiers: Soldier[]; zones: Zone[]; mechs: Mech[];
  draft: Draft | null;
  waveLeft: number;         // enemies left to spawn + alive in this wave
  waveSize: number;
  canCall: boolean;         // everything is out of the gates and few are left: `ready` calls the next wave on top of them
  bossId: number;           // enemy id of a living boss, or 0
  nextWave: { enemy: EnemyId; count: number; path: number }[];   // preview for UI
  speed: number;            // 1 or 2 (host-controlled fast forward), 0 = paused
  stars: number;            // filled in on victory
  xp: number; level: number /* 1..12 */; xpLost: number;   // what the team has learned in this run, and what slipped past it
  nextTheme: WaveTheme;     // what the next wave is about: the wave card, the strip
  score: number;
  unlocked: TowerId[];      // the union of all hands. Only tools and old tests read it: a player's own right to build is Hero.hand
  stats: RunStats;
}

export interface RunStats {
  kills: number; leaked: number; built: number; time: number;
  byType: Partial<Record<EnemyId, number>>;   // kills per pest, for the specimen drawer
  perfect: number;          // waves without a scratch on the Lamp
  lampDmg: number;          // total damage the Lamp took
  lampBy: Partial<Record<EnemyId, number>>;   // … and who did it, for the report
  bosses: number; elites: number; sold: number; early: number /* waves called early */; mechs: number /* mechanism uses by heroes */; spent: number;
  stolen: number /* coins that got away with a thief */; freed: number /* towers shaken free */; oil: number /* Lamp health mended with oil */;
  reactions: number; reactKinds: number /* bit k = reaction k seen */; react: number[] /* six counts: steam blast wildfire shatter iceroots seeds */; reactDmg: number;
  kegs: number /* felled by a sapper's bang */; chests: number;
}

/** Continuous input, sent every tick. mx/mz in world space, magnitude 0..1. Missing optional fields mean 0: then everything is as if nobody had a hand, to the letter. */
export interface MoveInput { mx: number; mz: number; pour: boolean; focus: number /* enemy id to prioritise or 0 */;
  /** where the hand points: radians, 1024 steps */ aim?: number;
  /** how far away that is: units, eighths, 0..31.875 */ dist?: number;
  /** what the weapon does. 0 its own target (bots, silent guests), 1 rests, 2 fires along aim, 3 its own target with a glance along aim */ atk?: 0 | 1 | 2 | 3;
  /** the ability being held and aimed: 0 none, 1 a, 2 b, 3 c, 4 r */ hold?: 0 | 1 | 2 | 3 | 4;
}

export type Command =
  | { t: 'select'; plot: number; tower: TowerId; branch?: Branch }   // choose what to build at plot (or the branch to upgrade to); coins pour while MoveInput.pour
  | { t: 'build'; plot: number; tower: TowerId }       // instant build if affordable
  | { t: 'upgrade'; plot: number; branch?: Branch }
  | { t: 'sell'; plot: number }
  | { t: 'lamp'; /** star flame6: coins for its health instead (LampState.mend is the price) */ mend?: true }   // instant next step of the Lamp if affordable and a hero stands at it
  | { t: 'dash' }
  /** Runs in the tick of its input, like dash. x, z: the point of the hand, and only for shape `path` the landing that was drawn; none = choose for me. id: monster or tower, -1 - slot = a friend */
  | { t: 'cast'; slot: AbilitySlot; x?: number; z?: number; id?: number }
  | { t: 'rank'; slot: AbilitySlot; form?: 1 | 2 }     // spend a point; form only for the third rank
  | { t: 'unrank' }                                    // star crown4: all points back, once per calm
  | { t: 'mode'; plot: number; mode: number }          // what this tower aims at, 0..3
  | { t: 'keep'; id: string } | { t: 'twice' } | { t: 'pass' /* coins instead of a card */ }   // stars owl3, owl5, owl6, while cards are on the table
  | { t: 'mech'; index: number }
  | { t: 'ready'; on: boolean }
  | { t: 'charm'; id: string }
  | { t: 'reroll' }
  | { t: 'ping'; x: number; z: number; kind: number }
  | { t: 'speed'; v: number }
  | { t: 'cheat'; what: string; v?: number };          // dev only

export type BurstKind = 'seam' | 'shards' | 'splash' | 'blot' | 'sign' | 'liftoff' | 'landing' | 'flare' | 'overload' | 'burp' | 'icebreak' | 'star';
/** What a blow was, for sounds and sparks. thorn: Saga's strokes, seam and shards. blade: everything of Rune's. */
export type HitSrc = 'arrow' | 'bolt' | 'fire' | 'needle' | 'blast' | 'frost' | 'beam' | 'spark' | 'smoke' | 'melee' | 'mech' | 'thorn' | 'blade' | 'ink'
  | 'hammer' | 'knife' | 'bite' | 'spear' | 'shadow' | 'react' | 'curse' | 'keg';
/** What a tower did beside shooting. port: a monster goes from x, z to x2, z2. */
export type TowerFx = 'gust' | 'quake' | 'mend' | 'soul' | 'port' | 'ley' | 'toad';
export type SimEvent =
  | { e: 'spawn'; id: number; type: EnemyId; x: number; z: number }
  | { e: 'hit'; id: number; x: number; y: number; z: number; dmg: number; crit: boolean; src: HitSrc; /** 1 = caught by a raised door, missing = 0 */ g?: number }
  | { e: 'die'; id: number; type: EnemyId; x: number; y: number; z: number; dir: number; scale: number; by: number }
  | { e: 'split'; x: number; z: number }
  | { e: 'shieldbreak'; id: number; x: number; z: number }
  | { e: 'shot'; owner: number; kind: ProjectileKind; x: number; y: number; z: number; dir: number }
  | { e: 'impact'; kind: ProjectileKind; x: number; y: number; z: number; r: number }
  | { e: 'chain'; pts: [number, number, number][]; tower: number }                 // lightning polyline, world space
  | { e: 'pulse'; tower: number; type: TowerId; x: number; z: number; r: number }
  | { e: 'build'; plot: number; tower: TowerId; by: number }
  | { e: 'upgrade'; plot: number; tower: TowerId; level: number; branch: Branch; by: number }
  | { e: 'sell'; plot: number; gold: number; by: number }
  | { e: 'broke'; plot: number }                                                       // barricade destroyed
  | { e: 'jam'; tower: number; dur: number; kind: JamKind }
  | { e: 'free'; tower: number; by: number }                                           // works again; by = hero who shook it loose, -1 = by itself
  | { e: 'pour'; plot: number; by: number }                                            // one coin poured (visual)
  | { e: 'coin'; x: number; z: number; value: number }                                 // dropped
  | { e: 'pickup'; kind: PickupKind; x: number; z: number; value: number; by: number }
  | { e: 'income'; tower: number; value: number }
  | { e: 'lamp'; dmg: number; x: number; z: number }
  | { e: 'lampup'; level: number; by: number }
  | { e: 'ember'; x: number; z: number }                                               // out of health in a wave that should not have been the end (LampState.holds): until the wave is over it glows, and whatever bites it burns up
  | { e: 'jaws'; id: number; type: EnemyId; x: number; z: number; dur: number }         // a boss has reached the Lamp and will take a large bite of it in so many seconds, then turn back for another round
  | { e: 'flare'; x: number; z: number; r: number }                                    // the spare flame: instead of going out the Lamp blazes up once
  | { e: 'wave'; wave: number; boss: EnemyId | null }
  | { e: 'waveclear'; wave: number; bonus: number; perfect: boolean }
  | { e: 'boss'; id: number; type: EnemyId }                                           // it has stepped out of the gate
  /** A gate (index as in GameState.gates) opens in `dur` seconds, for `n` of `type` and whatever comes along. At the start of a wave and after every longer pause. */
  | { e: 'gate'; gate: number; type: EnemyId; n: number; dur: number }
  /** A boss is behind this gate; in `dur` seconds it is through the opening at (x,z), stops for a bow (act 'roar') and then walks on. */
  | { e: 'entrance'; id: number; type: EnemyId; gate: number; x: number; z: number; dir: number; dur: number }
  | { e: 'act'; id: number; act: EnemyAct; x: number; z: number; dur: number }          // special action starts
  /** Telegraph on the ground: the area will hurt after `dur` seconds. r = radius; when `len` > 0 it is a lane from (x,z) toward `dir`, r wide each side.
   *  Heroes are never in danger; `towers` lists the ids of the towers that will be out of action if nothing stops it. */
  | { e: 'tell'; id: number; x: number; z: number; r: number; dir: number; len: number; dur: number; towers: number[]; /** the strip follows that road from s on, len long */ road?: number; s?: number }
  | { e: 'steal'; id: number; x: number; z: number; value: number }                    // a pest pockets coins; felling it gives them back
  | { e: 'escaped'; id: number; x: number; z: number; value: number }                  // a thief reached a gate with them
  | { e: 'heal'; what: 'lamp' | 'enemy' | 'tower'; id: number; x: number; z: number; value: number }
  | { e: 'charmfx'; by: number; id: string; x: number; z: number; r: number }          // a charm did something visible
  | { e: 'phase'; phase: Phase }
  | { e: 'dash'; by: number; x: number; z: number; dir: number }
  /** An ability goes off. x, z the hero, tx, tz the landing. again = the second press. Cut-in only for slot r, not again. */
  | { e: 'cast'; by: number; hero: HeroId; slot: AbilitySlot; rank: number; form: Form; x: number; z: number; tx: number; tz: number; dir: number; again: boolean }
  /** Two elements met on monster id. k = which of the six (RunStats.react), n = monsters hurt beside it. */
  | { e: 'react'; k: number; id: number; x: number; y: number; z: number; by: number; n: number }
  /** An awakened tower winds up; the blow lands t seconds later. */
  | { e: 'wake'; id: number; t: number; x: number; z: number; x2: number; z2: number; r: number }
  | { e: 'tower'; k: TowerFx; id: number; x: number; z: number; x2: number; z2: number; r: number }
  | { e: 'levelup'; level: number }
  | { e: 'boon'; why: 1 | 2 | 3 }                                                      // well done: 1 a crowned one felled, 2 a wave without a scratch, 3 rung in early
  | { e: 'rank'; by: number; slot: AbilitySlot; rank: number; form: Form }
  | { e: 'chest'; x: number; z: number } | { e: 'chestopen'; x: number; z: number }
  | { e: 'lampmend'; by: number }                                                      // star flame6: three steps done, it mends by itself
  | { e: 'bang'; x: number; z: number; r: number; by: number; ok: boolean }             // a sapper's keg; ok false = damp
  /** Saga's stroke begins (nothing flies). step 1 = left sweep, 2 = right sweep back, 3 = overhead chop; arc = half angle; dur = seconds to the next one; up = she leaps at a flyer. Damage follows after SWING_HIT[step] seconds. */
  | { e: 'swing'; by: number; step: number; x: number; z: number; dir: number; reach: number; arc: number; dur: number; up: boolean }
  /** Something of Saga's or Rune's goes off: her seam (r = half its length, along dir), her being whole again, an inked pest that fell, the blot closing, a sign landing. */
  | { e: 'burst'; kind: BurstKind; x: number; z: number; r: number; dir: number; by: number }
  /** Rune, The Last Chapter: sign number n is written over (x,z) and lands in `dur` seconds. */
  | { e: 'sign'; by: number; n: number; x: number; z: number; r: number; dur: number; last: boolean }
  | { e: 'mechwarn'; index: number; dur: number }
  | { e: 'mech'; index: number; by: number }
  | { e: 'draft'; round: number }
  | { e: 'charm'; by: number; id: string }
  | { e: 'ping'; by: number; x: number; z: number; kind: number }
  | { e: 'denied'; by: number; why: 'gold' | 'cooldown' | 'locked' | 'target' /* nobody there to take it */ | 'hand' /* a tower that is not in yours */ };

export interface PlayerSetup { playerId: string; name: string; hero: HeroId; color: number; perks: string[] /* lit stars */;
  /** up to 9, in the order of the ring. Empty = everything that is built (sim/setup.ts handOf) */ hand: TowerId[];
  /** 24 signs in the order of TOWER_IDS, /^[0-5cdew]{24}$/: 0-5 steps, c d e = 2 3 4 steps with the second way, w = none, but the first awakening is free */ craft: string;
  /** at most 5 */ talents: string[];
  outfit: 0 | 1 | 2; mastery: number /* 1..20, for the seat */ }
export interface RunSetup { levelId: LevelId; mode: GameMode; difficulty: Difficulty; seed: number; mutators: string[]; players: PlayerSetup[]; /** for tests and bots only: the hand of everybody who brought none */ unlockedTowers?: TowerId[]; /** the first wave waits until it is called: somebody's very first run */ patient?: boolean }
