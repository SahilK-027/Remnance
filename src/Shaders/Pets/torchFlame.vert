varying vec2 vUv;

void main() {
  vUv = uv;
  vec4 viewCentre = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  viewCentre.xy += position.xy;
  gl_Position = projectionMatrix * viewCentre;
}
