float toLine(vec2 point, vec2 from, vec2 to) {
  vec2 along = to - from;
  return length(point - from - along * clamp(dot(point - from, along) / dot(along, along), 0.0, 1.0));
}

float awayFromOutline(vec2 place, vec2 top, vec2 belt, vec2 tip) {
  vec2 at = vec2(abs(place.x), place.y);
  float share = at.y > belt.y ? (top.y - at.y) / (top.y - belt.y) : (at.y - tip.y) / (belt.y - tip.y);
  float outside = 1.0 - step(at.x, belt.x * share);
  return min(toLine(at, top, belt), toLine(at, belt, tip)) * outside;
}

float outlineRim(float away) {
  return exp(-away * away * 160.0);
}

float outlineGlow(vec2 place, float away, float reach, float time, float shift) {
  vec2 flow = vec2(place.x * 3.0, place.y * 1.7 - time * 0.2) + shift;
  float wisp = planeNoise(flow) * 0.65 + planeNoise(flow * 2.1 + 4.0) * 0.35;
  float fade = (0.075 + 0.085 * wisp) * (1.0 + 0.4 * smoothstep(-0.2, 0.6, place.y));
  float left = max(1.0 - away / reach, 0.0);
  return (outlineRim(away) * 0.12 + 0.75 * exp(-away / fade)) * left * left;
}
