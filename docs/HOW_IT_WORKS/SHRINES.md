# Shrines

One shrine stands in each region, in region order: Blue, Red, Green.

## Placement

`shrines_placement.bin` holds x, ground y and z per shrine, the nearest flat, dry land to each region seed. At load each model is scaled to `SHRINES.targetHeight`, turned to face the map centre and seated on a plane fitted through the ground under its lowest layer. The base rests at the 30th percentile of that fit, so high spots bury slightly and no corner hangs. The lean is capped at `maxTilt`.

Albedo alpha on the shrine models is glow strength, not opacity (`Shaders/Patches/ShrineGlow`).

Every mesh becomes a trimesh collider on one fixed body, and those colliders block the orbit camera.

## Activation

The activation spot sits `forwardOffset` toward the map centre, on the standing base. Within `activateRadius` of it the base embers fade in, `Shrines` emits `nearChanged` and the enter prompt shows. Pressing interact there emits `enter`. Only the Blue hall exists, so `Game` opens it for `SHRINE_HALL.region`.

## Entering

`ShrineTravel` runs the trip into the hall as a chain of frame-driven tweens, so pausing the game pauses the trip. Movement keys and every action stay locked until Inyo has formed inside.

1. Inyo burns away. `PlayerDissolve` patches every Inyo material at load: a two-octave value noise over the model-space position is cut by `uBurn`, and the band just above the cut glows from the shrine colour to a hot core.
2. The `Blackout` overlay fades to black.
3. Behind the cover the hall is built, the outside world is hidden, Inyo is placed on the entry marker, arrows switch their splash level to the pool and every hall program is compiled with `compileAsync`, so the first look around never stalls. The cover then holds for `settle`.
4. The cover clears and motes swirl in around Inyo. The gather is drawn by one `Points` draw whose vertex shader moves each mote from its own orbit, delay and size, so the CPU only sets a progress uniform. Part way through the gather Inyo forms again.

While inside, `ShrineTravel.returnPoint` holds the spot Inyo left from beside the base, and the save stores it in place of the hall position, so a reload mid-shrine starts outside.

## Leaving

Walking into the exit portal, within `exitReach` of the `exit_door` marker behind its veil, runs the same tweens in reverse order of places. Behind the cover the hall is destroyed with its colliders, the outside world and its fog come back, the waterline and the arrow splash level return to sea level, and Inyo is placed on the return point facing away from the shrine with the camera in front, so she forms walking out of it.

## Beacon

A camera-facing pillar of light and a spiral of sparks stand over the frontier region's shrine. They fade out within `nearFull` of it and dim with the scene fog, never below `fogMinVisibility`. The core keeps at least `minPixelWidth` on screen at any distance. Drawn at render order -20, after the sky and before the cloud dome.

Grass shortens around each shrine through `Grass.setShrines`.

## Remembered Path

The Blue hall's trial lives in `World/Shrines/RememberedPath`. `PathTrial` builds it on the `tile_grid` marker and drives the hall terminal at `prop_terminal`.

- `TileGrid` holds no rules. It draws every tile in one instanced draw of the `trial_tile` model: a bevelled marble block whose carved runes come from its normal map, and whose surface map packs ambient occlusion, roughness and the rune mask the glow lights. Each tile samples its own patch of the tileable marble, the hall lightmap by position, and a shader-drawn spot where a light shaft lands. Per-tile glow, step pulse and miss mark are small instance attributes; the steady rune light, pulse ring, red shockwave, start-tile beacon and gold solve sweep are drawn by its shader patch. The tile under Inyo's feet comes straight from index math on the uniform grid, and a `step` fires only when that tile changes.
- `generatePath` walks from a random tile in row 0 to the last row, one row forward or a sideways step at a time, never back and never onto a visited tile, so it can't dead-end. Walks are rerolled until their turns, longest straight run and length sit inside the configured band.
- `RememberedPath` holds the rules. Recalling lights the path tile by tile, holds it, then lets it go dark in the same order, blinking at the end of the hold. Until Inyo steps on the start tile the floor is harmless. After that each step must land on a path tile next to the previous one, diagonals included. A miss locks the floor briefly, briefly relights the tiles got right and costs a try. When the tries run out a new path replaces the old one. Recalling mid-walk or leaving the floor for a while drops the attempt without costing a try. Repeated misses make the recall hold longer.
- `GridFrame` dresses the floor: an underlay whose seams carry slow pulses, a glow spilling past the edges, rising motes, and one lamp pair per row that lights as Inyo advances.
- A `FloorMarker` ring marks the terminal. After a recall the start tile's own runes breathe until Inyo steps on it.
- `MemoryTerminal` writes the trial state onto the terminal screen through `TerminalScreen`, a canvas texture in the game font that wraps long lines. It redraws only when its text changes. A point light at the screen centre takes the screen's colour.

Pressing interact within reach of the terminal recalls the path.

## Reward

The reward sanctum at the far end of the hall holds a second terminal on its dais, built from the same model with its own screen material, and a hex shield around it.

- Solving the trial crumbles the shield cell by cell (`uBreak` in the shield shader) and removes its collider, so arrows and Inyo pass.
- `RewardTerminal` shows the state on its screen, one baked text texture per state (`reward_screen_*.png`), and in a ring on the dais: sealed while the trial stands, waiting once solved, then awake. Pressing interact within reach wakes the shrine: the next region unlocks, or on the last shrine the island is finished, and the region save is written at once.
- The hall is rebuilt on every entry, so leaving a solved hall without waking the shrine starts the trial over. Entering a hall whose shrine is already woken opens it solved, with the shield gone and the terminal at rest.

The Shrine Trial debug panel can show the path, solve it, swap in a new one, raise the shield again or show the woken look.
