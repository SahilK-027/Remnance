attribute float aFrequency;
attribute float aAmplitude;
attribute float aPhase;
uniform float uTime;
uniform vec3 uPlayerPosition;
uniform float uInteractRadius;
uniform float uMaxPush;

const float TAU = 6.28318530718;

vec2 pushFromPlayer(vec2 base) {
  vec2 toBase = base - uPlayerPosition.xz;
  float distance = sqrt(max(dot(toBase, toBase), 0.0001));
  float inRange = step(distance, uInteractRadius) * step(0.001, distance);
  float falloff = max(0.0, 1.0 - distance / uInteractRadius);
  return toBase / distance * falloff * falloff * falloff * uMaxPush * inRange;
}
