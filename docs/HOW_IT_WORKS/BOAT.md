# Boat

`F` near the boat (within 2.5 m) sits Inyo in it; `F` again steps her out. `W`/`S` paddle forward and back, `A`/`D` turn the hull. `Game/Systems/Boat/Boat.ts` owns the boat, `BoatOar.ts` the oar, `BoatWake.ts` the foam trail; `Config/boat.ts` holds the values.

The boat is tagged for the water reflection, so it shows in the water like Inyo.

## Concepts used

- **Passenger, not child**: Inyo is never parented to the boat. Everything else reads her world position, so the seat's world position is copied onto her each frame instead.
- **Kinematic body**: while seated her capsule is kinematic and teleported to the seat, so it cannot be pushed and ray probes still find it where she sits.
- **Trail map**: the wake is a top-down texture that follows the boat and remembers where the stern has been, so the trail bends with the real path and keeps fading in place after the boat stops.

## 1. Model and hull

The hull's length runs along the model's x axis. It sits in a container turned by a quarter turn, so the container's +z is the bow and heading maths matches Inyo's `sin`/`cos` yaw. The container is scaled 1.35 and floats 0.6 m over the water, bobbing 3.5 cm at 1.4 rad/s.

The GLB carries a small sphere named `SittingPosition`. Its mesh is hidden and the node is the seat anchor.

Each step the depth probe at the bow also reads its region. If the boat would cross into another region and that border is not open yet, the boat stops, the same as running aground.

A kinematic box sized from the hull's bounds (1.5 times wider, so Inyo cannot hug the sides) follows the container every frame, so on foot or swimming she bumps into the boat. Ground rays skip kinematic bodies, so neither the boat's own depth probe nor Inyo's ground sense sees it.

## 2. Boarding and leaving

Within `interactRadius` of the boat the ride prompt reads Paddle boat; while seated it reads Leave boat. Riding has its own key (`ride`, shared with Horo) and its own prompt, so it shows beside an interact prompt.

Boarding puts the bow away, makes the capsule kinematic, plays `sitting_idle` and moves the oar to the seated grip. `B` does nothing while seated.

Each frame the seat anchor's world position plus `sitOffset` (boat axes: x starboard, y up, z bow) becomes Inyo's feet, and the boat's yaw plus `seatYawOffset` becomes hers. The bob runs before the seat snap so she rides the same frame's height.

Leaving puts her 1.9 m to starboard. Where the bed there is at least 0.8 m below the surface she starts at the height a swimmer floats at, and her next water contact commits to swimming at once, keeping 0.3 of her fall speed, so she does not sink to the bed during the swim switch delay. In the shallows she stands on the bed. Her facing carries over, so the first step on foot does not snap back to the heading she boarded with.

## 3. Driving

Steering is tank style and ignores the camera: `A`/`D` turn the hull at 1.1 rad/s, `W`/`S` add 3 m/s² along the heading. Speed decays by `exp(-0.8 dt)` and is clamped to 5 m/s forward and half that in reverse; under 0.01 m/s with no input it settles to 0.

Paddling drains 3 stamina per second; drifting refills it. Exhausted, thrust and top speed drop to 0.6.

Before moving, a ground ray probes the water at the leading tip (bow forward, stern in reverse), not the centre, so the hull stops before it touches the bank. Water under 0.35 m deep stops the boat.

Any steering input plays `paddle`; 0.35 s without input settles back to `sitting_idle`. The `paddle` clip in `inyo.glb` is one stroke that loops on its own.

## 4. Oar

The oar's shaft runs along its local y with its origin mid-shaft. A pivot holds it, with the mesh slid 0.55 m so the grip sits on the pivot; every placement rotates the pivot, so the oar turns about the grip.

Three placements, each a position, rotation and world scale:

| Pose   | Parent         | When           |
| ------ | -------------- | -------------- |
| rest   | boat container | nobody aboard  |
| seated | right hand     | `sitting_idle` |
| paddle | right hand     | `paddle`       |

The rest pose divides out the container's scale, so one scale number means the same size in every pose. The active pose is written every frame, after Inyo's mixer and the seat snap, so slider edits land at once.

Changing parent (boarding, leaving) snaps. Between seated and paddle the hand bone itself jumps from the lap to the grip, so blending the two local offsets would still whip the oar. The blend runs in hull space instead: the oar's placement relative to the boat at the switch is eased over 0.25 s toward wherever the bone now puts it.

## 5. Wake

Two 512² half-float targets ping-pong over a 48 m square that follows the boat in whole-texel steps, so each frame's shift is an exact texel offset and the trail never smears. Each frame the pass re-reads the previous map at that shift and stamps a capsule from last frame's stern to this frame's, so fast frames leave no gaps.

The two channels have separate jobs:

- **R, intensity.** Blurred a little, decays by `exp(-dt / 0.75)` and a small linear subtract so the tail reaches exactly zero. It drives opacity only.
- **G, shape.** Dilated outward each frame by `spreadSpeed · dt` in texels (sub-texel offsets lean on bilinear filtering), so the footprint widens like a real wake's trapezoid. It never decays: any decay would pull every contour inward during the fade and the pattern would collapse on itself. When the trail is surely dead the whole map is cleared instead.

The stamp follows the stern's real speed, so turning in place churns water too. Opacity of the stamp eases toward that speed (in at 2.5, out at 1.2 per second), but stamping itself needs real motion, so a stopped boat does not park a fading blob. The emitter sits behind the stern going forward and behind the bow in reverse; when it flips, the stamp segment restarts there instead of streaking across the hull. Once no stamp has landed for four fade times, the pass stops running and the map is cleared, so an idle boat costs nothing.

One Lambert quad over the region draws the foam with the water's light and fog: rounded voronoi cells (a domain-warped cell edge, drifting slowly) fill the interior where the shape is over about 0.55, a rim outlines that wedge, and two dashed streak lines ride the shape's outer falloff, so they diverge and curve with turns. The streaks keep full opacity until the trail is nearly gone.

## 6. Save

`Game` hands the boat's x, z, heading and whether Inyo is aboard to the save each second. On load the boat returns to that spot unless it was saved against a different default spawn or the spot lies in a region that is still locked; then it starts moored on the Blue region's lake bank at (-37, 229), bow out over the lake. if Inyo was aboard, she is seated again on the first frame.

## Panel

`Systems` > `Boat`: drive values, seat offset and yaw, wake look, and a material dropdown each for the boat and the oar. `Oar` pins a pose (which also forces the matching clip), freezes the mixer and scrubs the stroke so a grip can be tuned across the whole stroke, edits each pose, copies a pose to another through world space, and derives both in-hand poses from the rest pose (this overwrites them).
