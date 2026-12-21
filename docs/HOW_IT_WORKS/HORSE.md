# Horse (Horo)

`F` near Horo (within 2.5 m) puts Inyo on his back; `F` again gets her off. The `Get off` prompt shows once he has stood still for `promptAfter` (3 s). The `ride` key and its prompt are shared with the boat and separate from `E`, so a pickup beside him shows both prompts. `E` does nothing while she rides. WASD steers relative to the camera, holding `Shift` gallops. `Game/Systems/Horse/Horse.ts` owns him, `HorseAnimation.ts` the clips, `HorsePath.ts` where he may go, `HorseCall.ts` the whistle, `HorseShore.ts` his way out of the water, `HorseRoute.ts` the route both follow, `HorseStamina.ts` the stamina; `Config/horse.ts` holds the values.

He is earned from the sealed chest on the ring trial's spire (RING_TRIAL.md): `Horse.unlock(at)` places him at the foot of the spire, and the Calling Horo lesson teaches `X` to whistle him. `HORSE_START.isUnlocked` is false; set it true to open him for testing, and he then stands near Inyo on a save without him.

## Concepts used

- **Passenger, not child**: like the boat, his seat's world position and full tilt are copied onto Inyo each frame. `player.isCarried` is true in the boat and on the horse.
- **Synced clips**: Inyo's riding clips have the same length as his, so she is set to the same share of the clip each frame and never drifts.
- **Look-ahead**: he checks the ground and walls past his braking distance, so he slows before a blocker.

## 1. Models

- `models/horse/horo.glb`: mesh, rig and nine clips (idle, look around, graze, walk, trot, gallop, swim, rear, gallop jump), with a 1024 px WebP texture. The shoulder and haunch skin follows the shoulder, upper arm and thigh bones, so a leg swings from the body and not from the elbow.
- `models/player/inyo_ride_clips.glb`: Inyo's seven riding clips only. Her legs are spread to sit against his sides at `HORSE.scale`; another scale needs them posed again. `inyo.glb` is unchanged.

## 2. Riding

- Trot 4.2 m/s, gallop 9 m/s, swim 3 m/s. Gait follows speed. A `stride` is the speed his hooves move at in the clip, so the walk does not slide. Trot and gallop stay near their authored speed (`maxRate`), which looks calmer, so hooves slide a little.
- Stamina is three times Inyo's and shows on the same wheel: about 19.5 s of gallop. Empty, he only trots until it is full again, about 15.5 s. Hers refills while she rides.
- On a slope his body tips up to `maxPitch` (26°) and `HorseLegs` bends the higher legs up to `maxLift` (0.18 m), so his hooves meet the ground as he crosses it.
- He never rests on a steep place. Left without steering while his feet stand more than `levelOff.spread` (0.45 m) apart in height, ridden or not, he turns and walks to the nearest level ground within `levelOff.reach` (6 m). With none in reach he stays put.
- He walks into and out of the water over any steep shore no higher than `path.bank.height` (1.2 m). Taller cliffs still stop him.
- `Space` standing, walking or trotting makes him rear (1.7 s): he brakes to a stop and neighs, or snorts if he neighed in the last `rearNeighGap` s.
- `Space` at a gallop makes him jump (1.2 s, about 9 m). The height is in the clip; the code only carries him forward and eases his feet from the takeoff height to the landing height. The last frames of the clip are the gallop itself, so `exitPhase` must match the frame it hands over on.
- `HorsePath.canJump` asks for a clear run-up, nothing taller than `jump.clears` on the way, and dry, walkable, open ground to land on. Otherwise he refuses and rears.
- He cannot be left during either move, and does neither in deep water.
- Bow, glider and spring pads are blocked. The chosen pet leaves the world and comes back when she gets off.
- A hit hurts her but does not knock her off. If she is downed, she is put on the ground.
- Hooves: `HorseHooves` finds the four soles in the mesh and follows them with `FootPlant`, shared with the wolves. Each time one comes down it emits `printed`, with or without a rider, never while he swims. `HorseTracks` turns it into:
  - a print on the sand and snow patches ([TRAILS.md](TRAILS.md)), values in `HORSE.prints`;
  - dust from `HORSE.dust.from` m/s up, on dry ground ([LANDING_DUST.md](LANDING_DUST.md));
  - a splash in shallow water, stronger the faster he goes ([WATER.md](WATER.md)), values in `HORSE.spray`. A bigger one marks the moment he starts to swim (`plunged`).
- The `riding` lesson ([DISCOVERY.md](DISCOVERY.md)) teaches the ride keys, gallop, jump and getting off on the first ride.

## 3. Where he can go

- Ground where Inyo would slide (`isCliff` and steeper than `maxWalkableSlope`) stops him, and so does a rise past `path.maxRise` (40°). Slopes are measured from the ground under him, not from his body, whose height trails the ground on a fast climb. The wall rays ignore terrain, which the slope check covers. Trees, rocks and region borders stop him through their colliders.
- No shrine: his nose stays `SHRINES.keepOut` m from its centre, ridden or not. Inyo gets off and walks in.
- He steps up to 0.5 m and tries small detours round a blocker.
- He floats in deep water. She can get off and on there too: she slides off beside him and swims.
- Left in deep water he waits while she is within `roam.waitNear` m, then swims to the nearest dry, open ground (`HorseShore`, values in `HORSE.shore`) and walks out. If she comes back beside him on the way, he stops for her. If she gets farther than `animateWithin` m, he is put on that shore at once.
- She gets off to his left, else his right, else behind, wherever there is level ground.

## 4. Save and maps

- `Game` hands `Horse.snapshot` to the save's `horse` section each second: position, heading, whether Inyo was riding, and `isUnlocked`. `isUnlocked` is true only once `Horse.unlock()` was called, never from the testing start.
- On load he returns to his spot, unless it lies in a region that is still locked. If Inyo was riding, she is back on him on the first frame, in deep water too, and her pet stays hidden.
- While locked he is hidden, silent, off the maps, and has no collider.
- Both maps show him (`map-horse` icon) unless she is riding him. The minimap drops him past its rim, like the boat.

## 5. Whistle

`X` calls him while Inyo is on her own feet (not riding, boating, gliding, downed or in a shrine hall). `HorseCall.ts` finds the way, `Horse.come` walks it; values are in `HORSE.call`.

- The control hint `callHorse` shows the key while she stands on her own feet and he is more than `hintPast` (8 m) away and not already coming. The bow and glider hints take its place.
- She whistles, and `answerAfter` (0.9 s) later he neighs and sets off. He gallops, trots the last `gallopPast` m and stops beside her. The route follows her every `replan` s. Called, he gallops even when riding has tired him out.
- The route comes from the shared `PathFinder` on the swimmers' grid (`Game.swimmerGrid`, shared with Shio), so he crosses rivers.
- That grid allows steeper ground than he can climb, so `HorseRoute.isRideable` walks the route with `HorsePath.clearance` first.
- Within `reach` (45 m), or `seenReach` (66 m) while he is in view, he runs the real way if he can make it in time. Farther off, in another region, too slow, or with no rideable way while off screen, he starts from an open spot nearer to her. The heading from her to where he really was is tried first at every distance in `radii`, then the headings to either side, so he comes from the side the map shows, and takes about as long from anywhere on the map. Spots nearer than `seenPast` (65 m) must be outside the camera's view. A horse on screen tries to walk first.
- He should be with her within `limit` (12 s) of the whistle. `HorseRoute.rideTime` estimates the rest of the route from its length and the water on it. At each replan, once he would be more than `grace` s late, he is moved to a spot at one of `nearRadii`, off screen and on a quicker route, at most `hurries` times. This can take him out of view while he is on screen. The clock holds while she glides. The limit is a target, not a guarantee: if she keeps running, or no open spot is near, he takes longer.
- More than `lostPast` (90 m) from her he starts over from a nearer spot with a new limit, once she is not gliding.
- Stuck for `stuckAfter` s, he is moved again to a spot at one of `nearRadii` whose route keeps `avoid` m clear of where he got stuck, at most `moves` times, then stays where he is.
- With no way at all she gets the toast `horseUnreachable`.
- Getting on him, boarding the boat, being downed or entering a shrine ends the call. While Inyo is in a shrine hall he stays frozen where he was (`Horse.suspend`), and at the shrine outside he stops at its edge.

## 6. Left alone

`HorseRoam` runs while nobody rides or calls him, he is not swimming, and he stands on ground he can rest on. Values are in `HORSE.roam`.

- Where he is left becomes his home. Every `pause` s he walks a few steps to a dry, open spot within `radius` m of it, or turns to face Inyo if she is within `faceWithin` m. He sets off and slows down with `ease`, far softer than under a rider.
- In between he grazes and looks around, more often than under a rider. He finishes that clip before he moves.
- His head follows Inyo while she is near and he stands idle (`TurnBend` look shares on the neck and head).
- He stands still while she is within `waitNear` m, so she can get on.
- Beyond `animateWithin` m he does not move at all, unless he is called.

## 7. Not yet

Needed before release:

1. **Unlock trial**: the ring course and the chest on its spire are built (RING_TRIAL.md). The chest opens once all 8 rings were taken in one flight and gives Horo; until then he is not in the world. Left: his reveal below the spire.
2. **Neighs**: `horse_neigh` (two takes) already plays as he breaks into a gallop and as he answers the whistle. One more belongs to the moment he is unlocked.

Polish:

3. **Getting on and off** is instant. A short camera ease or fade would hide it.

To check in play:

- His sounds by ear: levels, hooves on each surface, the swim loop.
- The bow and glider blocks, with a save that owns both.
- Every pet returning after a ride; only Mavi was tried.
- Wolves and bats attacking while she rides, and being downed on his back.
- Locked region borders, at a gallop and while swimming.
- Winter snow depth, low quality, and frame rate with him on screen.

Open question: [ROADMAP.md](../ROADMAP.md) lists the horse as the Highlands companion and a mount as new in v3. Update it now that Horo is in v1.

## 8. Debug

`Systems` > `Horo`: riding, swimming, speed (read only), `material` dropdown, reset.
