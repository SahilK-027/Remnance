attribute float aAlpha;
attribute float aSide; // -1 or 1 across the width
attribute vec2 aAir; // distance flown when this point was left, share of its life gone

varying float vAlpha;
varying float vSide;
varying vec2 vAir;

#include <common>
#include <fog_pars_vertex>

void main() {
  vAlpha = aAlpha;
  vSide = aSide;
  vAir = aAir;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;

  #include <fog_vertex>
}
