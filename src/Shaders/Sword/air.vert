attribute float aAlpha;
attribute float aAcross; // 0 at the inner edge, 1 at the stick's tip

varying float vAlpha;
varying float vAcross;

#include <common>
#include <fog_pars_vertex>

void main() {
  vAlpha = aAlpha;
  vAcross = aAcross;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;

  #include <fog_vertex>
}
