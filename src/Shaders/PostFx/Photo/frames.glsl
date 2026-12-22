const vec3 CARD = vec3(0.975, 0.965, 0.94);

vec3 tornPaper(vec3 color, vec2 margin, vec2 sheet) {
  float ragged = softNoise(sheet * 5.0) * 0.5 + softNoise(sheet * 17.0) * 0.3 + softNoise(sheet * 70.0) * 0.2;
  float border = min(margin.x, margin.y) - ragged * 0.05;
  color *= 1.0 - 0.18 * smoothstep(0.03, 0.004, abs(border - 0.012));
  return mix(PAPER, color, smoothstep(0.0, 0.012, border));
}

vec3 filmStrip(vec3 color, vec2 uv) {
  float edge = min(uv.y, 1.0 - uv.y);
  float hole = 0.062 * 0.5;
  vec2 cell = vec2((fract(uv.x * aspect / 0.062) - 0.5) * 0.062, edge - 0.042);
  vec2 corner = abs(cell) - vec2(hole * 0.55, 0.0155) + 0.006;
  float gap = length(max(corner, 0.0)) - 0.006;
  vec3 strip = mix(vec3(0.93, 0.91, 0.86), vec3(0.035, 0.03, 0.028), smoothstep(-0.001, 0.001, gap));
  return mix(strip, color, smoothstep(0.084, 0.086, edge));
}

vec3 postageStamp(vec3 color, vec2 uv) {
  vec2 sheet = uv * vec2(aspect, 1.0);
  vec2 count = floor(vec2(aspect, 1.0) / 0.05);
  vec2 bite = vec2(aspect, 1.0) / count;
  vec2 near = min(sheet, vec2(aspect, 1.0) - sheet);
  vec2 along = (fract(sheet / bite) - 0.5) * bite;
  float hole = min(length(vec2(along.x, near.y - 0.012)), length(vec2(along.y, near.x - 0.012)));
  float edge = min(near.x, near.y);
  color = mix(CARD, color, smoothstep(0.069, 0.071, edge));
  float isCut = max(1.0 - smoothstep(0.0145, 0.016, hole), 1.0 - smoothstep(0.011, 0.0125, edge));
  return mix(color, vec3(0.13, 0.15, 0.19), isCut);
}

vec3 framed(vec3 color, vec2 uv, vec2 sheet) {
  vec2 margin = min(uv, 1.0 - uv) * vec2(aspect, 1.0);
  float edge = min(margin.x, margin.y);
  if (uFrame == 1) {
    vec2 room = vec2(margin.x - 0.045, min(1.0 - uv.y - 0.045, uv.y - 0.165));
    float inside = min(room.x, room.y);
    vec3 card = CARD * (0.985 + 0.02 * softNoise(sheet * 300.0));
    card *= 1.0 - 0.12 * smoothstep(-0.006, 0.0, inside);
    return mix(card, color, smoothstep(-0.0008, 0.0008, inside));
  }
  if (uFrame == 2) return color * step((1.0 - aspect / 2.39) * 0.5, margin.y);
  if (uFrame == 3) return tornPaper(color, margin, sheet);
  if (uFrame == 4) return filmStrip(color, uv);
  if (uFrame == 5) return postageStamp(color, uv);
  color = mix(vec3(0.03), color, smoothstep(0.0385, 0.0395, edge));
  return mix(vec3(0.985, 0.98, 0.97), color, smoothstep(0.0315, 0.0325, edge));
}
