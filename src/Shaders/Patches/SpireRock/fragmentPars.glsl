varying vec3 vSpireWorldPos;
varying vec3 vSpireWorldNormal;
uniform vec3 uPaintColor1;
uniform vec3 uPaintColor2;
uniform vec3 uRockColor1;
uniform vec3 uRockColor2;
uniform sampler2D uCliffColorMap;
uniform sampler2D uCliffAoMap;
uniform float uCliffTiling;
uniform float uCliffColorStrength;
uniform float uCliffAoStrength;

vec3 spireTriplanar(sampler2D map, vec3 position, vec3 n, float scale) {
  vec3 weights = pow(abs(n), vec3(4.0));
  weights /= max(weights.x + weights.y + weights.z, 1e-4);
  return texture2D(map, position.zy * scale).rgb * weights.x
       + texture2D(map, position.xz * scale).rgb * weights.y
       + texture2D(map, position.xy * scale).rgb * weights.z;
}

float spireHash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float spireNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(spireHash(i), spireHash(i + vec3(1, 0, 0)), f.x),
        mix(spireHash(i + vec3(0, 1, 0)), spireHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(spireHash(i + vec3(0, 0, 1)), spireHash(i + vec3(1, 0, 1)), f.x),
        mix(spireHash(i + vec3(0, 1, 1)), spireHash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}

float spireFbm(vec3 p) {
  return spireNoise(p) * 0.55 + spireNoise(p * 2.1 + 7.3) * 0.3 + spireNoise(p * 4.3 + 13.1) * 0.15;
}
