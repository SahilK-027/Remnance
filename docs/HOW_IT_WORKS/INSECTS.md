# Insects

## Concepts used

> [!NOTE]
> - **Shared insect swarm**
> - **Flight worked out in the vertex shader**
> - **Wing mask in the model**
> - **Fear factor per instance**

`World/Insects/InsectSwarm.ts` holds what every ambient insect does: baked flight centres, cluster streaming, and fear of Inyo. Each kind (`Butterflies.ts`, `Fireflies.ts`) brings its model, its material patch and the hours and seasons it shows in.

## 1. Swarm

One `InstancedMesh` per kind. Each instance's matrix is a translation to its flight centre and nothing else; the path, heading and wing beat are added in the vertex shader from `uTime` and per-instance attributes, so a flying insect costs no CPU.

Placement rows start with the flight centre `x, y, z`. The kind names which other columns go into its `vec4` attributes. The swarm adds `aFear` (x) after them. A Lambert material allows 16 vertex attributes; position, normal, uv, the wing mask and the 4 matrix columns take 8, so a kind gets at most 7 more `vec4`s.

Clusters stream like flowers (PLACEMENT.md section 4): load within the active radius, unload past √(radius² + 15²), a pass after Inyo moves 0.5 m.

`update(focus, delta, fade)` takes the kind's fade (0 hides the mesh). Streaming runs even while hidden, so the set is ready when the insects come back.

## 2. Fear

Each loaded insect whose flight centre is within the scare radius of Inyo has a fear target of 1, else 0. Fear moves toward the target at `rise` or `fall` per second and snaps when within 0.001. Only changed values are written, and the batch uploads once per frame when something changed. A newly loaded insect starts calm.

At full fear a butterfly climbs `scare.height` and moves `scare.distance` away from Inyo, along the line from her to its centre turned by up to 0.4 rad (fixed per butterfly, so a group scatters instead of fleeing in a line).

## 3. Wing mask

Insect models carry a wing mask in `COLOR_0`: `r` is how much a vertex beats with the wing (0 on the body, 1 on the wing), `g` marks wing covers that stand open in flight. Models face +Z with Y up, and wings turn about a line along the body at x = 0 and a hinge height per kind. `Chunks/insect.glsl` turns a vertex by angle × mask × side, then turns the whole insect to its heading. Normals get the same turns about the origin.

The loader names the attribute `color`; `InsectSwarm.maskedGeometry` copies its r and g into a float `aWingMask` (Draco stores it as normalised integers), so `vertexColors` stays off and the mask never tints the colour. The same chunk holds the flee direction both kinds share.

## 4. Butterflies

1,542 butterflies, baked to `butterflies_placement.bin` around the 454 flower clusters: 3 or 4 per cluster, within 5 m of its centre, at least 3 m apart (16 tries each), 1 to 1.8 m above the ground. Where clusters crowd each other a few get only 2. Fields: centre x, y, z, flight phase, flight speed, flight radius, vertical amplitude, flap phase, flap frequency, palette, colour variation, cluster.

| Motion    | Formula (t = time × speed + phase)                             |
| --------- | -------------------------------------------------------------- |
| x         | sin t · r + sin 2.73t · 0.25r                                  |
| z         | cos(1.31 × time × speed + 0.7 phase) · 0.7r + cos 1.47t · 0.2r |
| y         | sin 1.3t · v + sin 0.7t · 0.4v                                 |
| heading   | toward the path point 0.05 rad ahead                           |
| wing beat | sin(time × 18.85 to 22 rad/s + flap phase) × 0.8 rad           |

The wings are coloured in the fragment shader: one of 15 palettes (wing and marking colour in HSL), lightness shifted by ±0.04 by colour variation, and one of 5 patterns picked by palette index: eye spot, veins and dots, border with spots, bands, shimmer. A dark stripe runs down the body and the wing edges fade out. In winter the palettes are white; switching season rewrites the palette uniforms, so every butterfly changes at once.

Butterflies show by day: they fade in from dawn start to dawn end and out from dusk start to dusk end. They hide in the rain season. Lambert, double sided, transparent, no depth write, no shadows.

## 5. Fireflies

3,912 fireflies, baked to `fireflies_placement.bin` around the flower clusters: 7 to 10 per cluster, within 7 m of its centre, at least 1.2 m apart, 0.4 to 2 m above the ground. Fields: centre x, y, z, drift phase, drift speed, drift radius, vertical amplitude, flap phase, flash period, flash phase, brightness, cluster.

Each firefly is the 278-triangle model at 10 % scale (about 13 cm, storybook size so the body reads in play), drawn in one `InstancedMesh` as three geometry groups:

| Group | Material                  | What it is                                                                                           |
| ----- | ------------------------- | ---------------------------------------------------------------------------------------------------- |
| body  | Lambert                   | the model; its tail lights with the model's glow map                                                 |
| shell | additive `ShaderMaterial` | the lantern's triangles again (mask `b`), pushed 0.033 m out from the lantern centre                 |
| halo  | additive `ShaderMaterial` | one camera-facing 0.38 m quad on the lantern, a radial gradient, so far fireflies still show a spark |

The shell makes the light come off the tail: it keeps the lantern's shape, brightest where it faces the camera and fading to its rim (facing^1.6), so it reads as bloom without a bloom pass. All three read the same motion from `Shaders/Fireflies/motion.glsl`. The glow is mango yellow (`0xffc43d`), and so is the lantern in the model.

| Motion    | Formula (t = time × speed + phase)                             |
| --------- | -------------------------------------------------------------- |
| x         | sin t · r + sin 2.73t · 0.25r                                  |
| z         | cos(1.31 × time × speed + 0.7 phase) · 0.7r + cos 1.47t · 0.2r |
| y         | sin 1.3t · v + sin 0.7t · 0.4v                                 |
| heading   | toward the path point 0.05 rad ahead                           |
| wing beat | sin(time × 18.85 to 22 rad/s + flap phase) × 0.8 rad           |

The wings are coloured in the fragment shader: one of 15 palettes (wing and marking colour in HSL), lightness shifted by ±0.04 by colour variation, and one of 5 patterns picked by palette index: eye spot, veins and dots, border with spots, bands, shimmer. A dark stripe runs down the body and the wing edges fade out. In winter the palettes are white; switching season rewrites the palette uniforms, so every butterfly changes at once.

Butterflies show by day: they fade in from dawn start to dawn end and out from dusk start to dusk end. They hide in the rain season. Lambert, double sided, transparent, no depth write, no shadows.

## 5. Fireflies

3,912 fireflies, baked to `fireflies_placement.bin` around the flower clusters: 7 to 10 per cluster, within 7 m of its centre, at least 1.2 m apart, 0.4 to 2 m above the ground. Fields: centre x, y, z, drift phase, drift speed, drift radius, vertical amplitude, flap phase, flash period, flash phase, brightness, cluster.

| Motion  | How                                                                                                           |
| ------- | ------------------------------------------------------------------------------------------------------------- |
| drift   | a slow wandering loop; its clock runs as t + 1.9 sin 0.5t, so the firefly nearly stops, hovers, then moves on |
| heading | toward the path point just ahead                                                                              |
| wings   | hind wings beat 0.9 rad at 40 rad/s about a hinge 0.07 model units up; covers stand 0.6 rad open              |
| flash   | every 2.5 to 4.5 s (per firefly): 0.12 s up, 0.18 s held, 0.3 s down; between flashes 6 % ember               |

The lantern lights its own body: the body material adds its own colour × glow colour × flash, fading out 0.15 m from the lantern centre, so the abdomen and wing tips catch the light like a small point light without a scene light. On top, the body shows 30 % of its own colour at night, so its shape never reads black.

The flash scales the lantern's emissive, the self light, the shell and the halo. The halo is two gaussian falloffs worked out in the fragment shader, cut to the quad's circle. No bloom and no lights. Shell and halo fade out from 25 m to 45 m from the camera, so far meadows don't sparkle through the fog.

Fireflies show at night (`nightFade` with `FIREFLIES.night`) and hide in winter. They drift up and away from Inyo like butterflies, with a 3 m scare radius.

## 6. Debug

`World` > `Butterflies` and `World` > `Fireflies`: visible, active radius, counts, scare radius, height and distance, material, reset. Fireflies add `Glow`: lantern, self light, body lift, shell size and strength, halo size and strength, ember.
