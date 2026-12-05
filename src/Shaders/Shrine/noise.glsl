float shrineHash(vec2 point) {
  return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453);
}

float shrineNoise(vec2 point) {
  vec2 cell = floor(point);
  vec2 local = fract(point);
  vec2 blend = local * local * (3.0 - 2.0 * local);
  float a = shrineHash(cell);
  float b = shrineHash(cell + vec2(1.0, 0.0));
  float c = shrineHash(cell + vec2(0.0, 1.0));
  float d = shrineHash(cell + vec2(1.0, 1.0));
  return mix(mix(a, b, blend.x), mix(c, d, blend.x), blend.y);
}

float shrineFbm(vec2 point) {
  float sum = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 4; i++) {
    sum += shrineNoise(point) * amplitude;
    point = point * 2.03 + 17.1;
    amplitude *= 0.5;
  }
  return sum;
}
