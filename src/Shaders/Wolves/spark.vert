attribute vec3 aVelocity;
attribute float aBirth;
attribute float aLife;
attribute float aSize;

uniform float uTime;
uniform float uScale;
uniform float uSizeEnd;

varying float vAlpha;

void main() {
  float age = uTime - aBirth;
  float life = age / aLife;
  bool dead = age < 0.0 || life >= 1.0;
  float share = clamp(life, 0.0, 1.0);
  vAlpha = dead ? 0.0 : sin(3.14159265 * share);

  vec4 viewPosition = modelViewMatrix * vec4(position + aVelocity * age, 1.0);
  gl_Position = projectionMatrix * viewPosition;
  float size = mix(aSize, uSizeEnd, share);
  gl_PointSize = dead ? 0.0 : size * uScale / max(0.1, -viewPosition.z);
}
