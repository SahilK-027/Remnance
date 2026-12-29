#ifndef HEX_CELL
#define HEX_CELL

vec3 hexCell(vec2 p) {
  const vec2 lattice = vec2(1.0, 1.7320508);
  vec2 a = mod(p, lattice) - lattice * 0.5;
  vec2 b = mod(p - lattice * 0.5, lattice) - lattice * 0.5;
  vec2 g = dot(a, a) < dot(b, b) ? a : b;
  vec2 center = p - g;
  g = abs(g);
  float edge = max(dot(g, vec2(0.5, 0.8660254)), g.x);
  return vec3(edge, center);
}

#endif
