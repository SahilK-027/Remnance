# Day and night

## Concepts used

> [!NOTE]
> - **Preset blending**
> - **One `current` preset drives everything**

`World/Sky/DayNight.ts` keeps the clock. One full day lasts 10 real minutes (`realMinutesPerCycle`), so one game hour is 25 s.

## Preset blending

Four presets live in `Config/dayNight.ts`: night, dawn, day and dusk. Each holds sky, horizon, fog and cloud colours, the key, fill and back light colours and intensities, the environment intensity and the fog values.

Every frame `DayNight` blends the two presets around the current hour into `current`. Each change of phase takes `blendHours` (3) game hours, so at 05:30 the sky is half night, half dawn.

## One `current` preset drives everything

Nothing else reads the clock. `World.updateAtmosphere` passes `current` on:

- `Lighting.applyDayNight` sets light colours, intensities, `scene.environmentIntensity` and the shadow strength.
- `Sky` copies the sky, horizon and cloud colours.
- `Fog.update` reads the fog values.

`scene.environmentIntensity` is a plain number read at draw time, so changing it every frame recompiles no material.

`dayCount` goes up at midnight and picks the moon phase.

Editing a preset in the debug panel calls `invalidate()`, which rebuilds `current` straight away even with time stopped.
