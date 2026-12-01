attribute float aSize;
attribute vec3 aColor;
attribute float aSpin;
attribute float aPhase;
attribute float aAlpha;
attribute float aSettled;

uniform float uTime;
uniform float uSize;

varying vec3 vColor;
varying float vRotation;
varying float vAlpha;
varying float vSettled;

void main() {
  vColor = aColor;
  vAlpha = aAlpha;
  vSettled = step(0.5, aSettled);
  float spin = aSpin * uTime + sin(uTime * 2.4 + aPhase) * 1.3;
  vRotation = mix(spin, aPhase, vSettled);
  vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * viewPosition;
  gl_PointSize = aSize * uSize / max(-viewPosition.z, 0.001);
}
