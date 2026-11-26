# Lighting

## Concepts used

> [!NOTE]
> - **Half-rate shadow refresh**

## Half-rate shadow refresh

The key light's shadow is a depth picture taken from the sun: every frame three.js draws every shadow-casting mesh a second time, from the light, into a 1024 × 1024 texture. With a forest in view that second pass cost about 7 ms in the old game, close to half a 60 fps frame.

The light only moves with the player, and the shadow is soft (`radius 1.2`). A shadow one frame old looks the same as a new one. So the shadow is redrawn every second frame:

```
frame:    1    2    3    4    5
shadow:   new  old  new  old  new
```

`shadow.autoUpdate = false` stops three.js redrawing it on its own. `update()` flips `shadowParity` between 0 and 1 each frame, and on 0 it moves the key light and sets `shadow.needsUpdate = true`.

### Move the light only with the shadow

The light is placed above the player, so it moves every frame the player moves. If it moved on frames where the shadow is not redrawn, the light would say "sun is here" while the shadow picture was taken from where it was a frame ago, and shadows would wobble back and forth. So the key light's position is only updated on the same frames as the shadow. The light and its picture always agree. Fill and back lights cast no shadow and move every frame.

### When half rate is not enough

`update(target, fullRate)`. When `fullRate` is true the shadow is redrawn every frame. The caller decides:

- Inyo running, jumping or falling: the body changes pose every frame, and a one-frame-old shadow of the old pose shows as stripes on the body (shadow acne).
- Aiming the bow: the camera is close, so the old shadow alternating is visible.
- Gliding: at 10+ m/s the light moves a lot between frames.

Standing still, walking around a camp, looking at the view: half rate, about half the shadow cost saved.

Why not redraw only when the frame was slow? The old game tried. The forest ran at ~41 fps, so every frame counted as slow, full rate kicked in exactly where half rate was needed, and fps bounced between 30 and 55. Every second frame has no threshold, so it can't flip-flop.
