float hash(vec2 cell) {
  vec3 mixed = fract(vec3(cell.xyx) * 0.1031);
  mixed += dot(mixed, mixed.yzx + 33.33);
  return fract((mixed.x + mixed.y) * mixed.z);
}

float softNoise(vec2 spot) {
  vec2 cell = floor(spot);
  vec2 blend = smoothstep(0.0, 1.0, fract(spot));
  float near = mix(hash(cell), hash(cell + vec2(1.0, 0.0)), blend.x);
  float far = mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), blend.x);
  return mix(near, far, blend.y);
}
