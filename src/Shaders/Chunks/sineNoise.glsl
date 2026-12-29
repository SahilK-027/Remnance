#ifndef SINE_NOISE
#define SINE_NOISE

float sineHash(vec3 point) {
  return fract(sin(dot(point, vec3(127.1, 311.7, 74.7))) * 43758.5453);
}

float sineNoise(vec3 point) {
  vec3 cell = floor(point);
  vec3 local = fract(point);
  local = local * local * (3.0 - 2.0 * local);
  return mix(
    mix(mix(sineHash(cell), sineHash(cell + vec3(1, 0, 0)), local.x),
        mix(sineHash(cell + vec3(0, 1, 0)), sineHash(cell + vec3(1, 1, 0)), local.x), local.y),
    mix(mix(sineHash(cell + vec3(0, 0, 1)), sineHash(cell + vec3(1, 0, 1)), local.x),
        mix(sineHash(cell + vec3(0, 1, 1)), sineHash(cell + vec3(1, 1, 1)), local.x), local.y),
    local.z
  );
}

#endif
