attribute float aAlpha;
attribute float aSide; // -1 or 1 across the width

varying float vAlpha;
varying float vSide;

#include <common>
#include <fog_pars_vertex>

void main() {
  vAlpha = aAlpha;
  vSide = aSide;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;

  #include <fog_vertex>
}
