attribute vec3 aVelocity;
attribute float aBirth;
attribute float aLife;
attribute float aSize;
attribute float aSeed;

uniform float uTime;

varying float vAge;
varying float vSeed;

void main() {
  float age = uTime - aBirth;
  float life = age / aLife;
  bool dead = age < 0.0 || life >= 1.0;
  vAge = clamp(life, 0.0, 1.0);
  vSeed = aSeed;

  vec4 viewPosition = modelViewMatrix * vec4(position + aVelocity * age, 1.0);
  gl_Position = projectionMatrix * viewPosition;

  float strobe = step(0.3, fract(uTime * 20.0 + aSeed * 13.0));
  float size = dead ? 0.0 : aSize * (1.0 - vAge) * strobe;
  gl_PointSize = size * (300.0 / max(0.1, -viewPosition.z));
}
