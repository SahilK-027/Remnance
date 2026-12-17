float creepHash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float creepNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(creepHash(i), creepHash(i + vec3(1, 0, 0)), f.x),
        mix(creepHash(i + vec3(0, 1, 0)), creepHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(creepHash(i + vec3(0, 0, 1)), creepHash(i + vec3(1, 0, 1)), f.x),
        mix(creepHash(i + vec3(0, 1, 1)), creepHash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}

// -0.5 to 0.5: long streaks running down the rock plus sharp spikes, pushes a moss edge into jagged fingers
float creepEdge(vec3 p, float scale) {
  float streak = creepNoise(vec3(p.x * scale, p.y * scale * 0.18, p.z * scale));
  float spike = creepNoise(p * scale * 2.7);
  return streak * 0.65 + spike * 0.35 - 0.5;
}

// 0 to 1: small pale dots scattered through the moss
float creepGrain(vec3 p, float scale) {
  return smoothstep(0.74, 0.82, creepNoise(p * scale));
}
