const float PAINT_EXPOSURE = 1.65; // about the exposure of the final picture, day to night
const float PAINT_STRONG = 0.82; // brightest a strong colour gets, above it the final picture turns it pale
const float PAINT_PALE = 1.1; // brightest a yellow, cyan or near white colour gets
const vec3 PAINT_BEHIND = vec3(0.08); // about the light of a shrine wall, added light is measured against it

// Shrine halls draw straight to the screen, only there the output conversion changes a colour
bool drawsToScreen() {
  return linearToOutputTexel(vec4(0.5)).r > 0.6;
}

// Undoes the neutral tone mapping of the final picture, so a painted colour reaches the screen as it was picked
vec3 paintColor(vec3 color) {
  float peak = max(color.r, max(color.g, color.b));
  float low = min(color.r, min(color.g, color.b));
  float middle = color.r + color.g + color.b - peak - low;
  float limit = mix(PAINT_STRONG, PAINT_PALE, middle / max(peak, 0.001));
  float dim = min(1.0, limit / max(peak, 0.001));
  if (drawsToScreen()) return color * dim;
  low *= dim;
  float lift = low < 0.04 ? 0.4 * sqrt(low) - low : 0.04;
  return (color * dim + lift) / PAINT_EXPOSURE;
}

// Joins a painted colour, already multiplied by its cover, with light that only adds to the picture
vec4 paintOutput(vec3 painted, float cover, vec3 light) {
  if (!drawsToScreen()) return vec4(painted + light / PAINT_EXPOSURE, cover);
  vec3 body = linearToOutputTexel(vec4(painted / max(cover, 0.001), 1.0)).rgb * cover;
  vec3 behind = linearToOutputTexel(vec4(PAINT_BEHIND, 1.0)).rgb;
  vec3 lit = linearToOutputTexel(vec4(PAINT_BEHIND + light, 1.0)).rgb;
  return vec4(body + lit - behind, cover);
}
