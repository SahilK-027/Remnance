# Ring trial

Horo's trial in the Red region. Inyo climbs a hill near the Red Shrine, glides off it and takes 8 balloon rings in one flight to the top of a spire. `Game/Systems/RingTrial/RingTrial.ts` runs it, `TrialRing.ts` is one ring, `RingUpdraft.ts` the rising streaks; `Config/ringTrial.ts` holds every value.

## Concepts used

- **Fixed course**: the rings and the spire stand at written positions and never move aside, the same for every player.
- **Swept plane test**: a ring counts when the line her body made this frame crosses the ring's plane inside the hole, so speed never skips one.

## 1. Course

- **Start**: the hilltop at (-74, -158), about 20.6 m high and about 120 m on foot from the Red Shrine. She glides off its south-west edge, between the pines on its crown.
- **Rings**: one S over the open field south-west of the hill, about 22 m apart: it bends one way through rings 3 to 5 and back through 6 to 8, never more than 0.5 rad between two rings, so there is no zigzag steering. Two dives (rings 3 and 6, about 2 m under the glide, so she must hold W briefly) and the smaller holes make it a little hard. Holes are 3 m in radius. The field's trees (11 to 15 m) stay below each hole or at least 4 m to the side.
- **Updraft**: each ring lifts the glider `lift` (2 m) when taken (`Glider.raise`). The rise follows a sine over `GLIDER.raiseTime` (1.6 s), so it eases in and out instead of jolting; a ring taken mid-rise adds what is left. It about matches what she sinks over 22 m, so the rings hold their height between the dives. Without it a 20 m hill reaches nowhere near a tall spire.
- **Streaks**: thin light streaks rise through every ring still to take (`RingUpdraft`, one instanced draw, billboarded about the vertical in `Shaders/RingTrial/updraft.vert`), so the lift is seen before it is felt. They fade with the ring when it is taken, and take the wind lines' `AirTint`, so they dim and warm with the day and grey in rain.
- **End**: the spire (`ringSpire` in `Config/spires.ts`) at (-253, -185), straight on about 17 m past ring 8. It stands on the stream's south-west bank with about a third of its foot in the water; the channel stays about 13 m wide. It is 10.3 m tall from 4.4 m ground, so its crown (about 14.7 m) is about 1.5 m under a steady glide. Climbing only works on terrain, so the spire cannot be scaled; its collider is its own drawn mesh (a Rapier trimesh), so she cannot slip into it either. `girth` 2.2 keeps the crown about 6.5 m across. The crown lies off the site's centre; the yaw turns it onward along the flight.

Rings may be taken in any order. A ring glows only as it is taken. Rings use the model's own standard material, so they light like the rest of the world at night.

Heights come from a steady 12:1 glide estimate over the baked terrain and tree placement (start 23 m, path taken 8 % longer than the chords, ring centres 0.5 m under the glide, dives 2 m more). After moving anything here or changing a glider value, check them again.

## 2. Run

Reaching the hilltop shows the rules once per visit. Taking a ring glows, spins and shrinks it away, plays the next note of a pentatonic scale and shows the count at the top right (`UI/RingCount`). Taken rings stay gone for the rest of the flight.

The flight is judged when she first touches ground or water. With every ring taken and that touch on the spire's crown (within `goal.radius` of its highest point and no more than `goal.below` under it) the trial is done: `isDone` is set, `completed` is sent and the rings stay gone. Anything else, a ring missed, a landing short of the spire or being downed, brings every ring back, clears the count and shows how many she had; it costs nothing else. The spire can only be reached by glider, and only with the rings' updrafts, so the rings must come back after a miss.

Within `areaMargin` of the course the glider needs no repacking, so a retry can start at once.

The debug panel (Systems, Ring trial) has a button to the start and one that brings the course back after a win.

## 3. Reward

A sealed chest (`redHoro` in `Config/chests.ts`, `sealed: true`) sits on the spire's crown. It cannot be opened until the trial is won: `completed` unseals it (`Chests.unseal`) and the unsealed ids are saved with the chests, so a win survives a reload even before the chest is opened. On load, an unsealed chest marks the trial done (`RingTrial.markDone`) and the rings stay gone.

Opening it gives the `horo` reward: Horo joins (`Horse.unlock`) at the dry bank west of the spire, facing it, and Inyo earns the Trail Rider outfit. The Horo card shows first, then the outfit card; a few seconds later the Calling Horo lesson teaches `X` to whistle him. From then on he shows on the map and minimap like any time he is unlocked. Neither Horo (`HORSE_START.isUnlocked`) nor Trail Rider (`LOADOUT.startOutfits`) is open from the start any more.

Landing on the spire without every ring resets the course with its own note, saying the chest opens only after all 8 rings in one flight.
