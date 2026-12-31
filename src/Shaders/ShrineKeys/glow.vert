uniform float uFar[KEYS]; // brightness, 0 when she is near
uniform float uSize;
uniform vec3 uRegionColors[REGIONS];

varying vec2 vUv;
varying vec3 vColor;

#include <common>
#include <fog_pars_vertex>

void main() {
  vec4 spot = uSpots[gl_InstanceID];
  float far = uFar[gl_InstanceID];
  vUv = uv;
  vColor = uRegionColors[regionOf(gl_InstanceID)] * far;
  vec4 mvPosition = viewMatrix * modelMatrix * vec4(spot.xyz, 1.0);
  mvPosition.xy += position.xy * uSize * step(1e-4, far);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
