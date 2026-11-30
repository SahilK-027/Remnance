#include "pars.glsl"
uniform float uTerrainSize;
#include "../../Chunks/meshHeight.glsl"

float groundAt(vec2 worldXZ) {
  return bakedMeshHeight(worldXZ / uTerrainSize + 0.5);
}
