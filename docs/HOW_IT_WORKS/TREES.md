# Trees

## Concepts used

> [!NOTE]
>
> - **Merged model with material groups**
> - **Cluster streaming**
> - **Distance detail levels with hysteresis**
> - **Per-cluster frustum culling**
> - **Leaf cards lit as one mass**
> - **Grow-in and screen-door cross-fade**
> - **Vertex wind sway**
> - **Budgeted collider streaming**
> - **Billboard leaf crowns on baked anchors**
> - **Even-stride crown thinning by detail level**
> - **Baked forest-cover map**

`World/Trees/Trees.ts` draws the island's 2,286 trees (PLACEMENT.md). `TreeModel.ts` turns each species' GLB into one geometry, `TreeClusters.ts` holds the groves.

## 1. One geometry per species

A tree GLB has several meshes: trunk, branches, leaf cards. Drawn as they are, each would be its own instanced draw. `TreeModel` bakes every mesh's transform into its vertices and merges them into one geometry. Meshes that share a texture, cut-out and side share one material; the merged geometry keeps one group per mesh pointing at its material.

```
pine.glb: trunk (bark), card A (needles), card B (needles)
→ 1 geometry, groups [bark, needles, needles], 2 materials
```

The geometry is moved so its vertical centre is at 0. A tree stands at `ground + halfHeight × scale`.

Birch, apple and cherry carry `Leaves*` spheres. They are not drawn: they anchor the leaf crowns (section 9).

Pine and palm use their own colour texture per season instead of the model's map. The patch in `Shaders/Patches/TreeSeason` mixes the from and to season textures by `uSeasonBlend`, the raw season transition progress shared by every tree material ([SEASONS.md](SEASONS.md)). The material `map` is the season with the larger share, so the shadow pass cuts leaf cards by the texture on screen.

## 2. Cluster streaming

Trees grow in groves and load a grove at a time: a cluster loads when its centre is within the load radius of Inyo and unloads past √(radius² + 20²) m. All trees of a cluster come and go together, so a grove never shows half its trees.

Clusters sit in a `PointGrid` of 250 m cells, the same packed grid rocks use. Each cluster's trees are packed the same way by `ClusterMembers` (PLACEMENT.md section 4): `memberStart[cluster]` says where its (type, instance) list begins.

Loaded clusters are kept in a list. The unload pass walks only that list and compacts it in place.

```
loaded: [4 9 12 30]   9 is too far
→       [4 12 30]
```

The load radius grows with height, so a climber or glider sees the far forest: 240 m on the ground, 500 m once Inyo is 18 m up, starting at 3 m. It snaps to 20 m steps and moves only after the wanted radius is a full step away. Inyo bobs in water every frame; without the gap a whole ring of clusters would load and unload with each bob.

The load pass runs after Inyo moves 0.5 m or the radius changes.

## 3. Detail levels

Each species has three models: full, mid and far detail. Each level is its own `InstanceBatch` over the same instance matrices, so a tree moves between levels by unloading from one batch and loading into another. Only full detail casts shadows.

A cluster's level comes from its centre's distance: full inside 90 m, far past 180 m, mid between. To switch back, a cluster must pass the boundary by 12 m:

```
going out:  full → mid at 102 m
coming in:  mid → full at 78 m
```

The level is placed at the full detail model's height, so the three models stand on the same ground.

Swapping between two drawn levels cross-fades (section 6).

## 4. Culling

Three.js tests one bounding sphere per instanced mesh, which for scattered trees is the whole island. Instead each cluster gets its own sphere, built once from its trees: their spread around the centre plus their crowns, and from the lowest ground to the highest top, plus 2 m.

Every frame, after the camera moves (CLIENT_ARCHITECTURE, the frame), each loaded cluster is tested against the camera frustum. Off screen, its trees leave every batch; on screen, they go to their distance level. A cluster already on screen is tested with a sphere 8 m larger, so camera bob on the frustum edge cannot flicker it.

At spawn, looking one way: 1,084 trees in range, 357 drawn, about 1.2 ms for the first frame and 45 µs per frame after.

## 5. Leaf cards

Leaf cards are flat quads with a cut-out texture, drawn from both sides. Three flips the normal on the back face, so a card turned away from the sun would be lit by the dark ground half of the sky light and go black next to its neighbours.

The patch in `Shaders/Patches/LeafCard` undoes the flip, leans the normal 60 % towards sky-up so the crown shades as one soft mass, then darkens cards seen from below by up to 40 %. "Below" comes from the true face normal (screen derivatives), since the card winding in the models is mixed.

## 6. Grow-in and cross-fade

Each batch carries three floats per slot, moved with the matrix when a slot is swap-removed: `aSpawnT`, `aFadeInT`, `aFadeOutT`, all times on one grow clock that is never wrapped.

**Grow-in.** A cluster that loads by distance stamps its trees with the current time. Over 0.6 s the vertex shader scales them up from the base (cubic ease-out). Only the distance load stamps, never the frustum: turning the camera must not re-sprout trees. The first pass that fills the world stamps -1000 (long ago), so nothing grows at the start.

**Cross-fade.** When a drawn cluster changes level, the new level is loaded with `aFadeInT = now` and the old one stays, stamped `aFadeOutT = now`. Over 0.35 s each fragment compares its visibility to a screen noise and is discarded below it (screen-door, no transparency sorting). The fading-out level compares against `1 − noise`, so it keeps exactly the pixels the incoming level leaves and the tree stays solid throughout; with the same noise on both, half the pixels would show neither level mid-fade. After 0.4 s the old level is removed. If the cluster swaps back before then, the old level is kept and fades back in.

Showing or hiding by culling or streaming is instant: a fade at the screen edge would leave ghosts while panning.

```
time    0     0.35   0.4
full    ░░▒▒▓▓██████████     fades in
mid     ██▓▓▒▒░░            fades out, removed at 0.4
```

## 7. Wind

Full detail trees sway in the vertex shader. The bend grows with the cube of height, so the trunk base stays put. Three sine waves (slow sway, faster sway, top flutter above 55 % height) are phased by the tree's position so neighbours don't move in step. The top moves on an arc, so it dips as it leans.

The sway angle is wind speed × 0.025 rad, times a share per species (pine and palm 0.25, the leafy ones 0.35). Speed and direction come from the wind ([WIND.md](WIND.md)). The wind clock wraps at 200π s (`WIND.timeWrap`) so `sin` stays precise.

The shadow pass draws trees without wind or grow.

## 8. Colliders

Each tree gets one box for its trunk base: 2.4 m tall whatever the tree's size, so Inyo bumps the trunk and never a crown. The half width is a per-species number times the tree's scale (pine 0.2, palm 0.5, birch, apple and cherry 0.08, since their models are short and scaled up a lot).

Colliders live in `TreeColliders`, built and removed per cluster:

- built when a loaded cluster's centre is within 100 m of Inyo. Arrows launch at 38 m/s under 22 m/s² gravity, so the longest shot lands about 66 m away on flat ground and 99 m away from 50 m above the target; 100 m keeps every trunk an arrow can reach solid. Height never widens it, since Inyo can't touch a tree from the air;
- removed past 120 m, or when the cluster unloads;
- at most 3 clusters built per frame, so gliding down can't build a whole ring at once. Clusters within 30 m skip the limit, so a trunk Inyo is about to hit is always there.

The first update has no limit and builds everything in range at once. The client has no loader yet to hide it.

Colliders stream within 100 m, not the 240 m load radius. The crosshair ray (250 m) passes trunks past 100 m and lands on the ground behind them; arrows can't reach that far, so only the aim point on very long shots changes.

## 9. Leaf crowns

Birch, apple and cherry models are bare trunks. Their leaves are crowns of camera-facing leaf cards drawn by `TreeCrowns`, with the bush leaf shader (BUSHES.md) built with `CROWN_LEAVES`.

### Baked crowns

Each `Leaves*` sphere of a tree becomes one crown at the sphere's centre, nudged by up to 35 % of its radius and sized 0.75 to 1.3 times it. One sphere in ten is left out, so no two trees of a species match. Groves also get understory shrubs: 0.7 per tree (1.2 in deep forest), crowns 0.6 to 1.1 m that sit on the ground between the trunks.

All of it is fixed by the tree placement, so it is baked with it. Two bakes give the same bytes.

| File                     | Row                                    | Rows    |
| ------------------------ | -------------------------------------- | ------- |
| `trees_crowns.bin`       | x, y, z, scale, type, palette, cluster | 21,072  |
| `trees_crown_leaves.bin` | point x, y, z, normal x, y, z, size    | 264,792 |

Crowns are written cluster after cluster, each tree's crowns together. Every crown has 12 leaves, so crown `n`'s leaves start at `12n`. Leaves are packed like bush leaves ([BUSHES.md](BUSHES.md) section 1).

### Colour

Each tree picks one palette at placement, kept for its life. A palette is a shadow, mid and highlight colour per season:

| Species | Palettes and shares                                                                       |
| ------- | ----------------------------------------------------------------------------------------- |
| birch   | classic 38 %, showy 27 % (pink-white in winter), snow-white crown 35 %; understory shrubs |
| apple   | frost 45 %, snow-white 40 %, crimson in autumn 15 %                                       |
| cherry  | pink blossom in spring, olive in rain, amber in autumn, pink-white in winter              |

The eight palettes are uniform arrays; the leaf texture's spare channel holds each leaf's palette. `applySeason` blends every palette from the from season to the to season by the raw transition progress, the same blend the trunk textures use ([SEASONS.md](SEASONS.md)). Values above 1 are kept: the leaf shader scales colour down by the light before tone mapping.

### Streaming and thinning

Crowns follow tree clusters: shown when a cluster loads, removed at once when it unloads. They are not frustum culled, only the trunks are.

A cluster keeps a share of its crowns per detail level: all at full detail, 60 % at mid, 35 % at far. The kept crowns are spread evenly over the cluster's list, which is grouped by tree:

```
share 0.35, crowns 0..9:  keep 2, 5, 8
```

so every far tree keeps a thinner crown instead of the near trees keeping theirs and the rest going bald. A crown that is dropped shrinks out over 0.6 s and leaves the drawn list 0.7 s after; one that comes back mid-shrink grows back in place. New crowns grow in over 0.6 s on the bushes' clock, so the first pass at load shows them grown.

The drawn list packs only shown crowns, one leaf index, spawn and fade-out time per slot. It is rebuilt after a change, at most every 0.12 s while clusters keep changing (gliding sweeps many per second). A fade-out writes its stamp in place without a rebuild.

### Look

Crown leaves sway 2.2 times as much as ground bush leaves. They cast shadows through the bush leaf shadow material, shrinking with the same fade, and show in the water reflection with the trunks.

### Shake

An arrow passing through a crown, or knocking down fruit, rustles it. `Trees.crossCrown` tests the arrow's segment of this frame against the crowns within 10 m, each a sphere at (x, top − r, z) with r = 0.75 × crown radius. Each arrow rustles a crown once. `Game.rustleTree` drops repeats within 0.3 s and 2 m, then calls `Trees.shakeCrown` and spawns a leaf burst (WEATHER.md section 6).

The shake is one hit at a time, in two uniforms: `uCrownShake` (hit x, z, start time, on) and `uCrownShakeShape` (radius 3.5 m, amount 0.32 m, rate 26 rad/s, decay 4/s). In the vertex shader each leaf within the radius shivers sideways, strongest at the hit and dying out over 1.4 s.

## 10. Forest cover

Grass, flowers, animals and the forest fog need to know where the forest is. Every tree is drawn into a 256 × 256 map of the 1,024 m island (4 m cells). It depends only on the tree placement, the terrain and the deep-forest noise, all fixed, so it is baked like the trees. Two bakes give the same bytes.

`public/assets/data/forest_cover.bin`:

```
uint32  version, width, height, channels (4)
uint8   rgba rows
```

| Channel | Meaning                                                                                             |
| ------- | --------------------------------------------------------------------------------------------------- |
| R       | canopy cover: full under a crown, soft edge out to 4.5 × crown radius + 7 m                         |
| G       | tree nearness: full at a trunk, zero at 3.5 × crown radius + 14 m; grass reads 1 − G as open meadow |
| B       | deep forest (ferns, fog and light)                                                                  |
| A       | ground height / highest terrain                                                                     |

Overlapping trees keep the larger value, so dense forest saturates. `ForestCover` keeps the bytes for lookups on the CPU and a linear-filtered texture for shaders. Nothing reads it yet; grass is the first.

## 11. Debug

Under World > Trees:

- **showColliders**: an orange wireframe box per built trunk collider, at its real size, updated when clusters build or drop theirs.
- **crownLeafCount**: leaf cards in the crowns' drawn list.
- **showLevelRings**: three flat rings around Inyo at the full detail (green), far detail (yellow) and peak load (red) radii, following the sliders. They sit 0.5 m above sea level, so on hills they disappear under the ground.
