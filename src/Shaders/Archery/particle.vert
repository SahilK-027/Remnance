attribute vec3 aVelocity;
attribute vec3 aColor;
attribute float aBirth;
attribute float aLife;
attribute float aSize;
attribute float aGravity;

uniform float uTime;

varying vec3 vColor;
varying float vAlpha;

void main() {
  float age = uTime - aBirth;
  float life = age / aLife;
  bool dead = age < 0.0 || life >= 1.0;

  vec3 position = position + aVelocity * age;
  position.y -= 0.5 * aGravity * age * age;

  vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * viewPosition;

  vAlpha = dead ? 0.0 : (1.0 - life) * (1.0 - life * 0.3);
  vColor = aColor;

  float size = dead ? 0.0 : aSize * (1.0 - life * 0.4);
  gl_PointSize = size * (300.0 / max(0.1, -viewPosition.z));
}
