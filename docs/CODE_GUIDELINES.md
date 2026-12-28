# Code guidelines

## Enforced by ESLint

- Every class member has explicit `public`, `private` or `protected`, including getters/setters.
- `readonly` on private fields that are never reassigned.
- Member order: static fields -> instance fields (private, then public) -> constructor -> public methods -> private methods.
- Methods are normal class methods. Use an arrow-function field (`private readonly onX = () => {}`) only when the function is passed as a callback (listeners, loops, timers, events).
- No `any`, no `@ts-ignore`.
- Every promise is awaited or handled with `.catch`.
- `switch` over a union or enum handles every case.
- No leading or trailing underscore on any name, `_` alone included. `private` marks private members; when a callback doesn't need a parameter, loop over something that gives only what it does need.

## Checked in review

- `readonly` on public and protected fields that are never reassigned.
- Within public methods: getters/setters first, `update` -> `resize` -> `destroy` last.
- The per-frame method is always `update`; resizing is `resize`; cleanup is `destroy`.
- A field that depends on another field is assigned in the constructor, not inline.
- Inside a class, read the field, not the getter that returns it. Call the getter within class code only when it computes something, so the formula lives in one place.
- One class per file, export default, and the file name matches the class (`Time.ts`).
- Whatever a class creates, its `destroy()` disposes of (geometry, materials, textures, render targets, event listeners, animation loops).
- No singletons; pass dependencies into the constructor. Pass only what the class needs, never the whole `Game`. When there are many dependencies, use one typed object.
- Children never reach up to their parents; they emit events, and `Game` connects them.
- No comment by default. Try a better variable name before writing one.
- Comments go only on fields, constants, config values and shader inputs, never in method bodies. Write one only when the reader could not guess:
  - what packed values hold (`// x, z, radius per circle`);
  - what a special value means (`// -1 while hidden`, `// null until the first write`);
  - why the value is what it is, or what it must match (`// matches MAX_POISON_ZONES in the fog shader`);
  - an unusual unit. Metres, seconds and radians are the default and are never written; `px`, `ms`, `deg`, `h` and `dB` are, unless the name says it.
- Write the comment once, on the config value, not again on its type.
- A param uses the most general type that works (`THREE.Camera`, not `PerspectiveCamera`).

## Naming and structure

- Short, plain names: `width`, `delta`, `elapsed`. Add a suffix (`Count`, `Time`, `Ms`) only when the name would be ambiguous without it.
- When a constructor does more than assign fields, split the setup into `setX()` methods (`setResize()`) so the constructor reads like a table of contents.

## Materials

- Lambert: anything mass-instanced or large on screen (terrain, water, vegetation, snow, ground decals).
- Standard: models that need roughness or metalness (wet, shiny, metal). A matte Standard (roughness near 1, no metalness) looks like Lambert and costs more, so use Lambert there.
- ShaderMaterial: effects, sky and overlays only. Lit surfaces patch Lambert or Standard with `onBeforeCompile`, so they keep fog, shadows and lights.
- Basic: unlit things (sun, glow, masks, debug helpers).
- Each world panel has a `material` dropdown (`Debug/Panels/materialBinding.ts`, `Utils/shading.ts`) that switches the system between Lambert, Phong and Standard at run time, to compare look and frame rate before choosing. It starts on the system's real type; Reset restores it. Every lit game object has this dropdown.

## Shaders, textures and SVG

- Shader code lives in `src/Shaders`, never as a string in TypeScript. Only what joins files together stays in TypeScript: `#include` lines, `void main() {`, imported chunks and a single line of glue.
- Patches to built-in materials go in `src/Shaders/Patches/<Name>/`, one file per place they are inserted (`vertexPars.glsl`, `vertex.glsl`, `fragmentPars.glsl`).
- A new patch is added with `extendShader` (`Utils/shaderPatch.ts`), so several patches can share one material. Set `onBeforeCompile` by hand only when the patch must replace the others.
- Values from config reach a shader as uniforms or `defines`, never written into its text.
- Look in `src/Shaders/Chunks` for noise and hash functions before writing one. A function that two effects need goes there.
- Surface art comes from texture files. Shader noise is for effects and small variation. Canvas textures are only for text or pictures that change while playing; data textures are only for data.
- Icons used in more than one place go in `hud_icons.svg`. Inline SVG in a template is only for one-off or animated art. TypeScript creates SVG elements only for parts that depend on data, with `svgElement` (`Utils/template.ts`).

## Game.ts

- `Game` creates things and connects them. Code that only turns its inputs into text, a view or a count goes in its own file beside the system it belongs to, and `Game` calls it.

## Tooling

- `npm run lint` runs ESLint (rules above, type-aware) and Biome (format, import order); `npm run lint:fix` applies safe fixes.
- `npm run typecheck` runs the TypeScript compiler (strict mode).
- Lint rules live in `eslint.config.js`; formatting settings live in `biome.json`.
