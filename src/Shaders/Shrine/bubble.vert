uniform float uTime;
uniform float uRate;
uniform float uSize;
attribute vec2 aSeed;
varying float vLife;

void main() {
  vLife = fract(uTime * uRate * (0.7 + 0.6 * aSeed.y) + aSeed.x);
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = uSize * (0.6 + 0.8 * aSeed.y) * (0.3 + vLife) * (160.0 / -view.z);
  gl_Position = projectionMatrix * view;
}
