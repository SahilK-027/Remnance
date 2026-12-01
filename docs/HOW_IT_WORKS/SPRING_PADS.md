# Spring pads

Nine spring pads sit in low ground around the island. Inyo runs and jumps onto a plate, then `E` throws her up so she can open the glider. `Game/Systems/SpringPads/SpringPads.ts` owns the pads and the launch, `SpringPadsFx.ts` the burst; `Config/springPads.ts` holds the values.

## Concepts used

- **Baked seating**: `spring_pads_placement.bin` holds each pad's centre, ground height, yaw and slope tilt, fitted to the terrain offline. `spring_pads_stones.bin` holds 24 stones per pad (rock model, collides flag, position, rotation, size) in the pad's yaw frame.
- **Unit rocks**: each rock model is centred and scaled to a 1 m box, so a stone's size is its true extent. Every pad's stones merge into one mesh. Coil, planks, rope, trim and glyph are one `InstancedMesh` each; each frame the pads within the cull distance pack their transforms into the first slots, and the glyph glow rides a per-instance `aOpacity` attribute.
- **Slab frame test**: standing is checked by moving Inyo's feet into the tilted plate's own frame, with no physics query.

## 1. Model

A pad is a yaw group with the merged stones, then a rig scaled 1.6 and turned 0.2 rad, tipped by the ground slope. The rig holds the coil, upright against that slope, and the plate, tipped another 0.16 rad so its high edge shows the coil.

The plate's low edge sits 0.2 m above the ground, above the walk-up step, so Inyo must jump onto it. The plate model is planks, rope, brass trim and a glowing glyph. The coil model is built at the plate's rest height and scales along y as the plate moves.

Every pad has one fixed body: a cuboid slab matching the plate, with friction 1.2, and a convex hull for each of the 12 big stones. The 12 low and pebble stones have no collider.

## 2. Launch

Inyo stands on a plate when her feet are inside its footprint and between 0.35 m below and 0.5 m above its top face. The test only runs within 3.46 m of the pad, and never while she rides the boat, has the bow out, swims or glides.

`E` fires the plate under her before it reaches the boat. Her velocity becomes `sqrt(2 · 20 · 25)` up, about 31.6 m/s for a 25 m apex, plus 6 m/s toward the plate's open edge, kept until she lands even with no key held. For 20 fixed steps after the throw, ground contact cannot end her fall, so leaving the plate counts as airborne. The same plate waits 1.2 s before firing again.

## 3. Animation

Within 90 m a pad animates. The glyph pulses between 0.35 and 0.75 opacity. On launch the plate squashes 0.14 model units over 0.12 s, then springs back with a damped wobble for 1.2 s while the glyph flares and fades.

One shared burst moves to the pad that fired: a rising additive ring, a spreading dust ring and 16 leaves thrown out and falling under 14 m/s², all gone after 1.6 s.

Pads past 260 m are hidden.

## 4. Grass

The pad centres go to the grass, which lowers its blades inside a 4.6 m clearing around the nearest ones.
