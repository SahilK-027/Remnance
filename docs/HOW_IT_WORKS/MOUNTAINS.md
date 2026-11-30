# Mountains

A snow-clad range ringing the island, far out past the sea. Inyo never reaches it, so it is a backdrop only: no colliders, no shadows.

## Concepts used

- **Aerial perspective**: far things lose saturation and contrast before they fade into the sky, so distance reads without a fog blanket.
- **Early depth rejection**: opaque meshes drawn later skip any pixel a nearer mesh already covered, before the fragment shader runs.

## 1. Mesh

`mountains.glb` sits in world space at the origin, with no transform to apply. It keeps every face that turns toward the island:

- A face goes only if it faces away from every point of the island cylinder (radius 460 m, heights −4 to 150 m). The facing test is linear in the eye position, so checking the rim circles at both heights covers the whole cylinder.
- A ray from the island always reaches a front face first, so dropping only back faces opens no hole.
- The rest is simplified to within 0.75 m of the original surface, with the cut edges locked so the silhouette holds. Ridge lines move by at most that much.
- Draco quantizes all sectors on one shared grid, so the seams between sectors line up.

10,771 triangles in 8 angular sectors around the origin, one mesh each. Sectors behind the camera fail the frustum test and are not drawn.

The material is single sided: every kept face points at the island.

## 2. Draw order

The meshes have `renderOrder` 1, so they draw after the terrain, trees and rocks. Peak pixels already hidden behind the forest fail the depth test and skip the fragment shader.

## 3. Snow and rock

`Mountains` patches a Lambert material (`Shaders/Patches/Mountains/`). It replaces the diffuse colour after `color_fragment`, then lighting runs as usual.

- Steepness is 1 − world normal height.
- Break-up comes from a baked 64³ tiling fbm cube (`mountain_noise.bin`, R8), read twice: at `noiseScale` and at `detailRatio` × that.
- Snow takes the steeper faces once steepness plus the noise passes a threshold set by `coverage`. Flatter shoulders and ridge tops show rock.
- Snow is lit or shaded by the detail noise and turns to shadow snow on near-vertical faces.

## 4. Haze

On one ramp from `near` to `far` (by distance to the camera), raised to at least the base band:

1. Saturation bleeds toward grey (`desaturate`).
2. Brightness is pulled toward the haze brightness (`flatten`), so bright snow stops popping.
3. The colour mixes toward the haze colour (`strength`). Sun-facing slopes take the warm colour, scaled by `warmth` and only while the sun is low.

The base band fades low slopes (under `bandLow` to `bandHigh` metres) into the haze, so the range sits in the air instead of floating.

With `followAtmosphere` on, the haze colour each frame is the fog colour mixed 40% toward the horizon colour. Scene fog still applies on top.

## Debug

`World` > `Mountains`: triangle count, Snow, Haze, `material`, Reset.
