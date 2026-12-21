# Landing dust

## Concepts used

> [!NOTE]
> - **GPU-integrated particles: the CPU writes a puff once, the vertex shader moves it**
> - **Hard cel cutouts shaped in the fragment shader, no soft alpha**
> - **Exact ground colour from a 1×1 render of the terrain shader**

`World/Dust/LandingDust.ts` owns the triggers and the burst. It drives three shapes: `DustPuffs.ts`, `DustRings.ts` and `DustCrowns.ts`. `GroundColor.ts` reads the colour of the ground. Numbers live in `Config/landingDust.ts`; shader patches in `Shaders/Patches/LandingDust/`.

## 1. When dust kicks up

- **Jump clips.** The jump lift lives in the Hips bone, so the clip's feet-down frame is the cue. `Player` emits `jumped`, `Game` calls `onJump`, and a timer fires a light burst 1.3 s (in place) or 0.55 s (moving) later. It is skipped while swimming, in the boat, or within 0.4 s of a real landing.
- **Real landings.** Every frame off the ground (or gliding) adds to the air time and keeps the fastest downward speed. On touchdown after at least 0.25 s in the air, peak fall speed 6 to 18 m/s maps to strength 0.35 to 1. A slower touchdown after gliding gives 0.3.
- Feet under the water level plus 5 cm give no dust.

## 2. One burst

Strength 0..1 picks every size, count, speed and life between its config min and max.

- **Crown**, every burst: an open cylinder whose top edge is cut into scalloped lumps. It spreads outward, leans away from the feet, loses height on weak arcs so it splits into lumps, then lifts off the ground and tears into clumps.
- **Ground ring**, strength 0.35 and up: a flat lopsided band draped on the terrain that races outward and breaks into wisps.
- **Puffs**: cauliflower blobs, a seeded core plus 3 to 6 lobes, so no two share a silhouette. From strength 0.3 they gather into 2 or 3 clumps, each with a big lead puff. Past 0.55 on bare ground, fat slow billow puffs sit at the feet.
- **Wisps**, strength 0.45 and up: crescent strokes flung off the edge.

Dust slides along with 30% of Inyo's ground speed.

Horo's gallop uses `kick`: one to three puffs thrown back from the hoof, sized by his speed. Its colour comes from `LANDING_DUST.kick.colors` by ground type, not from section 4, as a colour read on every stride stalls the frame. `kick.amounts` sets the share of puffs that rise on each ground type: all on sand and snow, few on grass and under trees.

## 3. Puffs on the GPU

Puffs and wisps share one instanced quad pool of 96 slots, written round-robin. A spawn writes position, velocity, birth, life, size, seed, shape and colour once. The vertex shader places each puff:

```
position = spawn + velocity · (1 − e^(−drag · age)) / drag + ½ · rise · age²
```

It billboards in world space from the view matrix, so fog and shadows see the real position. A dead slot collapses far below the world and draws nothing. Each frame the CPU only advances `uTime`.

## 4. Ground colour

`GroundColor` places a tiny orthographic camera 20 m above the feet, looking down, that sees only the terrain tiles (`LAYERS.groundProbe`). It turns on the terrain material's `uAlbedoProbe` and renders one pixel into a float target. In that mode the terrain shader writes its unlit colour and `1 + grass` in alpha. So the dust matches the season, painted dirt, wet ground and photo sand exactly, and the grass share comes for free. One small sync read per burst.

- Snow is its own mesh, so the probe can't see it. Off cliffs, the snow mask from `snowCoverage.glsl` is sampled on the CPU from the perlin texture and blended in, times the snow fade.
- Fine dust is lightened 12%. The ring, crown and wisps are lightened 30% more as the bright crest.
- Grass holds the soil down. It shrinks the puff count (40%), speed, size (20%) and crown, and lifts puffs up to 8 cm, over the blades pushed aside around Inyo. On turf (grass over 0.5) there is no ring, no wisps and no billow.
- Inside a shrine hall the terrain is hidden, so dust takes a flat stone colour and nothing drapes.

All shapes are Lambert, as the terrain is, so day, night, fog and shadows match the ground. Each shape is two-tone: a lit band (×1.12) and a shade band (×0.8) of its colour.
