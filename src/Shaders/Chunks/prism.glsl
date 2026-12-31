uniform vec3 uPrism[PRISM_COLORS]; // linear, the last blends back into the first

vec3 prism(float place) {
  float at = fract(place) * float(PRISM_COLORS);
  int from = int(at) % PRISM_COLORS;
  int to = (from + 1) % PRISM_COLORS;
  return mix(uPrism[from], uPrism[to], smoothstep(0.0, 1.0, fract(at)));
}
