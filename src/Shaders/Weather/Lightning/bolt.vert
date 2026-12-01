attribute float aRatio;
attribute vec3 aDirection;
attribute float aSide;
attribute float aStrikeOffset;
attribute float aThickness;
attribute vec3 aColor;
attribute float aAlpha;

uniform float uTime;
uniform float uStrikeDuration;
uniform float uFadeDuration;
uniform float uSpread;

varying vec3 vColor;
varying float vAlpha;
varying float vRatio;
varying float vStrikeOffset;

void main() {
  float fadeProgress = clamp((uTime - uStrikeDuration) / uFadeDuration, 0.0, 1.0);
  vec3 spread = position;
  spread.xz += spread.xz * pow(fadeProgress, 2.0) * uSpread;
  vec4 worldPosition = modelMatrix * vec4(spread, 1.0);
  vec3 toCamera = normalize(cameraPosition - worldPosition.xyz);
  vec4 nextWorld = modelMatrix * vec4(position + aDirection, 1.0);
  vec3 across = normalize(cross(normalize(nextWorld.xyz - worldPosition.xyz), toCamera));
  worldPosition.xyz += across * aSide * aThickness;
  vColor = aColor;
  vAlpha = aAlpha;
  vRatio = aRatio;
  vStrikeOffset = aStrikeOffset;
  gl_Position = projectionMatrix * viewMatrix * worldPosition;
}
