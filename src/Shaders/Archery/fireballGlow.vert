uniform float uSize;
uniform vec3 uPlanePosition;
uniform vec3 uPlaneNormal;

varying vec2 vUv;
varying float vPlaneDistance;

void main() {
  vUv = uv;
  vec4 viewPosition = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  viewPosition.xy += position.xy * uSize;
  vec3 viewNormal = normalize((viewMatrix * vec4(uPlaneNormal, 0.0)).xyz);
  vec3 viewPlane = (viewMatrix * vec4(uPlanePosition, 1.0)).xyz;
  vPlaneDistance = dot(viewPosition.xyz - viewPlane, viewNormal);
  gl_Position = projectionMatrix * viewPosition;
}
