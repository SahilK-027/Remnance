attribute float aAlpha;

varying vec2 vUv;
varying vec3 vColor;
varying float vAlpha;

#include <common>
#include <fog_pars_vertex>

void main() {
  vUv = uv;
  vColor = instanceColor;
  vAlpha = aAlpha;
  mat4 model = modelMatrix * instanceMatrix;
  float size = length(model[0].xyz);
  vec4 mvPosition = viewMatrix * vec4(model[3].xyz, 1.0);
  mvPosition.xy += position.xy * size;
  gl_Position = projectionMatrix * mvPosition;

  #include <fog_vertex>
}
