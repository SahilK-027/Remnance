# Post-processing

The frame goes through the `postprocessing` library: an `EffectComposer` draws the scene into a half-float target, then one `EffectPass` runs every effect in a single fullscreen shader. `Game/PostFx/PostFx.ts` owns it; `Config/postFx.ts` holds the values.

## Concepts used

- **HDR target**: half floats keep colours above 1, so the sun disc stays bright until tone mapping rolls it off.
- **Merged effect pass**: the library joins all effects into one shader, so the frame pays one extra fullscreen draw. An effect switched off gets the `SKIP` blend and drops out of that shader.

## 1. Effect order

Bloom, sprint blur, god rays, Neutral tone mapping, colour grade. The god ray effect joins once the sky is loaded (`attachSun`), which rebuilds the pass.

`Renderer.beginFrame` resets the draw stats once per frame, so the Stats panel counts every pass together.

## 2. Bloom and god rays only with the sun in view

Both run only while the sun mesh is within 4 of its radii of the view. Otherwise their passes are skipped (`active` false) and they blend as `SKIP`.

## 3. Bloom

`SunBloomEffect`: mipmap blur with two levels, luminance threshold 2 with 0.5 smoothing, intensity 0.075, screen blend. In practice only the sun disc passes the threshold.

## 4. Sprint blur

`SprintEffect`, shader `Shaders/PostFx/sprint.frag`. While Inyo holds sprint and moves on land, the strength eases to 1 (3.5/60 of the gap per 60 Hz frame), and back to 0 after. At full strength:

- The camera field of view widens by 6°.
- The screen edge blurs along lines from the centre with a 6-tap Gaussian. The clear centre shrinks from 0.62 to 0.38 of the screen height, the full blur from 0.98 to 0.78.
- Below a quarter strength the edge only smears slightly.

The blur is added as a change on top of the incoming colour, so bloom carries through it.

## 5. God rays

`SunGodRaysEffect`, the library's `GodRaysEffect` on the sun mesh ([SKY.md](SKY.md)). The mesh is drawn against the scene depth, so terrain, mountains, trees and the cloud dome hide it. For that light mask the mesh takes the sun's colour of the hour; on screen it stays warm white.

The mask is blurred (large kernel) and marched at half the screen size: 60 samples, density 0.92, decay 0.95, weight 0.15, exposure 1, capped at 1, screen blend.

## 6. Tone mapping

Neutral, at the renderer's `toneMappingExposure`: 1.75 times the day blend below.

## 7. Grade

`ColorGradeEffect`, shader `Shaders/PostFx/grade.frag`, after tone mapping.

The sun height splits the day into shares: day (sun above 0.15 to 0.55), night (below -0.12 to 0.08) and golden hour for what is left. Exposure, saturation and contrast each blend their day, golden and night values by those shares.

- **Split toning**: shadows take the sky colour, highlights the sun glow colour. Both tints are scaled to unit luminance first, so they shift hue, not brightness.
- **Saturation** around the luminance, then **contrast** around 0.4.
- **Vignette**: corners darken by 10%.

## Debug

`PostFx`: Stages switches each effect on or off (`enabled` off draws the scene straight to the screen), whether the sun is on screen, the sprint strength, exposure, and folders for bloom, god rays (blur, resolution, sun fog), sprint and grade (per day share). Reset restores the config.
