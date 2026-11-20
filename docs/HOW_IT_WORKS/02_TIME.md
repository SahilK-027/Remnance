# Time

```
Game.update
→ time.update()       false when paused, Game skips the frame
→ delta, elapsed      for per-frame stuff
→ fixedSteps, alpha   for physics
```

Physics side: [Fixed step](03_FIXED_STEP.md).

Time is just a stopwatch. Game calls `update()` once a frame, everyone else reads from it. It doesn't run the loop (three.js does) and doesn't call anyone, so the frame order stays readable in `Game.update`.

Code uses `performance.now()` because it only counts up. `Date.now()` follows the system clock and can jump on a clock sync.

- `delta` is seconds since the last frame, capped at 0.05. Without the cap, coming back from another tab gives a 2 s delta and everything jumps forward.

- `elapsed` is seconds since Time was created, minus pauses.

Rule of thumb: `delta` for things that add up (`rotation += speed * delta`), `elapsed` for things that are a function of time (`sin(elapsed)`, shader `uTime`). Shaders always take `elapsed` since the GPU has no memory between frames.

`resume()` shifts `start` by the pause length so `elapsed` doesn't jump, resets `lastFrameTime` so the next delta is small, and clears the accumulator so physics doesn't burst.
