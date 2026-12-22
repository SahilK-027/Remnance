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

float spanAt(vec2 spot) {
  return -getViewZ(readDepth(spot));
}

float lightness(vec3 color) {
  return dot(color, LUMA);
}

vec3 saturated(vec3 color, float amount) {
  return max(mix(vec3(lightness(color)), color, amount), 0.0);
}

float hash(vec2 cell) {
  vec3 mixed = fract(vec3(cell.xyx) * 0.1031);
  mixed += dot(mixed, mixed.yzx + 33.33);
  return fract((mixed.x + mixed.y) * mixed.z);
}

float softNoise(vec2 spot) {
  vec2 cell = floor(spot);
  vec2 blend = smoothstep(0.0, 1.0, fract(spot));
  float near = mix(hash(cell), hash(cell + vec2(1.0, 0.0)), blend.x);
  float far = mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), blend.x);
  return mix(near, far, blend.y);
}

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
