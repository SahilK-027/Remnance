vec4 cubicBSpline(float v) {
  vec4 n = vec4(1.0, 2.0, 3.0, 4.0) - v;
  vec4 s = n * n * n;
  float x = s.x;
  float y = s.y - 4.0 * s.x;
  float z = s.z - 4.0 * s.y + 6.0 * s.x;
  float w = 6.0 - x - y - z;
  return vec4(x, y, z, w) * (1.0 / 6.0);
}

// Four bilinear taps placed so their blend equals a 4×4 B-spline footprint.
// xy = first and second column uv, zw = first and second row uv, then the two blend weights.
void bSplineTaps(vec2 uv, vec2 size, out vec4 offset, out vec2 weight) {
  vec2 st = uv * size - 0.5;
  vec2 cell = floor(st);
  vec2 local = fract(st);
  vec4 xc = cubicBSpline(local.x);
  vec4 yc = cubicBSpline(local.y);
  vec4 c = cell.xxyy + vec2(-0.5, 1.5).xyxy;
  vec4 s = vec4(xc.xz + xc.yw, yc.xz + yc.yw);
  offset = (c + vec4(xc.yw, yc.yw) / s) / size.xxyy;
  weight = vec2(s.x / (s.x + s.y), s.z / (s.z + s.w));
}
