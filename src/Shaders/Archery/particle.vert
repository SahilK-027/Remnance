attribute vec3 aVelocity;
attribute vec3 aColor;
attribute float aBirth;
attribute float aLife;
attribute float aSize;
attribute float aGravity;

uniform float uTime;
uniform float uPointScale; // screen pixels one unit of size covers 1 m away

const float PUFF_NEARER = 0.6; // m per unit of size, puffs test depth closer so the ground does not cut them

varying vec3 vColor;
varying float vAlpha;
varying float vPuff; // 0 a small drop or spark, 1 a large puff of smoke
varying float vLife;
varying float vSeed;

void main() {
  float age = uTime - aBirth;
  float life = age / aLife;
  bool dead = age < 0.0 || life >= 1.0;

  vec3 position = position + aVelocity * age;
  position.y -= 0.5 * aGravity * age * age;

  vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);

  vAlpha = dead ? 0.0 : (1.0 - life) * (1.0 - life * 0.3);
  vColor = aColor;
  vPuff = smoothstep(0.38, 0.6, aSize);
  vLife = clamp(life, 0.0, 1.0);
  vAlpha *= mix(1.0, smoothstep(0.0, 0.22, life) * 0.75, vPuff);
  vSeed = fract(aLife * 57.31 + aSize * 91.7);

  float size = dead ? 0.0 : aSize * mix(1.0 - life * 0.4, 0.8 + life * 0.9, vPuff);
  gl_PointSize = size * (uPointScale / max(0.1, -viewPosition.z));

  vec4 nearer = viewPosition;
  nearer.z = min(viewPosition.z + PUFF_NEARER * vPuff * aSize, -0.1);
  vec4 nearerClip = projectionMatrix * nearer;
  gl_Position = projectionMatrix * viewPosition;
  gl_Position.z = nearerClip.z / nearerClip.w * gl_Position.w;
}
