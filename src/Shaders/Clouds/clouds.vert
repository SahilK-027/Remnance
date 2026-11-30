uniform float uDomeDepth;

varying vec3 vDirection;
varying vec3 vWorldPosition;

void main() {
  vDirection = position;
  vWorldPosition = (modelMatrix * vec4(position, 1.0)).xyz;
  vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
  viewPosition.xyz = normalize(viewPosition.xyz) * uDomeDepth;
  gl_Position = projectionMatrix * viewPosition;
}
