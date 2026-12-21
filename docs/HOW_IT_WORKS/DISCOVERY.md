# Discovery

How the game teaches controls and hands out gear: six short lessons, reward chests, and the Kiro hunt mark.

## Files

| File                                     | What it does                                                      |
| ---------------------------------------- | ----------------------------------------------------------------- |
| `Systems/Lessons/Lessons.ts`             | Lesson queue, step progress, skip, saved seen list                |
| `UI/LessonTab/`                          | Lesson tab: medallion disc, rim progress, step diamonds, one line |
| `World/Chests/Chests.ts`                 | Chest spots, lid clip, colliders, open state, glow timing         |
| `World/Chests/ChestGlow.ts`              | Additive light shafts and core over an opening chest              |
| `UI/ItemGet/`                            | Reward card in the upper third of the screen                      |
| `Entities/Kiro/HuntMark.ts`              | Paw-over-chevron above prey Kiro marks (KIRO.md)                  |
| `Config/lessons.ts`, `Config/chests.ts`  | Lesson text and keys, chest spots, rewards, cards, glow           |
| `Debug/Panels/Systems/discoveryPanel.ts` | Debug controls                                                    |
| `Systems/Achievements/Achievements.ts`   | Season and sky event outfits                                      |
| `Config/outfits.ts`                      | Outfit names, accents, card art, textures                         |
| `UI/RegionNag/`                          | Badge that repeats the skipped-claim reminder                     |

## Lessons

Nine lessons, each shown at most once per save. Only actions with no on-screen prompt and a key nobody would guess get one; pickups, chests and shrines teach themselves through the E prompt.

| Lesson       | Offered                                                             | Steps                           |
| ------------ | ------------------------------------------------------------------- | ------------------------------- |
| `firstSteps` | 1.5 s into a fresh game (no player save)                            | Move, Jump, Sprint              |
| `bow`        | When the bow reward card closes                                     | Take out, Hold Q, let go        |
| `arrows`     | Bow drawn with a second arrow kind owned                            | Switch arrows (`V`)             |
| `glide`      | When the paraglider reward card closes                              | Glide                           |
| `tame`       | Within `tameDistance` m of the downed tameable wolf, Kiro not tamed | Tame (`E`)                      |
| `kiro`       | First time the hunt mark shows with Kiro tamed                      | Send Kiro (`R`)                 |
| `riding`     | While riding Horo; getting off early brings it back next ride       | Ride, gallop, jump or rear, off |
| `heal`       | Below full hearts, away from a downed tameable wolf                 | Open the bag (`I`)              |
| `callHorse`  | Four seconds after Horo joins, or when he is far off and callable   | Whistle for Horo (`X`)          |

`offer(id, delay)` queues the lesson unless it is seen, queued or showing. A lesson is marked seen when it ends: finished, skipped or timed out, so a reload mid-lesson brings it back. Lesson text may hold `{key}` slots; each takes the next key chip in place, and leftover keys follow the text. A queued lesson starts once the previous one has been gone for `gap` s, the moment is calm, and Inyo is on foot: grounded, not gliding, paddling or swimming (`glide` and `riding` are `isLive`, so they may start off her feet). It drops if it waits more than `waitLimit` s of non-calm time.

Calm means: not in a shrine hall or shrine travel, no wolf hunting Inyo, no bat swarm attacking, no Kiro question waiting, Inyo not downed, no reward card up, no chest lid opening. If the moment stops being calm, or a lesson that is not `isLive` loses its footing, while it shows, the tab hides and comes back when calm again; its timer pauses.

Each step finishes on a signal from `Game.updateDiscovery` or an event: `moved`, `jumped` (player event), `sprinted`, `bowDrawn`, `shot` (archery `fired`), `glided`, `kiroSent` (hunt pressed while the mark shows), `arrowSwitched` (`switchArrow` changed the kind while the bow is drawn), `wolfDecided` (Kiro `tamed`), `horseMoved`, `horseGalloped`, `horseTrick` (he reared or jumped), `horseLeft` (she got off while the lesson showed), `horseCalled` (`whistle` pressed while Horo can come). A finished step shows gold for `okTime` s, then the next step shows. A lesson ends after its last step, after its `life` s, or on Esc (`menu` action; with no lesson up, Esc opens the System menu). The saved setting `settings.lessons` turns all lessons off.

## Chests

Nine chests in `CHESTS.spots`: three Blue, three Red, three Green. Two are sealed until their trial is won: Horo on the ring spire (RING_TRIAL.md) and the Venom Arrow by the hurdle trial's flag (HURDLE_TRIAL.md). Each is a clone of `chest.glb` grounded on the height field with a fixed cuboid collider. The bow and paraglider are only found in chests: the bow key and the glide key do nothing until `loadout.gear` has them. `LOADOUT.testingUnlocked` works only with `?mode=debug`: it gives every companion but Kiro and every arrow kind, and shrines asleep keep their arrow. It gives no gear; use the debug Gear toggles. Without `?mode=debug` everything is earned in play.

Pressing interact within `reach` m of a closed chest (outside shrine halls) opens it:

1. Lid clip `Open` plays once and clamps. Inyo is control-locked for `lockTime` s, only if nothing else had locked her.
2. Glow shafts rise between `glow.rise.start` and `glow.rise.end` s.
3. At `cardDelay` s the `opened` event applies the reward (gear, outfit and arrow into the loadout; food is recorded in the opened list only, until the inventory exists) and the reward card shows.
4. The card holds 3.6 s, or closes on interact after 0.8 s. Closing it fades the glow over `glow.fade` s and offers the matching lesson.

Opened chest ids save in `chests.opened`; opened chests load with the lid open and no glow. The glow mesh is one merged geometry, hidden when its intensity is 0, so shader warm-up compiles it at load.

The outside prompt shows `Open` when a chest is in reach, otherwise the shrine entry text.

## Travel and companions

`Systems/Travel/TravelTracker.ts` counts horizontal metres Inyo moves each frame, saved in `travel`. `total` counts every way of moving, `onFoot` walking and running only, `swum` swimming out of the boat. A frame step over `TRAVEL.maxStep` (60 m) is a teleport and is skipped; nothing counts inside shrine halls or during shrine travel.

| Milestone | Distance      | Grants            |
| --------- | ------------- | ----------------- |
| `mavi`    | 400 m total   | Mavi, Mavi outfit |
| `shio`    | 2 km swum     | Shio              |
| `reva`    | 6 km total    | Reva, Reva outfit |
| `jungle`  | 20 km on foot | Jungle outfit     |

Crossing a milestone emits `reached`; Game adds the companion and outfit to the loadout and shows the milestone's card. The first companion earned comes out on its own (`Loadout.earnCompanion`). Cards earned while another shows wait their turn in `ItemGet`. On load, milestones already passed are granted quietly, so older saves catch up without cards. Outfits are recorded in the loadout until the inventory can wear them.

## Outfits

Inyo has thirteen outfits (`OutfitId`). Sunny Fields is the model's own look and always owned. `LOADOUT.startOutfits` lists the outfits owned without being earned. The others are earned:

| Outfit                          | Earned                                         |
| ------------------------------- | ---------------------------------------------- |
| Black Magic                     | Waking the last shrine (`ACHIEVEMENTS.finale`) |
| Mavi, Reva, Jungle              | Travel milestones                              |
| Kiro                            | Taming Kiro; brown or grey to match his coat   |
| Spring, Monsoon, Autumn, Winter | Living through that whole season               |
| Blood Moon, Aurora              | Watching the event                             |
| Trail Rider                     | Opening the hilltop chest east of Red Shrine   |

`Loadout` keeps the earned set and the worn outfit (`outfit` in the `loadout` save). `wear` emits `worn`, and `Game` loads that outfit's texture by asset id, swaps it onto Inyo with `Player.wearOutfit`, then releases the texture worn before. Only the worn texture is loaded: at start it loads with the start assets, so Inyo never shows the wrong look. `wearOutfit` changes each body material's `map` in place and puts the model's own map back for Sunny Fields; a cloned material would lose the fog and dissolve patches.

## Achievements

`Achievements` watches the calendar and the sky:

- **Seasons**: a season counts only when the game starts on its first day or the previous season turns over into it. Each `dayChanged` adds a day. When it turns over with at least `daysPerSeason - 1` days counted, that season's outfit is earned. A debug season skip turns it over too early, so it earns nothing. The season and its day count are saved in `achievements`.
- **Blood moon, aurora**: every `poll` seconds, while the event is `active`, its time adds up, and the time spent outside a shrine hall counts as watched. When it ends, the outfit is earned if at least `witnessShare` of it was watched.

An `earned` outfit goes through `Loadout.earnOutfit`. When it is new, an Outfit reward card shows the reason.

## Skipped claim

Leaving the frontier shrine while its reward waits on the terminal (`active`) and regions are still locked calls `RegionUnlock.skipClaim`. The first time a toast names the region that is waiting, or the last veil. After that the `RegionNag` badge (map region, hidden in shrines) stays until the next claim; clicking it shows the toast again. Both flags are saved with the regions.

## Debug

`?mode=debug` → Systems → Discovery:

- **Lessons**: enabled toggle, showing and seen read-outs, Show each lesson (ignores seen), Skip, Reset seen.
- **Chests**: opened read-out; per chest Go to (teleports Inyo in front of it), Open now, Preview card; Close all; material dropdown.
- **Gear**: bow and paraglider toggles.
- **Travel**: total, on foot and swum read-outs; +100 m and +1000 m walked or swum buttons, which cross milestones and show their cards.
