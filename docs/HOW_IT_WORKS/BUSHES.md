# Bushes

## Concepts used

> [!NOTE]
> - **Baked leaf cards**
> - **Leaf data in a texture, one index per drawn leaf**
> - **Cluster streaming**
> - **Camera-facing billboards**
> - **Three-colour ramp lit by the leaf's own normal**
> - **Noise wind on a scrolling phase**
> - **Smoothed push away from Inyo**
> - **Grow-in stamps per cluster**
> - **Light-facing shadow cards**

`World/Bushes/Bushes.ts` draws the 3,482 ground bushes of the old game. A bush is 20 small leaf cards that always face the camera; there is no bush model.

## 1. Baked bushes and leaves

The old game rolled bushes at every start: patches, clusters, filters for height, slope, water, beach and grass. Leaves were then sampled from a sphere-like emitter model, tilted and sized by random numbers. Two of its habits made every start different:

- the patch grid was centred on Inyo's load spot, not the island;
- leaves drew from random streams shared with the rest of the game, so any change elsewhere reshuffled them.

So both are dumped from the running old game (`dumpBushes.js` in the old repo), with the grid centred on (0, 0) and leaves seeded on their own. Two loads gave the same bytes.

| File                   | Row                                   | Rows   |
| ---------------------- | ------------------------------------- | ------ |
| `bushes_placement.bin` | x, groundY, z, scale x, y, z, cluster | 3,482  |
| `bushes_clusters.bin`  | centre x, z                           | 1,089  |
| `bushes_leaves.bin`    | x, y, z, normal x, y, z, roll, size   | 69,640 |

Bushes are written cluster after cluster, so each cluster's leaves are one unbroken run. `leafStart[cluster]` is where that run begins.

## 2. Drawing only the leaves in range

The old game kept a 16-number matrix and three colours per leaf, and on every cluster change copied the visible ones into a packed buffer.

Here every leaf goes into one float texture once at load: two texels per leaf, position and size in the first, normal in the second (1024 × 137 texels). The mesh is one quad, instanced; each instance has a single number, the leaf it draws. The vertex shader reads that leaf's texels with `texelFetch`.

```
instance:  0    1    2    3   ...
leafIndex: 840  841  ...  6120
           \_ cluster 42 _/ \_ cluster 306 ...
```

When clusters load or unload, the index list is rewritten from the loaded clusters' runs: one float per drawn leaf. The colours are three uniforms shared by all bushes.

## 3. Streaming

Clusters load when their centre is within 70 m of Inyo and unload past √(70² + 20²) ≈ 72.8 m, as in the old game. `ClusterStreaming` (PLACEMENT.md section 4) loads and unloads them; nothing runs until she has moved 0.5 m.

## 4. Look

Each card is turned to face the camera, so the baked roll never shows. Colour:

- a ramp from shadow to mid to highlight, by how much the leaf's normal faces the key light;
- ±15% brightness from the terrain variation mask, tiled 50 times across the island;
- scaled by the scene's light, as in the old game, so bushes darken with it.

The old game used the key light's world position as its direction. The key light follows Inyo, so leaf shading changed with where she stood. The port uses the real direction from the light's target to the light (`Lighting.keyDirection`).

## 5. Wind

Two value-noise layers sway each card along the wind, the top of the card most:

- breeze: fine flutter, scale 1.2, scaled by wind speed / 10;
- squall: slow sway, scale 0.3, scaled by gust strength.

Both scroll with the wind phase, the running sum of speed × time, so a change of speed never makes the leaves jump. `Config/wind.ts` holds the speed (6 m/s), direction and gust (0) shared with the trees until the wind system replaces it; with no gusts only the breeze moves.

## 6. Inyo pushing through

Within 2 m of Inyo, the tops of the cards lean away from her, more the closer they are and the faster she moves, and more on the side she is walking into. Her speed is smoothed: each 60 fps frame takes 10 % of the new value, as in the old game. The old game took that share every frame, so it smoothed faster at higher frame rates; here the share is scaled by frame time (`Utils/smoothing.ts`), so 60 fps feels the same and 120 fps no longer reacts twice as fast.

## 7. Grow-in

When a cluster loads, its leaves grow from nothing to full size over 0.6 s (ease-out cubic), stamped per cluster on the bushes' own clock. The first pass at load stamps nothing, so the island starts grown. Unloading is instant, as in the old game; it happens past 72.8 m, so it is far from Inyo.

## 8. Shadows

Leaf cards cast shadows through a patched `MeshDepthMaterial` (`Shaders/Patches/BushLeafShadow`): the same leaf from the texture, grown the same way, but turned to face the light instead of the camera and cut by the leaf mask at 0.45. Wind and push don't reach the shadow, as in the old game.

The leaf lookup and growth curve live in `Shaders/Chunks/bushLeaf.glsl`, shared by both shaders.

## 9. Debug

`World` > `Bushes` (`Debug/Panels/World/bushesPanel.ts`): active radius, cluster and leaf counts, the three colours, variation, wind scales and push. Every slider writes `bushes.params`; `applyParams()` copies them into the uniforms and forces a streaming pass, so a new radius loads or unloads clusters at once. Smoothing is read each frame. Reset restores `Config/bushes.ts`.
