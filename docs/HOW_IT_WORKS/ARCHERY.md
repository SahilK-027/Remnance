# Archery

`B` takes the bow out or puts it away. `Q` raises the bow to aim and `Q` again lowers it; while aiming, `Space` looses and draws the next arrow without lowering the bow (jump is off with the bow out, so Space is free). With the mouse, hold the right button to aim; a left click (not an orbit drag) looses the same way. `Esc` cancels either. `Game/Systems/Archery/AimControl.ts` maps the input. `Game/Systems/Archery/Archery.ts` owns the mode; `Config/archery.ts` holds the values.

## Concepts used

- **Crosshair convergence**: the arrow does not fly where the bow points. It flies to the world point under the screen-centre crosshair, so a shot from the hand still lands on the reticle.
- **Ballistic solve**: the launch angle is solved so the gravity arc passes through that point.
- **Segment sweep**: each frame an arrow tests the straight segment it just flew, so it cannot skip through a thin trunk or a cliff face.

## 1. Props

`ArcheryProps` parents the bow to the left hand, the quiver to `mixamorigSpine2` and the nocked arrow to the right hand, each with a local transform from the config. The arrow rides the drawing hand, so the draw clip carries it from the quiver to the string; it shows 0.3 s into the draw, when the hand reaches it. The bow has its own mixer: `BowStretch` plays on each draw, `ReleaseArrow` on each loose, 0.1 s after the shot so the string snaps with the hand. While aiming the bow swaps to `bowAim`, since the draw pose moves the hand.

The bow and the arrow are one mesh and one material each, so each costs one draw call per pass. Every part reads its colour, roughness and metalness from a palette texture one pixel per part, sampled with nearest filtering and no mipmaps so neighbouring parts never blend.

Props are parked hidden in the scene when the bow is away, so fog patches them at load.

## 2. Frame order

Aim work happens after the camera moves, or the body and the arrow lag the view by a frame:

1. `Archery.update`: timers, bow mixer, arrows, effects.
2. `Camera.update`: blends into the over-the-shoulder pose.
3. `Archery.updateAimPoint`: the crosshair point.
4. `Player.syncAimFacing`: turns Inyo and bends the spine at that point.
5. `Archery.launch`: a queued shot leaves from the nocked arrow's world position.

A shot is only queued on input; it launches in step 5 with this frame's pose.

## 3. Aim camera

`Camera.setAiming` eases a blend to 1 at 8 per second. At full blend the camera sits 1.6 m behind a pivot 1.6 m above Inyo's feet, 0.45 m to the right, looking parallel to the view. The orbit's pitch limits open to 45°–140° and its distance closes to 1.1–2.1 m, all by the same blend, so nothing snaps.

## 4. Body aim

While aiming the body yaw follows the camera in the fixed step and Inyo no longer turns toward where she walks. Each frame `syncAimFacing` then sets the yaw from a pivot 1.6 m above Inyo's feet to the crosshair point. The pivot is fixed to the body, so turning cannot move it and feed back into the next yaw, plus a −0.3 rad offset for the left-hand bow. The pitch to the point, plus 0.5 rad for the pose's own down tilt, is clamped to ±0.7 rad and spread over Spine1, Spine2 and Neck as a rotation about the body's right axis, after the mixer has posed them.

Aiming slows walking to 0.45. With the bow out walking is 0.8 and sprinting 1.25 of the base speed, and there is no jump.

## 5. Crosshair point

A ray from the camera through the screen centre, up to 250 m. The nearest of:

- static colliders (rocks), with Inyo's own terrain patch left out, since its coarse facets sit above the real ground;
- tree trunk meshes (see Trunk hits);
- the terrain height field, marched exactly;
- any huntable body.

Hits nearer than Inyo along the ray (plus 0.25 m) are ignored, so a camera brushing a rock cannot flip the aim behind her. With no hit the point is 250 m down the ray.

## 6. Launch

Speed is fixed at 38 m/s and arrow gravity is 22 m/s². The flatter of the two arcs through the point is

tan θ = (v² − √(v⁴ − g(g·d² + 2·Δy·v²))) / (g·d)

with d the horizontal distance and Δy the height difference. When the root is negative the point is out of reach, and the arrow is launched straight at it and falls short. If the point sits less than 0.5 m ahead of the bow along the view, it is pushed 2 m past the bow first.

## 7. Flight and hits

`Arrows` keeps 50 arrows. A full pool reuses the earliest launched. Each arrow is a transform holder; one `InstancedMesh` draws every live arrow, flying or stuck, so they cost one draw together. The holders' matrices are packed into it after each update and launch. Each frame an arrow falls by gravity, turns to its velocity, and its segment is tested against the static colliders, the height field, the trunk meshes and the huntables; the nearest wins.

- **Terrain or prop**: the tip sinks 0.18 m past the surface and the arrow stays there. A dust puff and a faint ring flash, or rising bubbles below the water level.
- **Collider in `Physics.deflectingColliders`**: the arrow bounces at a quarter speed instead.
- **Huntable**: the body is killed and the arrow is stored in its local frame, so it rides the body until the body is gone. Its `hitEffect` picks the wound burst and blood spray (BLOOD.md). A fire, lightning or poison arrow also plays its own impact effect on the body (bats get their in-air burst instead); under water it does not.
- **Water surface**: crossing the water level before any hit throws a splash: droplets, a white crown and a foam ring.

`impact` fires on `archery.events` where an arrow sticks in the world; `fired` fires on each shot.

Two hooks let a shrine trial shape a shot. `drift`, when set, carries every flying arrow sideways at that velocity and turns it to face the carried path. `fireGate`, when set, can refuse a shot before it leaves the bow. `aimPlane`, when set, gives one more surface the crosshair converges on, so aiming beside a target to allow for wind still solves the arc for the target's distance.

## 8. Trunk hits

Tree colliders are boxes sized for Inyo, wider than the bark. Arrow and crosshair rays skip them with the `PHYSICS.groups.skipTrees` filter and test `Trees.raycastTrunks` instead. `TreeTrunks` keeps each species' `trunk*` meshes as triangles in model space. A ray tests loaded clusters by bounding sphere, then each tree by horizontal reach and height span, then moves into the tree's local frame (inverse yaw and scale) and tests the triangles. A tree farther than the nearest hit so far is skipped, so a long crosshair ray stays cheap.

## 9. Trail

Each arrow draws a camera-facing ribbon through its last 40 positions. A new position is kept every 0.63 m of flight, so the trail is the same length at any frame rate. The ribbon is thinnest at the tail and fades in toward the head. The basic trail takes the air tint colour and opacity, like the wind lines.

## 10. Arrow kinds

Four kinds in order basic, lightning, fire, poison, set with `Archery.setKind`. Only kinds in `Archery.unlockedKinds` are offered; every kind is in it until saves track shrine unlocks. An arrow keeps the kind it was loosed with, so switching never restyles one in the air.

Each kind has its own trail shader in `Shaders/Archery/`:

- **basic**: a flat band with faint streaks scrolling tailward, normal blending.
- **lightning**: a bright core line pushed sideways by scrolling noise so it zigzags, a thinner second branch, and a hard flicker.
- **fire**: noise eats the plume into flame tongues toward the tail; colour runs from a white-hot core to a cooled red.
- **poison**: slow blobby noise, a lazily wobbling acid core and bubbles that drift through and fade toward the tail.

The three energy kinds blend additively and carry a glow sprite at 0.9 of the tip distance, shown only while the arrow flies. The glow images are baked radial gradients in `assets/textures/archery/arrow_glow_<kind>.webp`.

### Switch rail

`UI/ArrowSwitch` owns V through window capture listeners, so A, D, the arrow keys and the wheel go to the rail instead of Inyo or the camera while V is held. Pressing V opens the rail at once. Releasing V without moving equips the next unlocked kind; after moving with the wheel, A·D or ←→, it equips the kind under the cursor if unlocked. The rail lingers 0.5 s after release. It works whenever play has begun and nothing pauses the game, bow out or not. Locked kinds show a lock and the shrine that earns them. `ArrowChip` in the tools stack shows the equipped kind while the bow is out.

## 11. Flight and impact effects

`ArrowVfx` owns every effect. All particles are pooled `THREE.Points` replayed on the GPU from birth, velocity and life, so the CPU writes a slot only when it spawns. A pool hides its `Points` once its last particle has died, so idle pools cost no draw. Pools: dust, smoke and droplets (normal blending), embers, sparkles, zaps and poison skulls (additive).

**Wake.** Each arrow sheds wake particles by distance flown, not by frame, so speed and frame rate never change the density. `ARCHERY.wakes` holds per-metre rates per kind. Every metre owed, a weighted roll picks one particle and places it at a random point on this frame's segment:

- **lightning**: blue star sparkles that twinkle and hang back, and short strobing arcs;
- **fire**: embers that lick up then fall, and grey smoke puffs;
- **poison**: venom drips that fall, and green fumes that rise.

**Impacts.** Under water, any arrow raises only bubbles. Above it every arrow kicks up a dust burst, then by kind:

- **basic**: a faint pale ring;
- **fire**: a lobed fireball with a glow on the surface plane, a molten starburst on the ground, a fast flat spark spray, a slow ember shower, a smoke plume and an orange shock ring;
- **lightning**: glowing cracks across the surface, crackling zaps, a white flash ring and a slower blue shock ring;
- **poison**: a green zone and skulls that rise from the hit, staggered so the last fades with the zone.

A deflected arrow always shows the basic impact.

**Cracks.** `ImpactCracks` keeps four meshes with buffers sized for the largest crack, so a hit only rewrites vertices. 7 to 9 rays leave just off the centre, each a jittered walk of 4 to 7 steps that may fork twice. Each branch draws two ribbons, a thin glow and a wider core that fades sooner. The crack reveals outward over 0.14 s and fades over 1.6 s, white-blue near the centre and deeper blue farther out.

**Fire blasts.** `FireBlasts` keeps four fireball, glow and ground burst sets. The fireball eases from 0.3 to full size over 0.5 s, and the ground burst runs for 0.6 s.

**Poison zones.** Up to four zones live for `poisonPoolDuration`. Each frame `Game` copies them into the fog uniforms (`Fog.poisonCenters`, `poisonStrengths`, the zone count). In the fog fragment chunk, before the fog blend, any surface within the radius moves toward the venom green, scaled by its own brightness so shading stays. The tint is full inside 0.3 of the radius and fades to nothing at the edge. Strength fades in over the first 0.15 of the duration and out over the last 0.3. With no zone live the count is 0 and the loop is skipped.

## Debug

`Systems` > `Archery`: mode, aim and ready state, arrows in flight and stuck, the flat-ground range. The kind dropdown switches the active kind. Toggle hold pose holds the drawn pose without the aim camera, to check how the arrow sits in the hand. Axes on the bow and quiver, a range ring, flight and aim params, prop transforms with rotate buttons and a material dropdown per prop, Log transforms (prints config-ready lines), Clear arrows. Reset restores params, transforms and prop materials and turns the helpers off.
