# Koi

## Concepts used

> [!NOTE]
> - **CPU swimmers with a shader tail wave**
> - **Schools switched on by distance**
> - **Huntable fish with a death cycle**
> - **Pickup dissolve**
> - **Respawn timers kept in the save**

`Entities/Koi/Koi.ts` owns the fish, their death cycle, arrows and pickups. `KoiSwim.ts` steers a living fish. Numbers live in `Config/koi.ts`.

## 1. Schools

103 fish in 10 schools from `koi_placement.bin` (rows `x, z, heading, phase, scale, pace, variant, school`). Schools sit in water 2.5 to 5 m deep, out to 5 m round the centre, on gentle beds, at least 50 m apart; the fish of a school start on a 3 m ring round its centre, which is also each fish's home.

A school swims and draws only while its centre is within 80 m of Inyo. One `InstancedMesh` draws every shown fish: each frame the CPU packs the shown fish into the first slots and writes their matrix, tail phase, tail swish and tint.

The model has one 16 px palette texture. Five tints multiply it into the five koi colours; each fish's baked `variant` picks one.

## 2. Swimming

Each living fish keeps a yaw and moves forward at 1.25 m/s times its own pace (0.8 to 1.2). Every frame, in order:

| Step   | What it does                                                                                                                                                            |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Flee   | Within 8 m of Inyo, turns away from her, faster the closer she is. If that heading runs into shallow water, it takes the open heading closest to it                     |
| Fear   | Fear follows closeness to Inyo at rate 6; at full fear the fish swims 8 times faster                                                                                    |
| Strand | Where the water under it is shallower than 2 m (1.5 m swim depth plus 0.5 m), it turns toward the deepest of 8 headings and holds that way out for 1.2 s, ignoring Inyo |
| Shore  | Otherwise it probes the bed 8 m ahead; shallow water or a slope over 0.2 there bounces the heading off the bed's normal. The slope probe runs every 6th frame per fish  |
| Home   | Always, even while stranded: past 24 m from home (60 % of the 40 m wander radius) the heading bends back toward home, harder further out                                |

Turns are capped at 2.4 rad/s times the fear speed-up. Height is 1.5 m under the water with a 0.1 m bob, kept 0.12 m above the bed and 0.05 m under the surface.

The tail wave runs in the vertex shader: vertices behind the middle sway sideways by `sin(z · frequency + time · speed + phase)`, weighted by how far back they are and by the instance's swish (1 alive, 3 while flopping, 0 dead).

## 3. Death cycle

| State    | What happens                                                           |
| -------- | ---------------------------------------------------------------------- |
| alive    | Swims                                                                  |
| dying    | 1.5 s rising to the surface and rolling belly-up                       |
| floating | Belly-up on the water with a small bob, for 120 s; Inyo can collect it |
| sinking  | 2.5 s sinking and shrinking away                                       |
| gone     | Collected or sunk, hidden; a collected fish waits 120 s                |
| carried  | In Shio's mouth, posed by him each frame, tail swishing hard           |

Shio takes a living fish with `grabFish` and puts it down with `dropFish`. Dropped on water it floats belly-up like a shot fish; dropped on land (`restY`) it lies on its side 0.06 m times its scale above the ground and fades in place when it sinks. While Shio swims, `setPredator` makes him a second threat: a fish beyond Inyo's 8 m flee radius flees him inside 4.5 m, at up to 3 times its swim speed, so he can still run one down.

A gone or sunk fish comes back swimming at its home. The first 2.5 s after the hit the fish flops: a fast roll that fades out, with the tail swishing hard; then the tail freezes. Dead fish keep their timers even while their school is far away.

## 4. Arrows

`Koi` is a huntable (ARCHERY.md). Only living fish of an active school can be hit, as a sphere of 0.22 m times the fish's scale. Any arrow kills one fish. The arrow seats through the fish's centre and rides the body until it is gone.

## 5. Collecting

Pressing interact within 3 m (flat) of a floating fish collects the nearest one, after the fallen beehive gets the key and before spring pads and the boat. `Koi` emits `caught` with the fish's variant for the inventory. The fish then dissolves bottom up over 0.8 s (`Systems/Pickups/PickupDissolve.ts`): a ragged cut line climbs the body with a warm glowing edge. On an instanced mesh only the instance in `uDissolveInstance` is cut.

## 6. Save

A kill keeps the fish's slot gone for 124 s of real time, a pickup for 120 s from then. `Koi.cooldowns` maps `koi:<index>` to the epoch ms each slot comes back; `Game` stores it in the save's `hunts` section, and a reload starts those fish gone for the time left. Wall-clock time keeps the timer running while the tab is closed.

## 7. Debug

Entities, Koi: fish, school, active school, shown and alive counts; swim and fear values; tail frequency, amplitude and speed; Respawn all; material; Reset.
