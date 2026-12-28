varying vec2 vFace;
void main() {
  vFace = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
