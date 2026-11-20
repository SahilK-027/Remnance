# Startup

```
index.html
→ src/index.ts
→ new Game(canvas)
→ renderer.setAnimationLoop(this.update)
→ three.js requestAnimationFrame
→ Game.update → time → world → render
```

Game builds Time, Renderer, Camera and World, then calls `resize()` once so frame one isn't stretched. Pixel ratio is capped at 2; a 3x phone would draw 9x the pixels for nothing.

We never call `requestAnimationFrame`. `setAnimationLoop` hands `update` to three.js, which rebooks it every frame. `setAnimationLoop(null)` stops it, so no frame id to track.

`update` and `resize` are arrow fields because three.js and the browser call them. A plain method loses `this`.

First frame is slow: three.js compiles shaders on first draw. A hidden tab pauses the loop, so the first delta back is huge. Time caps it, see [Time](02_TIME.md).
