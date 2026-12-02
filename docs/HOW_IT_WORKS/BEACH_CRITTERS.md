# Beach critters

## Concepts used

> [!NOTE]
> - **Crabs and turtles on the sand ring, baked**
> - **Sideways scuttle, dash and dig in**
> - **Seaward crawl and dive**
> - **One huntable per kind**

`Entities/BeachCritters/BeachCritters.ts` runs both kinds; each `CritterKind.ts` owns one kind's bodies, streaming, deaths and arrows, and `CritterMotion.ts` moves them. Numbers live in `Config/beachCritters.ts`. The rig, streaming, fear and dissolve are shared ([ANIMALS.md](ANIMALS.md)).

## 1. Placement

`beach_critters_placement.bin` holds 16 crab groups of 2 to 4 (22 m apart, within 3 m of their home) and 8 single turtles (45 m apart). Homes are on the sand ring from 395 m to 464 m from the centre: crabs 0.1 to 1.8 m above the water, turtles 0.2 to 1.5 m, slope at most 0.35 and 0.3. A third row type lists the shrine and spring exclusion circles that reach the sand; critters never pick a spot inside one.

## 2. Crabs

A crab rests 1.5 to 5 s, then walks at 0.45 m/s to a sand spot 1 to 6 m from home. It walks sideways: the body turns side-on to the travel heading, whichever side is nearer, at 5 rad/s.

Inside its fear distance (1.8 m still, 3.5 m walking, 6 m sprinting) it dashes sideways away at 2.6 m/s, swerving up to ±0.4 rad, for 0.8 to 1.6 s. If Inyo is still within 1.3 fear distances it digs in: it stops, twists, sinks 0.25 m over 0.5 s and is gone. A dash that hits the edge of the sand digs in at once.

## 3. Turtles

A turtle rests 5 to 14 s, then crawls at 0.18 m/s to a spot 2 to 9 m from home, turning at 0.9 rad/s and slowing to a quarter while more than 1 rad off. Inside its fear distance (2.5, 4, 7 m) it heads straight out to sea, bent away from Inyo, at 0.45 m/s, and leaves the sand when it must. Once 0.6 m under the surface it is gone.

## 4. Movement

Speed rises at the kind's acceleration (crab 10, turtle 0.6 m/s²) and falls 1.5 times faster. A step is refused off the sand ring, less than half its minimum height over the water, or more than 0.5 m above its band. The clip speed follows ground speed (crab 0.3 m/s, turtle 0.15 m/s at rate 1, up to 3), so a resting critter freezes mid-stride.

## 5. Hunting

Each kind is its own huntable, with hit spheres of 0.17 m (crab) and 0.3 m (turtle) at 45 % of the body height. One arrow kills; living same-kind critters within 8 m scatter away from it. A crab flips onto its back over 0.4 s, a turtle slumps 0.35 rad, lifted so the body does not sink. The body stays 120 s for Inyo to collect with E within 2.5 m, which dissolves it and emits `caught` with the kind.

Digging in, diving, collecting or leaving a body sends the critter away for 120 s times 0.7 to 1.3; it returns home once Inyo is 45 m away. The save keeps `crab:<index>` and `turtle:<index>` in `hunts`.

Kiro hunts crabs and turtles too (KIRO.md): they flee from whichever of Kiro or Inyo is nearer while he chases one, and one he catches is carried to Inyo.

## 6. Streaming

A critter acts and shows within 70 m of its home and stops past 80 m. Mixers tick every frame within 30 m. Bodies lie on top of the snow layer.

## 7. Textures

The crab's shell is a gradient map of its source brightness onto orange and rust; the turtle's is desaturated and warmed to olive and sand. Both are baked into the GLBs' textures.
