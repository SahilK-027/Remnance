# Sky

## Concepts used

> [!NOTE]
> - **Dome on the far plane**
> - **Shared sun and moon chunks**
> - **Cube-face star grid**
> - **Baked cloud noise**

`World/Sky/Sky.ts` owns the sky dome, the sun, the moon, the stars and the clouds. It follows the camera every frame, so the sky never gets closer.

## Dome on the far plane

The sky sphere's vertex shader sets depth to the far plane, so the sky is drawn behind everything whatever the sphere's real size. It fades from horizon colour to sky colour by view height.

## Shared sun and moon chunks

The sun disc and its glow are in `Shaders/Chunks/sun.glsl`, the moon disc, terminator and glow in `moon.glsl`. The sky and the clouds include the same chunks, so the sun behind a cloud lights it from the same spot the disc is drawn.

`Sun.ts` turns the hour into a direction and a glow colour (orange near the horizon, pale at noon). It also owns the sun mesh: an unlit warm-white sphere 2,040 m out along that direction, sized to cover the sky disc. It draws over the disc and is the light source for god rays ([POST_FX.md](POST_FX.md)); it hides with the disc. `Moon.ts` places the moon opposite and picks its phase from `dayCount`; the alpha texture `moon_alpha.webp` cuts the disc.

The sky slowly turns (`rotationSpeed`), carrying stars and clouds with it.

## Cube-face star grid

Stars are placed per cell of a grid on each face of a cube around the camera. Each view direction finds its face and cell and draws at most one star there. A cube face has no pole, so stars are spread evenly over the whole sky, with no bunching overhead. Stars twinkle by a per-cell phase and fade in only at night (`nightFade.ts`).

## Baked cloud noise

The clouds dome sits at 0.82 of the camera far plane (`depthShare`), inside the sky, and writes no depth.

Cloud shapes come from `sky_clouds_noise.bin`: a 512 × 512 RG texture of tiling fractal noise, period 8. R is 5 octaves (body), G is 3 octaves (warp). One texture read replaces 8 noise calls per pixel. Coverage, scale and floor are uniforms.

Clouds drift along the prevailing wind, faster as the sustained wind rises ([WIND.md](WIND.md)). Drift wraps every 2 tiles, because the warp is read at half scale and would jump at one.

## Sky events

The moon shows the phase of the calendar night, and on a Blood Moon swaps to a red texture and glow; the aurora is drawn inside the sky shader. Both are scheduled by the calendar ([SEASONS.md](SEASONS.md)).
