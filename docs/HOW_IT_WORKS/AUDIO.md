# Audio

## Mixer

`Audio/Mixer.ts` owns the one `AudioContext` and its graph:

```
music decks → menu duck → menu low-pass → music bus ─┐
                                ambient bus ─────────┼→ master → speakers
                                effects bus ─────────┘
```

The System menu's sliders set the buses. A slider value becomes gain through a square (`MIXER.taper`), so the slider feels even across its travel. The music bus also carries `MIXER.musicLevel`, which leaves room for effects and ambience at full settings. Mute sets the master to 0. Every change is a short ramp, never a jump.

Outside play (loading, title, intro, credits) `Mixer.isWorldMuted` fades the ambient and effects buses to 0 over `MIXER.worldFade`, so only music and the intro track are heard. `Game` sets it each audio step from the music stage.

The context starts suspended. The begin press on the loading screen calls `unlock()` inside that click or key press, so the browser lets sound start. The same screen has a Sound On / Off button: it writes `settings.audio.isMuted`, the same value the System menu's mute shows.

`Pause` emits `changed` whenever a reason comes or goes. When the tab hides, the context suspends at once. When the window loses focus (with Pause on blur on), the master fades out over a fraction of a second and the context then suspends. Coming back resumes and fades in. An open menu or map ducks the music to half and muffles it with a low-pass filter, so the score stays under the menu instead of stopping.

## Music

Every track in `public/assets/audio/music/` is AAC, levelled to -20 LUFS integrated with plain gain (no compression), so no track is louder than another by itself. `MUSIC.gain` then sets each scene's level on purpose.

`Audio/Music.ts` plays tracks on two `MusicDeck`s. A deck is an `<audio>` element that streams the file, fed through the context into its own gain node. A scene change fades the old deck out while the new one fades in. Fades use exponential approach curves, which sound even to the ear.

| Scene   | Track                                      | Plays                                                    |
| ------- | ------------------------------------------ | -------------------------------------------------------- |
| title   | `music_title`                              | looped, from the begin press until play starts           |
| credits | `music_credits`                            | looped, while the title screen shows the credits         |
| world   | `music_world_day_*`, `music_world_night_*` | one track, then silence, then another                    |
| shrine  | `music_shrine_blue`, `_red`, `_green`      | the hall's own track by region, then silence, then again |
| hunting | `music_hunting`                            | looped                                                   |
| danger  | `music_danger`                             | looped                                                   |

World tracks come from a shuffle bag: each plays once per round and never twice in a row. Night (19:00 to 06:00) uses its own list. The score is sparse on purpose: the first world track waits `firstWorldDelay` after play begins, then `worldGap` (60 to 150 s) of quiet between tracks, and `returnDelay` after danger or hunting ends, so the island's own sound carries most of the time.

## Director

`Audio/MusicDirector.ts` picks the scene each frame from a `MusicState` that `Game` fills in:

1. Loading screen: silence.
2. Title screen: title, or credits on its credits page.
3. Inside a shrine hall: that hall's shrine track.
4. Danger: a wild wolf hunts Inyo (stalk to retreat, not while it fights Kiro) or a bat swarm attacks, and Inyo is not downed. Holds `dangerHold` after the last threat.
5. Hunting: the bow has been out for `huntEnter` (6 s), so a quick shot stays quiet. Holds `huntHold` after the bow goes away.
6. Otherwise the world score.

Danger and shrine changes happen at once. Calm changes wait `minScene` since the last change, except hunting back to world. Danger and hunting fade out slowly (`fades.calm`), so the fight's end is not an abrupt cut.

The director keeps running while menus are open, so the score never restarts behind a menu. It stops while the game is away (hidden or out of focus).

## Effects

`Audio/SoundEngine.ts` plays every effect and ambience loop. Each sound in `Config/sound.ts` has a group (footsteps, player, inyo, hunt, creatures, world, shrine, ambience, ui, stings), a take count and a level. Its settings are the base settings, then its group's, then its own.

Files live in `public/assets/audio/sfx/<group>/sfx_<name>[_<take>].ogg` and `public/assets/audio/ambience/amb_<name>.ogg`. `SOUND_TAKE_LEVELS` holds each file's measured loudness (one-shots: loudest 100 ms; loops: whole file). A take plays at `level - measured` dB, capped at +12 dB, so every take of a sound and every sound on the ladder lands where the table says, whatever its file loudness:

| dB         | Sounds                            |
| ---------- | --------------------------------- |
| -15        | wolves, fire arrow hits           |
| -16 to -18 | Inyo hurt, shrine moments, stings |
| -16 to -20 | bow, hits, landings               |
| -19 to -24 | creatures, world props, UI        |
| -25        | footsteps                         |
| -31 to -34 | ambience beds                     |
| -36 to -42 | rain and wind                     |

A one-shot picks a random take (never the last one again), with small pitch and gain jitter. Sounds load on first play and are dropped after 90 s unused; the core set (UI, bow, landings, common footsteps) decodes at start and stays. A sound not decoded in time plays late only within its `maxDelay`.

Voices: at most 32. Each sound has its own voice cap and cooldown, so ten arrows landing at once play three. When the cap is full the quietest voice (priority × how audible it is from the listener) is cut if the new one outweighs it. Loops are never cut.

Placed sounds go through an equal-power panner with inverse roll-off and a low-pass that closes with distance, so far sounds lose their air. Sounds past their `maxDist` are skipped before any node is made. The listener follows the camera every frame, right after the camera moves.

## Ambience

`Audio/AmbienceMixer.ts` scores each ambience loop from 0 to 1 four times a second from where Inyo stands and what the sky does, and eases each loop toward its score over a few seconds. A loop streams in when its score passes 0.02 and is dropped after 4 quiet seconds, so only the few loops that matter are decoded.

| Loop                                | Score                                                                                                         |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| meadow, forest_night                | the land bed: meadow on open ground by day, forest_night everywhere at night; forest by day has only birdsong |
| winter                              | the land bed in winter                                                                                        |
| mountain_wind                       | height above the land                                                                                         |
| lake_shore                          | share of a 14 m ring around Inyo under water                                                                  |
| ocean                               | distance toward the island edge                                                                               |
| eerie_mist                          | standing in a region still under the curse, or the blood moon                                                 |
| rain_light, rain_heavy, rain_leaves | rain; a lightning strike turns it heavy for 45 s; leaves under canopy                                         |
| wind_gusts, blizzard                | the live gust, falling snow                                                                                   |

Songbirds call from 8 to 25 m away every 10 to 25 s in day forest and meadow, never in rain, snow or winter. Ambience drops to 60 % while something hunts Inyo, and is silent inside shrine halls and before play begins.

## Inyo

`Audio/PlayerSounds.ts` reads Inyo's state each frame, so no movement code knows about audio.

- Footsteps: each foot bone is tracked against its recent low point; a foot that lifts and comes back down is a step. Steps play only while walking on land, louder with speed. The surface comes from where the foot lands: shrine hall stone, boat wood, water, snow (winter snow layer), sand (the beach ring), rock (steep slope), leaves (deep forest), bare ground under thick canopy (leaves in autumn, mud in rain, else dirt), leaves under part canopy in autumn, else grass.
- Edges: entering water splashes, ledge grab, slip scuff, glider deploy, bow out and away (quiver), bow draw, downed (voice and death sting), out of stamina (panting), stamina back (a soft shimmer).
- Loops: swimming, sliding on rock or snow, falling wind past 6 m/s, glide wind with fabric flutter, boat hull, paddle while moving and water lapping while still.
- Jumps make a cloth rustle, with a voice on one jump in three. Landings come from the landing dust (`landed`), with a footstep and a thump that grows with the fall; hard landings add a body thud. Slipping on rock sends pebbles tumbling. Inyo gasps when a threat first closes in, at most once every 90 s, and grunts on one shot in four.
- A lost heart plays the hurt voice; at one heart or less a heartbeat plays six beats after each hit, then stays quiet. Standing still for 60 s draws one sigh.

## Horo

`Audio/HorseSounds.ts` voices the horse. It is silent when he is out of range (`Horse.isAwake`) or Inyo is in a shrine hall.

- Hooves: each `hoof` event plays `hoof_hard` on rock, wood and shrine stone. Elsewhere it plays `hoof_soft` with the ground's own footstep quietly under it, lower in pitch. In shallow water only the water footstep plays.
- Entering deep water and swimming reuse Inyo's `splash_big` and `swim`, lower in pitch.
- He snorts when she gets on, every 9 to 20 s while she rides, when he slows after 3 s or more of gallop, and every 18 to 40 s at rest without her. When his stamina runs out he breathes hard instead, and does not snort until it is full again.
- He neighs as he breaks into a gallop, then not again for 45 to 80 s.
- Inyo's whistle plays `inyo_whistle_call`; he answers it with a neigh once he is on his way.
- He neighs when he rears too, or snorts if he neighed less than 6 s ago.
- A gallop jump snorts as he pushes off (`jumped`) and adds a deep `land` thump as his front hooves touch down (`landed`), with the hooves on top.

The hooves, snorts, breath and neighs come from Epidemic Sound.

## Events

`Audio/EventSounds.ts` listens to the game's systems and plays their moments, so those systems stay free of audio: arrow release, flight (a whoosh for plain arrows, a loop that follows each fire, lightning or poison arrow), impacts, fire, lightning and poison bursts, deflections, blood hits, leaves brushed, arrow switch; rabbits bolting (once per group) and caught, pronghorns, crabs and koi; bee stings; wolf bites; Kiro tamed and fed; Reva and Kiro asking (Inyo's whistle), Reva's hoot when she asks, her wing flaps and dive, her strike; Shio's chirp when sent to hunt; spring pads; Mavi spotting food; forage picked and shaken loose (rustle, then the fruit landing); chest lids; keys; bones; boarding the boat; blood moon, aurora, outfits earned, travel milestones; thunder (delayed by distance at 343 m/s); bats engaging; shrine entry; region unlock (sting, fog swell, walls dissolving); trials solved, failed and scored; path tiles on correct trial steps only (pitch by column); menu and map open and close; reward cards; cooking (ingredient into the pot, boil, dish ready, refused).

Wolves voice their own clips through `WolfRig`: notice and roar growl, attacks snarl, flinch and death yelp, howl howls. Kiro shares the rig, so his idle howl at night sounds from him.

`Audio/HallSounds.ts` plays each shrine hall's bed while Inyo is inside: lapping water and a faint lightning crackle in Blue, lava and fans in Red, poison bubbling in Green. A bed with `isAtHazard` plays from the nearest lava or poison surface (`ShrineHall.nearestHazard`), moved every frame, so it fades with distance from the pools and moat.

`Audio/WallSounds.ts` hums from the nearest standing light wall point within 45 m. `LightWall` finds that point while it fills its draw window, so it costs nothing extra.

At night the ambience sends a far wolf pack howl from 150 to 300 m away every 90 to 210 s, unless it rains or Inyo is in danger.
