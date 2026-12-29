attribute vec3 aEye;
attribute vec3 aOutward;
uniform mat4 uHead;
uniform float uPower;
uniform float uEyes;
uniform float uGround;
uniform float uSize;
varying vec2 vCorner;
varying float vPower;

const float PULL = 0.2; // toward the camera, so the skull never cuts the glow

void main() {
  vec3 eye = (uHead * vec4(aEye, 1.0)).xyz;
  vec3 outward = normalize(mat3(uHead) * aOutward);
  vec4 view = viewMatrix * vec4(eye, 1.0);
  float distance = length(view.xyz);
  float closer = max(0.2, (distance - PULL) / distance);
  float facing = smoothstep(-0.1, 0.45, dot(outward, normalize(cameraPosition - eye)));
  vPower = uPower * uEyes * facing * smoothstep(0.0, 0.1, eye.y - uGround);
  vCorner = position.xy;
  view.xyz *= closer;
  view.xy += position.xy * uSize * closer;
  gl_Position = projectionMatrix * view;
}
