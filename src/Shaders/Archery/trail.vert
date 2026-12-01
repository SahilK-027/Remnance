attribute float aAlpha;
attribute float aSide;
attribute float aDistance;

varying float vAlpha;
varying float vSide;
varying float vDistance;

void main() {
  vAlpha = aAlpha;
  vSide = aSide;
  vDistance = aDistance;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
