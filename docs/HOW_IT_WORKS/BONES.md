# Bones

Three giant skeletons (T Rex, Dino, Sea King) lie in the deep woods as landmarks Inyo can walk into. One per region. `World/Bones/Bones.ts` draws them, `World/Bones/BoneColliders.ts` streams their colliders.

## Concepts used

> [!NOTE]
> - **Baked placement**
> - **One mesh per landmark**
> - **Vertex colour masks**
> - **Streamed trimesh colliders**
> - **Nav cells blocked at load**

## 1. Models

Each skeleton is one mesh with smooth normals, its vines and leaves, and no texture. All three share one Standard material (`BoneMaterial`), so they cost three draw calls and one program. The GLBs are already at world size with the origin at the base centre, length along x:

| Skeleton | Length | Height | Triangles (bone + vines) |
| -------- | ------ | ------ | ------------------------ |
| T Rex    | 34 m   | 6.4 m  | 9,030                    |
| Dino     | 22 m   | 9.5 m  | 12,773                   |
| Sea King | 30 m   | 10 m   | 12,478                   |

The ribcages leave 3.5 m or more under the spine, so Inyo walks in standing.

## 2. Look

The source models came with leaf cards and a painted texture. Both look bad at 20 to 30 m, so in Blender every loose part except the bone body is deleted (all are under 50 faces), and so are open sheets fused to the body: faces reached from an open edge whose inward ray does not leave through a back face, which solid bone always does, the texture is dropped, and 9 to 11 vines are grown over each skeleton instead. A vine walks across the bone surface from a random top face, snapping to the nearest surface point each step and drifting downhill, then becomes a four-sided tube about 0.11 m thick. Two-sided leaves, 0.5 to 0.75 m long, sit at every other step, shaped like the falling leaves (WEATHER.md section 6): a 1.7 : 1 ellipse blade, folded and raised along a midrib, darker on the rib and toward the edges. The vines and leaves add about 3,100 to 4,400 triangles per skeleton and stay in the same mesh, so the draw count does not change.

The colour comes from two vertex colour channels baked in Blender:

| Channel | Meaning                            |
| ------- | ---------------------------------- |
| R       | ambient occlusion, baked in Cycles |
| G       | 1 on vines and leaves, 0 on bone   |

`Shaders/Patches/Bones` patches the Standard material: ivory bone with large ochre stains from world-space fbm, brown in the creases from R, and soil colour creeping up the lowest 1.4 m. Where G is 1 it uses the rock moss palette times B, which follows the season tint and winter ice of rock moss (`ROCKS.moss.season`).

## 3. Placement

`public/assets/data/bones_placement.bin` uses the shared placement format (PLACEMENT.md), one type per skeleton with one row each: `x, groundY, z, yaw, scale`. `groundY` is the lowest ground under the footprint minus 0.6 m, so no end floats on a slope.

The bake scans the island on a 4 m grid with 8 headings and keeps, per skeleton, the site with the deepest forest cover where:

- the whole footprint is in that skeleton's region (T Rex Blue, Dino Red, Sea King Green) and within 380 m of the centre, clear of the beach ring;
- no tree trunk stands inside the footprint grown by 3 m (0.5 m for the Sea King, as Green is dense);
- at most 4 % of footprint cells are blocked in the nav grid (rocks, water, borders);
- the ground under the footprint rises at most 1 m (2 m for the Sea King) and stays 1.5 m above the water;
- the centre is over 70 m from a shrine and 150 m from another skeleton.

The scan has no randomness, so the same data gives the same sites.

## 4. Colliders

Each skeleton has a separate collider GLB, the bone without vines decimated to about 1,400 triangles. It becomes a Rapier trimesh, so Inyo walks between the ribs but not through them. A collider is built when Inyo comes within 100 m and removed past 120 m, the same radius as rocks and trees. The check runs only after Inyo moves 0.5 m and is three distance tests.

## 5. Navigation

`public/assets/data/bones_nav_cells.bin` is a flat list of `uint32` nav cell indices under bone parts lower than 1.8 m: legs, rib tips, skull, tail. `World` passes it to `NavGrid.block` at load, which zeroes those costs. The space inside the ribcage stays open, so Kiro and wolves walk in between the ribs and around the rest. The nav grid file itself stays as baked, so the bone sites can be re-baked without touching it.

## 6. Debug

World > Bones: show colliders, collider count, material dropdown, and Go to buttons. A button emits `visit` with a spot 4 m beside the skeleton, and `Game` teleports Inyo onto the terrain there and warps Kiro after her.
