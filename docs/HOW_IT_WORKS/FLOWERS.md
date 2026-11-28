# Flowers

## Concepts used

> [!NOTE]
> - **Baked flowers from a GPU-made map**
> - **Cluster streaming**
> - **Sine wind on an arc**

`World/Flowers/Flowers.ts` draws the old game's 5,600 meadow flowers, red and yellow, each one `InstancedMesh`.

## 1. Baked flowers

The old game placed flowers in clusters of 10 to 20 at every start, only where its grass distribution map said grass was thick. That map is drawn on the GPU with a sine-hash noise, whose last digits can differ between GPUs, so a flower could land on one machine and not another. The placement is dumped from the running old game (`dumpGroundLayer.js` in the old repo); two loads gave the same bytes.

| File                    | Row                          | Rows                    |
| ----------------------- | ---------------------------- | ----------------------- |
| `flowers_placement.bin` | x, y, z, yaw, scale, cluster | 2,610 red, 2,990 yellow |
| `flowers_clusters.bin`  | centre x, z                  | 454                     |

`y` is where the flower's centre is drawn, already lifted as the old game did (0.25 m plus a tenth of its height), so the matrices are built with no offset. Rows of each type are sorted by cluster.

The old zone threshold is 0.22, though its comment says 0.62 was meant, so flowers fill nearly every grassy spot. The bake keeps 0.22, as the old game looks.

## 2. Streaming

Clusters load within 80 m of Inyo and unload past √(80² + 15²) ≈ 81.4 m, in 30 m grid cells, after she moves 0.5 m (PLACEMENT.md section 4). A loaded cluster copies its flowers' matrices into the next free slots of their type's mesh. No grow-in, as in the old game.

## 3. Wind

Each flower bends with the square of its height, so the base stays put. Three sine waves (0.8, 2.2 and 8 rad/s, the fastest only near the top) are phased by the flower's position, and the top moves on an arc. The angle is wind speed × 0.035 rad, times 2.5 for both kinds. The wind clock wraps at `WIND.timeWrap`, as for trees.

Flowers cast and receive no shadows, as in the old game.

## 4. Debug

`World` > `Flowers`: active radius (forces a streaming pass), counts, wind speed (read each frame), sway share per kind, reset.
