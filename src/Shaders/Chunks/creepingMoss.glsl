#include ./solidNoise.glsl;

// -0.5 to 0.5: long streaks running down the rock plus sharp spikes, pushes a moss edge into jagged fingers
float creepEdge(vec3 p, float scale) {
  float streak = solidNoise(vec3(p.x * scale, p.y * scale * 0.18, p.z * scale));
  float spike = solidNoise(p * scale * 2.7);
  return streak * 0.65 + spike * 0.35 - 0.5;
}

// 0 to 1: small pale dots scattered through the moss
float creepGrain(vec3 p, float scale) {
  return smoothstep(0.74, 0.82, solidNoise(p * scale));
}
