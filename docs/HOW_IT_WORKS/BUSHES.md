# Bushes

## Concepts used

> [!NOTE]
> - **Baked leaf cards**
> - **Leaf data in a texture, one index per drawn leaf**
> - **Cluster streaming**
> - **Camera-facing billboards**
> - **Three-colour ramp lit by the leaf's own normal**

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

Clusters load when their centre is within 70 m of Inyo and unload past √(70² + 20²) ≈ 72.8 m, as in the old game. `PointGrid` (PLACEMENT.md) finds clusters near Inyo; nothing runs until she has moved 0.5 m.

## 4. Look

Each card is turned to face the camera, so the baked roll never shows. Colour:

- a ramp from shadow to mid to highlight, by how much the leaf's normal faces the key light;
- ±15% brightness from the terrain variation mask, tiled 50 times across the island;
- scaled by the scene's light, as in the old game, so bushes darken with it.

The old game used the key light's world position as its direction. The key light follows Inyo, so leaf shading changed with where she stood. The port uses the real direction from the light's target to the light (`Lighting.keyDirection`).

Wind, Inyo pushing leaves aside, grow-in, fade-out and shadows come next.
