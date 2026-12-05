uniform float uHeight;
uniform float uWidth;

varying vec2 vUv;
varying float vRise; // m above the base

#include <common>
#include <fog_pars_vertex>

void main() {
  vUv = uv;
  vec3 base = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vec2 toCamera = cameraPosition.xz - base.xz;
  float span = length(toCamera);
  vec2 facing = span > 1e-3 ? toCamera / span : vec2(0.0, 1.0);
  vec3 right = vec3(facing.y, 0.0, -facing.x);
  vec3 world = base + right * (uv.x - 0.5) * uWidth + vec3(0.0, uv.y * uHeight, 0.0);
  vRise = uv.y * uHeight;
  vec4 mvPosition = viewMatrix * vec4(world, 1.0);
  gl_Position = projectionMatrix * mvPosition;

  #include <fog_vertex>
}
