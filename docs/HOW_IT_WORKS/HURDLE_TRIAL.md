# Hurdle trial

The Venom Arrow's trial in the Green region. Riding Horo, Inyo jumps ten hurdles in any order before time runs out. `Game/Systems/HurdleTrial/HurdleTrial.ts` runs it, `HurdleMesh.ts` draws the hurdles, `HurdleBodies.ts` holds their colliders, `StartGate.ts` the gate and `FinishFlag.ts` the flag; `Config/hurdleTrial.ts` holds every value.

## Concepts used

- **Route puzzle**: the order is free, but only one order is clearly fast.
- **Swept plane test**: a hurdle counts when the line Horo made this frame crosses the bar while he jumps, so speed never skips one.

## 1. Course

- **Field**: 86 by 68 m centred on (95, 0), turned 195°, with under 2 m between its lowest and highest ground. The start gate is at its east end, the flag at its west end.
- **Clearing**: the field was forest. Trees, crowns and bushes on it, some rocks and the apples of the cut trees were taken out of the baked placement files, its cells opened in `nav_grid.bin` and its canopy faded out of `forest_cover.bin`. A new bake of those files must clear it again.
- **Hurdles**: 4 m wide with the bar's top at 0.82 m, under the 1.05 m Horo clears (`HORSE.jump.clears`). They can be jumped from either side. Every hurdle has at least 9 m of field before and after it and stands at least 15 m from the next.
- **Navigation**: the hurdles, the gate's posts and the flag are blocked in both nav grids, so animals and a called Horo go round them.

The layout came from a search over random fields, scored by the best order's length and by how far behind the next orders fall. The chosen one was then ridden in a simulation with Horo's real speeds, turning and stamina:

| Order                        | Time ridden perfectly |
| ---------------------------- | --------------------- |
| Best                         | 24.0 s                |
| Next best few                | 25 to 27 s            |
| Always to the nearest hurdle | about 32 s            |

`timeLimit` is 50 s: about 26 s of room on the best route and 18 s when riding to the nearest hurdle each time without a mistake. The angles were then eased so the best route has no turn past about 120°. His stamina holds about 26 s of gallop, just over one perfect run; holding gallop through a slower one empties him, and he needs more than a trot to jump.

## 2. Run

The start is a gate with a START banner, high enough to ride under. Within `guideNear` of it the objective panel (`UI/Objective`) shows the trial instead of the shrine keys and says the next step, and the key for it shows beside the actions: Horo locked (win the ring trial), Horo away (`X` Call Horo), Horo beside her (`F`), ride to the gate, or the rules and `E` once she sits on him at the gate. `HurdleTrial.guide` names the step and `FIELD_NOTICES.hurdlesGuide` holds the words.

`E` starts a large 3, 2, 1, GO in the middle of the screen (`UI/TrialCountdown`) with the controls locked, then the clock runs. The timer (`UI/RaceTimer`) has its own HUD region, `race`, at the top centre above the notices, set in the title font; it turns red under `urgentUnder`; the count (`UI/TrialCount`, shared with the ring trial) shows under it. From the countdown until the result is answered `Hud.isRacing` hides everything else: hearts, objective, minimap, calendar ring, gear menu, tool slots, lessons and pet prompts. Horo's stamina wheel, short notes and the Restart prompt stay.

A cleared hurdle flashes, turns gold (`gilding`, `Shaders/Patches/HurdleGold`), keeps a soft glow and plays the next note of the scale. The tenth stops the clock and wins the run at once. The flag is no finish line; it marks where the chest stands.

The run fails when time runs out, when she gets off, or when she leaves the course by more than `areaMargin`.

Both ends of a run lock the controls and show `UI/TrialResult`: won or failed, why, hurdles cleared and time. After a failure `E` rides again and `F` leaves; after a win `E` continues and `F` rides again. The buttons can be clicked, and `Esc` leaves. Riding again (`HurdleTrial.retry`) fades to dark, puts Inyo on Horo at the gate with full stamina (`Horse.rideFrom`) and goes straight into the countdown. `E` during a run restarts it the same way. A run ended by falling or by travelling away shows only a note.

After a win the trial can be ridden again as often as she likes, from the result screen or at the gate. The fastest win is saved (`hurdles.best`) and shown on the result screen, beside the title in the objective panel and on the flag: `FlagCloth.ts` draws a plate with the time over the cloth's art on a canvas. Seen from behind, the shader mirrors the plate's part of the texture (`uPlate`), so the time reads right from both sides.

## 3. Reward

A sealed chest (`greenVenom` in `Config/chests.ts`) stands 1.6 m in front of the flag, under its cloth. `completed` unseals it, and the unsealed ids are saved with the chests. It gives the Venom Arrow. The Green Shrine no longer gives an arrow (`SHRINE_HALLS.green.arrow` is null); a save that already owns the Venom Arrow keeps it.

## 4. Model

`models/hurdleTrial/hurdle.glb` holds `hurdle`, `start_gate`, `start_banner`, `finish_pole` and `finish_flag`. The hurdle, the gate and the pole share one 512 px WebP texture; the banner and the cloth have small ones of their own. The cloth is drawn double sided and waves in the vertex shader (`Shaders/Patches/FlagWave`). The cloth receives no shadows: the shadow map holds it flat, so its own shadow would run over the folds as dark strips. All ten hurdles are one instanced draw, with the ring trial's per-instance glow patch.

The debug panel (Systems, Hurdle trial) has a button to the start and one that wins the trial.
