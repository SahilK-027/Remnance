attribute vec3 instancePosition;
attribute float instanceScale;
attribute vec3 instanceColor;

varying vec3 vColor;
varying vec3 vNormal;

void main() {
  vColor = instanceColor;
  vNormal = normalize(normalMatrix * normal);
  vec3 transformed = position * instanceScale + instancePosition;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0);
}
