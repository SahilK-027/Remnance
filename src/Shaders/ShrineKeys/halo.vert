uniform vec4 uOutlines[KEYS]; // half width, top, bottom, height of the belt

varying vec2 vAt; // from the crystal's middle, before its size
varying float vPhase;
varying float vTake;
flat varying vec4 vOutline;
flat varying int vRegion;

#include <common>
#include <fog_pars_vertex>

void main() {
  int slot = gl_InstanceID;
  vec4 spot = uSpots[slot];
  vAt = position.xy;
  vPhase = phaseOf(slot);
  vTake = uTakes[slot];
  vOutline = uOutlines[slot];
  vRegion = regionOf(slot);
  vec4 mvPosition = viewMatrix * modelMatrix * vec4(spot.xyz, 1.0);
  mvPosition.xy += vAt * spot.w;
  mvPosition.y += 0.2 * vTake * vTake;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
