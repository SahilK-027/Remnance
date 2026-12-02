# Bees

## Concepts used

> [!NOTE]
> - **CPU agents with a shader wing beat**
> - **Hive mood state per hive**
> - **Huntable hives and bees**
> - **Fallen hive pickups**

`Entities/Bees/Bees.ts` runs the hive moods and the arrow rules. `Beehives.ts` owns the hives, hanging and fallen. `BeeSwarm.ts` moves the bees. Numbers live in `Config/bees.ts`.

## 1. Hives

15 hives from `beehives_placement.bin` (rows `x, y, z, yaw, groundY`), hung from bare branches of birch, apple and cherry trees near flower meadows, at least 60 m apart. The bake puts each twig on the underside of a branch of the tree model and keeps the body at least 0.08 m clear of the wood and of every crown leaf card, 2.2 to 4.5 m above the ground. A spot must be seen from at least half of 16 eye points 7 m round it at 1.6 m eye height; the best seen spot near 2.8 m up wins on each tree. One `InstancedMesh` draws every whole hive.

| State   | What happens                                     |
| ------- | ------------------------------------------------ |
| hanging | Under the tree, can be shot                      |
| falling | Drops straight down under gravity to `groundY`   |
| landed  | Lies on the ground until Inyo picks it up        |
| broken  | Picked up and dissolved, hidden until it regrows |

A hive that fell, or whose bees all died, regrows after 900 s once Inyo is more than 40 m away. Regrowing brings all 10 bees back and puts a fallen hive back on its tree.

## 2. Mood

Each hive has a mood, measured on flat distance from Inyo to the hive:

| Mood  | Enters when                                                  | Leaves when                               |
| ----- | ------------------------------------------------------------ | ----------------------------------------- |
| calm  | Start, or any exit below                                     | Inyo comes within 8 m                     |
| alert | Inyo within 8 m; 3 scouts hover 1.4 m in front of her        | Inyo past 8 m, or 4 s in a row within 5 m |
| angry | 4 s within 5 m, or an arrow hits the hive or one of its bees | 25 s pass, or Inyo is 35 m from the hive  |

While Inyo swims the angry clock runs 3 times faster. A downed Inyo calms every hive.

Bees stay inside at night (outside the dawn end to dusk end hours) and in winter. A calm hive then draws no bees, and shooting it drops it without an attack.

## 3. Bees

10 bees per hive. Only hives within 70 m of Inyo move and draw their bees, so at most a few dozen agents run. Each bee keeps its position, velocity and a state clock (`Sim/Behaviour/stateMachine.ts`):

| State   | Target                                                 |
| ------- | ------------------------------------------------------ |
| home    | A circle round the hive, own radius, height and speed  |
| scout   | In front of Inyo, between her and the hive             |
| chase   | A ring 0.5 m round the hive's swarm cloud              |
| retreat | 1.5 m away from Inyo and 1 m up, for 2 s after a sting |
| falling | Dead: drifts down, lies on its back, gone after 4 s    |

When a hive turns angry, its swarm cloud starts at the centre of its live bees and flies at Inyo's chest (1.5 m higher while she swims) at the chase speed. Each bee holds its ring place at 1.8 times that speed, so the swarm arrives together and circles her as one.

Steering accelerates the velocity toward the target at 16 m/s², slows near it, adds a small sine jitter and keeps the bee 0.3 m above the terrain. Heading turns toward the velocity with `capTurn`.

The CPU writes each drawn bee's matrix every frame. The wing beat runs in the vertex shader: `aWingMask.r` (see INSECTS.md section 3) weights a `sin(uTime · frequency + gl_InstanceID · 2.399)` rotation round the wing hinge.

## 4. Stings

A chasing bee within 0.55 m of Inyo's chest stings for a quarter heart, then retreats. All swarms share one 0.8 s cooldown, so at most one sting lands per 0.8 s. No bee stings while Inyo swims. The boat gives no cover.

`Bees` emits `sting` with the damage; `Game` passes it to `Player.hurt`.

## 5. Arrows

`Beehives` and `BeeSwarm` are both huntables (ARCHERY.md). Hives hit as a 0.3 m sphere, bees as a 0.15 m sphere; only bees that are drawn and alive can be hit.

| Arrow             | On a bee                               | On the hive                       |
| ----------------- | -------------------------------------- | --------------------------------- |
| basic             | Kills it and the 4 nearest of its hive | Drops the hive, the bees attack   |
| lightning, poison | Kills every bee of that hive           | Drops the hive, the bees attack   |
| fire              | Kills every bee of that hive           | Drops the hive and kills its bees |

Any bees left after a hit attack.

## 6. Honey

The fallen hive itself is the pickup. Pressing interact within 1.8 m of a fallen hive picks it up, before spring pads and the boat get the key; it gives 1 honey, 2 with a 25 % chance. The hive dissolves bottom up over 0.8 s (`Systems/Pickups/PickupDissolve.ts`, cut on its instance only), then breaks. `Bees` emits `honeyPicked` with the count for the inventory, where honey has its own item model.

## 7. Debug

Entities, Bees: lift, hive, whole hive, live bee and angry hive counts; temper and attack values; Anger nearest hive; Regrow hives; materials for hive and bee; Reset.
