uniform vec3 uWaterlineColor;
uniform float uWaterlineWidth;
uniform float uWaterlineIntensity;
uniform float uWaterlineGlow;
uniform float uWaterlineTime;
uniform float uWobbleAmplitude;
uniform float uWobbleFrequency;
uniform float uWobbleSpeed;
uniform float uFoamSharpness;
uniform vec3 uFoamColor;
uniform float uOutdoors;

float waterlineWobble(vec2 point, float time) {
  float wobble = sin(point.x * uWobbleFrequency + time * uWobbleSpeed)
               * sin(point.y * uWobbleFrequency * 0.83 - time * uWobbleSpeed * 0.7);
  wobble += 0.5 * sin((point.x + point.y) * uWobbleFrequency * 2.3 + time * uWobbleSpeed * 1.6);
  return wobble * 0.6667;
}
