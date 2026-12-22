varying vec2 vPoint; // scene units from the middle of the pot

void main() {
  vPoint = vec2(position.x, -position.y);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
