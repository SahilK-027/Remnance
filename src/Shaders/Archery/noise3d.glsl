#include ../Chunks/sineNoise.glsl;

float fireFbm(vec3 point) {
  return sineNoise(point) * 0.55 + sineNoise(point * 2.3) * 0.3 + sineNoise(point * 5.1) * 0.15;
}
