# Water

`World/Water/Water.ts`, config in `Config/water.ts`, shaders in `Shaders/Patches/Water/`, panel `World` > `Water`.

One transparent Lambert plane at `WATER.level` (3 m) covers every lake, river and the sea. It draws the base colour, shore rings, rain splashes, winter ice, the mirror and the sun or moon glitter in a single pass, so open water costs one full-screen layer.

## Mesh

| Part        | Size                               | Purpose                       |
| ----------- | ---------------------------------- | ----------------------------- |
| Dense patch | 100 m, 192 × 192 segments (~0.5 m) | vertex wavelets near Inyo     |
| Four skirts | out to the terrain width (1024 m)  | flat far water, one quad each |

The mesh follows Inyo, snapped to the grid step so vertices never slide through the noise. The patch is pushed 27 m ahead along the camera's view, eased at `forwardBiasSmoothing`, so the detail sits where the player looks. The bias is capped at `fadeStart × 0.75`, which keeps Inyo inside the full detail radius mid-turn.

Wavelets fade to flat between `fadeStart` (36 m) and `fadeEnd` (48 m), before the patch edge, so the skirts meet a flat border and the T-junctions never crack.

The surface receives no shadow. It is see-through, so a shadow on it would double the one on the lakebed below.

## Clock

The water and the lakebed share one clock, `uBedTime` on the terrain material, advanced by `delta × bed.timeRate` (0.03 per second). Rings, wavelets, splashes, glitter and the bed refraction all move together at any frame rate.

## Depth

The terrain height texture (one texel per mesh vertex) gives the bed height under every pixel. `depth = level − height`; on land the depth is negative and only the base colour draws, which the terrain hides.

- **Colour:** shore colour and opacity blend to the deep ones by absolute depth, full at `colorDepthMax` (3.25 m). This is below river centre depth, so rivers darken too, not only the sea.
- **Rings:** use depth normalised over the whole column, from the level down to `seaFloor` (−4 m).

## Shore rings

Rings are iso-lines of depth, travelling toward the shore:

```
ring = fract((depth + noise × influence + time) × frequency)
```

- Depth here is a bicubic B-spline sample. Bilinear depth kinks the rings at texel corners.
- Rings draw only where the bed slopes. On a flat bed one depth covers a whole patch, and the band would flood it white.
- Two noise taps break the rings into strokes and fade the ones that sit in flat noise.
- Everything is skipped past `shoreMaskThreshold`, so open water pays nothing.
- The contact ripple age field bends rings offshore around anything standing in the water and parts them before they touch it.

Below `discardThreshold`, effect alpha is dropped to zero and only the base colour shows.

## Rain splashes and ice

- **Splashes** (`setRain`): Voronoi rings with per-cell timing; the share of live cells follows rain intensity.
- **Ice** (`setIce`): a solid shelf fused to the bank, angular floes that thin out with depth, and small chips between them. Depth under each floe's centre decides the whole floe, so a slab is never cut in half. Each floe grows in at its own moment as coverage rises. The camera-facing rim draws wider, so slabs read as raised blocks.

## Mirror

Fresnel uses a nearly flat normal; the full ripple normal would swing reflectivity patch by patch and read as an oil slick. Ripples only bend the mirror image and place the glints. The mirror fades in over `shoreFade` of depth and is held back under foam and ice. Without a mirror image (pass skipped or off), the reflection is the sky gradient along the reflected ray.

The mirror lookup uses the flat plane position, not the displaced one. A 0.3 m lift at grazing angles would move the image by metres in smooth sheets.

## Mirror pass

`World/Water/WaterReflection.ts` renders a low-resolution mirror image before the main pass, from a camera reflected in the water plane.

- **What it draws:** only objects tagged with `reflection.tag()`, which puts them on `LAYERS.reflection`. Terrain draws as one whole-map mesh at vertex step `lod.reflectionStep` (4), tagged with `tagOnly()` so only the mirror sees it; the LOD tiles stay out of the mirror. Also tagged: sky dome and clouds, rocks, trees, mountains, region fences, the dimmed light-wall glow, the boat and Inyo. `tag()` skips ripple caster masks (children on `LAYERS.ripple`), which would show as white silhouettes. Grass, bushes, flowers, the water and the sun mesh never draw. The sky dome already draws the sun disc; the sun mesh on top of it would take fog and show as a ring in the water. Lights sit on every layer, so the mirror sees the same lights as the main pass and every material keeps one program.
- **Size:** `scale` (0.25) of the drawing buffer per axis, never below `minCssScale` (0.35) of the CSS size, so pixel ratio 1 stays usable. 4× MSAA keeps ridges and trunks from shimmering as the camera turns; on a target this small it costs little.
- **Clip:** the near plane is tilted onto the water surface (three's oblique clip), lowered by `clipBias` (0.1 m) so the bank just under the waterline still mirrors.
- **Skip:** no redraw when the camera is under 5 cm above the surface, or when no water cell lies inside the horizontal view wedge within `maxDistance` (320 m). The wedge test reads a 64 × 64 water mask built once from the height field. While skipped, the water falls back to the sky gradient.
- **Fog:** the fog rebuilds world position from `uFogViewInverse`, so the pass swaps in the mirror camera's matrix and restores it after. Camera height fog attenuation keeps the real camera's value; from below the surface the height integral would read several times too dense.
- **Stars:** off during the pass. At this resolution each star is one bright texel that ripple distortion would smear into a crawling sparkle.
- **Shadows:** the main pass's maps are reused, never redrawn.

The water samples the target with the same 4-tap B-spline as the depth, which hides the magnified texel grid.

## Glitter

A narrow path of short dashes runs from under the sun or moon toward the camera:

- **Column:** a bearing window around the light's direction.
- **Reach:** a loose flat mirror highlight, so the path stretches along the view.
- **Dashes:** noise stretched across the light bearing, sampled with explicit gradients so the mip choice stays stable inside branches.

Dashes thinner than a pixel fade by footprint; far off, a soft sheen carries the path.

Sun and moon crossfade: the sun's weight is its rise smoothstep, the moon's is its own rise × its opacity × (1 − sun weight). Intensity is the weighted sum, and direction and colour blend by the sun's share, so the glitter never pops at dusk or dawn.

## Contact ripples

Toon strokes take the shape of whatever stands in the water. Three passes run in a 32 m square that follows the focus, snapped to whole field texels so the field never smears when it moves:

1. **Mask.** An orthographic camera looks straight down at the main scene with only the `ripple` layer on. Its near and far planes sit `sliceBand` above and below the surface, so only the slice through the waterline lands in the 512² target, white on black.
2. **Age field.** A ping-pong pass in half floats keeps a ripple age per texel: 0 on the outline, 1 in still water. Each texel takes the cheapest of its 3×3 neighbours plus the travel cost, then ages by the frame delta. Diagonals cost √2, so fronts stay round. Ages live in the world, so a moving caster leaves a trail.
3. **Draw.** A Lambert quad 0.12 m over the water replaces its diffuse colour with the strokes, so they take the same light, fog and night as the water. Two layers: thin contact strokes that lap off the outline and pinch to points with noise, and sparse flecks that drift outward and thin with age.

A caster brings its own mask mesh on the `ripple` layer only. Lily pads and flowers share their geometry and instance matrices with a white unlit copy that carries the same float patch, so the cut follows the pads as they drift. Nothing is moved between scenes. Plain models (the boat, the oar) call `ToonRipples.addCaster`, which hangs a white copy of each visible mesh under it, so the cut moves with the model and with whatever it is parented to.

A moving boat owns the water behind it. `setDirectionalCut` takes the boat's position, its direction of travel and a strength; strokes behind the boat fade by that strength, over a band from 1 m behind to 2 m ahead. The wake drives the strength from its smoothed speed, so the cut eases in under way and the full field returns at rest.

The water reads the same field through `uContactField` and `uContactRegion` to bend shore rings around casters.

## Spray

`WaterSpray` holds up to `spray.maxDrops` lit drops in one instanced mesh. `burst` throws a handful up from the surface; they fall under `gravity`, stretch along their flight and vanish at the water level. Horo's hooves use it ([HORSE.md](HORSE.md)).

## Waterline

Inyo gets a lapping band where the body meets the surface. The level wobbles by two sine octaves, and `foamSharpness` blends a soft gradient into a crisp toon edge. The band is laid into the diffuse colour with its normal bent to straight up, so it is lit like the water.

Below the surface, the final colour is tinted and darkened over `transition` metres. Lilies get the tint alone. World height comes from `modelMatrix × instanceMatrix`, so instanced meshes tint at their real height.

Patches chain onto a material's existing `onBeforeCompile` through `extendShader` and add a suffix to its program key, so they stack on the hurt flash and the lily float.

## Under the surface

When the camera dips below `WATER.level` over ground lower than the level, `FluidVeil` (shared with the shrine lava and poison, see [SHRINES.md](SHRINES.md)) fades a full-screen murk over the view, from the underwater tint toward `colorDeep` with depth, at `WATER.underwater.veil` opacity (0.35). The murk is lit like the world around it: each frame `Water` compares the luminance of the current fog colour with the midday fog colour and multiplies the veil by that share, never below `nightLight` (0.12). Midday water is full tint, dusk about half, night a dim navy instead of glowing sky blue. Shrine veils keep full light. `Game` feeds `Water.viewFrom` the camera position and the ground height under it after the camera moves; inside a hall the veil fades out.

## Panel

Colours and opacities, mirror pass settings (on/off, scale, update interval, max distance, whether it drew this frame), mirror look and glitter, shore rings, contact ripples, waterline and underwater tint, surface detail (wavelets and streaks), rain splashes and ice, a wireframe toggle and the `material` dropdown. Reset restores every value, clears rain and ice and turns wireframe off.
