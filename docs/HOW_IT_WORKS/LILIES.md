# Lilies

## Concepts used

> [!NOTE]
> - **Baked pads and flowers on one cluster set**
> - **Float motion in the vertex shader**
> - **Push away from Inyo**

`World/Lilies/Lilies.ts` draws the old game's 500 lily pads and 155 lily flowers on the inland water, one `InstancedMesh` each.

## 1. Baked placement

Both come from the same dump as the flowers (FLOWERS.md). Lily flowers were placed inside the pad clusters, so both use the pads' 70 cluster centres.

| File                         | Row                                                    | Rows |
| ---------------------------- | ------------------------------------------------------ | ---- |
| `lily_pads_placement.bin`    | x, z, yaw, scale, frequency, amplitude, phase, cluster | 500  |
| `lily_flowers_placement.bin` | same                                                   | 155  |
| `lily_pads_clusters.bin`     | centre x, z                                            | 70   |

Heights aren't stored: pads float 0.04 m above the water level, flowers' stem bases sit 0.125 m under it. Frequency, amplitude and phase are each item's own sway shares, kept in three per-slot attributes (`aFrequency`, `aAmplitude`, `aPhase`) that move with the item's slot when another unloads.

## 2. Models

The old game centred each model at load and, for the lily flower, painted each of its four parts' material colour into vertex colours and merged them. Both are now done once into the GLBs (exported from the running old game; same vertices and bounds), so the code only loads them. Pads are lit with Lambert and tinted `0xeade6d`; flowers use their vertex colours, also with Lambert. The old game drew flowers with a matte Standard (roughness 1, no metalness), which looks the same and costs more per pixel.

## 3. Streaming

`ClusterStreaming` (PLACEMENT.md section 4) with 40 m cells. Clusters load and unload at 80 m with no margin, as in the old game. The old game tested all 70 clusters every frame; here the pass runs after Inyo moves 0.5 m.

## 4. Float

Everything happens in the vertex shader (`Shaders/Patches/LilyFloat`), on a clock that counts from load:

- slow drift in x and z and a small bob, from two sine waves each, phased by the item's position and its own phase;
- pads also turn slightly about their centre and rock, so their rim dips and rises;
- flowers sway at the top: none below the model's middle, growing with height above it.

Within 1.8 m of Inyo (1.5 m for flowers) the whole item slides away from her, up to 1.3 m (1.2 m) at her feet, with a cubic falloff.

## 5. Not yet

The old game also cut toon contact ripples around each drawn pad and hid the parts above water when the camera was under it. Both need the water and come with it (section 5 of the build order).

## 6. Debug

`World` > `Lilies`: active radius (forces a streaming pass), counts, push radius and strength for pads and flowers, reset.
