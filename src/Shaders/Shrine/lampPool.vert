uniform float uTime;
uniform float uSize; // m
uniform float uHeight; // m above the floor, clear of it
attribute float aPhase;
varying vec2 vUv;
varying float vFlicker;

void main() {
  vFlicker = 1.0 + 0.07 * sin(uTime * 6.3 + aPhase) + 0.05 * sin(uTime * 14.7 + aPhase * 1.7);
  vUv = uv;
  vec3 point = vec3(position.x * uSize, uHeight, -position.y * uSize);
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(point, 1.0);
}
