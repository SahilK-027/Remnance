# HUD

`UI/Hud/Hud.ts` owns seven screen regions. Every HUD element lives in one of them and never sets its own screen position.

| Region    | Place                         | Holds                                                                   |
| --------- | ----------------------------- | ----------------------------------------------------------------------- |
| `status`  | top left                      | hearts, objective, companion state, trial timer, row ladder, wind score |
| `map`     | top right                     | wind gauge, maze map, path map, region reminder badge                   |
| `race`    | Top centre, above the notices | Hurdle trial timer and count                                            |
| `notice`  | top centre                    | item-get card, banners, region card                                     |
| `actions` | bottom centre                 | prompts, lessons, dialogue, maze map chip                               |
| `gear`    | bottom left                   | gear menu, wind trial key hint                                          |
| `tools`   | bottom right                  | tool and arrow slots, left of the minimap                               |

Side regions are capped at `unit(44)` wide and the centre regions fill only the space between them, so regions never touch at any window size. Bottom regions grow upward.

## Stacks

Each region is a `HudStack`. An element calls `stack.add(element)` once, then `stack.setVisible(element, visible)`. The stack decides when it moves:

1. Leaving elements fade out in place (`HUD_MOTION.exit`).
2. They leave the layout and the rest slide into the gap (`reflow`), measured first and last, animated by transform.
3. Arriving elements take their space the same way, then fade and rise in (`enter`).

Changes that arrive mid-move wait for the current one and run next, so two elements are never drawn in the same space. Only `transform` and `opacity` animate. With reduced motion on, every step is instant.

Element order inside a region is the order they are added.

## Status

Top left, in order: `Hearts`, `Objective`, `KiroRest`, then the shrine trial pieces (see Shrine trials).

- `Hearts` draws six red hearts filled by quarters and the golden one after them, an empty gold socket while it is spent. The golden heart holds `PLAYER.health.goldMax` (6) hearts of damage and takes damage before the red ones, so a full one is a whole extra life. It is marked in sixths, and each loss cuts the lost slice off with a short fall-and-fade so the player sees it drain, not vanish. The row shakes when hearts drop, flashes the fill when they rise, and beats the first heart at one heart or less. Hovering the golden heart opens a tip beside the row (`GOLD_HEART_TIP`): what it holds while full, how to fill it while empty. It is the only HUD part that takes the pointer.
- `Objective` shows what to do now and a needle toward it. `Systems/Objective/ObjectiveTracker` builds the view every `OBJECTIVE.tick` from the unlock state: seek the frontier shrine while it is sealed (the plate line within `sealedNear`), find its remnants while keys are missing (needle on the nearest key, count beside the title, arc filled by the count, see SHRINE_KEYS.md), enter it once all keys are found, or free roam once every shrine is awake, without a needle. The needle angle is the target in the camera's ground frame. The reason line gives the distance and a compass word. While travelling to a shrine it hides. Inside a hall it shows the trial instead (see Shrine trials).
- `KiroRest` shows while Kiro is worn out: a draining ring and the time left.

## Minimap

`UI/Minimap/Minimap.ts` sits outside the regions in the bottom right corner, and the `tools` region sits to its left. Its sizes are the HUD's pixel sizes at 1536 x 864, scaled by `unit()`. A brass-rimmed disc shows `MINIMAP.viewRadius` metres around Inyo, with compass letters and notches outside the rim, Inyo's arrow and view cone, a boat blip and a paw for a downed wolf waiting to be tamed.

- Terrain comes from 25 baked tiles (`textures/map/map_tile_<column>_<row>.webp`, 640 px, lossless, 5 x 5 over ±641 m). Column 0 is the +X edge and row 0 the -Z edge. They load as `image` assets, decoded off the main thread to an `ImageBitmap`.
- A 640 px patch canvas covers `patchSize` metres around Inyo. It copies tile pixels 1:1 with `drawImage`, at most four tiles. Once Inyo drifts `rebake` metres from the patch centre, the tiles for the new patch load, it is painted, and tiles it no longer needs are released. The tiles under the spawn load alongside the shader warm-up, so the map is complete before the reveal.
- The canvas moves by one CSS transform (pan, zoom, `scaleY(-1)`, and turn in rotating mode), written at `tickRate` Hz and only when it changes. The heading eases toward the camera's at `turnRate`.
- Rotating mode turns the terrain, compass and notches with the camera; the arrow and cone point up. North-up mode keeps the map still and turns the arrow and cone. The Interface page of the System menu switches it live.
- Fog of war covers regions that are still locked. Its swirl ink is baked like the terrain, as `map_fog_<column>_<row>.webp` (RGBA, open ocean past 470 m left clear, inland water inked; the four all-clear corner tiles are not shipped). `map_regions.bin` holds the 512 x 512 region-id grid and the map's border segments, traced from that same grid so the lines sit on the fog edge. On a patch move or an unlock, a 640 px alpha mask is written from the open regions: each pixel blends the open flags of its four grid points and smoothsteps the blend, skipping the blend inside a region. The fog tiles are drawn, the mask cuts them with one `destination-in` draw over the whole canvas, then the borders are stroked: a faint blue dash between two locked regions, a dark line under a gold dash wherever a side is open. The fog canvas shares the terrain's transform.
- Inside a shrine the map shows the spot beside the shrine Inyo will come back to.
- The boat blip hides within `boatInset` px of the rim; the paw is held `wolfInset` px inside it.
- Pins from `Markers` sit on the disc, held inside the rim, with a dashed route from Inyo to each. A click on the disc opens the main map (see MAP.md).

`UI/CalendarRing/CalendarRing.ts` sits in the minimap's box: a ring with a warm day half and a cool night half, ticks every three hours and a sun or moon bead at the game hour (noon at the top). The season medallion at the upper left wears the season's glyph and colour, with one bead per day of the season, lit up to today, and it pulses when the season turns. The time and season line sits under the ring. The page changes only when the shown minute does. The ring hides inside a shrine.

`UI/CalendarPopup/CalendarPopup.ts` puts a calendar button on the ring, mirroring the season medallion at the upper right. The button, or Calendar in the Outfits tab, opens a panel above it while the game keeps running. The panel shows the year and the date and time, a year wheel, a list of what's coming up and this season's moons. The wheel has four season bands, one bead per day (gold when past, ringed for today), a dot on each full-moon day (red for a blood moon, green for an aurora) and tonight's moon in the middle. The list holds the blood moon, the aurora and the next season, soonest first. Clicking a row marks its day on the wheel and shows its note. The panel redraws once per shown minute and on a new day. It closes on the button, on Esc (before the System menu gets it), on Close or on a click outside. It hides inside a shrine.

## Notice channel

`Notices` owns the top-centre region and plays one centre piece at a time: item-get cards first, then banners, then the region card. Between two pieces the centre stays quiet for `HUD_MOTION.exit + NOTICES.gap`.

- Toasts wait for a free centre and play one after another, newest kept when more than `toastWaitMax` wait, dropped once older than `toastStale`. While others wait, each holds at most `toastChainHold`. A centre piece that starts clears the shown toast.
- The region card shows after Inyo stays `REGION_CARD.settle` in a new region, never while a shrine or travel is on, and waits for queued cards and banners. The first visit shows the kicker, name and lore line for `firstHold`, later visits only the name for `revisitHold`. Seen regions are saved in `regionCards`.
- Toast icons come from `public/assets/icons/hud_icons.svg`.
- Field toasts (`FIELD_NOTICES`, `Config/hud.ts`): Kiro worn out, Kiro waits on the shore (first boat ride), Kiro lost the trail, Reva struck a bat. Pressing glide with the paraglider while too low toasts how high Inyo must be, at most every `glideRepeat` s, never in a shrine, the boat, the water or with the bow out. Once per save, the first hunting wolf within `wolfNear` m and inside the middle of the view warns that a wolf has Inyo's scent and names the bow and aim keys; it waits until Inyo owns the bow, and `lessons.isWolfWarned` remembers it.

## Shrine trials

Every trial reports a `title`, an `objective` line, a `progress` from 0 to 1 and a `hud` view (`Types/shrineHud.ts`) that it updates in place each frame. It also emits `toast`, `failed` and `hit` events. `Game` connects them: toasts go to `Notices`, `failed` flashes the screen edge red (`FailFlash`), `hit` pops the score over the world point it names (`HitPops`). `UI/ShrineHud/ShrineHud.ts` hands the view to the pieces each frame, and each piece shows itself only while its part of the view is set. All wording lives in `SHRINE_COACH` (`Config/shrineHud.ts`).

- Inside a hall `Objective` takes the trial title, the objective line as its reason, no needle, and the arc filled by `progress`. With no line left and the reward waiting, it asks Inyo to take the reward. With neither it hides.
- Once Inyo has formed inside, a banner names the trial and, unless it is already solved, a toast introduces it. Solving shows a Trial Complete banner and a toast pointing at the reward. Taking the reward shows a banner: Region revealed, The <woken region> woods remember, and the region it reveals; after the last shrine it reads Every veil lifted, The island remembers.
- `TrialTimer` (status) shows the path reveal: "The path reveals" while it lights up, then the memorise bar draining, amber and pulsing in its last `REMEMBERED_PATH.path.urgent` seconds and while it fades.
- `TrialLadder` (status) is one diamond per row of the path, filled as Inyo reaches each row; a newly filled one pops.
- `PathMap` (map) draws the path grid top down while the path is on show, entrance row at the bottom: stepped tiles blue, lit route tiles joined by a glowing line, the last tile gold, a ring on the start tile, and a pulsing dot on Inyo's tile. It draws on a canvas sized by CSS and measured by a `ResizeObserver`.
- `MazeMap` (map) draws the maze from its layout as SVG: the walls, the boundary with its four gates, the lanterns, the heart button and Inyo's arrow, turned with the camera so up on screen is the way the camera faces. It rebuilds only when the layout's `version` changes, and moves the arrow only when Inyo has moved or turned past a small step. It shows only while Inyo is among the walls and the map is open: open from the first step in for `SHRINE_COACH.maze.preview` seconds, then closed with a toast. After that, `Z` or the `MazeChip` (actions) gives `peeks` looks of `peekTime` seconds each; during the preview, and to close a look early, they toggle freely. The chip shows while Inyo is inside and says what pressing it does.
- `WindScore` (status) shows the score against the pass mark and one pip per arrow of the run. `WindGauge` (map) joins it `SHRINE_HUD.windDelay` later: a dial whose arrow is the wind relative to the camera (up blows the way you aim), eased toward it, the speed in half m/s, strength bars, the round and the target distance. `WindHint` (gear) shows the aim and shoot keys while they are up. All three show from the start of a run, go at once on a failed run and `passHold` seconds after a pass.
- Off-mark shots on the wind trial toast at most every `gateEvery` seconds. Each counted shot pops its points, Rim or Miss where it landed.

## Gear

`UI/GearMenu/GearMenu.ts` is the gear at the bottom of the `gear` region. A click turns it and fans Map, Inventory and Menu out on a quarter arc from straight up to straight right, each disc wearing its key (`GEAR_MENU.items` in `Config/systemMenu.ts`). Picking one, clicking the gear again or leaving it untouched for `closeAfter` seconds folds them back in reverse order. Moving the pointer over it restarts that wait. A pick emits `picked`; Menu opens the System menu ([SYSTEM_MENU.md](SYSTEM_MENU.md)), Map and Inventory have nothing to open yet.

## Tool slots

`UI/ToolSlot/ToolSlot.ts` is a round slot in the `tools` region: an icon from the HUD sheet, its key cap on the left, and a click that does what the key does. A slot shows only while its tool can be used and glows gold while the tool is on. A slot with a cooldown fills its face clockwise with the share left and ignores clicks until it is ready.

- Glide: shows while the paraglider is owned, Inyo is outside a shrine and either gliding or at a spot the glide gate allows. Lit while gliding; the repack time after landing sweeps the face. Click or `G` toggles it.
- Bow: shows while the bow is owned (or out) and Inyo is not in the boat or gliding, shrines included. Lit while the bow is out. Click or `B` draws or puts it away.
- Torch: shows at night while a bird carrying the torch is with Inyo, outside shrines. Lit while the torch burns. Click or `T` toggles it through `TorchSwitch`.

## Stamina wheel

`UI/StaminaWheel/StaminaWheel.ts` sits outside the regions, beside Inyo's chest: each frame after the camera moves it projects the point `STAMINA_WHEEL.chest` of her height up from her feet and eases toward it, `unit(6)` to the right. It shows while stamina is under full or locked and fades out in place once full.

- The green arc is what is left, emptying clockwise from twelve o'clock.
- Spending opens a slice that gathers everything spent for a random `sliceLife`, heating yellow to red, then cuts: its red glow fades over `cutFade` and a new slice opens.
- Under `critical` the green blinks red. Emptied, the wheel refills solid red with a grey rim, then blinks white when full.

## Sizes

`unit(n)` in `tokens.scss` is 1% of a 16:9 height, clamped between the 720p and 4K sizes. HUD sizes use it.

During a hurdle run `hud.isRacing` leaves only the race, notice and prompt pieces (HURDLE_TRIAL.md). The whole HUD hides with `hud.hidden = true` and while the title screen is open.

## Tab title

`UI/TabTitle/TabTitle` sets `document.title` from `Game.tabState`. Menus show the full game name. In play it shows `Remnance` and a small emoji strip: Inyo walks right to left past two pieces of scenery, one cell every `TAB_TITLE.frameTime`. The scene follows what she is doing (swimming, boating, gliding) or else the season, with a night scene after dark. In a shrine it names the shrine, during the ending it thanks the player, and while the tab is hidden it reads "Inyo waits in the mist". The title is written only when its text changes.
