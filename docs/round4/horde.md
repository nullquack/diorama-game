# ROUND 4 · NIGHT HORDE

Design for section 13 of `docs/ROUND4.md`. For those who build `src/swarm/**`.

## 0. How to read this

- **u** = one unit of ground ("step / skritt" in texts). **Beetle** = `beetle(w)`, the health of one ordinary goblin at this minute: the measure for abilities, relics and reactions, as today (`force(w, me, n)` = n beetles × half of the might).
- **Ids stay.** Every table gives `id`, then the new words. What is not named keeps its text and its number. Row order in `WEAPON_IDS`, `HERO_IDS`, `ENEMY_IDS`, `RELIC_IDS`, `PASSIVE_IDS`, `STAGE_IDS` never changes; new ones go last.
- Tokens in texts (`{dmg%} {+amount} {slow:p}`) are those of `src/swarm/content/weapons.ts`.
- EN and NO are both originals. Names are final.
- Numbers marked **measured** come from `tools/swarm-bot.mjs` on a copy of today's code with the change built in. The rest is reckoned, and says so.

Who decides what, where files touch:

| subject | owner | what this file does |
|---|---|---|
| hand, aim, buttons, `cast`, HUD sizes | `controls.md` 16 | follows it. Beetles and seconds of ability a: **section 4 here wins** over controls 16.2 and heroes 8.1 |
| what each Warden's weapon and ability **is** | `heroes.md` 8 | follows ids, verbs, traits. **Weapon numbers in section 7 here win**, they were measured |
| bodies, minds, casts, the Ash Dragon at night, habit texts | `monsters.md` 10 | taken as they stand. Only section 14 adds to them |
| words banned everywhere, the Hearth, arena shrines' shape | `world.md` 1, 2.2 | follows; names of night things are here |
| marks and reactions by day | `towers.md` 1 | same four elements, same six pairs, same names and pictures. Section 15 decides the night |

### The mode in three sentences

The light of the Hearth reaches only so far. Beyond it lie wild islands where nobody has lit anything, and that is where the horde gathers after dark. A Warden takes a spark along, and has one job: keep it burning until morning.

So "the light went out" is the Warden's own **spark / gnist**. There is no Hearth on these islands and nothing to guard but yourself and your friends.

---

## 1. Words of the night

| id or idea | was | EN | NO, and how it bends |
|---|---|---|---|
| the mode | Night Swarm | Night Horde | Nattehorden |
| `figure` | Figure | Warden | vokter, vokteren |
| `pest` | pest | monster | monster, monsteret, monstre, monstrene |
| passive | keepsake | talisman, talismans | talisman, talismanen, talismaner |
| relic | curiosity | relic, relics | relikvie, relikvien, relikvier |
| `elite` | fine specimen | crowned one, crowned ones | en kronet, kronede, de kronede |
| meta, the box | sewing box | the Knapsack | skreppa |
| the desk | desk | the Camp | leiren |
| errand | errand | quest, quests | oppdrag, oppdraget, oppdrag |
| album | album | the Chronicle | Krønika |
| shrine `lamp` | lamp | beacon, beacons | varde, varden, varder |
| shrine `cursed` | cursed lamp | cursed beacon | forhekset varde |
| shrine `fountain` | fountain | spring | kilde |
| shrine `scales`, `stall` | | scales, the magpie's stall | vekt, boden til skjæra |
| glimmer | glimmer | glimmer | glimt (unchanged) |
| gold | gold | gold | gull (unchanged, only for the Night Horde; by day it is coins and stardust) |
| boon | boon | boon | gave (unchanged) |
| vow, mastery, night, dawn | | unchanged | løfte, mesterskap, natt, daggry |
| evolution | evolution | evolution | utvikling (unchanged) |
| dash | roll | dash | **byks**, bykset, å bykse, bykser |
| jam, `jam` | jam | cloudberries | multer |
| arena | arena | island | øy, øya. "Arena" only in code |
| to sew in, to unpick | | to pack, to unpack | å pakke ned, å pakke ut |
| great ability | | unchanged | den store evnen |
| ability a | (new) | ability | evne, evnen |
| lamplight (buff) | | beacon light | vardelys |

Rest of the swaps for lines that are not listed below: pest → monster, pests → monsters, fine specimen → crowned one, keepsake → talisman, curiosity → relic, sewing box → Knapsack, "ruller / rulling" → "bykser / byks".

The magpie stays. She has followed the light here too, and she is the only one who knows the way.

`world.md`'s `tests/words.test.ts` covers `src/swarm/content/*`, `src/swarm/ui/strings.ts` and every `def.ts`. Add to its banned list for the night files: EN `sewing|keepsake|curiosit(y|ies)|parlour|jam`, NO `syskrin|tilbehør|kuriositet|syltetøy|rull(e|er|ing)?`. Allowed: "rolls / ruller" in the texts of `pillbug`, `marbles`, `hay` (things that really roll).

---

## 2. What is new, in one table

| | today | round four |
|---|---|---|
| own weapon | finds its own target | the same, and follows the hand while the button is held (`controls.md` 16.1) |
| abilities | dash, great one | dash, **one ability**, great one |
| Wardens | 6 | 10 |
| weapons | 22 | 26 |
| monsters | 19 | 26 |
| bosses | 4 | 5 |
| elements | none | on those with a name only (section 15) |
| own progression | 25 steps, 77 quests, mastery | the same ids and prices, new words, **15 new quests** |
| numbers changed on purpose | | Saga, Flint, Rune's staff, groups of two to four (section 17) |

---

## 3. Aiming at night

All rules in `controls.md` 16.1. What the four new weapons do with the hand (`atk 2`), and what each old one gains by it:

| weapon | no hand on it | hand on it | why one would bother |
|---|---|---|---|
| `sledge` | turns at the thickest place within `area` | flies straight at the hand's point and turns **there**, at least 3 u and at most `area` away. Further hammers share the circle evenly from that line | a short throw is home sooner: at 4 u it comes round almost twice as often |
| `glo` | thickest place within `reach` | the hand's point, at most `reach` from Embla. Stays there as long as the button is down | keep him on the crowned one, or at the gap |
| `icespear` | nearest within `area` + .3 | first thrust along the hand, the others by their fixed angles from it | line them up; tip on the big one |
| `ravenknives` | nearest within `area` | `meant()`, else straight on, fan as usual | pick the one that looks the other way |

- **It is worth doing** (`controls.md` 16.1): with the hand on it the own weapon works 25 % faster, and its first hit on a crowned one or a boss counts double (each monster once in 6 s). With the better choice of target that is a third more out of the own weapon, about 8 % of everything. It is taken back from everybody in `rules.hp` (17.4): the hand is the normal strength.
- `thick()` is not asked while the hand is on it, so a held button is **cheaper** than none.
- Evolved own weapons obey too. `glo` evolved turns its breath toward the hand from where he hangs.
- The picture: no aim line at night. Only the small ring at the pointer and, on those it means, the same bracket as by day. With a stick or a thumb: a faint line of 3 u from the Warden, alpha .35.

HUD: as `controls.md` 16.3. Two dials beside each other, a (3.625rem) and r (4.25rem), dash 3rem. In a company of four the friends' cards show only r. Key hint on the a dial for the first three nights, then only on hover.

---

## 4. The one ability

Slot **a**. Button, shape, reach, preview and landing as rank 2 by day. Here are its night numbers and its night text (shown in the Camp, in the pause picture and on hover; the day text names roads and towers, which do not exist here).

Damage in beetles. Cooldown `cd / (1 + .5 × (haste − 1))`, radius × √area, lasting things × lasting. From level 20 of the night: damage × 1.5, by itself, no card, no message. Bosses: full damage, held or pushed for a fifth.

| id | what it does at night | beetles | cd s | mark |
|---|---|---|---|---|
| `rootarrow` | three arrows, fan .3, length 14, each stops in the first. Roots that one and those within 2.2 u for 1.5 s | 3.0, neighbours 1.5 | 8 | wild |
| `goldseam` | path 4 to 6.5 u, width 1.4, untouchable on the way. Cuts, and the seam bursts .7 s later | 1.2, then 3.0 | 8.5 | |
| `inkline` | across the hand, span 6. Nothing on foot crosses for 2.4 s (golems and bosses: 1 s at half speed). Inked | 1.4 on touch | 9 | |
| `punchbolt` | 18 × 1.3, straight through everybody, knock 4.5 | 3.8 | 9.5 | |
| `flareup` | r 3.6 at the point. Whoever burns goes off and gives half to others within 1.7, but nobody takes that from more than two; the rest catch fire (3 s, .5 beetles a second) | 3.2 | 6 | fire |
| `haulin` | line 11 × 1.2, takes up to 6, lays them 2.2 u in front of her, held .8 s | 2.0 | 8.5 | |
| `calledhome` | lands r 2.2, stun .4. Second press within 3 s: comes home, width 1.5; more than 8 u to go: × 1.25. Not pressed: comes home by itself after 3 s | 1.8, then 3.4 | 8.5 from the catch | storm |
| `fetch` | Glo takes the largest ordinary one within 1.8 u of the point, up to 9 u away, and drops it where they stand thickest, r 2.4. Crowned ones and bosses are not lifted: he bites | 3.2 (bite 5) | 9 | fire |
| `leap` | 2 to 7.5 u, untouchable, landing r 2.6, slow .6 for 2 s. Flyers × 1.4 and on the ground for 2 s | 3.4 | 8 | frost |
| `shadowstep` | 7 u, at once. Cuts r 1.6 where he arrives. Leaves a copy for 3.5 s: throws his knives at 50 %, and everything within 5.5 u goes for it instead of him. Second press: back to it. A second press counts from .3 s after the first, here and for `calledhome` | 1.6 | 8.5 | |

Co-op: everybody is hit the same whoever stands near; a friend is never pushed, held or pulled. The copy draws monsters from all Wardens. Two haul-ins on the same monster: the first one counts.

Worth, reckoned: 9 to 12 % of a Warden's damage from minute 4 to 12. Measure with `--abilities` (section 17.5). Over 15 %: take it from the beetles, never from the seconds.

| id | night text EN | night text NO |
|---|---|---|
| `rootarrow` | Three arrows. Whoever they hit grows fast, and so do the nearest ones. | Tre piler. De som blir truffet, gror fast, og det gjør de nærmeste også. |
| `goldseam` | Dashes through them and leaves a seam of gold. A moment later it bursts. | Bykser gjennom flokken og etterlater en søm av gull. Et øyeblikk senere sprekker den. |
| `inkline` | Draws a line. Nobody on foot crosses it for a while. | Setter en strek. Ingen til fots kommer over den på en stund. |
| `punchbolt` | One heavy bolt through all of them. They end up further away. | Én tung bolt gjennom hele rekka. De havner lenger unna. |
| `flareup` | Those who burn go off. Those who do not, do now. | De som brenner, smeller. De som ikke brenner, gjør det nå. |
| `haulin` | A line of light that gathers up to six of them in front of her. | En line av lys som samler opptil seks av dem foran henne. |
| `calledhome` | The hammer lands there. Press again, and it comes home through whoever is in between. | Hammeren lander der. Trykk igjen, så kommer den hjem gjennom alle som står mellom. |
| `fetch` | Glo picks up the biggest of them and drops it on the rest. | Glo plukker opp den største og slipper den på resten. |
| `leap` | Over their heads and down hard. What flies comes down with her. | Over hodene på dem og hardt ned. Det som flyr, blir med ned. |
| `shadowstep` | Steps away and leaves a copy. They go for the copy. Press again to trade back. | Tar et skritt til side og setter igjen en kopi. De går løs på kopien. Trykk igjen for å bytte tilbake. |

The bot: `cast a` as soon as `autoAim()` finds 4 or more in the shape, or a crowned one and 2 others; `calledhome` again when 4 or more stand in the line home; `shadowstep` only when 3 or more are within 2 u, to the emptiest side; `inkline` toward the thickest side, when 5 or more are within 6 u.

### 4.1 The great ones

The six old ones keep today's numbers except Saga's (17.1). With `atk` at their side they take the hand's point where `heroes.md` 8.2 says so.

| id | numbers at night | text EN | text NO |
|---|---|---|---|
| `hunt` | as today: three rows of five, 7 beetles (boss 5), run toward the hand | The ride goes straight through the picture. It does not swerve. | Ferden går tvers gjennom bildet. Den svinger ikke unna. |
| `shards` | **4.5 s**, r 4, .86 per .2 s, end 5 in r 5.4 | For a few seconds she is a whirl of steel and gold. Nothing can hurt what is already in pieces. | I noen sekunder er hun en virvel av stål og gull. Det som alt er i biter, kan ingen skade. |
| `chapter` | as today | Signs fall from the sky, one after another, where they stand thickest. | Tegn faller fra himmelen, ett etter ett, der de står tettest. |
| `bonfire` | as today | A ring of fire that stays where he lit it. | En ring av ild som blir der han tente den. |
| `patchwork` | as today | Morning comes early for a moment. Everybody is mended and shielded. | Det blir morgen et øyeblikk. Alle blir lappet og skjermet. |
| `holdline` | as today | Four of the sky guard stand around him, and nobody gets past. | Fire fra himmelvakta stiller seg rundt ham, og ingen slipper forbi. |
| `greathammer` | r 4.2: 12, stun 1.6; r 11: 3, flyers down 3 s | Falls where you point. Everything that flies comes down. | Faller der du peker. Alt som flyr, kommer ned. |
| `ride` | 4.5 s, untouchable, speed × 1.4, breath 5.5 u, half angle .6: .9 per .25 s, burns; landing r 5: 3, knock 3 | Glo is very large for a while. Nothing reaches her up there. | Glo er svær en stund. Der oppe når ingenting henne. |
| `fimbul` | r 7: freeze 2.4 s (bosses half speed 5 s), .7 per .5 s for 5 s, end 6 | It snows where you point. Everything stands still, and then the ice breaks. | Det snør der du peker. Alt står stille, og så sprekker isen. |
| `fourofhim` | 7 s: three copies throw his knives at 70 %; monsters choose among the four | They cannot agree on whom to go for. | Monstrene blir ikke enige om hvem de skal gå løs på. |

Names as in `heroes.md`. `patchwork` is called **Light over the Land / Lys over landet** here too.

---

## 5. The ten Wardens at night

`src/swarm/content/figures.ts`. Traits keep their ids (`<hero>`, `<hero>1`, `<hero>2`). Numbers that are not in the table are today's.

| id | weapon | hp | speed | always (numbers) | ability | great |
|---|---|---|---|---|---|---|
| linnea | `longbow` | 100 | 6.2 | crit +2 % for every third level, at most 26 | `rootarrow` | `hunt` |
| saga | `opener` | **114** | 6.2 | armour **1 + ⌊level / 8⌋** | `goldseam` | `shards` |
| rune | `quill` | 95 | 5.9 | area +1 % a level, at most 40 | `inkline` | `chapter` |
| flint | `matches` | 112 | 6.6 | ails **+.25**, fire spreads | `flareup` | `bonfire` |
| naal | `needle` | 108 | 6.1 | talismans × 1.2 | `haulin` | `patchwork` |
| tinn | `musket` | 116 | 5.7 | +1 amount at level 20 and 40 | `punchbolt` | `holdline` |
| tora | `sledge` | 134 | 6.0 | armour 2 + ⌊level / 10⌋; every 7 s lightning on the strongest within 12 u: 4 beetles, stun .5 | `calledhome` | `greathammer` |
| embla | `glo` | 116 | 6.3 | armour 1 + ⌊level / 12⌋; pull on glimmers × 1.5; helpers and Glo × 1.2 | `fetch` | `ride` |
| ylva | `icespear` | 114 | 6.4 | armour 1; weapons +2 % for every monster within 3.2 u, at most 24 % | `leap` | `fimbul` |
| ravn | `ravenknives` | 90 | 6.6 | +1 % a level, at most 28: a blow goes through him | `shadowstep` | `fourofhim` |

Ravn's trait is rolled with `w.rng` in `hurt`, after the dash's own safety. A blow that misses him makes no sound but a soft `knife_back` and no number.

| id | EN | NO |
|---|---|---|
| linnea | Two per cent more telling hits for every three levels of the night, up to twenty-six. | To prosent flere kritiske treff for hvert tredje nivå natta gir, opptil tjueseks. |
| linnea1 | **Long Sight** · Whatever is more than eight steps away takes 25 % more damage. | **Langsynt** · Alt som er mer enn åtte skritt unna, tar 25 % mer skade. |
| linnea2 | **Light Feet** · Every dash is followed by two seconds in which all weapons work 50 % faster. | **Lette steg** · Hvert byks følges av to sekunder der alle våpen jobber 50 % raskere. |
| saga | More health than most. One armour from the start, and one more for every eighth level. | Mer helse enn de fleste. Én rustning fra starten, og én til for hvert åttende nivå. |
| saga1 | **Mended With Gold** · Every thirtieth monster she fells mends her by 4 health. | **Lappet med gull** · Hvert trettiende monster hun feller, lapper henne med 4 helse. |
| saga2 | **Fine Cracks** · The less health she has left, the harder she hits: up to 50 % more damage. | **Fine sprekker** · Jo mindre helse hun har igjen, jo hardere slår hun: opptil 50 % mer skade. |
| rune | Everything he does reaches one per cent further for every level, up to forty. | Alt han gjør, rekker én prosent lenger for hvert nivå, opptil førti. |
| rune1 | **Second Edition** · Two more chances every night to have the cards dealt again, and one to strike a card out. | **Andre utgave** · To ekstra muligheter hver natt til å få kortene delt ut på nytt, og én til å stryke et kort. |
| rune2 | **Footnotes** · Every twelfth monster he fells bursts, and takes its neighbours with it. | **Fotnoter** · Hvert tolvte monster han feller, sprekker og tar med seg naboene. |
| flint | What burns, spreads: when a burning monster falls, the nearest ones catch fire. All fire and poison work 25 % harder. | Det som brenner, sprer seg: Når et brennende monster faller, tar de nærmeste fyr. All ild og gift virker 25 % hardere. |
| flint1 | **Short Fuse** · Burning monsters take 20 % more damage from everything. | **Kort lunte** · Brennende monstre tar 20 % mer skade av alt. |
| flint2 | **Hot Heels** · Leaves fire behind when he dashes. | **Hete hæler** · Legger igjen ild når han bykser. |
| naal | Talismans count for a fifth more in her hands. | Talismaner teller en femdel mer hos henne. |
| naal1 | **Nothing Wasted** · Begins the night with a talisman of her choice. | **Ingenting går til spille** · Begynner natta med en talisman etter eget valg. |
| naal2 | **Double Stitch** · All mending counts for half as much again, and what is too much becomes a shield. | **Dobbeltsøm** · All lapping teller halvannen gang, og det som blir for mye, blir til skjold. |
| tinn | One more of everything at level 20 and again at level 40. Slow to get there. | Én til av alt på nivå 20, og igjen på nivå 40. Treg med å komme dit. |
| tinn1 | **At Attention** · Standing still for a second: 2 armour more, and 20 % more damage until he moves. | **Giv akt** · Står han stille i ett sekund: 2 rustning mer og 20 % mer skade til han flytter seg. |
| tinn2 | **Sky Steel** · The first blow every twelve seconds bounces off. | **Himmelstål** · Det første slaget hvert tolvte sekund preller av. |
| tora | Every {t} seconds lightning strikes the strongest one nearby, by itself. Her apron counts as armour. | Hvert {t}. sekund slår lynet ned i den sterkeste i nærheten, helt av seg selv. Forkleet hennes teller som rustning. |
| tora1 | **Thick Gloves** · Whoever hits her gets a shock. (2 beetles, r 2, once per .6 s) | **Tykke hansker** · Den som slår henne, får støt. |
| tora2 | **Good Arm** · Everything that is thrown or shot flies a quarter further and hits a tenth harder. (`reach` +.25, might × 1.1 for weapons whose `uses` has `reach`) | **God arm** · Alt som blir kastet eller skutt, flyr en firedel lenger og treffer en tidel hardere. |
| embla | Reaches for things from half as far again, and everything that fights for her is a fifth stronger. | Rekker etter ting halvannen gang så langt, og alt som slåss for henne, er en femdel sterkere. |
| embla1 | **Two to Feed** · Everything that mends her also makes Glo bite half as hard again for {dur} seconds. (6; not the slow mending of `honey`, which would keep it on for ever) | **To å mette** · Alt som lapper henne, får også Glo til å bite halvannen gang så hardt i {dur} sekunder. |
| embla2 | **Not Her** · When she is below a third of her health, Glo shields her. (30 shield, once per 45 s) | **Ikke henne** · Når hun har under en tredel av helsa igjen, skjermer Glo henne. |
| ylva | Weapons {k} % faster for every monster within {r} steps, {max} % at most. | Våpen {k} % raskere for hvert monster innen {r} skritt, høyst {max} %. |
| ylva1 | **Cold Blood** · Slowed and frozen monsters take a fifth more. | **Kaldt blod** · Monstre som er bremset eller frosset, tar en femdel mer skade. |
| ylva2 | **Grim Finds Things** · Every {t} seconds the wolf brings something useful. (25; 70 % `glim2`, 20 % `coin`, 10 % `jam`) | **Grim finner ting** · Hvert {t}. sekund kommer ulven med noe nyttig. |
| ravn | One per cent chance for every level, up to {max}, that a blow goes through him and out the other side. | Én prosent sjanse for hvert nivå, opptil {max}, for at et slag går gjennom ham og ut på den andre siden. |
| ravn1 | **Out of the Dark** · For {dur} seconds after a dash everything he throws counts as from behind. (1.6) | **Ut av mørket** · I {dur} sekunder etter et byks teller alt han kaster, som bakfra. |
| ravn2 | **Empty Pockets** · The big ones drop twice as much. (crowned ones: two chests' worth of gold and glimmers, still one chest) | **Tomme lommer** · De store slipper dobbelt så mye. |

`masteryText`: "Every level: 1 % more damage and a little more health. Every fifth: one more chance to have the cards dealt again. Level 20: gold trim on the coat." / "Hvert nivå: 1 % mer skade og litt mer helse. Hvert femte: én mulighet til å få kortene delt ut på nytt. Nivå 20: gullkant på frakken."
(Level 20 today gilds a frame. Now: the trim colour of the Warden's own night outfit becomes `#e8b64c` with the gold sheen of `world.md`; same flag, no new field.)

New ones in hand: Tora, Ylva, Embla and Ravn use their day bodies and `attack` curves. Glo and Grim are helpers here (section 7). Flint carries **embers in his open hand**, Nål a **shuttle of light**, Tinn a **hand ballista with a bell mouth** in the steel of the sky guard (`heroes.md` 8.3, last lines); the other seven carry what they carry by day.

---

## 6. The twenty-two weapons

Ids, numbers, steps, partners and `uses` unchanged except where section 17 says so (`quill`, `opener`, `matches`). "Becomes" is the evolution. The element is used in section 15 only.

| id | EN | NO | becomes, EN | becomes, NO | element |
|---|---|---|---|---|---|
| longbow | Longbow | Langbuen | Northern Bow | Nordlysbuen | |
| opener | The Mended Blade | Det lappede sverdet | Daybreak | Morgengry | |
| quill | Ink Staff | Blekkstaven | The Last Word | Siste ord | |
| matches | Handful of Embers | En neve glør | Midsummer | Sankthans | fire |
| needle | Shuttle of Light | Lysskyttelen | The Norns' Loom | Nornenes vev | |
| musket | Hailbow | Haglbuen | The Salute | Salutten | |
| mortar | Star Mortar | Stjernemorteren | Meteor Shower | Stjerneregn | fire |
| globe | Frost Orb | Frostkula | Blizzard | Snøstormen | frost |
| lens | Sunstone | Solsteinen | Sun Mirror | Solspeilet | |
| leyden | Thunderstone | Tordensteinen | Thunderstorm | Tordenværet | storm |
| censer | Witch's Kettle | Heksekjelen | Puffballs | Røyksoppene | wild |
| toybox | Knights' Horn | Ridderhornet | The Stone Guard | Steinvakta | |
| musicbox | Elven Harp | Alveharpa | Lullaby | Vuggesangen | |
| pins | Thorn Ring | Tornekransen | The Hedgehog | Pinnsvinet | wild |
| iron | Titan's Fist | Jotunneven | The Titan Walks | Jotunen går | |
| lantern | Spark Lantern | Gnistlykta | Lighthouse | Fyrlykta | fire |
| top | Wind Wheel | Vindhjulet | Ring Dance | Ringdansen | storm |
| scissors | Moon Sickle | Månesigden | The Harvest | Innhøstingen | |
| marbles | Sky Pearls | Himmelperlene | Full Moon | Fullmånen | |
| planes | Swallows | Svalene | Thousand Cranes | Tusen traner | |
| cuckoo | Hour Bell | Timeklokka | Midnight | Midnatt | |
| buttons | Coin Sling | Myntslynga | Dragon's Hoard | Drageskatten | |

| id | text EN | text NO |
|---|---|---|
| longbow | Quick arrows at whatever is nearest. Wants distance and a clear view. | Raske piler mot det som er nærmest. Vil ha avstand og fri sikt. |
| opener | Sweeps in front of you, then behind. Go where they are. | Feier foran deg, så bak deg. Gå dit de er. |
| quill | Ink that finds its own way and bursts. Inked monsters take {more:p} more from you. | Blekk som finner veien selv og sprekker. Med blekk på seg tar de {more:p} mer skade av deg. |
| matches | Embers where they stand thickest. The ground burns for a while. Lead them through it. | Glør der de står tettest. Bakken brenner en stund. Lokk dem gjennom. |
| needle | Leaps from monster to monster. The thread of light stays behind and cuts. Best where they stand close. | Hopper fra monster til monster. Lystråden blir hengende og skjærer. Best der de står tett. |
| musket | A cone of hail that shoves them back. Stand close, stand firm. | En vifte av hagl som dytter dem bakover. Stå nær, stå støtt. |
| mortar | Falling stars where the crowd is thickest. Slow, and worth waiting for. | Stjerneskudd der det er trangest. Treg, og verdt å vente på. |
| globe | Cold all around you, in beats. Whatever is near gets {slow:p} slower. | Kulde rundt deg, i takt. Alt i nærheten går {slow:p} saktere. |
| lens | Yesterday's sunlight, straight into the thick of them. Walk sideways, and it sweeps the lot. | Gårsdagens sollys, midt i flokken. Gå sidelengs, så sveiper det over hele gjengen. |
| leyden | Lightning that jumps from monster to monster. The denser they stand, the better. | Lyn som hopper fra monster til monster. Jo tettere, jo bedre. |
| censer | Steam in your footsteps, straight through armour. Nobody has asked what is cooking. Keep walking. | Damp i fotsporene dine, rett gjennom panser. Ingen har spurt hva som koker. Fortsett å gå. |
| toybox | Small knights keep step with you and shoot, twice as fast when you stand still. | Små riddere går i takt med deg og skyter, dobbelt så fort når du står stille. |
| musicbox | Rings of notes that push everything away. Buys room when it gets tight. | Ringer av toner som skyver alt unna. Gir plass når det blir trangt. |
| pins | Thorns circling you, close in. Let the monsters come to you. | Torner i ring rundt deg, tett på. La monstrene komme. |
| iron | Falls on the toughest monster nearby and stuns the rest. One at a time, thoroughly. | Faller på det seigeste monsteret i nærheten og lammer resten. Ett om gangen, grundig. |
| lantern | Burns whatever comes close. Walk right up to them. | Brenner alt som kommer nær. Gå tett innpå. |
| top | Ricochets through the crowd until it tires. A single monster bores it. | Spretter gjennom flokken til det går lei. Et enslig monster kjeder det. |
| scissors | Flies out and comes back to you, cutting both ways. Mind where you stand when it returns. | Flyr ut og kommer tilbake til deg, og skjærer begge veier. Tenk på hvor du står når den kommer hjem. |
| marbles | Roll through everything and bounce off the edge of the picture. | Ruller gjennom alt og spretter på kanten av bildet. |
| planes | Seek out one monster after another. They need no help from you. | Oppsøker ett monster etter det andre. De trenger ingen hjelp av deg. |
| cuckoo | Every so often it strikes, and everything in the picture feels it. | Med jevne mellomrom slår den, og alt i bildet kjenner det. |
| buttons | Throws your own coins, one in five for good. The richer you are, the harder they hit. | Kaster dine egne mynter, hver femte for godt. Jo rikere du er, jo hardere treffer de. |

| id | evolution text EN | evolution text NO |
|---|---|---|
| longbow | Every arrow splits in three where it lands. The sky approves. | Hver pil deler seg i tre der den treffer. Himmelen er enig. |
| opener | Every stroke sends out a golden wave, and what it cuts mends you a little. | Hvert slag sender ut en gyllen bølge, og det den kutter, lapper deg litt. |
| quill | An inked monster that falls bursts, and inks the next. Sentences may run long. | Et monster med blekk på seg sprekker når det faller, og flekker til neste. Setningen kan bli lang. |
| matches | Great fires that draw them in. Attendance is not voluntary. | Store bål som trekker dem til seg. Oppmøtet er ikke frivillig. |
| needle | The threads stay stretched between everything it touched. Three old ladies approve. | Trådene blir stående spent mellom alt den har rørt. Tre gamle damer nikker. |
| musket | All the way round, with smoke. Twenty-one shots seemed excessive. | Hele veien rundt, med røyk. Tjueen skudd virket overdrevet. |
| mortar | Every star bursts into smaller stars, and then those burst too. | Hver stjerne sprekker i mindre stjerner, og så sprekker de også. |
| globe | Winter all over the picture. Every other beat freezes them solid. | Vinter i hele bildet. Annethvert slag fryser dem faste. |
| lens | A line of light across everything, turning slowly. It never goes out. | En linje av lys tvers over alt, som dreier langsomt. Den slokner aldri. |
| leyden | Strikes from above, all over the picture. Luck decides how often it strikes twice. | Slår ned ovenfra, over hele bildet. Flaksen avgjør hvor ofte det slår ned to ganger. |
| censer | Puffballs roll out behind you, burst, and hang in the air. Wings take it twice as badly. | Røyksopper triller ut bak deg, sprekker og blir hengende i lufta. Vinger tåler det dobbelt så dårlig. |
| toybox | They walk up to monsters on their own and sit down on them. They are made of mountain. | De går bort til monstrene på egen hånd og setter seg på dem. De er laget av fjell. |
| musicbox | They lie down and sleep. The first blow after that counts threefold. | De legger seg og sover. Det første slaget etterpå teller tredobbelt. |
| pins | The thorns shoot out all round and come back. Every point of armour makes them 6 % sharper. | Tornene farer ut til alle kanter og kommer tilbake. Hvert poeng rustning gjør dem 6 % kvassere. |
| iron | Whatever it flattens, it goes on to the next. You can hear him up there, whistling. | Har den flatet ut noe, går den videre til neste. Man kan høre ham plystre der oppe. |
| lantern | A beam turns around you as well, far out. Airships keep their distance. | En lyskjegle går rundt deg i tillegg, langt utover. Luftskipene holder avstand. |
| top | Great wheels ride round and round you, in and out. They never fall over. | Store hjul kjører rundt og rundt deg, ut og inn. De velter aldri. |
| scissors | Below a third of their health, one cut and it is over. Crowned ones take a little longer. | Med under en tredel av helsa igjen holder det med ett kutt. De kronede tar litt lenger tid. |
| marbles | A moon the size of a house rolls along. It brings the glimmers home with it. | En måne på størrelse med et hus blir med. Den tar med seg glimtene hjem. |
| planes | Every {crane}th glimmer you pick up becomes a crane as well. A thousand is a manner of speaking. | Hvert {crane}. glimt du plukker opp, blir også til en trane. Tusen er en talemåte. |
| cuckoo | Time stands still for the last stroke, which counts for three. | Tiden står stille for det siste slaget, som teller for tre. |
| buttons | Throws a whole dragon's egg of gold. It breaks, and there are coins all over the place. For once they stay yours. | Kaster et helt drageegg av gull. Det knuser, og det blir mynter overalt. For en gangs skyld får du beholde dem. |

### 6.1 Level lines that change

Number = the level one comes to. Lines not listed stay letter for letter.

| id | level | EN | NO |
|---|---|---|---|
| longbow | 2 | One more arrow, for the next monster | Én pil til, til neste monster |
| longbow | 4 | Arrows pass through one more monster and hit {dmg%} harder | Piler går gjennom ett monster til og treffer {dmg%} hardere |
| longbow | 8 | {dmg%} more damage, through one more monster | {dmg%} mer skade, gjennom ett monster til |
| opener | 6 | While the blade moves, you take a quarter less harm | Mens bladet er i bevegelse, tar du en firedel mindre skade |
| quill | 2 | One more bolt of ink | Ett blekkskudd til |
| quill | 4 | Inked monsters splash when they fall | Monstre med blekk på seg spruter når de faller |
| quill | 6 | Inked monsters take {more:p} more from you | Med blekk på seg tar de {more:p} mer skade av deg |
| quill | 8 | One more bolt of ink, bursts {area%} wider | Ett blekkskudd til, sprekker {area%} bredere |
| matches | 2 | One more handful | En neve til |
| matches | 6 | One more handful | En neve til |
| matches | 8 | A new handful {cd%} more often | Ny neve {cd%} oftere |
| needle | 3 | The thread of light hangs {dur%} longer | Lystråden henger {dur%} lenger |
| needle | 4 | One more shuttle | Én skyttel til |
| needle | 8 | One more shuttle, {cd%} more often | Én skyttel til, {cd%} oftere |
| musket | 2 | {+amount} more hailstones | {+amount} hagl til |
| musket | 4 | Hail passes through {+pierce} more monsters | Hagl går gjennom {+pierce} monstre til |
| musket | 5 | Drawn {cd%} faster | Spennes {cd%} raskere |
| musket | 7 | {+amount} more hailstones, through {+pierce} more monsters | {+amount} hagl til, gjennom {+pierce} monstre til |
| musket | 8 | Two strings: a second shot right after | To strenger: ett skudd til rett etterpå |
| mortar | 3 | One more star | Én stjerne til |
| mortar | 6 | One more star | Én stjerne til |
| mortar | 8 | One more star, {area%} wider | Én stjerne til, {area%} bredere |
| globe | 7 | Cold monsters are brittle: {brittle:p} more from you | Kalde monstre er sprø: {brittle:p} mer skade fra deg |
| lens | 4 | Sets monsters on fire | Setter fyr på monstre |
| leyden | 2 | Jumps to {+bounce} more monsters | Hopper til {+bounce} monstre til |
| leyden | 6 | Jumps to {+bounce} more monsters | Hopper til {+bounce} monstre til |
| censer | 2 | The steam is {area%} wider | Dampen er {area%} bredere |
| censer | 5 | Monsters in it walk {slow:p} slower | Monstre i den går {slow:p} saktere |
| censer | 6 | The steam is {area%} wider | Dampen er {area%} bredere |
| censer | 7 | The poisoned leave steam where they fall | De forgiftede etterlater damp der de faller |
| toybox | 2 | One more knight | Én ridder til |
| toybox | 3 | They draw {cd%} faster | De spenner buene {cd%} raskere |
| toybox | 4 | Their arrows pass through two more monsters and shove | Pilene går gjennom to monstre til og dytter |
| toybox | 5 | One more knight | Én ridder til |
| toybox | 7 | A horn blower: all your weapons {drum:p} faster | En hornblåser: alle våpnene dine {drum:p} raskere |
| toybox | 8 | One more knight, {dmg%} more damage | Én ridder til, {dmg%} mer skade |
| pins | 2 | One more thorn | Én torn til |
| pins | 5 | {+amount} more thorns | {+amount} torner til |
| pins | 6 | They catch tar and stings in the air | De fanger tjære og brodder i lufta |
| pins | 8 | {+amount} more thorns, {dmg%} more damage | {+amount} torner til, {dmg%} mer skade |
| iron | 3 | The fist is {area%} wider | Neven er {area%} bredere |
| iron | 4 | Leaves hot steam behind | Etterlater het damp |
| iron | 5 | One more fist | Én neve til |
| iron | 6 | Comes down {cd%} faster | Kommer ned {cd%} raskere |
| iron | 7 | Half as much again to crowned ones and bosses | Halvannen gang skaden på kronede og sjefer |
| iron | 8 | One more fist, {area%} wider | Én neve til, {area%} bredere |
| lantern | 4 | Sets monsters on fire | Setter fyr på monstre |
| top | 3 | One more wheel | Ett hjul til |
| top | 6 | {+bounce} more ricochets, {speed%} faster | Spretter {+bounce} ganger til, {speed%} raskere |
| top | 8 | One more wheel, sent off {cd%} faster | Ett hjul til, sendes ut {cd%} raskere |
| scissors | 2 | The blade is {area%} wider | Bladet er {area%} bredere |
| scissors | 3 | One more sickle | Én sigd til |
| scissors | 4 | Cuts {home:p} harder on the way home | Skjærer {home:p} hardere på vei hjem |
| scissors | 7 | One more sickle | Én sigd til |
| marbles | 2 | One more pearl | Én perle til |
| marbles | 6 | One more pearl | Én perle til |
| marbles | 8 | Polished by the wind: {dmg%} more damage, {speed%} faster | Slipt av vinden: {dmg%} mer skade, {speed%} raskere |
| planes | 2 | One more swallow | Én svale til |
| planes | 3 | Each visits {+pierce} more monsters | Hver av dem besøker {+pierce} monstre til |
| planes | 4 | Sent off {cd%} faster | Sendes ut {cd%} raskere |
| planes | 5 | Sharper wings: {dmg%} more damage | Skarpere vinger: {dmg%} mer skade |
| planes | 6 | One more swallow | Én svale til |
| planes | 7 | Each visits {+pierce} more monsters, {speed%} faster | Hver besøker {+pierce} monstre til, {speed%} raskere |
| planes | 8 | {+amount} more swallows | {+amount} svaler til |
| buttons | 2 | One more coin in every throw | Én mynt til i hvert kast |
| buttons | 3 | One in {coin} felled this way pays a coin back | Hver {coin}. den feller, betaler en mynt tilbake |
| buttons | 5 | Passes through one more monster | Går gjennom ett monster til |
| buttons | 7 | One more coin | Én mynt til |

---

## 7. The four new weapons

`src/swarm/content/weapons.ts`, appended to `WEAPON_IDS` after `buttons` in this order: `sledge glo icespear ravenknives`. Arms in a new `src/swarm/sim/arms/wardens.ts` (one file, about 130 lines), exported through `arms/index.ts`. Ids, verbs and partners are `heroes.md` 8.3; what differs in the numbers was measured (7.5).

```ts
sledge: W('sledge', { hero: 'tora', rarity: 0, name: ['The Sledge', 'Slegga'],
  desc: ['Goes out, comes back, and hits both ways. The next throw has to wait for it.', 'Går ut, kommer tilbake og treffer begge veier. Neste kast må vente på den.'],
  base: { dmg: 14, cd: .9, area: 8, speed: 20, amount: 1, knock: 1, crit: .05, v: { spark: 0, ring: 0 } },
  steps: [
    ['{dmg%} more damage', '{dmg%} mer skade', { mul: { dmg: 1.3 } }],
    ['One more hammer, the other way', 'Én slegge til, den andre veien', { amount: 1 }],
    ['Flies {area%} further', 'Flyr {area%} lenger', { mul: { area: 1.2 } }],
    ['Every hit sparks over to one more monster', 'Hvert treff gnistrer over til ett monster til', { v: { spark: .4 } }],
    ['Thrown {cd%} faster', 'Kastes {cd%} raskere', { mul: { cd: .8, speed: 1.25 } }],
    ['{dmg%} more damage', '{dmg%} mer skade', { mul: { dmg: 1.5 } }],
    ['One more hammer', 'Én slegge til', { amount: 1 }]],
  evo: { with: 'clockwork', name: ['Stormwright', 'Stormsmeden'],
    desc: ['Every time it is caught, lightning goes out in a ring.', 'Hver gang den blir fanget, slår det ut en ring av lyn.'],
    step: { v: { ring: 3.4 }, mul: { dmg: 1.35 } } }, uses: ['might', 'haste', 'area', 'amount', 'reach', 'knock', 'crit'] }),
glo: W('glo', { hero: 'embla', rarity: 0, name: ['Glo', 'Glo'],
  desc: ['A small dragon. Flies to where they stand thickest, or where you point, and bites.', 'En liten drage. Flyr dit de står tettest, eller dit du peker, og biter.'],
  base: { dmg: 12.5, cd: .44, area: 2.6, speed: 13, amount: 2, crit: .05, dur: 2, v: { breath: 0, stream: 0, reach: 6, splash: .6, lit: .35, wide: 1.7 } },
  steps: [
    ['{dmg%} more damage', '{dmg%} mer skade', { mul: { dmg: 1.3 } }],
    ['Bites one more at a time', 'Biter én til om gangen', { amount: 1 }],
    ['Reaches {area%} further with its neck, and bites wider', 'Når {area%} lenger med halsen, og biter bredere', { mul: { area: 1.25 }, v: { wide: .425 } }],
    ['Every {breath}th bite is a whole breath of fire', 'Hvert {breath}. bitt er et helt pust med ild', { v: { breath: 5 } }],
    ['Chews {cd%} faster', 'Tygger {cd%} raskere', { mul: { cd: .8 } }],
    ['{dmg%} more damage', '{dmg%} mer skade', { mul: { dmg: 1.5 } }],
    ['Bites one more', 'Biter én til', { amount: 1 }]],
  evo: { with: 'honey', name: ['Fully Grown', 'Utvokst'],
    desc: ['One long breath in place of bites. All night.', 'Ett langt pust i stedet for bitt. Hele natta.'],
    step: { v: { stream: .9 }, mul: { dmg: 1.7 } } }, uses: ['might', 'haste', 'area', 'amount', 'lasting', 'ails', 'crit'] }),
icespear: W('icespear', { hero: 'ylva', rarity: 0, name: ['Ice Spear', 'Isspydet'],
  desc: ['Straight ahead and through. The tip hits hardest. The wolf takes the one you leave.', 'Rett fram og tvers gjennom. Spissen treffer hardest. Ulven tar den du lar gå.'],
  base: { dmg: 19, cd: .9, area: 4.8, amount: 1, knock: .7, crit: .08, v: { half: .95, tip: 1.5, wolf: .6, wind: 0 } },
  steps: [
    ['{dmg%} more damage', '{dmg%} mer skade', { mul: { dmg: 1.3 } }],
    ['Reaches {area%} further', 'Når {area%} lenger', { mul: { area: 1.18 } }],
    ['One more thrust, backwards', 'Ett støt til, bakover', { amount: 1 }],
    ['Grim bites twice as hard', 'Grim biter dobbelt så hardt', { v: { wolf: .6 } }],
    ['Thrusts {cd%} faster', 'Støter {cd%} raskere', { mul: { cd: .8 } }],
    ['{dmg%} more damage', '{dmg%} mer skade', { mul: { dmg: 1.5 } }],
    ['One more thrust, to the side', 'Ett støt til, til siden', { amount: 1 }]],
  evo: { with: 'slippers', name: ['North Wind', 'Nordavind'],
    desc: ['Every thrust goes on as a wind of ice, {wind} steps.', 'Hvert støt går videre som en vind av is, {wind} skritt.'],
    step: { v: { wind: 9 }, mul: { dmg: 1.25 } } }, uses: ['might', 'haste', 'area', 'amount', 'crit', 'knock'] }),
ravenknives: W('ravenknives', { hero: 'ravn', rarity: 0, name: ['Raven Knives', 'Ravneknivene'],
  desc: ['Three at a time. They count double against someone who is looking another way.', 'Tre om gangen. De teller dobbelt mot en som ser en annen vei.'],
  base: { dmg: 10, cd: .62, area: 8, speed: 26, amount: 3, pierce: 2, crit: .1, v: { back: 2, fan: .16, copy: 0 } },
  steps: [
    ['One more knife', 'Én kniv til', { amount: 1 }],
    ['{dmg%} more damage', '{dmg%} mer skade', { mul: { dmg: 1.3 } }],
    ['Knives pass through {+pierce} more monsters', 'Kniver går gjennom {+pierce} monstre til', { pierce: 2 }],
    ['From behind counts {back} times', 'Bakfra teller {back} ganger', { v: { back: .5 } }],
    ['Thrown {cd%} faster', 'Kastes {cd%} raskere', { mul: { cd: .75 } }],
    ['{+amount} more knives', '{+amount} kniver til', { amount: 2 }],
    ['{dmg%} more damage, through {+pierce} more monsters', '{dmg%} mer skade, gjennom {+pierce} monstre til', { pierce: 3, mul: { dmg: 1.7 } }]],
  evo: { with: 'mirror', name: ['Nobody There', 'Ingen der'],
    desc: ['A copy walks behind him and throws everything he throws.', 'En kopi går bak ham og kaster alt han kaster.'],
    step: { v: { copy: 1 }, pierce: 4, mul: { dmg: 1.6 } } }, uses: ['might', 'haste', 'reach', 'amount', 'crit', 'pierce'] }),
```

They are the Wardens' own and are dealt to others under the same rule as the six (the weapon of an open Warden may come to anybody). In other hands the texts hold: Glo and Grim then belong to whoever holds the weapon, and "behind him" is behind that Warden. Two players may each have a Glo.

### 7.1 `sledge`, second by second

- Throw: nearest thick place within `area` (`thick(w, x, z, area, 1.6, 1)`), or the hand's point. Hammer i of n goes out at `first + i · 2π/n`. Shot kind `sledge`, r .9 × √(area stat) (never over 1.3), pierces everybody, hits each monster **once on the way out and once on the way home**. The flight is as much faster as haste and the hand make the pause shorter, at most 54 u/s.
- At `area` (or at the hand's point) it turns. Home: steered every tick toward where she **is**, speed × 1.1. So one bends the way home by walking: that is the skill.
- Caught within .5 u. When the last one is home, the next throw comes at `max(.05, cd − time out)`. A hammer that has not come home in 3 s is home anyway.
- Knock only on the way out. `spark`: each hit gives .4 × to the nearest other within 3.4 u, quiet, at most 10 a step.
- Evolved: on each catch a blast r `ring` × √area of 1 × dmg, knock 1.
- Bosses: both hits, no knock. Flyers: hit like everybody. Dead Warden: the hammer falls and lies there until she is up (drawn only).
- Most in the air: 5 alone or in twos, 3 in larger groups; the rest goes into damage (`spare`).
- Dash trait: picking the hammer up by dashing through it is **not** different at night.

### 7.2 `glo`

- Helper kind `glo`, `ttl` renewed every tick, flies over everything at `speed`. Height is the view's (1.1 over ground, 1.6 while flying more than 3 u).
- Goal: chosen every .3 s: `thick(w, hero, reach, area, 1)`, or the hand's point cut to `reach`. None: 1.3 u behind her shoulder.
- Bite every `cd`: the `amount` nearest within `area` of him: dmg each, `splash` × dmg to others within `wide` × √area of each, and everybody touched burns `dur` s at `lit` × dmg a second and is slowed to 65 % for .9 s. Every `breath`th bite instead: cone 4.5 × √area, half angle .6, 1.8 × dmg, lit.
- Evolved: no bites. Every .22 s (× cd / .4) a cone 5.5 × √area, half angle .5 + .1 × amount, `stream` × dmg, lit.
- Cannot be hurt. Monsters do not look at him. If the Warden falls he sits beside her.
- `embla2`: when it goes off he circles her once in .5 s.
- Most targets a bite: 6 (4 in groups).

### 7.3 `icespear`

- Every `cd`: thrust i along `[0, π, π/2, −π/2, .6, −.6][i]` from the first direction. `w.lane(x, z, dir, area, half)`. Further out than `area − 1.5`: × `tip`. Everybody hit is slowed to 70 % for 1 s. All thrusts at the same time; drawn .05 s apart.
- **Grim**, helper kind `grim`: always there, 11 u/s, walks round walls (`walk()` in `toys.ts`). Looks every .6 s within 7 u of her: boss +9, crowned +6, heavy +up to 4, minus .35 per u. Bites every .9 s × 1/haste: `wolf` × dmg in r 1.1. Cannot be hurt.
- Evolved: each thrust lets go a shot `icewind`, r 1, speed 15, `wind` u long, .7 × dmg, freezes .35 s (bosses: slow .8 for .35 s).
- Most thrusts: 6 (4 in groups), the rest into damage.

### 7.4 `ravenknives`

- Every `cd`: `amount` knives, fan `fan` between them, toward the nearest within `area`, shot kind `knife`, r .3, life `(area + 1) / speed`.
- **From behind** (× `back`) when the knife's way is within 75° of the way the monster is heading, or the monster is stunned, frozen, asleep or held, or is going for somebody else than him (`m.to !== slot`: a friend, the copy). Shown by a white star instead of the plain spark and, every fourth time, the number in white.
- So in a company he is strong beside the others, and alone he is strong after a dash through them.
- Evolved: a helper `copy` walks 1.6 u behind him, throws at the same moment with `copy` × dmg at the nearest monster from **there**. It draws nobody.
- The copy of `shadowstep` and the three of `fourofhim` use the same helper kind and **do** draw monsters: `w.visit`-like target list gets helpers with `lure`; a monster looks for its target every .8 s as today and takes a lure within 5.5 u before a Warden.
- Most knives a throw: 11 (7 in groups), the rest into damage.

### 7.5 Worth, measured

`--solo`, one weapon alone, damage a second against the median of the ten that were tested:

| weapon | lvl 1, min 1 | lvl 4, min 4 | lvl 8, min 9 | evolved, min 13 | all four together |
|---|---|---|---|---|---|
| **sledge** | 57 | 383 | 6491 | 13181 | 1.21 |
| **glo** | 58 | 360 | 7029 | 10579 | 1.15 |
| matches (17.1) | 61 | 350 | 7489 | 7713 | 1.09 |
| quill (17.1) | 46 | 204 | 6676 | 17314 | 1.05 |
| **ravenknives** | 76 | 314 | 2184 | 11014 | .90 |
| needle | 45 | 427 | 2991 | 6999 | .82 |
| **icespear** | 50 | 176 | 5979 | 5923 | .77 |
| musket | 40 | 193 | 1192 | 6998 | .52 |
| opener (17.1) | 42 | 132 | 620 | 9564 | .44 |
| longbow | 20 | 102 | 882 | 2538 | .27 |

Measured with a sketch of the four in a copy of the sim, `w.rng` noise about ± 8 % on a row. The first numbers in `heroes.md` 8.3 gave `ravenknives` .23 and an evolved `glo` **below** the unevolved one, and with them all but Ravn fell far short of dawn (17.2). That is why they differ here. Values above 7000 are cut off by the number of monsters there are to hit.

### 7.6 How they look, and how they sound

| | body | in motion | sound (recipe) |
|---|---|---|---|
| `sledge` | hammer head .44 × .25 × .25 of dark blue steel, gold band at both ends, pale runes that glow (`#9fd0ff`), short straw-coloured shaft. 90 triangles, one instanced draw | spins about its own middle 14 rad/s, so that it reads as a disc. Trail: two thin lightning threads, .25 s, `#bfe4ff`. Turning: one white ring r .8. Catch: her hand goes up, ring of dust r .6 | throw `hammer_throw` (low whoosh up), hit `hammer_hit` (anvil, 3 pitches by turn), catch `hammer_catch` (thud and a ping a fifth up). Evolved catch: short thunder 0.25 s |
| `glo` | as by day (heroes 3.8) at night level of detail: 620 triangles, coral red, two wing beats a second | flies in arcs, never in straight lines: the view adds .25 u sideways sine. Bite: head forward .12 s, small bite-shaped flash (two arcs). Breath: the flame cone of `breath` by day, half opacity for friends | `glo_bite`, `glo_spit`; evolved: a bed of soft fire, one voice at most, −14 dB |
| evolved `glo` | scale 1.7, horns gold | breath from a mouth that turns at most 5 rad/s | |
| `icespear` | the spear of the figure. Thrust: long thin white blade shape `area` long, .7 wide at the root, ice blue edge, .14 s. Tip: a star of four rays where it hit beyond `area − 1.5` | `icewind`: a flat wedge of white strokes with three ice splinters, 48 triangles | `spear_thrust`, tip hit: clear glass note a fourth up |
| `grim` | as by day at 700 triangles, white with dark ears, gallop .42 s a stride | bite: short white snap. Leaves prints only on snow and sand | `grim_bite`, LIMIT 3 |
| `knife` | black feather-shaped blade .5 long with a pale edge, 14 triangles | trail .12 s, violet `#8f7bd6`. From behind: white star | `knife_throw` (paper and steel), from behind `knife_back` |
| `copy` | Ravn's coarse mesh in the ghost material, alpha .55, no outline, no shadow | fades in .15 s, out .3 s into four feathers | nothing of its own |

Icons (`ui/icons/weapons.ts`, line drawings as the others): `sledge` hammer with an arrow bending back · `glo` small dragon head, open mouth · `icespear` spear over a snowflake · `ravenknives` three feathers as a fan. Evolved: the same with the gold corner the others have.

Bot: nothing new. It treats them as it treats the six; `atk 2` as in `controls.md` 17.

---

## 8. What is drawn again

Same slots in the same builders (`SB`, `ST`, `SP` in `view/fx/shapes.ts`), same number of draws, new shapes. Names of the constants stay; a comment says what they show now. Materials: the cel material of today plus `crystalMaterial` from `src/view/hearth/` for what glows. One silhouette, one colour.

### 8.1 Shots and small things (`SB`, at most 100 triangles)

| slot | now shows | colour, tail |
|---|---|---|
| ARROW, LONGARROW, SPLIT | arrow with a leaf-green fletching; LONGARROW with a pale crystal head; SPLIT a sliver of northern light | `#d9f0c2`; LONGARROW tail green to violet |
| NEEDLE | shuttle of light: slim pointed ring .5 long, hollow in the middle | `#ffe9a8`, thread in the same colour |
| INK | drop with a small rune inside | ink `#2b2350`, rune `#b9a7ff` |
| MATCHES | five loose embers that turn about each other | `#ff8a3c` core, `#ffd27a` edge |
| BALL | hailstone, eight faces | `#dff2ff`, tail .1 s |
| THIMBLE (`shell`) | falling star: four-pointed crystal with a long tail **upward** | `#fff0b8`; shadow on the ground from the first tick, as today |
| BEAD | small star | the same |
| PIN (and the ring) | black thorn with a green root, .55 long | `#3c5a34` |
| TOP | wind wheel: six curved blades round a hole, lying flat | `#bdeee6`, two white arcs round it |
| SCISSOR | moon sickle: one crescent .9 across, silver, gold grip | `#e6ecff`, crescent-shaped tail .2 s |
| MARBLE | sky pearl: clear ball with a swirl of cloud inside; the king: a moon with craters | `#cfe0ff`; the moon `#fff3d0` with a soft ring |
| PLANE | swallow, two wings that beat (bend in the vertex shader by `sin(time · 18 + id)`) | dark blue, white belly |
| CRANE, WING | white crane, red on the head | as today's paper white, two tones |
| COIN (`button`) | coin with a hole, rune round it | gold `#f0c04a` |
| NOTE | rune-shaped note | `#c8b6ff` |
| WEB, STING, SHARD, SPORE | web as today · splinter of horn · steel splinter with a gold edge · green cloud puff | |
| MOTHBALL | puffball: round, with a small hole on top | `#e9dcc0`, cloud `#b9c46a` |
| CRYSTAL | as `glim`: a splinter of Hearth crystal. The three sizes keep their colours | |
| new SLEDGE, KNIFE, ICEWIND | section 7.6 | |

### 8.2 Helpers

| kind | was | now | how |
|---|---|---|---|
| `tin` | tin soldier | small knight, .62 high, round helmet, blue cloak, short bow | `Troop` with new parts, 380 triangles |
| `drummer` | drummer | horn blower, the same knight with a curled horn twice his size | |
| `nutcracker` | nutcracker | stone guard: squat figure of three stones, moss on the shoulders, two lit eyes. Sits down on what it hits (`blow` clip: drops .35 u in .12 s) | 420 triangles |
| `guard` | guard | man of the sky guard, winged helmet, tall shield: the same model as `holdline` by day | |
| `stag` | carved stag | rider of the Wild Hunt: antlered horse of light and a cloaked rider, see-through at the hooves | the model of `hunt` by day, coarse |
| `magpie` | magpie | the magpie. Gets a small backpack | |
| `glo grim copy` | | section 7.6 | |

### 8.3 Weapons that hang on the Warden or fall from the sky

| weapon | look |
|---|---|
| `lantern` | small lantern of gold wire with a crystal spark, at the hip; the light ring as today |
| `lens` | sunstone over the shoulder: flat yellow crystal; the beam gets a pale rune pattern that runs along it |
| `globe` | ice ball at the shoulder, frost ring with snow-crystal points at the edge |
| `iron` | a **fist of grey stone**, 1.5 across, with moss on the knuckles, comes down out of a small cloud; a dark ring on the ground .5 s before, as today; leaves a print with four knuckles for 2 s. Evolved: left, right, left, and the cloud walks along |
| `censer` | a small black kettle that swings behind her on a chain; steam in two greens |
| `musicbox` | harp of light, .8 high, stands in the air for .3 s at every ring |
| `cuckoo` | bell of bronze, 3 u high and half see-through, high above the picture's middle, swings once for every stroke; evolved: everything loses its colour until the last stroke |
| `leyden` | raw dark stone with lightning inside, over the left shoulder |
| `mortar` | nothing on the Warden: the stars come from above, from behind the picture |
| `toybox` | no horn to see; when it is taken, one call (sound) and they come walking in from the edge |

### 8.4 What one finds (`ST`, at most 420 triangles)

| id | EN, when picked up | NO | look |
|---|---|---|---|
| `jam` | Cloudberries. That helped | Multer. Det hjalp | wooden cup with five orange berries |
| `magnet` | A lodestar. Every glimmer comes to you | En ledestjerne. Alle glimt kommer til deg | blue four-pointed star that turns |
| `firework` | A falling star. Look away | Et stjernefall. Se en annen vei | white star in a cage of gold |
| `bell` | The bell. They stand still | Bjella. De står stille | small bronze bell with runes |
| `sugar` | Sunfruit. Everything goes faster | Solfrukt. Alt går fortere | round yellow fruit with a leaf, glows |
| `mushroom` | Troll cap. You are large now | Trollhatt. Nå er du stor | red cap with white dots |
| `cloak` | A mist cloak. Nobody sees you | En tåkekappe. Ingen ser deg | grey-blue folded cloth, ends dissolve |
| `lens2x` | A double star. Glimmers count twice | En dobbeltstjerne. Glimt teller dobbelt | two small stars round each other |
| `ward` | A shield around you | Et vern rundt deg | round shield with a star |
| `purse` | A purse: {n} gold | En pung: {n} gull | leather purse |
| `coin` | | | coin with a hole |
| `chest`, `goldchest` | | | chest of dark wood with gold corners and a crystal lock; the gold one is carved with a dragon |

`buffs`: `frenzy` Sunfruit / Solfrukt · `giant` Troll cap / Trollhatt · `cloak` Mist cloak / Tåkekappe · `double` Double glimmers / Doble glimt · `shield` Ward / Vern · `haste` Haste / Hastverk · `wrath` Wrath / Vrede · `light` Beacon light / Vardelys.

Crates, by island: `milkcan` → bundle of firewood with a rune, meadow · `lantern` → hanging lantern of bark, pines · `snowlantern` → lantern of snowballs, fells (stays, it is right already) · `urn` → tall clay jar with a painted band, dunes · `slagpot` → iron basket of coals, cinders · `hatbox` → small gilded chest with a star on the lid, palace. Ids stay.

### 8.5 Places (`SP`, at most 900 triangles)

`lamp` = the star shrine of `world.md` 2.2: slab r .9, one claw 1.5 high, a crystal .5 tall in it. Idle: dark crystal, thin gold ring on the ground. Busy: the ring fills, the crystal lights from below. Done: bright for the rest of the night, light r 5. `cursed`: the same claw broken off at the middle, crystal violet and upside down, three short chains. `scales`: two stone bowls on a beam held by a small carved owl. `fountain`: spring that runs up over a lip of stone instead of down. `stall`: the magpie's handcart with a striped sail, a lantern and everything she has found. `secret`, `EGG`: a real egg of speckled stone, .6 tall, one on each island in its own colour.

Icons to redraw in `ui/icons/{weapons,relics,passives,meta,finds,places}.ts`: every line whose word changed in sections 6, 8, 9, 10 and 12. 16 of 16 talismans stay in place in their files, one path each, 24 × 24, stroke 1.6, as now.

**Budget.** No slot may have more triangles than today's upper limit. Three new small shapes and three new helper meshes: +6 draws at most, all instanced. Tail colours in `fx/shots.ts` and `fx/palette.ts` follow the table. Nothing new is compiled during the night: all of it is shown once behind the loading page, like the rest.

---

## 9. The sixteen talismans

`src/swarm/content/passives.ts`. Effects unchanged. Level lines unchanged except the three at the bottom.

| id | EN | NO | text EN | text NO | look |
|---|---|---|---|---|---|
| whetstone | Whetstone | Brynet | Sharper everything: more damage. | Kvassere alt mulig: mer skade. | grey stone with a groove |
| clockwork | Sky Clock | Himmeluret | Every weapon ticks a little faster. | Alle våpen tikker litt raskere. | brass ring with moving stars |
| magnifier | Seeing Stone | Synssteinen | Everything round gets rounder: larger circles, fires, blasts. | Alt rundt blir rundere: større ringer, bål og smell. | flat stone with a hole, something blue in it |
| spool | Twin Rune | Tvillingrunen | One more of everything, if you have the patience. | Én til av alt, hvis du har tålmodighet. | rune cut twice in one stone |
| bellows | Bag of Winds | Vindsekken | A push for things that fly, air for things that burn. | Fart til det som flyr, luft til det som brenner. | tied leather bag that pulls upward |
| candle | Everburning Candle | Evighetslyset | What you leave behind lasts longer, and you get more done. | Det du etterlater deg, varer lenger, og du rekker mer. | thick candle with a blue flame |
| slippers | Seven-League Boots | Sjumilsstøvlene | Quicker on your feet, and quieter. They fit everybody. | Raskere til beins, og stillere. De passer alle. | boots with a small wing |
| patch | Troll Heart | Trollhjertet | More health. The troll keeps it elsewhere anyway. | Mer helse. Trollet har det uansett et annet sted. | red stone heart with moss |
| honey | Mead Horn | Mjødhornet | Mends you slowly, all night long. | Lapper deg sakte, hele natta. | drinking horn, gold rim |
| thimble | Dwarf Helm | Dvergehjelmen | Armour. Made for somebody shorter. | Rustning. Laget til en kortere en. | round helmet with a nose guard |
| horseshoe | Horseshoe | Hesteskoen | Glimmers come to you from further away. | Glimt kommer til deg fra lenger unna. | shoe with a spark at each end |
| clover | Clover | Firkløveret | Luck: better cards, better finds, more telling hits. | Flaks: bedre kort, bedre funn, flere kritiske treff. | four leaves of green glass |
| ledger | Dwarf's Purse | Dvergepungen | Everything is worth more when a dwarf keeps count. | Alt er verdt mer når en dverg holder regnskap. | purse with a seal |
| primer | Rune Book | Runeboka | Glimmers count for more. You learn faster. | Glimt teller mer. Du lærer raskere. | small book with a clasp |
| mirror | Mirror Shard | Speilskåret | Better odds of a telling hit, and it tells more. | Større sjanse for et kritisk treff, og det sier mer. | splinter with a bright edge |
| coat | Goblin Drum | Goblintromma | More monsters, and more of everything they carry. For the confident. | Flere monstre, og mer av alt de bærer på. For de trygge. | drum with two bones |

| id | level | EN | NO |
|---|---|---|---|
| slippers | 3 | Dash again a fifth sooner | Kan bykse igjen en femdel før |
| slippers | 5 | Walk 9 % faster, dash again a fifth sooner | Går 9 % raskere, bykser igjen en femdel før |
| coat | 1 | 10 % more monsters, glimmers, gold and luck | 10 % flere monstre, glimt, gull og flaks |

Partners of the evolutions are the ids' own, so the pairs now read: Longbow and Twin Rune · Mended Blade and Troll Heart · Ink Staff and Seeing Stone · Embers and Everburning Candle · Shuttle and Bag of Winds · Hailbow and Whetstone · Star Mortar and Seeing Stone · Frost Orb and Sky Clock · Sunstone and Mirror Shard · Thunderstone and Clover · Witch's Kettle and Seven-League Boots · Knights' Horn and Twin Rune · Elven Harp and Everburning Candle · Thorn Ring and Dwarf Helm · Titan's Fist and Whetstone · Spark Lantern and Mead Horn · Wind Wheel and Bag of Winds · Moon Sickle and Mirror Shard · Sky Pearls and Horseshoe · Swallows and Rune Book · Hour Bell and Sky Clock · Coin Sling and Dwarf's Purse · The Sledge and Sky Clock · Glo and Mead Horn · Ice Spear and Seven-League Boots · Raven Knives and Mirror Shard.

---

## 10. Relics, boons, vows

### 10.1 The thirty-three relics

`src/swarm/content/relics.ts`. Effects, rarity and who has them from the start: unchanged.

| id | EN | NO | text EN | text NO |
|---|---|---|---|---|
| bell | Cracked Bell | Sprukken bjelle | Dashing rings it: every monster within 5 steps staggers. Your dash takes a fifth longer to come back. | Den ringer når du bykser: Alle monstre innen 5 skritt vakler. Bykset bruker en femdel lenger tid på å bli klart. |
| skate | Bone Skate | Beinskøyte | Dash again in half the time. Walk 8 % slower. | Byks igjen på halve tida. Går 8 % saktere. |
| inkwell | Leaking Ink Horn | Lekk blekkhorn | Dashing splashes ink on all you pass. An inked monster bursts when it falls. | Når du bykser, spruter det blekk på alle du passerer. Et monster med blekk på seg sprekker når det faller. |
| sock | Thunder Sock | Tordensokk | Walking charges you up. Every 30 steps, lightning strikes six monsters. Standing still, nothing happens. | Du lades opp når du går. For hvert 30. skritt slår lyn ned i seks monstre. Står du stille, skjer det ingenting. |
| ribbon | Red Ribbon | Rødt bånd | Every per cent you walk faster is a per cent and a half more damage. Standing still costs you 10 %. | Hver prosent du går raskere, er halvannen prosent mer skade. Å stå stille koster deg 10 %. |
| paperweight | Standing Stone | Bautastein | Stand still for a moment: 40 % more damage and 3 armour for as long as you stand. Walking, 8 % less damage. | Stå stille et øyeblikk: 40 % mer skade og 3 rustning så lenge du står. Når du går, 8 % mindre skade. |
| candlestump | Watch Candle | Vaktlys | Stand still for two seconds and it lights: a ring that burns monsters and mends you. It goes out when you leave. | Stå stille i to sekunder, så tennes det: en ring som brenner monstre og lapper deg. Det slokner når du går. |
| chinacup | Glass Heart | Glasshjerte | 60 % more damage. You have half the health. | 60 % mer skade. Du har halvparten av helsa. |
| lastmatch | Last Coal | Siste kull | Below a third of your health, weapons work 50 % faster and the air around you burns. | Med under en tredel av helsa igjen jobber våpnene 50 % raskere, og lufta rundt deg brenner. |
| dice | Loaded Die | Juksa terning | 20 % more telling hits, and they do half as much again. All other hits do a fifth less. | 20 % flere kritiske treff, og de gjør halvannen gang så mye. Alle andre treff gjør en femdel mindre. |
| tally | Tally Stick | Karvestokk | Every 50 monsters felled without being hurt: 3 % more damage, up to 45 %. One blow, and you start again. | For hvert 50. monster du feller uten å bli truffet: 3 % mer skade, opptil 45 %. Ett slag, så begynner du på nytt. |
| mothjar | Wisp in a Jar | Lyktemann på glass | One blow in five is not felt at all. Its light draws 8 % more monsters. | Hvert femte slag kjennes ikke i det hele tatt. Lyset trekker til seg 8 % flere monstre. |
| icetongs | Ice Axe | Isøks | The first blow on a frozen monster counts threefold and breaks the ice. | Det første slaget på et frosset monster teller tredobbelt og knuser isen. |
| paraffin | Dragon Oil | Drageolje | Burning monsters burst when they fall and set fire to their neighbours. You are a tenth more flammable yourself. | Brennende monstre sprekker når de faller, og setter fyr på naboene. Du er selv en tidel mer brannfarlig. |
| pillow | Witch's Pillow | Heksepute | Poisoned monsters go a third slower, and pass the poison on when they fall. | Forgiftede monstre går en tredel saktere og gir giften videre når de faller. |
| thorns | Thorned Bracelet | Tornearmbånd | Whatever strikes you is struck back, and so are its neighbours: harder for every point of armour. | Den som slår deg, får svar, og naboene også: hardere for hvert poeng rustning. |
| stray | Stray Knight | Bortkommen ridder | A small knight comes along. One more for every 120 monsters you fell, up to four. Every hard blow you take scares one off. | En liten ridder slår følge. Én til for hvert 120. monster du feller, opptil fire. Hvert hardt slag du får, skremmer bort én. |
| pockethole | Hole in the Pocket | Hull i lomma | You lose a coin every other second. Each one hits a monster on the way down, hard. | Du mister en mynt annethvert sekund. Hver av dem treffer et monster på vei ned, hardt. |
| savings | Ransom | Løsepenger | Blows are paid in gold instead of health, one for each point, as long as you have any. | Slag betales med gull i stedet for helse, én for hvert poeng, så lenge du har noe. |
| watch | Borrowed Sundial | Lånt solur | Once a minute all your weapons are ready at the same time, three times in a row. | En gang i minuttet er alle våpnene dine klare samtidig, tre ganger på rad. |
| metronome | Stuttering Rune | Stammende rune | Every fourth time a weapon is used, it is used once more. All weapons are 7 % slower. | Hver fjerde gang et våpen brukes, brukes det én gang til. Alle våpen er 7 % tregere. |
| hourglass | Hourglass | Timeglass | Every new level mends a quarter of your health. Cloudberries no longer do. | Hvert nytt nivå lapper en firedel av helsa. Multer gjør det ikke lenger. |
| deck | Marked Cards | Merkede kort | One more card to choose from, every time. Glimmers count 8 % less. | Ett kort til å velge mellom, hver gang. Glimt teller 8 % mindre. |
| librarybook | Overdue Book | For sent levert bok | Glimmers count 30 % more. Every new level, a dozen monsters come to collect it. | Glimt teller 30 % mer. For hvert nytt nivå kommer et dusin monstre for å hente den. |
| programme | Heroic Ballad | Heltekvad | The great ability charges 60 % faster. Your weapons do 8 % less. | Den store evnen lades 60 % raskere. Våpnene dine gjør 8 % mindre. |
| feather | Magpie Feather | Skjærefjær | Every 20th glimmer you pick up goes off like a small firework around you. | Hvert 20. glimt du plukker opp, går av som et lite fyrverkeri rundt deg. |
| umbrella | Small Umbrella | Liten paraply | Every ten seconds, one blow glides off. Walk 4 % slower. | Hvert tiende sekund glir ett slag av. Går 4 % saktere. |
| blanket | Wool Blanket | Ullteppe | Half the mending you do not need is saved as a shield, up to 40. | Halvparten av lappingen du ikke trenger, spares som skjold, opptil 40. |
| loosethread | Thread of Life | Livstråd | The blow that would have ended you leaves 1 health and two seconds of peace. Mends itself in three minutes. | Slaget som skulle gjort slutt på deg, etterlater 1 helse og to sekunders fred. Lapper seg selv på tre minutter. |
| operaglass | Spyglass | Kikkert | A third more to monsters more than 8 steps away. A quarter less to those within 4. | En tredel mer skade på monstre mer enn 8 skritt unna. En firedel mindre på dem innen 4. |
| ruler | Broken Spear | Brukket spyd | Half as much again to monsters within 3.5 steps. A quarter less to those beyond 8. | Halvannen gang skaden på monstre innen 3,5 skritt. En firedel mindre på dem forbi 8. |
| licence | Hunting Licence | Jaktkort | 40 % more damage to crowned ones and bosses, 5 % less to the rest. | 40 % mer skade på kronede og sjefer, 5 % mindre på resten. |
| favourite | First Love | Første kjærlighet | Your first weapon does 80 % more damage. The others do 15 % less. | Det første våpenet ditt gjør 80 % mer skade. De andre gjør 15 % mindre. |
| emptydrawer | Empty Scabbard | Tom slire | Every empty weapon slot is worth 20 % more damage. | Hver ledige våpenplass er verdt 20 % mer skade. |

The small print (`note`):

| id | EN | NO |
|---|---|---|
| bell | From a chapel that fell. They found it on the island below, still ringing. | Fra et kapell som falt. De fant den på øya under, og den ringte ennå. |
| skate | Made from the leg of something large. The other leg was faster. | Laget av leggen på noe stort. Den andre leggen var raskere. |
| inkwell | Belonged to a poet. The cat denies everything. | Tilhørte en skald. Katten nekter for alt. |
| sock | Knitted by somebody who disliked door handles. | Strikket av en som ikke likte dørhåndtak. |
| ribbon | First prize, dragon race. The dragon came second. | Førstepremie i drageløp. Dragen ble nummer to. |
| paperweight | A small one. It has all the time in the world. | En liten en. Den har all verdens tid. |
| candlestump | Left over from a watch that went on too long. | Til overs fra en vakt som varte for lenge. |
| chinacup | One of twelve. The other eleven were careful too. | Ett av tolv. De elleve andre var også forsiktige. |
| lastmatch | Kept for an emergency. Several have been waved through. | Spart til en nødsituasjon. Flere har fått passere. |
| dice | Six sides, all of them six. Nobody checked. | Seks sider, alle med seks øyne. Ingen sjekket. |
| tally | Notches in groups of five. Then somebody ran out of stick. | Hakk i bunker på fem. Så tok det slutt på stokken. |
| mothjar | There are holes in the lid. It could leave. It stays for the company. | Det er hull i lokket. Den kunne dratt. Den blir for selskapets skyld. |
| icetongs | Belonged to a mountaineer. He is fine. He took up fishing. | Tilhørte en fjellklatrer. Det gikk bra med ham. Han begynte å fiske. |
| paraffin | Pressed from something that sneezed fire. Keep the cork in. | Presset av noe som nøs ild. La korken stå i. |
| pillow | Embroidered: "Sleep well". It was meant kindly. | Brodert: «Sov godt». Det var vennlig ment. |
| thorns | Made for a king with enemies. He wore it on the inside once. | Laget til en konge med fiender. Han tok det på vrangen én gang. |
| stray | Has a suitcase. Will not say what is in it. | Har en koffert. Vil ikke si hva som er i den. |
| pockethole | Somebody else always finds them. | Det er alltid noen andre som finner dem. |
| savings | They take it every time. They have never asked what it is for. | De tar det hver gang. De har aldri spurt hva det er for. |
| watch | Works at night. Nobody has told it. | Virker om natta. Ingen har sagt noe til det. |
| metronome | It says: again, again, again, again again. | Det står: igjen, igjen, igjen, igjen igjen. |
| hourglass | Runs a little fast when watched. | Renner litt fort når noen ser på. |
| deck | The corner of the queen is bent. She knows. | Hjørnet på dama er bøyd. Hun vet det. |
| librarybook | Due on the third of March. No year is given. | Forfall tredje mars. Årstall er ikke oppgitt. |
| programme | You are in it. Third verse, in passing. | Du er med. Tredje vers, i forbifarten. |
| feather | Left at the scene. | Etterlatt på åstedet. |
| umbrella | It hardly ever rains above the clouds. Somebody was hopeful. | Over skyene regner det nesten aldri. Noen hadde trua. |
| blanket | Itches. That is how you know it is real. | Klør. Det er slik man vet at det er ekte. |
| loosethread | Do not pull. | Ikke dra. |
| operaglass | Everything looks nobler from a distance. | Alt ser edlere ut på avstand. |
| ruler | It used to be longer. So did the argument. | Det var lengre før. Det var krangelen også. |
| licence | Valid for one season. It does not say which. | Gyldig for én sesong. Det står ikke hvilken. |
| favourite | The others have noticed. | De andre har merket det. |
| emptydrawer | Whoever carried it got by. | Den som bar den, klarte seg. |

`stray` brings `tin` helpers in their new look. `savings` keeps its coin sound.

### 10.2 The fifteen boons (from a beacon)

| id | EN | NO | text, only where it changes |
|---|---|---|---|
| brightwick | Brighter Spark | Klarere gnist | |
| warmhands | Warm Hands | Varme hender | |
| longshadow | Long Shadow | Lang skygge | |
| steadyflame | Steady Flame | Stø flamme | |
| lightstep | Light Step | Lett på tå | |
| goodsupper | A Good Supper | God kveldsmat | |
| nightlight | Glow-Worm | Sankthansorm | |
| thickwool | Thick Wool | Tykk ull | |
| mothlight | Firefly | Ildflue | |
| goodomen | Good Omen | Godt varsel | |
| keeneye | Keen Eye | Skarpt blikk | |
| oddcoin | Coin with a Hole | Mynt med hull i | |
| earlybird | Early Riser | Morgenfugl | |
| secondwind | Second Wind | Ny giv | NO: I tre sekunder etter et byks jobber våpnene 40 % raskere. |
| sparespark | Spare Spark | Reservegnist | |

### 10.3 The eleven vows

| id | EN | NO | text EN | text NO |
|---|---|---|---|---|
| crowd | Company | Selskap | A quarter more monsters. | En firedel flere monstre. |
| haste | No Dawdling | Ingen somling | Monsters walk 12 % faster. | Monstre går 12 % raskere. |
| glass | Glass Bones | Glassbein | You have half the health. | Du har halvparten av helsa. |
| fasting | Fasting | Faste | No cloudberries anywhere. | Ikke multer noe sted. |
| dark | No Moon | Uten måne | Only your own light, all night. | Bare ditt eget lys, hele natta. |
| pockets | Small Pockets | Små lommer | Room for four weapons and four talismans. | Plass til fire våpen og fire talismaner. |
| cards | Two Cards | To kort | Two cards in every hand, and none dealt again. | To kort i hver hånd, og ingen nye. |
| hunted | Hunted | Jaget | Twice as many crowned ones. Their chests come with them. | Dobbelt så mange kronede. Kistene følger med. |
| stiff | Stiff Knees | Stive knær | Twice as long between dashes. | Dobbelt så lang tid mellom hvert byks. |
| once | Only Once | Bare én gang | No second chances of any kind. | Ingen nye sjanser av noe slag. |
| fattened | Well Fed | Godt fôret | Bosses have half as much health again, and come half a minute early. | Sjefene har halvannen gang så mye helse og kommer et halvt minutt før tida. |

---

## 11. The Knapsack (`meta.ts`)

Twenty-five things, prices and steps unchanged. What one has bought stays bought. First page "What you always bring / Det du alltid har med", second page "What is good to have / Det som er godt å ha".

| id | EN | NO | text EN | text NO |
|---|---|---|---|---|
| might | Sharper Edges | Skarpere egg | 7 % more damage per step. | 7 % mer skade per trinn. |
| stuffing | Thicker Skin | Tykkere hud | 12 more health per step. | 12 mer helse per trinn. |
| lining | Padded Coat | Vattert frakk | 1 armour per step: every blow takes that much less. | 1 rustning per trinn: Hvert slag tar så mye mindre. |
| button | Flint and Steel | Fyrstål | One second chance per step and night. Your spark is lit again, with half your health. | Én ny sjanse per trinn og natt. Gnisten din blir tent igjen, med halv helse. |
| soles | New Soles | Nye såler | Walk 3 % faster per step. | Går 3 % raskere per trinn. |
| hinges | Oiled Strings | Smurte strenger | Weapons work 3 % more often per step. | Våpen jobber 3 % oftere per trinn. |
| seams | Longer Arms | Lengre armer | Everything reaches 4 % wider per step. | Alt rekker 4 % videre per trinn. |
| nurse | Herb Pouch | Urtepose | Mends 0.15 health a second per step. | Lapper 0,15 helse i sekundet per trinn. |
| filings | Lodestone | Magnetstein | Glimmers come from 15 % further away per step. | Glimt kommer fra 15 % lenger unna per trinn. |
| glasses | Star Chart | Stjernekart | Glimmers count for 3 % more per step. | Glimt teller 3 % mer per trinn. |
| pockets | Deeper Pockets | Dypere lommer | 8 % more gold per step. | 8 % mer gull per trinn. |
| bookmark | Lucky Foot | Harepote | 6 % more luck per step: rarer cards, fuller chests. | 6 % mer flaks per trinn: sjeldnere kort, fullere kister. |
| eyes | Night Eyes | Nattøyne | 2 % more telling hits per step. | 2 % flere kritiske treff per trinn. |
| rubber | Hawk Feathers | Haukefjær | What flies, flies 6 % faster per step. | Det som flyr, flyr 6 % raskere per trinn. |
| wick | Slow Resin | Seig kvae | What stays, stays 6 % longer per step. | Det som blir liggende, blir liggende 6 % lenger per trinn. |
| bearings | Light Boots | Lette støvler | Dash again 6 % sooner per step. | Kan bykse igjen 6 % raskere per trinn. |
| rehearsal | Battle Song | Kampsang | The great ability is ready 6 % sooner per step. | Den store evnen er klar 6 % raskere per trinn. |
| again | Second Opinion | Ny vurdering | One more chance per step to have the cards dealt again. | Én mulighet til per trinn til å få kortene delt ut på nytt. |
| strike | Stick of Charcoal | Kullstift | One more card per step that may be struck out for the night. | Ett kort til per trinn som kan strykes for natta. |
| skip | No, Thank You | Nei takk | One more hand per step that may be passed over, for a little light instead. | Én hånd til per trinn som kan stå over, mot litt lys i stedet. |
| packed | Packed Early | Pakket i god tid | Begin with a talisman of your choice: out of two, three, then four. | Begynn med en talisman etter eget valg: av to, tre, så fire. |
| haggle | Friend of the Magpie | Skjæras venn | The stall is 10 % cheaper per step. | Boden er 10 % billigere per trinn. |
| window | Open Flame | Åpen flamme | 6 % more monsters per step, and glimmers and gold count for 6 % more. | 6 % flere monstre per trinn, og glimt og gull teller 6 % mer. |
| fourth | Wider Sleeve | Videre erme | Four cards in every hand. | Fire kort i hver hånd. |
| extra | One for Luck | Én for sikkerhets skyld | One more of everything that is thrown, shot or sent. | Én til av alt som kastes, skytes eller sendes. |

Picture: an open knapsack of leather and green canvas lies on a flat stone by the camp fire. Each thing one has packed sticks up out of it. No drawers, no labels: two flaps.

---

## 12. Quests (`errands.ts`)

Ids, goals and gifts unchanged unless it says so. Groups: `first` The first evenings / De første kveldene · `pests` Monsters / Monstre · `things` Things / Ting · `places` Places / Steder · `figures` Wardens / Voktere · `proud` For the proud / For de stolte.

| id | name EN | name NO | text EN | text NO |
|---|---|---|---|---|
| three | Three Minutes | Tre minutter | Stay out for three minutes. | Hold ut i tre minutter. |
| fell1 | A Fair Few | En god del | Fell 2500 monsters, all nights together. | Fell 2500 monstre, alle netter til sammen. |
| jars | Breakages | Knust | Break 25 of whatever stands about. | Knus 25 av det som står rundt omkring. |
| box | Light Luggage | Lett oppakning | Take three steps in the Knapsack. | Ta tre trinn i skreppa. |
| five | Past the First of Three | Forbi den første av tre | Stay out for five and a half minutes. Somebody large arrives after five. | Hold ut i fem og et halvt minutt. Det kommer en stor en etter fem. |
| chests | Not Locked | Ikke låst | Open ten chests. The crowned ones carry them. | Åpne ti kister. De kronede bærer dem. |
| lamps | Good Light | Godt lys | Five places used: stand in the circle of a beacon until it burns, or ask at one of the others. | Fem steder brukt: Stå i ringen til en varde til den brenner, eller spør ved et av de andre. |
| boss1 | Somebody Large | En stor en | Fell a boss. Any boss. | Fell en sjef. Hvilken som helst. |
| level20 | Quick Study | Lærenem | Reach level 20 in one night. | Kom til nivå 20 på én natt. |
| evolve1 | Grown Up | Blitt voksen | Evolve a weapon: level 8, and the talisman it goes with. | Utvikle et våpen: nivå 8, og talismanen det hører sammen med. |
| purse | Small Change | Småpenger | Carry home 1500 gold, all told. | Ta med hjem 1500 gull, alt i alt. |
| six | Both Hands Full | Begge hender fulle | Carry six weapons at once. | Bær seks våpen på én gang. |
| worn | Worn Through | Gjennomslitt | Lose 2000 health, all nights together. This one tends to do itself. | Mist 2000 helse, alle netter til sammen. Dette pleier å ordne seg selv. |
| fell2 | Where There Is Smoke | Der det er røyk | Fell 25 000 monsters, all nights together. | Fell 25 000 monstre, alle netter til sammen. |
| ten | Ten Minutes | Ti minutter | Stay out for ten minutes. | Hold ut i ti minutter. |
| regular | Regular | Stamgjest | Go out ten nights. How they end does not matter. | Gå ut ti netter. Hvordan de ender, er ikke så nøye. |
| five5 | Finished | Ferdig | Bring a talisman to level 5. | Få en talisman opp på nivå 5. |
| fine5 | On the Hour | På slaget | Fell eight crowned ones in one night. | Fell åtte kronede på én natt. |
| dawn | Morning | Morgen | See the sun come up. | Se sola stå opp. |
| round | The Long Way Round | Den lange veien rundt | Go out sixteen nights. The Whisper Pines open, with or without a morning on Bonfire Meadow. | Gå ut seksten netter. Hviskeskogen åpner, med eller uten en morgen på Bålenga. |
| beetle | Nobody Sent Them Home | Ingen sendte dem hjem | Fell 40 000 Goblins. | Fell 40 000 gobliner. |
| ant | Census | Folketelling | Fell 25 000 Spear Goblins. Counting them was the hard part. | Fell 25 000 spydgobliner. Tellingen var det vanskelige. |
| silverfish | Something Moved | Noe rørte seg | Fell 15 000 Darklings. | Fell 15 000 mørklinger. |
| moth | Never Good at Landing | Dårlig til å lande | Fell 6000 Ember Imps. | Fell 6000 flammeunger. |
| dustbunny | Mind Your Boots | Pass støvlene | Fell 6000 Slimes. The small ones they turn into do not count. | Fell 6000 slimklumper. De små de blir til, teller ikke. |
| spiderling | Small Print | Liten skrift | Fell 8000 Spiderlings. | Fell 8000 edderkoppunger. |
| larva | Scraping the Barrel | Bunnen av tønna | Fell 5000 Barrel Goblins. | Fell 5000 tønnegobliner. |
| pillbug | Rolled Over | Rullet over | Fell 4000 Boulderbacks. | Fell 4000 rullesteiner. |
| earwig | Behind You | Bak deg | Fell 4000 Cutpurses. Watch your back. | Fell 4000 lommetyver. Pass ryggen. |
| woodworm | Solid Ground | Fast grunn | Fell 2500 Stone Moles. | Fell 2500 steinmuldvarper. |
| weevil | And Feathers | Og fjær | Fell 2500 Tar Throwers. | Fell 2500 tjærekastere. |
| mold | Second Opinion Needed | Trenger en annen lege | Fell 800 Shamans. | Fell 800 sjamaner. |
| hornet | Read the Line | Les linja | Fell 3500 Wasp Riders. They tell you where they are going. | Fell 3500 vepseryttere. De sier jo fra hvor de skal. |
| stag | Loose Stones | Løse steiner | Fell 800 Golems. | Fell 800 golemer. |
| spider | Her Majesty | Hennes majestet | Fell the Spider Queen eight times. | Fell Edderkoppdronninga åtte ganger. |
| centipede | End of the Line | Siste ledd | Fell the Lindworm eight times. | Fell Lindormen åtte ganger. |
| mouse | Supper Is Cancelled | Ingen kveldsmat | Fell the Troll King eight times. | Fell Trollkongen åtte ganger. |
| hawkmoth | Good Night | God natt | Fell the Night Owl eight times. | Fell Nattugla åtte ganger. |
| collector | Crown Collector | Kronesamler | Fell 150 crowned ones. | Fell 150 kronede. |
| fell3 | Standing Order | Stående ordre | Fell 120 000 monsters, all nights together. | Fell 120 000 monstre, alle netter til sammen. |
| fell4 | Nothing Left to Count | Ingenting igjen å telle | Fell a million monsters. There are more. | Fell en million monstre. Det finnes flere. |
| evolve5 | Five Good Ideas | Fem gode ideer | Evolve five different weapons. | Utvikle fem forskjellige våpen. |
| evolve12 | The Forge | Smia | Evolve twelve different weapons. | Utvikle tolv forskjellige våpen. |
| evolve22 (goal **26**) | One of Each | Ett av hvert | Evolve all twenty-six. | Utvikle alle tjueseks. |
| evolve4 | A Good Night's Work | Godt nattarbeid | Evolve four weapons in one night. | Utvikle fire våpen på én natt. |
| relics12 | Finders Keepers | Den som finner | Have held twelve different relics. | Ha holdt i tolv forskjellige relikvier. |
| relics30 | Nearly Full | Snart fullt | Have held thirty different relics. | Ha holdt i tretti forskjellige relikvier. |
| boons5 | Five Beacons | Fem varder | Take five boons in one night. | Få fem gaver på én natt. |
| many | Overtime | Overtid | Fell 12 000 monsters in one night. | Fell 12 000 monstre på én natt. |
| gold500 | Heavy Pockets | Tunge lommer | Have 500 gold on you when the night ends. | Ha 500 gull på deg når natta er over. |
| level45 | Well Lit | Godt opplyst | Reach level 45 in one night. | Kom til nivå 45 på én natt. |
| box40 | It Still Closes | Den går ennå igjen | Take forty steps in the Knapsack. | Ta førti trinn i skreppa. |
| meadow3 | Knows the Meadow | Kjent på Bålenga | Win the third night on Bonfire Meadow. | Vinn den tredje natta på Bålenga. |
| fifth | Halfway to Ten | Halvveis til ti | Win the fifth night on any island. | Vinn den femte natta på en hvilken som helst øy. |
| tenth | The Longest One | Den lengste | Win the tenth night on any island. | Vinn den tiende natta på en hvilken som helst øy. |
| all1 | Six Mornings | Seks morgener | See a morning on all six islands. | Se en morgen på alle de seks øyene. |
| all5 | Thirty Nights | Tretti netter | Win the fifth night on all six islands. | Vinn den femte natta på alle de seks øyene. |
| shrines60 | Seen from Afar | Synlig på avstand | Sixty beacons lit and places used. | Seksti varder tent og steder brukt. |
| events100 | Never a Quiet Evening | Aldri en rolig kveld | Live through a hundred things that happen. | Kom gjennom hundre ting som skjer. |
| secret-meadow | Something in the Grass | Noe i gresset | There is something on Bonfire Meadow that nobody has asked about. | Det er noe på Bålenga ingen har spurt om. |
| secret-pines | Between the Trees | Mellom trærne | There is something in the Whisper Pines that does not grow there. | Det er noe i Hviskeskogen som ikke vokser der. |
| secret-fells | Under the Snow | Under snøen | Somebody left something on the Frost Fells and never came back for it. | Noen la igjen noe på Frostvidda og kom aldri tilbake etter det. |
| secret-dunes | Not a Mirage | Ikke en luftspeiling | One of the things you see in the Singing Sands is really there. | En av tingene du ser på Syngesanden, er der på ordentlig. |
| secret-cinders | Still Warm | Fortsatt varm | Something in the Cinders was put aside to cool. | Noe i Askeheia ble satt til side for å kjølne. |
| secret-attic | The Small Door | Den lille døra | Somewhere in the Night Palace is a door nobody was supposed to fit through. | Et sted i Nattslottet er det en dør ingen skulle få plass i. |
| dawn-linnea | Linnea Sees Morning | Linnea ser morgenen | Win a night with Linnea. | Vinn en natt med Linnea. |
| dawn-saga | Saga Sees Morning | Saga ser morgenen | Win a night with Saga. | Vinn en natt med Saga. |
| dawn-rune | Rune Sees Morning | Rune ser morgenen | Win a night with Rune. | Vinn en natt med Rune. |
| dawn-flint | Flint Sees Morning | Flint ser morgenen | Win a night with Flint. | Vinn en natt med Flint. |
| dawn-naal | Nål Sees Morning | Nål ser morgenen | Win a night with Nål. | Vinn en natt med Nål. |
| dawn-tinn | Tinn Sees Morning | Tinn ser morgenen | Win a night with Tinn. He would rather stay at his post. | Vinn en natt med Tinn. Han vil helst bli på post. |
| master | Gold Trim | Gullkant | Bring one Warden to mastery 20. | Få én vokter opp i mesterskap 20. |
| friends | Up You Get | Opp med deg | Help a friend up five times. | Hjelp en venn på beina fem ganger. |
| scratch | Hardly a Scratch | Knapt en skramme | Win a night and lose less than 120 health in all. | Vinn en natt og mist mindre enn 120 helse til sammen. |
| three3 | Travelling Light | Lett bagasje | Win a night with three weapons or fewer. | Vinn en natt med tre våpen eller færre. |
| nothing | Nothing Up My Sleeve | Ingenting i ermet | Win a night without a single relic. | Vinn en natt uten en eneste relikvie. |
| vow1 | A Promise | Et løfte | Win a night with a vow. | Vinn en natt med et løfte. |
| vow3 | Three Promises | Tre løfter | Win a night with three vows. | Vinn en natt med tre løfter. |
| late20 | Overslept | Forsov seg | Stay out for twenty minutes. | Hold ut i tjue minutter. |
| late30 | What Day Is It | Hvilken dag er det | Stay out for half an hour. | Hold ut i en halvtime. |
| daily7 | Same Time Tomorrow | Samme tid i morgen | Play the night of the day on seven different days. | Spill dagens natt på sju forskjellige dager. |
| eighth | Eight, Three Times | Åtte, tre ganger | Win the eighth night on three islands. | Vinn den åttende natta på tre øyer. |

### 12.1 Fifteen new ones

Placed last in their group. Progress is counted from today's save where the counter is there already (`byType`, kills of all nights are kept per quest id, so the new ones begin at nought: that is fine).

| id | group, goal, how | name EN / NO | text EN | text NO | gives |
|---|---|---|---|---|---|
| thunder | figures, 60 000, sum kills | Thunder in the Distance / Torden i det fjerne | Fell 60 000 monsters, all nights together. | Fell 60 000 monstre, alle netter til sammen. | figure tora |
| egg | figures, 40, sum chests | One of the Eggs / Et av eggene | Open forty chests. One of them is warm. | Åpne førti kister. En av dem er varm. | figure embla |
| wolfnight | figures, 9000, sum of `moth hornet bats balloon wyvern` | Wolf Night / Ulvenatt | Fell 9000 that fly, all nights together. | Fell 9000 som flyr, alle netter til sammen. | figure ylva |
| threedawns | figures, 3, have `everywhere(q, 1)` | Three Mornings / Tre morgener | See the sun come up on three different islands. | Se sola stå opp på tre forskjellige øyer. | figure ravn |
| dawn-tora | figures | Tora Sees Morning / Tora ser morgenen | Win a night with Tora. | Vinn en natt med Tora. | 200 gold |
| dawn-embla | figures | Embla Sees Morning / Embla ser morgenen | Win a night with Embla. Glo has to be woken for it. | Vinn en natt med Embla. Glo må vekkes. | 200 gold |
| dawn-ylva | figures | Ylva Sees Morning / Ylva ser morgenen | Win a night with Ylva. | Vinn en natt med Ylva. | 200 gold |
| dawn-ravn | figures | Ravn Sees Morning / Ravn ser morgenen | Win a night with Ravn. Somebody has to see him do it. | Vinn en natt med Ravn. Noen må se at han gjør det. | 200 gold |
| bats | pests, 8000 | They Will Be Back / De kommer tilbake | Fell 8000 Bats. | Fell 8000 flaggermus. | 200 gold |
| balloon | pests, 200 | Hot Air / Varm luft | Fell 200 Goblin Balloons. | Fell 200 goblinballonger. | 300 gold |
| wyvern | pests, 400 | Please Be Seated / Sett deg ned | Fell 400 Wyverns. | Fell 400 wyverner. | 300 gold |
| knight | pests, 2000 | Mind the Door / Pass døra | Fell 2000 Shield-Bearers. | Fell 2000 skjoldbærere. | 250 gold |
| shade | pests, 2500 | There You Are / Der er du | Fell 2500 Shades. | Fell 2500 skygger. | 250 gold |
| sapper | pests, 2000 | Somebody Lit It / Noen tente på | Fell 2000 Powder Goblins. | Fell 2000 kruttgobliner. | 250 gold |
| dragon | pests, 8 | An Old Acquaintance / En gammel kjenning | Fell the Ash Dragon eight times. | Fell Askedragen åtte ganger. | 300 gold |

`Gift` and `how()`: "Comes with its Warden." / "Følger med vokteren sin." (weapon) · "Open from the start." / "Åpen fra starten." · "Win a night {in}." / "Vinn en natt {in}." with `STAGE_IN` · "Practice." / "Øvelse.".

`STAGE_NAMES` and a new `STAGE_IN: Record<StageId, L>` beside it, so that no sentence is put together from parts: on Bonfire Meadow / på Bålenga · in the Whisper Pines / i Hviskeskogen · on the Frost Fells / på Frostvidda · in the Singing Sands / på Syngesanden · in the Cinders / på Askeheia · in the Night Palace / i Nattslottet.

When they come: those in `START_FIGURES` at once, then Flint (25 000), Nål (first dawn), Embla (40 chests) and Tora (60 000), then Tinn (120 000), Ylva and Ravn. Reckoned from today's 4000 to 20 000 kills a night: a new Warden every four or five nights for the first month.

---

## 13. Nights, events, islands, pages

### 13.1 The six islands

Names, subtitles, blurbs, tricks and what is rebuilt: `world.md` 4.15. Nothing to add but the two sentences that stand in `unlocks.ts` (12.1) and the crates (8.4).

`how('stage')`: "Win a night {in the one before it}." from `STAGE_IN`.

### 13.2 The ten nights

| n | name EN | name NO | text EN | text NO |
|---|---|---|---|---|
| 1 | A Quiet Night | En stille natt | As quiet as they get here. | Så stille som det blir her. |
| 2 | Full House | Fullt hus | A sixth more of them, and they come faster. | En seksdel flere, og de kommer tettere. |
| 3 | Crown Night | Kronenatt | Crowned ones turn up half as often again. So do their chests. | Kronede dukker opp halvannen gang så ofte. Det gjør kistene også. |
| 4 | Early Risers | Tidlig oppe | Those who usually come late, come two minutes earlier. | De som pleier å komme sent, kommer to minutter før. |
| 5 | A Poor Year for Berries | Dårlig bærår | Half as many cloudberries. | Halvparten så mange multer. |
| 6 | Bad Temper | Dårlig humør | Everybody walks 8 % faster. You excepted. | Alle går 8 % raskere. Bortsett fra deg. |
| 7 | Never a Dull Moment | Aldri kjedelig | Things happen a third more often. | Ting skjer en tredel oftere. |
| 8 | Two by Two | To og to | From the second boss on, they bring company. | Fra den andre sjefen av har de med seg selskap. |
| 9 | Cold Hands | Kalde hender | All mending is worth a third less. | All lapping er verdt en tredel mindre. |
| 10 | The Longest Night | Den lengste natta | Everything above, and the bosses have eaten well. | Alt det over, og sjefene har spist godt. |

Rules (`twist`, `pay`) unchanged.

### 13.3 The nine events

| id | name EN | name NO | hint EN | hint NO |
|---|---|---|---|---|
| rush | Stampede | Stormløp | Straight through. Do not stand in the way. | Tvers gjennom. Ikke stå i veien. |
| ring | The Ring Closes | Ringen lukker seg | There are two gaps. There always are. | Det er to åpninger. Det er det alltid. |
| thief | Thief | Tyv | The golden one has a bag. It is not his. | Den gylne har en pose. Den er ikke hans. |
| cloud | A Cloud of Wings | En sky av vinger | They have seen your light. Look up. | De har sett lyset ditt. Se opp. |
| eclipse | No Stars | Uten stjerner | Only your own light. Glimmers count double. | Bare ditt eget lys. Glimt teller dobbelt. |
| hunt | The Hunt | Jakta | Three crowned ones. For once it is they who hunt. | Tre kronede. For en gangs skyld er det de som jakter. |
| rain | It Rains Light | Det regner lys | No catch. Honestly. | Ingen hake ved det. Helt sant. |
| siege | Hold the Spot | Hold plassen | Stay in the circle. Something good comes of it. | Bli i ringen. Det kommer noe godt ut av det. |
| calm | A Lull | En pust i bakken | Nobody comes. The magpie does. | Ingen kommer. Bortsett fra skjæra. |

Pictures: `eclipse` puts out the stars from one side of the sky to the other in 1.5 s and lights them again the same way; `rain` is falling stars that turn into `glim1`; `siege` plants a banner in the middle of the circle, and it burns brighter as `p` grows.

Daily lines (`daily.ts`, in the same order, picked by the same seed): "One try is enough. You may have more." / "Ett forsøk er nok. Du får flere." · "Everybody gets the same cards. Not everybody takes them." / "Alle får de samme kortene. Ikke alle tar dem." · "It was somebody else's job until this morning." / "Det var en annens jobb fram til i dag tidlig." · "Please leave the island in the air." / "La øya bli hengende der den er." · fifth line: as it is, with the word swaps of section 1.

`HERO_IDS` and `STAGE_IDS` grow or stay as they are; `daily()` draws from `HERO_IDS`, so **today's night changes once**, on the day of release. The five tries of that day are not carried over. Say nothing.

### 13.4 Strings (`src/swarm/ui/strings.ts`)

Only those that change. Everything else stays letter for letter.

| key | EN | NO |
|---|---|---|
| hud.kills | Monsters felled | Monstre felt |
| hud.dash | Dash | Byks |
| hud.passives | Talismans | Talismaner |
| hud.relics | Relics | Relikvier |
| hud.youOut | Your spark has gone out | Gnisten din er sloknet |
| hud.youOutSub | You are back when the next boss falls. | Du er tilbake når neste sjef faller. |
| hud.ability (new) | Ability | Evne |
| hud.use.lamp | Stay in the ring until it burns | Bli i ringen til den brenner |
| hud.use.cursed | Light it, if you dare | Tenn den, om du tør |
| hud.use.fountain | Drink | Drikk |
| shrines.lamp | Beacon | Varde |
| shrines.cursed | Cursed beacon | Forhekset varde |
| shrines.fountain | Spring | Kilde |
| eventWon.thief | The gold is back | Gullet er tilbake |
| warn.elite | A crowned one | En kronet |
| boss.minor | A crowned one | En kronet |
| dawn.sub | You are still here. So is the spark. | Du er her ennå. Det er gnisten også. |
| lost.title | Your spark went out | Gnisten sloknet |
| lost.sub | Somebody will find you in the morning. | Noen finner deg i morgen. |
| buffs.* | section 8.4 | |
| finds.* | section 8.4 | |
| hints.dash | {dash} gets you through a crowd. {a} is your ability. {ult} makes room, once its tile is full. | {dash} får deg gjennom en flokk. {a} er evnen din. {ult} gir deg plass når ruta er full. |
| hints.dashTouch | The arrows get you through a crowd. The other tiles are your ability and the great one. | Pilene får deg gjennom en flokk. De andre rutene er evnen din og den store. |
| hints.hordeAim (new) | The other weapons look after themselves. Hold {attack} to point your own. | De andre våpnene passer seg selv. Hold {attack} for å rette ditt eget. |
| cards.lamp | The beacon burns | Varden brenner |
| cards.cursed | The curse is lifted | Forbannelsen er hevet |
| cards.cursedSub | Choose a relic | Velg en relikvie |
| cards.kind.passive | Talisman | Talisman |
| cards.kind.relic | Relic | Relikvie |
| cards.kind.heal, cards.healName | Cloudberries | Multer |
| cards.rarity.3 | Legendary | Legendarisk |
| stall.sub | Found, all of it. She is quite sure. | Funnet, alt sammen. Det er hun helt sikker på. |
| pause.titleOn | What you carry | Det du bærer |
| stats.dash | Next dash | Neste byks |
| stats.ability (new) | Ability | Evnen |
| stats.curse | Monsters | Monstre |
| report.wonSub.0 | You may put the spark down now. Everybody is home. | Nå kan du sette fra deg gnisten. Alle er hjemme. |
| report.wonSub.1 | The monsters have gone to bed. So should you. | Monstrene har lagt seg. Det bør du også. |
| report.lost | Your spark went out | Gnisten sloknet |
| report.lostSub.1 | {t} left till dawn. The Knapsack is open. | {t} igjen til daggry. Skreppa står åpen. |
| report.errands | Quests done | Oppdrag gjort |
| report.box | Knapsack | Skreppa |
| report.desk | To the Camp | Til leiren |
| report.elites | Crowned ones | Kronede |
| report.unlocked.passive | New talisman: {name} | Ny talisman: {name} |
| report.unlocked.relic | New relic: {name} | Ny relikvie: {name} |
| report.unlocked.figure | {name} comes along from now on | {name} blir med fra nå av |
| report.unlocked.stage | New island: {name} | Ny øy: {name} |
| desk.title | Night Horde | Nattehorden |
| desk.sub | Who goes out tonight, and where | Hvem går ut i natt, og hvor |
| desk.figure | Warden | Vokter |
| desk.arena | Island | Øy |
| desk.endlessDesc | No dawn. Go on until the spark goes out. | Ikke noe daggry. Fortsett til gnisten slokner. |
| desk.box | Knapsack | Skreppa |
| desk.errands | Quests | Oppdrag |
| desk.album | Chronicle | Krønika |
| desk.building | Still in cloud | Fortsatt i skyene |
| desk.ability (new) | Ability | Evne |
| box.title | The Knapsack | Skreppa |
| box.sub | What you still have when the night is over | Det du har igjen når natta er over |
| box.drawer1 | What you always bring | Det du alltid har med |
| box.drawer2 | What is good to have | Det som er godt å ha |
| box.drawer2Lock | The second pocket opens with the third island. | Den andre lomma åpnes med den tredje øya. |
| box.buy | Pack it | Pakk det ned |
| box.back | Unpack | Pakk ut |
| box.backAll | Unpack everything | Pakk ut alt |
| box.spent | Packed: {n} | Pakket ned: {n} |
| box.empty | Nothing packed yet | Ingenting pakket ennå |
| errands.title | Quests | Oppdrag |
| errands.ready | Done. Handed over after the next night. | Gjort. Leveres etter neste natt. |
| album.title | The Chronicle | Krønika |
| album.passives | Talismans | Talismaner |
| album.relics | Relics | Relikvier |
| album.pests | Monsters | Monstre |
| album.places | Islands | Øyer |
| album.habit | At night | Om natta |
| album.hall | The ones with names | De med navn |

`report.lostSub.0, .2`, `report.wonSub.2`, `dawn.stay*`, `warn.dark`, `start.*` stand as they are.

Other places with words of their own: `src/door/words.ts:30` "The night guard is new. So was the last one." / "Nattevakta er ny. Det var den forrige også." · aria texts in `src/swarm/ui/parts` built from `N`: nothing to do.

### 13.5 The Camp (the page one comes to)

`world.md` 5.15 gives the arc of six islands under a large moon; take it. On top of that:

- **Background**: our own small island at night, seen from behind the camp fire. Left: the Knapsack against a stone. Right: a slab with quests chalked on it. Middle below: the chosen Warden on a log, warming hands (`idle`), Glo or Grim beside. Ahead: the arc of islands with its moon. One picture, painted once in the pixel size of the screen (`public/swarm/camp.webp`, 1920 × 1080, at most 220 kB), the Warden is the same figure as on the other pages.
- **Order**: island → night (ten small moons, filled by wins) → Warden → vows → **Out into the night**. Three signs along the bottom: Knapsack · Quests · Chronicle, each with its count.
- The Warden's card shows, from top: name, line, three numbers (health, speed, armour at level 1), weapon with icon, **ability** with icon and its night text, great ability, what is always, the two that are learned.
- Keys: left and right along the arc, up and down between the rows, `confirm` takes, `back` leaves. Selectors of today (`data-k`, `data-id`) stay, so that `tools/menus.mjs` and the playing tests find their way.
- Ten Wardens in one row at 1440 px and up, two rows of five below that, a strip that can be swept on a phone.

---

## 14. Monsters at night

`monsters.md` 10 holds: seven new rows in `PESTS`, six new minds, `MOVES.dragon`, the casts, all twenty-six habit texts, names and bodies. This file adds only what the rest of the night needs to know about them.

| who | what else must know |
|---|---|
| all | `masks` for weapons: whoever is hidden (`shade`) is skipped by `nearest`, `thick`, `closest` and `meant`; `query`, `arc`, `lane`, shots and areas hit it like everybody |
| `knight` | from the front (70° to either side of where it faces) every hit counts .3. What has no direction goes round the door: areas, burning, poison, falling things (`mortar`, `iron`, `cuckoo`), `chain` from a neighbour, `cast` with shape place. `ravenknives` from behind: full and × `back`. Shots stop at the door, also piercing ones; a `sledge` does not stop (it hits for .3 and flies on, and coming home it usually finds the back) |
| `sapper` | felled by a shot it goes off among its friends. That is the one monster one wants in the middle of the crowd: `thick()` counts it as 3 |
| `balloon`, `wyvern`, `bats`, `dragon` | count as flyers for `leap`, `greathammer`, `ride`, and for the puffballs' double |
| `dragon` | third boss in the Cinders and in the Night Palace. Ring of bats, `HELP.dragon = 'hornet'` |
| thief (event) | still a golden `earwig` |

Flyers brought down (`leap`, `greathammer`): `alt` to 0 in .3 s, stun for the time given, bosses 1 s and only if they fly. Wasp riders and wyverns in a dive finish the dive first.

Cap and cost: `--bench` today (450 monsters, four Wardens) gave a median of .51 ms and a 95th percentile of 1.16 ms a step where this was written. Everything in this file together may cost 60 % more than what the same machine gives before the work starts: run it first and write the number down. `bats` do not push each other, which makes up for their number.

---

## 15. Elements at night: yes, but only on those with a name

**Decision.** Crowned ones, bosses and the golden thief carry marks. The crowd does not.

Why not everybody: 450 monsters and up to 24 weapons would mark everything all the time. A mark on everybody is a mark on nobody; nobody can read it, and it costs 3 bits × every monster's news and a look at every hit. Why not none: an element is how one talks with a friend by day, and bosses at night are the one moment where there is a single thing to look at for a minute. So the same language is spoken where it can be heard.

Burning, poison, cold, ink stay as they are, on everybody, as today.

### 15.1 Rules

- `ELEMENT_OF: Partial<Record<WeaponId, 1 | 2 | 3 | 4>>` in `src/swarm/content/elements.ts` with the codes of `towers.md` 1.1 (fire 1, frost 2, storm 3, wild 4): fire `matches lantern mortar glo` · frost `globe icespear` · storm `leyden sledge top` · wild `censer pins`. What is the same thing by day and by night has the same element; so `lens` and `musicbox` have none. Abilities and great ones by Warden: `CAST_EL` rootarrow wild, flareup fire, calledhome storm, fetch fire, leap frost; `ULT_EL` hunt wild, bonfire fire, greathammer storm, ride fire, fimbul frost. `burn` and `poison` mark nothing.
- A hit with an element on a named one without a mark puts the mark there for 5 s. The same element again renews it. **Another** element: both are used up, the reaction happens, and the monster takes no mark for 3 s (crowned) or 5 s (boss).
- Who gets the damage: the one who brought the second element. Source `react`. Might counts as for abilities (`force`).
- Weak and tough (`monsters.md` 2): only on named ones, and only for hits that have an element: × 1.2 and × .8, the day's numbers for bosses.
- Marks are shared by all Wardens. The day's third rule (one reaction every 2.5 s for each tower) is not needed here: the pause on the monster does that work.

| `k`, id | pair | EN | NO | what happens | beetles |
|---|---|---|---|---|---|
| 0 `steam` | fire + frost | Steam burst | Dampsmell | the one itself: straight through armour. Those within 3 stunned .5 s | 10, others 3 |
| 1 `blast` | fire + storm | Blast | Smell | r 4, everybody, knock 2 | 6 |
| 2 `wildfire` | fire + wild | Wildfire | Løpeild | r 4, everybody burns 4 s | .9 a second |
| 3 `shatter` | frost + storm | Shatter | Splintring | the one itself: 8 % of its full health, at most 12 beetles (boss 2 %, at most 12), and half its armour for 4 s. Splinters r 3 | 3 |
| 4 `iceroots` | frost + wild | Ice roots | Isrøtter | r 4 frozen 1.2 s. The one itself too, if crowned; a boss goes at 75 % for 2.5 s | 2 |
| 5 `seeds` | storm + wild | Spark seeds | Gnistfrø | six small bolts to the six nearest within 6 u | 3.5 each |

Each keeps the character it has by day. But nearly all of it goes into the crowd around the big one, which by day is the other way round. So the elements reward standing **where the big one is in the middle**, and do not simply shorten a boss.

- Cost: one look-up per hit on a named one (at most about 25 of 450). Mob fields `mark markT deafT`. At most 3 reactions a step; the rest wait for the next one.
- Wire: 3 bits behind `hp` in `foeNews`, named ones only (0 none, 1 to 4, 5 = rests). Event `{ e: 'react'; k: 0..5; x: number; z: number; by: number }`: 3 bits, a place, a slot.
- Seen: the mark is the round plate with its `SIGIL` from `towers.md` 1.7 (`flame flake bolt leaf`), .55 u wide over a boss, .36 u over a crown; on the boss's health plate at the top of the screen it stands once more, 14 px. Resting: an empty ring. The reaction: the picture of its kind from `react(kind, x, y, z, r)` in `src/view/fx/recipes.ts` at the night's r, at most two at a time; the word once per kind and per 10 s, never more than one word on the screen, and never when `settings.words` is off. Reduced flashes: ring without fill.
- Heard: `react_steam react_blast react_fire react_shatter react_roots react_seeds` of `towers.md` 1.8 at −6 dB, at most 2 at once.
- Told: once, at the first mark in the first night where one has two elements: "Two elements on a crowned one become a third thing." / "To elementer på en kronet blir til noe tredje."
- The pause picture shows "Reactions" / "Reaksjoner" as a line of its own when it is over 1 %.

Reckoned worth: with two elements on board 5 to 8 % of all damage from minute 5 on, 15 to 20 % of what named ones and their company take. Over 10 %: lower the beetles by the same share for all six. With no or one element: nothing, and that must be fine: no card says one should.

---

## 16. Network and limits

| what | today | round four | where |
|---|---|---|---|
| what a blow came from `SRCS` | 28 of 32, 5 bits | 26 weapons + `ult relic burn poison event arena cast react` = **34: 6 bits** | `net/limits.ts SRC_BITS = 6`; `net/events.ts:16` has a 5 written out in `src`: use `SRC_BITS` there |
| weapon in events (`arm`) | 22 of 32 | 26 of 32, stays 5 | `net/events.ts:16`. Six are left |
| `HELPER_KINDS` | 6 of 8 | + `glo grim copy` = **9: 4 bits** | `net/things.ts`, helpers' `code` |
| `SHOT_KINDS` | 23 of 32 | + `sledge knife icewind` = 26 | `net/names.ts` |
| `AREA_KINDS` | 21 of 32 | + `winter inkline` = 23 | the same |
| `DROP_KINDS`, `FOE_ACTS` | 16 of 32, 12 of 16 | unchanged | |
| `ENEMIES` | 20 of 64 | 27 of 64 | |
| hero | 6 of 16, 4 bits | 10 of 16 | |
| monster `flags` | 16 of 16 used | **stays 16.** Hidden shade and the knight's door are worked out by each client from what it knows (distance, `hitT`, FROZEN, STUNNED, `dir`) | `monsters.md` 10.2 |
| element mark | | 3 bits, named ones only | `net/foes.ts foeNews`, after `hp` |
| `SwarmHero` | | `aAt`, `aMax`, `againAt` (the time until which a second press counts, 0 = none; a time and not a countdown, so that it is told once) | `net/papers.ts VITAL` with 30 each, `HERO_KNOWN` |
| figure flags | 8 of 8 | unchanged. Untouchable while riding uses INVULNERABLE; riding itself = `hero === 'embla' && ultT > 0`; empty hand = a shot of kind `sledge` of her own exists | |
| tables | shots 10 bits, areas 8, helpers 7 | unchanged | |
| `nameSignature()` | seven lists | + `HERO_IDS`, `PASSIVE_IDS`, `RELIC_IDS`, `STAGE_IDS` | `net/names.ts`. Then no build meets another one by accident |
| `VERSION` | 1 | 2 | `net/game.ts:18` |

What the new things look like on the line: a hammer going out is one straight line (told once), coming home it is steered and is told again when it leaves its line by .4 u: about 6 times a second while the Warden runs across its way, none when she stands. Glo and Grim: helpers, told when they turn. Knives: a line each, 11 at most per throw (7 in groups); they live .35 s. Four Ravns in one company have 4 × 7 × .35 / .4 = about 25 knives in the air, twice that when evolved; today's `--bench` has 55 shots of all kinds at once. The table holds 1023.

A hammer that lies on the ground (`calledhome`) is a shot `sledge` with speed 0 and h 0. Ink line and winter are areas; `inkline` uses `dir` and `len`.

`fire` carries where **Glo** is in `x, z` (`step` 1 bite, 2 breath, 3 the long breath, sent every third time), so that the view draws from him.

Own figure on a guest (`own.ts`): dash and `leap`, `goldseam`, `shadowstep` are foretold like the dash; everything else waits for the host.

Change of host in the middle of an ability: `aAt`, `againAt` are in the state; a hammer in the air goes on, its way home begins at once.

---

## 17. Balance

All runs: bots of skill `good` unless it says so, `--kit 1500` (everything found by then and 1500 gold in the Knapsack), night 1, islands meadow, pines, dunes. With 60 nights a figure is right to about ± 6 points, with 36 to ± 8, with 32 to ± 9. Nobody in these runs aims by hand or uses ability a: both come on top, for everybody.

### 17.1 The old six

Won, in per cent, meadow / pines / dunes and the middle of the three:

| | today (60 nights) | | with the changes | |
|---|---|---|---|---|
| linnea | 45 / 25 / 40 | 37 | bow up, trait down (below): to be measured, meant to land at 40 to 45 | |
| saga | 70 / 15 / 60 | 48 | 70 / 15 / 35 (60) | **40** |
| rune | 90 / 45 / 25 | 53 | 67 / 58 / 8 (36) | **44** |
| flint | 45 / 30 / 5 | 27 | 70 / 30 / 35 (60) | **45** |
| naal | 65 / 50 / 30 | 48 | unchanged | |
| tinn | 75 / 25 / 15 | 38 | unchanged | |

From 27 to 53 apart they come to 37 to 48.

Saga and Flint were measured with the changes to both in. The quill was lowered later: Rune's row has it, the group runs in 17.3 still have the old one. Three islands with 20 nights each are few: one island alone is right to about ± 11.

| who | what | from | to |
|---|---|---|---|
| saga | hp | 120 | **114** |
| | armour from her trait | 1 + ⌊level / 6⌋ | 1 + **⌊level / 8⌋** |
| | `opener` level 6, `guard` (text in 6.1) | .34 | **.25** |
| | `opener` evolved: at most mended per stroke | 3 | **2** |
| | `shards`: how long, untouchable | 6 s | **4.5 s**, damage per beat .75 → .86 (measured with .75) |
| | `opener` dmg | 11 | **11**, stays |
| flint | `ails` from his trait | +.15 | **+.25** |
| | `matches` dmg, cd | 6.1, 1.7 | **7.2, 1.6** |
| | `matches` area, dur | 2.1, 3 | **2.2, 3.2** |
| rune | `quill` dmg | 12.8 | **11.3** |
| linnea | `longbow` level 4 | pierce +1 | pierce +1, **dmg × 1.25** |
| | level 5 | dmg × 1.5 | **× 1.7** |
| | level 7 | every 4th draw a volley | **every 3rd** |
| | level 8 | dmg × 1.7, pierce +1 | **× 2.0**, pierce +1 |
| | trait, crit | +1 % a level, at most 40 | **+2 % for every third level, at most 26** |

Why so, and not otherwise:

- **Saga was never strong because she hits hard.** Her blade is among the weakest (7.5: .44 of the median), and she got to dawn all the same. She simply did not die. So her health, armour and six untouchable seconds go down, and her blade stays as it is. (`heroes.md` 8 suggests dmg 10 as a start value: do not do both.)
- **Flint** had the damage but nothing between him and them. Larger, longer fires are a wall. If a later run still finds him under the middle, the next step is `v.slow .15` in the fires from level 1, not more damage.
- **Linnea** got to dawn on critical hits with other Wardens' weapons, while her own bow was .27 of the median. Now a third of the trait goes into the bow. Goal: `--solo` at level 4 to 8 at .55 to .65 of the median, and her wins where they were or a little above.
- **Rune** was the strongest of all, which nobody had seen because the ink works far from him. One number.

### 17.2 The four new ones

| | meadow | pines | dunes | middle | nights |
|---|---|---|---|---|---|
| tora | 69 | 13 | 25 | **36** | 48 |
| embla | 55 | 20 | 5 | **27** | 60 |
| ylva | 56 | 13 | 31 | **33** | 48 |
| ravn | 70 | 55 | 20 | **48** | 60 |

Measured with the numbers of sections 5 and 7, in a sketch: the first trait of each, a rough great one, **no** second or third trait, no ability, no copy that draws monsters. With the start values of `heroes.md` 8.3 (Glo and the knives already raised once) and no traits the same four came to 17, 8, 22 and 22 (36 nights each).

- What was missing in three of them was not damage but standing up. A fifth more damage and the first traits alone gave 11, 8 and 17. Health, armour and a **wider** weapon gave the rest. Keep that in mind before anybody raises `dmg`.
- These numbers were tuned on the same seeds they are shown for. Expect a few points less on fresh ones, and run `--from 100` once.
- **Embla is still the lowest, 8 points under the band of 17.4.** `fetch` and **Not Her** both keep her alive and were not in the run. Measure again when they are in. If she is still under 35: health 124, then `glo` dmg 14. One of them at a time. Tried and **not** worth it: letting Glo guard her first and push (17 %).
- Ravn needs nothing now. `shadowstep` and its copy come on top. Over 50: `back` 2 → 1.8, never his health.

### 17.3 Groups

Won, in per cent, night 1 and 3, meadow and pines, 32 nights each, always with the Saga and Flint of 17.1:

| group | today's tables | a little harder | **chosen** |
|---|---|---|---|
| two (Linnea, Saga) | 78 | 60 | **66** |
| four (Linnea, Saga, Rune, Flint) | 81 | 81 | **60** |
| one (Linnea, for comparison) | 31 | | 31 |

`src/swarm/sim/director.ts:10`:

```ts
const HEADS_BY = [1, 1.35, 1.65, 1.9], HP_BY = [1, 1.65, 2.4, 3.3], BOSS_BY = [1, 2.1, 3.3, 4.8], BITE_BY = [1, 1.08, 1.14, 1.2];
export const XP_BY = [1, 1.5, 1.95, 2.35];
```
and in `tune()`: `w.dmgK = bite(m) * this.rules.dmg * BITE_BY[n]`.

- "A little harder" was HP 1.45 / 1.98 / 2.6, bosses 1.9 / 2.95 / 4.1 and no harder bites. Four Wardens did not notice: everything they throw hits everything, and as long as one stands, the others are helped up. The chosen row raises health and bite together; which of the two did most has not been taken apart. Three Wardens were not run: their numbers lie between the two.
- Heads stay: more bodies cost frames and mostly mean more glimmers.
- Experience stays: fewer cards would be the dull way to make it harder.
- `party` is the number of Wardens that are not `gone`. When somebody leaves, the tables fall within the same step, as today.
- If four still win more than 65 % once aim, abilities and elements are in: helping up takes 3 s the first time, then 4, 5, 6 for the same Warden that night (`DOWN.help + revived-before`, at most 6). Not before: it has not been measured, and being helped up is the best thing in the mode.

### 17.4 Targets

Targets, not measurements, except where 17.1 to 17.3 say so.

| who, with what | night 1 | night 3 | night 5 | night 10 |
|---|---|---|---|---|
| `new`, fresh save | 0 %, falls at 4 to 8 min | | | |
| `fair`, fresh save | under 10 %, 7 to 10 min | | | |
| `good`, fresh save | 25 to 35 % | 5 to 15 % | 0 to 5 % | 0 |
| `good`, `--kit 1500`, middle of three islands | **35 to 50 %** for every Warden | 20 to 35 % | 10 to 20 % | under 5 % |
| `fair`, `--kit 1500` | 15 to 30 % | 5 to 15 % | | |
| `good`, `--kit full` | over 90 % | over 80 % | 60 to 75 % | 25 to 40 % |
| two to four, `good`, `--kit 1500` | **50 to 65 %** | 35 to 55 % | 20 to 35 % | under 10 % |

And across all of it: no Warden more than 10 points from the middle; no weapon under .5 or over 1.6 in `--solo` except those whose job is something else (`opener`, which lives on its Warden's trait, `globe`, `musicbox`, `buttons`, `planes`); every Warden's **own** weapon does 20 to 30 % of their damage at minute 10 (`--abilities`); nobody waits longer than 20 s for a level in the first three minutes; first dawn for an ordinary player after 3 to 6 tries (`--life --skill fair`).

With the hand on the weapon, ability and elements in, reckon with + 10 to 15 points for everybody alone. Take that back with one number, `rules.hp` of `plainRules()` from 1 to about 1.12, not weapon by weapon. From then on bots of skill `good` and `fair` keep a hand on the weapon like a player does (`atk 2` at whom the assist would take); one run with `--no hand` must come out 5 to 8 points lower, not more.

### 17.5 How to measure

```
node tools/swarm-bot.mjs --solo                                                              # weapons by themselves, 15 s
node tools/swarm-bot.mjs --stages meadow,pines,dunes --nights 1 --skills good --seeds 20 --kit 1500 --heroes <ten> --threads 3   # Wardens
node tools/swarm-bot.mjs --stages meadow,pines --nights 1,3 --skills good --seeds 20 --kit 1500 --players 2     # and 3, and 4
node tools/swarm-bot.mjs --stages all --nights 1,5,10 --skills fair,good --seeds 6 --kit full                    # the far end
node tools/swarm-bot.mjs --life --skill fair --runs 60 --from 1,2                                                # the first evenings
node tools/swarm-bot.mjs --bench
```
Add to the tool: `--abilities` (share of damage per source: own weapon, others, `cast`, `ult`, `react`, per Warden, minutes 4 to 12) and `--no cast,react,hand` (switches them off, so that one sees what they are worth). About 40 lines in `tools/swarm-bot/main.ts`. Always compare the same seeds before and after, and never change two Wardens between two runs.

---

## 18. The bots

`src/swarm/sim` bots and `tools/swarm-bot`.

- `atk 0` for `new` and `fair`; `good` uses `atk 2` toward crowned ones, bosses, shamans and powder goblins within reach, else 0. With `sledge`: distance = that of the target, not full reach.
- Ability as in section 4, `new` only when 7 or more are in the shape and then 1.5 s late; great one as today.
- Elements: bots do not think about them.
- `shadowstep` and `leap` are also ways out: `good` uses them when health is under 35 % and 5 or more stand within 2 u, toward the emptiest of eight directions.
- Shield-bearers: circle at 2.5 u. Balloon: shoot it, then walk 3 u aside. Powder goblins: stay more than 3 u away from one that stands.
- Pool for teams (`--players 4`): Linnea, Saga, Rune, Flint as today; add `--heroes tora,embla,ylva,ravn` and `--heroes naal,tinn,tora,ylva` as the second and third team.

---

## 19. Sound

Recipes in the shared book (`src/audio`), same rules: nothing longer than .9 s except bosses, LIMIT per name, all through the bus that was made in round three so that it does not crackle.

| what | sound |
|---|---|
| own weapon | the day's recipe for the same weapon at −5 dB (one plays 100 a minute here) |
| `matches` | dry hiss and a soft thump |
| `mortar` | falling glass tone, then a bang with a bell in it |
| `iron` | whistle from above (.5 s, falling a fifth), then a thud one feels |
| `scissors` | one thin ring out, the same a third higher coming home |
| `planes` | flutter; `crane` one call for every tenth |
| `cuckoo` | real bell, A2, with .9 s tail; `Midnight`: everything else ducks 8 dB until the last stroke |
| `toybox` | one horn call when it is taken and at every new knight; bow strings |
| `top` | low wind tone that rises with every ricochet |
| beacon lit | a flame catches, three notes up. Cursed: the same, downward, and then back up |
| talisman taken | wood and leather, never glass |
| ability ready | one soft tick on the dial, −18 dB. Not ready: dull knock, LIMIT 1 per .4 s |
| element mark | nothing. Reaction: section 15 |
| `ui_sting` | no voices. The magpie keeps her two calls |

Music: the five layers of today (`arp` with the wind-up instrument): `arp` becomes a small harp with a wooden attack, `pad` a choir on "oo" from noise and formants, the last minute before dawn adds the theme of the Hearth from `world.md`'s music part in half tempo. Notes and tempo unchanged, so nothing has to be balanced again.

---

## 20. Saves, tests, order of work

**Saves.** No field is renamed or removed. `SwarmProfile` grows only by new keys in lists it already has (`figures`, `weapons`, `done`, `errands`, `heroes[id]`, `evolved`, `seenRelics`). `evolve22` with goal 26: whoever has it in `done` keeps it. An old build that reads a new save must not stumble over unknown ids: `clean()` already drops what it does not know, so a save that has been in an old build loses new Wardens: warn in the release notes, do not build for it.

**Tests that must change** (they count or compare words): number of weapons 22 → 26, figures 6 → 10, quests 77 → 92, `SRC_BITS`, `HELPER` bits, "every relic / passive / errand has words", "no exclamation mark", "what an errand gives exists once". `swarm-core`, `net-swarm-codec`, `swarm-content`, `swarm-arms`, `swarm-ui`.

**New tests**

1. Words (`tests/words.test.ts` of `world.md`) over all night files, with the additions of section 1.
2. Every name in sections 6, 8, 9, 10 at most 24 letters in both languages.
3. `sledge`: every monster in the line is hit exactly twice; a hammer never stays out longer than 3 s, also when its owner falls, leaves or is pushed 10 u.
4. `glo` and `grim` exist exactly once per weapon, also after death, rise, late join and a change of host.
5. `ravenknives`: × `back` on a stunned one from the front, × 1 on one that walks toward him.
6. `knight`: from the front .3, falling star 1, from behind 1. `shade`: never chosen, always hit.
7. Marks: none on ordinary ones in 10 000 steps; reaction uses up both; no second one within 3 s / 5 s; at most 3 a step; guest and host show the same mark.
8. Round trip of a packet with every new kind, 34 sources, 9 helpers.
9. `cast a` on guest and host: same place within .2 u at 120 ms.
10. Same seed, same inputs, same night with all ten Wardens (determinism).
11. `--bench` with the four new Wardens, evolved: median and 95th percentile at most 60 % over the numbers from before the work started (.51 and 1.16 ms where this was written).

**Order of work**

1. Words: sections 5, 6, 8.4, 9 to 13. No rule changes; all tests but the word counts stay green. (One person, parallel to everything.)
2. Bits and `VERSION` (16), `cast`, `aAt`, hand (3, 4) together with `controls.md` 16.
3. Balance of the old six and of groups (17). Measure before anything new comes in, and write the numbers into `docs/SWARM.md`.
4. New weapons and Wardens (7, 5), each through `--solo` and then section 17.5.
5. Monsters (`monsters.md` 10), measure again.
6. Elements (15).
7. Pictures (8), islands (`world.md` 4.15), Camp (13.5), icons, sound (19).
8. One evening by hand, alone and two together, from a fresh save to the first dawn.
