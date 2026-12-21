# Main map

`UI/MainMap/MainMap.ts` is the full-screen map, opened with M, the gear menu, the System menu jump, or a click on the minimap disc. It closes with Esc or M; Q jumps to the System menu, E asks for the inventory.

## Rendering

- The map draws on the game's renderer, only on frames where something changed (`MapView.render`). While it is open Game pauses with reason `'map'`, hides the HUD and skips the world, so the world costs nothing.
- Pixel ratio is `min(devicePixelRatio, 1.5)` and the clear colour is the deep sea `0x032d37`. Closing calls `Game.resize()`, which restores the renderer.
- `MapView` owns an orthographic camera looking down with up (0, 0, 1), so screen right is -X. `mapSize` (200) is the visible width at zoom 1 for the 1024 m world. `screenX`, `screenY`, `worldX` and `worldZ` are closed-form projections, so icons and input never build a matrix.

## Terrain

- `map_heights.bin` holds a 257 x 257 smoothed height grid, scaled to 0..1 by the 30 m peak. It is baked by `bakeMapView.mjs` from the same field as the world.
- At load a 513 x 513 vertex plane samples it bilinearly and takes `computeVertexNormals` (about 140 ms).
- `Shaders/MainMap/terrain.frag` paints height bands, hillshade, contour lines, the beach ring and paper grain. A region texture gives each fragment its region; locked regions fade under the fog colour and sleeping ones (open but not woken) draw in grey. `REGION_COUNT` is a define.
- A fullscreen quad (`blueprint.frag`) adds the blueprint grid with screen blending (`OneMinusDstColor`, `One`): four 1 px line layers at `MAP_BLUEPRINT` spacings.

## Overlays

`MapOverlay` is a window-sized 2D canvas redrawn only when the view, pins or woken regions change:

- Deep-woods canopy tint from the forest cover deep channel, rebaked only when the woken set changes, then drawn scaled under the view.
- Region borders through the shared `Utils/regionBorders` helper, the same one the minimap uses.
- Inyo's trail as one solid line in `trailColor`, when shown.
- A dashed route from Inyo to each pin in the pin's colour.

`MapIcons` places DOM icons: shrines (halo, the frontier reticle, the name once woken), springs, deep woods, the boat, Horo while Inyo is off him, and a downed wolf. The starts of the three trials (`MAP_TRIALS`: floating rocks, rings, hurdles) show as soon as their region opens, before its shrine wakes. Region titles, water names and place names (`MAP_NAMES`) show once their region wakes. Names are placed by rank (region, water, place) against boxes already taken by icons, Inyo and earlier names, trying the spot and then above and below it (region titles also left and right). Stream names tilt with their channel, capped at `maxTilt`. Small names hide past `smallNameZoom`.

`MapSlate` is the bottom bar: one pip per region, the open count and share, the clock and season, Inyo's coordinates and the region name.

## Controls

- Drag pans with inertia, damped per 60 fps frame. Wheel and pinch zoom about the pointer; + and - zoom while held.
- R recentres on Inyo over 0.8 s with ease-out.
- A click toggles a pin at that spot; C clears all pins.
- H or the path button shows or hides Inyo's trail. It starts hidden each session.

## Markers

`Systems/Markers/Markers.ts` holds up to three pins (blue, orange, red, in order) and one food pin. A click within `pinPad` px of a pin removes it, otherwise the next free colour is placed. Pins save in the `markers` save section. Mavi's `foodSpotted` sets the food pin and `foodGone` clears it; removing the food pin makes Mavi drop the find. `changed` feeds the main map and the minimap, which draws the same pins and routes.

## Unlock

On a region unlock the map opens, flies to the region seed over 1.2 s (ease in-out, zoom 0.42), then plays the reveal: an ink wipe, a sweep, a hold and a settle in the terrain shader. When a shrine wakes, its region warms from grey over 1.6 s and its icons pop in.

## Trail

`Systems/Trail/Trail.ts` records a point each time Inyo moves `TRAIL.spacing` m outside a shrine. A ring buffer keeps the last `maxPoints`, dropping the oldest. The x, z pairs go to the `trail` save section every `saveInterval` s, rounded to `precision` decimals.
