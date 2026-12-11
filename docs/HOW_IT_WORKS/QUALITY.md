# Quality

The game is fill-bound, so the main lever is the pixel ratio. A quality tier caps it, and picks how far grass and ground cover reach. `Core/Quality.ts` owns the choice; `Config/quality.ts` holds the values.

## Concepts used

- **Pixel ratio cap**: the canvas draws at the screen's pixel ratio, but never above the tier's cap. Halving the ratio quarters the pixels shaded.
- **Supersampling**: Ultra multiplies the screen's ratio by 1.5 before the cap, so a 1:1 monitor still renders above its own resolution.

## 1. Tiers

| Tier   | Pixel ratio cap | Foliage |
| ------ | --------------- | ------- |
| low    | 1.0             | near    |
| medium | 1.4             | normal  |
| high   | 1.7             | far     |
| ultra  | 2.0, ×1.5       | far     |

`Viewport.setDprLimit` applies a tier live; it resizes the renderer, post-processing and the world.

## 2. Foliage reach

| Reach   | Grass disc | Grass LOD | Grass tile |
| ------- | ---------- | --------- | ---------- |
| near    | 11 m       | 7 m       | 34 m       |
| normal  | 13.5 m     | 9.5 m     | 34 m       |
| far     | 16 m       | 12 m      | 34 m       |
| veryFar | 19 m       | 14 m      | 40 m       |

Very far keeps the blade spacing, so the larger tile holds 589 blades per side and the 19 m disc fits; changing to or from it rebuilds the blade tile. Ground cover fades over the same share: its 26 m radius scales by the grass disc over 16 m, never above 1.

Foliage is its own choice. On `auto` it follows the tier.

## 3. Auto

On `auto` the tier starts from a guess, or from where Auto settled in an earlier session.

**Guess** (`Utils/gpuTier.ts`): the GPU name WebGL reports.

- Software renderers, integrated Intel and Radeon, mobile GPUs: low.
- Apple silicon by chip: M1/M2 low, M3/M4 medium, M5 and later high; Pro one tier up; Max and Ultra high.
- NVIDIA, AMD and Intel Arc discrete cards by model number and generation; laptop parts one tier down.
- Unknown: medium.

Then the machine: under 5 cores or under 5 GB of memory caps it at low, and a screen above 9 million backbuffer pixels drops one tier.

**Watch**: in play (Inyo loaded, not paused, tab visible) Auto counts animation frames in 4 s windows. A window under 45 fps drops one tier and saves it as the measured tier. The window after a change is skipped. Three windows at 45 fps or more end the watch, and so does a slow window on low.

A fixed tier stops the watch and is saved as chosen.

## 4. Save

`settings` holds `quality` (`auto` or a tier), `measuredQuality` (only on `auto`) and `foliage`. `Game` writes them whenever the quality changes.

## Debug

`Core` > `Quality`: tier and foliage choices, the tier and reach in use, pixel ratio, GPU name, guess, measured tier, whether Auto is watching and the last window's fps. Reset returns to `auto`, foliage `auto`, and forgets the measured tier.

`Stats` shows the GPU time of each frame in ms, from a timer query (`Core/GpuTimer.ts`, `EXT_disjoint_timer_query_webgl2`). The timer only exists in debug mode. Results arrive a few frames late, so four queries stay in flight; a frame the GPU flags as disjoint is dropped. Where the extension is missing (Safari), Stats says so.

## Browser console

`Utils/gameConsole.ts` writes the only console output in normal play, never per frame. At boot, `consoleBanner` prints the gold REMNANCE ASCII logo, then one card per entry in `CONSOLE.sections`: a greeting, socials, source code, debug mode, the libraries it is built with, teachers and music. A section line is plain text or a `[label, value]` pair, and pairs line up in a column. Every card goes through `consoleCard`. When loading finishes, `consoleSetup` prints a YOUR SETUP card the same way: quality tier and whether Auto picked it, the GPU name made readable by `gpuLabel`, render scale and screen size. When Auto steps a tier down, `Quality` emits `lowered` and `consoleNote` prints a tagged line.
