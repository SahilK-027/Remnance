uniform vec2 uSize;

varying vec2 vSpot;

void main() {
  vSpot = position.xy * 2.0;
  vec4 centre = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  centre.xy += position.xy * uSize;
  gl_Position = projectionMatrix * centre;
}
