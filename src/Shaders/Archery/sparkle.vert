attribute vec3 aVelocity;
attribute float aBirth;
attribute float aLife;
attribute float aSize;
attribute float aSeed;

uniform float uTime;

varying float vAge;

void main() {
  float age = uTime - aBirth;
  float life = age / aLife;
  bool dead = age < 0.0 || life >= 1.0;
  vAge = clamp(life, 0.0, 1.0);

  vec4 viewPosition = modelViewMatrix * vec4(position + aVelocity * age, 1.0);
  gl_Position = projectionMatrix * viewPosition;

  float twinkle = 0.75 + 0.25 * sin(uTime * 18.0 + aSeed * 40.0);
  float envelope = smoothstep(0.0, 0.12, vAge) * (1.0 - vAge * vAge);
  float size = dead ? 0.0 : aSize * envelope * twinkle;
  gl_PointSize = size * (300.0 / max(0.1, -viewPosition.z));
}
