uniform float uDepthDistance;

varying vec2 vUv;
varying float vElevation; // sine of the view ray's elevation above the horizon

void main() {
  vUv = uv;
  vec4 worldPosition = modelMatrix * vec4(position, 1.0);
  vElevation = normalize(worldPosition.xyz - cameraPosition).y;
  vec4 viewPosition = viewMatrix * worldPosition;
  viewPosition.xyz *= uDepthDistance / length(viewPosition.xyz);
  gl_Position = projectionMatrix * viewPosition;
}
