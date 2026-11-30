# Time

## Concepts used

> [!NOTE]
> - **Fixed timestep**

`Core/Time.ts` is the game's stopwatch. Game calls `update(timestamp)` once per screen refresh and everyone else reads the result. It doesn't run the loop (three.js does) and doesn't call anyone.

Its job: work out how many physics steps to run, so physics moves at a fixed 1/60 s no matter the frame rate. Every refresh draws a frame.

Plus the basics: `delta` (seconds since last frame, capped at 0.05 so a tab switch doesn't teleport things) and `elapsed` (seconds since start, minus pauses).

## 1. Fixed step for physics

Game physics moves in small steps and each step adds a little error. If the step followed the frame rate, Player's jump would go higher at 30 fps than at 120 fps, and a fast arrow could skip past a target in one big step without touching it (tunnelling). So physics always steps by exactly 1/60 s. Camera, animation and shaders use `delta`.

Frames don't come every 1/60 s though, so the time is banked in an accumulator. Pretend a physics step is 10 ms and frames come every 25 ms:

- Frame 1: 25 ms. Two steps fit, 5 ms left over. Keep it.
- Frame 2: 5 + 25 = 30. Three steps, nothing left.
- Frame 3: 25. Two steps, 5 left.

75 ms passed, physics covered 70 ms, 5 ms is still banked. Nothing is lost. A slow machine runs 2 steps in some frames, a 144 Hz screen runs 0 in most, and either way physics gets 60 steps a second. Game runs the physics update `fixedSteps` times.

The bank is capped at 0.2 s. After a freeze it could owe dozens of steps, running them all makes the next frame slow too, and the game never catches up.

What's left in the bank becomes `alpha`. Physics only knows where a car is at each step:

```
physics:  |-------|-------|-------|
          0      10      20      30 ms
car at:   0m     1m      2m      (not computed yet)
```

The screen draws at 25 ms, 5 ms into a 10 ms step, so alpha is 0.5. The 30 ms position isn't computed yet, so the car is drawn halfway between the last two it has: 1.5 m. Without alpha it would sit still for a few frames and then jump. The cost is being one step (about 16 ms) behind physics, which nobody notices.

## Details

- `delta` uses `performance.now()`, which only counts up; `Date.now()` can jump when the system clock syncs.
- `fps` for the stats panel moves 5% toward the latest value each frame, from rAF timestamp gaps, so it doesn't flicker. Gaps over 250 ms (hidden tab, stall) are ignored.
- `resume()` shifts `startTime` by the pause length so `elapsed` doesn't jump, resets `lastFrameTime` so the next delta is small, and clears the bank so physics doesn't burst.
