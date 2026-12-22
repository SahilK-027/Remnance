# Herons

## Concepts used

> [!NOTE]
> - **Shore sites found at load**
> - **Flocks of 3 to 5 that live on their own**
> - **Alert, then take off and leave**
> - **One tinted material per bird**

`Entities/Herons/Herons.ts` owns the flocks and moves the birds; `heronSites.ts` finds where they live. Numbers live in `Config/herons.ts`. The rig, streaming and fear are shared ([ANIMALS.md](ANIMALS.md)).

## 1. Model

`models/heron/heron.glb` (340 KB), drawn 1.4 m bill to tail, larger than life like the other animals: Draco mesh, 512² WebP texture, 8 clips. Every clip stays in place; travel happens in code. Channels that never leave the rest pose are stripped, and three falls back to the rest pose for them.

| Clip          | Used as                                      |
| ------------- | -------------------------------------------- |
| `Idle_2`      | idle                                         |
| `Idle_1`      | alert: neck snaps up, head turns, freezes    |
| `Walk`        | walk at 0.53 m/s                             |
| `Drink`       | drink at the water's edge, once              |
| `land_to_fly` | takeoff, feet leave the ground at 0.37 s     |
| `Fly`         | flight loop, 0.92 to 1.08 speed per bird     |
| `fly_to_land` | landing, feet down at 1.23 s                 |
| `Death`       | shot: thrash, slow, fall, settle; plays once |

## 2. Sites

At load, the ground is sampled every 4 m inside 385 m of the centre, which leaves out the beach and the sea. A shore cell is 0.05 to 0.9 m above the water, slope under 0.25, with water at least 0.3 m deep beside it. Within 12 m it needs 14 shore cells and no ground steeper than 0.6 or cliff, so flocks sit on open banks of rivers and ponds, never under cliffs. Sites keep 18 m from region walls. Each koi school gets the nearest shore cell within 40 m as a site; the rest are drawn from the other shore cells with a fixed seed. Sites keep 60 m apart, 24 in all. Same terrain, same sites.

Five flocks start at koi sites and five at other sites. The unused sites are places to fly to.

## 3. Life

| State   | What happens                                                                                                    |
| ------- | --------------------------------------------------------------------------------------------------------------- |
| idle    | 5 to 15 s, then walks (45 %), drinks (30 %), hops (12 %) or idles again                                         |
| walk    | Turns, then steps to a spot 1 to 4 m off, within 14 m of the site, 1.2 m from flockmates, 8 m from region walls |
| hop     | 12 % of choices: flies 10 to 24 m on its own, 4 m up at 6 m/s, still within 14 m of the site                    |
| drink   | Turns downhill toward the water and plays the clip once. Walks to the edge first if it is dry                   |
| alert   | Faces Inyo                                                                                                      |
| takeoff | Runs up and climbs 4 m, reaching 5 m/s                                                                          |
| fly     | Cruises 12 m up at 9 m/s, glides down from 45 m out to 2.5 m and 4 m/s                                          |
| land    | Slows to a stop over the touchdown time                                                                         |

Birds stand in up to 0.25 m of water and up to 1.2 m above it. After 70 to 180 s at a site, the flock flies to a free site 50 to 260 m away, one bird after another, 0 to 0.7 s apart.

Idle, alert, walk and drink play 0.88 to 1.12 times speed per bird, and looping clips start at a random point, so no two birds move in step. A bird that lands more than 18 m from its flock flies after it.

## 4. Inyo

The alert distance is 10 m when Inyo stands still, 16 m walking and 26 m sprinting. Each bird has its own wariness, 0.55 to 1.15 × that distance, so birds nearer Inyo or warier notice her first. A bird inside its range notices her after 0.3 to 2.5 s, then watches her, starting the alert clip at a random point. 4 s after she is out of range, the birds relax one by one (half a chance per second each). The flee distance is 4.5, 8 and 14 m: the flock takes off, the nearest bird first, toward the site farthest from her (score: distance from Inyo minus 0.3 × flight length), 50 to 260 m away. Birds already on a hop turn to follow. With nowhere to go, it flies out over the water and comes back.

## 5. Hunting

`Herons` is a huntable (ARCHERY.md). Any living bird of an active flock can be hit, standing or flying, as a 0.3 m sphere round the `body` bone; one arrow kills. The bird plays `Death` once. A bird shot in the air falls under 9.8 m/s² while it thrashes, carrying on a little along its heading; it comes to rest on the ground, or 0.05 m under the surface where the water is deeper than a heron wades. The rest of the flock takes off from where it fell. Once the body is down on ground or in the shallows, a 0.85 m blood pool spreads under it over 2.5 s and stays while it lies there (BLOOD.md); a bird floating on deep water leaves none. Arrows ride the `body` bone, so they fall and settle with it.

The body stays 120 s. Interact within 2.5 m (flat) collects it: it dissolves and emits `caught`, which gives a **Heron Leg** (`heronMeat`, meat, heals 0.5). Uncollected, it vanishes. Either way the bird comes back 90 s later at its flock's site, once Inyo is 60 m from it. The save keeps `heron:<index>` in `hunts`.

The leg is its own file, `models/food/heron_meat.glb` (11 KB), fed to `FoodModels` beside `food_items.glb`: a drumstick with a painted skin and an angled cut face, ink outline from the node extras. Its icon is `icons/food/heron_meat.webp`. Both are built in the `HeronMeat` scene of `Heron_rigged.blend`; the mesh script is the `heron_meat_build` text there.

## 6. Look and streaming

Each bird gets its own Lambert copy of the material and a colour morph, picked by weight: grey heron, slate (tricolour adult), rufous (tricolour young) or white (great egret). After the texture lookup the shader keeps the texture's brightness as feather shading and repaints it in the morph colour, with ±12% brightness per bird. Saturated texels (beak, legs, eye) keep their own colour. The white morph evens out most of the shading so dark feathers don't stay grey. All copies share one program and one texture.

Bodies take the world fog like the other animals. A flock shows while its nearest bird, flying or lying, is within 130 m of Inyo, and hides once all are past 150 m. A flock that hides in the air lands at once at its new site. Mixers tick every frame within 50 m.

## 7. Debug

Entities, Herons: heron, flock, site and shown counts; the alert radius at Inyo's pace; Go to nearest flock; the `material` dropdown; Reset, which puts Inyo on dry ground 20 m from it, on her side when it can.

## Sound

Herons emit `called`, `tookOff`, `landed` and `shot` with their position, only while their flock is streamed in. `EventSounds` plays:

- `heron_call` (3 takes): the alert croak, and a 15% chance each time a bird picks its next activity.
- `heron_takeoff` (2 takes): when the take-off clip starts.
- `heron_flap` (2 takes): on touchdown.
- `heron_death`: when shot.

Sources are Epidemic Sound: Tricolored Heron, Large Bird Take Off, Large Bird Flap and Australian Ibis Screeches (pitched down ×0.85).
