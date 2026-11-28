#include <common>
#include <fog_pars_vertex>

attribute float leafIndex;

uniform sampler2D uLeaves;
uniform sampler2D uVariationMask;
uniform float uTerrainSize;
uniform float uVariationTiling;
uniform float uColorVariation;

varying vec2 vUv;
varying vec3 vLeafNormal;
varying float vBrightness;

void main() {
  int index = int(leafIndex);
  ivec2 texel = ivec2((index % LEAVES_PER_ROW) * 2, index / LEAVES_PER_ROW);
  vec4 placement = texelFetch(uLeaves, texel, 0);
  vec3 center = placement.xyz;
  float size = placement.w;

  vec3 cameraRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 cameraUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 worldPosition = center + (cameraRight * position.x + cameraUp * position.y) * size;

  vec4 mvPosition = viewMatrix * vec4(worldPosition, 1.0);
  gl_Position = projectionMatrix * mvPosition;

  vec2 variationUv = (center.xz / uTerrainSize + 0.5) * uVariationTiling;
  float variation = smoothstep(0.4, 0.7, texture2D(uVariationMask, variationUv).r);
  vBrightness = 1.0 - uColorVariation + variation * uColorVariation * 2.0;
  vLeafNormal = texelFetch(uLeaves, texel + ivec2(1, 0), 0).xyz;
  vUv = uv;

  #include <fog_vertex>
}
