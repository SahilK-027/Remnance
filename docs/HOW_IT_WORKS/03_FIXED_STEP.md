# Fixed step

Game physics moves in small steps and each step adds a little error.
If we tie the step to frame rate then Player's jump goes higher at 30 fps device, and lower at 120 fps device. Fast moving objects (arrows) can also skip past a collider in one big step without touching it (tunnelling).
So physics should always step in `FIXED_DELTA` (i.e. 1/60 s in our code).
Camera, animation and shaders use `delta`.

## Step and Accumulator

Pretend a step is 10 ms and frames come every 25 ms (40 fps):

- Frame 1: 25 ms. Two 10ms physics steps fit, `steps = 2`, 5 left over. Keep it, that's the accumulator.
- Frame 2: 5 (accumulator) + 25 = 30. `steps = 3`, 0 left to accumulate.
- Frame 3: 25. `steps = 2`, again 5 left.

After 3 frames, 75 ms passed and physics covered 70 ms (7 steps). The other 5 ms is still in the accumulator, so no time is lost.

The number of steps per frame depends on the frame rate. A slow device runs 2 or more steps in some frames to catch up. A 144 Hz screen runs 0 steps in most frames because 7 ms isn't enough for a step yet. Either way physics ends up running 60 steps per second.

The accumulator is capped at 0.2 s. Without the cap, a freeze would leave dozens of steps to catch up on. Running them all makes the next frame slow, which adds even more steps, and the game never recovers. The cap drops anything over 0.2 s.

## Alpha

Imagine a car. Physics says where it is only at 0, 10, 20, 30 ms…

```
physics:  |-------|-------|-------|
          0      10      20      30 ms
car at:   0m     1m      2m      (not computed yet)
```

The screen wants to draw at 25 ms. Physics last computed 20 ms (2 m). The 30 ms step hasn't run yet, because only 5 ms is in the accumulator.

That "5 ms out of 10" is alpha:

```
alpha = leftover / step = 5 / 10 = 0.5
```

We can't draw toward a position we don't have, so we blend the last two we do have: halfway between 1 m and 2 m, so 1.5 m. The picture is one step behind physics (about 16 ms), which nobody notices. Without alpha the car sits still for a few frames and then jumps.

- `steps`: run physics this many times now.
- `accumulator`: leftover time for next frame.
- `alpha`: how far between two steps, to draw in between.
