attribute vec3 aVelocity;
attribute float aBirth;
attribute float aLife;
attribute float aSize;
attribute float aSeed;

uniform float uTime;
uniform float uPointScale; // screen pixels one unit of size covers 1 m away

varying float vAge;
varying float vSeed;

void main() {
  float age = uTime - aBirth;
  float life = age / aLife;
  bool dead = age < 0.0 || life >= 1.0;
  vAge = clamp(life, 0.0, 1.0);
  vSeed = aSeed;

  vec3 position = position + aVelocity * age * (1.0 - 0.25 * vAge);
  position.x += sin(age * 2.4 + aSeed * 40.0) * 0.12 * vAge;
  position.z += cos(age * 2.1 + aSeed * 23.0) * 0.12 * vAge;

  vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * viewPosition;

  float envelope = smoothstep(0.0, 0.25, vAge) * (1.0 - vAge * vAge * 0.6);
  float size = dead ? 0.0 : aSize * (0.4 + 0.6 * envelope);
  gl_PointSize = size * (uPointScale / max(0.1, -viewPosition.z));
}
