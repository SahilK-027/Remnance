#ifndef SOLID_NOISE
#define SOLID_NOISE

float solidHash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float solidNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(solidHash(i), solidHash(i + vec3(1, 0, 0)), f.x),
        mix(solidHash(i + vec3(0, 1, 0)), solidHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(solidHash(i + vec3(0, 0, 1)), solidHash(i + vec3(1, 0, 1)), f.x),
        mix(solidHash(i + vec3(0, 1, 1)), solidHash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}

float solidFbm(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * solidNoise(p);
    p *= 2.03;
    a *= 0.5;
  }
  return v;
}

#endif
