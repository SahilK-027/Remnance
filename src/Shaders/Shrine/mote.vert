uniform float uTime;
attribute vec2 aSeed;
varying float vTwinkle;

void main() {
  float phase = uTime * aSeed.y + aSeed.x;
  vec3 point = position;
  point.y -= cos(phase) * 0.15 / aSeed.y;
  point.x += sin(uTime * aSeed.y * 0.7 + aSeed.x) * 0.08 / (aSeed.y * 0.7);
  float twinkle = sin(uTime * (1.5 + aSeed.y * 4.0) + aSeed.x) * sin(uTime * 0.9 + aSeed.x * 3.7);
  vTwinkle = 0.35 + 0.65 * twinkle * twinkle;
  vec4 view = modelViewMatrix * vec4(point, 1.0);
  gl_PointSize = (0.22 + 0.16 * vTwinkle) * (400.0 / -view.z);
  gl_Position = projectionMatrix * view;
}
