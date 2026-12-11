# Kiro

## Concepts used

> [!NOTE]
>
> - **A wolf record moved by the wild wolves' body**
> - **One brain split by job: motion, follow, idle, defence, hunt**
> - **A slot at Inyo's right, a step back, paced along her heading**
> - **Walkable ground only: off it, she has a hold spot on the nearest walkable cell**
> - **Gaits picked by lag and her pace, with hysteresis**
> - **Warp: glow, dissolve into sparks, a spark arc, re-form**
> - **Defence by token: wolves pick Inyo or Kiro as their target**
> - **Never kills: the second bite pins for her arrow**
> - **Hunts on command, carries small prey back**

`Entities/Kiro/Kiro.ts` owns taming, feeding, health, warps, the save and the frame order. The rest of his brain is split by job:

| File             | Job                                                                        |
| ---------------- | -------------------------------------------------------------------------- |
| `KiroMotion.ts`  | Shared body control: chase, gait, lie down, get up, place, ground fit      |
| `KiroFollow.ts`  | The slot by her, pacing her run, the hold spot while she is off the ground |
| `KiroIdle.ts`    | Standing by: watching, turning in an arc, errands, look round, howl, lie   |
| `KiroDefence.ts` | Watching wolves, asking Inyo, the fight and the pin                        |
| `KiroHunter.ts`  | Marking prey, the chase, the carry back, the hunt mark                     |
| `KiroWarp.ts`    | Warp phases and the spark pool                                             |
| `KiroCross.ts`   | Trotting over a region border on a checked straight strip                  |
| `HuntMark.ts`    | The screen-sized paw-over-chevron above marked prey                        |

Numbers live in `Config/kiro.ts`.

## 1. Body

Kiro is a full `Wolf` record in a pack of one (`WildWolves.createKiroBody`), so `WolfBrain.body`, `goTo` and `steerTo` move him exactly like the wild wolves: nav paths, context steering, angular-velocity turning. The brain sets the clock state for each step: `wander` lets the body pick the clip by speed, `circle` leaves the clip to Kiro (Trot or Run from his gait), and `windup`, `lunge` and `backstep` drive the attack moves. While he updates the nav grid's region mask is `companionAllowed`, so he can follow Inyo onto the sand and along the shore band where wild wolves cannot go (NAVIGATION.md).

He never runs on the spot: while a step is blocked his catch-up boost stops and he stands. Stuck for 1 s within 8 m of Inyo, he stops chasing his slot and stands by her; further off he keeps trying and warps once lost.

His rig comes from `WildWolves.createKiroRig`: the same template on the Standard material, with the neck band (`NeckBand.ts`) skinned to his bones by name. The rig is built at load and hidden, so it is also the warm-up sample.

## 2. Taming

The first wolf Inyo downs lies alive (WOLVES.md). Within 3.2 m and 2.5 m of height:

| Key | What happens                                                                                              |
| --- | --------------------------------------------------------------------------------------------------------- |
| E   | Tames it: the wild slot goes to respawn, Kiro takes its pose, coat and size, plays GetUp, eases to size 1 |
| F   | Finishes it (Death and blood)                                                                             |

Once he is tamed the wild wolves take the other coat, and packmates come out on their own. Shrine guards come out while their shrine sleeps, Kiro tamed or not: 1 at Blue, 2 at Red, 3 at Green (WOLVES.md).

## 3. Following

Kiro walks only on cells of the nav grid open to him (his region mask, so the sand and the shore band count), and only on patches of at least 50 connected cells: smaller pockets in the ragged shore band are never a goal or a landing spot, and standing in one counts as off his ground. She is on his ground unless she is down, in the boat, gliding or swimming, or over 2.5 m above the terrain; wading counts as on it.

On his ground his goal is the slot: 2.1 m to Inyo's right and 0.6 m back, by her slow facing. When the slot falls on cells he cannot use, he aims for the nearest usable cell within 3 m of it, else within 10 m of her. Each frame there, the spot under her is kept as her last walkable spot.

Off his ground his goal is a hold spot: the nearest usable cell within 10 m of her, picked again each time she moves 3 m. With none in reach he keeps the spot he has, and with no spot yet he goes to her last walkable spot. He walks there, then stands by (section 4), so he waits on the shore while she swims or rides the boat and trails along below her glide. Once she is back on walkable ground he rejoins the slot.

He sets off when she moves faster than 0.8 m/s and he is over 1.1 m off his goal, or when he is over 5.1 m from her (on his ground) or 3.6 m from the hold spot (off it). He stops once she is slow and he is within 0.8 m of his goal or, on his ground, 3.6 m of her.

When he has been blocked, stuck or without a route for 1 s, he gives up on that goal and stands, unless she is on his ground over 8 m off, where he keeps trying and warps once lost. He sets off again when the goal moves 3 m.

Running with her on his ground within 10 m, the slot follows her smoothed travel heading and he steers at a point 3 to 7 m ahead of it, so his line runs level with hers. His speed is her pace plus 1.8 m/s per m behind, never ahead of her shoulder, at most 13.2 m/s. Toward a hold spot her pace counts as 0.

| Gait | When                                                                                            |
| ---- | ----------------------------------------------------------------------------------------------- |
| Trot | His pace, up to 1.6 times the clip speed                                                        |
| Run  | 1.2 s burst when she breaks into a sprint, she is faster than his top Trot, or he is 6 m behind |

A shift must be wanted 0.3 s (up) or 0.8 s (down) first. The first boat ride fires `waitsOnShore`.

## 4. Standing by

He watches a threat first, then what an errand is about, then Inyo. Over 1.3 rad off (0.9 for a wolf), he comes round walking a tight arc, never spinning in place. Every 5 to 10 s he may watch a rabbit within 35 m (60%) or nose about a spot 2.2 to 4.2 m from her. He looks round every 4 to 8 s, howls now and then at night, and lies down after 30 s.

## 5. Warp

| Phase | s    | What happens                                        |
| ----- | ---- | --------------------------------------------------- |
| glow  | 0.25 | The body flashes warm                               |
| out   | 0.55 | Dissolves from the feet up, sparks rise off the cut |
| trail | 0.45 | Sparks arc to the landing spot                      |
| in    | 0.6  | Forms from the feet up                              |
| fade  | 0.5  | The glow fades                                      |

Standing on a cell he cannot use, he warps to a usable one at once, whether or not she is on his ground; the load warp does the same. The other warps wait for her to be on his ground, and none fires for being slow: on her side of the water he walks to her however far behind he falls. He warps when he is over 95 m from her; when he has been cut off from her for 1 s, meaning his patch is not hers (her patch is the one under her, else his own if it lies within 3 m of her, else the nearest within 10 m) or, with her in another region over 4 m away, no crossing exists; or when he has been pressed against something for 3 s while over 8 m from her. Cut off, he stops chasing and holds on his side as when she is off his ground. When she is in another region, he first looks along the straight line to her for a crossing (`KiroCross.ts`): within 14 m, ground at least 0.4 m above the water, no step over 1.05 m per metre, no rock or trunk, walkable on his side except within 3 m of the border, ending on a walkable cell of her region. Found, he trots across at 1.15 times the Trot speed, and warps instead after 6 s or when she is over 64 m away. He also warps when she lands from a glide with him past 18 m. Off screen or past 70 m from the camera he just appears. He lands on a usable cell of her patch 3 m behind her (within 6 m), else within 6 m of her, else within 20 m, and only where the straight line from her to the spot never dips more than 0.3 m under the water, so never across a river. With no such spot he does not warp.

Sparks are a 140-slot `ParticlePool` with `Shaders/Wolves/spark.*`: size 0.07 m to 0.015 m over life, alpha sin(pi·age), additive.

## 6. Defence

A wild wolf that has noticed or is hunting Inyo within 55 m is watched: he turns to it and growls once. Within 28 m of Inyo he asks once per pack: `asked` fires (true for a pack) and Inyo answers with `answer('sic' | 'stay')`. With no answer he guards.

| Order | What happens                                                                                                    |
| ----- | --------------------------------------------------------------------------------------------------------------- |
| sic   | He goes for the nearest of that pack within 30 m of her: close, circle, rush, lunge                             |
| guard | He steps in only when a wolf rushes or lunges within 8 m of her (6 m of him): one bite, then back, 2 s cooldown |

His lunge bites when the muzzle ends within 1.35 m of the wolf. The wolf's second bite from him pins it for 2.5 s, held 0.35 m past his head. An arrow downs a pinned wolf at any range. Not shot, it tears free and bites him if he is within 3 m.

Wild wolves score Inyo against Kiro and switch at most every 2.5 s (WOLVES.md). Their bites cost him 1 hp of 3, 0.9 s immune after. At 0 he lies worn out for 30 s, then gets up at full health; feeding him with E stands him up at once (`fed`). Out of a fight for 8 s he gets 1 hp back every 6 s.

## 7. Hunting

With the bow out, Inyo's aim marks prey: the rabbit, crab, turtle or pronghorn nearest the crosshair inside 0.1 rad, within 35 m of her, on walkable ground in his region. Not aiming, the nearest rabbit, crab, turtle or pronghorn is marked.

R sends him; R again calls him back. He runs at 10.5 m/s and the prey flees from whichever of him or Inyo is nearer (`setPredator`). He catches within 1.4 m:

| Prey                 | What happens                                                                |
| -------------------- | --------------------------------------------------------------------------- |
| Rabbit, crab, turtle | Killed, carried in his jaws, put down within 2.6 m of her, blood pool there |
| Pronghorn            | Killed where it falls, he stands over it, Inyo collects it with E           |

He loses the trail (`lostTrail`) when the prey is gone, he is 50 m from her, 14 s pass, or he has no route for 2 s. A wolf, the boat, the glider or water ends the hunt; anything in his jaws is dropped.

The hunt mark is a paw over a chevron, a sprite anchored at its bottom above the marked prey's head, 0.045 of the screen height and drawn on top. The lift above the feet is per prey kind (`KIRO.hunt.mark.markLift`). Outline texture means Kiro sees it (bow out); the filled gold texture with a slow scale pulse means he is chasing. It bobs gently. `Kiro.isMarking` is true while it shows, which offers the Kiro lesson the first time.

## 8. Save

`kiro` section: `isTamed`, `coat`, position and yaw, `hasWaitedOnShore`, and the downed tameable wolf (index, position, yaw, coat, size, game hour) until he is tamed.

## 9. Events

`tamed`, `finished`, `worn`, `fed`, `health` (hp left), `waitsOnShore`, `asked` (true for a pack), `lostTrail`.

## 10. Debug

Entities, Kiro: tamed and hp, Teleport to Inyo, Sic, Stay, Bite (1 hp, with the hit flash), Knock out (worn out at 0 hp), Feed (stands him up as rabbit meat would), Info to console, the material dropdown and Reset.
