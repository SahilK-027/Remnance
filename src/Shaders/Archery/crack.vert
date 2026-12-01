attribute float aRatio;
attribute float aSide;
attribute float aAlpha;
attribute float aFadeMultiplier;
attribute float aDistance;

varying float vRatio;
varying float vSide;
varying float vAlpha;
varying float vFadeMultiplier;
varying float vDistance;

void main() {
  vRatio = aRatio;
  vSide = aSide;
  vAlpha = aAlpha;
  vFadeMultiplier = aFadeMultiplier;
  vDistance = aDistance;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
