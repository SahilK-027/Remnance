#ifndef PLANE_NOISE
#define PLANE_NOISE

float planeHash(vec2 point) {
  return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453);
}

float planeNoise(vec2 point) {
  vec2 cell = floor(point);
  vec2 local = fract(point);
  vec2 blend = local * local * (3.0 - 2.0 * local);
  float a = planeHash(cell);
  float b = planeHash(cell + vec2(1.0, 0.0));
  float c = planeHash(cell + vec2(0.0, 1.0));
  float d = planeHash(cell + vec2(1.0, 1.0));
  return mix(mix(a, b, blend.x), mix(c, d, blend.x), blend.y);
}

float planeFbm(vec2 point) {
  float sum = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 4; i++) {
    sum += planeNoise(point) * amplitude;
    point = point * 2.03 + 17.1;
    amplitude *= 0.5;
  }
  return sum;
}

#endif
