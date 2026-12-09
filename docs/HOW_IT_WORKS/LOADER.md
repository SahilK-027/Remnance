# Loading screens

## Concepts used

> [!NOTE]
>
> - **Own renderer, own canvas**
> - **Veil until everything can show**
> - **Real progress, not a timer**
> - **Season from the player's save**
> - **One recolour chunk, one weather pass**
> - **Pixel-space camera**
> - **Per-letter pointer response**

The main loader opens with the page and stays until the player presses Enter or clicks. The shrine loader covers the hall build when Inyo enters a shrine. Both live in `UI/MainLoader` and `UI/ShrineLoader`. The main loader's three.js scene is in `Loader/`; the shrine loader is plain DOM and CSS, with no WebGL.

## 1. Renderer

`LoaderLoop` owns a `LoaderRenderer` on the loader's own canvas, a `LoaderPointer` and the animation loop. The renderer writes linear output with no colour conversion, and the title's lights are scaled by π, so the clay and stone match the approved art.

Every machine gets the same loader settings (`LOADER_QUALITY`): pixel ratio up to 1.5, MSAA, every particle and weather layer. A 2 s window under 45 fps steps the pixel ratio down by 0.25, never below 0.75. The renderer and its context are thrown away when the screen closes.

While the main loader shows, `Game.update` does nothing; shader warm-up still runs on the game renderer.

## 2. Reveal and progress

Nothing shows until the art textures, the Remnant typeface and both web fonts are loaded and the 3D title is built. Then the canvas, title art and veil fade together.

The bar fills from `Assets.loadedShare(START_ASSETS)` up to `LOADER.assetShare`, jumps by `buildShare` once the world and Inyo are built, and fills once shaders are warm. A full bar waits `readyDelay`, then the bar and LOADING fade and the PRESS ENTER prompt fades in. Enter, Space or a click emits `begin`; `Game` opens the title screen and the loader fades away. The music hook goes on `begin`.

The shrine loader opens when the cover is black, fills from the hall's own asset list, then compile, and lifts once the hall is ready and it has been up for `minShown`. While it covers the screen (`isCovering`, until its fade starts) `Game` skips its own render; world logic keeps running.

## 3. Season

`Game` reads `time.day` from the save before the loader opens and turns it into a season with `seasonOfDay`, the same helper `Calendar` uses. No save gives spring. Every background material includes `Chunks/loaderSeason.glsl`: greens are pulled toward the season's hue, varied a little across each object by its own UV so a moving leaf keeps its colour, saturation and warmth change, winter lifts toward white. Spring leaves the art as painted.

`Loader/weather.frag` is one full-screen pass: two layers of diagonal rain and a darker top for the rain season, three layers of drifting snow for winter. The layer counts are defines from `LOADER_QUALITY`. The debug panel (UI > Loader) switches season and blends to it.

## 4. Main scene

`MainLoaderScene` draws, back to front by render order: the painted plate with drifting clouds and canopy sway, far birds, fog banks, near birds, far leaves, the foliage at both corners, middle leaves, weather, the gems, the near fog, pollen and the near leaves. All noise reads one baked tiling texture.

- Leaves are three instanced draws, one per depth layer. Each frame the leaves of a layer are sorted far to near and written in that order, with their atlas rectangle and haze as instance attributes.
- Birds are one instanced draw per flock, with the wing beat as an instance attribute. The wing mesh is baked data.
- The camera sits 1000 px from the screen plane, so a unit is a pixel there. It follows the pointer for parallax.

## 5. Title

`LoaderTitle` extrudes each letter of a word from the typeface with a bevel and hangs it on its own pivot. The word is a child of the camera, so parallax never moves it. Letters within reach of the pointer lift, come forward and turn toward it; the rest only bob. The main word is clay with two teal gems.

## 6. Shrine screen

The watercolour wash is an `<img>` a little larger than the screen that drifts and slowly zooms by a CSS transform, so only the compositor moves it. A layer of the shrine tint over it with `mix-blend-mode: color` gives the wash the shrine's hue and keeps its lightness, and a radial shade on top darkens it toward the edges with a faint tinted glow behind the name. The shrine name is Remnant text with a tinted glow, above the trial divider. A small `requestAnimationFrame` loop runs only the tips and the show and leave timers. The screen reveals once the wash image is decoded and the fonts are loaded.

## 7. Quality picker

On a first launch (`settings.qualityPicked` false), `QualityPicker` comes between the loader and the title: Low, Medium and High, plus Ultra when the guess is High or Ultra, over the live world. The guessed tier is marked and selected. Picking it keeps Auto; any other pick becomes the player's choice. It shows again only after New Game.

## 8. Title screen

`TitleScreen` is the left rail over the live world: Begin, or Continue and New Game when a save exists, then Credits. New Game asks before `Save.reset()` and a reload. While open it takes every key, so the game sees none.
