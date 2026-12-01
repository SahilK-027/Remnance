uniform vec3 uLanternOffset;
uniform float uShellInflate;
uniform float uFadeNear;
uniform float uFadeFar;
varying vec3 vViewNormal;
varying vec3 vViewPosition;
varying float vGlow;

#include "./motion.glsl"

void main() {
  vec3 offset;
  float yaw;
  fireflyMotion(offset, yaw);
  vec3 outward = normalize(position - uLanternOffset);
  vec3 local = rotateYaw(position + outward * uShellInflate, yaw);
  vec4 viewPosition = viewMatrix * vec4(instanceMatrix[3].xyz + offset + local, 1.0);
  gl_Position = projectionMatrix * viewPosition;
  vViewNormal = normalize(mat3(viewMatrix) * rotateYaw(outward, yaw));
  vViewPosition = viewPosition.xyz;
  vGlow = fireflyGlow() * (1.0 - smoothstep(uFadeNear, uFadeFar, -viewPosition.z));
}
