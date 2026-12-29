uniform vec4 uBoat; // x, z, yaw, strength
uniform vec2 uSize; // half width, half length of the patch
varying vec2 vPoint;
#include <common>
#include <fog_pars_vertex>
#include "./foamPlace.glsl"
void main() {
  vPoint = position.xz * uSize;
  float s = sin(uBoat.z), c = cos(uBoat.z);
  vec4 mvPosition = foamPlace(uBoat.xy + vec2(c * vPoint.x + s * vPoint.y, c * vPoint.y - s * vPoint.x));
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
