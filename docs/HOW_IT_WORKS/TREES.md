# Trees

## Concepts used

> [!NOTE]
> - **Merged model with material groups**
> - **Cluster streaming**
> - **Leaf cards lit as one mass**

`World/Trees/Trees.ts` draws the 2,313 trees placed by the old game (PLACEMENT.md). `TreeModel.ts` turns each species' GLB into one geometry.

## 1. One geometry per species

A tree GLB has several meshes: trunk, branches, leaf cards. Drawn as they are, each would be its own instanced draw. `TreeModel` bakes every mesh's transform into its vertices and merges them into one geometry. Meshes that share a texture, cut-out and side share one material; the merged geometry keeps one group per mesh pointing at its material.

```
pine.glb: trunk (bark), card A (needles), card B (needles)
→ 1 geometry, groups [bark, needles, needles], 2 materials
```

The geometry is moved so its vertical centre is at 0. A tree stands at `ground + halfHeight × scale`, the old formula.

Birch, apple and cherry carry `Leaves*` spheres. They are not drawn: the old game turned them into leaf bushes, which come with the bushes step. Until then those three are bare.

Pine and palm use their spring colour texture instead of the model's map. The other seasons come with the seasons system.

## 2. Cluster streaming

The old game grew trees in groves, and loads them a grove at a time: a cluster loads when its centre is within 240 m of Inyo and unloads past √(240² + 20²) m. All trees of a cluster come and go together, so a grove never shows half its trees.

Clusters sit in a `PointGrid` of 250 m cells, the same packed grid rocks use. Each cluster's trees are packed the same way: `memberStart[cluster]` says where its (type, instance) list begins. Loading a cluster loads each member into its species' `InstanceBatch`.

Loaded clusters are kept in a list. The unload pass walks only that list and compacts it in place.

```
loaded: [4 9 12 30]   9 is too far
→       [4 12 30]
```

The pass runs after Inyo moves 0.5 m: about 26 µs while walking, 0.9 ms for the first load at spawn (825 trees).

For now every loaded tree is drawn at full detail. The distance levels (90 m, 180 m) and per-cluster camera culling are the next step.

## 3. Leaf cards

Leaf cards are flat quads with a cut-out texture, drawn from both sides. Three flips the normal on the back face, so a card turned away from the sun was lit by the dark ground half of the sky light and went black next to its neighbours.

The patch in `Shaders/Patches/LeafCard` undoes the flip, leans the normal 60 % towards sky-up so the crown shades as one soft mass, then darkens cards seen from below by up to 40 %. "Below" comes from the true face normal (screen derivatives), since the card winding in the models is mixed.
