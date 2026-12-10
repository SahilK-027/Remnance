# Story intro

## Concepts used

> [!NOTE]
>
> - **Soundtrack is the clock**
> - **Baked scene art, coloured at runtime**
> - **Shader sky behind, shader mist in front**
> - **Scene behaviours keyed to narration lines**

The intro plays once per game, after the main loader's `begin` and before the quality picker and title screen. `settings.introSeen` in the save marks it watched; New Game clears it. It lives in `UI/Intro`.

## 1. Timeline

`Config/intro.ts` holds 13 scenes (art file, pan, weather, tint, palette, subtitle lines) and `clips`, the start and end of every narration line inside `vo_intro.m4a`. `IntroTimeline` lays the lines out: a scene's first line starts `timing.lead` s in, later lines keep the narrator's own pause (at least `minGap`), and the scene ends `tail` s after its last line (`lastTail` for the final one), never shorter than `minDuration`. The soundtrack was mixed with the same rules, so subtitles land on the voice.

The picture reads its time from the track's `currentTime`, extended between ticks by at most 0.25 s. If the track fails or has not started after `startTimeout` s, the picture runs on the wall clock in silence.

## 2. Layers

Back to front, inside a letterboxed stage with 12vh bars:

1. `IntroSky` draws the painted sky at half resolution in WebGL: gradient, glow and sun disc, light beams, low fog, veil, paper grain and vignette (`Shaders/Intro/sky.frag`).
2. `IntroArt` mounts the scene's SVG (`public/assets/ui/intro/`). Each `.layer` carries a `data-depth`; its colour is mixed from the palette's fog to ink by depth, so far ridges fade into the air. Map pieces, lamps, runes and glows get their colours here too. Every frame the layers pan by depth and push in slightly, and `.flock` birds drift and flap.
3. A second `IntroSky` in mist mode draws drifting fog over the art. Scenes flagged `isCreeping` also draw the curse: a ragged front of pale mist that closes from the screen edges toward the centre.
4. `IntroWeather` draws petals, leaves, snow, rain, motes or fireflies on a 2D canvas. Weather fades out with the old scene before the new one fades in.

Palettes blend over `paletteFade` s at each scene change; a palette with `veilTo` darkens through the scene.

## 3. Scene behaviours

`IntroScenes.update` runs the scene's own motion from its local time and line starts: walkers, the leaving keepers' lamps going out, windows darkening, the curse creeping in and being pushed back by the wall of light, wolves stepping out of the fog and howling, the bat swarm crossing the moon, eyes blinking open, runes relighting, the boat and companions, the map wipe that wakes the Blue region, and Inyo before the last wall.

## 4. Controls and exit

SKIP (Remnant, with the key hint in Fira), Space or Escape ends it; every key and click is caught so nothing reaches the game. The volume button mutes the track; the fullscreen button toggles fullscreen. On finish the stage fades over 2.2 s, the soundtrack fades out, and `finished` fires. The music director stays silent during the intro (`MusicStage` `intro`). The track plays through the mixer's master gain, so the Sound switch and master volume apply.
