# Wolves

## Concepts used

> [!NOTE]
> - **One pack on screen, the rest frozen**
> - **18-state brain on a state clock**
> - **Attack token shared through the pack**
> - **Arrow hits on the skinned body, coded by generation**
> - **Paw prints from measured pads and a foot-plant detector**

`Entities/Wolves/WildWolves.ts` owns the dens, which pack is on screen, deaths, loot and arrows. `WolfBrain.ts` decides and moves each wolf. `WolfRig.ts` is one wolf's body: materials, clips, bend, paw stamping and the body raycast. `WolfTemplate.ts` measures the model once. Numbers live in `Config/wolves.ts`.

## 1. Dens

`wolves_placement.bin` holds 6 packs and 15 wolves. Type 0 rows are packs (`region, x, z, guard`); type 1 rows are wolves (`pack, mate, extra, region, homeX, homeZ, yaw, bold, sly, flank, circleDirection, shoreSide, side, hunger, coat, size`). `coat` is 0 brown, 1 grey, below 0 for a wolf whose body is built when it first comes out.

Each region has a lone lead's den and a guard den near its shrine. Packmates come out once Kiro is tamed; guards (`extra` in a guard den) come out, Kiro tamed or not, while their region's shrine is still asleep, 1 at Blue, 2 at Red and 3 at Green (`WOLVES.wild.pack.guardCounts`), and leave once it wakes. The debug `arePacksOut` toggle sends every pack out. A wolf's index stays the same across saves. Once Kiro is tamed every wild wolf takes the other coat, the baked coat included; wolves on screen at the tame change on their next respawn.

Only one pack is on screen: the nearest within 120 m of Inyo, favoured by 20 m once picked. A pack busy with Inyo (hunting, alert, or a body lying there) stays on screen out to 140 m. A pack that leaves the screen mid-hunt goes home at once. Dens within 140 m of where Inyo starts stay empty until she walks 140 m off them.

Mixers tick every frame within 50 m, every other frame beyond.

## 2. Roaming

On first show a wolf snaps its home to walkable ground and builds 6 patrol points on a wobbly ring 12 to 26 m round it. It walks to a point at 2.2 m/s (now and then 1.8 times faster), then idles, looks round or sniffs for 2.5 to 7 s. Packmates follow the lead 3.2 m behind and to the side.

A lead that is not hungry and has Inyo over 30 m away hunts the nearest live rabbit within 80 m (Rabbits is its `WolfPreySource`). Rabbits bolt from it inside 10 m. It catches within 1.5 m, eats for 9 to 14 s, then waits 150 to 260 s before hunting again.

## 3. Noticing Inyo

Awareness (0 to 1.2) builds while Inyo is in its region within 42 m: faster the closer she is, 1.8 times when she runs, 0.55 times when she stands still, 0.45 times behind it, half beyond 10 m with no clear nav line. Night widens the radius by 1.25 and the gain by 1.4. It decays at 0.22 per s.

| Awareness | What happens                                                   |
| --------- | -------------------------------------------------------------- |
| 0.3       | `alert`: stops, faces her, Notice clip                         |
| 0.75 to 1 | `stalk`: commits, bolder wolves sooner; within 13 m it commits |

An arrow landing within 12 m startles a calm wolf straight into `alert`. Once one wolf hunts, packmates join after 0.3 to 1.2 s.

## 4. Fight

| State    | What happens                                                                   |
| -------- | ------------------------------------------------------------------------------ |
| stalk    | Closes in from 1.6 to 2.5 rad off her facing; may roar first when over 9 m off |
| circle   | Rings her at 5.5 to 8.5 m, 3.6 m/s, pausing or flipping direction now and then |
| rush     | Runs in at 10 m/s, weaving 2.4 m under her drawn bow; may feint and back off   |
| windup   | AttackStart at 1.35 speed; aim locks 0.35 s before; 16% never lunge            |
| lunge    | Leaps up to 3.6 m; bites if the muzzle ends within 1 m of her                  |
| recover  | AttackEnd                                                                      |
| backstep | 1.6 m back over 0.8 s, then circles or rushes again                            |

One wolf of a pack attacks at a time, with 1.2 s between attacks. A miss may chain a quick second lunge. Each lunge shortens the next circle (12% per attack, up to 40%). When Inyo runs, the wolf rushes and bites on the run.

Each wolf hunts a target, Inyo or Kiro (KIRO.md). While it hunts it scores both by distance and who is pressing it, and switches at most every 2.5 s. Each target has its own attack token per pack, and packmates circling the other target are left out of the circle split.

A bite costs 2 hearts and knocks Inyo back 4 m/s for 0.18 s (`PlayerKnockback`). Inyo cannot be bitten in the boat, gliding or swimming, or within 0.9 s of the last hit. Once she is down every hunting wolf goes home and leaves her be for 40 s.

A wolf gives up past 70 m from her, 110 m from home, or after 8 s with no route. With no route because she is in water, it paces the shore for 14 s first, and comes straight back within 24 m for 25 s after. Half a pack down: the rest run home with a 60% chance, 25% for guards.

## 5. Pinned by Kiro

Kiro's second bite on a wolf pins it: flinch held for 2.5 s. An arrow downs a pinned wolf from any range. Not shot, it tears free, bites Kiro if he is within 3 m and turns on him. A pinned wolf is left out of the pack's loss count and the home spread.

## 6. Arrows

`WildWolves` is a huntable (ARCHERY.md) with the `bloodSparkle` hit effect. A sphere round each wolf filters the arrow, then `WolfRig.raycastBody` skins the body on the CPU and tests every triangle. The hit bone is the one with most skin weight on that triangle.

The hit index packs `(generation * 32 + wolf) * 256 + bone`. A wolf bumps its generation when it heals, fades or respawns, which drops its arrows.

A hit counts only while it hunts Inyo within 18 m: a head hit or any body hit (1 hp) downs it. Any other hit grazes: no hp lost, the wolf hunts her past the lose radius for 20 s and does not flinch again within 4 s.

Arrows aimed at a wolf for 0.35 s make it jink sideways at 8 m/s (70%, more for sly wolves). A loosed arrow that misses can set off the rush at once.

## 7. Down, dead and loot

The first wolf downed while Inyo has no companion lies down alive: LieDown at 1.5 speed, then LieLoop. `downed` fires. E tames it into Kiro; another arrow or `waitHours` (7.2 game hours, 3 real minutes) kills it. Until it is tamed or dead, any other downed wolf dies at once. It is saved with Kiro's section until then.

Any other downed wolf plays Death and bleeds a 1.65 m pool. It lies 25 s, then fades bottom up over 1.8 s in a warm dissolve. Pressing interact within 3.2 m takes its meat (`meatPicked`) and fades it over 0.8 s.

A body lies with the ground: pitched along the slope, rolled across it and raised until the torso rests on the terrain. Paws and nose may hold it up 0.06 m more.

A dead wolf comes back home after 300 s, once Inyo is 50 m off and the rest of its pack is ready too. A respawn picks a coat and a length within 5% of 2.2 m.

## 8. Paw prints

`WolfTemplate` measures each paw pad from the vertices its toe bone carries. Within 42 m of Inyo, `FootPlant` watches each pad: one that lifted clear and comes down moving backward under the body plants a print. Prints go to `SandPrints` and `SnowCover` through `addPaw` (TRAILS.md). Running prints splay, show claws and kick up a mound behind.

## 9. Look

Lambert coat and eye with the `WolfLook` patch: a glowing iris, brighter at night (0.35 by day to 0.7), and per-wolf uniforms for the dissolve cut and the hit flash. Turns bend the spine, neck, head and tail (`TurnBend`, TURNING.md).

## 10. Save

Kill timers go in the save's `hunts` map as `wolf:<index>`, epoch ms the wolf respawns at.

## 11. Debug

Entities, Wolves: counts, the packs-out toggle, Go to nearest pack (puts Inyo 55 m from the nearest wolf, past its sense radius), List to console, the material dropdown and Reset.
