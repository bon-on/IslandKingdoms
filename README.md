# Island Kingdoms

A cozy low-poly island builder for the browser. Grow a tiny hex island into a
continent-spanning empire: build farms, woodcutters and quarries, raise your
castle from Village to Empire, and advance from the Stone Age through the
Bronze and Iron Ages as new land rises from the sea.

Vanilla JavaScript and [three.js](https://threejs.org/) (bundled as
`three.min.js`, MIT, see `THREE-LICENSE.txt`). All art is procedural and all
sound is synthesized with the Web Audio API, so there are no asset files.

## Progression

The castle is the one ladder of progress: tap it to upgrade. Each rank adds
land, housing, +10% output and a higher building level cap, and opens the next
age. Raising an **Empire** wins the game; you can keep ruling afterwards.

| Rank    | Needs                                   | Opens |
| ------- | --------------------------------------- | ----- |
| Village | start                                   | farm, woodcutter, quarry, cottage · buildings up to Lv 2 |
| Town    | 7 villagers, timber, stone, gold        | **Bronze Age**: mine (rock → ore), foundry (2 ore + 1 timber → bronze), market, school · a kingdom trait |
| City    | 14 villagers, bronze                    | harbor and trading voyages, temple, barracks and spearmen · raids begin |
| Capital | 22 villagers, a lit lighthouse (after 3 voyages) | **Iron Age**: bloomery (2 ore + 2 timber → iron), watchtower, swordsmen |
| Kingdom | 32 villagers, iron                      | outer islands, trade pacts, conquest |
| Empire  | 45 villagers, more iron                 | victory |

Royal decrees in the top-left box walk through these steps one at a time and
pay a reward for each. A bot that plays sensibly (`test/progress.cjs`) reaches
Town in about 11 minutes, City 26, Capital 40, Kingdom 58 and Empire 74 at 1×.

- **Building work** takes time: 12 seconds for a woodcutter up to two minutes
  for the lighthouse, longer for each upgrade level, and 45 seconds to four
  minutes for a castle rank. A new building does nothing until it is finished
  and can be cancelled for half its materials; an upgraded one keeps working at
  its old level.
- **Game speed**: 2× opens at Town, 4× at City (150 gold), 8× at Capital
  (400 gold). Speeds bought in older saves stay unlocked.

- **Kingdom trait** (chosen once as a Town, from the castle panel): farms +35%,
  industry +30%, voyages 30% faster, army power +25%, or costs −15%.
- **Placement**: a farm beside two farms makes 25% more, a mine lifts a
  neighbouring foundry or bloomery by 20%, a harbor lifts a neighbouring market
  by 25%. Choosing a building previews the change on the hovered tile.
- **Civic buildings**: your best school cuts upgrade and castle costs by 8% per
  level (up to 40%); temples add +5 happiness per level (up to 25, not while
  people starve); watchtowers add +3 defence per level, never more than your
  army's own power.
- Upgrades show on the map: each level adds to the building (a wing, a tower,
  a crane...), changes its plinth (grey, white, amber, gold) and adds a gold gem
  to its pole. Level 5 has a golden roof.
- Rock is scarce: once every ridge is in use, a quarry's panel offers to turn
  it into a mine.
- A workshop short of its inputs (a foundry without ore) says so in its panel
  and on the Council's Jobs tab.

## War

Once you are a City, kingdoms without a pact and with relations under 20 raid
you every five minutes (the first comes seven minutes after City). Your
defence is army power plus 3 per castle rank, plus watchtowers up to your
army's power. A lost raid takes a fifth of your stores, a villager and part of
the army. Envoys (12 gold, +25 relations) calm a kingdom; at 20 it stops
raiding. As a Kingdom you can attack a kingdom whose power you can beat: it then
pays tribute.

## Trade

With a harbor, the Trade button opens three tabs:

- **Voyages**: cargo runs; the third brings home the lighthouse plans.
- **Market**: buy and sell lots at each kingdom's prices. Prices drift with the
  seasons, each sale lowers that price for a while, and partners (5%) and
  vassals (10%) give better rates.
- **Contracts**: one kingdom at a time asks for goods within three minutes for
  gold and +10 relations.

## Achievements

Council → Achievements lists 17 milestones (15 in Peace, which has no raids) beside the decrees (build 25 and 60
buildings, repel raids, fulfil contracts, settle every island, reach Empire,
...). Each grants a small lasting perk, kept even if the count later drops:
about +18% output, −12% upgrade and castle costs (school discount plus perks never exceed half),
+25 defence (never more than your army's power) and +15 happiness in all.

## New games and difficulty

New game options on the title screen choose Peace (no disasters or raids),
Normal or Hard (raids 40% stronger). Merchants bring a gift
three times, at 2, 4 and 6 minutes, to help a new village along. New islands
have at least three rock tiles, three forests and twelve meadows.

Saves from earlier versions load: Steel and Gunpowder Age buildings become a
mine, bloomery or foundry on the same tile, knights and musketeers become
swordsmen, and retired options (policies, wonders, roads, queues, scenarios)
are dropped. A save that cannot be read is copied to the localStorage key
`islandkingdoms.save.v1.backup` before a new island replaces it.

## Run locally

Any static file server works:

```sh
python3 -m http.server 8000
# open http://localhost:8000
```

## Controls

| Action              | Mouse / touch                   | Keyboard  |
| ------------------- | ------------------------------- | --------- |
| Pick a building     | Tap a dock button               | `1`–`7`; Mine `M`, Foundry `F`, Bloomery `B`, School `S`, Temple `T`, Barracks `A`, Tower `W` |
| Trade               | Dock button                     | `8`       |
| Build               | Tap a highlighted tile          |           |
| Build repeatedly    | Shift-click                     |           |
| Inspect / upgrade   | Tap a building                  |           |
| Castle and council  | Tap the castle                  |           |
| Council             | Council button (shows alerts)   | `C`       |
| Pan / zoom          | Drag / pinch or wheel, `+` `−`  | `+` / `-` |
| Pause, cancel       | Ⅱ button                        | `Space`, `Esc` |
| Game speed          | 1× 2× 4× 8× buttons (opened by castle ranks) |  |

The game pauses on its own while the window is in the background.

## Languages

English and Korean. The game follows the browser's language until the player
picks one from the ☰ menu (🌐 button). Text is written in English in the
code; `i18n.js` holds the Korean phrases and translates the page as it renders,
so saves and game logic never depend on the language.

## Tests

```sh
node test/sim-test.cjs
node test/realms.cjs
node test/campaign.cjs
node test/construction.cjs  # building work takes time
node test/startup.cjs    # save backup and keyboard shortcuts
node test/strollers.cjs  # idle villagers keep to the lanes
node test/models.cjs     # every upgrade level looks different
node test/progress.cjs   # whole games to Empire, with pacing
node test/i18n.cjs       # Korean for simulation messages and fixed UI text
```

The simulation (`sim.js`, `realms.js`, `campaign.js`) is DOM-free and shared
by the browser and the Node tests.

## GamePix build

```sh
./package.sh   # writes build/island-kingdoms-gamepix.zip
```

The script injects the GamePix SDK into `index.html`. The game handles the
SDK's `pause`/`resume`/`soundOff`/`soundOn` events and calls
`lifecycle.loaded()` and `lifecycle.gameStart()`.

## Files

| File          | Purpose                                                   |
| ------------- | --------------------------------------------------------- |
| `i18n.js`     | English/Korean phrases and the page translator            |
| `sim.js`      | Core island simulation: buildings, castle ranks, ages, achievements |
| `realms.js`   | Jobs, freight, disasters, diplomacy, war, trade, outer islands |
| `campaign.js` | Kingdom trait, difficulty, merchant gifts, job assignment, placement bonuses |
| `strategy.js` | New-game setup, trait choice, crisis window, placement preview |
| `game.js`     | UI, decrees, input, save/load, portal integration         |
| `audio.js`    | Synthesized sound effects and generative music            |
| `diorama.js`  | three.js scene: island, effects, camera                   |
| `models.js`   | Procedural low-poly building models                       |
| `workers.js`  | Instanced villager figures and freight carts              |
| `world.js`    | 2D canvas fallback renderer for devices without WebGL     |
| `art.js`      | 2D illustrations used by the dock and fallback renderer   |

## License

MIT, see `LICENSE`. three.js is MIT too, see `THREE-LICENSE.txt`.
