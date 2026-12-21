# Glider

`G` opens the glider when Inyo is high enough and `G` again closes it. `W` dives, `S` flares, `A`/`D` turn. `Game/Systems/Glider/Glider.ts` owns the canopy and the flight, `GliderTrail.ts` and `GliderRibbon.ts` the wingtip streamers; `Config/glider.ts` holds the values.

## Concepts used

- **Velocity override**: Inyo's capsule stays dynamic. The glider writes its velocity every frame and turns gravity off while the canopy carries her, so walls and the ground still stop her.
- **Rig on the root, not a bone**: the canopy hangs from Inyo's root and only its position follows her hands, so the `hanging` clip's bone wobble never shakes the wing.
- **Ring-buffer ribbons**: each wingtip keeps its recent world positions and rebuilds a camera-facing strip from them each frame.

## 1. Opening

In mid-air the feet must be at least 8 m above the ground under her. Standing on ground above world height 15 m, `G` hops her up and forward (9 m/s up, 4 m/s forward) and the canopy takes over at the top of the hop, or after 1.2 s.

Nothing opens while she rides the boat, has the bow out or swims, and `B` and `E` do nothing while she glides.

Her heading starts where the camera looks. In mid-air the canopy eases her fall velocity into the glide over 0.5 s, so the drop visibly stops.

## 2. Flying

Forward speed is 9 m/s and sink 0.75 m/s, a 12:1 glide. `W` adds 4 m/s forward and 2.5 m/s sink, `S` takes 4 m/s forward (never under 2) and 0.25 m/s sink (never under 0.2). `A`/`D` turn at 1.6 rad/s, and orbiting the camera never steers. Velocity eases toward the target at 8 per s.

If she pushes into something and moves under 30 % of the wanted speed for 0.2 s, she turns away for 1.2 s at 2.4 rad/s and a third of the speed, toward the side the player was steering.

The canopy banks up to 0.45 rad with the turn and pitches 0.25 rad when diving or flaring. Inyo takes 40 % of the bank.

Near the ring trial the glider needs no repacking, and each ring taken lifts it with a soft 1.6 s updraft (RING_TRIAL.md).

Stamina neither drains nor refills while gliding, and fall damage only counts from where the canopy closes.

## 3. Closing and landing

The canopy closes when she reaches water, touches the ground (0.2 m), or comes within 1.8 m of the ground once landing is armed. Landing arms when she has been 3.3 m clear, or after 3 s of flight, so a hop off a gentle slope does not close it at once.

Closing gives gravity back and keeps her momentum. Repacking takes 3 s per second flown, up to 180 s, before it opens again.

## 4. Canopy animation

Opening takes 0.55 s: the span whips open with an overshoot while chord and height grow from a folded bundle, and the wing rises 0.25 m into place. Closing takes 0.22 s: the span folds first, then height, then chord, while the wing dips 0.15 m.

## 5. Wingtip trails

The wingtips come from the canopy's bounds the first time it opens: span ends at the trailing edge, mid height. A debug trim moves them.

Each tip keeps 48 samples and adds one after 0.12 m of travel. Samples live 0.9 s. The strip is 6 cm wide, starts at 35 % of that at the tip and widens over the first 35 % of its length, faces the camera, fades in behind the tip and out along its length, and feathers at the edges. Its strength follows airspeed: none under 6 m/s, full over 11 m/s.

The colour is the air tint shared with wind lines, so the streaks sit in the haze and fade at night and in rain or snow. Scene fog runs on top.
