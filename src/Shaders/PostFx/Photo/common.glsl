const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
const vec3 PAPER = vec3(0.97, 0.945, 0.89);
const vec3 INK = vec3(0.07, 0.06, 0.1);
const float GOLDEN_ANGLE = 2.39996;

vec3 toDisplay(vec3 color) {
  return pow(clamp(color, 0.0, 1.0), vec3(1.0 / 2.2));
}

vec3 toLinear(vec3 color) {
  return pow(clamp(color, 0.0, 1.0), vec3(2.2));
}

vec3 pictureAt(vec2 spot) {
  return toDisplay(texture2D(inputBuffer, spot).rgb);
}

#include ../../Chunks/viewDistance.glsl;

float lightness(vec3 color) {
  return dot(color, LUMA);
}

vec3 saturated(vec3 color, float amount) {
  return max(mix(vec3(lightness(color)), color, amount), 0.0);
}

#include ../../Chunks/cellNoise.glsl;

float speckle(vec2 sheet) {
  return hash(floor(sheet * uLines)) - 0.5;
}

float corners(vec2 uv, float amount) {
  return 1.0 - amount * smoothstep(0.4, 1.05, length(uv - 0.5) * 1.4142);
}

vec2 turned(vec2 spot, float angle) {
  float c = cos(angle);
  float s = sin(angle);
  return vec2(c * spot.x - s * spot.y, s * spot.x + c * spot.y);
}
