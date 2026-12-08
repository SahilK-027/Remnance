attribute float aFlap; // rad

void main() {
  vec3 p = position;
  float across = abs(p.x);
  p.y += across * sin(aFlap) * 0.52 + max(across - 0.45, 0.0) * sin(aFlap - 1.1) * 0.55;
  p.x *= 1.0 - 0.12 * abs(sin(aFlap)) * across;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
}
