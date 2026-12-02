# Animals

## Concepts used

> [!NOTE]
> - **One skinned copy per animal**
> - **Measured in the clip pose**
> - **Streaming by distance, detached when hidden**
> - **Mixer level of detail**
> - **Fear distance from Inyo's pace**
> - **Corpse dissolve on a swapped material**

The shared pieces live in `Entities/Animals/`. Rabbits, pronghorns and beach critters use all of them.

## 1. Rig

`AnimalRig` takes a skinned GLB, a clip and a bone pattern for the head. It poses a measuring copy in the clip, because a bind pose can be a sideways rest rig, and reads:

- the bounding box, which gives the scale for the wanted length, the width and the height;
- the head bones' mean, which gives the way the model faces.

`createBody` clones the skin with its own skeleton and mixer, and nests it in a pivot that faces it down +Z, scales it and puts its feet on y = 0 under the centre. A holder above the pivot carries position and yaw, pitch, roll in `YXZ` order. `bodyPoint` maps the mean of some bones into holder space, for a hit sphere or an arrow anchor.

## 2. Streaming

`wantsActive` switches a group on inside its active radius and off only past the radius plus a margin, so it does not blink at the edge. A hidden body is removed from the scene, not made invisible: three.js walks the matrices of invisible objects too, and a rig has about 100 bones.

`tickMixer` updates a mixer every frame inside the animation radius and every other frame past it, with the saved-up time, offset by the animal's index so half the far animals tick each frame.

Each kind is a `WarmUpTarget`: during the start-up shader compile it shows its first body, once with its own materials and once with the dissolve copies, so a pickup never compiles a program mid-game.

## 3. Fear

`PlayerFear` smooths Inyo's ground speed from her position each frame (rate 4 per s, capped at 30 m/s). Standing still to walking (4 m/s) blends the fear distance from `still` to `walk`; walking to twice that blends it to `sprint`. Creeping gets close; sprinting scatters animals from far off.

## 4. Corpse dissolve

Bodies of one kind share materials, so a dissolve uniform on them would cut every body. `CorpseDissolve` swaps the collected body's meshes to a copy of each material with the pickup dissolve patch, runs the cut from 0.05 m under the body's measured bounds to 0.05 m over them, over 0.8 s, then swaps the shared materials back.
