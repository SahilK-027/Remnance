# Grass

## Concepts used

> [!NOTE]
> - **A blade tile wrapped around a moving centre**
> - **Forward-biased disc**
> - **Per-blade pre-pass into float targets**
> - **Chunk culling in wrapped space**
> - **Near-to-far draw order for early depth reject**
> - **Two blade LODs over one vertex buffer**
> - **Seeded tufts**

`World/Grass/Grass.ts` draws the near grass: 501 × 501 blades in a 34 m tile that follows Inyo. Past the tile the ground paint carries the look.

## 1. The tile

Blades sit on a grid, 6.8 cm apart, grouped in 3 × 3 tufts (`GrassBlades.ts`). A tuft has one jittered root, a shared height and its own spread; its blades fan out from the root. A few tufts are big hero clumps. The old game rolled them with `Math.random`, so every start was different; here they come from `seededRandom(GRASS.seed)`, so two loads give the same tile.

Each blade is a 9-vertex ribbon (4 pairs and a tip, 7 triangles). The far LOD indexes 5 of those vertices (3 triangles) from the same buffers.

The shader wraps every blade into the 34 m square around the grass centre (`wrapToCenter` in `Shaders/Grass/field.glsl`), so the tile never moves on the CPU.

## 2. The grass centre

The centre is Inyo plus a bias along the camera's flat forward, so blades are spent where the camera looks and the wrap seam sits behind her. The bias is 20 m in config, clamped to 0.6 × the 16 m reach, so 9.6 m. Only the bias is smoothed (60 % per 60 fps frame, frame-rate independent); Inyo's own move is applied at once. While aiming the bow (`setAiming`), the bias shrinks to 0.6 and eases over 0.35 s, as in the old game.

Visible grass is a disc of 16 m around the centre; blades fade to nothing from 9.6 to 16 m.

## 3. The blade pass

Everything constant over a blade is worked out once per frame, not on each of its 9 vertices (`GrassBladePass.ts`, `Shaders/Grass/bladePass.frag`). One texel per blade, 4 float targets:

| Target | r              | g                      | b                 | a      |
| ------ | -------------- | ---------------------- | ----------------- | ------ |
| 0      | ground height  | disc scale, 0 = culled | height multiplier | meadow |
| 1      | wind x         | wind z                 | relative height   | snow   |
| 2      | lean angle     | beach sand             | raw meadow        | drift  |
| 3      | palette sample | terrain normal x       | y                 | z      |

Culls, in order: disc, below the beach level, outer sand shelf (dithered per blade), rock slope (same band and breakup as the terrain paint), then density from the grass distribution, tufts, patches and meadow. Only quads of visible chunks are drawn into the targets. Reads are pinned to mip 0, as the old per-vertex reads were.

The vertex shader (`Shaders/Patches/Grass`) reads its blade's texels with `texelFetch`, faces the blade to the camera, applies height, lean, tuft fan, wind and push. A culled blade collapses to a point under the ground, so there is no `discard` and early depth stays on.

The pass renders from `World.prepareRender`, right before the main render, and puts back every renderer state it touches.

## 4. Inputs

- `grass_distribution.bin`: the old game's 512² distribution, dumped (noise A, noise B, meadow, drift). Stored as bytes on the GPU, like the old render target.
- Terrain heights: the client height field as a float texture, sampled with the mesh's own triangle split, so blades sit on the drawn surface.
- `grass_noise_height.webp`, `grass_noise_normal.webp`: palette, clumps, tufts, lean, beach edge and ground normal.
- Forest cover: see section 7.

## 5. Culling and order

Each chunk's tile bounds are split into the 1 or 2 wrapped intervals they land on, tested against the disc and the camera frustum (built from `matrixWorld`, after the camera update). Visible chunks are sorted near to far and given render order -3 to -2, so near grass hides the terrain and far blades before they are shaded. Chunks past 12 m from the camera use the far LOD.

## 6. Wind and push

Wind is two scrolling value-noise layers along `WIND.direction`, at 0.3 × wind speed, amplitude 0.6 + 0.4 × speed. The client integrates phase and scroll itself until the wind system exists.

Inyo pushes blades within 2.6 m, harder on the side she walks into. Her speed is smoothed 20 % per 60 fps frame, scaled by frame time like bushes.

## 7. Old bug: forest cover never reached grass

Trees publish `terrain.forestCoverTexture`; the old grass read `terrainGenerator.forestCoverTexture`, which is never set. So the old grass always sampled a black 1 × 1 texture: forest shade and the open-field boost did nothing. The port keeps that (`useForestCover: false`); the debug toggle wires the real cover in.

## 8. Clearings

Shrines (3 slots) and spring pads (the 4 nearest Inyo, re-picked every 0.5 s with a fixed 4-slot insertion, no allocation) shorten blades to 15 % at their centre. Both are empty until those systems call `setShrines` and `setSprings`.

## 9. Debug

`World` > `Grass` (`Debug/Panels/World/grassPanel.ts`): reach, LOD, bias and chunk counts; colours, height, lean, presence and forest cover toggle; season values; wind strengths; push. Every control writes `grass.params` and `applyParams()` copies it to the uniforms. Reset restores `Config/grass.ts`.
