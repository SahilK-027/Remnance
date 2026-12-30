uniform sampler2D uFoamNoise; // r broad, g fine
uniform vec3 uFoamColor;
uniform vec3 uFoamPool; // xy = middle of the basin, z = its radius
varying vec2 vFoamPlace;

float foamCoarse(vec2 point) { return texture2D(uFoamNoise, point).r; }
float foamFine(vec2 point) { return texture2D(uFoamNoise, point).g; }

float foamCut(float value) {
  float pixel = max(fwidth(value) * 0.75, 0.001);
  return smoothstep(-pixel, pixel, value) * step(distance(vFoamPlace, uFoamPool.xy), uFoamPool.z);
}
