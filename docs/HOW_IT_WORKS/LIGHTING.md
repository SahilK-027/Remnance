# Lighting

## Concepts used

> [!NOTE]
> - **Shadow box that follows the player**

## Shadow box that follows the player

The key light's shadow is a depth picture taken from the sun: every frame three.js draws every shadow-casting mesh a second time, from the light, into a 1024 × 1024 texture.

The picture only covers a 14 × 14 m box around Inyo (`shadowCameraSize` 7, half the side). The key light sits above Inyo and moves with them every frame, so the box always stays centred on Inyo.

### Why every frame

The old game redrew the shadow only every second frame to save the caster pass (about 7 ms with a forest in view). The light then had to stand still between redraws, and Inyo's own shadow lagged one frame behind the pose. Running, landing or blending from run to idle, the shadow on the body visibly stepped. The old game's textures and colour grade hid most of it; with plain lighting it reads as stutter.

So the shadow is redrawn every frame. The saving goes elsewhere: the box is small, so when vegetation lands, casters outside it are skipped instead of drawn into the shadow pass.
