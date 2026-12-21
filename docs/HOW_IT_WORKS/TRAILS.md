# Trails: sand prints and snow cover

Boot prints on the beach, and the winter snow layer with its own prints. Both are one dense plane that follows Inyo and is lifted onto the ground on the GPU. Prints live in a texture around it.

## Concepts used

- **Follower patch**: a fixed-size grid mesh moved with the player, snapped to its vertex step so the surface never crawls.
- **Signed trail texture**: one byte per texel, 128 flat, above pressed, below a raised rim.
- **Ring buffer**: the last prints in world space, so they can be stamped again when the texture region moves.
- **Fragment relief**: print walls come from a normal bent by the trail slope, not from geometry.

## 1. The patch (`TrailPatch`)

- The plane samples the baked height map with the same triangle split as the terrain mesh (`meshHeight.glsl`, shared with grass), so it sits exactly on the ground.
- The trail region recentres on a 3 m lattice. On a move every live print is stamped again; between moves nothing is copied.
- A print is a sole ellipse and a heel ellipse, pressed inside with a rim ring around. The deepest press wins, so a walked path never adds up into a trench.
- Walking: a print every `stepDistance`, alternating left and right of the path. A jump of more than 5 m (teleport, respawn) prints nothing.
- Fading: a slice of rows relaxes toward flat each frame, one full sweep every `fadeTickInterval`, and the texture uploads once per sweep. Each sweep takes at least one step off every texel, so prints always reach flat.
- Paws (`addPaw`, `pawStamp.ts`): a heel pad and four toes with claws, sized from the wolf's measured pad. A faster gait splays the toes, deepens the claws, and past a quarter gait kicks up a mound behind. Wolves stamp them within 42 m of Inyo ([WOLVES.md](WOLVES.md)).
- Hooves (`addHoof`, `hoofStamp.ts`): a round press with a flat heel and a raised wedge open to the back. Horo stamps them ([HORSE.md](HORSE.md)). While Inyo rides, she leaves no boot prints.
- Hidden means a draw range of zero, so the shader still compiles on the first frame and the first print never stalls.

## 2. Sand prints (`SandPrints`)

- Prints are accepted on the outer beach ring only: farther out than the island radius minus 1.5 beach widths, from 0.5 m under to `maxHeightAboveWater` over the water.
- The patch draws only in and around prints and discards everywhere else. There it repeats the terrain sand (`beachSand.glsl`, shared with the terrain), the same beach band test and the wet shore band, so print rims blend into the sand under them.
- Prints fade out between 0.45 and 0.15 m under the water and at the patch edge.
- Far inland with no print left, the update stops and the patch is hidden.

## 3. Snow cover (`SnowCover`)

- `enable()` and `disable()` fade the layer in and out at `fadeSpeed`. Fully faded, it is hidden and its prints are cleared.
- Where snow lies is two octaves of perlin noise, soft-thresholded (`snowCoverage.glsl`, shared with grass), and cut on slopes past `maxSlope`.
- The layer is `baseThickness` plus a dune field, capped at `maxHeight`, scaled by coverage. It writes depth, so things lying on the ground lift by `lyingLift`.
- Prints mostly shade through the normal; `geometryPrintMix` of their depth moves vertices, since the grid is far coarser than a boot.
- The colour is the snow texture with AO and a normal map in world xz; prints are darker and cool-tinted. Sparse hashed glints twinkle with the view direction and fade out past 14 to 28 m.
- The patch sits up to 20 m ahead along the camera view, eased, so more snow shows in front.

## 4. Not yet

Weather calls `enable()` when winter starts and `disable()` when it ends ([WEATHER.md](WEATHER.md)).

## 5. Debug

`World` > `Sand prints`: on/off, patch area, wireframe, print depth, rim, relief, darken, lift, fade duration, `material` dropdown, reset.

`World` > `Snow cover`: winter state (read only), opacity, patch area, coverage, thickness, slope, mounds, prints, sparkle, texture strengths, colours, fade duration, `material` dropdown, reset.
