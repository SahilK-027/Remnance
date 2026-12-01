attribute vec3 aVelocity;
attribute float aBirth;
attribute float aLife;
attribute float aSize;

uniform float uTime;
uniform float uGravity;

varying float vAge;

void main() {
  float age = uTime - aBirth;
  float life = age / aLife;
  bool dead = age < 0.0 || life >= 1.0;
  vAge = clamp(life, 0.0, 1.0);

  vec3 position = position + aVelocity * age;
  position.y -= 0.5 * uGravity * age * age;

  vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * viewPosition;
  float size = dead ? 0.0 : aSize * max(0.0, 1.0 - vAge * 0.7);
  gl_PointSize = size * (300.0 / max(0.1, -viewPosition.z));
}
