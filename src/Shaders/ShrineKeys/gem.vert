attribute vec3 aFace; // direction the face looks
attribute float aEdge; // to the nearest edge of the face
attribute float aHeight; // -1 at the lower tip, 0 at the belt, 1 at the top
attribute float aSlot;

uniform float uSpin;

varying vec3 vPlace;
varying vec3 vFace;
varying vec3 vView;
varying float vEdge;
varying float vHeight;
varying float vTime;
varying float vTake;
flat varying int vRegion;

#include <common>
#include <fog_pars_vertex>

void main() {
  int slot = int(aSlot + 0.5);
  float take = uTakes[slot];
  float time = uTime + phaseOf(slot);
  float turn = time * uSpin + take * take * 3.5;
  mat3 spin = mat3(cos(turn), 0.0, -sin(turn), 0.0, 1.0, 0.0, sin(turn), 0.0, cos(turn));
  vec3 local = spin * position;
  local.y += 0.16 * take * take;
  vec4 world = modelMatrix * vec4(uSpots[slot].xyz + local * uSpots[slot].w, 1.0);

  vPlace = position;
  vFace = spin * aFace;
  vView = cameraPosition - world.xyz;
  vEdge = aEdge;
  vHeight = aHeight;
  vTime = time;
  vTake = take;
  vRegion = regionOf(slot);

  vec4 mvPosition = viewMatrix * world;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
