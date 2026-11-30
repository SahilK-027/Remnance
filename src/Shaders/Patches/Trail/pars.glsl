uniform sampler2D uTrailMap; // signed: 0.5 flat, above pressed, below raised rim
uniform vec2 uTrailCenter;
uniform float uTrailHalf;
uniform float uFootDepth;
uniform float uRimHeight;
uniform float uWaterLevel;
uniform float uDebugPatch;
varying vec2 vTrailWorld;
varying vec2 vTrailLocal; // patch-local xz, for the edge fade
varying float vTrailHeight;

float trailAt(vec2 worldXZ) {
  vec2 trailUv = (worldXZ - uTrailCenter) / (2.0 * uTrailHalf) + 0.5;
  return texture2D(uTrailMap, trailUv).r * 2.0 - 1.0;
}

float reliefAt(vec2 worldXZ) {
  float trail = trailAt(worldXZ);
  return -max(trail, 0.0) * uFootDepth + max(-trail, 0.0) * uRimHeight;
}
