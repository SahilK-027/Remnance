uniform float uCell;
uniform float uSubdivisions;
uniform float uMajorWidth;
uniform float uMinorWidth;
uniform vec3 uColor;
uniform float uMajorOpacity;
uniform float uMinorOpacity;

varying vec2 vWorld;

float gridLine(vec2 coord, float width) {
  vec2 grid = abs(fract(coord - 0.5) - 0.5) / fwidth(coord);
  return 1.0 - min(min(grid.x, grid.y) / width, 1.0);
}

void main() {
  float major = gridLine(vWorld / uCell, uMajorWidth);
  float minor = gridLine(vWorld / (uCell / uSubdivisions), uMinorWidth);
  float alpha = max(major * uMajorOpacity, minor * uMinorOpacity);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(uColor, alpha);
}
