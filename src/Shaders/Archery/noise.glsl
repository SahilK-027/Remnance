float trailHash(vec2 point) {
  return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453);
}

float trailNoise(vec2 point) {
  vec2 cell = floor(point);
  vec2 local = fract(point);
  local = local * local * (3.0 - 2.0 * local);
  return mix(
    mix(trailHash(cell), trailHash(cell + vec2(1.0, 0.0)), local.x),
    mix(trailHash(cell + vec2(0.0, 1.0)), trailHash(cell + vec2(1.0, 1.0)), local.x),
    local.y
  );
}
