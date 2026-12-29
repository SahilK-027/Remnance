#include ./planeNoise.glsl;

float flameNoise(vec2 point) {
  return planeNoise(point) * 0.68 + planeNoise(point * 2.1 + 19.3) * 0.32;
}
