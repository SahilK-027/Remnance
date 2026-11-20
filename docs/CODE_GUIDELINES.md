# Code guidelines

## Enforced by ESLint

- Every class member has explicit `public`, `private` or `protected`, including getters/setters.
- `readonly` on private fields that are never reassigned.
- Member order: static fields -> instance fields (private, then public) -> constructor -> public methods -> private methods.
- Methods are normal class methods. Use an arrow-function field (`private readonly onX = () => {}`) only when the function is passed as a callback (listeners, loops, timers, events).
- No `any`, no `@ts-ignore`.
- Every promise is awaited or handled with `.catch`.
- `switch` over a union or enum handles every case.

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
- A param uses the most general type that works (`THREE.Camera`, not `PerspectiveCamera`).
- Class summary: one `/** … */` line directly above the class, plus a second line linking its `HOW_IT_WORKS` chapter if it has one.
- Comments: only a short end-of-line comment on fields and constants whose meaning, unit or reason isn't obvious from the name. No comments inside method bodies; how a class works goes in its `docs/HOW_IT_WORKS/` chapter, linked from the class summary. No section labels, change narration or emoji; history goes in commits.

## Tooling

- `npm run lint` runs ESLint (rules above, type-aware) and Biome (format, import order); `npm run lint:fix` applies safe fixes.
- `npm run typecheck` runs the TypeScript compiler (strict mode).
- Lint rules live in `eslint.config.js`; formatting settings live in `biome.json`.
