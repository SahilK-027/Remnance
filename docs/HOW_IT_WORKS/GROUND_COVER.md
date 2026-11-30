# Ground cover

## Concepts used

> [!NOTE]
> - **Baked instance rows wrapped around a moving centre**
> - **Seed-sorted rows, so a share is a prefix**
> - **Habitat read on the GPU from shared grass inputs**
> - **One material per kind, one mesh per shape**
> - **Sliding-max gate for deep forest**

`World/GroundCover/GroundCover.ts` draws the small plants between the grass blades: daisy, carpet, herb, leafy and fern. They share the grass centre, wind and push, so they move with the grass.

## 1. Shapes and rows

Each kind is one GLB in `models/ground_cover/` with a few shape variants. Vertex colours carry data, not paint: red is the plant part (0 stem, 1 petal or leaf, 2 centre), green is a shade value. The vertex height over the shape's top gives the bend weight.

`data/ground_cover_placement.bin` holds one row list per shape, 6 floats per row: offset x, z and a seed x, y, z, w. Offsets are inside a 56 m tile. Rows are sorted by seed x.

## 2. Show share

`show` (0 to 1, per kind) is the share of rows drawn. Because rows are sorted by seed x, the drawn rows are the prefix with seed x below `show`; a binary search sets `instanceCount`, so lowering `show` costs nothing on the GPU. The shader repeats the test with `show × fade`, so plants thin out over the last 30 % of the 26 m fade radius.

## 3. Where a plant grows

All in the vertex shader (`Shaders/Patches/GroundCover/begin.glsl`). A rejected plant moves 1000 m under the ground; no `discard`.

1. Wrap the row into the tile around the grass centre (`uGrassCenter`).
2. Habitat per kind, from the grass distribution, forest cover and a patch noise:
   - daisy, carpet: on grass, in the open, inside a large meadow zone and a clump noise, plus a thin stray density;
   - herb: on grass, along wood edges and path edges;
   - leafy: under canopy (forest cover red);
   - fern: deep forest (forest cover blue) under canopy.
3. Ground rules, the same as grass: above the beach level, off the outer sand shelf, below the rock slope (same band and breakup as the terrain paint), outside shrine and spring pad clearings.

Scale is 0.85 to 1.15, yaw from seed y. Daisy and carpet stretch to sit just above the local grass height (`fitGrass`, `fitAdd`), clamped to 0.7 to 2.6 × their shape.

## 4. Colour

`color.glsl` colours by part: stem darkens toward the root; petals pick one of four colours from a colour-noise band (daisy, carpet), a seed (herb) or stay one leaf colour (leafy, fern); centres use `center`. Some large daisies and carpets take a stray colour of their own.

## 5. Wind and push

Sway follows the grass wind direction and phase, scaled by a gust field and `sway` metres at the tip. Inyo pushes plants within 1.1 m, bend weighted by height squared, and pushed plants dip a little.

## 6. Turning kinds off

Two CPU gates hide whole kinds, so their meshes are not drawn at all:

- leafy and fern need forest cover; they show only while grass uses the real forest cover (`useForestCover`). That is off by default (see GRASS.md section 7), so leafy and fern are off by default too.
- fern also needs deep forest near the grass centre. `DeepForestGate` takes the forest cover blue channel, runs a separable sliding-window max (O(n) per row and column, monotonic queue) over the fade radius plus 2 cells, and answers with one array read per frame.

## 7. Debug

`World` > `Ground cover` (`Debug/Panels/World/groundCoverPanel.ts`): visible, material, drawn count, fade and push radius, and per kind show, sway and colours. Reset restores `Config/groundCover.ts`.
