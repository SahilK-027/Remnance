# Shallows

Stones and weeds on the lake and river beds near the shore. The water is a see-through plane that writes no depth, so both show through it and take its depth colour.

## Concepts used

- **Instanced mesh**: one draw per model for every copy.
- **Counting sort**: instances grouped by chunk in one pass, so each chunk is one contiguous range.
- **Vertex patch**: Lambert with code inserted through `onBeforeCompile`.

## 1. Baked placement

`shallow_stones_placement.bin` holds one type per rock model (rock 3, 4, 5). Each row is a full instance matrix plus a flag set when the stone breaks the surface. `shallow_weeds_placement.bin` holds one type per weed clump, matrix rows only. Stony runs and weed beds come from low noise, so the shore reads as patches with bare bed between them. Stones keep apart from each other, farther in channels narrower than 10 m, where they also thin out. Weeds keep as whole tufts: dense in noise-shaped beds, rare strays between them, tufts apart from each other, thinned in narrow channels, and none left beside a missing stone. 1,949 stones and 6,332 weed clumps.

## 2. Models

Stones use the rock models with their node transform applied and centred, so a matrix scales them straight to metres. The weeds are two leafy clumps, one unit tall, root on the bed. Every triangle has both windings and an up normal, so a clump is lit evenly from any side. Vertex colour red is the root-to-tip height, read as `aBend`.

## 3. Streaming

The world is cut into 24 m chunks. A window of 5 × 5 chunks follows the focus; when the focus chunk changes, each row of the window is copied as one block into the instance buffer. Nothing runs while the focus stays inside a chunk. Instances shrink away between 30.8 and 44 m, so the window edge never shows.

## 4. Colliders

Stones with a radius of `colliderMinRadius` (0.3 m) or more, and every stone that breaks the surface, get a fixed convex hull: 911 of the 1,949. They stream with the rock colliders ([PHYSICS.md](PHYSICS.md)): in within 100 m of the focus, out at 120 m. The hull follows the stone's squashed scale. Smaller stones stay walk-through.

## 5. Look

- Each instance gets a colour shift from a hash of its position, inside `tintLow` to `tintHigh`.
- Weeds blend from a dark root to a bright tip, raised to `gradientPower`, and sway as a wave up the stem on the water clock, pinned at the root.
- Both take the underwater tint ([WATER.md](WATER.md)).
- Stones that break the surface have a white copy on the `ripple` layer, so they throw contact ripples.
- Stones and weeds cast shadows onto the bed. Weeds use a depth material with the same sway, so their shadows move with them.

## 6. Not yet

Season colours for the weeds are in the config; spring applies until seasons exist.

## 7. Debug

`World` > `Shallows`: show stones and weeds, show colliders, collider count, counts, fade range, weed sway, gradient and colours, `material` dropdowns, reset.
