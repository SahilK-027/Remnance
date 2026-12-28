# Client architecture

Code rules: [CODE_GUIDELINES.md](CODE_GUIDELINES.md). Some folders below don't exist yet.

## Folders

```
src/
  index.ts          starts the game
  Game/
    Game.ts         creates everything, runs the frame loop
    Core/           time, viewport, quality, renderer, camera, input, physics
    World/          scene content: terrain, water, grass, trees, sky, shrines
    Entities/       things that act: player, bees, koi, rabbits, beach critters, blood, wolves, pets, bats
    Systems/        rules and modes: archery, boat, glider, inventory, region unlock
    Sim/            logic the server also needs, no three.js
    UI/             one folder per component (.ts, .html, .scss)
    PostFx/         post-processing
    Loader/         loading screen scenes: main and shrine art, 3D title, weather
    Audio/          sfx, ambience, music
    Save/           save read/write
    Debug/          debug tools, only with ?mode=debug
  Config/           data only
  Types/            shared types and interfaces, one file per area (core.ts, world.ts)
  Shaders/
    Chunks/         shared GLSL
    Patches/        onBeforeCompile patches
    <System>/       full shaders of a system's own material (Bushes/leaf.vert)
public/assets/      models, textures, audio, fonts, data (baked binaries)
```

## The frame

`Game` calls everything in this order:

1. Time (delta capped at 50 ms, fixed steps)
2. Physics, fixed 60 Hz steps
3. Input, player, animals, systems
4. Camera
5. Things that need the new camera position (aim, occlusion, billboards)
6. World visuals
7. Render, then minimap

Step 5 after step 4, or aim mode flickers.

## Talking between parts

Per-frame work and anything order-dependent: direct calls from `Game`. Occasional things (player hurt, shrine woken, item picked up): typed events.

## Naming

Code: folders and class files PascalCase (`Core/`, `Time.ts`), other files camelCase (`player.ts`, `terrain.frag`), docs UPPER_SNAKE (`ROADMAP.md`).

Assets and references: lowercase snake_case only. macOS ignores case, the server doesn't.

```
models/animals/wolf/wolf_brown.glb
textures/terrain/terrain_grass_albedo.ktx2
audio/sfx/sfx_bow_release_01.ogg
```

- Order: subject, variant, kind.
- Texture maps: `albedo`, `normal`, `roughness`, `metalness`, `ao`, `emissive`, `height`, `mask`.
- Prefixes: `sfx_`, `music_`, `amb_`, `vo_`.
- Two-digit numbers: `_01`.
- No size suffix unless several sizes ship or code depends on it.

## Also decided

- Exported types and interfaces live in `src/Types/`, imported with `import type`. Class files export only their class.
- GLSL in files, not strings.
- No HTML or CSS strings in TypeScript.
- Assets loaded by id; third-party ones credited in `CREDITS.md`.
- World randomness is seeded.
- Every shader program is built at start-up, before the first frame: `Core/shaderWarmUp.ts` shows every hidden object, calls `compileAsync` into the post-fx scene target, then draws one frame into that target so the shadow map exists and every texture is uploaded before play, then hides them again. Objects created later must reuse a material that already exists then, or show a sample through a `WarmUpTarget`. Both renderers check shader compile errors only with `?mode=debug`; the check blocks on every new program. Batched meshes that never frustum cull (grass, forage) get a fixed bounding sphere when built, so the first draw does not walk their vertices to sort them.
- Debug UI is Tweakpane, nested like `src/Game`: area, system, group (`World` > `Water` > `Ripples`), closed by default. One file per system (`Panels/World/waterPanel.ts`), added by its area (`Panels/World/worldPanels.ts`). Every control takes effect right away, and panels with controls have a reset.
- Debug runs only when `isDebugMode()` (`Utils/debugMode.ts`) says so. It needs `DEBUG_PASSWORD`, from `.env.local` on your machine (copy `.env.example`) or from the Vercel environment variables on the site. `?mode=debug` then asks for that password, once per browser tab. Without the variable debug never opens, and no debug code is built at all. Only a slow hash of the password ships, so pick a long random one. Add `&shrine=blue`, `red` or `green` to start in that shrine with the earlier ones done; that run keeps its save in memory only.
