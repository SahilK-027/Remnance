# Rabbits

## Concepts used

> [!NOTE]
> - **Burrows in forest clearings, baked**
> - **Graze, wander, startle, flee**
> - **Committed flee targets with a weave**
> - **Huntable, one arrow**
> - **Respawn timers kept in the save**

`Entities/Rabbits/Rabbits.ts` owns the groups, streaming, deaths, arrows and pickups; `RabbitBehaviour.ts` moves a living rabbit. Numbers live in `Config/rabbits.ts`. The rig, streaming, fear and dissolve are shared ([ANIMALS.md](ANIMALS.md)).

## 1. Burrows

`rabbits_placement.bin` holds 9 burrows, 3 in each region, and 50 rabbits. Each region samples 2500 spots inside itself from its own seed, so one region never shifts another's burrows. A spot counts when it has open grass at the burrow, trees on rings 18 m and 30 m round it, walkable ground and at least 15 m to a region border. The best scores (trees around, deep forest within 35 m, distance inland) win, at least 70 m apart. Each burrow gets 4 to 7 rabbits within 3.5 m.

## 2. Ground

A rabbit stands where the ground is inside the land ring (20 m in from the beach), at least 1.2 m over the water, no steeper than 0.35, in its burrow's region, and with the same region 6 m round it in 8 directions. Every frame a step is also refused into water, onto the beach or onto ground steeper than 0.8.

## 3. Behaviour

| State  | What happens                                                                                                                                        |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Graze  | Idle clip for 3 to 8 s, then picks a spot within 7 m of the burrow, on its ground and more than 1.6 fear distances from Inyo. None found: waits 2 s |
| Wander | Hops to the spot at 0.9 m/s, hop clip at rate 1                                                                                                     |
| Flee   | Freezes 0.4 to 0.9 s turning away (the shot window), then runs                                                                                      |

A rabbit flees when Inyo is inside its fear distance (3.5 m still, 6 m walking, 11 m sprinting), or within 15 m while its group is alarmed. A bolting rabbit alarms its group for 1.5 s.

While running it commits to a target 9 to 14 m away: 13 headings within 130° of straight away, each checked open at a third, two thirds and the end. The score favours straight away, staying within 40 m of the burrow and keeping the current heading. A new target is picked after 1.6 s, when it is within 1 m, or when Inyo gets round in front (more than 2 rad off away). With no open heading it freezes 0.4 s and tries again. It weaves ±0.45 rad at 7 rad/s, runs at 3.8 m/s up close easing to 55 % as the gap opens, turns at 10 rad/s and plays the hop faster with its speed, up to rate 1.7. Past 15 m and with the alarm over for 1 s, it grazes again.

Turns are capped at 5 rad/s; speed rises at 12 m/s² and falls at 8, and a turn over 1.4 rad brakes 10 % a frame.

## 4. Hunting

The hit sphere is 0.24 m round the midpoint of the pelvis and chest bones. One arrow kills; the group's alarm runs for 3 s. The body tips onto its side over 0.35 s (smoothstep), pitched to the slope along it and lifted onto the highest ground under nose, tail and sides. A blood pool spreads under it and stays while it lies there (BLOOD.md). It stays 120 s for Inyo to collect with E within 2.5 m, which dissolves it and emits `caught` with the coat. Uncollected it vanishes; either way it respawns at its burrow 90 s later, once Inyo is 60 m from the burrow.

The save keeps `rabbit:<index>` in `hunts` with the epoch time the slot is back, so kills survive a reload.

Kiro hunts rabbits too (KIRO.md): a rabbit flees from whichever of Kiro or Inyo is nearer while he chases it. One he catches is carried in his jaws with no blood, and its pool spreads where he puts it down.

## 5. Coats and streaming

Groups switch on within 90 m of Inyo and off past 105 m. On switching on, each rabbit gets the white coat with chance 0.25, 0.8 in winter, else brown. Mixers tick every frame within 40 m. Lying bodies are lifted by the snow layer's depth.
