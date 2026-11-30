# Fog

## Concepts used

> [!NOTE]
> - **Global shader chunk override**
> - **Height fog with two falloffs**
> - **Sky-matched colour and aerial perspective**
> - **Per-vertex fog**
> - **Deep woods interior**
> - **Canopy shade**

`World/Fog/Fog.ts` owns one set of fog uniforms that every lit material shares.

## Global shader chunk override

`Fog.install()` replaces three.js's `fog_pars_*` and `fog_*` chunks with `Shaders/Fog/`. Every material compiled with `scene.fog` set gets the custom fog. `attach(root)` wraps each material's `onBeforeCompile` to add the shared uniforms, so one uniform write per frame reaches every material.

Fog is a cost on every pixel of the scene, so its maths stay cheap.

## Height fog with two falloffs

Fog thins with height. Scatter (the fog's own colour added) and extinction (the scene dimmed) each have a density and a falloff, so fog can glow in valleys while distant peaks stay clear. The integral along the view ray is closed form; the camera's own height factor (`uFog*CameraAtten`) is computed once per frame on the CPU.

`fogStartDistance` keeps the first metres clear. `fogCeiling` and `fogCeilingFade` cap the fog layer.

As the camera climbs above `climbStart`, both falloffs stretch, so a summit sees more of the island. Fog density also eases down with the player's height on the island (`altitude`).

## Sky-matched colour and aerial perspective

Fog colour follows the sky gradient for the view direction (`skyMatch`), so the fog at the horizon meets the sky with no seam. Far objects also lose saturation (`aerialDesat`) and pick up an air term (`airDensity`, `airStart`, `airMax`) that grows with distance, not height.

Looking toward the sun, inscatter colour moves toward white and the sun's glow.

## Per-vertex fog

Grass, bush leaves and tree leaf cards define `FOG_PER_VERTEX`: the fog maths run per vertex and are interpolated. They are small and dense, so the difference does not show and the fragment cost drops.

## Deep woods interior

`interior` reads the deep-woods channel (B) of the forest cover texture under the player and eases toward it (`response`). It fades out once the player is 6 to 16 m above the ground. Inside, fog starts closer, scatters more and darkens, and the key and fill lights dim.

## Canopy shade

Near forest (any deep cover within `nearRadius`), `uCanopyAmount` eases to 1 and the shader shades the ground under tree crowns, with moving sun flecks when the sun is up. Away from forest it eases to 0 over a couple of seconds, so it never pops.
