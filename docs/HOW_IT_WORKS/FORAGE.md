# Forage

## Concepts used

> [!NOTE]
>
> - **One BatchedMesh for every kind**
> - **Grid streaming near Inyo**
> - **Roughness carried per vertex**
> - **Regrow timers kept in the save**
> - **Goldcap that moves on after each pick**
> - **Shared pickup glints**

`Entities/Forage/Forage.ts` owns the spots, streaming, apples and pickups. `Goldcap.ts` owns the one golden mushroom per land. Numbers live in `Config/forage.ts`.

## 1. Spots

`forage_placement.bin` holds four row types (8 fields each):

| Type    | Rows | Fields                                                                              |
| ------- | ---- | ----------------------------------------------------------------------------------- |
| Ground  | 365  | kind (mushroom, pine cone, berries), species or berry, layout variant, x, y, z, yaw |
| Apples  | 466  | x, hanging y, z, ground y, size, yaw                                                |
| Goldcap | 51   | land, x, y, z, yaw, in growth order                                                 |
| Coconut | 263  | 0 hanging: x, hanging y, z, land x, y, z, yaw; 1 on the sand: x, y, z, yaw          |

Mushrooms grow at the foot of non-palm trees, 12 species plus Goldcap, each in 3 layouts. Pine cones lie under pines. Berries (red, blue, purple) sit in the leaves of ground bushes. Apples hang inside apple-tree crowns. Coconuts hang 2 to 3 under the crown of about half the palms, with one more often lying on the sand below. Every land has spots of every kind.

## 2. Drawing

`forage.glb` holds 43 models, each a single mesh: parts are joined, colour lives in vertex colours and each part's roughness in a `_roughness` vertex attribute. One `MeshStandardMaterial` draws them all; its shader patch multiplies roughness by that attribute. So apples and berries stay glossy and caps stay matte with one material.

All drawn spots share one `BatchedMesh`, so forage costs one draw (plus one shadow draw) whatever mix of kinds is in view. Each spot is one instance with its own matrix; the batch culls instances outside the view.

| Model                     | Triangles   |
| ------------------------- | ----------- |
| Mushroom clumps           | up to ~1.2k |
| Pine cone, berries, apple | under ~1k   |
| Coconut                   | ~1.4k       |

Each model is decimated only as far as its checks allow, at two levels:

| Level                          | Drawn       | Shape                             | Colour and roughness      | Open edges              |
| ------------------------------ | ----------- | --------------------------------- | ------------------------- | ----------------------- |
| Full                           | within 12 m | within 0.3 % of its size          | mean 0.06, any point 0.25 | no more than the source |
| Light (`_far`), ~600 triangles | past 14 m   | within 2 %, under a pixel at 14 m | mean 0.08, any point 1.0  | no more than the source |

Where a check fails at every reduction the level keeps the source mesh. A light level ships only when it saves at least 20 % of the full one; the rest draw their full model at every distance. Each scan swaps a drawn spot between the two with `setGeometryIdAt`; the 2 m gap keeps it from flickering at the line.

## 3. Streaming

A `PointGrid` (32 m cells) buckets the spots. Every 0.3 s the cells round Inyo are walked:

- spots within 55 m get an instance, 12 per pass in play, all at once while loading;
- drawn spots beyond 65 m lose theirs, except an apple still falling;
- a picked spot whose regrow time has passed is ready again when it next comes into range.

The batch holds at most 320 instances.

## 4. Picking up

E picks the nearest ready spot within 2.2 m across and 2.5 m up or down. It emits `picked` with its food id (`mushroom_hearthcap`, `berries_red`, `pineCone`, `apple`, `coconut`) and starts a wall-clock regrow timer:

| Kind      | Regrows after |
| --------- | ------------- |
| Mushroom  | 10 min        |
| Pine cone | 8 min         |
| Berries   | 12 min        |
| Apple     | 15 min        |
| Coconut   | 15 min        |

Timers go into the shared `hunts` save section as `forage:<spot>`, so a reload keeps them.

## 5. Apples

Hanging apples are a huntable for the bow: an arrow passing within 0.45 m of one knocks it loose, with no blood. It falls under 14 m/s² gravity, tumbling at 5 rad/s, and lies on the ground, where E picks it up. A regrown apple hangs again. A knocked apple rustles its tree (TREES.md section 9).

## 6. Coconuts

Hanging coconuts take an arrow the same way, within 0.32 m. While one falls its x and z slide from the hang point to its baked land point in step with the drop, so it comes down clear of the trunk. Palms have no leaf crown, so a knocked coconut does not rustle or drop leaves. On the ground it lies on its side (tilted π/2 − 0.15). A regrown coconut hangs again at its hang point; one baked on the sand stays on the sand.

## 7. Goldcap

Each land has one Goldcap. Its candidate spots are stored in a fixed growth order; the save keeps how many times it was picked (`step`) and the game day it grows back. Step k stands at spot k, so it never repeats a spot until all are used. After a pick it grows again 3 game days later at the next spot.

It is drawn on its own (one mesh, metal 0.7, gold emissive that swells by 45 % at 2 rad/s), with 28 gold motes rising round it and a soft halo on the ground (a 10 × 10 grid whose vertices are set to the terrain height 3 cm up each time it moves, so it lies on slopes), only while it is ready and within 55 m. The motes are placed and animated in the vertex shader from their vertex id. Its state saves in the `forage` save section.

## 8. Glints

`Systems/Pickups/PickupGlints.ts` sparkles everything Inyo can pick up. Every 0.7 s it asks each source (`forEachGlint`) for its ready pickups and emits 3 sparkles 0.3 m above each one within the source's radius: 45 m for downed animals, 32 m for forage. Hanging fruit and coconuts don't glint. The sparkles are the archery sparkle pool.

## 9. Debug

Entities → Forage: spot, drawn and picked counts, cast shadow, grow all back, go to nearest Goldcap (grows every Goldcap back, stands 3 m off the nearest), material dropdown, reset.
