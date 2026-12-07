uniform float uTime;
uniform float uSize; // m
uniform float uHeight; // m above the lantern foot
attribute float aPhase;
varying vec2 vUv;
varying float vFlicker;

void main() {
  vFlicker = 1.0 + 0.07 * sin(uTime * 6.3 + aPhase) + 0.05 * sin(uTime * 14.7 + aPhase * 1.7);
  vUv = uv;
  vec4 centre = modelViewMatrix * instanceMatrix * vec4(0.0, uHeight, 0.0, 1.0);
  centre.xy += position.xy * uSize * vFlicker;
  gl_Position = projectionMatrix * centre;
}
