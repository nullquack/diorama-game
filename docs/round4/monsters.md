# ROUND 4 · MONSTERS

Twenty-six kinds: the nineteen of today in new bodies, seven new. Five families. Twelve new rosters. And section 12: you always know when something comes flying.

Rules for reading this file
- Ids never change. `ENEMY_IDS` is **append only**: the seven new ids go last, in this order: `bats balloon wyvern knight shade sapper dragon`. The order is the wire order in both games.
- The numbers of the nineteen old kinds are **unchanged**. Their behaviour is unchanged. Only bodies, words, sounds, and weak/tough are new. That keeps every balance figure we have.
- World unit = `u`. Seconds are sim seconds. "Guard" = tower defence, "Horde" = Night Horde.
- Where `towers.md` 1 (marks, reactions) and this file meet: **this file owns who is weak to what, and the size in section 2; `towers.md` owns marks and reactions.**
- Tower names in the texts here are always `{t}`, filled from `TOWERS`. Nothing here depends on what a tower ends up being called.

Decisions that were open and are now made
1. The one ordinary kind of my own is **sapper, the Powder Goblin**. Reason: it is the only monster whose death is *your* weapon. You choose when and where it goes off. That uses the aim, rewards patience, and plays with fire and frost. Nothing else in the table asks "not yet" of the player.
2. The new boss is **dragon, the Ash Dragon**. Her own fire went out, so she breathes cold ash, is weak to fire, and wants the Hearth. She is the only boss who is both an air fight and a ground fight.
3. The word for a strong single monster ("fine specimen") is now **Crowned / Kronet**. The crown is already in every model; now it is also the name.
4. The latin line is gone. In its place stands the family.

---

## 1. Five families, one march

A wave should look like a people who have packed and left home. So: few families, strong family marks, and one idea of why they come: **it is cold down there, and your fire smells of supper.**

| family id | EN / NO | who | what tells you at a glance | body colours |
|---|---|---|---|---|
| `goblin` | The goblins / Goblinene | beetle ant earwig larva weevil mold knight sapper balloon, and their king mouse | two legs, huge ears, big nose, something *stolen* in the hands. Patched cloth in rust red | skin moss green `#7fa651`, shade `#4f7a3c`, cloth `#b4472e`, patch `#e0b15a`, leather `#6b4630` |
| `slime` | The slimes / Slimet | dustbunny dustling | a drop of jelly with a bright core and two eyes, hops, never walks | jelly `#58c9d8`, core `#d9fff4`, rim `#2b7f9c` |
| `stone` | The stone folk / Steinfolket | pillbug woodworm stag, and the great worm centipede | carved grey stone with amber light in the cracks, heavy steps, moss on top | stone `#8d93a6`, shade `#565b70`, crack `#ffb648`, moss `#6f9a4d` |
| `gloom` | The gloom / Mørket | silverfish spiderling shade, and the queen spider | dark indigo, no outline inside the shape, only eyes and a trail of smoke | night `#2a2450`, edge `#6b55c4`, eyes `#8ef7c9` |
| `wing` | The wings / Vingene | moth bats hornet wyvern, and hawkmoth, and dragon | wings. Always lit from below by a rose rim light (section 12) | membrane `#e58aa6`, hide `#5d4a86`, bone `#f3e6cf` |

Silhouette rules, tested at play distance (36 u, 1080p): each kind must be told apart as a **black shape**:
`beetle` ears + spoon · `ant` one tall vertical spear · `earwig` sack on the back, bent forward · `larva` a barrel with feet · `weevil` a raised ladle arm · `mold` tall hat and smoke · `knight` a door with feet · `sapper` a round keg held overhead with a spark · `balloon` a balloon · `dustbunny` big drop · `dustling` small drop · `pillbug` low dome · `woodworm` wedge nose and spade hands · `stag` shoulders wider than high, ram horns · `silverfish` long and low, tail of smoke · `spiderling` eight legs, tiny · `shade` tall hooded drop, no feet · `moth` ball with two small wings · `bats` a W · `hornet` stripes, rider on top · `wyvern` long neck, long tail, two wings.

A goblin is two heads tall. It reaches a Warden's chest. Nobody in this game is a cute animal you would rather feed: they have small mean eyes until they are beaten, then round surprised ones.

---

## 2. Weak and tough

One rule per family, so that it can be learned in an evening. The exceptions are bosses and three goblins that carry something (a wet barrel, a door, a balloon), and each has a reason one can see. Two rules for the whole table: **no element is right against everybody** (fire used to be), and **nothing that flies is tough against an element that the towers and branches for the air carry**, so that the answer on the plate is never the wrong one.

| family | weak to | why, in words used in the bestiary | tough against | why |
|---|---|---|---|---|
| goblins | **fire** | cloth, straw, tar and powder | **frost** | four layers of stolen wool |
| slimes | **storm** | wet all through | **fire** | too wet to burn |
| stone folk | **wild** | roots split stone | **storm** | lightning goes to ground |
| gloom | **storm** | a flash tears the dark apart | **frost** | was born cold |
| wings | **frost** | ice on the wings | none | |

Exceptions: `larva` weak **storm** (the barrel is wet), tough nothing · `knight` weak **wild** (the door was a tree once), tough nothing · `balloon` weak fire (bedsheets), tough nothing · `mouse` weak fire, tough **wild** (eats brambles) · `dragon` weak **fire**, tough **frost**. `spider` follows the gloom. `moth` follows the wings, not the slimes.

Tough against frost is about **damage and the mark** only: the cold slows and freezes a goblin as much as anybody.

Fields on `EnemyDef`: `kin: KinId`, `weak: ElementId`, `tough: ElementId | ''`.

Size: damage that carries the element is multiplied **after** armour by 1.3 (weak) or 0.7 (tough); bosses 1.2 and 0.8. Statuses follow: a weak monster keeps the mark 1.5 times as long, a tough one half as long. Reactions ignore weak and tough.

What it is worth: about a third of a mixed board's damage carries an element, and a third of that meets the right family. Expected +3 to +5 % for a board built without thinking, +8 to +12 % for one built for the wave card.

How it shows:
- Wave card: under each monster one small element glyph with an arrow **up** (weak) and, if any, one with an arrow **down** (tough). 10 px, never colour alone.
- Damage numbers: weak hits are drawn with a small spike burst behind the number, tough ones grey and 85 % size. No words.
- Bestiary: two lines. `Weak to {e}: {why}` / `Svak mot {e}: {why}` and `Tough against {e}: {why}` / `Tåler {e}: {why}`.

`why` strings by family and exception:

| key | EN | NO |
|---|---|---|
| goblin weak | cloth, straw and tar | tøy, halm og tjære |
| slime weak | wet all through | våt tvers igjennom |
| slime tough | too wet to burn | for våt til å brenne |
| goblin tough | four layers of stolen wool | fire lag stjålet ull |
| stone weak | roots split stone | røtter sprenger stein |
| stone tough | it goes straight to ground | det går rett i jorda |
| gloom weak | a flash tears the dark apart | et lynglimt river mørket i to |
| gloom tough | was born cold | er født kald |
| wing weak | ice on the wings | is på vingene |
| mouse tough | eats brambles | spiser torner |
| larva weak | the barrel is wet | tønna er våt |
| knight weak | the door remembers being a tree | døra husker at den var et tre |
| dragon weak | she has missed it | hun har savnet den |
| dragon tough | it is all she has | det er alt hun har |
| balloon weak | bedsheets burn | laken brenner |

---

## 3. The table (paste into `src/content/enemies.ts`)

Fourth argument: family id instead of latin. `w` and `t` are shorthand; `E()` writes them to `weak` and `tough`. Everything else as today. `n` = new.

```ts
export type KinId = 'goblin' | 'slime' | 'stone' | 'gloom' | 'wing';
export const KIN: Record<KinId, { name: L }> = {
  goblin: { name: l('The goblins', 'Goblinene') }, slime: { name: l('The slimes', 'Slimet') }, stone: { name: l('The stone folk', 'Steinfolket') },
  gloom: { name: l('The gloom', 'Mørket') }, wing: { name: l('The wings', 'Vingene') },
};

// ---- the nineteen of before: numbers untouched
E('silverfish', l('Darkling', 'Mørkling'), l('Darklings', 'Mørklinger'), 'gloom', { hp: 15, speed: 3.7, bounty: 1.3, bite: 2, lamp: 1, radius: .32, height: .35, cost: .45, tags: ['swarm', 'fast'], pinAt: 80, w: 'storm', t: 'frost' },
  l('Fast, frail, and never alone.', 'Rask, skjør og aldri alene.'),
  l('A piece of the night that never learned to stand still.', 'En bit av natta som aldri lærte å stå stille.')),
E('beetle', l('Goblin', 'Goblin'), l('Goblins', 'Gobliner'), 'goblin', { hp: 38, speed: 2.3, bounty: 3.7, bite: 4, lamp: 2, radius: .5, height: .6, cost: 1, tags: ['base'], pinAt: 80, w: 'fire', t: 'frost' },
  l('Walks the road. That is the whole plan.', 'Går langs veien. Det er hele planen.'),
  l('Was told there would be fire and soup. Has brought a spoon.', 'Har hørt at det skal være ild og suppe. Har tatt med skje.')),
E('dustbunny', l('Slime', 'Slimklump'), l('Slimes', 'Slimklumper'), 'slime', { hp: 62, speed: 1.9, bounty: 2.6, bite: 4, lamp: 3, radius: .7, height: .9, cost: 1.9, tags: ['base', 'swarm'], pinAt: 40, w: 'storm', t: 'fire' },
  l('Falls apart into three. Have something ready for the rest.', 'Deler seg i tre når den faller. Ha noe klart til resten.'),
  l('Not angry. Just very hungry, in every direction.', 'Ikke sint. Bare veldig sulten, i alle retninger.')),
E('dustling', l('Slimelet', 'Slimdråpe'), l('Slimelets', 'Slimdråper'), 'slime', { hp: 15, speed: 3, bounty: 1.2, bite: 2, lamp: 1, radius: .36, height: .4, cost: .4, tags: ['swarm', 'minion'], pinAt: 100, w: 'storm', t: 'fire' },
  l('A third of a slime, in twice the hurry.', 'En tredel av en slimklump, med dobbelt så dårlig tid.'),
  l('Will be a whole slime one day. Has told everyone.', 'Skal bli en hel slimklump en dag. Det har den fortalt alle.')),
E('moth', l('Ember Imp', 'Flammeunge'), l('Ember Imps', 'Flammeunger'), 'wing', { hp: 32, speed: 2.7, bounty: 3.8, bite: 3, lamp: 2, radius: .55, height: .6, cost: 1.2, alt: 2.3, tags: ['air'], pinAt: 60, w: 'frost', t: '' },
  l('Flies its own way, over walls and roads. Only what reaches the air can touch it.', 'Flyr sin egen vei, over murer og veier. Bare det som når opp i lufta, kan treffe den.'),
  l('Nobody has told it that slimes cannot fly.', 'Ingen har fortalt den at slim ikke kan fly.')),
E('pillbug', l('Boulderback', 'Rullestein'), l('Boulderbacks', 'Rullesteiner'), 'stone', { hp: 78, speed: 1.7, armour: 7, bounty: 6.3, bite: 5, lamp: 4, radius: .6, height: .7, cost: 2.2, tags: ['armour'], pinAt: 40, w: 'wild', t: 'storm' },
  l('Curls up and rolls, fast and hard. A wall stops it, and the wall notices.', 'Krøller seg sammen og ruller, fort og hardt. En mur stopper den, og det merker muren.'),
  l('Lies still for a hundred years. Then it finds a slope.', 'Ligger stille i hundre år. Så finner den en bakke.')),
E('ant', l('Spear Goblin', 'Spydgoblin'), l('Spear Goblins', 'Spydgobliner'), 'goblin', { hp: 26, speed: 2.5, bounty: 2, bite: 3, lamp: 1, radius: .38, height: .4, cost: .65, tags: ['swarm'], pinAt: 120, w: 'fire', t: 'frost' },
  l('They march in step, in one long column. Hit the column, not the goblin.', 'De går i takt, i én lang rekke. Slå på rekka, ikke på goblinen.'),
  l('They drill at night, under the clouds, to a drum that is really a pot.', 'De øver om natta, nede under skyene, til en tromme som egentlig er ei gryte.')),
E('earwig', l('Cutpurse', 'Lommetyv'), l('Cutpurses', 'Lommetyver'), 'goblin', { hp: 60, speed: 3, armour: 1, bounty: 6.3, bite: 11, lamp: 3, radius: .5, height: .45, cost: 1.9, tags: ['hunter', 'fast'], pinAt: 40, w: 'fire', t: 'frost' },
  l('Grabs coins off the road and runs home with them. Fell it, and they are yours again.', 'Rapper mynter fra veien og løper hjem med dem. Feller du den, er de dine igjen.'),
  l('Says it is only borrowing. Has said so for years.', 'Sier at den bare låner. Det har den sagt i årevis.')),
E('larva', l('Barrel Goblin', 'Tønnegoblin'), l('Barrel Goblins', 'Tønnegobliner'), 'goblin', { hp: 46, speed: 1.6, shield: 62, bounty: 6.3, bite: 5, lamp: 3, radius: .5, height: .55, cost: 2, tags: ['base', 'armour'], pinAt: 40, w: 'storm', t: '' },
  l('The barrel takes the first blows. Without it, the goblin runs.', 'Tønna tar de første slagene. Uten den løper goblinen.'),
  l('There used to be herring in it. There still is, a little.', 'Det var sild i tønna før. Det er det litt ennå.')),
E('woodworm', l('Stone Mole', 'Steinmuldvarp'), l('Stone Moles', 'Steinmuldvarper'), 'stone', { hp: 70, speed: 1.95, armour: 2, bounty: 6.3, bite: 6, lamp: 3, radius: .5, height: .6, cost: 2.4, tags: ['base'], pinAt: 40, w: 'wild', t: 'storm' },
  l('Digs under walls and comes up on the other side. Nothing can hit it down there.', 'Graver seg under murene og kommer opp på den andre siden. Der nede er det ingenting som treffer.'),
  l('Had never seen the sky before. Is not impressed so far.', 'Hadde aldri sett himmelen før. Er foreløpig ikke imponert.')),
E('weevil', l('Tar Thrower', 'Tjærekaster'), l('Tar Throwers', 'Tjærekastere'), 'goblin', { hp: 70, speed: 1.9, armour: 3, bounty: 7.5, bite: 5, lamp: 3, radius: .55, height: .7, cost: 2.5, tags: ['siege'], pinAt: 40, w: 'fire', t: 'frost' },
  l('Throws tar at the towers, and they stick. Stand beside a tower to free it.', 'Kaster tjære på tårnene, så de setter seg fast. Stå ved et tårn, så løsner det.'),
  l('Throws with its left hand and eats with its left hand. Has regretted it.', 'Kaster med venstre hånd og spiser med venstre hånd. Har angret.')),
E('mold', l('Shaman', 'Sjaman'), l('Shamans', 'Sjamaner'), 'goblin', { hp: 165, speed: 1.15, bounty: 10, bite: 6, lamp: 5, radius: .8, height: 1, cost: 3.4, tags: ['support', 'tank'], pinAt: 30, w: 'fire', t: 'frost' },
  l('Mends everyone around it, and leaves healing smoke where it falls. Take it first.', 'Lapper sammen alle rundt seg og legger igjen legende røyk der den faller. Ta den først.'),
  l('Knows eleven herbs, and uses all of them at once.', 'Kan elleve urter og bruker alle på én gang.')),
E('hornet', l('Wasp Rider', 'Vepserytter'), l('Wasp Riders', 'Vepseryttere'), 'wing', { hp: 86, speed: 2.9, armour: 3, bounty: 10, bite: 13, lamp: 3, radius: .6, height: .6, cost: 3.6, alt: 2.1, tags: ['air', 'hunter'], pinAt: 30, w: 'frost', t: '' },
  l('Lands on your dearest tower and stings it still. Stand beside the tower to drive it off.', 'Setter seg på det dyreste tårnet ditt og stikker det stille. Stå ved tårnet, så jager du den.'),
  l('The goblin thinks it is steering.', 'Goblinen tror det er han som styrer.')),
E('stag', l('Golem', 'Golem'), l('Golems', 'Golemer'), 'stone', { hp: 440, speed: 1.3, armour: 9, bounty: 35, bite: 22, lamp: 4, radius: 1, height: 1.2, cost: 12, cc: .6, tags: ['tank', 'armour'], pinAt: 12, w: 'wild', t: 'storm' },
  l('Lowers its horns and storms the walls. Small hits bounce off. Hit hard.', 'Senker hornene og stormer murene. Små treff preller av. Slå hardt.'),
  l('Somebody carved it to guard a gate. The gate is gone. It still guards.', 'Noen hogde den til for å vokte en port. Porten er borte. Den vokter fortsatt.')),
E('spiderling', l('Spiderling', 'Edderkoppunge'), l('Spiderlings', 'Edderkoppunger'), 'gloom', { hp: 13, speed: 3.5, bounty: .6, bite: 2, lamp: 1, radius: .3, height: .3, cost: .35, tags: ['swarm', 'minion', 'fast'], pinAt: 100, w: 'storm', t: 'frost' },
  l('Swarms around its mother. She makes more.', 'Myldrer rundt mora si. Hun lager flere.'),
  l('Eight legs and no patience.', 'Åtte bein og ingen tålmodighet.')),
E('spider', l('The Spider Queen', 'Edderkoppdronninga'), l('Spider Queens', 'Edderkoppdronninger'), 'gloom', { hp: 4000, speed: 1.25, armour: 3, bounty: 160, bite: 20, lamp: 7, radius: 1.5, height: 2, cost: 30, cc: .3, tags: ['boss'], pinAt: 3, boss: true, w: 'storm', t: 'frost' },
  l('Spins towers in, two at a time, and breeds along the way.', 'Spinner inn tårnene, to om gangen, og legger egg underveis.'),
  l('Has four thousand children and remembers every name.', 'Har fire tusen unger og husker navnet på alle.')),
E('centipede', l('The Lindworm', 'Lindormen'), l('Lindworms', 'Lindormer'), 'stone', { hp: 4400, speed: 1.35, armour: 5, bounty: 160, bite: 18, lamp: 7, radius: 1.1, height: 1, cost: 30, cc: .3, tags: ['boss'], pinAt: 3, boss: true, w: 'wild', t: 'storm' },
  l('Long and hard, and faster the more it hurts. Curls up first, then storms.', 'Lang og hard, og fortere jo vondere det gjør. Krøller seg sammen først, og så stormer den.'),
  l('Fell asleep around a mountain. When it woke, the mountain had moved.', 'Sovnet rundt et fjell. Da den våknet, hadde fjellet flyttet seg.')),
E('mouse', l('The Troll King', 'Trollkongen'), l('Troll Kings', 'Trollkonger'), 'goblin', { hp: 5200, speed: 1.3, bounty: 185, bite: 30, lamp: 8, radius: 1.9, height: 2.6, cost: 34, cc: .3, tags: ['boss'], pinAt: 3, boss: true, w: 'fire', t: 'wild' },
  l('Eats walls, pockets coins and charges. A wall in the middle of his run knocks him silly.', 'Spiser murer, stikker til seg mynter og stormer. En mur midt i løpet slår ham ør.'),
  l('Crowned himself. Nobody felt like arguing.', 'Kronte seg selv. Ingen hadde lyst til å krangle om det.')),
E('hawkmoth', l('The Night Owl', 'Nattugla'), l('Night Owls', 'Nattugler'), 'wing', { hp: 4300, speed: 1.35, armour: 3, bounty: 195, bite: 18, lamp: 7, radius: 1.7, height: 1.4, cost: 36, alt: 3, cc: .3, tags: ['boss', 'air'], pinAt: 3, boss: true, w: 'frost', t: '' },
  l('Never walks. Puts out lights, beats up dust, and dives now and then. That is your moment.', 'Går aldri. Slukker lys, virvler opp støv og stuper nå og da. Da er det din tur.'),
  l('Sleeps all day, and blames everybody else for it.', 'Sover hele dagen og gir alle andre skylda.')),

// ---- seven new
E('bats', l('Bat', 'Flaggermus'), l('Bats', 'Flaggermus'), 'wing', { hp: 9, speed: 3.4, bounty: .8, bite: 1, lamp: 1, radius: .3, height: .35, cost: .34, alt: 2.2, tags: ['air', 'swarm'], pinAt: 120, w: 'frost', t: '' },
  l('They come as one flock and cross fast. One arrow at a time is not enough.', 'De kommer som én flokk og flyr fort. Én pil om gangen er ikke nok.'),
  l('Find their way by shouting. Have never learned to keep it down.', 'Finner veien ved å rope. Har aldri lært å dempe seg.')),
E('balloon', l('Goblin Balloon', 'Goblinballong'), l('Goblin Balloons', 'Goblinballonger'), 'goblin', { hp: 150, speed: 1.55, bounty: 9, bite: 4, lamp: 4, radius: .95, height: 1.9, cost: 4.8, alt: 2.9, cc: .8, tags: ['air'], pinAt: 20, w: 'fire', t: '' },
  l('Flies over the walls and lets three goblins down. Shoot it early, and they land hard.', 'Flyr over murene og slipper ned tre gobliner. Skyt den ned tidlig, så lander de hardt.'),
  l('Sewn from forty stolen bedsheets. Some of them are still warm.', 'Sydd av førti stjålne laken. Noen av dem er varme ennå.')),
E('wyvern', l('Wyvern', 'Wyvern'), l('Wyverns', 'Wyverner'), 'wing', { hp: 230, speed: 2.35, armour: 8, bounty: 23, bite: 14, lamp: 5, radius: .9, height: .9, cost: 8, alt: 2.6, cc: .7, tags: ['air', 'armour'], pinAt: 12, w: 'frost', t: '' },
  l('Its scales shrug off small hits. It swoops at soldiers and walls, and down there it is soft.', 'Skjellene tåler småtreff. Den stuper på soldater og murer, og der nede er den myk.'),
  l('Has two legs where a dragon has four. Do not bring it up.', 'Har to bein der en drage har fire. Ikke nevn det.')),
E('knight', l('Shield-Bearer', 'Skjoldbærer'), l('Shield-Bearers', 'Skjoldbærere'), 'goblin', { hp: 118, speed: 1.5, armour: 2, bounty: 10.5, bite: 7, lamp: 4, radius: .62, height: 1.1, cost: 3.6, cc: .8, tags: ['armour', 'base'], pinAt: 30, w: 'wild', t: '' },
  l('The shield stops whatever comes from the front. Hit it from the side or from behind.', 'Skjoldet stopper alt som kommer forfra. Treff den fra siden eller bakfra.'),
  l('The shield is a door. Somewhere there is a castle with a draught.', 'Skjoldet er ei dør. Et sted står det en borg med trekk.')),
E('shade', l('Shade', 'Skygge'), l('Shades', 'Skygger'), 'gloom', { hp: 44, speed: 2.5, bounty: 5.4, bite: 6, lamp: 3, radius: .45, height: 1, cost: 1.9, tags: ['hunter'], pinAt: 40, w: 'storm', t: 'frost' },
  l('Slips out of sight. The Hearth, a Warden close by or a hit brings it back.', 'Glir ut av syne. Stjerneilden, en vokter like ved eller et treff gjør den synlig igjen.'),
  l('Followed somebody home once. They never turned round.', 'Fulgte etter noen hjem en gang. De snudde seg aldri.')),
E('sapper', l('Powder Goblin', 'Kruttgoblin'), l('Powder Goblins', 'Kruttgobliner'), 'goblin', { hp: 34, speed: 2.6, bounty: 4, bite: 0, lamp: 6, radius: .45, height: .65, cost: 1.5, tags: ['siege', 'fast'], pinAt: 40, w: 'fire', t: 'frost' },
  l('Runs at walls and soldiers with a lit keg. Fell it among its own, and the bang is yours.', 'Løper mot murer og soldater med en tent kagge. Feller du den midt i flokken, er smellet ditt.'),
  l('Very well liked. Always given plenty of room.', 'Svært godt likt. Får alltid god plass.')),
E('dragon', l('The Ash Dragon', 'Askedragen'), l('Ash Dragons', 'Askedrager'), 'wing', { hp: 4600, speed: 1.5, armour: 4, bounty: 205, bite: 22, lamp: 8, radius: 1.8, height: 1.6, cost: 38, alt: 3.2, cc: .3, tags: ['boss', 'air'], pinAt: 3, boss: true, w: 'fire', t: 'frost' },
  l('Flies in, lands on the road and breathes along it. Strike while she gets her breath back.', 'Flyr inn, lander på veien og blåser langs den. Slå til mens hun henter pusten.'),
  l('Her own fire went out. Now she would like yours.', 'Hennes egen ild har sluknet. Nå vil hun gjerne ha din.')),
```

`ELITE` keeps its numbers. Its name becomes `l('Crowned', 'Kronet')`. In running text: one `a crowned one / en kronet`, several `crowned ones / kronede`. Plate over the health bar: `Crowned {name}` / `Kronet {name}` with the name in lower case in Norwegian (`Kronet golem`, `Kronet tjærekaster`).

What each new kind is worth against a beetle of the same cost (measure with `tools/balance.mjs --traffic`, target ±15 %):

| id | health per cost | why it may be lower or higher |
|---|---|---|
| bats | 26 | fast, in the air, splits single shots |
| balloon | 31, plus three goblins worth 3.0 | the goblins are in the price; they pay 60 % each |
| wyvern | 29, armour 8 | in the air; soft one sixth of the time |
| knight | 33, in practice 50 to 70 | front hits count a quarter; about half of all hits are from the front |
| shade | 23 | nobody aims at it about 45 % of the way |
| sapper | 23 | gives some of it back as your damage |
| dragon | boss | fight of 60 to 75 s; on the ground 40 to 45 % of it |

---

## 4. What the new ones do in Guard the Hearth

Everything runs on the host in `src/sim/enemies.ts` (`think`) and `src/sim/bosses.ts`. Guests get positions, flags, `act` and events, as today. Nobody ever hurts a Warden in this mode.

Shared building blocks, needed first:

- **`World.origin: { x; z; on: boolean }`**: where the hit that is being reckoned comes from. `damage()` reads it. Default (`on` false and not muted): the position of `by` (hero slot → hero, 100+ → tower). `blast()` sets it to its own centre while it works and restores it afterwards. Zone ticks, burning, poison, stitched and mechanisms set `World.muted = true`: no direction, no shield helps.
- **`World.spot(x, z, r, slot)`**: `query()` without those that are hidden. Everything that *chooses a target* (towers, auto-attack, aim assist, soldiers, guards, pets) uses `spot`. Everything that *strikes an area or a line* keeps `query`.
- New flags: `EF.HIDDEN = 1 << 22` (shade out of sight), `EF.LOW = 1 << 23` (within reach of everything now: a flyer with `!isAir(m)`, and a walker that is lifted, see `heroes.md` 2.2), `EF.GUARD = 1 << 24` (the shield is up). `LOW` and `GUARD` are set every step with the others.

### bats
Constants `FLOCK = { swing: 1.1, wide: 1.3, own: 1.4 }`.
1. The group flies the air route. Sideways place: `laneT = clamp(sin(time · 1.1 + path · 2) · 1.3 + (tie − .5) · 1.4, ±lim)`. The whole flock swings as one.
2. No queueing with each other: `queue()` skips `bats`.
3. At the Hearth as other flyers: one bite of 1 every 1.5 s each.
4. Stunned, frozen or asleep they sink to alt .5 like all flyers.
Composer: a flock is never fewer than **6**, one every **.16 s**. Size of a group capped at 24. In teams of three or more the flock is split over two routes only when it is 14 or more.

### balloon
Constants `BALLOON = { from: .3, to: .75, near: 18, far: 62, hover: 2, crew: 3, gap: .45, light: 1.35, hurt: .6, stun: 1.5, pay: .6, high: .6 }`.
1. At birth it chooses where to let down: samples of its route from 30 % to 75 %, every 1 u; for each the nearest point of any road whose remaining length lies between 18 and 62 u. Least distance wins; equal = the earliest. Stored in the new runtime field `Mob.plan: { s; road; rs; x; z } | null` (s on the route, road id, s on that road, the road point). Checked on the real layouts: every one of the 25 routes has such a point, 21 of them within 1.6 u; the worst is 5.5 u, at the mill.
2. It follows the route. When `s ≥` the chosen s it leaves it in a straight line for the road point (`mode 'raid'`, own branch), at most 5.5 u away.
3. Above the point (in `plan`): stands still **2.0 s**. `act 'summon', 2`. `tell` circle r 1.3 on the road at once. After .5 s the first goblin slides down the rope, then one every .45 s: `spawn('beetle', road, sRoad + i · .5, { out: true, alt: 2.4, bounty: .6, hp: m.hpMul })`. They fall 4.5 u/s and walk as soon as they stand.
4. Then it is light: back to the route at the nearest point ahead, speed ×1.35, alt + .6. It goes on to the Hearth and bites like any flyer (4).
5. Shot down **with the crew aboard**: the basket falls. The three goblins are born at the nearest road point within 7 u that has at least 18 u of road left (if there is none: at the chosen point), each with 60 % health and stunned 1.5 s. Shot down after: nothing. **Hauled down** by a Warden or a tower (`bringDown`) with the crew aboard: everybody tumbles out at once in the same way, and the balloon goes on empty.
6. Stunned or frozen over the road it sinks to alt .5 as others do, and the ground reaches it. The unloading clock stands still meanwhile.
7. Crowned: **four** goblins, and one of them is crowned.
Team: no change; count is scaled by the composer.

### wyvern
Constants `SWOOP = { see: 9, warn: .8, pace: 2.6, r: 1.6, men: 30, wall: 60, low: 1.6, first: 4, cd: [8, 11] }`.
1. Flies the route at alt 2.6.
2. From 4 s after it came out, every 8 to 11 s: looks for prey within 9 u. First choice a soldier of any kind (not the spectral hunt), second a bramble wall (`plot 'path'` tower with health). None: looks again every .5 s.
3. `act 'windup', .8`, hangs in the air. `tell` circle r 1.6 at the prey's spot.
4. `act 'dive'`: straight at the spot at ×2.6 speed (at most .9 s), alt falls to .5.
5. Strike at the spot: soldiers within 1.6 take 30 · `biteMul`, a wall takes 60 · `biteMul`.
6. Stays there **1.6 s**, still `act 'dive'`, alt .5. During 4 to 6 its armour is **halved** (the same whenever it is `EF.LOW` for any other reason) and everything on the ground can hit it. Soldiers within 1.6 strike it.
7. Climbs and returns to the route at the nearest point that is not behind where it left.
So soldiers and walls are **bait**: a board with no air tower can still bring wyverns down, by offering them something to eat. Worth about a sixth of its time within reach.
Crowned: strikes r 2.1. At the Hearth it does not swoop.

### knight
Constants `DOOR = { cos: .34, mul: .25, drop: .8 }`.
1. Walks the road like a goblin. Never charges.
2. `EF.GUARD` is set unless it is stunned, frozen, asleep, confused, turned, lifted, blinded, thrown (`kb ≥ .6`) or it is less than .8 s since one of these ended.
3. In `damage()`: if the guard is up, the hit is not muted, and the direction from the monster to `origin` lies within **70°** of where it faces (`dot > .34`): the amount is multiplied by **.25** before armour. The `hit` event gets `g: 1`. Status effects of such a hit still apply (cold air comes round the edge), knock counts a quarter.
4. It faces along the road. Held by a soldier it faces the soldier. So: a tower that looks **back** along the road, a stone that lands **behind** it, a Warden who walks round it. All three are in the player's hand.
5. A straight shot that is blocked **stops**, also if it would have gone through (pierce is spent). Those who walk behind the door are in cover.
6. Bites 7 when it reaches something.
Crowned: the door is a castle gate with iron bands; the angle is 90°.
Who ignores the door: smoke, fire on the ground, burning, thorns, runes, mechanisms, chained lightning from a neighbour (its origin is the neighbour, so usually from behind), reactions.

### shade
Constants `VEIL = { hero: 4.5, after: 2.5, fade: .35, hearth: 7, gate: 3 }`.
1. Comes out of the gate visible, `see-through` after 3 u.
2. It is **hidden** when all of these hold: no living Warden within 4.5 u · farther from the Hearth than the Hearth's own light (`max(7, lamp.r)`) · no hit in the last 2.5 s · not burning, not marked, not held, lifted, down or hunted · not within the reach of a working tower with `light: true` (Sun Obelisk, Soul Lantern, Moonwell: `towers.md` 2.5).
3. Checked every 3 steps. Turning visible is at once, turning hidden takes .35 s.
4. Hidden: nothing chooses it as a target (`spot`), soldiers walk past. It can still be **hit** by everything that strikes an area, a line or a spot, and by a Warden's own aimed shot. That brings it out.
5. Walks ×1.15 while hidden.
6. At the Hearth it is always visible.
Every player always sees *something*: two pale eyes, a cold footprint every .5 s, and a shape at 14 % with a moving edge. Hidden means "the towers do not see it", not "you may not know". In a team any Warden uncovers it for all.

### sapper
Constants `FUSE = { touch: 1.2, warn: .9, r: 2.2, wall: 150, men: 60, dead: .25, dmg: 42, ap: 8, hot: 1.3 }`.
1. Runs the road. Is never held by soldiers (they step aside). Does not queue behind others: pushes past at ×.8.
2. Within 1.2 u of a wall, a soldier or the Hearth it stops: `act 'windup', .9`, `tell` circle r 2.2. Thrown 0.6 u or more back from there, lured away, stunned, frozen, asleep, lifted or a toad: the match is out and it begins again.
3. Then it goes off: wall 150 · `biteMul`, soldiers 60 · `biteMul`, and the monsters as in 4. At the Hearth 6 · the difficulty's factor, once; it counts as having got through, pays nothing and is gone.
4. **Felled before that**: .25 s later it goes off where it fell. Every *other* monster on the ground within 2.2 u takes `42 · m.hpMul`, ap 8, falling to 60 % at the rim. Credit to whoever felled it. Walls and soldiers are **not** hurt by this one. Several in a row set each other off.
5. Felled by fire, or while burning: r and damage ×1.3.
6. Felled by frost, or while frozen: **damp powder**. No bang at all.
7. Event `{ e: 'bang', x, z, r, by, ok: boolean }`, `ok: false` = damp.
8. The damage carries `HitSrc 'keg'`; what it fells counts in `RunStats.kegs` of whoever felled the sapper. It carries no element and marks nothing.
Worth, in waves that have them: 3 to 6 % of the team's damage. Crowned: two kegs, r 2.9, damage ×2, wall 300.

### dragon, the Ash Dragon
Constants:
```ts
export const ASH = { at: [.62, .3], first: 7, every: [15, 13, 11], see: 10, left: 10, warn: 1.4, land: 2.6, men: 60, wall: 120, knock: 3.4, still: 1.2,
  breath: { warn: 1.4, dur: 2.2, len: [12, 13, 16], half: 1.5, side: 3.2, men: 45, wall: 160, rime: 5, most: 2 }, rest: 3.4, soft: 1.25, up: .8, bats: [0, 8, 12] } as const;
```
She comes out of an **air gate**, hangs in front of it for the roar like every boss, and flies the air route at alt 3.2. One round:

| t | what | act / tell | who feels it |
|---|---|---|---|
| 0 | Chooses a spot (kept in `plan`): points on all roads every 2 u, with at least 10 u of road left, within 10 u of her. Score = coins in std towers within 6 u of the next 12 u of road / (4 + distance). Highest wins. None: tries again in .5 s | none | |
| 0 to 1.4 | Glides down | `dive` 1.4; tell circle r 2.6 at the spot, `towers` = those within 3.4 | |
| 1.4 | Lands, alt .3 | `BOSS_SFX` thud, shake .4 | soldiers in 2.6: 60; wall in 2.6: 120; at most 2 towers within 3.4: jam `knock` 3 s |
| 1.4 to 2.6 | Folds her wings, turns along the road | none | everything reaches her from now on |
| 2.6 to 4.0 | Draws breath | `windup` 1.4; tell **strip** along the road: length 12, half width 1.5, dir per segment (`road` and `s` in the event, so the strip bends with the road) | towers named in the tell |
| 4.0 to 6.2 | Breathes. The front runs from near to far in 2.2 s | `gust` 2.2 | soldiers in the strip 45 a second; each wall once 160; the **2** dearest towers within 3.2 of the strip (3 in teams of 3 or 4): jam `rime` 5 s. Towers that are fire themselves: half as long |
| 6.2 to 9.6 | **Out of breath.** Sits, head low, sparks of old ember in her chest | `curl` is not used; new act `pant` 3.4 | armour 0 and she takes ×1.25. This is the window |
| 9.6 to 10.4 | Up | `gust` .8 | |
| then | Back to the route at most 6 u further on than where she left | none | |

- Rounds start 7 s after she came out, then every 15 / 13 / 11 s of *flight*, by phase. Between rounds she flies. She never lands with less than 12 u of route left.
- Phase 1 (health < 62 %): roar 1.5 s. Every time she takes off, 8 bats rise from her wings along the same route (hp as of the wave, pay 0).
- Phase 2 (< 30 %): roar. The strip is 16 long and she breathes **twice**: first toward the Hearth, then, after a new `windup` of 1.0 s, back the way she came. 12 bats. Rest 3.4 s as before.
- Held, frozen, asleep: cc .3. Roots and stuns on the ground lengthen nothing; on the way down they do nothing.
- At the Hearth: `JAWS` like every boss. Then back along the route.
- Felled: `die_boss`, 3.4 s (section 5). A chest (bosses always). In the last pose she puffs, and a small true flame comes. She looks at it.

Test expectations: `tell.dur ≥ .8` always; names towers; a board with only ground towers does at least 45 % of the damage that the same coins in towers reaching the air would do to her in the same time.

New jam kind `rime` for towers: cleared by standing beside it exactly as the others. It looks like white hoarfrost with icicles on the shooting side.

### The old ones
Behaviour and constants unchanged. What changes is only what one sees:

| id | the same rule, told by the new body |
|---|---|
| pillbug | curls its stone back, rolls; a wall stops it |
| larva | `shield` is the barrel. At 50 % two staves are gone, at 0 it bursts: eight staves and two hoops fly, and the goblin runs in its underwear |
| woodworm | dives with spade hands first; a ridge of turned earth shows where it is |
| earwig | the sack grows with `bag` (×1.0 to ×1.6) |
| hornet | the wasp sits on the roof and stings; the goblin on top hangs on |
| weevil | ladle from a pot on the belt; jam `glue` is now tar: black, glossy, drips |
| mold | swings a censer. The pulse is a green ring r 4.6. `spore` zone = green healing smoke with small leaves |
| stag | ram horns, charge |
| dustbunny | falls apart into three |
| spider | silk as now |
| centipede | plates of stone; `curl` = a stone coil, `charge`, tail `sweep` |
| mouse | `eat` = tears stones out of the wall and chews; `sweep` = club; `steal` = coins into the belt pouch |
| hawkmoth | `gust` = ash and feathers; `dim` = spreads its wings over the sky and the lights go; `dive` = dives with its claws first |

---

## 5. Bodies

Everything in `src/view/pests` stays: `Sculpt`, `Rig`, `stand`, `walkPegs`, `walkLegs`, `stepFeet`, `PestModel`, `PestView`, ink line, cel light, flash on hit, squash before death. **The acts a model answers to stay the same for the old nineteen, and so do the bone counts, except for the goblins (14, section 5.1) and the wasp (+2)**, so phases, clips and tests hold. `bones` is read from the model everywhere; check only the width of the bone texture. What changes is the sculpting and, for the goblins, one shared skeleton.

Budgets (play / crowd / fine): common 2600 / 700 / 9000 · knight, wyvern, balloon, stag 3800 / 1100 / 14000 · **bats 900 / 300 / 5000** · bosses 9000 / 9000 / 28000. `BUDGET` in `tests/pests.test.ts` gets `mid: ['stag','knight','wyvern','balloon']` and `tiny: ['bats']`.

Facing is +z. Sizes below are model units before `size.ts`. Every model keeps eyes and a `crown` (folded away unless it is crowned).

### 5.1 Shared goblin skeleton: new file `src/view/pests/models/goblins.ts`
`goblinBase(s, o)` builds torso, head, ears, legs, arms; the kinds hang things on it. 14 bones:

| bone | what | pivot | moves |
|---|---|---|---|
| 0 | ground | | `stand` |
| 1 | hips and belly | (0, .34, 0) | bounce, lean |
| 2 | chest | (0, .50, .02) | counter-turn ±.10, breath |
| 3 | head | (0, .66, .06) | nods one frame late; looks at the nearest Warden ±35° when within 6 u |
| 4, 5 | ears | (±.20, .80, .02) | `feel()`; flap back when running; straight up when startled (hit) |
| 6, 7 | upper arms | (±.24, .60, .04) | swing against the legs |
| 8, 9 | hands | (±.34, .44, .12) | hold what is carried |
| 10, 11 | legs (Peg) | hip (±.11, .30, 0), foot (±.15, 0, .03) | `walkPegs`, stride .80, duty .56, lift .13 |
| 12 | the thing in the hand | per kind | |
| 13 | the thing on the back | per kind | lags .15 s, sways |

Proportions: height .98. Head .44 wide, .36 high, so the head is 45 % of it. Ears .34 long, out and slightly down, notched. Nose a long soft drop .16. Eyes `PAT.eye`, amber iris `#ffb52e`, slant .35. Mouth wide, one tooth up, one down. Two fingers and a thumb, big bare feet. A rag round the hips `#b4472e` with one patch `#e0b15a`.
Walk: up on the toes, waddle .09, belly leads. Attack: the whole body throws itself forward, `chomp` rhythm. Hit: ears up, eyes round for .15 s. Death (.24 s then puff): jumps out of what it carries; the thing lands a moment after it and rolls once. The puff is grey-green with two stars.
Stance by kind (`o.lean`, `o.squat`): see below.

| id | silhouette and what hangs on the skeleton | colours | size.ts | walk | attack | special |
|---|---|---|---|---|---|---|
| beetle | plain goblin. Right hand a wooden **spoon** .5 long, left a bowl as a helmet, askew | `#7fa651`, spoon `#c99457`, bowl `#9a6b3f` | 1.28 | trots | hits with the spoon | every third has the bowl on its back instead (LOOKS) |
| ant | narrow, straight back. A **spear 1.5 tall**, always vertical on the march, with a red rag at the top. A pot lid on the chest | skin `#6f9a5c`, lid `#a8b0bd`, rag `#d43d2f` | 1.35 | in step: phase is locked to `s`, so a column moves like one animal | spear down, thrust | the **first** of a group carries a banner (view: lowest id on the road within 3 u) |
| earwig | bent double, tiptoe, mask over the eyes, hood. **Sack** on bone 13 | hood `#4a4466`, sack `#d8b06a`, mask `#231a2e` | 1.28 | long soundless steps, stops and looks back every 3 s | snatches | sack scale 1 to 1.6 with loot, coins peep out |
| larva | a **barrel** .62 wide with feet, two eyes in the bunghole, ears over the rim | staves `#a9713d`, hoops `#5b6273`, goblin inside paler `#9cc06a` | 1.25 | short steps, barrel rocks ±.12 | bumps with the barrel | barrel uses bones 2 and 13. `shield ≤ 50 %`: two staves hidden; 0: barrel hidden, runs with arms up |
| weevil | fat, apron, **pot of tar** on the belt, **ladle** raised over the head as the tall point | apron `#6b4630`, tar `#1d1a26` glossy, ladle `#8a90a0` | 1.25 | heavy waddle, tar slops | `spit` .7: dips (0 to .3), swings (.3 to .4), lets go at .4 | tar string between ladle and pot |
| mold | old, tall **hat of twigs and feathers** .7 high, long nose, beard, staff with a censer on a chain | robe `#5b7f5a`, feathers `#e9e1c8`, smoke `#8ff0a8` | 1.15 | shuffles, staff first, every second step a pause | swings the censer | the pulse: staff up, green ring from the foot of the staff, r 4.6, .5 s. Falls slowly backwards, the hat stays in the air for .3 s |
| knight | a **castle door** 1.15 high and .95 wide in front of it, iron hinges, a knocker, a peephole where the eyes show. Feet below, ears above | door `#8a5a34`, iron `#4b5163`, rim `#c98a4a` | 1.22 | leans on the door, small quick steps | rams with the door | `EF.GUARD` off: door sinks .35 and tips 25° aside, head and belly show. Blocked hit: door jerks back .06, white ring on the wood, knocker knocks |
| sapper | runs leaning back with a **keg** overhead, fuse burning | keg `#7a3326`, hoops `#d8a13a`, spark `#ffe38a` | 1.28 | flat-out run, stride 1.0, arms up | `windup`: sets the keg down, covers its ears, shuts its eyes | spark is additive, .12 u, flickers 14 Hz, steady in calm mode. Frozen or damp: blue smoke, no spark |

### 5.2 Slimes (`soft.ts`)
Rig of the dust bunny as today; `blobs` stay. Material: `PAT.sheet` with a bright core (an inner ball drawn by `glow`), a wet highlight top left, rim `#2b7f9c`. Translucent only in looks: no alpha.

| id | body | size | moves | attack | dies |
|---|---|---|---|---|---|
| dustbunny | a drop .9 high with a wide foot, two eyes high up, a small content mouth, **something swallowed** in the middle: a boot, a fishbone, a bell (LOOKS) | 1.20 | hops: .28 s gather, .24 s in the air, .2 s land; `walk` drives it, so no sliding | leans over and sits on it | bulges to 1.3, splits along a white line, three drops fly out |
| dustling | a drop .4, eyes too large | 1.35 | quick hops, now and then a somersault | headbutt | pop |
| moth | **the Ember Imp** (built, `models/ember.ts`; it took the place of a winged slime): a big head with horns and hair of fire, two bat wings, tiny clawed feet that run in the air. It belongs to the family `wing`, not to the slimes, and is weak to frost like the rest of them | as built | `wingPair` at 9 Hz, body sinks between beats | bites downwards | wings fold, the hair goes out, a puff of ash |

### 5.3 Stone folk (`soft.ts`, `knight.ts`, `centipede.ts`)
Stone = `PAT.plain` with ink cracks, amber light in the cracks through `glow`, moss as `tuft` on everything that faces up. Dust `#b6b2a6` at every step.

| id | body | size | moves | attack | dies |
|---|---|---|---|---|---|
| pillbug | an armadillo of seven overlapping slabs (same seven plates and bones, so the two curl tests hold), short snout, round ears | 1.22 | trundles; rolled up: a boulder with a spiral of light, sparks where it touches | bumps | cracks light up, it falls into five stones |
| woodworm | wedge of a body, **two spade hands** .4 wide, no neck, pink star nose, a candle stub on a rock helmet | 1.25 | rows itself forward with its hands | digs at the wall | rolls over, candle goes out last |
| stag | **golem** 1.5 high, shoulders 1.5 wide, tiny legs, ram horns curling round a face that is only two slits of light, a mossy back with one small flower | 1.08 | slow, one fist to the ground every step, ground puffs | punches with both fists | light goes out in the horns, then chest, then eyes; arms fall off, body sits down. 1.0 s. The flower stays .4 s longer |
| centipede | **the Lindworm**: long flat dragon head with mane of moss and roots, no wings, small front legs, nine links of stone plates, a tail like a club. Norwegian dragon-head carving is the model: spiral at the nostril, open jaw, almond eye | 1.10 | flows; each plate lifts a little as the road bends | `sweep` with the tail, `charge` head low with sparks | the light runs backwards out of the plates, one by one, then the head lies down. 3.2 s. Stays as a row of stones for 1 s |

### 5.4 The gloom (`crawlers.ts`, `spiders.ts`, new `gloom.ts`)
Almost no inner drawing: dark indigo, edge colour `#6b55c4`, mint eyes. A trail of smoke: `tuft` with a soft tip, lagging.

| id | body | size | moves | attack | dies |
|---|---|---|---|---|---|
| silverfish | long and low like a stoat made of night, ears back, tail that ends in smoke | 1.28 | gallops in a wave through the spine, weaves | snaps | comes apart as smoke, eyes last |
| spiderling | as now, in gloom colours, one pale hourglass | 1.38 | as now | as now | curls up, pop |
| shade | tall **hooded drop** 1.15 high, no feet, two long sleeves, nothing in the hood but eyes. 9 bones: ground, body, hood, two sleeves, cloth × 4 | 1.25 | glides, hem moves, leaves frost prints | sleeves forward, leans over | the hood falls empty to the ground and blows away |
| spider | **the Spider Queen**: body like a black pearl with a crown of eight mint eyes, high thin legs with silver bands, a veil of silk from the crown down her back, a bag of eggs that glows | 1.12 | `stepFeet`, tall and slow, picks her feet up | `spit`, `summon`, `roar` as now | draws her legs in, the veil sinks over her. 3.2 s |

Shade hidden: a second look in the shader, `uVeil` per instance (`iA`), 0 to 1 in .35 s: body at 14 % alpha by **ordered dithering** (no sorting), a moving edge, eyes at full strength. Ground prints: `Ground` decal .22 × .34, blue-white, every .5 s, gone in 1.2 s.

### 5.5 Wings (`flyers.ts`, new `bats.ts`, `balloon.ts`, `wyvern.ts`, `dragon.ts`)

| id | body | size | bones | moves | attack | dies |
|---|---|---|---|---|---|---|
| bats | a **W**: small ball, two big ears, wings in two joints. No legs | 1.5 | 6 | `wingPair` 7 Hz with glides of .3 s, each with its own phase; rolls 30° as the flock swings | dips | one turn round itself, puff of rose dust |
| hornet | wasp as now, amber and ink stripes, glass wings; **rider**: goblin top half, goggles, reins, one arm in the air | 1.35 | old + 2 | as now | as now; the rider covers its eyes while the wasp stings | wasp drops, rider hangs in the air for .2 s, then drops |
| balloon | envelope 1.7 wide of sewn patches in `#e9ddc4 #b4472e #e0b15a #6f8fb0`, one patch with a **crowned onion** painted on; net; wicker basket with three pairs of ears over the edge; a small fire under | 1.15 | 8 | sways ±.07, turns slowly | sandbag thrown down | envelope crumples in .4 s, hangs flat, flies off in a curl; the basket falls |
| wyvern | long neck, arrow-tip tail, **two wings, two legs**, scale plates on the back in `#5d4a86`, belly soft `#f3c9a2` | 1.30 | 14 | big slow beats 2.2 Hz, glides every third; neck still while the body moves | `windup`: stops, neck drawn back in an S, wings wide. `dive`: wings in, legs first. On the ground: wings spread, hisses, belly shows | wings fold over it and it falls like an umbrella, .8 s, thud |
| hawkmoth | **the Night Owl**: round face with two pale discs, eyes like moons `#ffd76a`, small beak, wings 5 u wide with a pattern of stars, feathered legs | 1.12 | as now | silent deep beats | as now | shrinks into a ball of feathers, one feather comes down slowly |
| dragon | **the Ash Dragon**: 6.5 u from nose to tail, wings 7 u, four legs, chalk-white scales with black in the folds, horns like burnt branches, ribs that show a dead fireplace: grey ember, glows only while she pants | 1.10 | 26 | 1.1 Hz beats, neck and tail follow with .2 s delay a link. On the ground: on all fours, wings folded as front knees, `stepFeet` | see below | see section 4 |

Dragon acts: `dive` wings up, hind legs forward, neck back · `windup` chest swells ×1.15, neck up, ember in the throat turns **white** · `gust` while down: head sweeps along the strip, a fan of ash and ice from the jaw (particles 140 at a time, own budget) · `pant` (new): head on the ground, tongue out, sides heave at 1.6 Hz, ember glows orange through the ribs, steam · `roar` · `eat` at the Hearth.

Ash on the road after her breath is a picture only: the strip gets pale grey with frost stars, fades over 6 s. Nothing walks differently on it.

### 5.6 Mouse, the Troll King (`mouse.ts`)
Same skeleton, same 9000. Belly first, 3.4 u tall, nose like a potato, ears with rings, tusks, a tail with a tuft, **crown made of forks and spoons**, cloak of sewn curtains, a young fir growing on one shoulder, a club that is a gatepost with the hinge left on. Skin `#8a9a78`, belly `#b7bd94`, cloak `#7b2f45`. Walks so that the ground answers. `eat`: takes stones from the wall with both hands and crunches. `charge`: cloak flies, one hand on the crown. Dies: sits down, yawns, turns to stone from the feet up, 3.4 s; the fir tree waves a little.

### 5.7 Size and pictures
`size.ts` gets: bats 1.5 · balloon 1.15 · wyvern 1.30 · knight 1.22 · shade 1.25 · sapper 1.28 · dragon 1.10. Changed: ant 1.35 · dustbunny 1.20 · mold 1.15.
`picture.ts`: same angle for all, family colour as the paper behind: goblin `#e8d6a8`, slime `#bfe8ea`, stone `#d5d8e2`, gloom `#3a3266`, wing `#f6cdd8`.
`dust`/`dust2` per family: goblin `#9db06f #6f5b3c` · slime `#8fe6ee #d9fff4` · stone `#b6b2a6 #ffb648` · gloom `#6b55c4 #2a2450` · wing `#f0b2c6 #ffffff`.

---

## 6. Crowned ones

Same rule and numbers as the fine specimens. What one sees, on all:
1. The gold crown, one and a half times as large as today, floating a hand's breadth **above** the head and turning slowly (still in calm mode).
2. Gold ring on the ground (as today). For flyers the gold ring is inside the rose one.
3. A gold edge along the ink line.
4. Its own sound when it comes: two soft bells, once.

And one thing each that is its own, view only unless section 4 says otherwise: beetle two spoons · ant two banners · earwig two sacks · larva a barrel with gilt hoops · weevil two ladles · mold antlers · knight the castle gate (90°) · sapper two kegs · balloon a pennant and four aboard · slimes a crown swallowed, seen in the core · pillbug crystals along the back · woodworm a lantern · stag gold in the cracks · silverfish three tails · shade a lantern it does not want · moth four wings · bats one large leader · hornet a lance · wyvern scars and a golden collar.

---

## 7. Sound

Each family has a voice, so that one can hear what is coming without looking. Recipes go in `src/audio/dsp/sfx.ts`, sets in `src/audio/effects.ts`. `LINT/SHELL/WINGS` become `VOICE: Record<EnemyId, KinId>`, with flyers picked by `ENEMIES[id].alt > 0`.

| new sound | what it is (recipe) | length |
|---|---|---|
| `die_yelp` | goblin: a short falling "ey" . Saw 420→210 Hz through two formants 700/1400 that slide to 500/1000, noise burst at the end | .22 |
| `die_blop` | slime: sine 180→90 with a bubble up to 620 at the end, two small drops | .25 |
| `die_crumble` | stone: brown noise, lowpass 900→300, five clicks scattered | .5 |
| `die_wisp` | gloom: air, bandpass 1800→500, one thin glass tone 1240 that dies | .4 |
| `die_flap` | wings: three flutters of noise at 18 Hz, falling | .35 |
| `hit_door` | knight's door: knock on thick wood 160 Hz + iron tick 2100 | .12 |
| `hit_scale` | wyvern: dull metal 480 + 733 | .09 |
| `fuse` | powder: thin noise 5 kHz with small crackles, loop | loop |
| `bang` | 55 Hz drop + noise + wooden splinters | .7 |
| `damp` | hiss that gives up, 3 kHz→400 | .5 |
| `bat_flock` | 20 small peeps 3.2 to 5 kHz at random, lowpass 6 kHz, under −14 dB | loop |
| `balloon_burner` | soft roar with lowpass 500, rising and falling .6 Hz, creak of rope every 2 s | loop |
| `rope` | a whirr down 900→300 | .4 |
| `wyvern_cry` | two saws 620/655 bent up and down, rough | .8 |
| `shade_in`, `shade_out` | the same breath, forwards and backwards, 500 to 1400 | .35 |
| `boss_dragon` | deep breath in, then a cry that cracks like a dry log: 90 Hz growl, bent 300→420, crackle | 2.4 |
| `dragon_land` | 42 Hz blow, stones, wing leather | .9 |
| `dragon_breath` | white wind, bandpass 700→2600 over 2.2 s, glass splinters on top | 2.2 |
| `dragon_pant` | heavy breaths at 1.6 Hz with a small ember crackle | loop |
| `horn_air` | section 12 | 1.3 |

Changes: `boss_mouse` lower and wider (a belch in the middle), `boss_hawkmoth` = an owl at half speed, two notes, `boss_centipede` = stone dragged over stone with a hiss, `boss_spider` stays. `DEATH`: goblins `die_yelp` at rates 1.25 sapper · 1.1 beetle ant · 1.2 earwig · 1.0 larva · .85 weevil · .7 mold · .8 knight; slimes `die_blop` 1.0 / 1.5 / 1.25; stone `die_crumble` 1.2 / 1.1 / .7; gloom `die_wisp` 1.2 / 1.5 / .8; bats `die_flap` 1.5, hornet 1.0, wyvern .65 + `die_heavy`; balloon `damp` 1.3.

LIMIT: `die_yelp .05 s, 4` · `hit_door .07, 2` · `hit_scale .07, 2` · `bang .1, 3` · one `bat_flock` and one `balloon_burner` loop at a time, at the nearest; `fuse` at most 2.
Steps: goblins get `loop_march` when six or more `ant` are out (boots in step, 2 Hz, follows their speed). `loop_legs` is for spiders only.
Music: dragon needs a theme in `audio/scores/bosses.ts`, `BossId` gets `'dragon'`. Ash and cold at first: low strings in D minor, 92 bpm, a horn that tries a melody and breaks off; from phase 2 the melody is whole. Same length and layers as the other four.

---

## 8. At the gate

`EYES` (shape 0 round, 1 slanted, 3 beads), what one sees in the dark before they come:

| id | shape | size | colour | | id | shape | size | colour |
|---|---|---|---|---|---|---|---|---|
| silverfish | 1 | .44 | `#8ef7c9` | | hornet | 3 | .60 | `#ffcf3a` |
| beetle | 0 | .52 | `#ffb52e` | | stag | 1 | .80 | `#ffb648` |
| dustbunny | 0 | .62 | `#9ff3ff` | | spiderling | 3 | .40 | `#8ef7c9` |
| dustling | 0 | .42 | `#9ff3ff` | | spider | 3 | 1.15 | `#8ef7c9` |
| moth | 0 | .60 | `#ff9fc0` | | centipede | 1 | 1.10 | `#ffb648` |
| pillbug | 0 | .46 | `#ffb648` | | mouse | 0 | 1.25 | `#ff6a3a` |
| ant | 1 | .46 | `#ffd24a` | | hawkmoth | 0 | 1.30 | `#ffd76a` |
| earwig | 1 | .44 | `#ffe98a` | | bats | 3 | .34 | `#ff9fc0` |
| larva | 0 | .40 | `#ffb52e` | | balloon | 0 | .50 | `#ffb52e` |
| woodworm | 0 | .30 | `#ffdc8a` | | wyvern | 1 | .80 | `#ff7d9c` |
| weevil | 0 | .54 | `#ff9a4a` | | knight | 1 | .40 | `#ffb52e` |
| mold | 1 | .60 | `#9dff9a` | | shade | 0 | .66 | `#d5fff0` |
| | | | | | sapper | 0 | .56 | `#ffe38a` |
| | | | | | dragon | 1 | 1.40 | `#ffffff` |

How the new ones come out (`gates-emerge.ts`, all within `insideTime` as it is):
- **bats**: nothing walks out. The dark boils for .6 s, then all at once in a spiral.
- **balloon**: comes up from behind and **above** the gate, folded, fills with air over 1.2 s. In an opening lower than 2 u it is drawn at scale .55 and grows to 1 over the first 3 u.
- **wyvern**: claws round the frame first, then the neck, looks left and right, throws itself out.
- **knight**: the door comes out. Then the feet.
- **shade**: the eyes come out. The body follows.
- **sapper**: a spark in the dark, footsteps that get faster.
- **dragon**: grey light in the gate for 2.5 s, cold mist runs out along the ground, then the head, then everything.

Gates in the sky (`world.md` 4) need the same opening measures as today: `w`, `h` and `y` in `def.airPaths[].gate`. `wyvern`, `balloon` and `dragon` are wider than some of them (1.3 u at the smallest): the squeeze in `gates-emerge.ts` already handles that, they come out narrow and spring to full size outside.

---

## 9. Waves and rosters

### 9.1 What was wrong, measured
I ran today's composer over 24 seeds per island. **On five of the twelve islands most runs never have a wave of wings at all** (none in 21 of 24 runs at the cove, aurora 16, oasis 16, temple 15, workshop 15), and on six more it is missing in every third run. Flyers come as a handful inside something else, and that is half of why they are overlooked. So the composer gets a promise, and the rosters get more wings.

Share of a run's monsters that fly, by cost, before the promise below (today → new): cove 8 → 9 · mill 12 → about 9 · stave 12 → 21 · aurora 18 → 16 · garden 26 → 32 · temple 13 → about 18 · oasis 9 → 13 · raincity 13 → 20 · forge 15 → 24 · aquarium 10 → 18 · clouds 19 → 40 · workshop 11 → 23. (Measured with these rosters before the last small changes to mill, stave and temple.) I expect the promise to add 3 to 6 points. Target: 12 % on the first two, 18 to 28 % later, 40 % in the clouds, where everything flies.

### 9.2 Rosters (paste into `src/content/rosters.ts`)
`waveCount`, `startGold`, `threat` and `infestation` unchanged. `tune` starts at today's value and **must be refitted** when sections 3 and 4 are in: `node tools/balance.mjs --fit --write` (expect the islands with balloons and wyverns to land 3 to 8 % lower).

```ts
cove:     intro: I(['beetle',1,1],['silverfish',2,1],['dustbunny',3,.7],['moth',4,.6],['ant',6,.6],['larva',7,.5],['pillbug',8,.5]),
          miniboss: { enemy: 'stag', wave: 5 }, boss: { enemy: 'spider' }
mill:     intro: I(['beetle',1,.9],['ant',2,.9],['silverfish',3,.5],['pillbug',4,.6],['dustbunny',5,.6],['sapper',7,.6],['bats',8,.6]),
          visit: { enemy: 'moth', wave: 4, count: 2 }, most: { bats: 10 },
          miniboss: { enemy: 'hornet', wave: 6, count: 2 }, boss: { enemy: 'mouse' }
stave:    intro: I(['beetle',1,.9],['silverfish',2,.6],['woodworm',3,.7],['knight',4,.6],['moth',5,.7],['mold',7,.5],['bats',8,.4]),
          miniboss: { enemy: 'spider', wave: 6 }, boss: { enemy: 'centipede' }
aurora:   intro: I(['silverfish',1,.8],['beetle',1,.8],['shade',3,.7],['moth',4,.7],['earwig',5,.6],['hornet',7,.5],['larva',8,.5]),
          miniboss: { enemy: 'stag', wave: 6, count: 2 }, boss: { enemy: 'hawkmoth' }
garden:   intro: I(['moth',1,1],['beetle',1,.7],['dustbunny',3,.8],['earwig',4,.6],['mold',5,.5],['bats',7,.6],['wyvern',8,.35]),
          miniboss: { enemy: 'hornet', wave: 6, count: 4 }, boss: { enemy: 'spider', count: 2 }
temple:   intro: I(['ant',1,1],['bats',2,.6],['weevil',3,.7],['shade',4,.6],['pillbug',5,.5],['hornet',7,.6],['knight',8,.5]),
          miniboss: { enemy: 'knight', wave: 6, count: 4 }, boss: { enemy: 'centipede', count: 2 }
oasis:    intro: I(['ant',1,1],['pillbug',2,.7],['woodworm',3,.8],['balloon',4,.55],['earwig',5,.5],['sapper',7,.6],['stag',8,.35]),
          miniboss: { enemy: 'balloon', wave: 6, count: 3 }, boss: { enemy: 'mouse', with: [{ enemy: 'stag', count: 2 }] }
raincity: intro: I(['silverfish',1,1],['beetle',1,.6],['bats',2,.6],['weevil',3,.6],['mold',4,.5],['shade',5,.6],['moth',7,.6],['knight',8,.5]),
          miniboss: { enemy: 'hawkmoth', wave: 6 }, boss: { enemy: 'mouse', with: [{ enemy: 'spider', count: 1 }] }
forge:    intro: I(['beetle',1,1],['pillbug',2,.9],['sapper',3,.6],['weevil',4,.6],['bats',5,.6],['hornet',7,.5],['stag',8,.45]),
          miniboss: { enemy: 'stag', wave: 6, count: 2, with: [{ enemy: 'hornet', count: 3 }] }, boss: { enemy: 'dragon', with: [{ enemy: 'stag', count: 2 }] }
aquarium: intro: I(['dustbunny',1,.8],['silverfish',1,.8],['larva',2,.7],['woodworm',3,.7],['moth',4,.7],['pillbug',5,.5],['mold',7,.5],['balloon',8,.5]),
          miniboss: { enemy: 'centipede', wave: 6 }, boss: { enemy: 'spider', count: 2, with: [{ enemy: 'centipede', count: 1 }] }
clouds:   intro: I(['ant',1,.8],['moth',1,1],['bats',2,.7],['dustbunny',3,.7],['balloon',4,.5],['silverfish',5,.6],['hornet',7,.45],['wyvern',8,.35],['shade',9,.5]),
          miniboss: { enemy: 'wyvern', wave: 6, count: 3 }, boss: { enemy: 'hawkmoth', with: [{ enemy: 'dragon', count: 1 }] }
workshop: intro: I(['beetle',1,.7],['silverfish',1,.7],['ant',2,.6],['bats',3,.6],['pillbug',3,.5],['knight',4,.5],['moth',4,.5],['sapper',5,.5],['dustbunny',5,.5],
                   ['larva',6,.4],['earwig',6,.5],['weevil',8,.45],['shade',8,.5],['hornet',9,.45],['mold',9,.4],['balloon',10,.45],['woodworm',10,.4],['wyvern',11,.3],['stag',11,.3]),
          miniboss: { enemy: 'mouse', wave: 7 }, boss: { enemy: 'dragon', with: [{ enemy: 'spider', count: 1 }, { enemy: 'mouse', count: 1 }] }
```

Who is new where, in the order the campaign is played. After the first island there are **at most three kinds the player has never seen**, never two in the same wave, and at most two of them from the seven new:

| island | never seen before | who leads | the idea of the evening |
|---|---|---|---|
| cove | beetle silverfish dustbunny moth ant larva pillbug, stag, spider | the Spider Queen | goblins first. They are the face of the game |
| mill | hornet as half-time (w6), sapper (w7), bats (w8) | the Troll King | he eats walls, they blow them up |
| stave | woodworm (w3), knight (w4), mold (w7) | the Lindworm | forest: what comes from below, and what hides behind a door |
| aurora | shade (w3), earwig (w5) | the Night Owl | dark and cold; stand close, and you see them |
| garden | wyvern (w8) | two Spider Queens | wings from the first wave |
| temple | weevil (w3) | two Lindworms | a shield wall at half-time |
| oasis | balloon (w4) | the Troll King and two golems | three balloons at half-time |
| raincity | none | the Troll King and the Spider Queen, the Night Owl at half-time | rooftops: everything climbs or flies |
| forge | dragon (boss) | **the Ash Dragon** and two golems | she smells the furnace |
| aquarium | none | two queens and the Lindworm | slimes, in their own element |
| clouds | none | the Night Owl and the Ash Dragon | everything flies |
| workshop | none | the Ash Dragon, the Spider Queen and the Troll King | all of them |

**Two new fields on a roster**, both only on the mill for now. `visit: { enemy, wave, count }`: so many of a kind the player already knows, as one group at .6 of that wave's span, outside the budget and the composer's choices, never in `gates`' debut sign. It is there so that wings are seen once more, small, before they matter. `most: Partial<Record<EnemyId, number>>`: never more of that kind in one wave on this island; what is over goes to the other kinds of the wave. Beside these, every roster gets `suits: TowerId[]` (`towers.md` 3.2).

Debut rules (kept, with two additions):
1. A kind's first wave is theme `debut`: it opens the wave, .3 of the budget, and comes again past the middle.
2. At most two debuts in one wave, and never two flyers, and never `knight` with `shade`.
3. New: a flyer's debut wave has **no other flyers** in the escort (a `visit` is never put in one), so that the lesson is one lesson.
4. New: cost ≥ 8 at debut: one, not a pair (`wyvern` is 8).

### 9.3 Composer changes (`src/sim/waves.ts`)
1. **The promise.** Let F be the first wave with a flyer in the roster. Free waves = F + 1 … last − 1 that are neither debut nor half-time. One of the free waves is **always** theme `air`: number `hash(seed:sky) % min(3, free.length)` counted from the **last** free wave backwards. If there are six or more free waves, one more, the first free one. The weight of `air` for the other waves goes from 1.2 to .6. Pure function of roster and seed, so host, guest and preview agree.
2. `air` beats: smallest count is `bats` 6, `balloon` and `wyvern` 1, others 2. Spacing: `bats` .16, `moth` .5, `hornet` .9, `balloon` 2.6, `wyvern` 3.
3. **Bats**: at most 24 in a group and 48 in a wave (crowd limit 150). What is over makes each bat tougher instead: `group.hp = wanted / allowed`, at most 2.5.
4. Flyers never come out earlier than **2.5 s** into a wave, so that the horn has time also when a wave is called early: `g.at = max(g.at, 2.5)` for air groups, after the speed correction.
5. `armour` theme and its weight count only those on the ground (`wyvern` has the tag because of its scales).
6. Two new themes:

| theme | when | size | weight | what comes |
|---|---|---|---|---|
| `wall` | the roster has `knight` | 1.0 | 1.2 | .34 knights at 0, three abreast (lanes −1, 0, 1, every .25), once more .2 at .55 of the span · .2 `mold` or `weevil` if the roster has one, 2.5 s behind them · the rest ordinary, in cover |
| `drop` | the roster has `balloon` | .95 | 1.1 | .4 balloons in two beats (0 and .5 of the span, 2.6 s apart) · .25 `sapper` or `ant` on the road, timed to be half-way when the goblins land (at + 4 s) · the rest ordinary |

7. New tags used: none. `lane` on `WaveGroup` (optional number) for the wall. `WaveTheme` gets `'wall' | 'drop'`.

Theme names. Shown small on the wave card over the kinds, for debut waves the monster's name instead. Needs `GameState.nextTheme: WaveTheme` (written where `nextWave` is written).

| theme | EN | NO |
|---|---|---|
| mixed | On the march | På marsj |
| rush | In a hurry | Det haster |
| column | In step | I takt |
| armour | Stone and iron | Stein og jern |
| air | From the air | Fra lufta |
| hunt | Hunters | Jegere |
| siege | After the towers | Ute etter tårnene |
| wall | The shield wall | Skjoldmuren |
| drop | Landing party | Landgang |
| debut | New: {name} | Ny: {name} |
| miniboss | Half-time: {name} | Halvveis: {name} |
| boss | {name} | {name} |

### 9.4 The line of each wave
`S.waves` today speaks of a museum. New lines, same keys:

| key | EN | NO |
|---|---|---|
| 1 | Somebody down there has smelled the fire. | Noen der nede har luktet ilden. |
| 2 | They have told the others. | De har sagt det til de andre. |
| 3 | The others have brought spoons. | De andre har tatt med skjeer. |
| 4 | This is no longer a coincidence. | Dette er ikke lenger tilfeldig. |
| 5 | Word has got around under the clouds. | Ryktet går under skyene. |
| 6 | Somebody has made them a map. | Noen har tegnet kart til dem. |
| 7 | They sing on the way now. Not well. | Nå synger de på veien. Ikke pent. |
| 8 | It must be very quiet down there by now. | Det må være svært stille der nede nå. |
| 9 | This would be a good time to have built more. | Nå hadde det vært fint å ha bygget mer. |
| 10 | The lights are going out all along the road. | Lysene slukner langs hele veien. |
| nearly | One more after this. Probably. | Én til etter denne. Antakelig. |
| more 1 | They have started to take turns. | De har begynt å gå skift. |
| more 2 | Nobody is counting any more. Except us. | Ingen teller lenger. Bortsett fra oss. |
| more 3 | The night is long. So is the queue. | Natta er lang. Det er køen også. |
| more 4 | Still here. So are they. | Fortsatt her. Det er de også. |
| more 5 | Even the moon has gone to bed. | Selv månen har gått og lagt seg. |
| more 6 | They ask if there is any soup left. | De spør om det er mer suppe. |

---

## 10. Night Horde

Same bodies, same names. Numbers for the old nineteen unchanged. `PESTS`, `minds` in `src/swarm/sim/foes.ts`, bosses in `src/swarm/sim/bosses.ts`. Foe type has 6 bits on the wire: 26 fits.

### 10.1 Stats of the new ones
```ts
bats:    P(4, 3.5, .3, .35, 5, 1, 'flock', .35, habit, { alt: 1.5 })
balloon: P(90, 1.5, 1, 4, 8, 8, 'drop', 4, habit, { alt: 2.4, cc: .8 })
wyvern:  P(120, 2.9, .9, 5, 14, 11, 'swoop', 6, habit, { armour: 3, alt: 2, cc: .6 })
knight:  P(46, 1.7, .65, 3.4, 9, 4, 'guard', 2.6, habit, { armour: 1 })
shade:   P(16, 3.2, .45, .7, 10, 2, 'veil', 1.5, habit)
sapper:  P(12, 3, .45, .8, 14, 2, 'fuse', 1.6, habit)
dragon:  P(1750, 2.4, 1.7, 45, 20, 60, 'boss', 1, habit, { cc: .3, armour: 2, alt: 2.2 })
```
`RUSHES` gets `wyvern: [14, .95]`. `Mind` gets `flock drop swoop guard veil fuse`.

### 10.2 Minds
| mind | steps |
|---|---|
| flock | Heading = toward the figure turned by `sin(now · 1.6 + id % 5) · .5`. Nearer than 1.2 u it does not turn: it flies straight on for 1.1 s, then comes round in a wide curve. So a flock sweeps over the picture and back. Bats do not push each other. Touch as others |
| drop | Flies to 6 u from the figure and hangs there. Every 7 s, if `mayAim(.9)`: `act 'summon' .9`, `tell` circle r 1.4 right below. Then 4 goblins (`beetle`, xp .5) stand up in the circle and whoever stands in it takes `dmg`. Three loads, then it flies off and is gone. Shot down: `tell` circle r 2 where it will hit, .5 s, blast `dmg` · 1.3, and 3 goblins if it had a load left |
| swoop | Circles at 7 u (`orbit`). Cool-down 5 to 7 s: `windup` .8, `tell` lane r .85, length 13. `rush` 14 u/s for .95 s at alt .6. Then it **sits on the ground for 1.6 s**: alt 0, armour 0, dust. Then up |
| guard | Walks at the figure. Turns at most **1.6 rad/s**. Hits whose direction lies within 70° of where it faces count .3 (same rule as in section 4; in the Horde `origin` is the figure or the shot's own start). Run round it. Shots stop at the door. Stunned or frozen: the door is down |
| veil | Out of sight unless a figure is within **5 u**, or it was hit in the last .8 s, or it burns. Hidden ones are not chosen by weapons but are hit by everything that is spread. Hidden: 3.9 u/s. Seen: 3.2. What one sees hidden: the eyes and the prints. The clients work it out themselves from distance and hits: no wire |
| fuse | Runs. At 1.7 u (or after 9 s): stands, `windup` .75 with `tell` circle r 2.1, then blast `dmg` on figures and `30 · toughness(min) · .6` on other foes, and is gone (no xp). **Felled first**: .25 s later a bang r 2.1 that hurts only foes, `24 · toughness(min) · .6`, credit to the weapon that felled it. Frozen: none. At most 5 bangs a step |

`AIMS.most` counts wyvern, sapper and balloon like the others. `lastWords` gets balloon and sapper.

Habit texts (bestiary, Horde page), all twenty-six:

| id | EN | NO |
|---|---|---|
| silverfish | Comes at a run, in curves. One of them is nothing. It is never one of them. | Kommer løpende, i svinger. Én av dem er ingenting. Det er aldri én av dem. |
| beetle | Walks straight at the light. Has no other ideas. | Går rett mot lyset. Har ingen andre ideer. |
| dustbunny | Comes apart into three. Best done at a distance. | Deler seg i tre. Gjøres best på avstand. |
| dustling | A third of a slime, in twice the hurry. | En tredel av en slimklump, med dobbelt så dårlig tid. |
| moth | Flies over walls and water, never quite straight. Is not good at landing. | Flyr over murer og vann, aldri helt rett. Er ikke god til å lande. |
| pillbug | Curls up, then rolls in a straight line. Curled, it hardly feels a thing. Step aside, and hit it when it opens. | Krøller seg sammen og ruller rett fram. Sammenkrøllet merker den nesten ingenting. Gå til side, og slå når den åpner seg. |
| ant | Keeps in step with the one beside it. A row of spears is a wall. Look for the gap. | Går i takt med den ved siden av. En rekke spyd er en vegg. Se etter åpningen. |
| earwig | Walks around you at a polite distance, then comes from the side you are not looking at. | Går rundt deg på høflig avstand og kommer så fra den siden du ikke ser på. |
| larva | The barrel takes the first blows. Without it, it runs. | Tønna tar de første slagene. Uten den løper den. |
| woodworm | Goes under and comes up where you stand. The ground says so beforehand. Move. | Går under jorda og kommer opp der du står. Bakken sier fra på forhånd. Flytt deg. |
| weevil | Keeps its distance and throws tar. It stops to take aim, and that is your chance. | Holder avstand og kaster tjære. Den stopper for å sikte, og det er sjansen din. |
| mold | Slow. Mends whatever walks beside it, and leaves a cloud where it falls. Take it first, but not up close. | Treg. Lapper sammen det som går ved siden av, og legger igjen en sky der den faller. Ta den først, men ikke på nært hold. |
| hornet | Hangs in the air, picks a line and flies it. The line is drawn on the ground for you. | Henger i lufta, velger en linje og flyr den. Linja er tegnet på bakken for deg. |
| stag | Lowers its horns, waits a moment, and storms. Whatever stands behind you gets it instead. | Senker hornene, venter et øyeblikk og stormer. Det som står bak deg, får støyten i stedet. |
| spiderling | Stops, crouches, jumps. Some of them leave a web behind to keep you company. | Stopper, huker seg ned, hopper. Noen av dem legger igjen et spinn så du ikke skal være alene. |
| spider | Webs in a fan, then a leap to where you are. Stay out of the threads, and move when her shadow does. | Spinn i vifte, så et sprang dit du er. Hold deg unna trådene, og flytt deg når skyggen hennes gjør det. |
| centipede | Runs in long lines and throws its tail around. Curls up when it has had enough, and that is when it sheds its plates. | Løper i lange linjer og slenger halen rundt seg. Krøller seg sammen når den har fått nok, og da mister den platene. |
| mouse | Jumps, and the ground jumps with him. Then he eats something and feels better. Interrupt the meal. | Hopper, og bakken hopper med. Så spiser han litt og blir bedre. Forstyrr måltidet. |
| hawkmoth | Dives along a line, beats up dust, and puts out every light but yours for a while. | Stuper langs en linje, virvler opp støv og slukker alle lys unntatt ditt en stund. |
| bats | Sweep over you and come back. Do not chase them. They will be here in a moment. | Feier over deg og kommer tilbake. Ikke løp etter. De er her igjen straks. |
| balloon | Hangs just out of the way and lets goblins down. Three loads. Shoot it, then step aside. | Henger litt unna og slipper ned gobliner. Tre lass. Skyt den, og gå til side. |
| wyvern | Circles, then swoops in a straight line. Afterwards it has to sit down for a moment. | Kretser og stuper så i rett linje. Etterpå må den sette seg litt. |
| knight | Always has the door toward you. It turns slowly. You do not. | Har alltid døra mot deg. Den snur seg sakte. Det gjør ikke du. |
| shade | You see it only in your own light. Before that, two eyes and cold footprints. | Du ser den bare i ditt eget lys. Før det: to øyne og kalde fotspor. |
| sapper | Runs at you with a lit keg. Fell it while it is still among its friends. | Løper mot deg med en tent kagge. Fell den mens den ennå er blant venner. |
| dragon | Breathes in a fan, lands hard, and calls her bats. When she lands, she needs a breath. Use it. | Blåser i vifte, lander hardt og roper på flaggermusene. Når hun har landet, må hun hente pusten. Bruk det. |

### 10.3 The Ash Dragon at night
Three moves, as the others. `MOVES.dragon = ['breath', 'land', 'flock']`, `HELP.dragon = 'hornet'`, roar ring `bats` 12.

- **breath**: stands. Five lanes from her mouth, angles −.56 −.28 0 .28 .56, r .9, length 11. All five are told at once, .95 s, and then go off **one after the other** from left to right, .18 s apart, `heavy · .85`. One sees the order: the lanes light up in that order. An ash patch (`dust`, r 1.6, 5 s) at the end of every second lane. Rage 1: back again right to left, .5 s later. Rage 2: seven lanes.
- **land**: `jump()` with r 3.8, warn 1.0, alt up to 5. When she has landed she **pants for 1.8 s**: does nothing, armour 0. Rage 1 and up: twelve `sting` shots of ash outward, 6 u/s. Great one: lands twice.
- **flock**: `summon` .9, then bats in a line of `14 + 6 · rage` from one side of the picture, in a straight row with **one gap of 3 u**, 5 u/s for 4 s, then they are ordinary bats.

Where: `cinders` third, `attic` third.

### 10.4 The casts
New minute strings. What is not named stays as it is today.

```
meadow  5 'spiderling:3 bats:2.5 beetle:2 larva:1'       7 'pillbug:1.4 sapper:1 beetle:3 silverfish:2'
        8 'weevil:0.8 knight:0.9 beetle:3 ant:3'         9 'hornet:0.9 bats:3 larva:2 beetle:3'
       10 'ant:4 knight:1 earwig:1.4 moth:2'            12 'mold:0.5 balloon:0.35 ant:4 beetle:3 larva:2'
       13 'woodworm:1.4 stag:0.3 silverfish:4 bats:3 beetle:3'   14 'beetle:4 knight:1.2 sapper:1.3 wyvern:0.3 ant:4'
pines   3 'woodworm:0.8 ant:3 beetle:2 bats:2'           5 'moth:2 bats:3 beetle:3 ant:2'
        7 'mold:0.5 ant:5 shade:1.2 beetle:2'            9 'bats:4 hornet:0.7 shade:1.2 beetle:3'
       11 'stag:0.4 ant:5 shade:1.5 weevil:0.8'         13 'woodworm:2 stag:0.4 bats:4 shade:1.5 ant:3'
       14 'spiderling:5 knight:1.4 mold:0.6 wyvern:0.35'
fells   3 'larva:2 dustbunny:2 bats:2.5'                 5 'hornet:0.7 dustbunny:3 beetle:2 bats:2'
        8 'hornet:1 moth:2.4 knight:1.2 larva:1.5'       9 'pillbug:2.2 silverfish:5 balloon:0.3'
       12 'wyvern:0.45 pillbug:2 dustbunny:3'           14 'larva:3 wyvern:0.5 earwig:2 dustbunny:3'
dunes   4 'weevil:0.8 ant:4 sapper:1'                    7 'weevil:1.2 pillbug:1.4 ant:4 balloon:0.25'
        8 'hornet:1 earwig:2 ant:4 sapper:1.2'          11 'knight:1.6 earwig:2.4 silverfish:4'
       12 'balloon:0.6 woodworm:2 ant:4'                14 'earwig:3 woodworm:2 wyvern:0.45 ant:4'
cinders 3 'hornet:0.5 beetle:4 sapper:0.9'               5 'bats:4 pillbug:1.6 beetle:3'
        7 'hornet:1.4 sapper:1.5 dustling:4'             9 'mold:0.7 knight:1.5 beetle:4'
       11 'pillbug:3 sapper:1.6 beetle:4'               12 'stag:0.8 wyvern:0.5 dustbunny:3'
       14 'stag:0.9 pillbug:3 balloon:0.5 beetle:4'
attic   2 'silverfish:4 larva:1.6 bats:2'                3 'spiderling:4 shade:1 moth:1'
        5 'bats:4 dustbunny:3 earwig:1'                  7 'mold:0.8 dustbunny:3 shade:2'
        9 'hornet:1.4 bats:5 spiderling:3'              11 'stag:0.6 shade:2.4 silverfish:5'
       12 'wyvern:0.5 spiderling:5 knight:1.4'          13 'mold:1 stag:0.6 bats:5 larva:3'
       14 'dustbunny:4 woodworm:2.4 wyvern:0.6 sapper:1.4'
```
Bosses: `cinders: ['spider','mouse','dragon']`, `attic: ['mouse','spider','dragon']`, others as now.
Cloud (event): meadow pines fells attic `bats` instead of `moth`, 1.6 times as many at .7 of the spacing. dunes `silverfish`, cinders `hornet` as now.
Shapes: `shield` with leader `pillbug` becomes leader `knight` in meadow 8, dunes 7.5 and cinders 6. meadow 11 `wedge stag beetle` stays. New: fells `[13, 'wedge', 'wyvern', 'bats']`, attic `[9, 'circle', 'shade', 'shade']`.
Fine lists: last third gets `knight` in meadow, `wyvern` in fells and cinders, `shade` in pines and attic.

Expected effect: nights within ±3 points of today's win rate. If the Horde grows too hard, take `sapper` weights down first, `shade` second.

Event and night texts that name what is gone (the same lines stand in `horde.md` 13; that file wins):

| where | EN | NO |
|---|---|---|
| hunt, hint | Three crowned ones. For once it is they who hunt. | Tre kronede. For en gangs skyld er det de som jakter. |
| cloud, hint | They have seen your light. Look up. | De har sett lyset ditt. Se opp. |
| night 3, description | Crowned ones turn up half as often again. So do their chests. | Kronede dukker opp halvannen gang så ofte. Det gjør kistene også. |

### 10.5 Drawing many
`SMALL` gets `bats balloon wyvern knight shade sapper`. `WALK` (len, dur, n must be whole multiples of the model's own periods): bats .43 s (three beats) n 12 · balloon 4 s n 16 · wyvern 1.36 s (three beats) n 18 · knight stride .7 n 12 · shade 1.6 s n 12 · sapper stride 1.0 n 12. Extra clips: wyvern `wind`, `charge`, `sit`; balloon `cast`; sapper `wind`. `LOOKS`: beetle 3, ant 2, dustbunny 3, others 1. Bats are baked at 300 triangles; 120 bats cost what 50 goblins do.
`FLIES` in `swarm/fake.ts`: from `PESTS[id].alt > 0`, no list.

---

## 11. Advice (`src/content/advise.ts`)

Frame: `{name} did {part} % of the damage to the Hearth. {why}` / `{name} sto for {part} % av skaden på Stjerneilden. {why}`. `{name}` = plural, bosses from `BIG`.

`Trouble` gets two more: `front` (walk round it) and `hidden` (light it up).
```ts
TROUBLE = { silverfish:'crowd', beetle:'crowd', dustbunny:'crowd', dustling:'crowd', ant:'crowd', earwig:'crowd', spiderling:'crowd', sapper:'crowd',
  moth:'air', bats:'air', hornet:'air', balloon:'air', wyvern:'air', hawkmoth:'air', pillbug:'shell', larva:'shell', stag:'shell', woodworm:'under', weevil:'jam',
  mold:'big', spider:'big', centipede:'big', mouse:'big', dragon:'big', knight:'front', shade:'hidden' };
```

`HOW`, used only if `OWN` has nothing (future kinds):

| trouble | EN | NO |
|---|---|---|
| air | They never set foot on the road. | De er aldri innom veien. |
| shell | Small hits bounce off a shell. | Små treff preller av på et skall. |
| crowd | One shot at a time is slow work. | Ett skudd om gangen tar sin tid. |
| under | They are only there half the time. | De er bare til stede halve tiden. |
| jam | They stop the towers first. | De stanser tårnene først. |
| big | Pinpricks do not impress it. | Nålestikk gjør ikke inntrykk. |
| front | From the front there is only a door. | Forfra er det bare ei dør. |
| hidden | The towers never saw them. | Tårnene så dem aldri. |

`OWN`, one sentence each. It says what to *do*, and it is true of the rules in section 4:

| id | EN | NO |
|---|---|---|
| silverfish | Fast and many: slow them down, or hit them all at once. | Raske og mange: brems dem, eller ta alle på én gang. |
| beetle | There is nothing wrong with them except the number. | Det er ikke noe galt med dem, bortsett fra antallet. |
| dustbunny | Each one is three more. Have something behind the first tower. | Hver av dem er tre til. Ha noe bak det første tårnet. |
| dustling | The small ones got past what stopped the large. | De små slapp forbi det som stanset de store. |
| moth | They fly over everything you have built on the road. | De flyr over alt du har bygget på veien. |
| pillbug | A wall stops them in the middle of a roll. | En mur stopper dem midt i rullingen. |
| ant | They come in one line. Aim along it. | De kommer på én rekke. Sikt langs den. |
| earwig | Quick, and after the purse as well. | Kjappe, og ute etter pungen også. |
| larva | Break the barrel early, while there is road left. | Knus tønna tidlig, mens det er vei igjen. |
| woodworm | Walls do not stop them. Hit them where they come up. | Murer stopper dem ikke. Slå til der de kommer opp. |
| weevil | Stand beside a tower with tar on it, and it comes loose. | Stå ved et tårn med tjære på, så løsner det. |
| mold | It mends everyone around it. Take it first. | Den lapper sammen alle rundt seg. Ta den først. |
| hornet | It goes for the dearest tower. Be there first. | Den går for det dyreste tårnet. Kom den i forkjøpet. |
| stag | Small hits do nothing. Save something heavy. | Små treff hjelper ikke. Spar noe tungt. |
| spiderling | They never stop coming while she stands. | De slutter ikke å komme så lenge hun står. |
| bats | One arrow for each is too few arrows. Use something that bursts. | Én pil til hver er for få piler. Bruk noe som sprenger. |
| balloon | Shoot it down before it lets them out, and they land half beaten. | Skyt den ned før den slipper dem ut, så lander de halvt slått. |
| wyvern | It comes down to eat soldiers. That is when it is soft. | Den kommer ned for å spise soldater. Da er den myk. |
| knight | Walk round it, or build where the road turns its back to you. | Gå rundt den, eller bygg der veien snur ryggen til. |
| shade | Walk beside it, and every tower can see it. | Gå ved siden av den, så ser alle tårnene den. |
| sapper | Wait until it is among the others, and then shoot. | Vent til den er midt blant de andre, og skyt så. |
| spider | Stay near the towers she spins in. | Hold deg nær tårnene hun spinner inn. |
| centipede | It runs faster toward the end. Save something for that. | Den løper fortere mot slutten. Spar noe til da. |
| mouse | Put a wall in the middle of his run. | Sett en mur midt i løpet hans. |
| hawkmoth | Strike when she dives, just after the storm of feathers. | Slå til når hun stuper, rett etter fjærstormen. |
| dragon | Strike after she has breathed. Then she sits quite still. | Slå til etter at hun har blåst. Da sitter hun helt stille. |

`BIG`: spider `The Spider Queen / Edderkoppdronninga` · centipede `The Lindworm / Lindormen` · mouse `The Troll King / Trollkongen` · hawkmoth `The Night Owl / Nattugla` · dragon `The Ash Dragon / Askedragen`.

`BOSS_TIP`, two waves ahead:

| id | EN | NO |
|---|---|---|
| spider | Ties up two towers at a time; stand by one and it is loose in a couple of seconds. Have something for all her children. | Spinner inn to tårn om gangen; stå ved et, så er det løst på et par sekunder. Ha noe klart til alle ungene. |
| centipede | Runs faster the more it hurts. Save something that holds it back, or hits hard, for the end. | Løper fortere jo mer det gjør vondt. Spar noe som bremser eller slår hardt, til slutten. |
| mouse | No armour, so every small shot counts. A wall in the middle of his run knocks him silly. | Ikke noe panser, så hvert lille skudd teller. En mur midt i løpet slår ham ør. |
| hawkmoth | Never walks, and dives only now and then. Have towers that reach the air. | Går aldri, og stuper bare nå og da. Ha tårn som når opp i lufta. |
| dragon | Flies half the time and sits on the road the other half. When she has breathed, she needs a moment. That moment is yours. Fire bites. | Flyr halve tiden og sitter på veien den andre halvparten. Når hun har blåst, trenger hun et øyeblikk. Det øyeblikket er ditt. Ild biter. |

`ANSWER`, best first. Half sentences after `{t}: `. Only towers in the player's hand or armoury are named (as today), so every list ends with one that everybody has.

| trouble | tower | EN | NO |
|---|---|---|---|
| air | falcon | wings are all it hunts. | vinger er det eneste den jakter på. |
| | mortar | one burst takes the whole flock. | ett smell tar hele flokken. |
| | wind | brings them down to where the others can reach. | tar dem ned dit de andre rekker. |
| | pixie | the lights find them by themselves. | lysene finner dem av seg selv. |
| | leyden | lightning does not ask who has feet. | lynet spør ikke hvem som har bein. |
| | lavender | smoke rises, and wings mind it. | røyk stiger, og vinger tåler den dårlig. |
| | roost | send one with wings after the others. | send en med vinger etter de andre. |
| | globe | cold wings are slow wings. | kalde vinger er trege vinger. |
| | lens | the beam follows them all the way. | strålen følger dem hele veien. |
| | watch | arrows reach what flies. | piler når det som flyr. |
| shell | titan | a fist does not ask about armour. | en neve spør ikke om panser. |
| | lavender | smoke goes straight through a shell. | røyk går rett gjennom et skall. |
| | lens | burns through anything that stays long enough. | brenner gjennom alt som blir lenge nok. |
| | hex | a toad has no armour. | en padde har ikke panser. |
| | thimble | one heavy stone beats ten light arrows. | én tung stein slår ti lette piler. |
| crowd | brazier | the whole row walks through the same fire. | hele rekka går gjennom den samme ilden. |
| | orrery | whoever passes is hit, and everybody passes. | den som går forbi, blir truffet, og alle går forbi. |
| | runes | the road does the work. | veien gjør jobben. |
| | leyden | the spark jumps from one to the next. | gnisten hopper fra den ene til den neste. |
| | toybox | somebody has to hold them back. | noen må holde dem igjen. |
| | globe | slow monsters stand under fire for longer. | trege monstre står lenger under ild. |
| | thimble | one stone can hit many. | én stein kan treffe mange. |
| under | toybox | the soldiers wait where they come up. | soldatene venter der de kommer opp. |
| | titan | the blow goes down into the ground as well. | slaget går ned i jorda også. |
| | globe | they come up slower, and later than they planned. | de kommer tregere opp, og senere enn de hadde tenkt. |
| | lavender | the smoke is still there when they come up. | røyken henger der ennå når de kommer opp. |
| | thimble | a stone is on its way down when they come up. | en stein er på vei ned når de kommer opp. |
| jam | lens | finishes them before they have aimed. | gjør dem ferdig før de har siktet. |
| | toybox | soldiers hold them where the others can reach. | soldatene holder dem der de andre rekker til. |
| | moonwell | what stands near it comes loose sooner. | det som står i nærheten, løsner fortere. |
| | thimble | reaches them where they stand and throw. | når dem der de står og kaster. |
| big | titan | makes an impression. | gjør inntrykk. |
| | hex | the curse goes to the largest first. | forbannelsen går til den største først. |
| | lens | the longer the beam holds, the hotter it gets. | jo lenger strålen holder, jo varmere blir den. |
| | roost | a dragon does not get tired of large things. | en drage går ikke lei av store ting. |
| | globe | gives everything else more time. | gir alt det andre bedre tid. |
| | musicbox | everybody nearby works faster. | alle i nærheten jobber fortere. |
| | thimble | a stone in the head is noticed by anyone. | en stein i hodet merker alle. |
| front | lavender | smoke goes round a door. | røyk går rundt ei dør. |
| | portal | sends them back, and then you see their backs. | sender dem tilbake, og da ser du ryggen. |
| | titan | the ground has no front. | bakken har ingen forside. |
| | runes | nobody holds a door under their feet. | ingen holder ei dør under føttene. |
| | pins | thorns bite from below. | torner biter nedenfra. |
| | thimble | a stone that lands behind the door does not knock. | en stein som lander bak døra, banker ikke på. |
| hidden | lens | light makes them visible. | lys gjør dem synlige. |
| | souls | no one hides from a lantern. | ingen gjemmer seg for ei lykt. |
| | brazier | fire hits whoever is there, seen or not. | ild treffer den som er der, sett eller ikke. |
| | titan | shakes the ground under all of them. | rister bakken under alle sammen. |
| | globe | the cold finds them in the dark. | kulda finner dem i mørket. |
| | thimble | a stone that hits the crowd hits them as well. | en stein som treffer flokken, treffer dem også. |

If `towers.md` changes what a tower does, its line goes with it. `moonwell` and `portal` are true only if their rules there say so.

`FIGURE` (alone, another Warden worth a try):

| trouble | from | to | EN | NO |
|---|---|---|---|---|
| air | saga, tora, naal | ylva | Ylva jumps at what flies, and brings it down with her. | Ylva hopper på det som flyr, og tar det med seg ned. |
| air | rune, flint | tinn | Tinn can pull wings down to the ground. A thought for next time. | Tinn kan dra vinger ned på bakken. En tanke til neste gang. |
| shell | linnea, flint, naal, saga | rune | Ink runs in under armour. Rune has plenty. | Blekk renner inn under panser. Rune har nok av det. |
| crowd | linnea | saga | Saga sweeps a whole crowd at a time. A thought for next time. | Saga feier en hel flokk om gangen. En tanke til neste gang. |
| front | linnea, tinn, flint | ravn | Ravn starts behind them. Doors do not help. | Ravn begynner bak dem. Da hjelper det ikke med dør. |

Only Wardens the player has opened are suggested. If none is open: the line is skipped.

Habit lines that name monsters or things that are gone:

| where | EN | NO |
|---|---|---|
| stolen ≥ 60 | {n} coins left with a thief. Stop it on the way out, and they are yours again. | {n} mynter forsvant med en tyv. Ta den på vei ut, så er de dine igjen. |
| few freed | Stand beside a tower that is stuck, and it comes loose much sooner. | Stå ved siden av et tårn som sitter fast, så løsner det mye fortere. |
| none | Build where the road bends. A tower there sees the same monsters twice. | Bygg der veien svinger. Et tårn der ser de samme monstrene to ganger. |
| new: no air tower in the run and flyers did > 10 % | Nothing you built could reach the air. One tower is enough to begin with. | Ingenting du bygget, nådde opp i lufta. Ett tårn holder til å begynne med. |
| new: ≥ 4 knights got through and every std tower is before the bend | The Shield-Bearers never showed you their backs. Build further along. | Skjoldbærerne viste deg aldri ryggen. Bygg lenger framme. |
| new: a wave card's weak element was never built | The goblins fear {e}, and nobody brought any. | Goblinene er redde for {e}, og ingen hadde med noe. |

The last one is filled by family: `{fam} fear {e}, and nobody brought any.` / `{fam} er redd for {e}, og ingen hadde med noe.` with fam = `The goblins / Goblinene` (`er redde`), `The stone folk / Steinfolket` (`er redd`), `The gloom / Mørket` (`er redd`), `The wings / Vingene` (`er redde`), `The slimes / Slimet` (`er redd`): five finished strings, not grammar in code.

---

## 12. You always know when something comes flying

The rule: **three warnings, each at its own time, each in its own form, none of them colour alone.**

| when | what | asks of you |
|---|---|---|
| the whole building phase | the card says it, the sky shows the way | build something |
| 5 s before the first | a horn and an arrow; the first times a banner as well | look there |
| while they fly | shadow, ring and line under each, an arrow if you look elsewhere | aim |

**How much, and when.** A warning that is given forty times is furniture. So there are two sizes:

| size | when | what |
|---|---|---|
| **full** | the first two waves of a run that bring wings · the first wave of a run with a flying kind that has not flown in it yet · a boss in the air | everything in this section |
| **plain** | all other waves | the horn, once in the wave · the arrow, with a small wing unfolding from it for 1.2 s in place of the banner · the ribbon in its quiet form (12.4) · the card, rings and lines as always |

`skyNews` decides it (`SkyRoute.full: boolean`, from a small memory on this screen: which flying kinds have come, and how many waves with wings). Somebody who joins in the middle starts with full.

### 12.1 The look of "air"
One set of signs for everything that has to do with the air, everywhere (wave card, ribbon, arrow, tower menu, range rings, bestiary, build badges):
- **Colour** `--air: #ff5f9e` (rose), dark `--air-2: #9c2358`, paper `--air-3: #ffe3ee`. Not gold (crowned, thieves), not red (danger), not any player's colour, not an element's.
- **Shape**: the **wing**, a new icon `wing` in `ui/icons`: one raised wing with three feathers, drawn as a single silhouette with ink edge. Its opposite is `ground`: a line with a foot on it. Both 24 × 24, readable at 14 px.
- **Pattern**: double chevron `︽`, pointing the way they fly. On the ribbon, in the band of the card, on the edge arrow.

Words: `From the air` / `Fra lufta`. `Air` / `Luft`. `Ground` / `Bakke`. `Air and ground` / `Luft og bakke`.

### 12.2 One small brain for it: `src/game/skynews.ts`
Pure and shared by view, HUD and audio. Called once a frame; does work 10 times a second. Everything comes from what the clients already have:

```ts
export interface SkyRoute { k: number /* air route */; gate: number /* roads + k */; kinds: { enemy: EnemyId; n: number }[]; n: number; boss: boolean;
  eta: number /* seconds of play until the next one is in the light, real time; -1 = none */; out: number /* of this route, alive in the light */; lead: number /* id of the one nearest the Hearth, 0 = none */;
  state: 'none' | 'coming' | 'soon' | 'here'; full: boolean /* the large warning or the plain one */ }
export function skyNews(s: GameState, roads: number, routes: number): SkyRoute[];
export function airCover(s: GameState): { towers: number; heroes: boolean; ok: boolean };
```
- In the building phase: `kinds`, `n` from `s.nextWave` (flyers, `path % routes`); `eta` from `s.gates[roads + k].eta / max(1, s.speed)`; `state` `coming`, and `soon` from 10 s.
- In a wave: `kinds` is **remembered from the last building phase on this screen**. Somebody who joins in the middle knows `next` and `left` from the gate, which is enough for everything but the exact list. `n = left + out`.
- `here` while `out > 0`.
- **No new state is needed in `GameState` for any part of this section.** The only addition is `nextTheme` (section 9), and it is used for the title of the card.
- `cheat` and tests: `skyNews` is a pure function and gets its own test with five states.

### 12.3 The wave card (`ui/hud/wavebox.ts`, `NextBox`)
Order: theme title · **air row** · ground row · button.

The air row, only when flyers come:
- A band across the full width of the card, 44 px (36 on a phone), paper `--air-3`, with a 4 px edge at the top in `--air` and double chevrons faintly in the background. Slanted like the other plates.
- From the left: wing icon 20 px in a filled circle · the flyers, each with picture 30 px and number, dearest first, at most 3, then `+n` · to the right, per route, a **side mark**: an arrow 18 px in a circle, and the word.
- If one kind comes from two sides: one picture, two arrows.
- The ground row keeps what does not fly, at most 6, as today. Weak and tough under each (section 2).
- Key for redrawing gets path and side: `enemy + count + path` and the side word.

**Side.** Relative to how the camera is turned right now: angle from the middle of the island to the gate, minus the camera's yaw, in four quarters with 12° of reluctance to change. Updated twice a second. The arrow points exactly (steps of 15°), the word is one of:

| quarter | EN | NO |
|---|---|---|
| left | from the left | fra venstre |
| right | from the right | fra høyre |
| far | from the far side | fra den andre siden |
| near | from this side | fra denne siden |

Screen reader and tooltip: `From the air, {side}: {n} {kinds}` / `Fra lufta, {side}: {n} {kinds}`.

Tap or click on the band: the camera glances at that gate for 1.6 s (`CameraRig.glance(x, z, dur)` exists). Never by itself, and never while an ability is being aimed.

If nobody can reach the air (12.8) the band gets one more line, 12 px, with the warning mark, as long as it is true: `Nothing reaches them yet` / `Ingenting når dem ennå`.

On the strip over the waves (`WaveBox`), waves that will have flyers get a small wing under their segment for the next wave only. We do not know further ahead, and do not pretend to.

### 12.4 The ribbon in the sky: `src/view/skyways.ts`
One system, added in `gameview.ts` beside the gates.

Shape: for each air route the sim's own line (`Path` over `def.airPaths[k]`), from the gate's mouth to 2.5 u from the Hearth, a sample every .5 u. Height: the highest of ground and water within ±2 u, + 2.3 u, smoothed over 5 samples; the first 4 u slide from the gate's own height. Width 1.2 u, lying flat, tilted 20° toward the camera's default side, tapered over the last 3 u at both ends. About 130 quads a route.

Drawing: one material, one draw per route and one more for what is behind things, so at most 6 draws (workshop). `transparent`, `depthWrite false`, layer FX, `userData.ink = 0`, `noFit`, compiled in `warm()`. In the shader: two thin lines in `--air-2` along the edges (.07 u), between them rose at low strength, and chevrons every 2.4 u, white with an ink edge, sliding toward the Hearth. Second pass with `depthFunc Greater`: the same at .22 of the strength, only chevrons, so that the way can be followed behind a church.

| state | strength | chevrons | width | when |
|---|---|---|---|---|
| coming | .38 | 1.2 u/s | 1.2 | the first 6 s of the building phase. Grows out of the gate over .9 s, from the gate toward the Hearth |
| quiet | only the chevrons, .18 | .6 u/s | 1.2 | the rest of the building phase. Back to .38 at once while the pointer, the finger or the focus is on the air band of the card, or while a tower that reaches the air is held up in the ring |
| soon | .38 → .75 | 1.2 → 4 u/s | 1.5 | last 10 s before the first one |
| here | .75 for 4 s, then .20 | 2.5 u/s | 1.2 | from when the first is in the light, while any of the route is alive or still to come |
| none | fades in .6 s | | | |

- During a draft of blessings the ribbon stays (it is in the world, not in the HUD).
- Boss on the route: width 2.2, a second pair of edge lines, and chevrons with a crown point.
- In the building phase a small plate hangs at the gate's mouth (`Signs` in `view/gates.ts`, as for the roads today): wing, number. Same plate for roads with the foot sign, so that they can be told apart.
- Where the ribbon passes the Hearth it ends in a small ring at the Hearth's height, .5 u.
- Photo mode and the finished picture after a victory: off.

Calm mode (`reducedMotion`): no growth, no sliding, strength steps instead of fades; chevrons stand still and point the way. Fewer flashes: unaffected, nothing here flashes.
Setting `Flight paths / Flyveier`: `Always`, `When building`, `Off` (`Alltid`, `Når du bygger`, `Av`), default `Always`. `Off` takes away only the ribbon.

### 12.5 The horn
`horn_air` is not the horn of the waves. That one is low and wide. This is a **goat horn**: three notes upwards, thin and clear, as if somebody on a roof had seen them first.

Recipe: 440, 587, 880 Hz; .16 s, .16 s, .62 s with 15 ms of silence between; a saw and a square (70/30) through lowpass 2400 (q 1.2) that opens 600 Hz on each note; breath noise bandpass 1.8 kHz at −22 dB; the last note bends 12 cents up and has a 5.5 Hz vibrato from .25 s; echo 190 ms, two taps. Gain .6, prio 3, panned 40 % toward the gate's side. `mix.duck(.72, 1.4)`. Then from the gate itself `loop_wings`, .9 s in.
For a flock of bats the last note is answered by `bat_flock`; for a boss the horn is played twice, the second time a fourth lower, and the boss's own sound follows as today.

When: the first time `min(eta)` over the routes falls to **5 s** (real time) or less, and nothing has flown, and no horn has sounded, for 14 s. **One** horn a wave. A bell rung early: the composer guarantees 2.5 s in the wave (section 9.3), the horn then sounds at once. If the wave has flyers only from half-way, it sounds then, not at the start. That is the point of it.
Everybody in a team hears it at their own screen. Nothing is sent.

### 12.6 The banner
Only with the full warning (top of section 12). With the plain one the arrow of 12.7 does it alone, and unfolds a small wing.
Own element `.skybanner` under the wave strip, **not** in the queue of titles: a title card or the boss card would push it out.
- 300 × 46 px (phone: full width minus 24, 40 high), slanted, `--air` with ink edge, a wing at each end, white text. From the top: in .22 s, stands 3.0 s, out .25 s.
- Text, one line: `From the air` / `Fra lufta`, then pictures and numbers, then the side arrow and side word.
- Two routes at the same time: one banner, two sides. A second route inside 3 s: the banner is filled again, not doubled.
- During a draft it is above the cards, at the top edge (`.hud.drafting` must not hide it).
- Boss in the air: the boss card comes as today; the banner is skipped, the horn is not.
- `aria-live="polite"`: the full sentence from 12.3.
- Calm mode: no slide, fades in .2 s.

### 12.7 The arrow at the edge
`EdgeMarks` in `ui/hud/notes.ts`, new keys `sky:{k}`, one for each route, at most three.
- Shown from the horn until the one it points to has been on the screen for **.5 s**. It comes back if the group leaves the picture for more than .8 s.
- Points to: the gate's mouth while nobody is out; then the one nearest the Hearth of those off screen (`lead`).
- Look: a **wing in a shield** 38 px with a point toward the target, in `--air` with double chevron, the number underneath. Before they are out: seconds left instead (`4`, `3`, `2`, `1`), in the same place. Nearer the Hearth than 15 u: grows to 46 px and gets a thick ink ring; not a blink.
- Takes the place of today's picture mark for air gates (`'g' + i` for i ≥ roads). Roads keep theirs.
- If the route's group is split between on and off the picture, it counts as on the picture when the one nearest the Hearth is.
- Crowned flyers and air bosses keep their own marks as well; then `sky:{k}` is hidden for that route, so that there are not two arrows to the same thing.
- Priority when the edge is full: boss, sky, jammed tower, mates, rest.

### 12.8 Nobody can hit the air
Checked when a building phase begins, and again at 10 s left, if `skyNews` has a route with `n > 0`:

`airCover`: `towers` = standing towers that reach the air (`reachesAir(t)`: `TOWERS[type].air`, or the branch's own, or the awakening's). `heroes` = a living Warden whose basic attack reaches flyers well (`HEROES[h].air`: everybody but Saga, who has to jump for it). **For Saga alone at Beacon Isle this slip therefore always comes, in the calm before wave 4**, and since a new player's hand is four towers it names the Ballista first: `ANSWER.air` is cut to what is in the hand, and the Ballista is cheapest.
Warn when `towers === 0` **and** the flyers of the next wave cost together ≥ 1.2 (that is one Ember Imp).

What happens, **once per building phase and at most three times in a run**:
1. A slip (`Slips.text`, 9 s, stays during a draft), with wing and warning mark, and the pictures of the two towers:

| case | EN | NO |
|---|---|---|
| title | Nothing here reaches the air | Ingen tårn her når opp i lufta |
| two towers to suggest, Warden reaches | {kinds} next, and you are alone about them. {a} or {b} would help. | Neste gang kommer {kinds}, og du er alene om dem. {a} eller {b} ville hjelpe. |
| two towers, Warden does not reach | {kinds} next. {a} or {b} can reach them. | Neste gang kommer {kinds}. {a} eller {b} når dem. |
| one tower | {kinds} next. {a} can reach them. | Neste gang kommer {kinds}. {a} når dem. |
| none in the hand, mates have one | {kinds} next. {name} has {a}. | Neste gang kommer {kinds}. {name} har {a}. |
| none in any hand | {kinds} next. You will have to do it yourselves. | Neste gang kommer {kinds}. Dem må dere ta selv. |
| alone, none in the hand | {kinds} next. These are yours. | Neste gang kommer {kinds}. De er dine. |

   `{kinds}`: plural of the dearest, lower case in Norwegian, `and`/`og` if there are two. `{a}`, `{b}`: the two best of `ANSWER.air` that the player has in the hand and can afford within 60 coins; if none can be afforded, the two cheapest.
2. In the build menu, towers that reach the air get the wing badge in full rose with a ring round it, the others get the foot badge in grey. The order stays the order of the hand (`towers.md` 3.1): a list that moves costs more than it helps. Until an air tower stands.
3. The line in the wave card (12.3).
4. Nothing on the ground, no pulsing plots, no stop of the clock. It is advice.
When an air tower is started the slip goes, and the card's line goes.
Team: every screen does this for itself from the same state. Suggestions come from the player's own hand.
With towers that reach but are weak (`towers > 0`, sum of their coins < 25 · cost of the flyers / 4): only the line in the card: `Little reaches them` / `Lite når dem`.

Every time, in the menus: the hoop and the tower plate show one of three badges with a word: wing `Air` / `Luft`, foot `Ground` / `Bakke`, both `Air and ground` / `Luft og bakke`. The range ring of a tower that reaches the air has small wings every 45°.

### 12.9 Under every flyer
In `view/enemies.ts` and `view/pests/overlay.ts`. For all with `ENEMIES[type].alt > 0`:
1. **Ring shadow.** Dark round shadow (not an oval after the body), radius `.62 · r + .12 · alt`, strength **full** instead of thinner with height as now, and round it a light ring .07 u wide in rose-white with an ink edge. On everything: grass, water, snow. In `Ground.add` the code `a = 2 + strength` (`a < 0` is gold, `a ≤ 1` is plain).
2. **Line.** From the middle of the shadow straight up to the belly: a card .05 u wide (boss .11), always turned to the camera, **dashed** (.28 on, .18 off), rose-white with an ink edge, .6 strength; the dashes stand still relative to the ground. New instanced mesh `Plumb` in `overlay.ts`: cap 160, one draw, 4 floats (x, z, y0, y1) + 1 (strength, sign = gold).
3. **Bats**: every bat has its shadow (without ring), every third (`id % 3 === 0`) has ring and line. A flock otherwise becomes a fence.
4. **Rim light**: flyers get a rose rim from below in the shader (`uAirRim`, .35). Nothing on the ground has it.
5. **Within reach of the ground** (`EF.LOW` on a kind that flies: stunned, frozen, diving, hauled down): the line is gone, the ring turns into a **broken** ring with four gaps, and a small foot sign stands over it for 1 s. It says: now everybody can hit it. Same sign for the dragon when she has landed.
6. **Aim**: when a flyer is what the aim assist has chosen, its ring is filled. (Whoever draws the aim asks for `skyRing(id)`.)
7. **Drops**: balloon about to let down: the landing circle on the road is `tell`, and a rope is drawn from basket to ground instead of the line.
At the Hearth, where flyers circle: line only if fewer than 8.

Cost: at most 48 bats and 20 others: 68 shadows, 36 lines. One more draw call. Under .1 ms.

Night Horde: ring shadow for all flyers, line for `hornet balloon wyvern hawkmoth dragon` only, `EF.LOW`'s broken ring for `wyvern` when it sits. The event `cloud` plays `horn_air`, shows its own banner as today with the wing mark, and a wide wing arrow on each side they come from. No ribbon: they have no route.

### 12.10 The first time
First flyer ever (`seen` key `hint:flyer`): after the horn a slip, 8 s: title `They fly` / `De flyr`, text `They take their own way, over walls and roads. The ring on the ground is right under them.` / `De tar sin egen vei, over murer og veier. Ringen på bakken er rett under dem.`
First time something is brought low: `Now everything can reach it.` / `Nå kan alt nå den.` Once in a lifetime each.
**Which slip may come when, for every slip in the game, stands in one table: `controls.md` 15.3.** This one is `flyer` there, "now everything can reach it" is `low`.

### 12.11 Text keys
`S.air`: `title` From the air / Fra lufta · `air` Air / Luft · `ground` Ground / Bakke · `both` Air and ground / Luft og bakke · `none` Nothing here reaches the air / Ingen tårn her når opp i lufta · `noneYet` Nothing reaches them yet / Ingenting når dem ennå · `little` Little reaches them / Lite når dem · `sides` (four) · `paths` Flight paths / Flyveier · `aria`. Today's unused `S.plot.air/ground/noAir/noGround` go.

### 12.12 How to see that it works
- Player test: five people, mill wave 8 with the sound **off**, and again with the picture turned grey: all five look toward the right side before the first bat is out.
- Automatic: for every island and 24 seeds: the time between horn and the first flyer in the light is 2.5 to 5.2 s; no wave with flyers without exactly one horn; no slip about air when an air tower stands.

---

## 13. Other words that name monsters

| key | EN | NO |
|---|---|---|
| `S.hud.elite` | Crowned | Kronet |
| `S.hud.firstSeen` | Never seen before | Aldri sett før |
| `S.hud.omen` | In two waves | Om to bølger |
| `S.hud.leftOne` / `left` | One left / {n} left | Én igjen / {n} igjen |
| `S.titles.miniboss` | Half-time | Halvveis |
| `S.titles.boss` | Last wave | Siste bølge |
| `S.titles.coming` | {name} has smelled the fire. | {name} har luktet ilden. |
| foe plate, knight with the door up | From the front: a quarter | Forfra: en firedel |
| foe plate, shade | The towers cannot see it | Tårnene ser den ikke |
| foe plate, dragon panting | Out of breath | Andpusten |
| reveal, floating word, once per shade | There. | Der. |
| damp powder, floating word | Damp | Fuktig |
| `S.jam.rime` | Iced over | Nediset |
| `S.jammed.rime` | {tower} is iced over | {tower} er nediset |

The bestiary (`drawer.ts`, `album.ts`): sorted by family in the order goblins, slimes, stone folk, gloom, wings, bosses last in each. A page: family in small type, name, trait as lead, label, numbers, wing or foot, weak and tough with their reason, then the Horde habit under its own small heading `At night` / `Om natta`. Not met yet: black shape of the body, `Not met yet` / `Ikke møtt ennå`, and nothing else, except that the family is shown.

Names and texts of the rules of the day: `growth.md` 12.2. What changes in them here: `openwindow` (`mods.moths`) takes the flyers of the island's own roster in turn, at the same cost as today's moths, and `bats` if the roster has none.

---

## 14. Bots (`src/sim/bot.ts`, `src/swarm/sim` bots)

The balance tools are only as honest as the bots. They need this, nothing more:

1. **Targets.** Use `spot()`: bots do not see hidden shades. Good bots walk to within 4 u of a shade's road place when 2 or more are hidden within 16 u of the Hearth's half of the road; middling bots do not.
2. **Knight.** When the best target has `EF.GUARD` and the bot stands in front of it: good bot moves to a point 3.5 u to the side and 1.5 u behind it along the road; middling bot shoots on at a quarter. Blade heroes always go round.
3. **Sapper.** Good bot does not choose a sapper as target until 2 other monsters are within 2.2 u of it or it is within 6 u of a wall or the Hearth. Middling: nearest first.
4. **Air.** Both kinds of bot read the wave card: if the next wave has flyers and `airCover().towers === 0`, the next purchase is the cheapest tower in the hand that reaches the air (good bot: always; middling: 70 %). From three flyer kinds in the roster on, the good bot wants a quarter of its coins in air towers.
5. **Wyvern, dragon low.** Abilities: wait up to 2 s for `EF.LOW` if the dragon's `tell` is out, then everything. Good bot only.
6. **Balloon.** Good bot prefers a balloon that has its crew (`phase 0`) over other flyers at the same distance.
7. **Weak.** Good bot's tower choice adds 12 % to a tower whose element matches the largest family of the roster, minus 12 % for tough.

Horde bots: treat `tell` as today (all new dangers use it); keep out of a panting dragon's front only while the next `tell` is out; circle a knight at 2.5 u instead of backing away.

---

## 15. Build list

### 15.1 Every place a new id must be added
Compiler finds: `ENEMIES`, `KIN` use, `FACT`, `EYES`, `PEST`, `ART`, `PEST_WASH`, `DEATH`, `PESTS`, `WALK`, `TROUBLE`. **The compiler does not find:** `ENEMY_IDS` (append), `size.ts`, `picture.ts` angles, `VOICE`, `advise.ts` `OWN/BOSS_TIP/BIG`, `view/enemies.ts` `BOSS/KIN/PHASES` (dragon `[.62, .3]`), `swarm/sim/bosses.ts` `MOVES/HELP/RAGE/ring()`, `swarm/fake.ts FLIES`, `SMALL`, `ui/screens/menu.ts:35`, `tools/menus.mjs:19`, `content/achievements.ts:28` (`pinall`: from 19 to `ENEMY_IDS.length`; who already has it keeps it), `audio/scores/types.ts` `BossId`, `net/schema.ts:42` `ACT` (append `pant`) and `:43` `JAM` (append `rime`), balance tools' tables, `sim.ts` cheat `zoo`.
Seen keys: new bodies are new to everybody: `enemy2:<id>`. Kill counts in the profile stay where they are.

### 15.2 New state and types
| where | what | type |
|---|---|---|
| `EnemyDef` | `kin` (in place of `latin`), `weak`, `tough` | `KinId`, `ElementId`, `ElementId \| ''` |
| `EnemyAct` | `pant` | |
| `JamKind` | `rime` | |
| `EF` | `HIDDEN 1<<22`, `LOW 1<<23`, `GUARD 1<<24` | flags travel as a whole number (`net/schema.ts:66`), the highest in round four is `TOAD 1<<27` (`HUNTED 1<<25`, `BLINDED 1<<26` are heroes.md's), limit 1<<29; a test proves it |
| `SimEvent` | `bang {x,z,r,by,ok}`; `hit.g?: 1` (blocked); `tell.road?: number, s?: number` (a strip that follows the road) | |
| `GameState` | `nextTheme` | `WaveTheme` |
| `WaveGroup` | `lane?`; `hp` is there | number |
| `Mob` (host only) | `plan: {s, road, rs, x, z} \| null`, `veilT`, `lowT`, `guardT` | |
| `World` (host only) | `origin {x,z,on}`, `muted`, `spot()` | |
| Horde | minds `flock drop swoop guard veil fuse`; `RUSHES.wyvern`; moves `breath land flock`; no new shot, area or act kinds | |
| settings | `flightPaths: 'always' \| 'build' \| 'off'` | saved with the other settings |

Protocol: version number up by one (new enum entries). No new packets, no more bytes for an ordinary monster.

### 15.3 Order of work
1. Table, words, families, `weak/tough` (sections 1 to 3, 11, 13). Old bodies still on: the game runs, every test green.
2. `skynews.ts`, card, banner, arrow, horn, ring and line (12). Works with moths and hornets before a single new monster exists. **This is the part the player asked for by name: do it early.**
3. Ribbon.
4. `origin/muted/spot`, then knight, bats, sapper, shade, wyvern, balloon, in that order. Each with its test.
5. Composer and rosters. Refit `tune`.
6. Dragon.
7. Bodies: goblin skeleton first (eight kinds at once), slimes, stone, gloom, wings, then the five bosses.
8. Horde: stats, minds, casts, dragon. Crowd clips.
9. Sound.
10. Bots before every balance run, `tools/balance.mjs --traffic`, `--fit --write`.

### 15.4 Tests to change or add
Change: `pests.test.ts` (budgets; two curl tests stay as they are; `seen.size` follows), `sim-pests.test.ts` "walks the road, reaches the Lamp": **sapper** is gone after its bang (assert `leaked` and Hearth loss instead), **dragon** and **balloon** start at s 44 of an air route and must not land or unload there (less than 12 u left, past .75), "every heavy blow is announced" and "bosses go for towers" get `dragon`; `sim-advise.test.ts` all 26 at every step; `swarm-core`, `net-swarm-codec` lists; `audio.test.ts` new names.
Add: door (front .25, from behind 1, blast behind 1, stunned 1, smoke 1, pierce stops) · veil (hidden from `spot`, hit by `blast`, seen at 4 u, seen by both clients alike) · bang (neighbours hurt, walls not when felled first, damp by frost, chain of five ends) · balloon (three on the road, hurt and stunned when shot early, on every one of the 25 routes) · wyvern (prey only soldiers and walls; armour halves; a ground tower can hit it) · dragon (three landings on each island with a roster that has her; never with < 12 u left; at most 2 towers rimed; ground-only board does ≥ 45 % of an air board) · promise (every roster, 200 seeds: at least one `air` wave; flyers never before 2.5 s) · `skyNews` (five states, joiner in mid-wave) · bats ≤ 48 a wave, crowd ≤ 150.

### 15.5 Budgets
Sim: bats are the only kind that comes in numbers, and they skip queueing. `origin` is three assignments. `veil` every third step, 12 distance tests. Dragon's search: up to 150 points, once every 11 s. Worst case wanted: 150 monsters, 24 towers, 4 Wardens under 3 ms a step on the reference machine, as today.
View: +1 draw call (lines), +2 per air route (ribbon), one mesh per kind as today. Textures: none.
Loading: seven more bodies to sculpt at start, about 15 ms each at play quality, in the loading screen's own step.

### 15.6 What I expect it to do to the balance
| change | win rate, good player on Proper |
|---|---|
| weak and tough | +2 |
| more in the air | −6, back to −2 once the cheap air tower exists |
| knight, shade | −3 |
| sapper | +1 |
| flyers that are seen in time | +3 for people, 0 for bots |
| after refitting `tune` | 0 by definition |

Watch the first three islands with a fresh save and no stardust: cove has only Ember Imps (wave 4, about 9 % of everything, plus one promised wave, number 9), mill two Ember Imps in wave 4, two hornets at half-time, and bats from wave 8, at most ten at a time. A player with nothing but a Ballista and a Frost Spire must manage both: the middling bot with the four first towers and two blessings wins the mill in at least 55 % on Proper, or `tune` goes down there alone.
