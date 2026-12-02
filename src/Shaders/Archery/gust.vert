uniform float uSize;
varying vec2 vUv;

void main() {
  vUv = uv;
  vec4 viewPosition = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  viewPosition.xy += position.xy * uSize;
  gl_Position = projectionMatrix * viewPosition;
}
