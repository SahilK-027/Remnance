// Half width of the trail behind its rounded front, 0 at the very front. behind is counted in trail widths.
float trailNose(float behind) {
  float rest = 1.0 - clamp(behind / 0.9, 0.0, 1.0);
  return sqrt(max(0.0, 1.0 - rest * rest));
}
