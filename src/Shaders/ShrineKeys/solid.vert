attribute float aAlpha;

varying vec3 vColor;
varying float vAlpha;

#include <common>
#include <fog_pars_vertex>

void main() {
  vColor = instanceColor;
  vAlpha = aAlpha;
  vec4 mvPosition = viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;

  #include <fog_vertex>
}
