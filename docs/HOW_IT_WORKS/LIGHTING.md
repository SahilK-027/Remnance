# Lighting

## Concepts used

> [!NOTE]
> - **Shadow box that follows the player**
> - **Shadow strength fading out in a circle toward the box edge**

## Shadow box that follows the player

The key light's shadow is a depth picture taken from the sun: every frame three.js draws every shadow-casting mesh a second time, from the light, into a 1024 × 1024 texture.

The picture only covers a 14 × 14 m box around Inyo (`shadowCameraSize` 7, half the side). The key light sits above Inyo and moves with them every frame, so the box always stays centred on Inyo.

### Why every frame

Redrawing the shadow only every second frame would save half the caster pass (about 7 ms with a forest in view), but the light would have to stand still between redraws and Inyo's own shadow would lag one frame behind the pose. Running, landing or blending from run to idle, the shadow on the body visibly steps; it reads as stutter.

So the shadow is redrawn every frame. The saving goes elsewhere: the box is small, so when vegetation lands, casters outside it are skipped instead of drawn into the shadow pass.

### Soft edge

A big shadow (a canopy, a hillside) that reaches the edge of the box would stop on a straight line. `Lighting` patches three.js's `getShadow()` once, before any material compiles (`Shaders/Chunks/shadowEdgeFade.glsl`). Shadow strength stays full inside 60% of the box's half width (4.2 m) and eases to zero at the edge, measured as a radius so the fade is a circle with no corners. It costs a few maths operations per shadowed pixel; the shadow pass itself is unchanged. Point lights (pet torches) are left alone.

## Key light orbits with the hour

The key light circles Inyo once per in-game day, `orbitRadius` (5 m) out and `orbitHeight` (5 m) up. Its angle is `-(hour / 24) · 2π`, so shadows turn steadily through the day and keep the same length at every hour. The orbit is independent of where the sun and moon sit in the sky.

The shadow floor keeps shadowed ground from going darker than the fill light allows.
