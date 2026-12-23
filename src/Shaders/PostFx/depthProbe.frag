uniform highp sampler2D uDepth;
uniform vec3 uPoints[POINT_COUNT]; // screen x, y and the nearest depth that still leaves the point in view

void main() {
  vec3 point = uPoints[int(gl_FragCoord.x)];
  float isInView = step(point.z, texture2D(uDepth, point.xy).r);
  gl_FragColor = vec4(isInView);
}
