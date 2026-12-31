varying vec2 vAt; // from the crystal's middle, before its size

#include <common>
#include <fog_pars_vertex>

void main() {
  vAt = position.xy;
  vec4 mvPosition = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  mvPosition.xy += position.xy * length(modelMatrix[0].xyz);
  gl_Position = projectionMatrix * mvPosition;

  #include <fog_vertex>
}
