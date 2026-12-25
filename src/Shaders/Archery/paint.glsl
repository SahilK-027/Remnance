const float PAINT_EXPOSURE = 1.65; // about the exposure of the final picture, day to night
const float PAINT_STRONG = 0.82; // brightest a strong colour gets, above it the final picture turns it pale
const float PAINT_PALE = 1.1; // brightest a yellow, cyan or near white colour gets

// Undoes the neutral tone mapping of the final picture, so a painted colour reaches the screen as it was picked
vec3 paintColor(vec3 color) {
  float peak = max(color.r, max(color.g, color.b));
  float low = min(color.r, min(color.g, color.b));
  float middle = color.r + color.g + color.b - peak - low;
  float limit = mix(PAINT_STRONG, PAINT_PALE, middle / max(peak, 0.001));
  float dim = min(1.0, limit / max(peak, 0.001));
  low *= dim;
  float lift = low < 0.04 ? 0.4 * sqrt(low) - low : 0.04;
  return (color * dim + lift) / PAINT_EXPOSURE;
}
