# Shrine keys

Every shrine's door needs all three keys (remnants) of its own region. `Systems/ShrineKeys/ShrineKeys.ts` owns the keys, pickup and saved state; `KeyOrbs.ts` draws them. Numbers live in `Config/shrineKeys.ts`.

## Spots

`data/keys_placement.bin` holds 9 rows of x, ground y, z, region, in id order (`region * perRegion + n`). Ground y is the terrain or the water surface, whichever is higher. A key on the water surface sits `waterLift` higher so its rings clear the water. The spots come from a farthest-point spread over each region's dry, gentle land away from borders and the shrine, so the keys of a region sit far apart. Each region keeps the two ground keys that, with its sky key, span the widest triangle. `keys` in the config gives every key, by id, its name, a hint that says where it sits, and its memory line. The hint shows under the name in the journey while the key is missing. Mesa carries the glide route. The third key of every region is a sky key: `lift` raises it 16, 18 or 20 m over (Blue, Red, Green, rising with the journey) the spring pad named in `pad`, 30 m from that pad and well inside the region, so only a glide from the pad reaches it; `skyPickupRadius` widens its pickup for glide speed. Saves without the current `layout` remap through `legacyIds`: kept keys move to their new ids and a found key that was removed still counts toward its region. Hints follow the map compass: +z is north, -x is east.

## Pickup

When Inyo touches the orb (any point of her body, a line `bodyHeight` up from her feet, within `pickupRadius` of the orb centre, so it works walking, swimming or from the boat), the key is taken: its id joins `shrineKeys.found` in the save and `collected` fires with the region's new count. A found key never comes back.

Each pickup raises the key-found card: the region's ring art filled to the count (`public/assets/icons/key_ring_{region}_{found}.svg`), the key name and its memory line. The fifth key of the frontier region also raises the "All remnants found" banner, after the card.

## Door

Pressing E at a shrine checks the gate first. A sealed shrine and a shrine short of keys answer with a warning toast that gives the count, and the trip does not start.

## Look

One glass orb per key in its shrine's colour, bobbing at `hoverHeight`: a fresnel rim with plasma swirling inside, a turning gem, two turning rings, a breathing halo, a wide far glow from `farGlowFrom` out, and 36 sparkles circling and rising. On pickup the orb swells and fades over `takeTime`, the gem and rings burst outward, the halo flashes and the sparkles fly out.

Every part is one draw for all keys: instanced orb, gem, ring and glow quads, and one point cloud for the sparkles (5 draws, about 23k triangles for 9 orbs). Per-key state (take progress, alpha) sits in instance attributes; found keys scale to zero. They blend additively, take fog through `glowFog` with `fogFloor` as the floor, and draw at render order -20, after the sky and before the cloud dome.

## Objective

While the frontier region misses keys, the objective reads "Find the shrine's remnants" with the count, the needle points at the nearest missing key and the dial arc fills by the count. Themed keys name their route in the reason line, and the first key seen of each route raises a one-time map toast (`shrineKeys.routesSeen`).
