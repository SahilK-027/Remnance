# Lighting

## Concepts used

> [!NOTE]
> - **Shadow box that follows the player**

## Shadow box that follows the player

The key light's shadow is a depth picture taken from the sun: every frame three.js draws every shadow-casting mesh a second time, from the light, into a 1024 × 1024 texture.

The picture only covers a 14 × 14 m box around Inyo (`shadowCameraSize` 7, half the side). The key light sits above Inyo and moves with them every frame, so the box always stays centred on Inyo.

### Why every frame

Redrawing the shadow only every second frame would save half the caster pass (about 7 ms with a forest in view), but the light would have to stand still between redraws and Inyo's own shadow would lag one frame behind the pose. Running, landing or blending from run to idle, the shadow on the body visibly steps; it reads as stutter.

So the shadow is redrawn every frame. The saving goes elsewhere: the box is small, so when vegetation lands, casters outside it are skipped instead of drawn into the shadow pass.

## Key light follows the sun

The key light points from the sun by day and from the moon by night. Around sunrise and sunset (sun height −0.1 to 0.1) it turns smoothly from one to the other.

Its elevation never drops below `minElevation` (0.35 rad), so low sun never stretches shadows across the whole box. It sits `distance` (7.07 m) from Inyo along that direction.

The shadow floor keeps shadowed ground from going darker than the fill light allows.
