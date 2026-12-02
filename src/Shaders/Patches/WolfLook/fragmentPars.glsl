varying vec3 vWolfWorld;
uniform float uGlow;
uniform float uCutOn;
uniform float uCutY;
uniform float uCutDirection;
uniform float uFlash;
uniform vec3 uIris;
uniform vec3 uEdge;

float wolfHash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float wolfNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(wolfHash(i), wolfHash(i + vec3(1, 0, 0)), f.x), mix(wolfHash(i + vec3(0, 1, 0)), wolfHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(wolfHash(i + vec3(0, 0, 1)), wolfHash(i + vec3(1, 0, 1)), f.x), mix(wolfHash(i + vec3(0, 1, 1)), wolfHash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z
  );
}
