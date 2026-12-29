attribute vec4 aLine; // distance travelled, distance across from the middle, age 0 to 1, strength of this side
attribute float aHurry; // extra age for fading only, gained while the boat stops
varying vec4 vLine;
varying float vHurry;
#include <common>
#include <fog_pars_vertex>
#include "./foamPlace.glsl"
void main() {
  vLine = aLine;
  vHurry = aHurry;
  vec4 mvPosition = foamPlace(position.xy);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
