# Terrain

## Concepts used

> [!NOTE]
> - **Baked height field**
> - **Barycentric height lookup**
> - **Tiled LOD with hysteresis**
> - **Skirts**
> - **Apron normals**

The island's ground is a grid of heights loaded from a file. `Terrain/HeightField.ts` answers "how high is the ground here?", `Terrain/Terrain.ts` and `Terrain/TerrainTile.ts` draw it, with less detail far from the player.

## 1. Height field

`public/assets/data/terrain_heights.bin` holds 1024 × 1024 heights, one per metre of island, as raw 32-bit floats. They are generated once from noise (seed 127), offline, and loaded. No noise code in the game, nothing to compute at load.

Sample (col, row) sits at x = col − 512, z = row − 512. Heights go from −4 m (sea floor) to 24.5 m.

The mesh needs one more point per side than there are cells (1024 cells, 1025 points), so `HeightField` resamples the file once into a 1025 × 1025 vertex grid. Everything else reads that grid, so the drawn ground and `getHeight` always agree.

## 2. Height at any point

The grid only has heights at whole metres. The player stands at (3.3, 7.6). The ground there is not just a blend of the 4 corners: the mesh splits every 1 m square into 2 triangles, and the surface is flat within each triangle.

```
topLeft ---- topRight
   |       /    |
   |     /      |
   |   /        |
bottomLeft -- bottomRight
```

`alongCol` (0.3) and `alongRow` (0.6) say where the point sits in the square. If `alongCol + alongRow <= 1` it's in the upper-left triangle, otherwise the lower-right. Within that triangle the height is the triangle's plane, from its 3 corners. That's what "barycentric" means: a point inside a triangle described by weights on its corners.

A plain 4-corner blend would put the player a few cm above or below the drawn ground on bumpy squares, and feet would float or sink.

## 3. Tiles and LOD

Drawing all 1025 × 1025 points is 2 million triangles, most of them far away and covering less than a pixel each.

The island is cut into 8 × 8 tiles of 128 m. Each tile is built with a **step**: use every Nth point of the grid.

| Step | Points per tile side | Triangles |
| ---- | -------------------- | --------- |
| 1    | 129                  | 32,768    |
| 2    | 65                   | 8,192     |
| 4    | 33                   | 2,048     |
| 8    | 17                   | 512       |
| 16   | 9                    | 128       |

Each step up has a quarter of the triangles.

**Which tiles are full detail.** The tile the player is on, always. A neighbouring tile joins when the player is within 40 m of it, and leaves only past 52 m. The 12 m gap is hysteresis: standing right at 40 m, a tiny step back and forth would otherwise rebuild the tile every frame. Near a corner that can be 4 full tiles.

**Everything else** steps by how many tiles away it is from the nearest full tile, counted in rows plus columns:

```
16  8  4  8 16
 8  4  2  4  8
 4  2  1  2  4
 8  4  2  4  8
16  8  4  8 16
```

Neighbours always differ by one step, so no fine tile ever touches a very coarse one.

**Only what changed.** The full-tile set and the player's tile are packed into one number. If it's the same as last frame, nothing happens. If not, only tiles within a few tiles of the player are checked, since everything further is already at step 16. A teleport checks all 64 once.

**Spread over frames.** Tiles that need a new step wait in a queue, and at most 2 are rebuilt per frame, finest first, so the tile under the player is never the one left waiting. A teleport or the first load rebuilds all at once.

## 4. Skirts

Where a step-1 tile meets a step-2 tile, the coarse edge has half the points. The fine tile has a point in the middle of each coarse edge segment, at the real height, while the coarse tile goes straight between its two points. The two edges don't line up, and sky shows through the crack:

```
fine:    •--•--•
coarse:  •-----•
            ^ gap
```

Each tile gets a skirt: a 2 m curtain hanging straight down from its border. The crack is a few cm at most, so the curtain behind it always fills it. Between tiles of the same step the edges match and the skirt is hidden under the ground.

The skirt is drawn from both sides, since the material only draws front faces and the crack can be seen from either tile.

## 5. Normals across tile edges

A vertex's normal (which way the ground faces, for lighting) comes from the triangles around it. A vertex on a tile's border only has triangles on one side inside its own tile. Its normal tilts, the neighbour's border vertex tilts the other way, and a light/dark line shows along every tile edge.

So each tile computes normals on itself plus one extra ring of points all around (the apron), then keeps only its own. Border vertices now see triangles on both sides, the same ones the neighbour sees, and both get the same normal.

Each normal is the sum of the surrounding triangles' face directions, longer for bigger triangles, then scaled to length 1. That's exactly what three.js `computeVertexNormals` does, written straight into the arrays without building a throwaway geometry.

## Details

- Inyo passes her position to `Terrain.update` every frame. Tiles don't know about the player.
- Tile ids are `row × 8 + col`, so the full-tile set holds plain numbers and needs no allocation per frame.
- The debug Terrain folder has `lodTint`: each tile drawn in a colour by step (red 1, yellow 2, green 4, blue 8, magenta 16).
- UVs are already in every tile, for the ground painting later.
- Hiding tiles beyond the draw distance comes with the fog. Without fog, hidden tiles would show as holes.

## Ground material

`Terrain/TerrainMaterial.ts` is a Lambert material with shader patches in `Shaders/Patches/Terrain/`.

It shares the grass uniform objects (paint colours, meadow and season tints, slope and beach thresholds, the baked height map). The ground under the grass and the grass itself read the same values and chunks (`groundTint.glsl`, `groundSlope.glsl`, `beachSand.glsl`), so where grass ends the ground colour matches.

Steep slopes blend to cliff (albedo, normal, AO textures); the beach ring blends to sand. Below the water line the ground fades to underwater colours by depth, with moving stones on the bed. The bed's clock, `uBedTime`, is shared with the water surface so both move together ([WATER.md](WATER.md#clock)).

`terrain_shore_distance.bin` stores each cell's distance to the shore (0.1 m per step, up to 25.5 m). The shader uses it to wet the sand near water.

`setRain(intensity)` darkens and wets the ground. Wet specular is computed in view space.
