attribute vec4 aLine; // distance travelled when laid, side -1 to 1, age 0 to 1, strength

varying vec4 vLine;
varying float vWidth;

#include <common>
#include <fog_pars_vertex>
#include "./foamPlace.glsl"

void main() {
  vLine = aLine;
  vWidth = position.z;
  vec4 mvPosition = foamPlace(position.xy);
  gl_Position = projectionMatrix * mvPosition;

  #include <fog_vertex>
}
