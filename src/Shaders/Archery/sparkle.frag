uniform vec3 uColor;

varying float vAge;

void main() {
  vec2 point = (gl_PointCoord - 0.5) * 2.0;
  float radius = length(point);
  if (radius > 1.0) discard;
  float rayX = max(0.0, 1.0 - abs(point.y) * 7.0) * max(0.0, 1.0 - abs(point.x));
  float rayY = max(0.0, 1.0 - abs(point.x) * 7.0) * max(0.0, 1.0 - abs(point.y));
  float rays = pow(max(rayX, rayY), 1.6);
  float core = max(0.0, 1.0 - radius * 3.2);
  float alpha = (rays + core * core) * (1.0 - vAge);
  if (alpha <= 0.004) discard;
  gl_FragColor = vec4(mix(uColor, vec3(1.0), core), alpha);

  #include <colorspace_fragment>
}
