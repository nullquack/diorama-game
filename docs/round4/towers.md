# TOWERS, ELEMENTS AND THE HAND OF EIGHT

Design for round four, Guard the Hearth. Builds on `docs/ROUND4.md`. Heroes' attacks are in `heroes.md`, who is weak to what in `monsters.md`, learning, mastery and blessings in `growth.md`, the Hearth and the plots' look in `world.md`, buttons in `controls.md`. Where a number here meets one of theirs, the one who owns the table wins. What a tower **does**, costs in coins and looks like is decided here.

## 0. How to read this

- **u** = one unit of ground, "step" (skritt) in player texts. Seconds are sim seconds, 30 steps each.
- Stat rows use today's field names of `TowerStats` (`src/content/towers.ts`). New fields are in section 9.1.
- `1 · 2 · 3 · a · b` are the levels and the two branches. **The ten old towers keep their numbers**, also where a price looks odd, except four places that lay outside the band of 10.3: Frost Spire level 1 and branch a, Witch's Cauldron a, Thunder Spire b. Otherwise only bodies, names, sounds, the Awakening and the mastery are new.
- **Worth** = what today's tool measures: `node tools/balance.mjs --pick +id1,+id3,+id4a` (strength in percent for one more tower on a half built board, and per 100 coins). I built the fourteen new ones, the marks and all the great acts as a rough copy outside the project and measured them there. Numbers marked **(m)** were measured, **(r)** are reckoned from it. Bands of the old ones in the same tool: level 1: 12 to 20 per 100 coins, level 3: 8 to 15, a branch: 8 to 11. Crowd holders lie higher, support lower because that tool cannot see everything they do. Seeds were few (spread ±10 %), so: build, then run the list in section 10.
- "Large" = `cost >= 8` in `ENEMIES`, or Crowned. "Small" = `cost <= 2.6`.
- Texts are in tables EN / NO. `{n}` and its like are filled from the stats. No exclamation marks.

---

## 1. Elements and reactions

### 1.1 The four

| code | id | EN | NO | colour (mid, tip) | sign (`SIGIL`) | towers | heroes |
|---|---|---|---|---|---|---|---|
| 1 | `fire` | Fire | Ild | `#ff5422` `#ffdc7a` | `flame` | brazier, roost, mortar | flint, embla |
| 2 | `frost` | Frost | Frost | `#46c0ff` `#eafeff` | `flake` | globe, orrery, portal b | ylva |
| 3 | `storm` | Storm | Torden | `#8a7cff` `#f0eeff` | `bolt` | leyden, wind, runes | tora |
| 4 | `wild` | Wild | Villskap | `#6fe05a` `#f4ffc0` | `leaf` (new, one leaf with a rib) | pins, lavender, pixie, hex | linnea's abilities |

No mark: watch, thimble, toybox, titan, portal (stone and steel) · lens, moonwell, souls, musicbox, moneybox, pylon (light). `falcon` has none either. Six of the eight a player brings may well have no element; that is what the Ley Pylon, Tora's Temper and Embla are for.

Type: `ElementId = 'fire' | 'frost' | 'storm' | 'wild'`, `ELEMENT_CODE` 1 to 4, 0 = none. `TowerDef.element: ElementId | ''`, `TowerLevel.element?` overrides it (only `portal.b`).

**The colour of the light in a tower is the colour of its element.** Fire towers burn in `LIGHT.ember`, frost in `LIGHT.frost`, storm in `LIGHT.storm`, wild in `LIGHT.wild`. Those without have `amber`, `aether` or `rose`. So a board can be read from above. One exception: the Wind Shrine blows in `aether`, with storm gems in its base.

### 1.2 What leaves a mark

One new file, `src/sim/elements.ts`. One function, `mark(w, m, el, by, great)`, called first in `World.damage()` (before armour), unless the damage is one of these:

| does not mark | why |
|---|---|
| burning, poison and other after-effects that tick on a monster | otherwise one fire arrow would mark for ever |
| damage from a reaction | no chains without end |
| mechanisms of the island, the Hearth, shared damage (`shared`), a sapper's bang | nobody's element |
| hits on those inside a gate, fresh, burrowed | as for damage today |

Everything else marks with the element of whoever dealt it: shots, chains, beams, rings, soldiers' blows, thorns, and **zones** (each of their ticks): a burning strip, smoke, a static field. `World.el` (number, −1 = look up from `by`, 0 = none, 1 to 4 = this one) is set by the caller only where it differs, and set back after. (In the code it travels as `World.deal = { el, great }`, which shots, zones and `after()` remember by themselves: `contracts.md` B2. `World.el` below means `deal.el`, `greatLeft` means `deal.great.left`.)

Heroes: basic attacks as in `heroes.md` 1.1, abilities by `AbilityDef.element` (a form may change it: `FormDef.element`). `great = true` for every hit of an ability (a b c r) and of a tower's Awakening.

### 1.3 The rules, exactly

```ts
export const MARK = { dur: 4, weak: 1.5, tough: 0.5 } as const;                 // × mut.markT
export const REACT = { lock: 6, bossLock: 4, own: 2.5, great: 12, large: 2, boss: 3, pow: 0.85 } as const;

mark(w, m, el, by, great = false):
  if (!el || m.dead || w.safe(m)) return
  if (m.reactT > t) return                                            // has just reacted: nothing sticks
  if (m.markT <= t || m.mark === el) { m.mark = el; m.markT = t + MARK.dur * (m.d.weak === el ? 1.5 : m.d.tough === el ? .5 : 1); m.markBy = by; return }
  // a different element on a marked monster
  if (great ? w.greatLeft-- <= 0 : owner(by).reactT > t) return       // not now: the old mark stays as it is
  if (!great) owner(by).reactT = t + REACT.own * (1 - owner(by).quick)  // quick: from a Ley Pylon, else 0
  const k = pair(m.mark, el); m.last = el; m.mark = 0; m.reactT = t + (m.boss ? REACT.bossLock : REACT.lock)
  react(w, m, k, by)
```

In words, and this is all a player has to know:
1. A hit with an element leaves a mark for 4 seconds. The same element renews it.
2. Another element on top: a reaction. The mark is used up, and that monster takes no new mark for 6 seconds (bosses 4).
3. One tower, and one Warden's ordinary attack, can set off **one reaction every 2.5 seconds**. Abilities and great acts are not held by that clock; they can set off at most 12 each.

Rule 3 is what keeps it inside the frame: without it a Frost Spire beside a Flame Gate did half the work of the whole board (measured). It also keeps the picture readable and the line quiet.

Who reacts first when many are hit in the same tick: in the order they are hit, and every area hit sorts by health left, highest first, when its owner's clock is open. So the clock is never spent on a dustling if a golem stands beside it.

### 1.4 The six

`S = max(1, hpMul ^ 0.85)`, the same scale as the islands' mechanisms. `K` = 1, ×2 on large ones, ×3 on bosses (only on the direct damage to that monster).

| pair | id, number | EN / NO | the one who reacts | others | status | bosses |
|---|---|---|---|---|---|---|
| fire + frost | `steam` 0 | Steam burst / Dampsmell | **20 · S · K**, ignores armour | | | in full |
| fire + storm | `blast` 1 | Blast / Smell | 6 · S · K | the same to everyone within **2.6**, also in the air, ap 6, knock .5 | | in full, no knock |
| fire + wild | `wildfire` 2 | Wildfire / Løpeild | 6 · S · K over 3 s | the 3 nearest within **4.0** get the same | burning; those who were not marked get a fire mark | in full |
| frost + storm | `shatter` 3 | Shatter / Splintring | **14 · S · K** | | stun .5 s · armour −70 % for 5 s | no stun, armour −40 % |
| frost + wild | `iceroots` 4 | Ice roots / Isrøtter | 7 · S · K | | held 1.4 s (`root()` in heroes.md 2.2), not again for 8 s. Flyers hang still in the air | not held: 65 % speed for 1.5 s |
| storm + wild | `seeds` 5 | Spark seeds / Gnistfrø | | **3 seeds**, 7 · S · K each, to the 3 nearest within **6.0**; they fly .35 s and do not miss. Fewer than 3 others: what is left over goes into the one who reacted, one at most | seeds leave no mark | in full |

Every reaction is **one** burst for the whole of its damage (`src: 'react'`, new `HitSrc`), so numbers on the screen stay few. None of it is changed by weak and tough, day, night, or the tower's own bonuses. `REACTIONS` is one table `{ hit, near, r, n, hold, crack, crackFor }` and every number in it goes through `w.team.react` (below).

S and the largest numbers, so that one can check (Proper, alone):

| wave | 2 | 4 | 6 | 8 | 10 | 12 | 14 |
|---|---|---|---|---|---|---|---|
| S, first island | 1.5 | 2.2 | 3.3 | 4.6 | 6.2 | | |
| S, middle islands | 1.8 | 2.6 | 3.6 | 4.8 | 6.3 | 8.0 | |
| S, last island | 2.5 | 3.3 | 4.4 | 5.7 | 7.3 | 9.2 | 11.2 |
| Steam burst, middle | 36 | 52 | 72 | 96 | 126 | 160 | |
| that is, of a Goblin's health | 72 % | 64 % | 59 % | 55 % | 53 % | 50 % | |

**What it came to (m)**, share of all tower damage, no hero: two elements on a board of six at level 2 to 3: 9 to 25 % on crowds, 4 to 19 % on a boss · three elements: 22 to 28 % · a board of nothing but elements at level 2: 40 % (it has little else) · three grown boards with branches: **11 to 25 %**. In strength: one good pair is worth +5 to +12 %, a third element about +6 more. With a hero and the unmarked half of a normal hand beside it this lands on the 10 to 20 % we want. If a fit shows more than 22 % for the good bot over whole runs, lower `own` no further than to 3.0 first, then the factors.

**Hooks that `growth.md` needs**, all in `react()` and nowhere else:

| card, star, rule | what it changes here |
|---|---|
| `thermal` | steam: half the damage to everyone else within 2.5 (`r`, `mul`) |
| `fuse` | blast: `r` × 1.3, damage × 1.35 |
| `tinderwood` | wildfire: 3 + 3 bodies, 3 s → 4.5 s at the same damage per second |
| `glassheart` | ×1.18 from everything while `crackT > t`, in `damage()` beside brittle |
| `deeproots` | hold +1 s, and the nearest within 2.5 is held too (that one does not count as having reacted) |
| `perfume` | 3 + 2 seeds, and they set the wild mark |
| `chainreaction` | `m.last` goes on the two nearest within 3 that can take a mark; a reaction that follows from it comes .15 s later, three links at most, outside the clock of rule 3 |
| `alchemy` | a coin per reaction, 14 a wave |
| `bow5` | `m.ripe`: the next reaction on it × 1.25, and its mark is renewed |
| `knowenemy` | weak 1.3 → 1.5, bosses 1.2 → 1.4 |
| `chargedair` | `mut.react` 2 on all damage, `mut.markT` 2 |
| Saga's third stroke | `spend(m)`: takes the mark away without a reaction and without the pause |
| Rune's splash, Naal's seam, Ravn's copy, Tora's Temper | call `mark()` as anybody, with the element given |

`teamElements(s)` lives in `content/growth.ts` and asks `elementOf(tower)` from here.

### 1.5 Weak and tough

`monsters.md` 2 owns who. The size, decided here and equal to what that file proposed: damage carrying the element is multiplied **after** armour by **1.3** (weak) or **.7** (tough), bosses **1.2** and **.8**. Marks last ×1.5 or ×.5. Reactions ignore both: a slime that is too wet to burn can still be blown up, and it is a good feeling. Hook: `elementMul(m, el)` in `elements.ts`, used in `damage()` right after the armour line. Zones and after-effects (burning is fire, poison is wild) count for weak and tough even though they do not mark: `World.el` tells.

### 1.6 Who gets the credit

- Damage: whoever set it off (`by`), tower or Warden, counted in their `damage` like any hit. Coins and kills the same.
- `stats.reactions` (how many), `stats.reactKinds` (six bits, order of the table), `stats.react: number[6]`, `stats.reactDmg`. Felled by a reaction: `Tower.kills` or the Warden's `kills`, as by any hit.
- Report, one line in the run's page, only if at least 10: `Two elements met {n} times. Most often: {kind}.` / `To elementer møttes {n} ganger. Oftest: {kind}.` and, when they did more than 12 % of the damage: `That was {p} % of all the damage.` / `Det var {p} % av all skaden.`

### 1.7 How it looks

- **The mark**: one small sign above the monster, left of its health bar if it has one. A new kind in the `Marks` layer (`src/view/pests/overlay.ts`), `MK.mark = 11` (controls.md has 10): a round plate, ink edge, .30 u wide (boss .55), filled with the colour, the sign in the tip colour. Never by colour alone: the sign's shape carries it. It pops in over .1 s. In its last second it blinks twice. Same draw call as all other marks. With more than 60 marked on the screen: only large ones, bosses, those within 9 u of the own Warden and every third of the rest.
- On the body itself, cheap and seen from afar, `Enemy.mark` also sets a thin rim in the colour (`uRim` in `src/view/pests/shader.ts`, strength .25). Nothing else. No particles per marked monster.
- **The reaction**: a burst of its own shape, each within .5 s and made of recipes we have:

| id | picture (`src/view/fx/recipes.ts`: `react(kind, x, y, z, r)`) |
|---|---|
| steam | `steam` ×7 straight up, `c.flash` white .9, short `D.BURST` in pale blue |
| blast | `c.flash` orange-violet r 2.6, `D.BURST` r 2.6, `zap` ×3, `ember` ×6 |
| wildfire | three `RB.STREAK` of fire from body to body, curved, .25 s, `flame` on each |
| shatter | `T.ice` slivers ×8, `D.CRACK` 1.0, one hard white star (`glint` 1.2) |
| iceroots | `D.FROST` 1.0 with six curved spikes of ice (solids, `T.ice`, 1.4 s) that close like fingers |
| seeds | three green-violet `spark` with a thin trail, arc 1.2 high, `zap` ×1 where they land |

- **The word**: `Steam burst`, `Blast` … in small ink type with an edge in the two colours, over the monster, .6 s, rising .5 u. At most **one word each .4 s and three at a time** on the whole screen, nearest to the own Warden first. What is set off by the own hand always gets its word. Setting `settings.words` off: none.

### 1.8 How it sounds

One sound each, .15 to .4 s, `LIMIT` `[.09, 2]`, and together (`bus 'react'`) at most 3 at once:
`react_steam` a lid that lifts, hiss up a fifth · `react_blast` short low thump with a crackle in front · `react_fire` three quick puffs, left to right · `react_shatter` glass and a dry crack · `react_roots` creak of ice, downwards · `react_seeds` three plucked notes, rising.

### 1.9 Over the net

- `Enemy.mark`: 3 bits in the changing part. 150 monsters: worst 56 bytes a full picture, about 25 B/s in a hard wave.
- `reactT`, `markT`, `markBy`, `crackT` stay with the host. At a change of host they are lost: four seconds of marks, nobody notices.
- Cosmetic event `{ e: 'react', k: 0..5, id, x, y, z, by, n }` packed: code 12, 9 bytes. At most 6 a second from towers on a large board; an ability adds up to 12 at once: 110 bytes.
- Nothing is predicted. A guest sees its own arrow hit at once and the word one trip later; that is soon enough.

### 1.10 How it is taught

Never a page of text. Slips, each once (`seen` keys). **When and in what order they may come is decided in one place, `controls.md` 15.3**: `mark1` and `react1` wait for the second island.

| key | when | EN | NO |
|---|---|---|---|
| `mark1` | first mark ever, in a wave | Its mark stays for a few seconds. Hit it with something else. | Merket sitter i noen sekunder. Treff med noe annet oppå. |
| `react1` | first reaction | {kind}. {a} and {b} do that when they meet. | {kind}. Det er det som skjer når {a} og {b} møtes. |
| `react6` | all six kinds seen over all runs | That was the last of the six. Now it is a matter of taste. | Det var den siste av de seks. Nå er det en smakssak. |
| `mono1` | third island, two or more towers with the same element and no other in the hand | They all speak the same language. A second element would give them something to talk about. | Alle snakker samme språk. Et element til ville gitt dem noe å snakke om. |

In the ring and on the hand page every element tower shows its sign. On the hand page a small wheel of four signs lights up as they are brought, with lines between those that react; touch a line: name and one sentence.

| id | EN | NO |
|---|---|---|
| steam | One hard burst on the one that was hit. Straight through armour. | Ett hardt smell på den som ble truffet. Tvers gjennom panser. |
| blast | Blows up, and takes the neighbours along. | Går i lufta og tar med seg naboene. |
| wildfire | The fire jumps to three more. | Ilden hopper over på tre til. |
| shatter | Stops for a moment. The armour is broken for five seconds. | Stopper et øyeblikk. Panseret er knust i fem sekunder. |
| iceroots | Held fast by ice from below. Large bosses only get slow feet. | Holdes fast av is nedenfra. Store sjefer blir bare trege til beins. |
| seeds | Three seeds fly to the next ones and strike. | Tre frø flyr videre til de neste og slår ned. |

---

## 2. What is common to all towers

### 2.1 The five levels

Level 1, 2, 3, then branch **a** or **b** (level 4), then the **Awakening** (level 5, branch kept). Sale, refund, damage bonus from height, jams, company prices, "a lot of the same costs more": as today. `Tower.level` becomes `1 | 2 | 3 | 4 | 5`, 3 bits as before. Every place that says 4 as the roof (`sim.ts:106, 119, 139`, `bot.ts:132`, `variantOf` in the view, `compact.ts`) uses `TOP_LEVEL = 5` or `BRANCH_LEVEL = 4`.

### 2.2 The Awakening

1. **One per player** (two with the star `hammer6`), standing or under way. Who may order it: whoever stands there, if their **own** sign for this kind in `Hero.craft` is anything but `0` (`mayWake`, `growth.md` 6.5). It then counts as theirs: `Tower.by` becomes their slot. Anyone may pour. If the owner leaves the game, the tower stays awake, `by` becomes −1, and it takes up nobody's place.
2. Refused? The ring says why: `You already have one awake: {tower}.` / `Du har allerede ett som er våkent: {tower}.` · `It is asleep. You can learn to wake it in the Armoury.` / `Det sover. Å vekke det lærer du i Våpenkammeret.`
3. The **Ballista** can be awakened by everybody from the first run. **Every other tower you have may be awakened for the first time without having learned it**: the permission is free, the coins are as usual (sign `w`, `growth.md` 6.5). It is used up when a run in which you awakened that kind is over. The first time such a tower reaches a branch, the ring says `It wants to show you something.` / `Det har noe å vise deg.` (`wake.taste`). On the first island only the Ballista; the others from the second one on. On the island of the day all eight can.
4. The moment it is paid: .9 s in which everything goes quiet (light drawn in from 8 u around), then it is up. Banner `{tower} is awake` / `{tower} er våken`. Its first act comes 3 s later if a wave is on, so that one sees what was bought.
5. The branch's `dmg`, `dps`, `hp`, `income` × **1.25** (pins ×1.5, `rate` and `bow` ×1.15). Range, period, count as the branch.
6. **The act**: every `actT` seconds of wave time, as long as its condition in the sheet holds; if not, it waits, ready, and goes as soon as it does. Not hurried by bells or Wardens, except where a text says so. `great = true` for the marks. Damage counts as the tower's.
7. A jam lasts half as long on it. It can still be jammed, and the clock of the act stands still meanwhile.
8. The act is told: `{ e: 'wake', id, t: 0..1.2, x, z, x2, z2, r }` at the start of the wind-up, and it lands `t` later. The ring round the tower's foot (`plinth` gems and a thin line on the plot) fills as the act draws near: `Tower.act` 0..1.
9. Taking it down gives 75 % back as always, and frees the place.

Price: between 300 and 540, in each sheet. The step from 4 to 5 is worth 9 to 16 % per 100 coins, about as much as a new tower at level 3 would be, but it needs no plot, and it is the only thing in the game that does that. A run pays 2000 to 2600 coins in all, so it is there from about the last third of a run, or earlier for one who builds little else.

### 2.3 What a tower aims at

Today: whoever has least road left; some have their own choice. One control, because it pays twice (keep the lance for flyers; keep the beam on the boss): `Tower.mode`, 2 bits.

| mode | EN | NO | chooses |
|---|---|---|---|
| 0 | First | Først | least road left to the Hearth |
| 1 | Strongest | Sterkest | bosses, then most health with shield |
| 2 | Flyers | Flygende | those in the air first, among them the first; nobody in the air: as 0 |

- Towers that have it: **watch, lens, leyden, lavender, pixie, falcon** (only 0 and 1). Start value: 0, for `watch.a`, `pixie.a` 1. **pylon** has the same button for its element (0 to 3: fire, frost, storm, wild).
- All others choose themselves, and the sheet says how. Thickest crowd, strongest, nearest: those are what the tower *is*.
- In the ring over a standing tower: a third, smaller token at the lower left, with the sign of the mode. Key **3** (slot3), a tap on touch. Each press goes one on, at once on the own screen (`plotUi` guesses), and sends `{ t: 'mode', plot, mode }`. Anyone may. Tooltip: `Shoots first at: {mode}` / `Skyter først på: {mode}`. For the pylon: `Gives away: {element}` / `Gir bort: {element}`.
- Tinn's signal goes before the mode. A mode never makes a ground tower shoot at the air.

### 2.4 Mastery: what the five steps are for each tower

`growth.md` 6.2 owns the five steps and their prices, 6.5 how they travel: `Tower.by` (−1 to 3, 3 bits) and `Tower.craft` (0 to 5, or 12 to 14 = step 2 to 4 with way 2; 4 bits on the line), written once when the tower is ordered. In the sheets here stands what is special for each:

| step | the same for all | in the sheet |
|---|---|---|
| 1 Awakening | level 5 is open, and the kind is 8 % cheaper to build | name, price, act |
| 2 Two Ways | choose one of two, free to change between runs | **Way 1**, **Way 2**: name, text, numbers. About 6 to 8 % of the tower's worth each. Never a pure plus: each changes how or where one builds it |
| 3 Regalia | gold edges, banner in your colour, a count of what this kind has felled | what this tower wears |
| 4 Signature | one small thing more in the act | **Signature**: shown as a second line under the act. Counts only while that tower is awake. Worth at most a fifth of the act |
| 5 Masterwork | **both ways at once, and neither costs anything**: what a way takes away (`Way.less`) falls out | |

In the sheets the parts of a way with a minus, "a little less", "but", "fewer" are its `less`; all else is its `v`. Everything is read from `craft` in `towerStats(type, level, branch, craft)` or in the tower's own step. On the island of the day `craft = 1` for all: may be awakened, no ways.

### 2.5 Hidden ones

`World.spot()` (monsters.md 4) for choosing a target. Strikes on an area take whoever is there. Towers with `light: true`, which uncover shades inside their range while they work: **lens, souls, moonwell**. A Flame Gate does not uncover, but burning does.

### 2.6 Armour, height, day

As today. New ap values are in the sheets. The `sapper`, `knight` (door in front) and roots do not change any tower rule. For the knight's door (`World.origin`): thorns, runes, smoke, cold, fire on the road, falling stars, titan's blows, moons, seeds and every act count as **no direction** (`muted`), so they get past; bolts, stones in flight (they land: origin = the place they land), lights, lightning's first jump, falcons and the cone have one.

### 2.7 Names of the parts in the ring

| key | EN | NO |
|---|---|---|
| reach | Air / Ground / Air and ground | Luft / Bakke / Luft og bakke |
| plot | Beside the road / On the road / Either | Ved veien / På veien / Begge deler |
| level 5 | Awakening | Oppvåkning |
| act | Every {n} seconds | Hvert {n}. sekund |
| owner | Yours / {name}'s | Ditt / {name} sitt |

---

## 3. The hand of eight

### 3.1 Rules

1. You bring **eight kinds** of tower to an island (nine with the star `hammer4`). You may build those, as many as you like. Everything that stands, whoever built it, anybody may improve, pour into, set to another target, free and take down.
2. Until you have learned more than eight, all of them are in the hand and nobody asks anything. The page appears the first time there is something to leave out (or behind "Hand" in the lobby).
3. The hand is **remembered** (`profile.hands`, in the order you put them) and used next time. A newly learned tower goes in by itself if there is room; otherwise it lies beside the hand with a small star until you have opened the page.
4. A road tower takes a place like any other. `pins` is not given for free: leaving it at home is a real choice. Without any road tower the road plots stay empty, and the page says so.
5. The order is yours: drag, or hold and push. Place 1 to 8 (9) = the digit in the ring, on every plot, always. On a plot by the road the ring leaves out what can only stand on the road, **without** renumbering.
6. It cannot be changed during a run. Starting over on the same island keeps it, with a button for changing.

On a road plot the ring shows `pins`, `portal`, `brazier`, as far as they are in the hand. Exactly one: as today, the first coin builds it. Several: a small ring. None: the plot is dim, and the hint says `Nothing in your hand stands on the road.` / `Ingenting i hånda di kan stå på veien.`

### 3.2 The suggestion: `suggestHand` in `src/content/hand.ts`

A pure function, so that it can be tested, shown to a friend and used by the bots. Eight places with a purpose: 1 the cheap one · 2 the road · 3 something heavy · 4 the crowd · 5 the air · 6 something that holds them · 7 an element that reacts with what is there · 8 the helper. Each takes the first in its list that is learned and free. Three things move the order: what the island's monsters are **weak or tough** to, what **friends** already have, and **one tower that was never tried**, which always gets in. Then the two commonest troubles of the island (crowds are seen to already) each get their best answer. Last five checks: at least three that reach the air (four if flyers are over a quarter), one that can stand on the road, two elements, at most two that do no damage, three that cost 85 or less.

And **every island suits three towers** (`RosterInfo.suits`, table below): those move six places up. That is what keeps one and the same hand from being right everywhere: with all 24 learned, two islands that follow each other share at most four of the eight, and every one of the 24 is suggested somewhere.

It is written and run (80 000 random sets of learned towers on four islands, no check failed), with the rosters of `monsters.md` 9.2 and its `TROUBLE`, `ANSWER`, `weak`, `tough`:

```ts
/** What each place is for, best first. A place takes the first one that is learned and free. */
const PLACE: TowerId[][] = [
  ['watch'],
  ['pins', 'portal', 'brazier'],
  ['thimble', 'titan', 'lens', 'souls'],
  ['brazier', 'leyden', 'runes', 'orrery', 'mortar'],
  ['falcon', 'mortar', 'pixie', 'wind', 'leyden'],
  ['globe', 'toybox', 'wind', 'hex'],
  ['lavender', 'leyden', 'hex', 'runes', 'pixie', 'orrery', 'roost', 'wind', 'mortar', 'globe', 'brazier'],
  ['moneybox', 'musicbox', 'moonwell', 'pylon', 'souls', 'roost', 'toybox', 'lens', 'titan'],
];
/** Places that may give way, first the one that is missed least. */
const YIELD = [2, 7, 3, 5, 6];
export function suggestHand(learned: TowerId[], roster: RosterInfo, mates: TowerId[] = [], fresh: TowerId[] = [], n = 8): TowerId[] {
  const know = new Set(learned); if (know.size <= n) return learned.slice();
  // the island: what there is most of, and what bites on it
  const need = new Map<string, number>(), bites: Record<string, number> = {}; let all = 0;
  for (const [e, from, w] of roster.intro) { const v = (w * (roster.waves - from + 1)) / roster.waves, k = TROUBLE[e], [weak, tough] = [ENEMIES[e].weak, ENEMIES[e].tough]; need.set(k, (need.get(k) ?? 0) + v); all += v; bites[weak] = (bites[weak] ?? 0) + v; if (tough) bites[tough] = (bites[tough] ?? 0) - v; }
  const air = (need.get('air') ?? 0) / all, novel = fresh.find((t) => know.has(t));
  // place in the list, moved by the element (up to about five places), by the island (up), by friends (down) and by one that was never tried (up)
  const late = (list: TowerId[], el = 9): TowerId[] => list.map((t, i) => [t, i - (elementOf(t) ? (el * (bites[elementOf(t)] ?? 0)) / all : 0) + (t !== 'watch' && mates.includes(t) ? 2.5 : 0) - (roster.suits.includes(t) ? 6 : 0) - (t === novel ? 20 : 0)] as const).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
  const hand: TowerId[] = []; const els = (h = hand): Set<string> => new Set(h.map((t) => elementOf(t)).filter(Boolean));
  PLACE.forEach((list, p) => {
    const free = late(list, p === 1 ? 0 : 9).filter((t) => know.has(t) && !hand.includes(t)); if (p === 6) { const have = els(); hand[p] = free.find((t) => elementOf(t) && !have.has(elementOf(t))) ?? free[0]; } else hand[p] = free[0];
  });
  // the two troubles there is most of
  const want = [...need].filter(([k]) => k !== 'crowd').sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => k);
  const keep = new Set<TowerId>(novel ? [novel] : []); if (novel && !hand.includes(novel)) hand[7] = novel;
  for (const k of want) { const t = late(ANSWER[k].map(([t]) => t)).find((x) => know.has(x))!; if (!hand.includes(t)) { const p = YIELD.find((q) => !keep.has(hand[q]) && !(k !== 'air' && q === 4)); if (p !== undefined) hand[p] = t; } keep.add(t); }
  // gaps, then the checks
  const rest = (): TowerId[] => late([...new Set([...PLACE.flat(), ...learned])]).filter((t) => know.has(t) && !hand.includes(t));
  for (let p = 0; p < n; p++) if (!hand[p]) hand[p] = rest()[0];
  const swap = (bad: () => boolean, good: (t: TowerId) => boolean): void => { for (let k = 0; k < 4 && bad(); k++) { const t = rest().find(good), p = YIELD.find((q) => !keep.has(hand[q]) && !good(hand[q])); if (!t || p === undefined) return; hand[p] = t; keep.add(t); } };
  swap(() => hand.filter((t) => AIR.has(t)).length < (air > 0.25 ? 4 : 3), (t) => AIR.has(t));
  swap(() => !hand.some((t) => ROAD.has(t)), (t) => ROAD.has(t));
  swap(() => els().size < 2, (t) => !!elementOf(t) && !els().has(elementOf(t)));
  swap(() => hand.filter((t) => HELP.has(t)).length > 2, (t) => !HELP.has(t));
  swap(() => hand.filter((t) => TOWERS[t].levels[0].cost <= 85).length < 3, (t) => TOWERS[t].levels[0].cost <= 85);
  return hand.slice(0, n);
}
```

`fresh` = learned, `profile.felled` has nothing for it, newest first. `RosterInfo = { waves, intro: [EnemyId, wave, weight][], suits: TowerId[] }`, from the level. `suits`, in `rosters.ts` (not shown anywhere, it only moves the suggestion):

cove thimble orrery toybox · mill wind runes titan · stave hex toybox brazier · aurora souls roost musicbox · garden moonwell pixie globe · temple portal thimble lavender · oasis lens titan moneybox · raincity leyden pylon falcon · forge orrery hex runes · aquarium souls toybox leyden · clouds mortar pixie wind · workshop pylon titan musicbox

What comes out, as test cases:

| learned | island | hand |
|---|---|---|
| watch thimble pins globe | cove | those four |
| + falcon brazier toybox lavender | mill | all eight, no question asked |
| + moneybox wind lens leyden | stave | watch brazier thimble leyden falcon toybox lavender moneybox |
| the same | aurora | watch pins thimble brazier wind toybox globe moneybox |
| the same | clouds | watch pins lens leyden wind globe brazier moneybox |
| all 24 | cove | watch pins wind leyden mortar toybox orrery thimble |
| all 24 | mill | watch pins titan runes wind toybox roost moneybox |
| all 24 | garden | watch pins thimble brazier pixie globe leyden moonwell |
| all 24 | oasis | watch pins titan brazier mortar hex leyden moneybox |
| all 24 | raincity | watch pins lens leyden falcon wind roost pylon |
| all 24, `souls` never tried | mill | watch pins souls runes wind toybox roost titan |
| all 24, a friend has the suggestion for the same island | temple | watch portal thimble brazier mortar hex leyden roost |

And two rules for the whole campaign with all 24 learned: consecutive islands share at most **five** of eight (today: four), and all 24 come up.

It is a sound hand, not the best one. Finding a better one is the player's part of it.

### 3.3 The page

`world.md` 5.5 owns the page, its selectors, its four lines of advice and the texts `hand.title sub take takeN suggest swap daily unknown`. From here comes what it needs to know, and these additions:

- Above the hand: what comes here, the three commonest troubles with pictures: `Comes here: {kinds}` / `Hit kommer: {kinds}`.
- In the detail: price of level 1, reach, where it may stand (2.7), element sign, and the line `best when` from section 5.
- A small wheel of the four elements. Those in the hand are lit, with a line between each two (they all react). Touch a line: name and sentence from 1.10.
- Five words that light up when they are covered. They are help, never a rule; nothing is ever refused because of them:

| key | EN | NO | lit when |
|---|---|---|---|
| hand.count | {n} of {max} | {n} av {max} | |
| hand.new | Not tried yet | Ikke prøvd ennå | |
| hand.air | Air | Luft | 2 or more reach it |
| hand.crowd | Crowds | Flokker | brazier orrery runes leyden thimble mortar titan lavender |
| hand.shell | Armour | Panser | titan lavender lens hex thimble |
| hand.hold | Holds them | Holder igjen | globe toybox pins wind portal hex |
| hand.react | Reactions | Reaksjoner | two elements |
| hand.noroad | Nothing in this hand stands on the road. | Ingenting i denne hånda kan stå på veien. | fifth line of advice, after world.md's first |
| hand.mate | {name} has this one | {name} har dette | |
| hand.team | Together you cover {n} of 5. | Sammen dekker dere {n} av 5. | co-op |
| hand.teamAll | Together you cover everything. | Sammen dekker dere alt. | co-op |

### 3.4 In a team

Everyone their own hand, chosen in the lobby, seen by all (eight small signs under each name). Nobody has to agree; the line `hand.team` and the warnings count all hands together. Joining late: the remembered hand comes along, shown for two seconds on the way in. Somebody leaves: their towers stay and can be improved by all; only *new* ones of a kind nobody else has are gone. That is what the other three hands are for.

The price for many of the same counts over the whole team, as today.

### 3.5 The island of the day

Everybody the same hand, learned or not: `dailyHand(day)` in `hand.ts`, from `hash('hand:' + day)`. This replaces the fallback in `growth.md` 12.2, where seven of the towers never come up.

| place | one of |
|---|---|
| 1 | watch |
| 2 air | falcon, pixie, mortar, wind |
| 3 road | pins, pins, portal |
| 4 fire or frost | brazier, roost, globe, orrery |
| 5 storm or wild | leyden, runes, lavender, hex |
| 6 heavy | thimble, lens, titan, souls |
| 7 helper | toybox, musicbox, moonwell, pylon |
| 8 | moneybox, or one that is still out, half and half |

So: always two that reach the air, always two elements that react, always something for the road, always something that hits hard. All 24 can come up, most of them every fourth day. Test: 400 dates, no doubles, all checks of 3.2.

### 3.6 In the code

`profile.hands` → `Seat.hand` in the lobby → **`guard.seat`, at the host's door, makes it final**: known ids, no doubles, learned by that player, at most 8 (9 if `perks` has `hammer4`), and if fewer than 1 is left: `suggestHand`. On the daily: `dailyHand(day)` for everybody. From there on `PlayerSetup.hand: TowerId[]` is the truth **in its order**: the ring, the digits and the HUD read `setup.players[slot].hand`. `GameState.heroes[i].hand: number` = 24 bits in the order of `TOWER_IDS`, in the standing part of the player's row, and answers one question only: may this one build it. `sim.ts`: `allowed(plot, tower)` unchanged, plus `handHas(slot, tower)` in `select` and `build`, `denied 'hand'` with the text `{tower} is not in your hand.` / `{tower} er ikke i hånda di.` An **empty** hand exists only in tests and bots and means `setup.unlockedTowers ?? towersBuilt()`. The game itself no longer writes `unlockedTowers`, not in `runExtras` and not in `again()`. Somebody who joins late is welcomed with their own hand (`guard.welcome`). Night Horde has no hand.

---

## 4. What a new player has, and when

`growth.md` 6.1 owns the Armoury. Its order, and why it works for the air:

| when | has | what flies then | the answer |
|---|---|---|---|
| first island, wave 1 to 3 | watch thimble pins globe | nothing | |
| first island, wave 4 on | the same | Ember Imps, three to six at a time | **Ballista and Frost Spire both reach the air.** Linnea and Rune reach it with their weapons. **Saga does not**: her air is Skyward Cut, which takes her up as well, so for her the slip of monsters.md 12.8 always comes in the calm before wave 4 and names the Ballista. The ring on that plot marks them with the wing badge (monsters.md 12.8) |
| after the first island (about 165 dust) | two of falcon toybox lavender brazier, 80 each | the mill: two Ember Imps in wave 4, two hornets in wave 6, a small flock in wave 8 | the goal that is pinned when the Armoury opens is the **Falcon Loft**: first in the list of tier 1. It costs 35 coins on the island |
| 1 island saved | tier 2: moneybox wind runes lens pylon | stave, aurora: one wave in four | Wind Shrine, Sun Obelisk |
| 3 islands | tier 3: leyden musicbox moonwell mortar roost pixie | garden: from the first wave | Star Mortar, Thunder Spire, Pixie Tree, Dragon Roost |
| 5 islands | tier 4: titan souls orrery portal hex | clouds: everything | |

Order inside tier 1 on the page: falcon, brazier, toybox, lavender. First reaction: globe (from the start) with brazier (fire + frost): Steam burst, the easiest of the six to see. Or globe with the thorns of `pins`: Ice roots, already on the first island, without having bought anything. The slip about it waits until the second island (`controls.md` 15.3).

Old saves keep every tower they had (`towersAfter(cleared)`), plus globe.

---

## 5. All twenty-four at a glance

Prices are coins on the island: level 1 / 2 / 3 / a / b / Awakening. `A` air, `G` ground.

| id | EN | NO | reach | plot | element | prices | best when | weak when |
|---|---|---|---|---|---|---|---|---|
| watch | Ballista | Ballista | A G | std | | 50/45/80/175/165/380 | always something to do | crowds |
| thimble | Stone-thrower | Steinkaster | G | std | | 85/75/120/200/210/480 | crowds on a bend | anything that flies or runs fast |
| pins | Bramble Wall | Tornehekk | G | path | wild | 30/40/65/120/120/300 | in front of other towers | diggers, flyers, powder |
| globe | Frost Spire | Frostspir | A G | std | frost | 75/65/100/180/170/430 | close to two or three others | alone |
| lens | Sun Obelisk | Solobelisk | A G | std | | 95/85/135/215/220/500 | large ones, by day | crowds, night |
| leyden | Thunder Spire | Tordenspir | A G | std | storm | 105/90/140/220/210/520 | slimes, rows | single stone ones |
| lavender | Witch's Cauldron | Heksegryte | A G | std | wild | 85/75/115/190/190/460 | armour, slow crowds | those who run through |
| toybox | Knights' Hall | Ridderhall | G | std | | 85/75/115/200/200/460 | before others that need time | flyers, diggers |
| musicbox | Bell Shrine | Klokkehov | | std | | 70/60/90/160/160/360 | in the middle of five | alone |
| moneybox | Gnome Mine | Nissegruve | | std | | 80/60/90/130/140/320 | built early | built late |
| falcon | Falcon Loft | Falkeloft | **A** | std | | 35/30/55/110/110/320 | the wave has wings | it has none |
| brazier | Flame Gate | Flammeport | G | both | fire | 75/65/100/175/170/440 | right by the road, goblins | slimes, anything past 6 steps |
| roost | Dragon Roost | Dragerede | A G | std | fire | 110/95/145/225/220/540 | long straight rows | a single quick one |
| wind | Wind Shrine | Vindhov | A G | std | storm | 80/65/100/175/170/430 | with ground towers, against wings | bosses |
| titan | Titan's Fist | Jotunneve | G | std | | 90/80/125/205/200/480 | inside a bend, against armour | the road is more than 5 steps away |
| runes | Rune Stones | Runesteiner | G | std | storm | 80/70/105/185/190/460 | time between groups | a stream that never stops |
| orrery | Orrery | Himmelur | A G | std | frost | 100/85/130/215/210/500 | two roads, or a bend, within 6 | it needs the right distance |
| moonwell | Moonwell | Månebrønn | | std | | 75/65/95/150/150/380 | near where a Warden stands, walls | nobody is hurt |
| souls | Soul Lantern | Sjelelykt | A G | std | | 90/75/120/200/195/430 | late on the road, many small ones | the first in a wave, bosses alone |
| portal | Portal Arch | Portalbue | G | path | (b: frost) | 60/50/75/140/140/320 | late on the road, behind much fire | bosses, flyers |
| pixie | Pixie Tree | Alvetre | A G | std | wild | 80/70/110/185/185/460 | scattered ones, slimes, wings | armour |
| pylon | Ley Pylon | Kraftstein | | std | chosen | 70/60/90/155/155/420 | between three without an element | alone |
| hex | Hex Totem | Nidstang | A G | std | wild | 85/75/115/190/190/420 | one large one under many towers | nothing else can hit |
| mortar | Star Mortar | Stjernemorter | A G | std | fire | 95/80/125/210/205/480 | flocks | single ones on the ground |

On the **road**: `pins`, `portal`, `brazier`. Only the first blocks it.

No two do the same: three hold (pins stop the front, toybox one each, globe all a little) · three move them (wind pushes, portal takes back, hex makes them crawl) · four hit everybody near (titan the ground around itself when enough of them stand there, brazier a cone, orrery a ring, leyden from one to the next) · three work along the road (roost flies it, runes wait on it, lavender lies on it) · three are for the air (falcon only, mortar in bursts, wind brings it down) · two for single large ones (watch.a, lens) · five change others (musicbox pace, pylon reach and element, moonwell healing and Wardens, hex the target, souls pays back).

---

## 6. The sheets

**How to read a sheet.** *Texts*: everything a player reads. *Numbers*: `cost range …` in today's fields; what is not in the table is not there. *Does*: the rule step by step. *Ways*: mastery step 2, free to change before a run; both at step 5. *Regalia*: step 3, for show. *Signature*: step 4. *Worth*: strength in the tool, percent for one more of it, and per 100 coins; then the bot's `WORTH` `[1, 2, 3, a, b, a awake, b awake]`.

**Building language, the same for all** (kit: `src/view/towers/toys/masonry.ts`; `watch`, `globe` and `roost` exist there already and set the standard): `plinth` says the level (1 plain eight-sided block · 2 square with corner stones · 3 gold caps, lit crystals, a gold band · branch a lotus of stone leaves, tall pylons · awakened the same, burning, with stones torn loose). One clear large shape each, readable at 45 pixels per unit from 36 u away. From level 2 something waves, from level 3 something floats. One `ROCK`, one roof or cloth, one `LIGHT` per kind; the light is the element's. Variants `1 2 3 4(a) 5(b) 6(a awake) 7(b awake)`. Awakened = the branch at ×1.14, `awaken()` over it (crown, star, ring round the waist, stones), and **one thing of its own**, named in the sheet. Limits as the tests have them: under 7000 triangles (awakened 9000), under 64 joints, footprint radius under 2 below y 1, each level taller than the one before.

---

### 6.1 `watch` · Ballista / Ballista

| | EN | NO |
|---|---|---|
| role | Single target | Enkeltmål |
| text | Quick bolts, one monster at a time. The sensible first tower. | Raske piler, ett monster om gangen. Det fornuftige første tårnet. |
| a | **Dragonbane** · One lance. Very far, very hard. Picks the largest. | **Dragebane** · Én lanse. Svært langt, svært hardt. Velger den største. |
| b | **Storm of Bolts** · Seven bolts in a fan, all at once. Best at close quarters. | **Pilstorm** · Sju piler i vifte, alle på én gang. Best på kloss hold. |
| Awakening | **Sky Lance** · Every {n} seconds a lance of light goes straight through everything in its way. | **Himmelspyd** · Hvert {n}. sekund går en lanse av lys tvers gjennom alt som står i veien. |
| way 1 | **Well Rested** · The first bolt after two seconds of rest does {x} times the damage. | **Uthvilt** · Den første pila etter to sekunders hvile gjør {x} ganger så mye skade. |
| way 2 | **And the Next** · Bolts go on through one more monster, for half. | **Og nestemann** · Pilene går videre gjennom ett monster til, for halvparten. |
| signature | The lance turns at the edge of the world and comes back. | Lansen snur ved verdens ende og kommer tilbake. |

| | cost | range | period | dmg | other |
|---|---|---|---|---|---|
| 1 | 50 | 10 | .8 | 10 | |
| 2 | 45 | 10.5 | .72 | 16 | |
| 3 | 80 | 11 | .63 | 25 | |
| a | 175 | 13.5 | 1.9 | 112 | ap 14, goes through 1 |
| b | 165 | 9 | .75 | 15 | count 7, ap 2, fan as today |
| awake | 380 | as the branch | | ×1.25 | act every 12 s |

**Does.** As today. Air and ground, std. No element. Aims by mode; `a` starts in Strongest.
**Act.** Wind-up .9 s, then a line from the tower through the strongest within range × 1.3 (bosses first), on to the edge of the island: everyone within 1.4 of it, in the air too, takes **520**, ap 99. Nobody in range: waits.
**Ways.** 1: ×3, once per target change after 2 s without a shot. 2: pierce +1 at 50 %; for `b` only the middle three bolts. **Signature**: 1.0 s later the same line back, half the damage. **Regalia**: gold tips on the bow's wings, two pennants in the owner's colour.
**Sound.** `watch_shot` (string and a deep wooden knock), `long_shot`, `pin_fan` keep their ids, new sound on them. Act: `wake_watch`: string drawn for .9 s, a hard bright ring, tail of 1.5 s.
**Icon.** A bow seen from the front like two spread wings, a bolt standing up in the middle.
**Worth.** 6.2 %, 12 per 100 · 16, 8 · a 33, b 34, 8 · awake +58 (m) → bot `[15, 27, 43, 86, 86, 190, 190]`. Bot: as today; mode 2 when more than half of the next wave flies.
**Model.** Done in `toys/watch.ts`. ROCK.moon, CLOTH.crimson, LIGHT.amber. Own thing when awake: the lance itself, 3 u long, hangs over the keep and turns slowly, points where it will go in the wind-up, is gone .6 s after and grows back from light.

---

### 6.2 `thimble` · Stone-thrower / Steinkaster

| | EN | NO |
|---|---|---|
| role | Hits an area | Treffer et område |
| text | Throws a stone in a high arc and hits everything where it lands. Cannot aim at the sky. | Kaster en stein i høy bue og treffer alt der den lander. Kan ikke sikte mot himmelen. |
| a | **Gravel Hail** · The stone breaks on the way down, and then the pieces break too. | **Steinregn** · Steinen sprekker på vei ned, og så sprekker bitene også. |
| b | **Boulder** · One very large stone from a great height. Everyone nearby needs a moment. | **Kampestein** · Én svært stor stein fra stor høyde. Alle i nærheten må samle seg litt. |
| Awakening | **Falling Mountain** · Every {n} seconds a mountain comes down where they stand closest. | **Fjellet faller** · Hvert {n}. sekund kommer et fjell ned der de står tettest. |
| way 1 | **Two Smaller Ones** · Throws two stones at two different places, each for {p} %. | **To mindre** · Kaster to steiner på to forskjellige steder, hver med {p} %. |
| way 2 | **Keeps Rolling** · The stone rolls on along the road for a bit and takes those it meets. | **Ruller videre** · Steinen ruller et stykke bortover veien og tar med seg dem den møter. |
| signature | The ground stays broken where the mountain fell. Nobody gets across in a hurry. | Bakken blir liggende i stykker der fjellet falt. Ingen kommer fort over. |

| | cost | range | period | dmg | radius | other |
|---|---|---|---|---|---|---|
| 1 | 85 | 10.5 | 2.3 | 27 | 2.1 | |
| 2 | 75 | 11 | 2.15 | 44 | 2.3 | |
| 3 | 120 | 11.5 | 2 | 67 | 2.5 | |
| a | 200 | 12 | 2 | 66 | 2.5 | 6 pieces, 42 %, r 1.5 |
| b | 210 | 11.5 | 4.2 | 260 | 3.4 | stun 1.2, ap 14, flight 1.15 |
| awake | 480 | as the branch | | ×1.25 | | act every 16 s |

**Does.** As today: thickest place in range, free reach 3.2. Ground, std. No element. Against a knight the stone counts from where it lands, so behind the door it gets past it.
**Act.** Thickest place on the ground within range × 1.2. A shadow (`D.SHADOW`) grows for 1.2 s, then **1200** within 4.8, falling to 60 % at the rim, ap 30, stun 1.5 s, knock 1.
**Ways.** 1: `{p}` = 58, second place at least 3 from the first; if there is only one crowd both go there. 2: rolls 3.5 u toward the gate at 7 u/s, half width .9, 40 %, each once. **Signature**: 5 s, r 4.8, those on the ground at 60 % speed (`sticky`). **Regalia**: the arm bound in gold, a banner in the owner's colour on the counterweight.
**Kinds.** projectiles `button` → drawn as stone, `bead` → gravel, `iron` → boulder. Ids stay.
**Sound.** `thimble_shot` (creak of beams, a whip), `thimble_land` (dull stone), `bead_land`, `iron_slam`. Act `wake_thimble`: wind that falls a tone for 1.2 s, then the lowest thud in the game.
**Icon.** A catapult arm bent back, a round stone in the spoon.
**Worth.** 12 %, 13.5 · 29, 9 · a 50, b 59, 9 to 10 · awake +43 (m) → `[21, 38, 62, 116, 118, 212, 214]`. Bot as today.
**Model.** ROCK.moss with TIMBER, CLOTH.ember, LIGHT.amber. Silhouette: a long arm that stands at a slant over a low, heavy house. Everything that moves is the arm.
1 a low stone drum, one timber arm 1.7 long with a leather sling, a heap of stones beside it · 2 a house of beams on stone, counterweight of iron-bound rock, rope winch that turns, a pennant · 3 a small fortress with two buttresses and a lit window; the weight **floats** in a gold ring and falls when it throws; runes on the arm · a three short arms on one axle, each with a basket; they go in turn · b one enormous arm of stone with a fist-shaped hook, a boulder as large as the house held by it · awake: **a piece of mountain with grass and a tree on top** hangs 1.2 above the arm, sinks during the wind-up, is gone when it falls, and a new one gathers from pebbles over 4 s.
**When it fires**: arm swings through 120° in .18 s, house jumps .06, dust from all joints. Stone leaves a broad grey-white streak; lands with `ironSlam` small (`D.CRACK` r, `pebble` ×6).

---

### 6.3 `pins` · Bramble Wall / Tornehekk

| | EN | NO |
|---|---|---|
| role | Blocks the road | Sperrer veien |
| text | Thorns right across the road. Monsters have to chew their way through. As good as new after every wave. | Torner tvers over veien. Monstrene må gnage seg gjennom. Som ny etter hver bølge. |
| a | **Rose Thorns** · Long thorns that bite back, all the time. | **Rosentorner** · Lange torner som biter igjen, hele tiden. |
| b | **Clinging Vines** · Vines all over the road in front. Nobody is in a hurry there. | **Klengeranker** · Ranker utover veien foran. Der har ingen det travelt. |
| Awakening | **The Old Wood** · Every {n} seconds roots come up along the road and hold whoever stands there. The wall grows together again. | **Urskogen** · Hvert {n}. sekund kommer røtter opp langs veien og holder fast alle som står der. Hekken gror sammen igjen. |
| way 1 | **Grows Back** · Mends {p} % a second when nobody has bitten it for three seconds. | **Gror til** · Tetter seg {p} % i sekundet når ingen har bitt i den på tre sekunder. |
| way 2 | **Last Word** · When it is torn down, it does not go quietly. | **Siste ord** · Når den blir revet, går den ikke stille for seg. |
| signature | Torn down in the middle of a wave, it sprouts again once, at half its height. | Blir den revet midt i en bølge, skyter den opp igjen én gang, halvt så høy. |

| | cost | range | hp | dmg | other |
|---|---|---|---|---|---|
| 1 | 30 | 1.8 | 200 | 6 | |
| 2 | 40 | 1.8 | 370 | 11 | |
| 3 | 65 | 1.8 | 620 | 18 | |
| a | 120 | 2.6 | 700 | 34 | bites every .8 s within 1.7 (55 %) |
| b | 120 | 3.4 | 780 | 12 | slow .38, 3.4 in front |
| awake | 300 | as the branch | ×1.5 | ×1.5 | act every 14 s |

**Does.** As today: blocks, thorns hit whoever bites, full health after the wave, never jammed, never dearer for being many. Ground, **path**. Element **wild**: thorns and vines mark.
**Act.** Needs somebody on the ground within 12 u before the wall. Roots along 12 u against the traffic and 4 behind: **260**, ap 10, held 1.8 s (bosses 65 % speed for 1 s), the wall heals 30 %. Roots count as held for `shatter` and the rest.
**Ways.** 1: `{p}` = 3. 2: 45 % of its full health within 2.6, ap 10, once. **Signature**: after 4 s, 50 % health, once a wave. **Regalia**: gold thorns, roses in the owner's colour.
**Kinds.** zone `sticky` (b) drawn as vines. HitSrc `thorn`.
**Sound.** `thorn` (dry snap), new `wall_grow` when built or mended, `wall_fall`. Act `wake_pins`: wood that groans from below, leaves.
**Icon.** Three crossed thorn branches with one rose.
**Worth.** 29 % at level 1 in front of four towers (85 per 100: the best buy there is, as today) · 50 · 52 · awake +38 (m) → `[12, 18, 28, 54, 50, 110, 104]`. Bot as today. Warning for the fit: with an element it is a little better than before; if it shows, take health down 8 %, not the price.
**Model.** ROCK.moss, no roof, LIGHT.wild. Silhouette: a low wave of thorns across the road, highest in the middle.
1 a tangle of brown branches between two stumps, .9 high · 2 a hedge with young leaves, two carved posts, a few white buds · 3 a wall 1.5 high, posts of green stone with gold caps, thorns with light tips, leaves that move as in wind · a deep red roses among black thorns as long as an arm; they turn toward whoever is near · b broad vines with leaves like hands that creep over the road in front (decal and five moving tendrils) · awake: **a gate of two old trees** grown together over it, 3.4 high, green fireflies, roots that run along the road's edge and glow before they strike.
Damage shows in thirds: leaves go first, then branches, then the posts lean.

---

### 6.4 `globe` · Frost Spire / Frostspir

| | EN | NO |
|---|---|---|
| role | Slows | Bremser |
| text | Winter in a ring around it. Monsters slow down. | Vinter i en ring rundt seg. Monstrene sakker farten. |
| a | **Blizzard** · Every few seconds the cold comes in one blow and freezes all of them. | **Snøstorm** · Med få sekunders mellomrom kommer kulda i ett slag og fryser hele gjengen. |
| b | **Brittle Ice** · The cold makes them brittle. They take more damage from everything. | **Stålis** · Kulda gjør dem sprø. De tar mer skade av alt. |
| Awakening | **Midwinter** · Every {n} seconds everything around it freezes solid, and the ground stays cold. | **Midtvinter** · Hvert {n}. sekund fryser alt rundt det til is, og bakken blir liggende kald. |
| way 1 | **Black Ice** · Slowed monsters are pushed {p} % further by anything that pushes. | **Holke** · Alt som dytter, dytter kalde monstre {p} % lenger. |
| way 2 | **Lingering Cold** · They stay cold for {t} seconds after they have got away. | **Kulda henger i** · De er kalde i {t} sekunder etter at de har kommet seg unna. |
| signature | Whoever falls while frozen bursts, and the splinters hit the others. | Den som faller mens den er frosset, sprekker, og splintene treffer de andre. |

| | cost | range | slow | dps | other |
|---|---|---|---|---|---|
| 1 | 75 | 6.2 | .74 | 6 | |
| 2 | 65 | 6.8 | .56 | 14 | |
| 3 | 100 | 7.4 | .48 | 22 | |
| a | 180 | 7.6 | .48 | 21 | every 4.5 s: 46 and frozen 1.2 s |
| b | 170 | 7.6 | .47 | 21 | brittle .33 |
| awake | 430 | as the branch | | ×1.25 | act every 18 s |

**Does.** As today: a field, damage each 6 steps. Air and ground, std. Element **frost**; the field marks everybody it touches, which makes this the easiest half of any reaction.
**Act.** Needs three monsters or one large within range × 1.5. All there: **520**, ap 10, frozen 2.5 s (bosses × cc), then 6 s at half speed wherever they are.
**Ways.** 1: `{p}` = 50, for `knock`, wind and `putBack`. 2: `{t}` = 1.5. **Signature**: 12 % of its full health within 1.8 (at most 400), frost, bosses never. **Regalia**: gold on the ribs, a scarf of light in the owner's colour round the crystal.
**Sound.** `globe_pulse` (a breath over ice), `frost_burst`. Act `wake_globe`: all sound dips for .3 s, then a crack across a whole lake.
**Icon.** A tall crystal between three horns of stone.
**Worth.** 26 %, 31 with today's numbers (most of it from the others), aim 16 with these · a 106, aim 92 · awake +33 with 420 (m) → `[19, 35, 54, 98, 100, 186, 190]`. Bot as today: where most towers see the same road.
**Model.** Done in `toys/globe.ts`. ROCK.frost, ROOF.ice, LIGHT.frost. Own thing when awake: it snows inside the whole range, slowly, and the ground there is white (`D.FROST` at .35).

---

### 6.5 `lens` · Sun Obelisk / Solobelisk

| | EN | NO |
|---|---|---|
| role | Beam | Stråle |
| text | A beam that grows hotter the longer it holds. Loves the sun and sulks at night, unless it stands in the light of a stronger Hearth. Sees what hides. | En stråle som blir varmere jo lenger den holder. Elsker sol og furter om natta, med mindre den står i lyset fra en sterkere Stjerneild. Ser dem som gjemmer seg. |
| a | **Prism Crown** · Splits the light. Three beams, three problems fewer. | **Prismekrone** · Deler lyset. Tre stråler, tre problemer mindre. |
| b | **Sun Mirror** · One broad beam that sweeps slowly back and forth along the road. | **Solspeil** · Én bred stråle som sveiper langsomt fram og tilbake over veien. |
| Awakening | **High Noon** · Every {n} seconds it is noon for a while, whatever the clock says. Everybody gets their own beam. | **Høylys dag** · Hvert {n}. sekund blir det midt på dagen en stund, uansett hva klokka er. Alle får sin egen stråle. |
| way 1 | **Afterglow** · When one falls, the next beam starts half hot. | **Ettergløding** · Når én faller, begynner neste stråle halvvarm. |
| way 2 | **Night Owl** · Never weaker than {p} % at night. By day a little less. | **B-menneske** · Aldri svakere enn {p} % om natta. Litt mindre om dagen. |
| signature | Whoever falls at noon goes up in light, and it burns the nearest. | Den som faller ved høylys dag, går opp i lys, og det svir for de nærmeste. |

| | cost | range | dps, cold | count | other |
|---|---|---|---|---|---|
| 1 | 95 | 9.5 | 21 | 1 | ×3 after 2.6 s |
| 2 | 85 | 10 | 37 | 1 | |
| 3 | 135 | 10.5 | 62 | 1 | |
| a | 215 | 11 | 51 | 3 | |
| b | 220 | 12 | 131 | 1 | sweep, r 1.1 |
| awake | 500 | as the branch | ×1.25 | | act every 18 s |

**Does.** As today, × daylight (.42 to 1.15, at least 1 in the Hearth's light). Air and ground, std. No element (light). `light: true`. Mode for 1, 2, 3, a.
**Act.** 5 s long: each half second **85** (170 a second), ap 99, to the 8 strongest in range, drawn as steady beams. Daylight does not count. The island's own light brightens around it, r 12.
**Ways.** 1: new target starts at heat .5. 2: `{p}` = 80, and 1.05 is the most by day. **Signature**: 90 within 2.0. **Regalia**: gold cap, sun disc with the owner's colour in the middle.
**Sound.** the beam's `loop` (a glass rim that rises with the heat). Act `wake_lens`: one chord in D major that opens, 5 s.
**Icon.** An obelisk with a sun in its tip and one ray going out.
**Worth.** 16 %, 16 · 37, 10 · a 62, 9 · awake +50 (m) → `[25, 43, 68, 130, 127, 226, 220]`. Bot as today; mode 1 with a boss.
**Model.** ROCK.sun, CLOTH.gold, LIGHT.amber. Silhouette: one slim needle, the tallest thing on the board.
1 an obelisk 2.2 high, a round lens of polished crystal held by two stone hands at the top · 2 four sides with lit grooves, a gold sun disc behind the lens that turns after the real sun · 3 the top third has come **loose** and floats in the light, three gold rings round it that turn against each other · a three crystals on a crown, each with its own beam · b a great curved mirror of gold, 1.9 wide, on a fork; it swings · awake: **a second, small sun** over the tip, with a slow corona; in the act it grows to 1.1 and everything throws a short hard shadow away from it.
**When it fires**: beam as today (`glow`, white heart), the grooves fill with light from below as the heat rises: that is the tower's own gauge.

---

### 6.6 `leyden` · Thunder Spire / Tordenspir

| | EN | NO |
|---|---|---|
| role | Chain lightning | Kjedelyn |
| text | Keeps a small thunderstorm in the top. The lightning jumps from one monster to the next. | Har et lite tordenvær i toppen. Lynet hopper fra det ene monsteret til det neste. |
| a | **Stormcaller** · The lightning keeps jumping until it runs out of monsters. | **Stormkaller** · Lynet hopper til det går tomt for monstre. |
| b | **Ring of Thunder** · Saves up while nobody is near. The first ones in get all of it, in every direction. | **Tordenring** · Sparer opp mens ingen er i nærheten. De første som kommer, får alt sammen, i alle retninger. |
| Awakening | **Thunderstorm** · Every {n} seconds a cloud draws over, and it knows where to strike. | **Tordenvær** · Hvert {n}. sekund trekker en sky over, og den vet hvor den skal slå. |
| way 1 | **Forked** · One jump fewer, but the first bolt strikes two at once. | **Forgreinet** · Ett hopp færre, men det første lynet slår ned i to på én gang. |
| way 2 | **Saved Up** · After three seconds of rest the next bolt does double damage. | **Oppspart** · Etter tre sekunders hvile gjør neste lyn dobbel skade. |
| signature | A ball of lightning stays behind and rolls along the road for a while. | Et kulelyn blir igjen og triller bortover veien en stund. |

| | cost | range | period | dmg | count | other |
|---|---|---|---|---|---|---|
| 1 | 105 | 8.5 | 1.7 | 34 | 4 | jump 4.8, ×.93 each, ap 3 |
| 2 | 90 | 9 | 1.6 | 55 | 5 | |
| 3 | 140 | 9.5 | 1.5 | 82 | 6 | |
| a | 220 | 10.5 | 1.4 | 100 | 13 | |
| b | 210 | 8 | 2.1 | 125 | | all around, stun .8, ap 4, saves up to ×2.5 |
| awake | 520 | as the branch | | ×1.25 | | act every 14 s |

**Does.** As today. b: while nobody is in range the charge goes on growing after the cooldown is over, from ×1 to ×2.5 in 5 s (`TowerX.rest`, shown by `Tower.act` at level 4); the next strike uses all of it. Best far forward, or where they come in groups. Air and ground, std. Element **storm**; each link of a chain marks. A reaction is set off by at most one link (the clock).
**Act.** Cloud for .3 s, then 8 bolts within 2 s inside range × 1.4, every other at the strongest, every other at anybody: **260** within 1.9, ap 20.
**Ways.** 1: count −1, both first ones start a chain of half the length. 2: ×2, once per rest; b is full after 2.5 s instead. **Signature**: `ball` zone 4 s, r 1.2, 4 u/s against the traffic from the last strike, 60 each half second, storm. **Regalia**: gold rings, sparks in the owner's colour.
**Sound.** `leyden_zap`, `static_pulse`. Act `wake_leyden`: thunder rolls in, eight cracks, each in its own place in the stereo.
**Icon.** A spire of three rings with a bolt coming out of it.
**Worth.** 19 %, 17 · 53, 13 · a 83, 11 · awake +67 (m) → `[27, 47, 74, 133, 127, 238, 230]`. Bot as today.
**Model.** ROCK.moon with ROOF.royal, LIGHT.storm. Silhouette: a thin stem with three rings that grow smaller upwards.
1 a stone stem 1.9 high, a fork of copper at the top with a violet crystal between · 2 two gold-copper rings round the stem, a ball of light that climbs from ring to ring before each bolt · 3 a small tower house with a royal blue roof split in four; the crystal **floats** between the halves, rings turn · a a tall mast with five floating rings and a small dark cloud that lives on top · b a low broad crown of eight rods pointing outward · awake: **the cloud is 3 u wide**, violet underneath, and lights up from within; rain under it, a little.
**When it fires**: rings drop .1 and spring up, roof halves flinch, `RB.BOLT` from the crystal.

---

### 6.7 `lavender` · Witch's Cauldron / Heksegryte

| | EN | NO |
|---|---|---|
| role | Poison, goes through armour | Gift, går gjennom panser |
| text | Green smoke that goes straight through armour. Smells of cabbage. | Grønn røyk som går rett gjennom panser. Lukter kål. |
| a | **Wyvern Bane** · Throws bottles as well. Anything with wings minds them more. | **Vingebane** · Kaster flasker også. Alt med vinger tar det ekstra ille opp. |
| b | **Fumes of Forgetting** · They forget where they were going, and wander back. | **Glemselsdamp** · De glemmer hvor de skulle, og rusler tilbake. |
| Awakening | **Boils Over** · Every {n} seconds the brew runs out along the road. | **Koker over** · Hvert {n}. sekund renner brygget utover veien. |
| way 1 | **Strong Brew** · Smaller clouds, {p} % more damage. | **Sterkt brygg** · Mindre skyer, {p} % mer skade. |
| way 2 | **Thin Soup** · Larger clouds that last longer, a little less damage. | **Tynn suppe** · Større skyer som varer lenger, litt mindre skade. |
| signature | Whoever falls in the brew leaves a small cloud of their own. | Den som faller i brygget, legger igjen en liten sky selv. |

| | cost | range | period | dps | radius | other |
|---|---|---|---|---|---|---|
| 1 | 85 | 8.5 | 2.6 | 12.5 | 2.4 | zone 4.2 s |
| 2 | 75 | 9 | 2.4 | 20 | 2.6 | |
| 3 | 115 | 9.5 | 2.2 | 32 | 2.8 | |
| a | 190 | 12 | 2.1 | 42 | 2.5 | bottle 165, air +75 %, ap 6 |
| b | 190 | 9.5 | 2.4 | 34 | 3 | confused 1.6 s |
| awake | 460 | as the branch | | ×1.25 | | act every 16 s |

**Does.** As today. Air and ground, std. Element **wild**: the smoke marks each half second, the bottle when it breaks. Poison that stays in the body does not.
**Act.** Nine clouds r 2.1 over 24 u of road (12 each way from the nearest point), 6 s, **90** a second, slowed to 75 %. The front runs out at 14 u/s.
**Ways.** 1: radius −18 %, dps and dmg +25 % (`{p}`). 2: radius +20 %, zone +1.5 s, dps −10 %. **Signature**: zone r 1.2, 2.5 s, half the dps of the tower, at most 6 at a time. **Regalia**: gold rim on the kettle, a ladle in the owner's colour that stirs.
**Kinds.** zone `smoke`, `drowsy`; projectile `mothball` drawn as a bottle.
**Sound.** `lav_puff` (a fat bubble), `moth_throw`, `moth_land` (glass). Act `wake_lavender`: lid off, a long boil.
**Icon.** A three-legged kettle with a green bubble rising.
**Worth.** 19 %, 20 · 51, 15 · a 63 with 36 and 132, aim 79 · awake +48 (m) → `[23, 40, 65, 112, 117, 208, 212]`. Bot as today.
**Model.** ROCK.moss, ROOF.violet, LIGHT.wild. Silhouette: a round belly on three legs.
1 a black iron kettle 1.5 wide on three stones, green glow from within, a bent ladle · 2 under a crooked wooden roof on two posts, herbs hang and sway, bottles on a shelf · 3 the kettle hangs in chains **from nothing**, three green flames under it, a small crooked witch's tower behind with one lit window · a a rack of bottles and a sling that throws them · b a tall chimney with a violet hat that breathes in and out · awake: **the kettle is a well**, 2.2 wide, with a whirl in it; something large turns over in there once in a while and is never seen.
**When it fires**: kettle swells 6 %, lets go of one bubble that bursts into the cloud.

---

### 6.8 `toybox` · Knights' Hall / Ridderhall

| | EN | NO |
|---|---|---|
| role | Holds monsters up | Holder igjen |
| text | Knights come out and hold one monster each, for a few seconds. The rest squeeze past. | Riddere kommer ut og holder igjen ett monster hver, noen sekunder. Resten smetter forbi. |
| a | **Iron Champion** · One knight in full plate. He has been looking forward to this. | **Jernkjempe** · Én ridder i full rustning. Han har gledet seg til dette. |
| b | **War Drums** · A whole company, with a drum. Everyone nearby works faster. | **Krigstrommer** · En hel tropp med tromme. Alle i nærheten jobber fortere. |
| Awakening | **Cavalry** · Every {n} seconds three riders go up the road, against the current. | **Rytterangrep** · Hvert {n}. sekund rir tre ryttere opp veien, mot strømmen. |
| way 1 | **Shield Wall** · They hold on for {t} seconds longer, and hit a little less hard. | **Skjoldborg** · De holder fast {t} sekunder lenger, men slår litt svakere. |
| way 2 | **Outriders** · They walk {n} steps further up the road to meet them. | **Fortropp** · De går {n} skritt lenger opp veien for å møte dem. |
| signature | Each rider leaves a knight behind, who stays and fights for {t} seconds. | Hver rytter setter igjen en ridder som blir og slåss i {t} sekunder. |

| | cost | range | period | count | hp | dmg | other |
|---|---|---|---|---|---|---|---|
| 1 | 85 | 6.8 | .9 | 3 | 130 | 14 | back after 5 s |
| 2 | 75 | 7.1 | .9 | 3 | 235 | 25 | |
| 3 | 115 | 7.4 | .9 | 4 | 340 | 34 | |
| a | 200 | 8 | 1.1 | 1 | 1900 | 150 | blow r 2, ap 10, back after 14 s |
| b | 200 | 8 | .85 | 5 | 290 | 34 | rate .2 to neighbours |
| awake | 460 | as the branch | | | ×1.25 | ×1.25 | act every 18 s |

**Does.** As today. Ground, std. No element.
**Act.** Three riders (`soldier` kind `rider`, one at a time each .4 s) from 6 u on the Hearth's side of the hall's post, 30 u against the traffic at 13 u/s, half width 1.9: each hits everyone on the ground once: **230**, ap 10, stun .6, knock 1, but riders take one and the same monster back 6 u in all. Nobody can stop or bite them. Uses the stag's `run`.
**Ways.** 1: `GRIP.hold` +1.5 s (`{t}`), dmg −15 %. 2: post 4 u (`{n}`) nearer the gate. **Signature**: where each ride ends, a knight as level 3, 10 s (`{t}`). **Regalia**: gold helmets, cloaks in the owner's colour.
**Kinds.** soldiers `tin` → knight, `nutcracker` → champion, `drummer` keep ids; new `rider`.
**Sound.** `toy_march` (mail and boots), soldier blows as today. Act `wake_toybox`: one horn, then hooves that pass from left to right.
**Icon.** A shield with a helmet over it.
**Worth.** 15 %, 17 · 26, 8 · a 48, 8 · awake +35 (m) → `[25, 43, 67, 118, 112, 208, 198]`. Bot as today.
**Model.** ROCK.moon, ROOF.royal, LIGHT.amber. Silhouette: a broad house with a steep roof and a large door.
1 a guardhouse with one arched door and a shield over it, 1.9 high · 2 longer, two small towers, a weapon rack outside, a flag that waves · 3 a hall with a stained window, torches, the crest over the door **floats** and turns · a a statue of the champion sits in front, on a throne, and is empty while he is out · b two great drums on the roof that beat in time with what goes on · awake: **a bridge of light** runs from the door to the road; horses' heads of stone on the gable look up when the riders go.
**When it works**: door opens, warm light falls out, a knight steps through; 3 small puffs of dust.

---

### 6.9 `musicbox` · Bell Shrine / Klokkehov

| | EN | NO |
|---|---|---|
| role | Helps the others | Hjelper de andre |
| text | Towers that hear the bell keep better time. So do Wardens. | Tårn som hører klokka, holder takten bedre. Det gjør voktere også. |
| a | **Battle Bell** · Faster still. It is hard to stand still beside it. | **Stridsklokke** · Enda raskere. Det er vanskelig å stå i ro ved siden av den. |
| b | **Evensong** · Every so often a few monsters lie down and sleep. | **Kveldssang** · Med jevne mellomrom legger noen monstre seg ned og sover. |
| Awakening | **The Great Bell** · Every {n} seconds it strikes once, and for {t} seconds all towers that hear it work as if it were a race. | **Storklokka** · Hvert {n}. sekund slår den ett slag, og i {t} sekunder jobber alle tårn som hører den, som om det var et kappløp. |
| way 1 | **Close Harmony** · Much stronger for the two nearest, a little weaker for the rest. | **Tett klang** · Mye sterkere for de to nærmeste, litt svakere for resten. |
| way 2 | **Carries Far** · Heard {n} steps further. | **Bærer langt** · Høres {n} skritt lenger. |
| signature | The stroke shakes all stuck towers loose. | Slaget rister løs alle tårn som sitter fast. |

| | cost | range | rate | bow | other |
|---|---|---|---|---|---|
| 1 | 70 | 8 | .30 | .15 | |
| 2 | 60 | 8.8 | .47 | .22 | |
| 3 | 90 | 9.6 | .66 | .30 | |
| a | 160 | 11 | 1.2 | .55 | |
| b | 160 | 11 | .66 | .30 | every 6 s, 9 monsters sleep 2.8 s |
| awake | 360 | as the branch | ×1.15 | ×1.15 | act every 15 s |

**Does.** As today: only the strongest bell counts for each tower. Std, no attack, no element.
**Act.** Needs a monster in range. Towers in range: +1.5 to the rate for 8 s (the cap of 2.6 is 4.0 meanwhile, and the cooldown that runs is counted with it); monsters in range: stun .9 s.
**Ways.** 1: two nearest ×1.3, others ×.85. 2: +2.0 (`{n}` = 2), rate −.04. **Signature** as written, and their timers of the jam are cleared. **Regalia**: gold bell rope, ribbons in the owner's colour.
**Sound.** `musicPulse`'s bell, one of three notes in the key of the music. Act `wake_musicbox`: one stroke, 4 s, everything else ducks by 4 dB.
**Icon.** A bell in an open arch.
**Worth.** 11 %, 15 · 25, 10 · a 47, 10 · awake +25 (r) → `[12, 23, 38, 76, 77, 150, 146]`. Bot as today: most neighbours.
**Model.** ROCK.moon, ROOF.teal, LIGHT.amber. Silhouette: a gate with a curved roof, and a bell in it.
1 two stone posts and a curved beam, one bronze bell · 2 a real shrine roof in teal with upturned corners, paper-thin strips of cloth that sway, a rope · 3 two roofs over each other, the bell hangs **freely in the air** between, small lanterns · a three bells of different size that swing in turn · b the bell lies in clouds, a silver crescent over the roof, blue light · awake: **a bell of gold as tall as the shrine was**, half transparent, that is only seen whole when it strikes; rings of light go out to every tower that hears it, one line each.
**When it works**: bell swings once per 2 s; neighbours' gems blink with it.

---

### 6.10 `moneybox` · Gnome Mine / Nissegruve

| | EN | NO |
|---|---|---|
| role | Income | Inntekt |
| text | Gnomes dig, and hand over after every wave. They want to be left alone. | Nisser graver, og leverer etter hver bølge. De vil helst være i fred. |
| a | **The Hoard** · Also pays interest on whatever you have not spent. | **Skattkista** · Gir også rente av det du ikke har brukt. |
| b | **Coin Snatchers** · Fetch coins by themselves. Monsters nearby are worth more. | **Myntsankere** · Henter mynter på egen hånd. Monstre i nærheten er mer verdt. |
| Awakening | **Motherlode** · Every {n} seconds they find something large, and throw it at the largest monster. There is money in it. | **Hovedåra** · Hvert {n}. sekund finner de noe stort og kaster det på det største monsteret. Det er penger i det. |
| way 1 | **Overtime** · Pays {p} % more after a wave you called early. Otherwise a little less. | **Overtid** · Gir {p} % mer etter en bølge du har kalt inn tidlig. Ellers litt mindre. |
| way 2 | **Deeper and Deeper** · A little less now, {n} coins more for every wave it has stood. | **Dypere og dypere** · Litt mindre nå, {n} mynter mer for hver bølge den har stått. |
| signature | Once a wave they find something that lies on the ground as a chest of coins. | Én gang i hver bølge finner de noe som blir liggende som en kiste med mynter. |

| | cost | income | other |
|---|---|---|---|
| 1 | 80 | 22 | |
| 2 | 60 | 38 | |
| 3 | 90 | 58 | |
| a | 130 | 69 | interest 10 %, at most 70 |
| b | 140 | 58 | range 11, bounty +40 %, pulls coins |
| awake | 320 | ×1.25 | act every 20 s |

**Does.** As today. Each further mine pays ×.65. Std, no attack, no element.
**Act.** A nugget to the largest monster on the whole island, flight .9 s: **520** within 1.8, ap 20, and **8** coins lie there (paid at once if nobody can reach the place; part of what a mine earns, so outside the purse of 7.3).
**Ways.** 1: +45 % / −8 %. 2: −5 now, +1.5 per wave stood, at most +18. **Signature**: 25 coins as one `bigcoin`, at the mine. **Regalia**: gold rails, caps in the owner's colour.
**Kinds.** projectile `nugget`.
**Sound.** `coin_rain`, small picks now and then (every 6 to 14 s, `LIMIT` 1). Act `wake_moneybox`: a cheer, far down, a whistle, a clonk.
**Icon.** A red pointed hat over a mine door.
**Worth.** Coins are not seen by the tool; as today about even after four waves. Act alone 21 % → `[16, 23, 32, 40, 46, 90, 96]`. Bot as today: early or not at all; never awakened before wave 60 %.
**Model.** ROCK.moss, ROOF.crimson, LIGHT.amber. Silhouette: a tall red hat standing on the ground.
1 a mine door of beams in a small mound, over it a pointed red roof like a hat, a lantern · 2 rails and a cart with gold that goes out and in, smoke from a pipe in the hat · 3 two hats, a water wheel that turns, gold veins in the mound that glow; one nugget **floats** over the door · a a heap of coins bursts out of the door and grows with what you have saved (`ramp`) · b small gnomes with nets on sticks sit on the roof and go out as streaks of light after coins · awake: **the hill has opened**: a cleft with gold light from the deep, a crane that lifts the nugget up during the last three seconds before it is thrown.

### 6.11 `falcon` · Falcon Loft / Falkeloft

| | EN | NO |
|---|---|---|
| role | Flyers only | Bare flygende |
| text | Hunts everything with wings, and nothing else. Cheap to feed. | Jakter på alt med vinger, og ikke noe annet. Billig i drift. |
| a | **Gyrfalcons** · A pair of large ones. What they take comes down to the ground. | **Jaktfalker** · Et par store. Det de tar, må ned på bakken. |
| b | **Falcon Eyes** · Four birds that point out the target. Flyers take more damage from everybody. | **Falkeøyne** · Fire fugler som peker ut målet. Flygende tar mer skade av alle. |
| Awakening | **The Sky Queen** · Every {n} seconds she sweeps the sky and brings all of them down. No wings about? She finds something else. | **Himmeldronninga** · Hvert {n}. sekund feier hun over himmelen og tar alle med seg ned. Ingen vinger å se? Da finner hun noe annet. |
| way 1 | **Retrievers** · When nothing flies, the birds fetch coins, up to {n} in each wave. | **Hentefugler** · Når ingenting flyr, henter fuglene mynter, opptil {n} i hver bølge. |
| way 2 | **Riders First** · Go for those that attack towers and soldiers, and hit them {p} % harder. | **Ryttere først** · Tar dem som går løs på tårn og soldater først, og treffer dem {p} % hardere. |
| signature | The queen has brought her mate. He comes a second later. | Dronninga har tatt med seg maken. Han kommer et sekund etter. |

| | cost | range | period (each bird) | count | dmg | other |
|---|---|---|---|---|---|---|
| 1 | 35 | 13 | 1.5 | 1 | 26 | |
| 2 | 30 | 14 | 1.4 | 2 | 32 | |
| 3 | 55 | 15 | 1.3 | 3 | 42 | |
| a | 110 | 16 | 1.7 | 2 | 200 | ap 12, brings down 2.2 s |
| b | 110 | 16 | 1.3 | 4 | 44 | flyers in range take +30 % from all (`brittle`) |
| awake | 320 | as the branch | | | ×1.25 | act every 12 s |

**Does.** 1. Every `period / count` a bird is thrown at a flyer in range: the one with least way left, but not the same as the bird before it if there is another. 2. It is a homing shot: `falcon`, 28 u/s, never misses, strikes, and goes home as a picture only. 3. **Nobody who walks is a target, unless somebody has thrown them into the air.** The test is one line, `inAir(m)` in `states.ts`: a kind with `alt > 0` (also when it has been brought down: it may be finished), or a walker with `EF.LOW` (lifted). A bird that is on its way when they land still hits, if it arrives within .6 s. 4. Balloons: +50 % damage (cloth). Air only, std. No element. Mode First or Strongest.
Brings down: `bringDown(m, 2.2)` (heroes.md 2.2), bosses at most as there.
**Act.** With flyers within range × 1.3: **320** to all of them, ap 20, and down for 2 s. Without: **510** to the strongest on the ground within the same, ap 20. Never waits while a wave is on.
**Ways.** 1: no flyer in range for 2 s: one coin at a time within range, each 1.2 s, at most 8 a wave, paid on arrival. 2: `hornet wyvern balloon hawkmoth dragon` first, `{p}` = 25; the others 8 % weaker. **Signature**: again 1.0 s later for half. **Regalia**: small gold hoods, jesses in the owner's colour.
**Kinds.** projectile `falcon` (airOnly by the tower's own choice).
**Sound.** `falcon_out` (one wing beat, two notes of a cry, `LIMIT` `[.12, 2]`), `falcon_hit` (dry slap). Act `wake_falcon`: a long cry with echo, wind.
**Icon.** A falcon's head in profile under a small roof.
**Worth.** In the air 20 % at level 1 for 35 coins, 56 at 3, 111 for a, 106 for b (m). On the ground nothing. Averaged over traffic 4 to 17 % → `[9, 15, 27, 54, 52, 98, 96]` × the share of flyers still to come / .2 (at most 2.5, 0 if none). Act +34 (m).
**Bot.** One as soon as the coming two waves have flyers worth 1.5 or more and `airCover` is thin; a second above 35 % air. Any plot whose range covers the flyers' line, the worst one for other towers first: its reach is long, and the good plots are for those who need them.
**Model.** ROCK.moon with TIMBER, ROOF.teal, LIGHT.aether. Silhouette: a tall thin mast with a small house on top. Muzzle height 3.0, 3.5, 4.0.
1 a mast on a stone foot, a perch with a basket, one bird in brown and cream sitting, looks about · 2 a small house with an open front and a teal hat, ladder, a second perch, a long streamer · 3 three perches round an open tower, the roof floats a hand's breadth up, feathers fall slowly · a one broad perch like an altar between two stone wings; the two birds are white and as large as a child · b four thin masts with glass eyes of aether that turn toward the nearest flyer · awake: **the queen herself**, wings 3.4 u, white with gold tips, sits with half spread wings and lifts her head when something flies.
Birds on perch are missing while they are out: 1 per shot in flight.

---

### 6.12 `brazier` · Flame Gate / Flammeport

| | EN | NO |
|---|---|---|
| role | Fire, close range | Ild på kort hold |
| text | Breathes fire in a broad cone. Stands beside the road, or right across it. | Puster ild i en bred kjegle. Står ved siden av veien, eller midt over den. |
| a | **Dragon's Mouth** · A narrow flame that reaches far. | **Dragegap** · En smal flamme som når langt. |
| b | **Line of Fire** · Draws a line of fire across the road. Nobody gets past without being warmed. | **Ildlinja** · Trekker en strek av ild tvers over veien. Ingen kommer forbi uten å bli varm. |
| Awakening | **Wall of Flame** · Every {n} seconds a wall of fire rolls up the road. | **Flammevegg** · Hvert {n}. sekund ruller en vegg av ild oppover veien. |
| way 1 | **Bellows** · The flame grows for as long as it may go on. It starts a little smaller. | **Blåsebelg** · Flammen vokser så lenge den får holde på. Den begynner litt mindre. |
| way 2 | **Pilot Light** · After three seconds of rest, the first one in gets all of it. | **Vaktbluss** · Etter tre sekunders hvile får den første som kommer, alt på én gang. |
| signature | The road burns behind the wall. | Veien brenner etter veggen. |

| | cost | range | arc | dps | other |
|---|---|---|---|---|---|
| 1 | 75 | 6 | 70° | 15 | |
| 2 | 65 | 6.3 | 74° | 26 | |
| 3 | 100 | 6.6 | 78° | 41 | |
| a | 175 | 9.5 | 40° | 84 | ap 6 |
| b | 170 | 6.6 | 78° | 41 | a strip of fire across the road every 5 s: 90 to whoever crosses it, then 20 a second for 3 s |
| awake | 440 | as the branch | | ×1.25 | act every 14 s |

**Does.** 1. Turns (at .16 a step) toward the first on the ground in range. 2. While somebody is there, everybody inside the cone takes `dps · .1` every 3 steps (armour as for `dot`), and burns: 12 % of `dps` for 1.5 s after, does not pile up with itself. 3. No target: pilot flame only. Ground. **Plot `both`**: on a road plot it is a gate that monsters walk under. It blocks nobody, cannot be bitten and has no health. Element **fire**. Hits shades it cannot see. Does not choose by mode.
b: the cone goes on as at level 3. Every 5 s, as long as somebody is on the ground within range × 1.5: a strip across the road (`fire` zone, 3.8 long, .6 half width, 5 s) at the point within range that the nearest of them has yet to pass. The same strip hits the same monster once; ap 4; jumping ones too.
Against a knight the fire comes from the gate itself: standing over the road it burns the door first and the back afterwards.
**Act.** From 3 u on the Hearth's side of its point of the road, 17 u against the traffic at 8 u/s, half width 1.9, ground: **780** once, burns 20 a second for 3 s. Waits for anybody on the ground within range × 1.6.
**Ways.** 1: ×.85 at first, +12 % a second to ×1.35, falls back in 1.5 s. 2: 3.5 × `dps` at once to the first one, cone, each rest. **Signature**: `fire` zones along the same 17 u, 4 s, 30 a second. **Regalia**: gold horns, a strip of cloth in the owner's colour on each post.
**Kinds.** HitSrc `fire`. Draws `flame` in a cone: 14 a second, one `RB.LIGHT` in the middle.
**Sound.** `loop_fire` (one loop for all, volume by how many burn), `fire_lick` when it starts. Act `wake_brazier`: a breath in, then a front of fire that goes past.
**Icon.** Two horns with a flame between them.
**Worth.** 10 to 12 %, 12 to 15 · 26, 10 · a 58, b aim 46 (the ring of before gave 42) · awake +32 (m) → `[20, 34, 54, 101, 99, 172, 168]`. Against goblins ×1.3 on top.
**Bot.** Only where at least 7 u of road lie within its range (`coverNear(plot, range)`, the same count as `cover` with the tower's own reach); weight × that / 8. Road plot only when no wall is planned there.
**Model.** ROCK.basalt, CLOTH.ember, LIGHT.ember. Silhouette: two horns that bend toward each other over an opening.
1 two bent horns of dark stone 1.7 high, a bowl of coals between · 2 the horns meet, a dragon's head of stone hangs in the middle and turns, chains · 3 gold bands, teeth, the head has come **loose** and floats in the gate, sparks rise · a one large dragon's head on a long neck of stone, mouth open, throat glows · b a broad stone threshold reaches from the gate to the road, with eight small heads in it; the strip of fire runs out of their mouths · awake: **the head is alive**: eyes that see, smoke from the nostrils, the flame is white at the root.
On a road plot the same gate stands across the road: the posts go out to 1.9 on each side (`span` 3.8), plinths as two halves. That is the only tower with two builds of its foot (`Design` key `brazier:road`).

---

### 6.13 `roost` · Dragon Roost / Dragerede

| | EN | NO |
|---|---|---|
| role | Fire along the road | Ild langs veien |
| text | A small dragon. Flies out, breathes fire along the road and comes home again. | En liten drage. Flyr ut, puster ild langs veien og kommer hjem igjen. |
| a | **The Old One** · One great dragon, one long flight. The road burns afterwards. | **Den gamle** · Én stor drage, én lang tur. Veien brenner etterpå. |
| b | **Two Sisters** · They take turns, and they are never far away. | **To søstre** · De bytter på, og de er aldri langt unna. |
| Awakening | **The Mother Comes** · Every {n} seconds the whole road gets to know whose children these are. | **Mora kommer** · Hvert {n}. sekund får hele veien vite hvem sine unger dette er. |
| way 1 | **Low Pass** · Flies so low that flyers go down with it. | **Lavt over** · Flyr så lavt at flygende blir med ned. |
| way 2 | **Hot Temper** · Burns longer, but stings a little less at first. | **Varmt gemytt** · Brenner lenger, men svir litt mindre med en gang. |
| signature | When the mother has passed, the young ones fly straight after her. | Når mora har passert, flyr ungene rett etter henne. |

| | cost | range | period | dmg | length (`count`) | half width (`radius`) | other |
|---|---|---|---|---|---|---|---|
| 1 | 110 | 11 | 7 | 44 | 9 | 1.6 | |
| 2 | 95 | 11.5 | 6.6 | 76 | 10 | 1.7 | |
| 3 | 145 | 12 | 6.2 | 112 | 11 | 1.8 | |
| a | 225 | 13 | 6.5 | 140 | 16 | 2.0 | road burns 20 a second, 3.5 s |
| b | 220 | 13 | 2.2 | 78 | 6 | 1.6 | in turn, each every 4.4 s |
| awake | 540 | as the branch | | ×1.25 | | | act every 20 s |

**Does.** 1. When ready: looks at all roads **and flyers' lines** with somebody on them. For each of those who could be the first in the pass: stretch of `count` u behind them, middle within `range`. Value = Σ min(4, .5 + health / dmg), a little more near the Hearth. Best wins. 2. Takes off, .5 s. 3. From the Hearth's end of the stretch against the traffic at 9 u/s. Everyone within `radius`, on the ground and up to 2.6 in the air, takes `dmg` once, ap 6, and burns 6 % of it a second for 3 s. 4. Home again. It cannot be shot, and it does not turn round for anybody. One dragon fire on each monster: it does not pile up with other fires, and the hotter one goes on. The road burns 20 a second, however many patches lie over each other. Air and ground, std. Element **fire**. No mode: it takes the longest queue.
**Act.** A dragon of 7 u between the wing tips flies the whole of the fullest road from the Hearth to the gate at 24 u/s, half width 2.4: **620**, ap 15, burns 30 a second for 3 s. Air too.
**Ways.** 1: `bringDown` 1.2 s for flyers it hits, no more often than every 6 s on the same. 2: first hit −15 %, burning ×2.5 and 4.5 s. **Signature**: cooldown to 0 and the next pass is as long again. **Regalia**: gold in the hoard, a ribbon in the owner's colour round each neck.
**Kinds.** **Zone** `drake` (moving): `{ kind, x, z, r, s, to, path, v, t }`; the host moves it along `path`, the picture draws a dragon at it (`poseDrake`) with `fly` 1 and fire from its mouth. Guests move it themselves between updates. `zones` get `path` and `v` (also used by `ball`, `flamewall`).
**Sound.** `drake_out` (two wing beats and a small cry), `drake_fire` (a hoarse breath, .6 s). Act `wake_roost`: the same cry an octave and a half lower, from far off, then over one's head.
**Icon.** A small dragon curled round a rock, one eye open.
**Worth.** 21 %, 17 · 63, 14 · a 113 with 165, aim 97 · b 86, 11 · awake +73 (m). Strong in rows; weakest per coin of all against a lone quick one → `[29, 49, 82, 143, 141, 258, 250]`.
**Bot.** Plot with the longest road within range, far from the gate. Not as one of the first three.
**Model.** Done in `toys/roost.ts` and `drake.ts` (`HIDE.dusk`, for b also `HIDE.tide`, the mother `HIDE.flame` at ×2.6). ROCK.basalt, CLOTH.ember, LIGHT.ember. `FLIGHT` 4.2 s fits: the real path replaces `flightPath`. Own thing when awake: the mother's claw marks go round the rock, and an egg as large as a hero lies in the nest, warm.

---

### 6.14 `wind` · Wind Shrine / Vindhov

| | EN | NO |
|---|---|---|
| role | Pushes back, brings wings down | Dytter tilbake, tar ned vinger |
| text | A gust now and then. It pushes them back along the road, and whatever flies has to walk for a while. | Et vindkast nå og da. Det dytter dem bakover på veien, og det som flyr, må gå en stund. |
| a | **Whirlwind** · Lets a whirlwind go. It walks up the road and takes everybody it meets a little way back. | **Virvelvind** · Slipper løs en virvelvind. Den går oppover veien og tar med seg alle den møter et stykke tilbake. |
| b | **Downdraught** · Nothing flies near it. They can walk like other people. | **Fallvind** · Ingenting flyr i nærheten. De får gå som folk flest. |
| Awakening | **The North Wind** · Every {n} seconds the door in the north is opened. | **Nordavinden** · Hvert {n}. sekund går døra i nord opp. |
| way 1 | **At Your Back** · Wardens near it run faster, and are ready to dash again sooner. | **Vind i ryggen** · Voktere i nærheten løper fortere og kan bykse igjen tidligere. |
| way 2 | **Cold Front** · Whoever has been pushed walks more slowly for a while. | **Kaldfront** · Den som er blitt dyttet, går saktere en stund. |
| signature | After the North Wind nobody runs for a while, and nobody flies. | Etter nordavinden er det ingen som løper på en stund, og ingen som flyr. |

| | cost | range | arc | period | dmg | push | down (`stun`) | other |
|---|---|---|---|---|---|---|---|---|
| 1 | 80 | 8 | 60° | 4.2 | 14 | 2.0 | 1.4 | |
| 2 | 65 | 8.5 | 64° | 3.9 | 24 | 2.5 | 1.7 | |
| 3 | 100 | 9 | 68° | 3.6 | 38 | 3.0 | 2.0 | |
| a | 175 | 9.5 | | 3.6 | 46 | 2.8 | 2.0 | the whirlwind walks 11 u, half width 1.7 |
| b | 170 | 10.5 | 360° | 3.6 | 38 | 2.2 | always | flyers in range at 85 % speed besides |
| awake | 430 | as the branch | | | ×1.25 | | | act every 18 s |

**Does.** 1. Every `period` toward the first in range (the first **flyer**, if there is one). 2. Everyone in the cone: `dmg` (src `spark`, ap 2), `putBack(m, push)` along their own road (heavy ones ×.4, bosses ×.12 as `knock`), the same monster no more than once in 3 s by any shrine. A gust pushes in full until the same monster has been taken back 16 u in all, then 35 % until 24 u, then not at all. 3. Flyers: `bringDown` for `stun` seconds: at .3 above the ground, on at 60 % speed in their own line (the 40 % of heroes.md is for abilities; a shrine is gentler because it comes back). Bosses at most 2 s, then 12 s rest. Air and ground, std. Element **storm**.
a: no cone. From the point of the road that the first one in range (the first flyer, if there is one: then from under it) is about to pass: `twister` zone, 11 u against the traffic at 7 u/s, half width 1.7, height 4. Each one it meets, once: `dmg`, `push`, flyers down. So it stands best where the road comes straight at it.
b: flyers inside the range are down for as long as they are there. Presses down more than back.
**Act.** Needs three in range × 2. All of them: **300**, ap 5, back 6 u (bosses .7), flyers down 3 s. Counts as one cast for the rule of 4 u.
**Ways.** 1: within 8 u: speed +12 %, dash ready 25 % sooner. 2: 78 % speed for 2 s. **Signature**: 4 s for all that were hit: 60 % speed at most, flyers stay down 5 s. **Regalia**: gold vanes, a long streamer in the owner's colour.
**Kinds.** event `{ e: 'tower', k: 'gust', id, x, z, x2, z2, r }`: from x, z toward x2, z2 (the end of the middle line); all round when the branch says so.
**Sound.** `gust` (soft start, a hollow whistle on top, `LIMIT` `[.25, 2]`). Act `wake_wind`: a door, and then all of it.
**Icon.** Three curved strokes of wind from a small gate.
**Worth.** 14 %, 17 · 30, 11 · a 84, b 77 with the old pushes, aim 64 and 62 · awake +36 (m) → `[20, 34, 55, 102, 99, 176, 172]`. Best next to thimble, titan, toybox: for them every flyer that walks is a new customer.
**Bot.** Beside towers that only reach the ground when the next waves have flyers (bonus 1.5), else two thirds of the way along.
**Model.** ROCK.moon, ROOF.teal, LIGHT.aether with storm gems in the base. Silhouette: a light gate with sails, nothing in the middle.
1 two thin posts and a cross beam, three strips of cloth, a ball of moving air between · 2 a round platform, four vanes that turn, a small teal roof · 3 the roof is gone up in the air and **turns by itself**; between the posts one sees a piece of another sky · a a slow funnel of wind and leaves stands in the gate, 2 u high; it leaves, and a new one gathers · b a heavy gold disc hangs over it face down; the grass is pressed flat all around · awake: **a door of stone** stands free in the air, closed, white light round its edges; it opens in the act.

---

### 6.15 `titan` · Titan's Fist / Jotunneve

| | EN | NO |
|---|---|---|
| role | Shakes the ground | Rister bakken |
| text | An arm of stone that strikes the ground. Everyone on their feet nearby notices. | En arm av stein som slår i bakken. Alle som står på beina i nærheten, merker det. |
| a | **Mountain King** · Waits for a crowd, or for somebody large. The more of them, the harder he strikes, and armour cracks with it. | **Bergekongen** · Venter på en flokk, eller på én stor. Jo flere, jo hardere slår han, og panseret sprekker på kjøpet. |
| b | **Shock Waves** · The blow runs on along the road, in both directions. | **Sjokkbølger** · Slaget løper videre langs veien, i begge retninger. |
| Awakening | **The Giant Wakes** · Every {n} seconds he tries to get up. | **Jotunen våkner** · Hvert {n}. sekund prøver han å reise seg. |
| way 1 | **Slow and Heavy** · Strikes less often, and a good deal harder. | **Tung hånd** · Slår sjeldnere, og en god del hardere. |
| way 2 | **Impatient** · Strikes at once when {n} are standing there. | **Utålmodig** · Slår med en gang når det står {n} der. |
| signature | He has another hand. | Han har en hånd til. |

| | cost | range | period | dmg | stun | ap | other |
|---|---|---|---|---|---|---|---|
| 1 | 90 | 5.2 | 3.4 | 46 | .35 | 5 | |
| 2 | 80 | 5.5 | 3.2 | 78 | .4 | 5 | |
| 3 | 125 | 5.8 | 3.0 | 120 | .5 | 5 | |
| a | 205 | 7.2 | 3.2 | 165 | .6 | 14 | +12 % for each one standing there, at most +100 %; those hit take +20 % for 4 s (`brittle`) |
| b | 200 | 5.8 | 2.8 | 170 | .5 | 5 | waves 12 u both ways, 75 %, stun .3 |
| awake | 480 | as the branch | | ×1.25 | | | act every 18 s |

**Does.** 1. Somebody on the ground in range and it is ready: wind-up .35 s, then `dmg` to **everybody** on the ground within `range`, the same at the rim as in the middle. 2. Those that are **burrowed** too, and they come up. Flyers that have been brought down too. 3. Otherwise it rests. Ground, std. No element. No direction: a door does not help.
a: strikes when **four** stand in the ring (a large one counts as four), or when the first of them is about to walk out of it, so that nobody passes for free. With four there 244, with nine or more 330.
b: waves from the nearest point of the road, half width 1.6, 11 u/s, those already hit by the blow not again.
**Act.** Radius × 1.6: **1150**, ap 30, stun 1.6, back 2 u. Falls off to 70 % at the rim.
**Ways.** 1: period +28 %, dmg +38 %. 2: with 5 inside (`{n}`) and at least 60 % of the cooldown gone; blows with fewer than 5 are 8 % weaker. **Signature**: a second fist 1.0 s later at half, behind the tower's other side, same circle. **Regalia**: a gold ring on the finger with a stone in the owner's colour.
**Kinds.** HitSrc `blast`. Event `{ e: 'tower', k: 'quake', x, z, r }`; for the waves of b a second one with x2, z2 per direction.
**Sound.** `titan_hit` (stone on earth, tail of gravel, `LIMIT` `[.12, 2]`), `stone_up` when the arm rises. Act `wake_titan`: a voice that is too low to be words, then the blow.
**Icon.** A stone fist, from the front.
**Worth.** 11 %, 12 · 28, 8.5 · a 56, b 45 with 185 and 138, aim 66 and 56 · awake +36 with 900 (m). Per coin low in the open, double inside a bend with 14 u of road → `[23, 39, 65, 120, 116, 210, 200]`.
**Bot.** As brazier: `coverNear` with its range, at least 7 u; weight × that / 9.
**Model.** ROCK.moss, no roof, LIGHT.amber in the cracks. Silhouette: a forearm out of the ground, fist on top.
1 a fist of rough stone on a wrist, 1.9 high, grass on the knuckles · 2 a forearm with a bracelet of carved stone, cracks that glow before a blow · 3 the arm stands in a ring of broken floor, gold on the bracelet, small stones **float** around the fist and fall with it · a a fist twice as wide with a crown of rock on the knuckles · b an open hand that slaps, with rings in the ground that are always faintly there · awake: **half a face** has come up beside the arm: brow, one eye that is mostly shut, a nose with a birch on it. It opens the eye in the act.
**When it strikes**: up .35 s, down in .08 s, `groundWave` to the full range (the picture is the range), `D.CRACK` 1.6, camera shake .08 within 12 u.

---

### 6.16 `runes` · Rune Stones / Runesteiner

| | EN | NO |
|---|---|---|
| role | Traps on the road | Feller på veien |
| text | Writes runes on the road. They wait until somebody steps on them. Works between waves as well. | Skriver runer på veien. De venter til noen tråkker på dem. Jobber mellom bølgene også. |
| a | **Thunder Runes** · More of them, and whoever is close stands still for a moment. | **Tordenruner** · Flere av dem, og den som er nær, blir stående et øyeblikk. |
| b | **The Great Rune** · Two at most. Waits for somebody large, or for five at once. | **Storruna** · Høyst to. Venter på noen store, eller på fem på én gang. |
| Awakening | **The Long Sentence** · Every {n} seconds it writes the whole way, and reads it aloud. | **Den lange setningen** · Hvert {n}. sekund skriver det hele veien full, og leser høyt. |
| way 1 | **Old Writing** · Runes that have lain for {t} seconds hit {p} % harder. | **Gammel skrift** · Runer som har ligget i {t} sekunder, slår {p} % hardere. |
| way 2 | **First Page** · Writes as close to the gate as it can reach. | **Første side** · Skriver så nær porten som det rekker. |
| signature | Every word of it crackles for a while. | Hvert ord av den knitrer en stund etterpå. |

| | cost | range | period | dmg | radius | most (`cap`) | other |
|---|---|---|---|---|---|---|---|
| 1 | 80 | 9 | 2.8 | 56 | 2.0 | 4 | |
| 2 | 70 | 9.5 | 2.6 | 94 | 2.1 | 5 | |
| 3 | 105 | 10 | 2.4 | 140 | 2.2 | 6 | |
| a | 185 | 10.5 | 2.0 | 205 | 2.4 | 9 | stun .7 |
| b | 190 | 10.5 | 9 | 1150 | 3.6 | 2 | ap 20 |
| awake | 460 | as the branch | | ×1.25 | | | act every 16 s |

**Does.** 1. Every `period`, also in the calm, as long as fewer than `cap` lie there: one rune on a road point within range (points every 1.1 u, at least 6 from the gate and 2 from the Hearth, at least 1.2 × radius from its own and 1.6 from others'). Which one: by lot, the same on both sides of a change of host (`w.rng`). 2. Lies .8 s before it is live. 3. Somebody on the **ground** within .9 of it: goes off: `dmg` to all on the ground within `radius`, ap 4. 4. They stay until stepped on; taking the tower down takes them too. 5. Diggers under the earth do not step on them. Ground, std. Element **storm**.
b: trigger 1.6; only for a large one, a Crowned, a boss or 5 within its radius. Otherwise they walk over it and nothing happens.
**Act.** Fullest 14 u of road within range × 1.5: 8 runes light up from the far end, .14 s apart, each **360** within 2.0, ap 15, after .6 s.
**Ways.** 1: 10 s, 30 %. 2: always the free point farthest from the Hearth; `dmg` −4 %. **Signature**: `static` zone r 1.6, 3 s, 25 each half second on each of the eight. **Regalia**: the runes are written in the owner's colour with gold edges.
**Kinds.** **Zone** `rune` (r, `p`: 0 common, 1 great; `t` < .8 = not live). At most 18 from towers on the island: older towers wait.
**Sound.** `rune_lay` (chalk on stone, `LIMIT` `[.4, 1]`), `rune_go` (one plucked low string and a crack, `[.08, 3]`). Act `wake_runes`: eight notes in a row, the last one thunder.
**Icon.** A standing stone with one rune.
**Worth.** 9 %, 10 · 26, 9 · a 43 with 160, aim 55, b 40 · awake +49 (m). The tool starts with no runes lying; with a calm before the wave, as in the game, +15 to 25 % (r) → `[21, 35, 58, 107, 104, 200, 196]`.
**Bot.** Plot with most road; early in a run rather than late, two at most.
**Model.** ROCK.basalt, no roof, LIGHT.storm. Silhouette: three standing stones, uneven.
1 two stones, a flat one between them like a desk, one rune each that glows by turns · 2 three stones, moss, a ring of small ones · 3 the middle stone **hangs** a little over the ground, turns, runes run up it; a chisel of light writes in the air when a rune is laid · a five thin stones in a circle with sparks between · b one huge slab, 3.2 high, with one single rune as large as a door · awake: **a book of stone** opens over them, pages like slabs that turn by themselves, and the line it writes runs as light down to the road.

---

### 6.17 `orrery` · Orrery / Himmelur

| | EN | NO |
|---|---|---|
| role | Hits whoever crosses | Treffer den som krysser |
| text | Small cold moons in a ring around it. Whoever crosses the ring is hit, on the ground or in the air. | Små, kalde måner i ring rundt det. Den som krysser ringen, blir truffet, på bakken eller i lufta. |
| a | **Comets** · Two heavy ones in a wide ring. They do not look where they are going. | **Kometer** · To tunge i en vid ring. De ser seg ikke for. |
| b | **Belt of Stars** · Eight small ones that go out and in, like breath. | **Stjernebelte** · Åtte små som går ut og inn, som et åndedrag. |
| Awakening | **All in Line** · Every {n} seconds the moons stand in line, and then things fall down. | **Alle på linje** · Hvert {n}. sekund står månene på linje, og da faller det ned ting. |
| way 1 | **Inner Ring** · One more moon, close in. | **Indre ring** · Én måne til, tett innpå. |
| way 2 | **Ebb and Flow** · Whoever has been hit walks more slowly for a moment. | **Flo og fjære** · Den som er truffet, går saktere et øyeblikk. |
| signature | For a while afterwards everything goes round twice as fast. | En stund etterpå går alt rundt dobbelt så fort. |

| | cost | range (ring) | count | dmg | touch r | turns | other |
|---|---|---|---|---|---|---|---|
| 1 | 100 | 5.0 | 3 | 20 | .75 | 2.2 rad/s | |
| 2 | 85 | 5.3 | 4 | 32 | .75 | 2.1 | |
| 3 | 130 | 5.6 | 5 | 48 | .75 | 2.0 | |
| a | 215 | 8.0 | 2 | 175 | 1.15 | 1.4 | ap 10, knock 1, at most 3 u in all for each monster (one book with gusts and riders) |
| b | 210 | 2.0 to 6.5 | 8 | 76 | .75 | 1.7 | breathes in 10 s |
| awake | 500 | as the branch | | ×1.25 | | | act every 16 s |

**Does.** 1. `count` moons evenly on a circle round the tower, always, also in the calm (no harm then); speed `11 / range` u per second and radian × the tower's rate. 2. Anybody within `touch r` + own size of one takes `dmg`, ap 3, but the same monster at most every .4 s **from the same orrery** (`Mob.orb: number[]` by tower id, cleared with the wave). 3. Height: they follow the ground at .9 and rise to 2.2 when a flyer is within 1.5 of their way, so they always look as if they hit what they hit. 4. No target, no mode, never misses, never waits. Air and ground, std. Element **frost**. Jammed: they stand still and do nothing.
**Act.** The moons stop on one line for .5 s. Then six comets, .3 s apart, each at the thickest place within ring × 2: **240** within 2.2, ap 10, frost.
**Ways.** 1: one more at half the ring, 70 %. 2: 80 % speed for 1 s. **Signature**: ×2 speed for 4 s. **Regalia**: gold rings, one moon wears the owner's colour.
**Kinds.** No net cost: the angle is `ang(t)` of game time, rate changes sent as `Tower.ramp`.
**Sound.** `orb_hit` (a small cold glass note, one of five, `LIMIT` `[.06, 3]`), a very soft turning hum. Act `wake_orrery`: five notes that find the same chord, six falls.
**Icon.** A ball with two rings and a small moon.
**Worth.** 20 %, 18 · 50, 13 · a 78, b 48 (less than level 3: that is why b now has 76), aim 72 and 66 · awake +64 (m) → `[26, 43, 71, 128, 124, 232, 222]`.
**Bot.** Plot where most road lies between .8 and 1.15 × ring from it (`ringCover`), weight × that / 5. Not if under 3 u.
**Model.** ROCK.moon, ROOF.royal, LIGHT.frost. Silhouette: a column with wide thin rings, like a drawn planet.
1 a column 1.6 high with a blue glass ball, one gold ring; three moons of pale stone with ice on one side · 2 two rings at a slant, star signs on the column · 3 the ball has left the column and **floats**, three rings turn through each other, small stars blink · a a long arm of gold on each side that points at its comet; these have tails · b the rings open and close like a flower · awake: **a dark half globe of night sky** stands over it, 2.4 wide, with real constellations in it, and the moons come out of it.
Moons are drawn outside the model, one instanced mesh for all orreries, `c.trail` thin.

---

### 6.18 `moonwell` · Moonwell / Månebrønn

| | EN | NO |
|---|---|---|
| role | Heals, and gives Wardens their breath back | Helbreder, og gir voktere pusten tilbake |
| text | Mends walls and knights, gives the Hearth a little after every wave, and lets Wardens nearby use their abilities sooner. | Lapper hekker og riddere, gir Stjerneilden litt etter hver bølge, og lar voktere i nærheten bruke evnene igjen tidligere. |
| a | **Silver Spring** · Wardens near it hardly have to wait. Their great ability fills faster too. | **Sølvkilde** · Voktere i nærheten trenger nesten ikke å vente. Den store evnen fylles også fortere. |
| b | **Healing Rain** · Rains on everything that has been bitten. Stuck towers come loose much sooner. | **Legende regn** · Regner på alt som er blitt bitt. Tårn som sitter fast, løsner mye fortere. |
| Awakening | **Full Moon** · Every {n} seconds all Wardens get their breath back, wherever they are, and everything that stands is whole again. | **Fullmåne** · Hvert {n}. sekund får alle voktere pusten tilbake, hvor de enn er, og alt som står, er helt igjen. |
| way 1 | **Drink Deep** · Stand right beside it for two seconds, and you hit harder for a while. | **Drikk dypt** · Stå helt inntil i to sekunder, så slår du hardere en stund. |
| way 2 | **Moon Path** · Wardens near it walk faster. Walls mend a little faster too. | **Månesti** · Voktere i nærheten går fortere. Hekker gror også litt fortere. |
| signature | Once in every wave it catches the Hearth when it is about to go under half. | Én gang i hver bølge griper den inn når Stjerneilden er på vei under halvparten. |

| | cost | range | heals, each 4 s | Hearth after a wave | cooldowns run | jams fade | other |
|---|---|---|---|---|---|---|---|
| 1 | 75 | 9 | 4 % | +2 | +20 % | ×1.3 | |
| 2 | 65 | 10 | 5.5 % | +3 | +28 % | ×1.4 | |
| 3 | 95 | 11 | 7 % | +5 | +36 % | ×1.5 | |
| a | 150 | 12 | 7 % | +5 | +60 % | ×1.5 | great ability fills +30 % |
| b | 150 | 12 | 12 % | +8 | +36 % | ×2.5 | also in the calm |
| awake | 380 | as the branch | ×1.25 | ×1.25 | ×1.1 | | act every 25 s |

Fields: `hp` (percent), `income` (Hearth), `bow` (cooldowns), `rate` is **not** used (that is the bell's).
**Does.** 1. Every 4 s of a wave: soldiers, guards, walls within range get `hp` % of their full health. Nothing that is down gets up. 2. Wardens within range: a, b, c count down faster by `bow`. Two wells: the better one. 3. After each wave: Hearth + `income`, never over full; a second well gives half, a third nothing. 4. Jams on towers in range run out faster. Std, no attack. No element (light). `light: true`.
**Act.** All Wardens on the island: a, b, c −5 s. All walls and soldiers: full. All jams: gone. Hearth +2, at most +10 a wave.
**Ways.** 1: within 3 u for 2 s: +15 % weapon damage for 8 s. 2: speed +10 % in range; walls +1 % a second. **Signature**: the first time in a wave that the Hearth falls under 50 % from above: +5 at once; one that is low when the wave comes in gets nothing. **Regalia**: gold rim, water lilies in the owner's colour.
**Kinds.** event `{ e: 'tower', k: 'mend', x, z, r }`.
**Sound.** `well` (two drops and a soft chord, each 4 s, `LIMIT` `[3, 1]`). Act `wake_moonwell`: all strings hold their breath and let go.
**Icon.** A round well with the moon in the water.
**Worth.** Not seen by the tool (no walls, no Hearth there) except for the Warden: with `bow` .36 about 6 to 9 % of a board where the Warden does 40 %. Rest reckoned: a wall behind it lasts 1.6 times as long → `[12, 20, 33, 58, 57, 100, 102]` × (1 + walls in range · .35 + soldiers' halls · .25), × 1.4 when the Hearth has under 70 %.
**Bot.** One at most, where its range holds the most walls and halls and the place the bot fights from.
**Model.** ROCK.moon with CLOTH.ice, LIGHT.rose. Silhouette: low and round, the only tower one looks **down** into.
1 a ring of stone 1.9 wide, water that shines pale lilac, a small crescent on a bent rod · 2 steps down to it, two stone jars that pour, reeds · 3 the water rises in the middle as a slow pillar of drops that **float**; a silver crescent 1.2 wide hangs over · a a fountain with three streams into the air that come down as light · b a small cloud of its own, rain that is lit from below · awake: **a full moon 1.6 wide** has come down and hangs just over the water, with its own reflection; the whole range has moonlight on the ground.

---

### 6.19 `souls` · Soul Lantern / Sjelelykt

| | EN | NO |
|---|---|---|
| role | Pays back what falls | Betaler tilbake det som faller |
| text | Gathers a light from everyone who falls nearby, and sends it after the next ones. Sees those who hide. | Samler et lys fra alle som faller i nærheten, og sender det etter de neste. Ser dem som gjemmer seg. |
| a | **Ghost Watch** · Six lights become a knight. He does not remember what he is angry about. | **Gjengangere** · Seks lys blir til én ridder. Han husker ikke hva han er sint for. |
| b | **Fit to Burst** · Saves up, and gives somebody large all of it at once. | **Sprengfull** · Sparer opp, og gir en av de store alt på én gang. |
| Awakening | **All Hallows** · Every {n} seconds the largest stand quite still while their souls have a look around. | **Allehelgensnatt** · Hvert {n}. sekund står de største bom stille mens sjelene deres ser seg om. |
| way 1 | **Long Memory** · Gathers from {n} steps further away than it shoots. | **Langt minne** · Samler fra {n} skritt lenger unna enn den skyter. |
| way 2 | **Heavy Hearts** · Large ones and crowned ones give twice as many. Small ones only now and then. | **Tunge hjerter** · Store og kronede gir dobbelt så mange. Små bare av og til. |
| signature | A light that fells somebody comes back with company. | Et lys som feller noen, kommer tilbake med selskap. |

| | cost | range | period | dmg | holds (`cap`) | other |
|---|---|---|---|---|---|---|
| 1 | 90 | 9 | .45 | 30 | 20 | |
| 2 | 75 | 9.5 | .40 | 50 | 25 | |
| 3 | 120 | 10 | .36 | 84 | 30 | |
| a | 200 | 10.5 | .36 | 86 | 36 | 6 lights = a ghost: hp 560, 130 each .9 s, 14 s, at most 5 |
| b | 195 | 11 | | 98 | 30 | r 3.2, from 24 lights, or from 10 with a large one in range |
| awake | 430 | as the branch | | ×1.25 | | act every 16 s |

**Does.** 1. Whoever falls within range gives lights: 1 · small brood (`cost < .5`) ½ · large 6 · Crowned 5 · boss 20 · never more than it holds. The light flies to the lantern in .8 s. Two lanterns: the nearer one gets it. 2. One more every 2 s of a wave by itself. 3. Somebody in range and a light inside: one out every `period`, homing, 16 u/s, ap 4, at the first (if they fall meanwhile: at the next within 5). 4. What is left at the end of a wave stays. Air and ground, std. No element (light). `light: true`.
a: at 6, if there is room for a ghost and a road within reach: a ghost at the post instead (soldier `ghost`, holds one like a knight, needs no door).
b: throws all it has: number × `dmg` × .8 within 3.2 of the strongest, flight .6 s, ap 20.
**Act.** The 8 largest within range × 1.2: stand still 3 s (× cc for bosses) and take +50 % for 4 s (bosses +30 %). The lantern gets 20 lights.
**Ways.** 1: +4 (`{n}`). 2: ×2 for large and Crowned, every third of the others gives none. **Signature**: +2 lights; in b: 2 lights for each throw that fells somebody. **Regalia**: gold cage, ribbon in the owner's colour.
**Kinds.** projectile `soul`; soldier `ghost`; event `{ e: 'tower', k: 'soul', id, x, z, x2, z2 }` (x2, z2 the lantern). Lights inside = `Tower.ramp`.
**Sound.** `soul_in` (a breath, upwards, `LIMIT` `[.1, 2]`), `soul_out` (the same, downwards, `[.08, 3]`). Act `wake_souls`: a choir of four, far away, singing something cheerful too slowly.
**Icon.** A lantern with a small face of light in it.
**Worth.** 11 %, 11 · 21, 7 · a 27 with the ghosts of half the strength, aim 42, b 38 · awake +50 (m). The tool starts with an empty lantern and lets few fall; over a whole run with lights carried over I reckon 1.7 times that → `[22, 38, 63, 112, 113, 208, 205]`.
**Bot.** Second half of the road, where most fall (`gone` by plot within 9); third tower or later.
**Model.** ROCK.basalt, CLOTH.violet, LIGHT.aether. Silhouette: a hook with a lantern hanging from it, higher than it is wide.
1 a bent iron post on a stone, a lantern as large as a head, one blue-green flame · 2 a small gate of stone with a hanging lantern, chains, candles on the steps · 3 a chapel without walls; the lantern **hangs from nothing**, lights swim about in it like fish; their number is what it holds (at most 12 drawn) · a tombstones round the foot that open a little, hands of light · b the glass has cracks, and swells as it fills · awake: **a great pale figure** in a cloak stands behind and holds the lantern in its hand; face never seen; it lifts the light in the act.

---

### 6.20 `portal` · Portal Arch / Portalbue

| | EN | NO |
|---|---|---|
| role | Sends them back | Sender dem tilbake |
| text | An arch across the road. Many of those who walk through it come out further back. | En bue over veien. Mange av dem som går gjennom, kommer ut lenger bak. |
| a | **The Long Way Round** · Sends them much further back, and more of them. | **Lang omvei** · Sender dem mye lenger tilbake, og flere av dem. |
| b | **The Cold Between** · It is cold in there. They come out frozen. | **Kulda imellom** · Det er kaldt der inne. De kommer ut frosset. |
| Awakening | **Glutton** · Every {n} seconds it takes a deep breath, and the queue has to start again. | **Slukhals** · Hvert {n}. sekund trekker den pusten dypt, og køen må begynne på nytt. |
| way 1 | **Bad Landing** · Those who come out need a while before they walk properly again. | **Dårlig landing** · De som kommer ut, trenger en stund før de går ordentlig igjen. |
| way 2 | **Toll** · Everyone who is sent back leaves a coin, up to {n} in each wave. | **Bompenger** · Alle som sendes tilbake, legger igjen en mynt, opptil {n} i hver bølge. |
| signature | The same one can be sent back twice. | Den samme kan sendes tilbake to ganger. |

| | cost | back (`push`) | charges (`count`) | a new one each (`period`) | other |
|---|---|---|---|---|---|
| 1 | 60 | 20 | 5 | 2.6 | |
| 2 | 50 | 24 | 8 | 2.0 | |
| 3 | 75 | 28 | 11 | 1.5 | |
| a | 140 | 40 | 14 | 1.2 | |
| b | 140 | 28 | 12 | 1.5 | frozen 1.6 s, 90 damage, frost |
| awake | 320 | | | | act every 14 s |

**Does.** 1. Stands across the road, blocks nobody, has no health. 2. Somebody on the ground walks through (within .7 of its line) and it has charges: gone in a flash, and out `push` further back along the same road (never closer to the gate than 5), same lane. `held` is let go. 3. Price in charges: 1, large ones 3, Crowned 2. Not enough: walks through. 4. **The same monster only once** per arch (`Mob.arch`, a bit for each road plot). It counts as being put back more than 4 u: 35 % for everybody else's pushes for 6 s. No card, form or day is let off that rule (Rune's `onceagain` neither). 5. Bosses: never sent. They take 2 charges and go back `2.0`. 6. Burrowed ones go under it, jumping ones over it. 7. Somebody who carries stolen coins on the way **out** is not sent anywhere. Ground, **path**. No element; b frost.
**Act.** At least 4 within 7 u on the same road, none of them bosses: up to **8** of them, drawn in over .5 s, **260** each (ap 10, b with frost), out between 6 and 9 from the gate at 65 % speed for 3 s. Uses no charges. **The same monster goes through any arch's act only once a wave**, whatever the arch and whoever owns it, and it counts as their once for that arch too.
**Ways.** 1: 65 % speed for 3 s. 2: 12 (`{n}`). **Signature**: the same monster may be sent back twice by this arch's charges, the second time half as far. Not by the act. **Regalia**: gold keystone, cloth in the owner's colour.
**Kinds.** event `{ e: 'tower', k: 'port', id, x, z, x2, z2 }` (9.3; `id` is the monster): the picture must not glide between the two places. It needs no flag: on the event, and whenever a monster is more than 6 u from where the last snapshot had it, `net/client.ts` takes the new place at once.
**Sound.** `port_in`, `port_out` (the same sound backwards, `LIMIT` `[.12, 2]`). Act `wake_portal`: a very large straw.
**Icon.** An arch with a spiral in it.
**Worth.** On mixed traffic 3 %, 21 at 3 (11 per 100), 42 for a; against armour 47; nothing against flyers and bosses (m), awake +8 by the tool without the blow, aim +30 with it. Stands or falls with what shoots **behind** it → `[13, 25, 42, 78, 76, 132, 130]` × coins within 9 u of the 20 u before it / 300 (at most 1.6).
**Bot.** The last road plot before the Hearth that has at least 20 u of covered road before it. Never together with a wall on the same road within 6 u in front.
**Model.** ROCK.moon, no roof, LIGHT.rose (b: LIGHT.frost). Silhouette: one round arch over the road, `span` 3.8.
1 an arch of old stones 2.6 high, in it a thin skin of light that ripples · 2 runes round it, two pillars, the skin turns slowly · 3 the keystones have let go and **float** in their places, ring of gold, one sees another bit of road through it: the one they will come out on · a a second, smaller arch of light stands where they come out (decal and a ring) · b the arch has grown over with ice, breath of frost · awake: **the arch has teeth**, and something like an eye in the top; it breathes, and everything loose on the road rolls a little toward it.

---

### 6.21 `pixie` · Pixie Tree / Alvetre

| | EN | NO |
|---|---|---|
| role | Lights that find their own way | Lys som finner veien selv |
| text | Many small lights. Up in the air or down on the road is all the same to them. | Mange små lys. Oppe i lufta eller nede på veien er det samme for dem. |
| a | **Stingers** · Six sharp ones at the same target. Wings first. | **Stikkere** · Seks spisse på samme mål. Vinger først. |
| b | **Fairy Dance** · Eighteen at once. Hard to count, and hard to get away from. | **Alvedans** · Atten på én gang. Vanskelige å telle, og vanskelige å komme unna. |
| Awakening | **Everybody Out** · Every {n} seconds all of them come out. | **Alle mann ut** · Hvert {n}. sekund kommer alle sammen ut. |
| way 1 | **Curious** · Lights that lose their target go on to the next one, as often as they have to. | **Nysgjerrige** · Lys som mister målet sitt, flyr videre til det neste, så ofte de må. |
| way 2 | **Homebodies** · Reaches {n} steps less far, hits harder. | **Hjemmekjære** · Når {n} skritt kortere, treffer hardere. |
| signature | When everybody is out, their mark stays twice as long. | Når alle er ute, sitter merket deres dobbelt så lenge. |

| | cost | range | period | count | dmg | other |
|---|---|---|---|---|---|---|
| 1 | 80 | 10 | 2.0 | 5 | 10 | |
| 2 | 70 | 10.5 | 1.9 | 7 | 13 | |
| 3 | 110 | 11 | 1.8 | 9 | 17 | |
| a | 185 | 12 | 1.9 | 6 | 48 | ap 14, all at one |
| b | 185 | 11.5 | 1.7 | 18 | 17 | |
| awake | 460 | as the branch | | | ×1.25 | act every 16 s |

**Does.** 1. Somebody in range: lets go of `count` lights at once, one for each monster in turn, those with least way left first; fewer monsters than lights: round again. 2. Homing, 13 to 16 u/s, each in its own curve, hit for `dmg` each (armour takes its share of every one: that is the weakness). 3. Target falls: on to the nearest within 4, once. Air and ground, std. Element **wild**. Mode: for 1 to 3 and b who goes first in the row, for a whom they all take (starts as Flyers, then Strongest).
**Act.** 40 lights in 2.4 s, each at somebody by lot within range × 1.2: **78**, ap 5.
**Ways.** 1: no end to it, for up to 3 s. 2: range −2 (`{n}`), dmg +12 %. **Signature**: marks from the act last 8 s. **Regalia**: small gold lanterns in the branches, and the lights have the owner's colour at the core.
**Kinds.** projectile `pixie` (small). At most 90 in the air from all trees; over that two become one with double damage. Net: 40 in 2.4 s is the worst; use `quiet` for all but the first of each throw and let guests make the curves from id and target.
**Sound.** `pixie_out` (a handful of tiny bells, one sound for the whole throw, `LIMIT` `[.15, 2]`), `pixie_hit` (`[.07, 3]`). Act `wake_pixie`: laughter, very small, from all sides, and a fiddle.
**Icon.** A round tree with three lights in front.
**Worth.** 9 %, 10.5 · 25, 9 · a 54, b 49; against a boss 45 at level 3 · awake +39 (m) → `[20, 35, 59, 107, 105, 190, 186]`.
**Bot.** As watch; more with wings or slimes.
**Model.** ROCK.moss, bark and leaves, LIGHT.wild. Silhouette: a tree. The only round crown among all the towers.
1 a young tree 1.8 high in a stone pot with a door the size of a hand, three lights · 2 a thick crooked trunk, windows, a rope ladder, leaves in two greens · 3 crown 1.8 wide with pink blossom, roots that hold stones which **float**, lights in every window · a thorns and a hollow with sharp yellow eyes; lights are long and thin · b a hanging garden of five small crowns with bridges · awake: **the tree has a face that sleeps**, crown 2.6 wide, white blossom that falls all the time and is gone before it lands; the face smiles in the act.

---

### 6.22 `pylon` · Ley Pylon / Kraftstein

| | EN | NO |
|---|---|---|
| role | Lends reach and an element | Låner bort rekkevidde og element |
| text | Towers nearby reach further. The nearest of those without an element borrow one. You choose which. | Tårn i nærheten når lenger. De nærmeste av dem som ikke har noe element, får låne ett. Du velger hvilket. |
| a | **Ley Knot** · Much longer reach, and elements for six. | **Kraftknute** · Mye lengre rekkevidde, og element til seks. |
| b | **Surge** · They hit harder, and reactions come more often. It hums a little. | **Overtenning** · De slår hardere, og reaksjonene kommer oftere. Det summer litt. |
| Awakening | **Ley Lines** · Every {n} seconds lines of light run to the towers around it. It is best not to stand between. | **Kraftlinjer** · Hvert {n}. sekund går det linjer av lys til tårnene rundt. Det er best å ikke stå imellom. |
| way 1 | **Long Wire** · The nearest tower outside its reach is included too. | **Lang ledning** · Det nærmeste tårnet utenfor rekkevidden er også med. |
| way 2 | **Steady Hum** · Towers that are connected never stay stuck for more than {t} seconds. | **Jevn summing** · Tårn som er koblet til, sitter aldri fast i mer enn {t} sekunder. |
| signature | Towers that have borrowed use every other hit for the next element in the row. | Tårn som har lånt, bruker annethvert treff på det neste elementet i rekka. |

| | cost | range | reach for the others (`bonus`) | elements for (`count`) | their clock for reactions | other |
|---|---|---|---|---|---|---|
| 1 | 70 | 6.5 | +10 % | 1 | 2.5 → 2.0 s | |
| 2 | 60 | 7 | +14 % | 2 | 1.75 | |
| 3 | 90 | 7.5 | +18 % | 3 | 1.4 | |
| a | 155 | 8.5 | +30 % | 6 | 1.25 | |
| b | 155 | 8.5 | +18 % | 3 | 1.0 | their damage +20 % |
| awake | 420 | as the branch | | +2 | | act every 15 s |

**Does.** 1. Every tower within `range`: `reach` × (1 + `bonus`). Only the strongest pylon counts. Also for walls of thorns no, for bells and wells yes. 2. The `count` nearest **without** an element of their own (watch thimble lens toybox titan falcon souls, and portal): their hits carry the chosen one (`TowerX.lent`). Soldiers too. 3. All within range: `quick` for the clock in 1.3: .2, .3, .45, .5, .6. 4. The chosen element is the mode: fire, frost, storm, wild. May be changed any time, works after 1 s. 5. Jammed: nothing. Std, no attack. Two pylons beside each other with different elements: each tower takes that of the nearer. Embla's dragon and Ravn's copy take the pylon's element from it.
**Act.** To the 6 nearest towers within its range (at least one): along each line 3 × **120** over 1.5 s to everyone within .8 of it, ap 10, in the air too, with its element. The towers at the ends hit 30 % harder for 4 s. Waits for somebody within .8 of any line, at most 6 s, then goes anyway.
**Ways.** 1 as written, for reach and element. 2: `{t}` = 2.5. **Signature**: order fire, frost, storm, wild, fire. So one tower can set off a reaction by itself, every other second at best. **Regalia**: gold claws, runes in the owner's colour.
**Kinds.** event `{ e: 'tower', k: 'ley', id, x, z, x2, z2, r }`, one for each line. `Tower.lent` 3 bits (so that guests draw the coloured edge on a tower that has borrowed).
**Sound.** a hum in the key of the music, one fifth higher for each level; `ley_switch` when the element is changed (one of four notes). Act `wake_pylon`: a choir of wires.
**Icon.** A four-sided stone with a crystal hovering over it.
**Worth.** On a board of four (globe, lavender, and two unmarked ones beside it), with reactions (m): level 1 +10 %, 2 +19, 3 +24, a +26, b +32. For comparison a Stone-thrower there: +7, +14, +21, a +37. Alone: nothing → worth = Σ over towers in range of (their worth · `bonus` · .5) + for those who borrow: their worth · .22 if another element is on the board, · .06 if not. Roughly `[18, 31, 51, 90, 92, 168, 168]` with three.
**Bot.** Only with two or more unmarked within range. Element: the one that most of the island's monsters are weak to and that reacts with what stands there.
**Model.** ROCK.moon, no roof; the light is the chosen element. Silhouette: a slim four-sided stone with a gap before the top.
1 a stone 1.8 high with four dull crystals at its corners, one of them lit and risen · 2 taller, claws of gold, grooves that fill with the colour · 3 the top third **floats**, the chosen crystal hangs in the gap, thin lines of light in the ground to those it helps (`D.SEAM`, .25) · a three stones leaning together, one crystal as large as a hero · b a ring of eight small crystals that run round faster and faster · awake: **the lines are always there**, arcs of light from the top to each tower it helps, 2.5 over the ground; in the act they drop down and sweep.
The four crystals are four joints (`e1` to `e4`): chosen = up and lit, others half size and grey.

---

### 6.23 `hex` · Hex Totem / Nidstang

| | EN | NO |
|---|---|---|
| role | Curses | Forbanner |
| text | Curses the strongest, and turns small ones into toads for a while. | Forbanner den sterkeste, og gjør små til padder en stund. |
| a | **Toad Summer** · Four at a time, and larger ones too. | **Paddesommer** · Fire om gangen, og større også. |
| b | **Evil Eye** · A worse curse, twice as often. When the cursed one falls, it moves on. | **Ondt øye** · En verre forbannelse, dobbelt så ofte. Når den forbannede faller, flytter den videre. |
| Awakening | **The Hour of the Toads** · Every {n} seconds there are suddenly a great many toads. | **Paddenes time** · Hvert {n}. sekund er det plutselig svært mange padder. |
| way 1 | **Word Gets Round** · Those who stand close to the cursed one get half of it. | **Det smitter** · De som står tett ved den forbannede, får halvparten. |
| way 2 | **Toad Skins** · Everyone who falls as a toad leaves a coin, up to {n} in each wave. | **Paddeskinn** · Alle som faller som padde, legger igjen en mynt, opptil {n} i hver bølge. |
| signature | Toads burst. It is not pretty, but it helps. | Padder sprekker. Det er ikke pent, men det hjelper. |

| | cost | range | period | curse (`brittle`) | poison (`dps`) | toads (`count`) | up to cost | as a toad (`stun`) |
|---|---|---|---|---|---|---|---|---|
| 1 | 85 | 9 | 4.2 | +22 % | 10 | 1 | 2.6 | 2.5 s |
| 2 | 75 | 9.5 | 3.7 | +28 % | 18 | 1 | 2.6 | 2.8 |
| 3 | 115 | 10 | 3.2 | +34 % | 28 | 1 | 2.6 | 3.2 |
| a | 190 | 10.5 | 3.4 | +34 % | 30 | 4 | 4 | 3.4 |
| b | 190 | 11 | 2.0 | +45 % | 60 | 1 | 2.6 | 3.2 |
| awake | 420 | as the branch | | | ×1.25 | | | act every 16 s |

**Does.** Every `period`: 1. The strongest in range (bosses first), rather one who is not cursed: takes `brittle` more from everybody for 5 s (bosses 60 % of it) and `dps` poison for 5 s. Does not add up with Brittle Ice, the Gyrfalcons or the titan: the highest counts. 2. The `count` dearest of the small ones in range, never a Crowned, never a boss, not the cursed one: **toad**. Toad: speed ×.3, armour and shield 0, does nothing but hop: no bite, throw, heal, thieving, digging, jumping. One that flies falls down. Shell-rollers stop rolling. It takes hits as itself, keeps its health and its coins, and becomes itself again. Not again until 4 s after. Air and ground, std. Element **wild** (curse, poison's first hit and the change).
b: the cursed one falls: the curse goes on to the strongest within 6, with the time that is left plus 2 s, but a curse is over 8 s after it was laid, however often it has moved on.
**Act.** Needs 4 in range × 1.25. All under cost 8, no Crowned: toads for 5 s, and take +50 %. All others there: curse of +35 % for 5 s and **450**.
**Ways.** 1: within 2.0. 2: 10 (`{n}`). **Signature**: falls as a toad: 25 % of its full health within 1.6 to the others, at most 300, wild. **Regalia**: gold teeth, a feather in the owner's colour.
**Kinds.** `Enemy.flags` `EF.TOAD = 1 << 27` (monsters.md has 22 to 24, heroes.md 25 and 26). Toads are one instanced mesh, 420 triangles, in the skin colour of the one it was, with its hat if it had one.
**Sound.** `hex_word` (a dry whisper backwards, `LIMIT` `[.3, 2]`), `toad` (croak, five of them, `[.15, 3]`). Act `wake_hex`: one enormous croak, silence, then all of them.
**Icon.** A carved mask with a tongue, a toad on its head.
**Worth.** 14 %, 15 · 29, 9 · a 52, b 71 · awake aim +38 (r; the tool gave +17 with 250 and a shorter curse) → `[22, 37, 62, 110, 114, 190, 196]`. The curse is worth what the others do: with fewer than four towers in reach of the same road ×.6.
**Bot.** Where most towers see the same road, as globe. One.
**Model.** TIMBER and BEAM on ROCK.moss, CLOTH.violet, LIGHT.wild. Silhouette: a tall carved pole of faces. (`Nidstang`: a pole that one sets up to wish somebody ill. They did have them.)
1 a pole 2.0 high with one mask, tongue out, a horse's skull on top · 2 two masks, one cross, one amused; rags that wave; small bones on a string · 3 three masks that turn **each their own way** with air between them, eyes lit green · a a fat stone toad sits on top with a crown, smaller ones round the foot; one of them blinks · b one single eye, 1.1 wide, lid of wood, that follows its victim · awake: **the masks have come off the pole** and hang round it in the air, five of them as large as shields, talking without a sound.

---

### 6.24 `mortar` · Star Mortar / Stjernemorter

| | EN | NO |
|---|---|---|
| role | Bursts in the air | Sprenger i lufta |
| text | Fires upwards, and it bursts right across the sky. Those on the ground get the sparks. | Skyter opp, og så smeller det over hele himmelen. De på bakken får gnistene. |
| a | **Chrysanthemum** · Seven stars fall out of every burst, and they land. | **Krysantemum** · Sju stjerner faller ut av hvert smell, og de lander. |
| b | **Blinding Light** · So bright that wings forget what they are for. | **Blendende lys** · Så lyst at vinger glemmer hva de er til for. |
| Awakening | **The Grand Finale** · Every {n} seconds it is New Year's Eve. | **Storslått finale** · Hvert {n}. sekund er det nyttårsaften. |
| way 1 | **Low Burst** · Bursts lower. More for those on the ground, a little less for those above. | **Lavt smell** · Smeller lavere. Mer til dem på bakken, litt mindre til dem i lufta. |
| way 2 | **Wide Burst** · Reaches wider in the air, and not as far away. | **Stort smell** · Rekker videre ut i lufta, men ikke så langt av sted. |
| signature | The last four rockets have other colours, and they mean it. | De fire siste rakettene har andre farger, og de mener det. |

| | cost | range | period | dmg | radius | on the ground (`bonus`) | other |
|---|---|---|---|---|---|---|---|
| 1 | 95 | 12 | 2.6 | 42 | 3.0 | 40 % | |
| 2 | 80 | 12.5 | 2.4 | 68 | 3.3 | 40 % | |
| 3 | 125 | 13 | 2.2 | 104 | 3.6 | 40 % | |
| a | 210 | 13.5 | 2.2 | 104 | 3.6 | 50 % | 7 stars, 25 %, r 1.6 |
| b | 205 | 14 | 2.2 | 124 | 4.0 | 40 % | stun 1.0, flyers down 2 s |
| awake | 480 | as the branch | | ×1.25 | | | act every 18 s |

**Does.** 1. Place with the most in range: a flyer counts 3, a walker 1, and if the one in the middle flies +4 more. 2. A rocket, flight .5 s + .03 per u, leads the target. 3. Bursts at the flyers' height: everyone in the air within `radius` takes `dmg`, everyone on the ground below `bonus` of it, ap 4 (`dmg` the same all the way out). Air and ground, std. Element **fire**. No direction.
a: seven stars on a ring of 2.6 under it, .45 s later, ground: `dmg` · .25 within 1.6 each, ap 3, fire.
b: in the air: stun 1 s, then `bringDown` 2 s. On the ground stun .6, only if it burst over walkers alone.
**Act.** 10 rockets in 2.2 s. Each at the thickest place of flyers within range × 1.1, or of walkers if none: **210** within 3, half on the ground, ap 8.
**Ways.** 1: ground +16 points, air −10 %. 2: radius +.5 in the air, range −1.5. **Signature**: rockets 7 to 10 carry frost, storm, wild, frost. Six kinds of bang in two seconds. **Regalia**: gold tubes, the burst has the owner's colour in its heart.
**Kinds.** projectile `rocket`, `star`.
**Sound.** `mortar_up` (thump and a whistle that rises, `LIMIT` `[.15, 2]`), `mortar_burst` (dry crack and crackle, `[.1, 3]`). Act `wake_mortar`: ten of them, in time with the music.
**Icon.** A slanting tube with a burst over it.
**Worth.** 18 %, 17 (53 in the air) · 47, 13 (143) · a about 95 with 34 %, aim 84, b 75 · awake +45 (m) → `[26, 44, 72, 128, 122, 224, 216]`.
**Bot.** In the middle of the island where the flyers' lines pass; before falcon when they are many and small (`bats`).
**Model.** ROCK.sun, CLOTH.crimson and gold, LIGHT.ember. Silhouette: a fat tube at a slant, with a star on it.
1 a short bronze tube on a stone cradle, a heap of paper rockets, a lantern · 2 a longer tube with a dragon's mouth, a wheel to aim it, a small awning in stripes · 3 three tubes round each other, stars that **float** round the mouth, a gold moon as sight · a the tube opens like a flower with seven petals · b a big silver shell like a mirror round the mouth · awake: **a battery** of five tubes in a half circle with the great one in the middle; sparks run along the fuses before the act; paper in all colours drifts over the whole range afterwards.
**When it fires**: tube sinks .2, ring of smoke, `RB.STREAK` up; burst = `solids` of 24 rays and `spark` ×14 in two colours, round like a drawn flower, `c.flash` .5.

---

## 7. The tower's page in words

### 7.1 Rows (`ROWS` in `src/content/towers.ts`)

`TowerDef.object` goes (it told what the thing was made of). In its place the plate shows three small badges: reach, where it may stand, element. Then the rows, at most five, in this order. Range is always the last.

| id | rows (key of the field) |
|---|---|
| watch | dmg · period · count "Bolts" / "Piler" |
| thimble | dmg · period · radius · count "Pieces" / "Biter" · stun |
| pins | hp · dmg "Thorns" / "Torner" · slow |
| globe | slow · dps · stun "Freeze" / "Frys" · brittle |
| lens | dps "Damage per second, cold" / "Skade per sekund, kald" · hot "… hot" / "… varm" · count "Beams" / "Stråler" |
| leyden | dmg · period · count "Monsters per bolt" / "Monstre per lyn" · stun |
| lavender | dps "Poison per second" / "Gift per sekund" · dmg "Bottle" / "Flaske" · radius · stun "Confusion" / "Forvirring" |
| toybox | count "Knights" / "Riddere" · hp · dmg · rate |
| musicbox | rate "Speed for towers" / "Fart til tårn" · bow "Speed for Wardens" / "Fart til voktere" · stun "Sleep" / "Søvn" |
| moneybox | income "Coins per wave" / "Mynter per bølge" · bonus |
| falcon | count "Birds" / "Fugler" · dmg · period "Each of them every" / "Hver av dem hvert" · stun "On the ground" / "På bakken" · brittle "Flyers take" / "Flygende tar" |
| brazier | dps · arc "Width" / "Bredde" (°) |
| roost | dmg · period · count "Length of the flight" / "Lengde på turen" · radius · dps "The road burns" / "Veien brenner" |
| wind | push "Pushes back" / "Dytter tilbake" (steps) · period · dmg · stun "On the ground" / "På bakken" |
| titan | dmg · period · stun · brittle |
| runes | dmg · radius · cap "Runes at most" / "Runer på det meste" · period "A new one every" / "En ny hvert" · stun |
| orrery | dmg "Per hit" / "Per treff" · count "Moons" / "Måner" · range "Size of the ring" / "Størrelse på ringen" |
| moonwell | bow "Abilities for Wardens" / "Evner for voktere" · hp "Mends" / "Lapper" (%, every 4 s) · income "The Hearth after a wave" / "Stjerneilden etter en bølge" · free "Stuck towers" / "Tårn som sitter fast" (×) |
| souls | dmg "Per light" / "Per lys" · period · cap "Holds" / "Rommer" |
| portal | push "Back" / "Tilbake" (steps) · count "Ready at once" / "Klare på én gang" · period "A new one every" / "En ny hvert" · dmg · stun "Frozen" / "Frosset" |
| pixie | count "Lights" / "Lys" · dmg "Each" / "Hvert" · period |
| pylon | bonus "Reach for neighbours" / "Rekkevidde til naboer" · count "Gives an element to" / "Gir element til" · quick "Reactions every" / "Reaksjoner hvert" (2.5 · (1 − quick) s) · hit "Damage for neighbours" / "Skade til naboer" |
| hex | brittle "The cursed one takes" / "Den forbannede tar" · dps · count "Toads" / "Padder" · stun "Toad for" / "Padde i" · period |
| mortar | dmg "In the air" / "I lufta" · ground "On the ground" / "På bakken" (dmg · bonus) · radius · period |

Common labels: period `Every` / `Hvert` · radius `Blast` / `Treffområde` · stun `Stun` / `Lammelse` · range `Reach` / `Rekkevidde` · brittle `Extra damage taken` / `Ekstra skade` · dps `Damage per second` / `Skade per sekund`.

### 7.2 The rest

| key | EN | NO |
|---|---|---|
| wake.title | Wake it | Vekk det |
| wake.ring | {price} · {name} | {price} · {name} |
| wake.taken | You already have one awake: {tower}. | Du har allerede ett som er våkent: {tower}. |
| wake.asleep | It is asleep. You can learn to wake it in the Armoury. | Det sover. Å vekke det lærer du i Våpenkammeret. |
| wake.taste | It wants to show you something. | Det har noe å vise deg. |
| wake.tasteOnce | The first time is free. Except for the coins. | Første gang er gratis. Bortsett fra myntene. |
| wake.banner | {tower} is awake | {tower} er våken |
| wake.ready | It is ready. It waits for something worth the trouble. | Det er klart. Det venter på noe som er verdt bryet. |
| mode.0 · 1 · 2 | First · Strongest · Flyers | Først · Sterkest · Flygende |
| mode.tip | Shoots first at: {mode} | Skyter først på: {mode} |
| mode.el | Gives away: {element} | Gir bort: {element} |
| denied.hand | {tower} is not in your hand. | {tower} er ikke i hånda di. |
| denied.road | Nothing in your hand stands on the road. | Ingenting i hånda di kan stå på veien. |
| by | {name} woke it | {name} vekket det |

`{tower} er våken` with neuter and plural names: `Runesteinene er våkne`, `Alvetreet er våkent`. So the banner takes its whole sentence from a small table `AWAKE: Record<TowerId, L>`:

| id | EN | NO |
|---|---|---|
| watch · thimble · pins | The Ballista is awake · The Stone-thrower is awake · The brambles are awake | Ballistaen er våken · Steinkasteren er våken · Tornehekken er våken |
| globe · lens · leyden | The Frost Spire is awake · The Obelisk is awake · The Thunder Spire is awake | Frostspiret er våkent · Obelisken er våken · Tordenspiret er våkent |
| lavender · toybox · musicbox | The Cauldron is awake · The Knights' Hall is awake · The bell is awake | Heksegryta er våken · Ridderhallen er våken · Klokka er våken |
| moneybox · falcon · brazier | The mine is awake · The Falcon Loft is awake · The Flame Gate is awake | Gruva er våken · Falkeloftet er våkent · Flammeporten er våken |
| roost · wind · titan | The mother is awake · The Wind Shrine is awake · The giant is awake | Mora er våken · Vindhovet er våkent · Jotunen er våken |
| runes · orrery · moonwell | The stones are awake · The sky is awake · The Moonwell is awake | Steinene er våkne · Himmelen er våken · Månebrønnen er våken |
| souls · portal · pixie | The lantern is awake · The arch is awake · The tree is awake | Lykta er våken · Buen er våken · Treet er våkent |
| pylon · hex · mortar | The Ley Pylon is awake · The totem is awake · The Star Mortar is awake | Kraftsteinen er våken · Nidstanga er våken · Stjernemorteren er våken |

`ANSWER` in `monsters.md` 11: every line there about a tower holds with the rules here. Checked one by one: `souls` uncovers, `moonwell` frees sooner, `portal` shows their backs, `titan` reaches those below the ground, `pins`, `runes`, `lavender`, `titan` and `thimble` get past the door.

### 7.3 Blessings and stars that touch towers

`growth.md` has them; this is where they bite. Multiply, then hold inside the limits: an act never sooner than **half** its time; an awakening never under **half** its price; `reach` never over ×1.5. **Rate**: everything that stands (bells, drums, Full Tilt) adds up to at most 2.6; what a Warden does for a few seconds (only Tinn's signal) is laid on top, × 1.25, so that it is felt also where a bell stands; the Great Bell lifts the roof to 4.0. Speed for towers belongs to these and to nobody else: whatever else helps a tower gives it blows, reach, armour or freedom, never pace (Pack Leader, a star, is the one small exception: .12, and it counts under the roof).

**What a Warden can do for a tower**, all in `TowerX`, read in one place each (`contracts.md` B6): `hard { k, t }`, everything it does × (1 + k), the strongest source counts (Light over the Land, Beacon, Defiance) · `temper { n, t, … }`, the next n blows count double and jump on as storm (Tora) · `line { t, far }`, ignores armour and reaches further (Naal) · `free`, cannot be jammed for so long (Battle Cry, In Her Lee, Dedication, Safe Knot). A **blow** is one shot, one throw, one pulse of a cloud, one swing of somebody the tower has sent: each tower wraps it in `w.blow(x, (mul) => …)` and multiplies with `mul` (`contracts.md` B1).

**One purse for coins on the side.** Everything that is not bounty, mine, wave bonus, a star or Golden Touch (Retrievers, Toll, Toad Skins, Alchemy, Window Seat, a shade's pocket and the like) goes through `w.extra(n, x, z)` and gives the **whole team at most 25 coins a wave together** (`World.extraLeft`, filled up when a wave begins; in the calm it counts to the wave before). When it is empty nothing falls and nothing is said. They are drawn as small **silver** coins.

| what | where |
|---|---|
| `oldmagic`, `hammer5`, `hammer6`, `hammer7`, step 1 | `priceOf` (`contracts.md` A2.3) and nothing else; `oldmagic` also `actT` |
| `readymade` | the order is for level 1, `craft` as usual, and it stands at level 2 |
| `grandfatherclock` | period, cooldown of thrown birds, moons, charges of the arch, runes. Not the act, not the well's 4 s |
| `spotter` | goes before `mode`, not before Tinn's signal |
| `sewingkit`, `parade` | `pins`, `toybox`, ghosts of `souls.a` (health only) |

---

## 8. The bot

### 8.1 Worth (`WORTH` in `src/sim/bot.ts`), level 1, 2, 3, a, b, a awake, b awake

```ts
const WORTH: Record<TowerId, number[]> = {
  watch: [15, 27, 43, 86, 86, 190, 190],
  thimble: [21, 38, 62, 116, 118, 212, 214],
  pins: [12, 18, 28, 54, 50, 110, 104],
  globe: [17, 34, 54, 96, 100, 186, 190],
  lens: [25, 43, 68, 130, 127, 226, 220],
  leyden: [27, 47, 74, 133, 127, 238, 230],
  lavender: [23, 40, 65, 116, 117, 210, 212],
  toybox: [25, 43, 67, 118, 112, 208, 198],
  musicbox: [12, 23, 38, 76, 77, 150, 146],
  moneybox: [16, 23, 32, 40, 46, 90, 96],
  falcon: [9, 15, 27, 54, 52, 98, 96],
  brazier: [20, 34, 54, 101, 99, 172, 168],
  roost: [29, 49, 82, 143, 141, 258, 250],
  wind: [20, 34, 55, 102, 99, 176, 172],
  titan: [23, 39, 65, 120, 116, 210, 200],
  runes: [21, 35, 58, 107, 104, 200, 196],
  orrery: [26, 43, 71, 128, 124, 232, 222],
  moonwell: [12, 20, 33, 58, 57, 100, 102],
  souls: [22, 38, 63, 112, 113, 208, 205],
  portal: [13, 25, 42, 78, 76, 132, 130],
  pixie: [20, 35, 59, 107, 105, 190, 186],
  pylon: [18, 31, 51, 90, 92, 168, 168],
  hex: [22, 37, 62, 110, 114, 190, 196],
  mortar: [26, 44, 72, 128, 122, 224, 216],
};
```

The ten old ones keep their first five numbers, but globe and lavender.a. The new ones are set from the strengths I measured, on the same scale (leyden 27 = 19 %). **Refit them after the build**: one run of the tool per tower, then `WORTH[id][i] = 27 · strength / 19`, half way from the number here.

`HELPS`: globe toybox musicbox pins wind portal moonwell pylon hex.
`PIERCING` (names with the branch, as today) gets also: titan titana titanb runes runesa runesb roost roosta roostb hex hexa hexb orrerya braziera soulsb pixiea.

### 8.2 Where

| tower | instead of `cover[plot] / 14` |
|---|---|
| brazier, titan | `near(plot, range)` = metres of road within its own range; factor `near / 8` (titan `/ 9`), 0 under 5 |
| orrery | metres of road between .8 and 1.15 × ring; factor `/ 5`, 0 under 3 |
| falcon | 1, × min(2.5, share of flyers in the coming two waves / .2), 0 if there are none in the island's roster |
| wind | `cover / 14`, × 1.5 if half of what stands cannot reach the air and flyers are coming |
| portal | only the last road plot with ≥ 20 u of covered road before it; × min(1.6, coins within 9 u of those 20 u / 300) |
| brazier on a road plot | `near / 8` and ×.6 if the plot is the best one for `pins` |
| runes | `cover / 14`, × 1.2 in the first half of the run |
| souls | `cover / 14` × (.5 + place along the road, 0 at the gate to 1 at the Hearth) |
| roost | longest single stretch of road within range / 16 |
| musicbox, pylon | sum of levels within reach × .22. Pylon: counts only those without an element double, 0 with fewer than two of them |
| moonwell | × (1 + .35 · walls + .25 · halls within range), at most one |
| hex, globe | × min(1, towers that see the same road / 3), one of each |

### 8.3 What else it does

- **Hand**: `suggestHand(learned, roster, mates)` with its own player's learned towers; bots in tests get all 24.
- **Awakening**: at most one. Considered when wave ≥ 60 % of the run, or from wave 8 in Endless. The one with the highest `(WORTH[5 or 6] − WORTH[3 or 4]) / price`, if it has two thirds of the coins already. The middling bot only if it could pay at once.
- **Branch**: as today by worth. `falcon.b`, `mortar.b`, `wind.b` × 1.3 when over a third of what remains flies. `pins.a` and `.b` even.
- **Mode**: watch, lens, leyden, lavender, pixie: 1 with a boss in range, 2 when more than half of the value in range flies and something else can see to the ground, else 0. Changed at most once per 5 s. The middling bot never touches it.
- **Pylon**: the element with the highest `Σ value of monsters weak to it − tough to it`, among those that react with an element already in its neighbours' reach. Once a wave, in the calm.

---

## 9. In the code

### 9.1 Types

```ts
// src/sim/types.ts
export type ElementId = 'fire' | 'frost' | 'storm' | 'wild';
TowerId += 'falcon' | 'roost' | 'brazier' | 'wind' | 'titan' | 'runes' | 'orrery' | 'moonwell' | 'souls' | 'portal' | 'pixie' | 'pylon' | 'hex' | 'mortar'   // appended in this order; the order is the 24 bits of a hand
Tower.level: 1 | 2 | 3 | 4 | 5;
Tower.by: number      // -1..3
Tower.craft: number   // 0..5, or 12..14 = step 2..4 with way 2 (growth.md 6.5); 4 bits on the line
Tower.mode: number    // 0..3: aim, or the pylon's element
Tower.act: number     // 0..1, how near the next act is
Tower.lent: number    // 0..4, the element a pylon gives it
Tower.kills           // exists today; now also for acts and reactions
Enemy.mark: number    // 0..4
EF.TOAD = 1 << 27
HitSrc += 'react' | 'curse'
ProjectileKind += 'falcon' | 'soul' | 'pixie' | 'rocket' | 'star' | 'nugget' | 'seed'
ZoneKind += 'drake' | 'rune' | 'flamewall' | 'ball' | 'twister'
Zone.path?: number; Zone.v?: number                        // moving ones: u per s along path, minus = against the traffic; Zone.p?: number (rune: 0 common, 1 great)
SoldierKind += 'ghost' | 'rider'
Command += { t: 'mode'; plot: number; mode: number }
SimEvent += { e: 'react'; k: number; id: number; x; y; z; by: number; n: number }
          | { e: 'wake'; id: number; t: number; x; z; x2; z2; r: number }
          | { e: 'tower'; k: TowerFx; id: number; x; z; x2; z2; r: number }
type TowerFx = 'gust' | 'quake' | 'mend' | 'soul' | 'port' | 'ley' | 'toad'   // the names in the sheets are these `k`
PlayerSetup.hand: TowerId[]; Seat.hand: TowerId[]; Hero.hand: number            // 24 bits
RunStats += { reactions: number; reactKinds: number; react: number[]; reactDmg: number }
// src/content/towers.ts
TowerStats += push · arc · cap · quick · hit · free          // all also in ZERO, all 0 there
TowerDef: − object, − unlock; + element: ElementId | ''; light?: true; plot: 'std' | 'path' | 'both'; modes?: number[]; wake: Wake; ways: [Way, Way]; sig: L
interface Wake { name: L; desc: L; cost: number; every: number; power: number; v: Record<string, number> }
interface Way { name: L; desc: L; v: Record<string, number>; less?: Record<string, number> }   // less: what it costs; falls out at step 5
towerStats(type, level, branch, craft = 0)                    // level 5 = the branch × power; ways applied here where they are plain numbers
```

Field by field, so that nobody has to guess:

| field | means | used by |
|---|---|---|
| `push` | steps back along the road | wind, portal |
| `arc` | width in degrees, 360 = all round | brazier, wind |
| `cap` | the most it holds, has lying, or may take | runes (runes), souls (lights), hex (dearest toad) |
| `quick` | 0..1 off the reaction clock of neighbours | pylon .2 .3 .45 .5 .6 |
| `hit` | extra damage of neighbours | pylon.b .2 |
| `free` | how much faster jams run out, 1 = as usual | moonwell |
| `bonus` | falcon none · mortar share on the ground · pylon reach for neighbours · moonwell.a great ability · the old two as today | |
| `radius` | roost: half width · orrery: touch · pins, moonwell: none | |
| `count` | roost: length in steps · orrery: moons · portal: charges · titan.b: length of the waves | |

`describeTower`, `towerName`, `towerDesc` take level 5: the name becomes `{branch}` with the act's name as a line of its own under it.

Host only, in `TowerX` (all fields: `contracts.md` B1), lost without harm unless noted: `actCd` (**kept**, `revive.ts`, from `act`), `reactT`, `quick`, `reach`, `hit`, `surge`, `rest` (way 1 of several), `souls` (**kept** through `ramp`), `charges` (**kept** through `ramp`), `passUntil`. In `Mob`: `markT markBy reactT crackT last ripe gustT orb toadT arch downT`. `arch` is a bit per road plot and is lost with the host: then they may be sent once more. Fine.

### 9.2 On the line

| what | bits or bytes | when |
|---|---|---|
| `towers`: `level` 3 bits as today, `by` 3, `craft` 4, `lent` 3, `mode` 2 | 2 bytes a tower | once, and when changed |
| `towers.act` | `q` 32, 1 byte | each .5 s, only level 5: ≤ 4 towers |
| `enemies.mark` | 3 bits | changing group |
| `event react` | 9 bytes, code 12 | ≤ 6/s, 12 more at an ability |
| `event wake` | 12 bytes, code 13 | ≤ 4 per 12 s |
| `event tower` | 11 bytes, code 14 | ≤ 8/s: `soul` only for those within range of a lantern, `quake` and `gust` one a stroke |
| projectiles | as today, one `shot` each. `pixie`: one `shot` for the whole throw with `n` and the ids come from the same picture's `targetId`; guests draw the rest. `impact` of pixies is not sent | |
| zones | `path` 3, `v` `q` 8, `p` 2, beside `dir` and `len` that heroes.md asks for | once per zone |

Reckoned, not measured, for a hard wave with four players: marks 25, reactions 60, tower events 90, acts 15 bytes a second to each guest, so about .2 kB/s, and the rest is shots and zones, which cost what they cost today. `tests/net-session.test.ts` prints the number (its limit is 40 kB/s with 200 monsters); add a board of the fourteen new towers to it.
`PROTOCOL` goes up once for the whole of round four (growth.md). Lists in `src/net/schema.ts` only ever grow at the end: `TOWER_IDS`, `PROJ`, `ZONE`, `SOLD`, `SRC`. `cleanCommand`: `mode` whole 0 to 3, `plot` as the others. `guard.seat`: `hand` at most 9, known, no doubles. `compact.ts`/`revive.ts`: `by craft mode lent` straight, `act` → `actCd`.
Guests guess: `mode` and nothing more. A bought awakening shows when the host says so.

### 9.3 Cost of simulating

| tower | each step | note |
|---|---|---|
| brazier, orrery, pylon, moonwell | one pass over those within range | the grid in `src/sim/world.ts` |
| orrery | moons × near ones; radius check first | 8 moons × 20 |
| roost | choice only when ready, at most one tower per step (others wait a step) | |
| runes | each monster on the ground against the runes in its own piece of road (`s / 4`) | never all against all |
| pixie | target lost → `near(4)` at most 6 lights per step | |
| react | bursts sort at most 12 | |

The test `carries a full house within the time budget` in `tests/sim-core.test.ts` (220 monsters, 15 towers; about 1 ms a step on a quiet machine today, limit 12) gets a second run with the new towers, all awakened. Aim: no more than one and a half times the old ones on the same machine.

### 9.4 Sounds

New ids with `LIMIT`; those in the sheets, and here the rest in one place. All acts are `bus 'wake'`: at most 2 at once, music −3 dB for a second.
`falcon_out [.12,2] falcon_hit [.07,3] drake_out [.3,2] drake_fire [.3,2] gust [.25,2] titan_hit [.12,2] stone_up [.3,1] rune_lay [.4,1] rune_go [.08,3] orb_hit [.06,3] well [3,1] soul_in [.1,2] soul_out [.08,3] port_in [.12,2] port_out [.12,2] pixie_out [.15,2] pixie_hit [.07,3] ley_switch [.1,1] hex_word [.3,2] toad [.15,3] mortar_up [.15,2] mortar_burst [.1,3] fire_lick [.3,2] wall_grow [.3,2] wall_fall [.2,2] react_* [.09,2]` · loops `loop_fire`, `loop_moons`, `loop_ley` (one voice each for the whole board, volume by how many and how near) · `wake_<id>` for all 24 `[1,1]` · `wake_up` when one is awakened: silence, one deep bell, all strings.
Old ids get new sound and keep their place: `watch_shot long_shot pin_fan thimble_shot thimble_land bead_land iron_slam moth_throw moth_land lav_puff leyden_zap static_pulse globe_pulse frost_burst toy_march thorn`. `built_wood built_metal built_glass` become `built_stone` (moon, moss), `built_dark` (basalt), `built_ice` (frost, moonwell, orrery).

### 9.5 Every place a tower must be added

The compiler finds: `TOWERS`, `ROWS`, `WORTH`, `AWAKE`, `Record<TowerId, …>` in the view and audio. **It does not find**: `MUZZLE` (one row for each that shoots: falcon 3.0/3.5/4.0/4.0/4.0, roost 2.6…, souls 2.4, pixie 2.2, mortar 2.0, hex 2.6, all at level 5 as the branch × 1.14) · `TOWER_IDS` · radial menu: road plots build `pins` straight away (`radial.ts:71, :162, :166`) → now only if exactly one in the hand fits · `view/towers/index.ts:69` (list of those with a beam: lens, pylon) · `plots.ts` (range ring: brazier and wind draw their cone when `arc < 360`, orrery draws the ring itself, roost a dashed one) · `advise.ts` · `tools/menus.mjs`, `tools/balance/layouts.ts` · the pictures `towers/<id>.webp` (world.md) · Night Horde does not use towers at all.
Roof of levels: `sim.ts:106, 119, 139`, `bot.ts:132`, `towers.ts` (`lvl`, `upgradeListCost`, `towerName`, `muzzle`), `variantOf`.

---

## 10. Building it, and making sure

### 10.1 Order

1. `elements.ts` with marks and the six, hooks empty. Old towers and five old Wardens get their element. Run the balance: the board should be +5 to +12 % stronger with two elements. 2. Types, `towerStats`, `craft`, level 5 for `watch` only, the whole way to the ring, bot and net. 3. The seven simple new ones: falcon, brazier, titan, pixie, mortar, wind, hex. 4. Those with things on the road: runes, portal, roost (moving zone). 5. orrery, souls, moonwell, pylon. 6. All acts. 7. Ways and signatures. 8. Hand. 9. Fit. Models can be made beside all of this, one a file: `src/view/towers/toys/<id>.ts`.

### 10.2 Tests (`tests/sim-towers.test.ts`, new `tests/elements.test.ts`, `tests/hand.test.ts`)

- All 24: build at level 1, go to 5 in both branches, each hits what its badge says and never anything else. `air: false` never harms one that flies. `falcon` never harms one that walks, **unless it has been thrown into the air** (`EF.LOW` on a walker; a bird under way may land its blow up to .6 s after), except with its act. The same for every rule that says flyers: Falcon Eyes, Wyvern Bane, Tinn's Skewer.
- Six pairs, both orders, same result. Mark 4 s, pause 6 s, bosses 4 s. Same element: no reaction. One tower: no more than one each 2.5 s (1.0 with pylon.b). Great: no more than 12. No reaction marks, except wildfire.
- Burning does not mark. Smoke does. A portal never sends the same one twice, never a boss, never one with loot on the way out.
- Runes: never over `cap`, none nearer than 6 to the gate, still there after the wave, gone with the tower.
- Wind: two shrines do not push the same one twice within 3 s. Sum of all pushes: the 4 u rule of heroes.md 2.2.
- Toads: no bite, no throw, no theft, no mending, no door; wings fall; health unchanged when they turn back; coins the same.
- One awakening a player; a friend's does not count; the one who leaves; selling gives the place back; two with `hammer6`.
- Act waits for its condition and fires within .2 s of it. Jam stops its clock. `{ n }` in the texts equals `every`.
- Ways: every one changes something measurable; switching `craft` from 2 to 12 changes which.
- Host change: everybody stands as at the last calm: level, points, ranks, cards, hand, eight souls in the lantern, charges of the arch, the clock of the act. Runes on the road are **laid anew** at once when the calm is taken up (as many as lay there, by the tower's own rule). A wave that was going on begins again.
- One roof for coins: all sources at once, one wave: 25, never 26. Mine, bounty and stars outside it.
- An arch's act: 20 monsters under two awakened arches: nobody through twice, never more than 8 at a time.
- Ballista awakened on the first island; a `w` tower awakened on the second, and `0` after the run. `taste` is not used up by a run where it was not awakened.
- Way `less`: at step 5 both `v`, no `less`.
- Strengths per coin (10.3): the test fails outside the bands.
- `cleanCommand('mode')`, `guard.seat(hand)`. Codec: bytes of a hard picture under budget.
- `suggestHand`: 12 rows of 3.2, 5000 random sets; with all learned: consecutive islands share at most five, all 24 come up. `dailyHand`: 400 dates.
- Words against elements (`tests/words.test.ts`): no tower whose role, text or branch says flyers, wings or air carries an element that more than one flying kind is tough against.
- Words: world.md's test over `content/towers.ts`.

### 10.3 Balance list, in this order

`node tools/balance.mjs --pick +<id>1,+<id>3,+<id>4a,+<id>4b,+<id>5a,+<id>5b --seeds 3 --traffic` for all 24, with a calm of 12 s before the wave (new switch `--calm`, for runes and souls).

| what | should land in |
|---|---|
| level 1, per 100 coins | **9 to 22** (falcon counted in the air only: 40 to 60) |
| the step from 3 to a and from 3 to b, per 100 coins | **9 to 22**, and a and b within a third of each other on average over the five kinds of traffic |
| level 3, whole price | 7.5 to 15 |
| awake, over its branch, per 100 coins | **9 to 16** |
| measured in a set-up of their own, same bands | pins (in front of four towers; as today ± 5, it is the road plots that hold it back), musicbox, pylon and hex (beside four), portal (20 u of covered road behind it), moonwell and moneybox (over a whole run) |
| no tower best in all five kinds of traffic | |
| reactions | 10 to 20 % of all damage by the good bot over whole runs; over 22 % → `own` 3.0 |
| hand | the good bot with `suggestHand` wins no more than 6 points more than with the best of ten random hands that pass the checks, and no less than 4 points fewer |
| old islands with the old ten only | as today ± 3 points |

The first three rows are a test (`tests/tower-worth.test.ts`, slow suite): it fails outside the band. If one is off: change `dmg` or `dps` first, then period, never price (the prices have been chosen so that one can remember them).

What I measured with a rough copy (two or three seeds, hero Linnea or none), so that one can see whether the real one behaves likewise. **With the numbers as they were then**; where a sheet says `aim`, the number has been changed since to bring it into the band, and the sheet counts. Strength in percent for one more:

| | 1 | 3 | a | b | a awake |
|---|---|---|---|---|---|
| falcon, in the air | 20 | 56 | 111 | 106 | |
| brazier | 10 to 12 | 26 | 58 | 42 | 91 |
| roost | 21 | 63 | 113 | 86 | 187 |
| wind | 14 | 30 | 84 | 77 | 120 |
| titan | 11 | 28 | 56 | 45 | 92 |
| runes | 9 | 26 | 43 | 40 | 93 |
| orrery | 20 | 50 | 78 | 48 | 142 |
| souls | 11 | 21 | 27 | 38 | 76 |
| portal, mixed traffic | 3 | 21 | 42 | 41 | 55 |
| pixie | 9 | 25 | 54 | 49 | 93 |
| hex | 14 | 29 | 52 | 71 | 69 |
| mortar | 18 | 47 | 95 | 75 | 143 |
| pylon, beside two without an element, with reactions | 10 | 24 | 26 | 32 | |
| for comparison: watch | 6 | 16 | 33 | 34 | 91 |
| thimble | 12 | 29 | 50 | 59 | 93 |
| leyden | 19 | 53 | 83 | | 150 |
| lavender | 19 | 51 | 63 | | 111 |
| lens | 16 | 37 | 62 | | 113 |
| toybox | 15 | 26 | 48 | | 83 |
| globe | 26 | | 106 | | 139 |

Strongest per coin among the new: roost and orrery at level 1. The orrery has already lost 8 % for that. If the roost is in every good hand after a week of bots, take 6 % of its damage before anything else.

Not measured, only reckoned: moonwell, ways, signatures, pylon awake, the last values of hex awake and the Great Bell.

### 10.4 Left out on purpose

- No fifth element, no tower that changes element by itself except with the pylon.
- No tower that needs to be steered. One button, on six of them.
- No act that stops a boss for more than .9 s.
- No steering of the whirlwind: a button for its direction was tried on paper. It can only ever push along the road, so there was nothing to choose.
- No tower that earns coins beside the mine; toll, toad skins and the falcons' finds are capped at 12, 10 and 8 a wave, and all of them together by the purse of 7.3.
- No wall number two. Only the Bramble Wall blocks, so the road stays readable.
