# Wind lines

Faint ribbons of moving air that sweep past Inyo along the wind. Ambient only, never meant to catch the eye.

## Concepts used

- **Ribbon**: a strip of quads along a path, widened sideways in the vertex shader so it always faces the camera.
- **Premultiplied add**: blend `One, OneMinusSrcAlpha` with alpha 0, so the ribbon only adds light and never covers the scene.

## 1. Gusts

A timer in `update` counts down on the game clock. When it runs out, one gust may spawn, then the next wait is drawn from the interval range, divided by √(speed / 3.5) (held to 0.4–1.5) and by the roughness factor.

- The spawn chance rises from 0 at speed 0.5 to 1 at speed 1.5.
- A gust is a braid of 1–3 strands, more with stronger wind. Sustained speed past 7.5 is a storm: 4 strands, a pool of 8.
- The path starts upwind, so its head sweeps past within `spawnRadius` of Inyo. It meanders, and the strands braid round each other.
- Path height follows the ground or water, smoothed three times so ribbons glide over bumps, plus 0.7–1.7 m.
- Width is the base `thickness` plus `thicknessGust` × the current gust.
- Strands start a beat apart, so the braid unrolls.

Idle lines are gathered into a reused scratch list, so a gust allocates nothing.

## 2. Ribbon

`WindLine` holds 120 points. A head runs along the path with a fading tail of `tail` × the path; the strip twists gently along its length. Fragments add soft streaks running downwind.

The colour runs fog first, then tone mapping and colour space, so far ribbons melt into the haze in the same space the scene is lit in. Negative channels from night fog are clamped, or the added light would subtract.

## 3. Air tint

`AirTint` gives the colour of visible air: near white, nudged toward the key light hue by `keyHue`, scaled from 0.15 at night to 0.85 in full sun, capped at 0.85 per channel. Day comes from the fog colour's luminance. At night the ribbon takes more of its own light (`envMixNight`) and keeps its opacity up, since the dark scene behind can't carry it.

## 4. Rough weather

Winter, rain or snow make gusts more frequent and give them more strands; the ribbons are longer, lower, wider and straighter. Rain and snow also grey and dim the tint. Winter comes from the wind's season; rain and snow come through `setWeather`, which nothing calls until weather exists.

## 5. Debug

`World` > `Wind lines`: interval range, duration, base thickness, max length and height, side spread, current duration, lines in flight, spawn a gust now, reset.
