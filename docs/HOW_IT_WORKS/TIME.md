# Time

## Concepts used

> [!NOTE]
> - **Fixed timestep**
> - **Frame pacing**

`Core/Time.ts` is the game's stopwatch. Game calls `update(timestamp)` once per screen refresh and everyone else reads the result. It doesn't run the loop (three.js does) and doesn't call anyone.

It does two jobs:

1. Works out how many physics steps to run, so physics moves at a fixed 1/60 s no matter the frame rate.
2. Decides whether to draw a new frame at this refresh, so motion stays smooth on machines that can't quite keep up.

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

## 2. Frame pacing

A 60 Hz screen refreshes every 16.7 ms (1000 / 60). A frame that’s ready in time is shown at the next refresh; a frame that’s late, even by a fraction of a millisecond, waits for the one after.

Say frames take 17 ms to arrive. Watch a tree while the camera turns:

```
refresh:  |----|----|----|----|----|----|
picture:  A    B         C    D         E
tree:         10px      20px 10px      20px
```

C misses its refresh, so B stays up twice and the tree jumps 20 px. 10, 20, 10, 20 looks shaky even at ~45 fps. That's judder.

Drawing only every second refresh fixes it:

```
refresh:  |----|----|----|----|----|----|
picture:  A         B         C         D
tree:         20px      20px      20px
```

Each frame now has 33 ms, so it's never late. Half the frame rate (30 on a 60 Hz screen, 72 on 144), but even, and it looks smoother. That's capping.

### Frame cap setting: off, half, auto

The player picks one of three options for the frame cap in the game's Settings menu. Settings calls `time.setFrameCap(mode)`, and Time uses it from the next refresh. Until the player changes it, it's `auto`.

- `off`: never cap. Full rate, judder if the machine can't keep up.
- `half`: always cap to half rate.
- `auto` (default): cap only while the game is juddering, and give the full rate back when it stops.

### How auto works

Auto starts at full rate. If it sees judder, it caps to half rate. Every 60 seconds it tries full rate again to see if the judder is gone.

What it does on every refresh:

```
measure how long one screen refresh takes

if not capped:
    draw the frame
    if it came more than 1.5 refreshes after the last one, count it as late
    every 3 seconds:
        if 1 in 5 or more frames were late, cap
        start counting again

if capped:
    draw only every other refresh
    after 60 seconds capped, uncap and count again for 3 seconds
```

The pieces:

- How long is a refresh? The browser doesn't say, so we time the gaps between rAF calls. Late frames make some gaps 33 or 50 ms, so we collect 120, sort them and take one near the bottom (the 10th percentile). That lands on the real refresh time: 16.7 ms at 60 Hz, 6.9 at 144. It's re-measured every second or two, so dragging the window to another monitor just works.
- What counts as late? A frame comes about 1 refresh after the last (on time) or about 2 (missed one). Anything over 1.5 refreshes missed one. Why not 1 or 2: gaps jitter a little, so at 1 some on-time frames would count as late, and at 2 some missed ones wouldn't. 1.5 sits in the middle with room on both sides.
- Why 3 seconds and 1 in 5? One late frame is a hiccup, not judder. Counting over 3 s ignores single hiccups but still reacts quickly, and 1 in 5 late is about where the shake becomes visible.
- Why retry after 60 s? The machine may have caught up: the scene got lighter, a background app closed. Uncapping for one 3 s check finds out. If it judders again it caps again, so a failed retry costs 3 s of shake a minute.

## Details

- Pacing uses the rAF `timestamp`, which marks when the refresh began. `performance.now()` would include however long our own code took to get there, and normal frames would look late. `delta` uses `performance.now()`, which only counts up; `Date.now()` can jump when the system clock syncs.
- No timers. The 3 s check and the 60 s retry are stored times compared every refresh, so they stay in step with frames, stop when the tab is hidden and need no cleanup.
- Two "last" times: `lastRefreshTime` updates every refresh and measures the screen; `lastRenderTime` updates only on drawn frames and decides skips and fps.
- Gaps over 250 ms (hidden tab, stall) are ignored.
- A skipped refresh doesn't touch `lastFrameTime`, so the next `delta` covers both refreshes and the tree still moves the full 20 px.
- `fps` for Settings moves 5% toward the latest value each drawn frame, so it doesn't flicker.
- `resume()` shifts `startTime` by the pause length so `elapsed` doesn't jump, resets `lastFrameTime` so the next delta is small, and clears the bank so physics doesn't burst.
