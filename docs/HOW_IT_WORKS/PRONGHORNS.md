# Pronghorns

## Concepts used

> [!NOTE]
>
> - **One herd per region in an open meadow, baked**
> - **One skeleton for buck, doe and fawn**
> - **Herd centre with places, lookout, rests, night beds**
> - **Each animal reacts on its own delay**
> - **Watch, move off or bolt by Inyo's pace**
> - **Shared alarm, flee point with fallbacks**
> - **Never into water or over a cliff**
> - **Arcing turns, step-round turns, bend and head look**
> - **Herd members keep apart**
> - **Huntable, two arrows or one poison arrow**
> - **Wound shown by a health bar, a limp and blood drops**

`Entities/Pronghorns/Pronghorns.ts` owns the herds, streaming, hits, deaths and pickups; `PronghornBehaviour.ts` moves the herds and each animal. Numbers live in `Config/pronghorns.ts`. The rig, streaming, fear and dissolve are shared ([ANIMALS.md](ANIMALS.md)).

## 1. Herds

`pronghorns_placement.bin` holds 3 herds and 12 animals: 5 in region 0, 3 in region 1 and 4 in region 2. Each herd has one buck, one fawn and does for the rest. A home is the best spot in its region by open ground on the 15 m and 30 m rings, flatness and distance from deep woods, among spots that are dry, no steeper than 0.25, at least 25 m from a region border, 150 m from every shrine and with no deep woods on the 40 m and 80 m rings. Animals start within 6 m of the home on ground no steeper than the bake's slope limit.

## 2. Model

`pronghorn.glb` has one 38-bone skeleton, 12 clips and two skinned meshes, `PronghornBuck` and `PronghornDoe`, each with its own 1024 px atlas. Each body keeps one mesh and removes the other. A fawn is a doe at scale 0.6. The walk, trot and sprint clips carry root motion; it is read once for the clip's speed at adult size and then removed, and each clip plays at the animal's speed over that. The death clip's root slide is removed too, so the body falls where the holder stands; arrows ride the pelvis bone, so they fall with the body; the blood pool spreads under the middle of the pelvis and chest. The death clip always falls onto the same flank, so a mirrored copy is built at load (`Entities/Animals/mirrorClip.ts`): it samples the clip at 30 fps, reflects every bone's model-space pose across the plane between the left and right front legs, swaps each left bone with its right partner, and turns the result back into local tracks. On the killing arrow the flank facing Inyo is found from the live front leg bones, and the clip that leaves that flank facing up plays, so the arrows stay on top of the body. The turn clips' root swing is held at its first key, since the holder does the turning.

## 3. Herd life

| Part    | What happens                                                                                                     |
| ------- | ---------------------------------------------------------------------------------------------------------------- |
| Centre  | Drifts at 0.12 m/s to a new spot within 40 m of the home every 12 to 26 s                                        |
| Places  | Buck 6 to 10 m from the centre, does 2 to 6 m, fawn 0.8 to 2 m from its doe; each picks again every 15 to 35 s   |
| Graze   | Graze, idle or look clip for 4 to 12 s; a look round 35 % of the time                                            |
| Walk    | Over 2.4 m from its place it walks at 1.1 m/s, trots at 3.5 m/s past 10 m                                        |
| Lookout | One adult watches with idle and look clips only, for 20 to 40 s, and notices Inyo at 1.4 times the fear distance |
| Rest    | Every 90 to 210 s the herd rests 30 to 70 s; 60 % of the grazing animals lie down, never the lookout             |
| Night   | From 20:30 to 05:30 the herd beds down: 90 % lie down, the lookout stays up; 2 to 27 s after dawn the rest ends  |

No two animals change together. Each has its own reaction time: 0.2 to 2 s before it lifts its head to watch (the lookout at once), 0 to 0.6 s before it freezes at an alarm (the lookout and lying animals at once), and 0 to 10 s before it lies down or gets up.

## 4. Watching, moving off, bolting

Fear distance is 6 m still, 9 m walking and 22 m sprinting. Inside 1.9 times it the herd stops drifting and grazing and watches Inyo with heads up; standing still shrinks it, so she can stop and watch them graze from about 14 m. Inside the fear distance of any animal, or 1.3 times it for the lookout, the herd stops heads up for 0.8 to 1.6 s (the lookout half that) and then moves off:

| Trigger                                                                                        | Pace          | Flee point | Settles past |
| ---------------------------------------------------------------------------------------------- | ------------- | ---------- | ------------ |
| Inyo walking up                                                                                | trot, 4.5 m/s | 35 m       | 26 m         |
| Inyo sprinting (pace over 1.3), an arrow, or Inyo within 0.8 fear distances while it moves off | bolt, 9 m/s   | 80 m       | 60 m         |

A wounded animal bolts at 60 %, a fawn runs at 92 %. Eighteen headings round the full circle are tried for the flee point, each open at a quarter, half, three quarters and the end, with grazeable ground at the end; the score favours straight away, loses 0.6 per rad past 2 rad off it, 0.01 per m past 120 m from home and 0.05 per m the point sits above the herd, so herds run along valleys instead of up the hills round them. With nothing open it tries 65 % and 40 % of the distance, then home. Each animal runs to the flee point plus its place, its heading swinging up to 0.28 rad either side on two mixed waves, 1.6 times as wide when wounded, so the track weaves. A heading whose path passes within 15 m of Inyo, or closer than the herd already is, is skipped. The herd keeps its point until it gets there: a new one is picked once its middle is within 10 m of the point and Inyo is still inside the settle distance after 1.5 s, after 1 s if she gets inside the fear distance, within 0.5 s when an animal is blocked, and after 20 s at most. Reaching the point ends the bolt, so the herd settles against the calm distance from then on. With all animals past the settle distance for 2 s the herd settles there with a look round and drifts again from there.

## 5. Ground

Every step is checked 1.5 m ahead and at the step itself: inside the land ring, at least 0.6 m over the water, no steeper than 0.6 and in the herd's region 4 m round, so no step, shove or flee path reaches a region wall or climbs a mountain face. A blocked heading tries 0.5, 1 and 1.5 rad each side; with none open the animal stops, and one walking to its place takes the spot where it stands as its place and grazes there. Grazing and drift spots also need a slope under 0.45 and the same region 8 m round, and a drift spot needs the same open path from the herd centre as a flee point; a centre whose next step is not open picks a new drift spot.

Moving animals steer with `smoothHeading` and `turnToward` (2.5 rad/s, gain 2.5, build-up 5 rad/s², heading smoothing 0.3 s, 1.5 times while fleeing), so they walk an arc into a new heading ([TURNING.md](TURNING.md)). A standing animal more than 1 rad off where it wants to face steps round with the TurnLeft or TurnRight clip, at most a quarter turn per clip, the yaw easing in with a smoothstep over the clip; a short turn plays the clip faster, down to 60 % of its length. Less than 1 rad off, only the neck and head turn toward it. While the herd watches Inyo, each animal but the lookout stares for 1.5 to 3.5 s, then grazes or looks round for 4 to 12 s before the next stare; the lookout keeps watching. The spine, neck, head, pelvis and tail bend with the turn speed through `TurnBend`, the bend switched off while a turn clip plays.

After every animal steps, any two standing or moving members closer than 1.7 m times their mean scale are pushed apart along the line between them, each half the overlap, or the whole of it onto the one that can move when the other lies or is dead. A push that would land on ground an animal cannot cross is skipped.

## 6. Hunting

The hit test is two spheres of 0.42 m (scaled for the fawn) at the pelvis and chest bones. A poison arrow kills at once; every other arrow takes two. The first wounds: the herd bolts at once without the heads-up pause and a small blood pool spreads. The second kills: the death clip plays once and holds, the body is pitched to the slope, a full pool spreads, and the herd bolts. A sphere hit is then checked against the skinned body mesh from the arrow's segment to the far side of the sphere; an arrow that clips a sphere but misses the hide flies on, and one that meets it is seated there, the tip 0.14 m in. Arrows ride the body, wounded or dead. The body stays 120 s for Inyo to collect with E within 3 m, which dissolves it and emits `caught` with its role. It respawns near the home 180 s later, once Inyo is 90 m from the home; the save keeps `pronghorn:<index>` in `hunts`.

Kiro hunts pronghorn too, only the one Inyo aims at (KIRO.md). A herd reacts to whichever of Kiro or Inyo is nearer its centre, using the larger fear radius for Kiro. One he catches dies where it falls (Death and blood, as an arrow kill) and Inyo collects it.

## 7. Streaming

Herds switch on within 160 m of Inyo and off past 180 m. Mixers tick every frame within 60 m.

## 8. Wounds

A wounded animal gets a flat orange health bar 0.45 m over its head bone, its width the share of health left and shrinking from the right (`Entities/Animals/HealthBars.ts`, numbers in `Config/healthBar.ts`). It is one unlit sprite per wounded animal sharing one material, hidden on death and while the herd is streamed out. The wound heals: the bleeding stops 40 s after the last arrow and the animal is whole again after 300 s, the bar, limp and drops gone. While it moves, the stride has a bad leg: a stride is 1.6 m times its scale, the step loses up to 35 % on one half of it and the hips roll 0.07 rad with it. Every 0.5 to 2.2 m it runs it leaves a blood drop up to 0.35 m to the side of its track, a quarter of the time two (`Entities/Animals/BloodDrips.ts`): one instanced mesh of 64 quads on the blood pool shader, the oldest reused. Each drop carries its own seed, spread, dryness and fade in an instance attribute that stands in for the pool's uniforms, so it is the same uneven, glossy, drying blood as a pool, 9 to 22 cm times the animal's scale, spreading over 0.5 s, lingering 50 s and fading over the last 6 s. Drops stay out of the shared blood pool budget.
