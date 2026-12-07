vec2 surfaceHash(vec2 cell) {
  vec2 p = vec2(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)));
  return fract(sin(p) * 43758.5453);
}

float surfaceNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = surfaceHash(i).x;
  float b = surfaceHash(i + vec2(1.0, 0.0)).x;
  float c = surfaceHash(i + vec2(0.0, 1.0)).x;
  float d = surfaceHash(i + vec2(1.0, 1.0)).x;
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float surfaceFbm(vec2 p) {
  float sum = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 4; i++) {
    sum += amplitude * surfaceNoise(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    amplitude *= 0.5;
  }
  return sum;
}

vec3 surfaceCells(vec2 p, float time) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  float nearest = 8.0;
  float second = 8.0;
  vec2 id = vec2(0.0);
  for (int y = -1; y <= 1; y++)
    for (int x = -1; x <= 1; x++) {
      vec2 offset = vec2(float(x), float(y));
      vec2 seed = surfaceHash(cell + offset);
      vec2 point = offset + 0.5 + 0.35 * sin(time * 0.15 + 6.2831 * seed);
      float distance = length(point - f);
      if (distance < nearest) {
        second = nearest;
        nearest = distance;
        id = cell + offset;
      } else if (distance < second) {
        second = distance;
      }
    }
  return vec3(second - nearest, surfaceHash(id + 17.0).x, nearest);
}
