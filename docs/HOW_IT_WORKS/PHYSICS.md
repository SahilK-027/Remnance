# Physics

## Concepts used

> [!NOTE]
> - **Fixed timestep with interpolation**
> - **Local collider patch**
> - **Ray marching with bisection**

`Core/Physics/Physics.ts` owns the Rapier world. Game runs the fixed steps Time worked out: each step moves the player, then calls `step(fixedDelta)`. After the loop the player reads smoothed positions for drawing.

Three parts:

1. Step the world in fixed 1/60 s steps and draw bodies smoothly between them.
2. Give each moving body a small square of ground to stand on, instead of the whole island.
3. Answer "what does this ray hit?" near the body (physics ray) and at any range (terrain ray march).

## 1. Fixed steps and smooth drawing

Time explains why physics steps by exactly 1/60 s and how `alpha` says how far the screen is into the next step. Physics does the stepping and keeps what `alpha` needs.

`InterpolatedBody` wraps a Rapier body and remembers two positions: before and after the latest step. Say a cube falls 1 m per step:

```
step:        1       2       3
cube y:     10m      9m      (not run yet)
screen at alpha 0.25 → 9.75m
```

`getPosition(alpha, target)` blends the two: 10 + (9 − 10) × 0.25 = 9.75. Without it the cube would hold still for a frame or two and then jump a whole metre on a 144 Hz screen.

`snap()` sets both positions to where the body is now. Call it after teleporting a body, or the next frame draws it sliding from the old spot.

Each step, in order:

```
move terrain patches if their body walked too far
remember every body's position (previous)
world.step()
read every body's position (current)
```

## 2. Ground patch

The island is 1024 × 1024 m. As one Rapier triangle mesh that's 2 million triangles to keep in memory and to search every step, for ground the player only touches in one spot.

So each body that needs ground gets a `TerrainPatch`: a 16 m square of triangles (16 × 16 cells, 1 m each) centred under it, with heights from `HeightField.getHeight`.

```
       16 m
   +-----------+
   |           |
   |     ●     |   ● body, patch centre
   |           |
   +-----------+
```

When the body is more than 6 m from the patch centre, the patch is rebuilt around it. 6 m leaves 2 m of ground on every side before the edge, more than a body moves in one step. If the body is moving, the new centre is pushed 2.4 m (0.4 × 6) ahead along its velocity, so it runs into fresh ground instead of the edge.

The new patch is created before the old one is removed, so there is never a step with no ground.

The patch sits 1.5 cm above the drawn ground (`heightPadding`) so feet don't sink into the mesh where the coarse patch cuts under a bump.

## 3. Streamed colliders

Rocks and tree trunks only get colliders within 100 m of Inyo (`PHYSICS.colliderStreaming`), and lose them past 120 m. Arrows launch at 38 m/s under 22 m/s² gravity, so the longest shot lands about 66 m away on flat ground and 99 m away from 50 m above the target. Nothing else needs far colliders: wolves and Kiro avoid rocks with their own nav data, not physics.

The old game built trunk colliders out to the 240 m tree load radius, and a convex hull for all 1,301 rocks at start, kept for the whole session. With 100 m about 70 trunks and 70 rocks are built, so loading does less work and fewer colliders sit in Rapier's search tree.

## 4. Debug views

Every collider view is an orange wireframe from one shared material (`colliderViewMaterial.ts`), shown by the panel of the class that builds the colliders:

| Colliders     | Panel             |
| ------------- | ----------------- |
| Terrain patch | Core > Physics    |
| Rock hulls    | World > Rocks     |
| Tree trunks   | World > Trees     |
| Inyo capsule  | Entities > Player |

The patch view draws the patch's own vertex array, so it shows exactly the triangles Rapier collides against, and is refreshed on each rebuild.

## 5. Rays

### Physics rays

`castRay(origin, direction, maxDistance, result)` and `castGround(position, maxDistance, result)` ask Rapier. Both only see fixed colliders (ground, rocks, trunks), never moving bodies, so a ground check can't hit the player's own capsule.

`castGround` starts 5 m above the position and shoots straight down. Starting at the feet, on a slope the ray would already be inside the ground and miss it.

The caller passes `result` and keeps it. A shared result would be overwritten when two systems cast in the same frame.

### Terrain ray march

A physics ray only sees ground within the 16 m patch. An arrow aimed at a hill 80 m away needs the real surface. `HeightField.raymarch` finds it without any collider, using only `getHeight`.

Walk along the ray 1 m at a time and ask: is this point above or below the ground under it?

```
ray:     o----1----2----3----4
         above above above below
ground:                  ___/
```

Above at 3, below at 4: the ray crossed the ground somewhere between 3 and 4 m. Now halve the gap 8 times:

```
3.5 above → crossing in 3.5..4
3.75 below → crossing in 3.5..3.75
...
```

After 8 halvings the gap is 1 m / 256 ≈ 4 mm. The hit is its middle.

Why 1 m steps: some cliffs rise 2 to 4 m in one metre of ground. With 2 m steps the ray could pass over a thin ridge, both samples above ground, and never see it.

The normal at the hit comes from the slope: heights 0.5 m left and right give the tilt along x, heights 0.5 m front and back give it along z.

A ray that starts below the ground returns no hit. There is no "entry" to find, and the physics ray handles being inside.

One cast costs about 19 µs, so a few per frame are free. Archery uses both: `castRay` ignoring the body's own patch for rocks and trunks, `raymarch` for the ground, and takes the nearer hit.

## Details

- Rapier starts from WebAssembly, which loads asynchronously. `Physics.init()` starts it once and every caller awaits the same promise. If it fails, the promise is cleared so a later call can retry.
- `load()` checks `physicsDestroyed` after the await: the game may have been destroyed (hot reload) while Rapier loaded, and a world created then would never be freed.
- One `RAPIER.Ray` is reused for every cast, its origin and direction written field by field. No allocation per cast.
- `castRay` can ignore a body's terrain patch: the patch is coarse and bulges a little above the drawn ground, so long rays would hit it just in front of the player.
