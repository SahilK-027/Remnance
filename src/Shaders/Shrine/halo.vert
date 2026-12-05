uniform float uTime;
uniform float uSize;
varying vec2 vUv;
varying float vFlicker;

void main() {
  vUv = uv;
  float phase = fract(dot(instanceMatrix[3].xz, vec2(0.37, 0.71))) * 100.0;
  vFlicker = 1.0 + 0.07 * sin(uTime * 6.3 + phase) + 0.05 * sin(uTime * 14.7 + phase * 1.7);
  vec4 centre = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  centre.xy += (uv - 0.5) * uSize * vFlicker;
  gl_Position = projectionMatrix * centre;
}
