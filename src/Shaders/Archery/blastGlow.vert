uniform float uSize;
uniform vec3 uPlanePosition;
uniform vec3 uPlaneNormal;

const float NEARER = 0.12; // share of the size the glow tests depth closer, uneven ground does not cut it

varying vec2 vUv;

void main() {
  vUv = uv;
  vec4 viewPosition = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  viewPosition.xy += position.xy * uSize;
  gl_Position = projectionMatrix * viewPosition;

  // The part behind the surface that was hit tests depth where the surface is, so the light falls on it
  vec3 viewNormal = normalize((viewMatrix * vec4(uPlaneNormal, 0.0)).xyz);
  float plane = dot((viewMatrix * vec4(uPlanePosition, 1.0)).xyz, viewNormal);
  float reach = dot(viewPosition.xyz, viewNormal);
  float share = plane < 0.0 && reach < plane ? plane / reach : 1.0;
  vec4 nearer = viewPosition;
  nearer.z = min(viewPosition.z * share + NEARER * uSize, -0.1);
  vec4 nearerClip = projectionMatrix * nearer;
  gl_Position.z = nearerClip.z / nearerClip.w * gl_Position.w;
}
