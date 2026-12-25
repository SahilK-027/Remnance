attribute float aAlpha;
attribute float aSide;
attribute float aDistance;
attribute float aBehind;
attribute float aFlow;

varying float vAlpha;
varying float vSide;
varying float vDistance;
varying float vBehind;
varying float vFlow;

void main() {
  vAlpha = aAlpha;
  vSide = aSide;
  vDistance = aDistance;
  vBehind = aBehind;
  vFlow = aFlow;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
