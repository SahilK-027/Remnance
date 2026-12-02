# Bats

## Concepts used

> [!NOTE]
> - **Boids-style pack steering**
> - **Pack phases on a state clock**
> - **Arrow kinds that spread through a swarm**
> - **Shader patch repaint and inverted-hull outline**
> - **Respawn timers kept in the save**

`Entities/Bats/Bats.ts` owns the swarms, the attack, deaths and pickups. `BatModel.ts` measures the flight pose and builds bodies and materials. Numbers live in `Config/bats.ts`.

## 1. Roosts

31 bats in 7 roosts from `bats_placement.bin`. Type 0 rows are roosts (`x, z`); type 1 rows are bats (`roost, variant, size, flapMultiplier, angle, direction, radiusShare, heightShare, bob, glideIn, slotX, slotY, slotZ, clipTime`).

A swarm is active while Inyo is within 110 m of its roost (15 m margin on the way out). Each bat loops the roost 5 to 9 m up on a 3 to 8 m circle at 3.2 m/s, bobbing, and now and then holds its wings spread for a glide. A bat past 20 m from its loop point flies home at chase speed.

## 2. Attack

A swarm wakes when Inyo comes within 24 m of the roost by day, 30 m by night, and within 25 m up or down. `engaged` fires. It gives up past 45 m from the roost, past 30 m from the pack, or once Inyo is down.

| Phase  | What happens                                                                 |
| ------ | ---------------------------------------------------------------------------- |
| gather | The pack flies to a point 10 m in front of Inyo, 2.8 m up                    |
| hold   | It hangs there with a sideways sway, 2.6 s the first time, then 2.2 to 3.6 s |
| windup | 0.7 s rising and backing off                                                 |
| charge | Straight through Inyo at 8 m/s, aimed 1.2 m above her feet, 4 m past her     |

Each bat steers to its slot in a 1.8 m clump (0.7 of that while charging), pushes apart at 0.5 m and keeps 1 m above the ground. A charge bites once, when a bat passes within 0.75 m across and between 0.3 m below and 2 m above Inyo's feet: one third of her hearts. Inyo cannot be bitten in the boat, gliding or swimming, and is immune for 0.9 s after a hit. After a bite the pack holds 3 s.

## 3. Arrows

`Bats` is a huntable (ARCHERY.md) with the `burst` hit effect. Each bat is a 0.5 m sphere.

| Kind      | What it does                                                                       |
| --------- | ---------------------------------------------------------------------------------- |
| basic     | Kills the bat hit                                                                  |
| fire      | Spreads through the swarm at 22 m/s, each bat bursting into flame as it is reached |
| lightning | A chain bolt hops bat to bat every 0.11 s; falling bats shed sparks for 0.5 s      |
| poison    | A cloud covers the swarm; each bat drops after 0.5 to 1 s, trailing gas for 1.6 s  |
| wind      | Kills the bat hit                                                                  |

Every kind but basic also stops an attacking pack in its hold for the rest of the fight.

A shot bat falls under 14 m/s² with drag, spinning and nosing down, then slides downhill on slopes steeper than 0.45 and comes to rest along the slope. Effects go through `BatEffects`, which `Archery` provides.

## 4. Corpses and pickups

A dead bat lies 120 s, glinting every 0.7 s while Inyo is within 45 m. Pressing interact within 2.5 m collects the nearest one: `wingPicked` fires and the body dissolves (`CorpseDissolve`).

Shot bats come back 180 s after the last kill, once Inyo is at least 35 m from the roost (retried every 1 s). A swarm with every bat down respawns after 180 s.

## 5. Look

Three Lambert skins repaint the model by luminance into body and membrane colours, with glowing veins and a rim (`Shaders/Patches/BatLook`). A back-face hull pushed out 0.012 m along the normal draws the outline (`Shaders/Patches/BatOutline`). Eyes glow through a sprite and the eye texels, brighter at night.

## 6. Save

`Bats.cooldowns` maps `bats:<swarm>` to the epoch ms the swarm comes back; `Game` stores it in the save's `hunts` section.
