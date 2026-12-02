# Bushes

## Concepts used

> [!NOTE]
>
> - **Baked leaf cards**
> - **Leaf data in a texture, one index per drawn leaf**
> - **Cluster streaming**
> - **Camera-facing billboards**
> - **Three-colour ramp lit by the leaf's own normal**
> - **Noise wind on a scrolling phase**
> - **Smoothed push away from Inyo**
> - **Grow-in stamps per cluster**
> - **Light-facing shadow cards**

`World/Bushes/Bushes.ts` draws the island's 3,339 ground bushes. A bush is 20 small leaf cards that always face the camera; there is no bush model. The leaf crowns of birch, apple and cherry trees are drawn with the same shader and share its clock, wind and push ([TREES.md](TREES.md) section 9).

## 1. Baked bushes and leaves

Bushes are placed by patches, clusters and filters for height, slope, water, beach and grass. Leaves are sampled from a sphere-like emitter model, tilted and sized by random numbers. Rolled at run time, two habits would make every start different:

- the patch grid would be centred on Inyo's load spot, not the island;
- leaves would draw from random streams shared with the rest of the game, so any change elsewhere would reshuffle them.

So both are baked to files, with the grid centred on (0, 0) and leaves seeded on their own. Two bakes give the same bytes.

| File                   | Row                                   | Rows   |
| ---------------------- | ------------------------------------- | ------ |
| `bushes_placement.bin` | x, groundY, z, scale x, y, z, cluster | 3,339  |
| `bushes_clusters.bin`  | centre x, z                           | 1,057  |
| `bushes_leaves.bin`    | point x, y, z, normal x, y, z, size   | 66,780 |

Bushes are written cluster after cluster, so each cluster's leaves are one unbroken run. `leafStart[cluster]` is where that run begins.

Leaf files are packed to 7 bytes a leaf, relative to its bush or crown (`Bushes/packedLeaves.ts`): the sampled point and the normal as signed bytes over 127, and the random part of the size (0 to 0.5 m) as a byte over 255. At load each leaf is rebuilt as centre + point × scale, size = random + smallest scale. That is under 2 mm off the sampled leaf on a bush and under 2 cm on the largest tree crown, a quarter of the floats' size: 0.47 MB for bushes, 1.85 MB for crowns. A bush's centre is 0.1 m above its ground.

## 2. Drawing only the leaves in range

A plain layout would keep a 16-number matrix and three colours per leaf, and on every cluster change copy the visible ones into a packed buffer.

Here every leaf goes into one float texture once at load: two texels per leaf, position and size in the first, normal in the second (1024 × 137 texels). The mesh is one quad, instanced; each instance has a single number, the leaf it draws. The vertex shader reads that leaf's texels with `texelFetch`.

```
instance:  0    1    2    3   ...
leafIndex: 840  841  ...  6120
           \_ cluster 42 _/ \_ cluster 306 ...
```

When clusters load or unload, the index list is rewritten from the loaded clusters' runs: one float per drawn leaf. The colours are three uniforms shared by all bushes.

## 3. Streaming

Clusters load when their centre is within 70 m of Inyo and unload past √(70² + 20²) ≈ 72.8 m. `ClusterStreaming` (PLACEMENT.md section 4) loads and unloads them; nothing runs until she has moved 0.5 m.

## 4. Look

Each card is turned to face the camera, so the baked roll never shows. Colour:

- a ramp from shadow to mid to highlight, by how much the leaf's normal faces the key light;
- ±15% brightness from the terrain variation mask, tiled 50 times across the island;
- scaled by the scene's light, so bushes darken with it.

The light direction is the real one from the light's target to the light (`Lighting.keyDirection`). The key light follows Inyo, so its world position alone would make leaf shading change with where she stands.

## 5. Wind

Two value-noise layers sway each card along the wind, the top of the card most:

- breeze: fine flutter, scale 1.2, scaled by wind speed / 10;
- squall: slow sway, scale 0.3, scaled by gust strength.

Both scroll with the wind phase, the running sum of speed × time, so a change of speed never makes the leaves jump. Speed, direction, phase and gust come from the wind ([WIND.md](WIND.md)); between gusts only the breeze moves.

## 6. Inyo pushing through

Within 2 m of Inyo, the tops of the cards lean away from her, more the closer they are and the faster she moves, and more on the side she is walking into. Her speed is smoothed: each 60 fps frame takes 10 % of the new value. The share is scaled by frame time (`Utils/smoothing.ts`), so 120 fps doesn't react twice as fast as 60.

## 7. Grow-in

When a cluster loads, its leaves grow from nothing to full size over 0.6 s (ease-out cubic), stamped per cluster on the bushes' own clock. The first pass at load stamps nothing, so the island starts grown. Unloading is instant; it happens past 72.8 m, so it is far from Inyo.

## 8. Shadows

Leaf cards cast shadows through a patched `MeshDepthMaterial` (`Shaders/Patches/BushLeafShadow`): the same leaf from the texture, grown the same way, but turned to face the light instead of the camera and cut by the leaf mask at 0.45. Wind and push don't reach the shadow.

The leaf lookup and growth curve live in `Shaders/Chunks/bushLeaf.glsl`, shared by both shaders.

## 9. Debug

`World` > `Bushes` (`Debug/Panels/World/bushesPanel.ts`): active radius, cluster and leaf counts, the three colours, variation, wind scales and push. Every slider writes `bushes.params`; `applyParams()` copies them into the uniforms and forces a streaming pass, so a new radius loads or unloads clusters at once. Smoothing is read each frame. Reset restores `Config/bushes.ts`.
