# Regions

The island is split into three regions, Blue, Red and Green, one shrine each. `Game/Sim/Regions/Regions.ts` reads the layout from `regions.bin` and uses no three.js; `Config/regions.ts` holds the names and file version. `World` loads it as `regions`.

## Concepts used

- **Warped Voronoi**: each point belongs to the nearest region seed, measured after a noise warp, so borders wobble instead of running straight.
- **Baked layout**: seeds, start spots, border segments and a border-distance grid are all in the file, so nothing is computed while playing.
- **Pair keys**: a border between regions `a` and `b` is named `"a-b"` with `a < b`; unlocking removes everything tagged with that key.

## 1. Which region

The nav grid's region byte answers "which region is this cell in" (`NavGrid.regionAt`, see [NAVIGATION.md](NAVIGATION.md)). `Regions` does not repeat it.

## 2. Border distance

`borderDistance(x, z)` gives the metres to the nearest border: half the gap between the nearest and second-nearest seed distances in warped space. It is stored every 2 m in centimetres (`Uint16`) and read bilinearly, within 1.6 m of the exact value and 1 cm on average. Spots that keep clear of borders compare against it:

- Rabbits stand only where it is over `RABBITS.borderMargin` (6 m).
- Pronghorns graze and home over `borderMargin` (8 m) and step over `stepBorderMargin` (4 m).

## 3. Seeds and start spots

`seeds` are the region centres the shrines sit near. `starts` are where Inyo wakes in a fresh game: the middle of the region's land, pushed at least 100 m from its seed.

**Fresh spawn.** `Game` starts Inyo at the frontier region's start spot, moved by `Entities/Player/findSafeSpawn.ts` to the nearest safe one, facing that region's shrine. A spot is safe when it is over 2 m above the water (1.2 m for a non-fresh spawn), under 45% of the terrain's max height, dry on rings of 5 m and 10 m (8 samples each, 0.8 m over the water), within 0.8 m of the height 3 m away in each direction, clear of trunks and deep forest (forest cover bytes under 70 and 30) and in an unlocked region. The search walks square rings 3 m apart out to 180 m, first hit wins, and stays 10 m inside the map edge. For the pinned save that is about 70 m west of Blue's start spot, out of the woods.

**Saved spot.** Every second `Game` writes the `player` save section: feet position, facing, hearts, gold and the camera's azimuth, polar angle and distance. While Inyo rides the boat it stores the boat's disembark spot. A position below -0.5 m or above 500 m (the shrine hall) is never written. On load a saved spot inside those limits and in an unlocked region is used as is, with the saved facing and camera; otherwise Inyo takes the fresh spawn. Inyo floats at rest depth when the water there is 0.8 m or deeper, keeps the saved height when it is within 0.5 m below to 10 m above the ground, and otherwise lands 1 m over it. Hearts load clamped to 0.25 to 6 and gold to 0 to 1; a save taken while downed holds full hearts.

## 4. Pairs and segments

`pairs` lists every pair of touching regions; `adjacency[r]` lists the regions next to `r` in the order the border trace meets them, which the unlock walk depends on. With three regions every pair touches.

`segments` traces the borders in 4 m steps (`ends`: x1, z1, x2, z2), each tagged with its pair index. The world edge is a square ring of segments tagged `REGIONS.outerPair`, which never unlocks. A junction stub between two different pairs would be tagged `REGIONS.mixedPair`. Fences and light walls are built along these segments.

## 5. Unlocking

`Systems/RegionUnlock/RegionUnlock.ts` holds the progress: an unlock `sequence` of all regions and how many of it are open. Inyo starts with the first region open.

- **Sequence**: while `REGIONS.unlock.pinned`, every player gets the same seed, start region and `order` (Blue, Red, Green), as long as the order follows the adjacency. Unpinned, a seeded walk starts anywhere and picks a locked neighbour of the last region, or of any open region at a dead end, so the next shrine is always reachable on foot.
- **Open borders**: a pair is open when both its regions are unlocked. `openPairKeys` changes only on an unlock.
- **unlockNext** opens the next region and emits `unlock` with the region and the pairs that just opened. **finish** wakes the last shrine once everything is open and emits `finish`; then `isComplete` is true.
- **Woken**: a region's shrine is woken once the region after it is open, and the last one on `finish`.
- **Sealed**: while pinned, a shrine outside `openRegions` stays shut.
- **Needs the bow**: a hall with `needsBow` (Red, whose trial is shot) stays shut with "Sealed. The trial inside needs a bow. Find it in a hidden chest in the jungle." until the bow is in the loadout. This is checked before the keys.
- **Save**: the `regions` section holds seed, sequence, count and finished. A save that doesn't fit the region count or the pin starts fresh.
- Mavi only forages in unlocked regions.
- The debug panel (Systems, Region unlock) shows the state and has Unlock next and Finish.

## 6. Borders

`World/Regions/RegionBorders.ts` builds the borders once the unlock state is known, skipping every pair already open, and owns three parts. `openPairs(keys)` removes a pair from all three; `Game` calls it on `unlock`.

**Fences** (`Fences.ts`). One fence model per border segment of 0.75 m or more, outer ring excluded: stretched along the segment, yawed to it, pitched to the slope between its end heights, scaled to 2.2 m tall and sunk 0.12 m. Over water a base rides 0.5 m under the water level. 618 fences, 364 triangles each, in one `InstancedMesh` streamed by `Scatter` within 150 m of Inyo; they cast and receive shadows. Opening a pair rebuilds the scatter without it. The model's own Standard material, double-sided, so the side away from the sun still gets the environment light. Fences show in the water reflection. The wall itself stays out of it: a 160 m glowing lattice would fill the water and ripple into shifting hexes. Instead a second mesh on the same window buffer and uniforms, on `LAYERS.reflection` only, draws the glow at a third of its strength (`mirrorStrength`), fading out by 12 m above the water (`mirrorHeight`), so the water near a border carries a soft glow.

**Light wall** (`LightWall.ts`, `Shaders/Regions/wall.*`). An additive hex-lattice field from 15 m below the sea to 160 m up, on every segment including the outer ring. Segments are chained per pair so the arc length `aU` runs on along a border, keeping the hexes continuous. Only segments within 45 m (`fadeFar`) plus 12 m of Inyo, or near a hit still rippling, are written into one dynamic buffer, rebuilt after 2 m of movement or a hit change: one draw of about 50 segments at a border, nothing in the middle of a region.

- It fades in from 45 m to full at 6 m, with cells igniting one by one at the edge, a pulse climbing the wall, ripples and a hot glow around Inyo, a soft top and a fade under the water.
- An arrow that bounces off it (`Archery` `deflected`) starts one of 3 hit slots: a ring spreading at 9 m/s and a flash at the impact for 1.1 s, shown even far from Inyo.
- Blue keeps its own colours; past the start region the wall takes the frontier shrine's hue (`REGIONS.shrineColors`).

**Colliders** (`BorderColliders.ts`). One fixed body with a cuboid per segment of 0.5 m or more, 175 m tall, 0.7 m thick and 0.3 m longer each side so neighbours leave no seam, frictionless. They span the whole map including the open sea and the outer ring, so walking, swimming, boating and gliding all stop at a closed border. Every handle is in `Physics.deflectingColliders`, so arrows bounce off.

The debug panel (Systems, Region borders) has the fence radius and material, the wall fade, grid, scroll and reveal all, and the drawn segment and collider counts.

## 7. File layout

Little endian:

| Part                                             | Type    | Count                  |
| ------------------------------------------------ | ------- | ---------------------- |
| version, regions, pairs, segments, distance size | Uint32  | 5                      |
| half extent (m), distance step (m)               | Float32 | 2                      |
| seeds, start spots                               | Float32 | regions × 2 each       |
| pairs (a, b)                                     | Uint8   | pairs × 2, padded to 4 |
| segment ends                                     | Float32 | segments × 4           |
| segment pair                                     | Uint8   | segments, padded to 4  |
| border distance (cm)                             | Uint16  | size × size            |
