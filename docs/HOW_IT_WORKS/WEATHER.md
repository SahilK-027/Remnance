# Weather

Each season has its own weather. `World/Weather/Weather.ts` owns the effects and switches them when a season transition completes ([SEASONS.md](SEASONS.md)).

| Season | Weather                                                  |
| ------ | -------------------------------------------------------- |
| spring | mist                                                     |
| rain   | rain showers, puddle splashes, lightning, rainbows, mist |
| autumn | falling leaves, mist                                     |
| winter | snowfall, snow cover, frozen water, mist                 |

## Concepts used

- **Particle wrap**: rain and snow live in a fixed column around Inyo. A particle that leaves the column re-enters on the far side, so the column never empties as she runs.
- **Swap-remove pool**: splash droplets live in the first `count` slots. A dead one swaps with the last live one, so the live range stays packed.
- **Billboards**: mist planes face the camera every frame.

All timings in game hours follow the day clock; the rest are in real seconds.

## 1. Showers

`Shower.ts` is the timing both rain and snow share. While its season allows it, a shower waits 2 to 7 game hours, then falls for a rolled duration. The particle count ramps toward the shower's peak at 800 per second and back to 0 after it ends.

**Rain** (`Rain.ts`): up to 3,000 line streaks 0.3 m long, falling 15 to 20 m/s in a 40 m column. The colour is the fog colour, mixed 40% toward the key light, raised 1.5× and capped at 0.9 per channel. The peak is 1,000 plus 1,000 per 5 game hours of duration past 2.

Rain intensity (count over 3,000) goes to water ripples, wet terrain and the wind lines. A starting shower sets the wind's rain share to 0.7; it drops to 0 when the shower ends.

**Snow** (`Snowfall.ts`): up to 4,000 points falling 0.8 to 1.1 m/s, drifting with a tenth of the wind. The flake is a radial falloff in the fragment shader. A shower lasts 3 to 8 game hours; 30% are heavy (1,000 to 1,500 flakes), the rest light (500 to 1,000). Brightness follows the day: from 0.18 at night to 1 when the fog is bright and the key light strong.

## 2. Splashes

`Splashes.ts`, while it rains. Each footstep (every 0.45 s) throws 12 to 22 droplets, fewer when walking than sprinting. A jump schedules a bigger splash where Inyo lands, 1.45 s after a standing jump or 0.65 s after a running one. Droplets are instanced spheres with gravity and drag, shrinking over 0.4 s.

## 3. Rainbow

`Rainbow.ts`. An arc 190 m in radius, placed 300 m ahead in the direction Inyo faces and kept there relative to the camera.

It can only show from 14:00 to 18:30 in the rain season, at most twice a year. A chance (30%) is rolled when the window opens or when a shower stops inside it. On the last rain day the first rainbow of the year is certain. It lasts 1 to 3 game hours and fades in and out.

The vertex shader pushes every vertex along its view ray to 1,000 m: the arc keeps its shape on screen but sits behind every tree and hill. It dims after 17:30, loses up to 55% in full rain, takes the key light's hue and fades into the haze near the horizon.

## 4. Lightning

`Lightning.ts`. Every 35 to 80 s in the rain season a bolt strikes 150 to 260 m away, in a 160° arc ahead of Inyo. The main strand is a midpoint-displaced path from 70 to 110 m above the ground; 2 to 4 branches fork off it. Each strand is three camera-facing ribbons (outer glow, inner glow, white core), all in one mesh.

The fragment shader reveals the strands top-down over 0.16 s, branches starting when the main strand passes their fork, then fades them over 1 s. A new bolt waits until the last one is gone.

## 5. Mist

`Mist.ts`. Up to 85 camera-facing planes drift low among the trunks (2.5 to 4.5 m above ground) in a field centred a little ahead of the camera. Each season sets per day phase how many planes show, the field radius and the opacity (`mist` in `Config/seasons/<season>.ts`).

- Planes follow the prevailing wind, with a slow meander so neighbours bend together.
- One that leaves the field re-enters at the opposite edge with a small random turn.
- The shader patch (`Shaders/Patches/Mist`) builds coverage from two scrolling samples of the mist texture, fades planes near the camera, at the field edge and against open sky, and pulls the colour toward the sky gradient behind it.
- The colour is the day preset's `mistColor`, mixed 70% toward the fog colour.

## 6. Falling leaves

`FallingLeaves.ts`, in autumn. Every 0.45 s the shown leafy trees (birch, apple, cherry) within 45 m are collected with their canopy top and crown radius (`Trees.collectLeafEmitters`). Leaves spawn in a crown and flutter down with the wind.

- The count follows the wind, from 240 in calm air to 880 in a full gust, and at most 14 per tree in reach.
- On land 30% settle and fade after about 9 s; the rest vanish. Every leaf that reaches water floats for about 16 s, drifting with the wind.
- Each leaf takes the crown palette of the tree it falls from (TREES.md section 9), live with the season blend: a random point along its shadow, mid and highlight ramp, biased to the lit end, nudged warmer or cooler by up to 10 % and brightness ±10 %. A tree with no palette takes the season's needle ramp instead (`needleRamps`: green in spring and rain, ochre in autumn, frosted in winter); `Weather` hands the season over with `setSeason`.
- Leaves are lit like the crowns: the scene's ambient and directional light colours, scaled by a luminance curve and normalised to their hue, then tone-mapped and fogged, so a leaf matches its crown by day, at night and in rain.

**Leaf burst.** `LeafBurst.ts` is a pool of 16 leaves on the falling-leaf material and paint, used in every season. A shaken crown (TREES.md section 9) drops 3 to 4 leaves within 0.8 m of the hit, coloured from the nearest crown palette. They flutter down, lie on the ground, fade, and the `Points` hide once the last one is gone.

## 7. Winter ground

In winter the snow cover is on ([TRAILS.md](TRAILS.md)) and the water freezes: the ice ratio ramps to 1 at 1 per second, and back to 0 when winter ends.

## Debug

`World` > `Weather`: the season, ice ratio, and folders for rain and snowfall (state, count, timers, Start, Stop), rainbow (Show, Hide, count), lightning (Strike), mist and falling leaves. Reset stops every effect, clears the rainbow count and applies the current season again.
