attribute vec3 aTangent;
attribute vec2 aSide;
uniform float uWidth;
varying float vSide;

void main() {
  vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
  vec3 tangent = normalize((modelViewMatrix * vec4(aTangent, 0.0)).xyz + vec3(1e-5, 0.0, 0.0));
  vec3 across = normalize(cross(tangent, normalize(viewPosition.xyz)) + vec3(0.0, 1e-5, 0.0));
  viewPosition.xyz += across * aSide.x * aSide.y * uWidth;
  vSide = aSide.x;
  gl_Position = projectionMatrix * viewPosition;
}
