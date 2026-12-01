uniform float uHaloSize;
uniform vec3 uLanternOffset;
uniform float uFadeNear;
uniform float uFadeFar;
varying vec2 vUv;
varying float vGlow;

#include "./motion.glsl"

void main() {
  vec3 offset;
  float yaw;
  fireflyMotion(offset, yaw);
  vec3 lantern = instanceMatrix[3].xyz + offset + rotateYaw(uLanternOffset, yaw);
  vec4 viewPosition = viewMatrix * vec4(lantern, 1.0);
  viewPosition.xy += position.xy * uHaloSize;
  gl_Position = projectionMatrix * viewPosition;
  vUv = uv;
  vGlow = fireflyGlow() * (1.0 - smoothstep(uFadeNear, uFadeFar, -viewPosition.z));
}
