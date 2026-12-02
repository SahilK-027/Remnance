# Blood

## Concepts used

> [!NOTE]
> - **Velocity-stretched billboards in one draw call**
> - **Pools draped over the terrain, shaped in the fragment shader**
> - **Domain-warped edge that spreads, runs downhill and dries**

`Entities/Blood/Blood.ts` owns the spray (`BloodSpray.ts`) and the ground pools (`BloodPools.ts`). Numbers live in `Config/blood.ts`; shader patches in `Shaders/Patches/BloodSpray/` and `Shaders/Patches/BloodPool/`.

## 1. What an arrow knocks out

Every huntable has a `hitEffect`: `none` (bees, hives), `blood` (koi, crabs, turtles) or `bloodSparkle` (rabbits). When an arrow hits a body, `Arrows` reads it:

- within 0.4 m above the water level, `ArrowVfx.spawnWound` throws 14 red particles that hang in the water with no gravity;
- on land, `bloodSparkle` adds a smaller red burst that falls a little, then `Arrows` emits `bled` with the hit point and flight direction. `Game` hands it to `BloodSpray.spawn`.

## 2. Spray

One instanced quad mesh draws up to 256 particles, patched Standard (roughness 0.2, wet glint), transparent, no depth write.

- **Drops**: 18 per hit. A quarter carry on along the arrow; the rest go back out of the wound and up (back = −0.8 × the arrow direction, plus 0.45 up), spread ±0.55, at 1.4 to 3.8 m/s. Gravity 9.8 m/s², drag 0.6/s, life 0.84 to 1.56 s, 12 to 30 mm wide. A drop that falls under the ground or the water level ends.
- **Mist**: 3 soft puffs at the wound, 0.7 m/s with drag 5/s, grow to 2.6× over 0.3 to 0.5 s and thin out. Fully rough, so they never glint.

Each quad faces the camera and stretches along its velocity seen from the camera: length = width + speed × 0.03 s (at most 0.22 m), so a fast drop reads as a streak and a slow one as a bead. The shader cuts a capsule, rounder at the head, darker at the rim; mist is a lumpy round puff. Drops fade over their last quarter.

## 3. Pools

Eight pools are built at start, each a 16 × 16 grid with its own Standard material (same program). `spawn` takes a centre, size, grow time, linger, fade and an optional `holdWhile`; it picks a hidden pool, or recycles the oldest.

**Drape.** The quad is 1.7 × the pool size (room for a downhill tongue), turned to a random angle. Every vertex is set to the ground height plus 0.03 m and the snow layer's depth, in world space. The ground gradient over 0.4 × the size (at least 0.4 m) gives the downhill direction in quad space and the slope (rise per run / 0.45, capped at 1).

**Shape.** In the fragment shader, distance is measured along and across the downhill direction; the downhill half is stretched by 1 + 1.6 × slope × spread. The edge is a domain-warped fbm (4 octaves) round radius 0.5 to 0.93 times the spread, plus three rivulet lobes near the downhill side (longer on a slope) that keep creeping after the spread, and six satellite drips that appear as it grows. The core is near black-red, the rim a lighter film with a darker meniscus line, and the rim soaks unevenly into the ground.

**Timing.** Spread eases out cubically over the grow time. Rivulets creep as 1 − e^(−t / 9 s). While wet the warp drifts, so the rim wobbles, and a moving ripple in the normal makes the highlight slide. Over 60 s it dries: browner, rougher (0.08 → 0.85) and still. The pool stays while `holdWhile` is true; after that it lingers, then fades.

**Depth.** Polygon offset −6 (stronger than the snow layer's −4), so a pool on snow wins the depth test. Render order 1, the spray 2.

## 4. Who spawns pools

Rabbits: a 0.75 m pool that spreads over 2.2 s, held while the body is dying or dead, then 25 s linger and 3 s fade.

## 5. Start-up

The spray and all eight pools exist from the start, hidden, so the start-up shader compile builds both programs (`Core/shaderWarmUp.ts`).
