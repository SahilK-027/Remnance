# Grass

## Concepts used

> [!NOTE]
> - **A blade tile wrapped around a moving centre**
> - **Forward-biased disc**
> - **Per-blade pre-pass into float targets**
> - **Chunk culling in wrapped space**
> - **One batched multi-draw, near to far, for early depth reject**
> - **Two blade LODs over one vertex buffer**
> - **Seeded tufts**

`World/Grass/Grass.ts` draws the near grass: 501 × 501 blades in a 34 m tile that follows Inyo. Past the tile the ground paint carries the look.

## 1. The tile

Blades sit on a grid, 6.8 cm apart, grouped in 3 × 3 tufts (`GrassBlades.ts`). A tuft has one jittered root, a shared height and its own spread; its blades fan out from the root. A few tufts are big hero clumps. They come from `seededRandom(GRASS.seed)`, so two loads give the same tile.

Each blade is a 9-vertex ribbon (4 pairs and a tip, 7 triangles). The far LOD indexes 5 of those vertices (3 triangles) from the same buffers.

The shader wraps every blade into the 34 m square around the grass centre (`wrapToCenter` in `Shaders/Grass/field.glsl`), so the tile never moves on the CPU.

## 2. The grass centre

The centre is Inyo plus a bias along the camera's flat forward, so blades are spent where the camera looks and the wrap seam sits behind her. The bias is 20 m in config, clamped to 0.6 × the 16 m reach, so 9.6 m. Only the bias is smoothed (60 % per 60 fps frame, frame-rate independent); Inyo's own move is applied at once. While aiming the bow (`setAiming`), the bias shrinks to 0.6 and eases over 0.35 s.

Visible grass is a disc of 16 m around the centre; blades fade to nothing from 9.6 to 16 m. The quality tier changes the disc, LOD distance and tile size ([QUALITY.md](QUALITY.md)); these numbers are the far reach.

## 3. The blade pass

Everything constant over a blade is worked out once per frame, not on each of its 9 vertices (`GrassBladePass.ts`, `Shaders/Grass/bladePass.frag`). One texel per blade, 4 float targets:

| Target | r              | g                      | b                 | a      |
| ------ | -------------- | ---------------------- | ----------------- | ------ |
| 0      | ground height  | disc scale, 0 = culled | height multiplier | meadow |
| 1      | wind x         | wind z                 | relative height   | snow   |
| 2      | lean angle     | beach sand             | raw meadow        | drift  |
| 3      | palette sample | terrain normal x       | y                 | z      |

Culls, in order: disc, below the beach level, outer sand shelf (dithered per blade), rock slope (same band and breakup as the terrain paint), then density from the grass distribution, tufts, patches and meadow. Only quads of visible chunks are drawn into the targets. Reads are pinned to mip 0.

The vertex shader (`Shaders/Patches/Grass`) reads its blade's texels with `texelFetch`, faces the blade to the camera, applies height, lean, tuft fan, wind and push. A culled blade collapses to a point under the ground, so there is no `discard` and early depth stays on.

The pass renders from `World.prepareRender`, right before the main render, and puts back every renderer state it touches.

## 4. Inputs

- `grass_distribution.bin`: the 512² distribution, baked (noise A, noise B, meadow, drift). Stored as bytes on the GPU.
- Terrain heights: the client height field as a float texture, sampled with the mesh's own triangle split, so blades sit on the drawn surface.
- `grass_noise_height.webp`, `grass_noise_normal.webp`: palette, clumps, tufts, lean, beach edge and ground normal.
- Forest cover: see section 7.

## 5. Culling, order and the single draw

All 144 chunks live in one `THREE.BatchedMesh` (`GrassBlades.ts`), each chunk added once. Each chunk reserves index room for both LODs: its full blades, then the far LOD indices pointing at the same vertices, so there is one vertex copy.

Each chunk's tile bounds are split into the 1 or 2 wrapped intervals they land on, tested against the disc and the camera frustum (built from `matrixWorld`, after the camera update). Hidden chunks are switched off with `setVisibleAt`. Chunks past 12 m from the camera use the far LOD.

The batched mesh's `customSort` swaps each visible chunk to its full or far index range and sorts near to far, so the whole grass is one multi-draw call. Near grass hides the terrain and far blades before they are shaded. Render order is -3.

About 138 of the 144 chunks are in view on flat ground: the 18.5 m cull reach covers almost the whole 34 m tile, so only the wrapped corners fail the disc test, and the chunk boxes span 40 m above and below Inyo, so the tilted side planes of the frustum rarely reject them. Boxes 5 m tall would drop it to about 125, almost all far LOD chunks.

## 6. Wind and push

Wind is two scrolling value-noise layers along the wind direction, driven by the wind's `phase` and `scroll` at 0.3 × speed, amplitude 0.6 + 0.4 × speed ([WIND.md](WIND.md)).

Inyo pushes blades within 2.6 m, harder on the side she walks into. Her speed is smoothed 20 % per 60 fps frame, scaled by frame time like bushes.

## 7. Forest cover

Grass samples a black 1 × 1 texture in place of the forest cover by default (`useForestCover: false`), so forest shade and the open-field boost are off. The debug toggle switches to the real cover.

## 8. Clearings

Shrines (3 slots) and spring pads (the 4 nearest Inyo, re-picked every 0.5 s with a fixed 4-slot insertion, no allocation) shorten blades to 15 % at their centre. Both are empty until those systems call `setShrines` and `setSprings`.

## 9. Debug

`World` > `Grass` (`Debug/Panels/World/grassPanel.ts`): tile size and density, reach, LOD, bias and chunk counts; colours, height, lean, presence and forest cover toggle; season values; wind strengths; push. Every control writes `grass.params` and `applyParams()` copies it to the uniforms. Reset restores `Config/grass.ts`.

Tile size (20 to 60 m) and density (0.5 to 2.5 × blades per m²) rebuild the batched mesh and the blade pass when the slider is released (about 0.7 s at density 2, 2 s at the largest tile). Blade height and width keep the config spacing, so denser grass is not shorter or thinner. Blades per axis stop at `maxBladesPerAxis` (900). A larger tile allows a larger reach: reach is clamped to 0.48 × the tile.
