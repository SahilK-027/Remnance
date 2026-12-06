# Shrines

One shrine stands in each region, in region order: Blue, Red, Green.

## Placement

`shrines_placement.bin` holds x, ground y and z per shrine, the nearest flat, dry land to each region seed. At load each model is scaled to `SHRINES.targetHeight`, turned to face the map centre and seated on a plane fitted through the ground under its lowest layer. The base rests at the 30th percentile of that fit, so high spots bury slightly and no corner hangs. The lean is capped at `maxTilt`.

Albedo alpha on the shrine models is glow strength, not opacity (`Shaders/Patches/ShrineGlow`).

Every mesh becomes a trimesh collider on one fixed body, and that collider blocks the orbit camera (the moving drawbridge leaf does not). The hall and drawbridge trimeshes are built with `FIX_INTERNAL_EDGES`, which merges the seams between separately modelled blocks so Inyo's capsule glides over them. Bumpy walk areas (bridge paving, the inlaid archer's mark) also carry a flat invisible `m_ramp` walk surface just above them. The glider cannot deploy inside a hall. Lava burns: when Inyo's feet are within `SHRINE_HALL.lava.depth` of a lava surface, she loses `lava.damage` hearts (red flash, no knockback) and is put back at the hall's entry, facing in, with the camera snapped behind her. If that takes her last heart she goes down as usual and wakes at the hall's entry instead of the island spawn.

## Activation

The activation spot sits `forwardOffset` toward the map centre, on the standing base. Within `activateRadius` of it the base embers fade in, `Shrines` emits `nearChanged` and the enter prompt shows. Pressing interact there emits `enter`, and `Game` opens the hall whose `SHRINE_HALLS` entry has that region. `?shrine=blue` or `?shrine=red` in the URL opens a hall at start.

## Entering

`ShrineTravel` runs the trip into the hall as a chain of frame-driven tweens, so pausing the game pauses the trip. Movement keys and every action stay locked until Inyo has formed inside.

1. Inyo burns away. `PlayerDissolve` patches every Inyo material at load: a two-octave value noise over the model-space position is cut by `uBurn`, and the band just above the cut glows from the shrine colour to a hot core.
2. The `Blackout` overlay fades to black.
3. Behind the cover the hall is built, the outside world is hidden, Inyo is placed on the entry marker, arrows switch their splash level to the pool (a hall without water gets a level nothing reaches) and every hall program is compiled with `compileAsync`, so the first look around never stalls. The cover then holds for `settle`.
4. The cover clears and motes swirl in around Inyo. The gather is drawn by one `Points` draw whose vertex shader moves each mote from its own orbit, delay and size, so the CPU only sets a progress uniform. Part way through the gather Inyo forms again.

While inside, `ShrineTravel.returnPoint` holds the spot Inyo left from beside the base, and the save stores it in place of the hall position, so a reload mid-shrine starts outside.

## Leaving

Walking into the exit portal, within `exitReach` of the `exit_door` marker behind its veil, runs the same tweens in reverse order of places. Behind the cover the hall is destroyed with its colliders, the outside world and its fog come back, the waterline and the arrow splash level return to sea level, and Inyo is placed on the return point facing away from the shrine with the camera in front, so she forms walking out of it.

## Halls

`ShrineHall` builds any hall from its `SHRINE_HALLS` layout: the hall model, its baked lightmap and the scale the bake printed, what its `m_fluid` meshes are (water gets the pool, mirror and refraction; lava gets two stylized shaders from `SHRINE_EFFECTS.lava`, split by shape: flat faces pool, the rest (the dragon pour ribbons) fall. The pool is mostly open melt shading from deep red troughs through orange to yellow streaks, hottest around the rocks, slowly churning with hot bubbles that swell and pop, and sparse grey rock islands cut from a warped noise and broken by Voronoi cracks, with a warm rim on their edges. The pours are smooth arched ribbons whose UVs run across them (u) and metres along them from the mouth (v); the fall shader reads those, so one stream of long hot strands runs from the jaw over the lip and down without a seam, darker toward a wavy cut-out edge. Where each pour lands, `ShrineEffects.addLava` stands a 3D crown splash from `shrine_lava_splash.glb` (a flared hollow wall with round-headed prongs and loose drops), which its vertex shader keeps alive: it breathes up and down, the prongs bob and reach, the wall wobbles and the whole crown turns slowly, each landing on its own phase; it uses the lava's own colours and brightness, deep red at the base to a touch of hot yellow on the tips and outline and round droplets that arc up and fall back; over the whole lava, embers rise from random spots and bubbles swell and pop. The dragon skulls are bone (`SHRINE_HALL.bone`): sandy tan with crisp facets and painted blotches (two scales of world-space noise cut to hard edges), darker on faces turned down and faintly self-lit on faces turned up so the red light does not muddy them. An additive copy of the pool and pours on top adds back the melt brighter than `glowCut`, times `glowGain`, so the hottest melt burns past white clip. Both bend the surface normal from their own height field so the rocks and ripples catch the hall lights, and both skip tone mapping so the melt stays saturated) it stretches and falls fast and drops the rocks; sparse grey rock islands cut from a warped noise and broken by Voronoi cracks, a deeper red glow in the melt around each island and a warm rim on the rock edges), its light shafts (cone model and spots) or none, and its few point lights. `SHRINE_HALL` holds what every hall shares. Meshes whose material the hall has no look for (fans, chains, banners, racks) keep a copy of the model's own material and collide like the stone.

The hall knows nothing of its trial. `Game` hands it a `ShrineTrialSource` per shrine: the extra assets to load and a function that builds the trial once the shell and colliders stand. The hall passes itself in as a `ShrineTrialHost` (markers, shell meshes, the terminal screen, light shafts, a way to add colliders and to let Inyo's shadow darken baked light). A trial reports `solved`, names what interact does where Inyo stands (`prompt`), and lists the polished materials that take the hall reflection. Solving breaks the shield; a hall without a trial keeps it up. A layout with a `drawbridge` names the hall node holding the leaf: the hall pulls those meshes out of the shell into their own group pivoting on the node origin, with a kinematic collider. Solving swings the leaf down by `lift` over `lowerTime`; a woken hall opens with it down.

## Themes

Every hall shares the same props: terminal, reward sanctum, exit portal, braziers, fire stands and lanterns. Their models carry no colour. A hall's look comes from its entry in `SHRINE_THEMES`: the accent the portal, shafts and motes derive from, the key and hemisphere light, haze, crystal, veil, landing, screen, shield and reward-state colours, the marble tint, and the hue shift.

All halls use one stone texture set (`shrine_*`). Its grey stone carries painted colour (the navy inlay and the glyph glow). A theme's `hue` turns that colour in the wall, trim, relief and runner shaders: each pixel goes to HSV in sRGB, and only pixels whose saturation is above `SHRINE_HALL.hueBand` take the new hue (`albedo` for the paint, `glow` for the emissive glyphs), fading in across the band so grey stone stays grey. `hue: null` keeps the textures' own colours.

## Beacon

A camera-facing pillar of light and a spiral of sparks stand over the frontier region's shrine. They fade out within `nearFull` of it and dim with the scene fog, never below `fogMinVisibility`. The core keeps at least `minPixelWidth` on screen at any distance. Drawn at render order -20, after the sky and before the cloud dome.

Grass shortens around each shrine through `Grass.setShrines`.

## Remembered Path

The Blue hall's trial lives in `World/Shrines/RememberedPath`. `PathTrial` builds it on the `tile_grid` marker over the hall's floor bay, adds the tile collider, and drives the hall terminal at `prop_terminal`, whose prompt recalls the path.

- `TileGrid` holds no rules. It draws every tile in one instanced draw of the `trial_tile` model: a bevelled marble block whose carved runes come from its normal map, and whose surface map packs ambient occlusion, roughness and the rune mask the glow lights. Each tile samples its own patch of the tileable marble, the hall lightmap by position, and a shader-drawn spot where a light shaft lands. Per-tile glow, step pulse and miss mark are small instance attributes; the steady rune light, pulse ring, red shockwave, start-tile beacon and gold solve sweep are drawn by its shader patch. The tile under Inyo's feet comes straight from index math on the uniform grid, and a `step` fires only when that tile changes.
- `generatePath` walks from a random tile in row 0 to the last row, one row forward or a sideways step at a time, never back and never onto a visited tile, so it can't dead-end. Walks are rerolled until their turns, longest straight run and length sit inside the configured band.
- `RememberedPath` holds the rules. Recalling lights the path tile by tile, holds it, then lets it go dark in the same order, blinking at the end of the hold. Until Inyo steps on the start tile the floor is harmless. After that each step must land on a path tile next to the previous one, diagonals included. A miss locks the floor briefly, briefly relights the tiles got right and costs a try. When the tries run out a new path replaces the old one. Recalling mid-walk or leaving the floor for a while drops the attempt without costing a try. Repeated misses make the recall hold longer.
- `GridFrame` dresses the floor: an underlay whose seams carry slow pulses, a glow spilling past the edges, rising motes, and one lamp pair per row that lights as Inyo advances.
- A `FloorMarker` ring marks the terminal. After a recall the start tile's own runes breathe until Inyo steps on it.
- `MemoryTerminal` writes the trial state onto the terminal screen through `TerminalScreen`, a canvas texture in the game font that wraps long lines. It redraws only when its text changes. A point light at the screen centre takes the screen's colour.

Pressing interact within reach of the terminal recalls the path.

## Read the Wind

The Red hall's trial lives in `World/Shrines/WindTrial`. Ten arrows over three rounds (4, 3, 3) must score 75; rings score 10, 8, 6, 4, 2 from the centre and the rim scores nothing. Every value is in `WIND_TRIAL`.

- `rollWind` places one target per round: its distance comes from the `target_1..3` markers (about 18, 30 and 42 m from the mark), its side offset and height are rolled, and so is the wind, which blows straight along hall x. Each roll is scored by the drift an arrow aimed dead centre would take, in target radii, summed over all ten arrows, and rerolled until it lands in `band`.
- `WindTrial` runs the attempt. Pressing interact at the terminal starts or restarts it with a fresh roll. While it runs, `Game` hands Archery the trial's `drift` (wind × `driftPerWind`, so drift grows with flight time) an aim plane (the target's plane out to 4.5 radii, so the crosshair keeps the target's distance while aiming off for wind) and a fire gate: a shot only leaves from within `mark.radius` of the archer's mark and not within `minShotDistance` of the target, and none leaves while the round changes. A shot is resolved by the target's `struck` event, by Archery's `impact` (a miss), or by `shotTimeout`. The hall is still until a run starts. The wind changes speed and maybe side after every arrow. When a round's arrows are spent its chain hauls the target back into the ceiling, then the next round's chain lowers its target; shots wait until it hangs at rest. Reaching 75 or running out of arrows hauls the last target up, so no chain stays down once a run ends; running out waits for a restart.
- `WindTarget` is the round's face and a Huntable. It rides the bottom of its chain and takes arrows only once hung at rest; arrows stick in it and let go when it is replaced. Its shader draws the rings and fading marks where arrows landed.
- `TargetChains` moves the modelled chain and pennant of each round (layout parts). A chain stretches to reach the rolled target's top, slides down out of the ceiling when its round begins and back up when it ends; links above the ceiling are cut in its shader. Pennants turn into the wind.
- `WindFans` spins the blowing fan's blades and gears with the wind speed while the other stands still. `FanWindLines` sends the world's `WindLine` ribbons out of the blowing fan's face across the hall, settling lower as they go, more often in stronger wind, in a muted warm air colour. Inyo feels a fan only within `reach` of its wall and `width` along it, as a steady push from `Player.setPush`.
- `WindTerminal` writes the round, score and arrows left on the terminal screen.

### Shrine arrows

A layout's `arrow` names the arrow its shrine gives (Red: fire). Each trial run lends it: Archery switches to it as the run starts, the trial's own shot count (`WIND_TRIAL.arrows`) caps how many shots it lets off, and the arrow stays in hand until the run ends, passed or failed. Waking the shrine earns the arrow for good through `Loadout.earnArrow`. Whenever the loan ends or the hall closes, Archery falls back to its default kind if the arrow was in hand. On load, a woken shrine's arrow is earned and an unwoken one's is removed, so the testing unlock never hands out a shrine arrow.

## Reward

The reward sanctum at the far end of the hall holds a second terminal on its dais, built from the same model with its own screen material, and a hex shield around it.

- Solving the trial crumbles the shield cell by cell (`uBreak` in the shield shader) and removes its collider, so arrows and Inyo pass.
- `RewardTerminal` shows the state on its screen, one baked text texture per state (`reward_screen_*.png`), and in a ring on the dais: sealed while the trial stands, waiting once solved, then awake. Pressing interact within reach wakes the shrine: the next region unlocks, or on the last shrine the island is finished, and the region save is written at once.
- The hall is rebuilt on every entry, so leaving a solved hall without waking the shrine starts the trial over. Entering a hall whose shrine is already woken opens it solved, with the shield gone and the terminal at rest.

The Shrine Trial debug panel can show the path, solve it, swap in a new path or a new wind, raise the shield and bridge again or show the woken look.
