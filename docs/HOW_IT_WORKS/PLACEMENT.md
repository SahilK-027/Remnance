# Placement

## Concepts used

> [!NOTE]
> - **Baked placement**
> - **Proximity streaming into an instanced mesh**
> - **Uniform grid with packed cells**

Rocks (and later trees, bushes, flowers) sit where the old game put them. `Placement/parsePlacement.ts` reads the baked file, `Placement/Scatter.ts` decides which instances are drawn. Its two parts are shared: `InstanceBatch` keeps the live slots of one instanced mesh (section 2), `PointGrid` finds points near Inyo (section 3). Trees use both on their own terms (TREES.md).

## 1. Baked placement

The old game rolled every rock at start: seeded random, filters for height, slope, water and shrines, spatial hashes so rocks keep apart. Same seed, same terrain, same result every time, so it is run once offline (`tools/bake-placement` in the old repo) and the result is a file.

`public/assets/data/rocks_placement.bin`:

```
uint32  version
uint32  typeCount
uint32  fieldCount          (5)
uint32  count[typeCount]    instances per type
float32 rows                x, groundY, z, yaw, scale, type after type
```

1,301 rocks are 26 KB. `groundY` is the ground under the rock. The rock's own half height comes from its model at load, so the old formula `ground + halfHeight × scale` is applied in the client.

Trees use the same format with two more fields. They can't be rolled in node: the old placement reads the grass mask the GPU bakes and the size of each tree model. So the running old game writes them out (`dumpTrees.js` in the same tool folder). Two loads gave the same bytes.

`public/assets/data/trees_placement.bin`, fieldCount 7, types pine, palm, birch, apple, cherry:

```
x, groundY, z, yaw, scale, cluster, leafVariant
```

`cluster` indexes `trees_clusters.bin` (one type, rows `centerX, centerZ`). Trees stream by cluster, not one by one. `leafVariant` picks the leaf colours of birch, apple and cherry.

2,313 trees in 777 clusters are 71 KB.

## 2. Streaming

Drawing all 1,301 rocks every frame wastes vertex work on rocks far behind the fog. Each type is one `InstancedMesh` holding only the rocks within 80 m of Inyo.

Each instance's matrix is built once at load. Loading a rock copies its 16 numbers into the next free slot. Unloading moves the last live slot into the hole, so live rocks always fill slots `0..count-1` and only that range is uploaded.

```
slots:  [A B C D]  count 4
unload B → [A D C]  count 3  (D moved into B's slot)
```

A rock loads inside 80 m and unloads only past √(80² + 15²) ≈ 81.4 m. Without the gap, a rock right at 80 m would load and unload every step back and forth.

The pass runs only after Inyo moves 0.5 m.

## 3. Grid

Checking every rock for loading would be 1,301 distance tests per pass. The island is cut into 40 m cells (half the radius), and only the 7 × 7 cells around Inyo are checked.

The cells are packed into two flat arrays: `cellStart[cell]` says where the cell's entries begin, and the point indices for each cell sit next to each other. No `Map`, no per-cell arrays, one lookup per cell.

A pass takes about 2 µs.

Rock colliders use their own `PointGrid` per type with 20 m cells over the 100 m collider radius (PHYSICS.md section 3). A rock's convex hull is built from the model's vertices once per type; later rocks of that type hull those few dozen corners instead of the whole mesh. At most 8 hulls are built per frame, except rocks within 15 m, which never wait.

## 4. Cluster streaming

Bushes and flowers load whole clusters, not single items, so a patch never shows half its plants. `ClusterStreaming` does it for both:

- cluster centres sit in a `PointGrid`;
- a cluster loads when its centre is nearer than the radius and unloads past √(radius² + margin²);
- loaded clusters are kept in a list; the unload pass walks only that list and swaps the last entry into each hole;
- `onLoad` and `onUnload` tell the owner which cluster changed, and `update` says whether any did, so the owner refills its buffers only then;
- `refresh()` forces the next pass, for a new radius from the debug panel.

`ClusterMembers` answers "which items are in this cluster" from the placement rows' cluster column, with the same packed layout as the grid: `memberStart[cluster]` and a flat (type, instance) list. Trees use it too.
