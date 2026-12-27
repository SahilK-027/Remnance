uniform float uTime;
uniform float uSize;
uniform float uFlicker; // 1 flickers like a flame, 0 stays steady
uniform float uPull; // share of the size it stands toward the camera, so the bulb does not cover it
varying vec2 vUv;
varying float vFlicker;

void main() {
  vUv = uv;
  float phase = fract(dot(instanceMatrix[3].xz, vec2(0.37, 0.71))) * 100.0;
  vFlicker = 1.0 + uFlicker * (0.07 * sin(uTime * 6.3 + phase) + 0.05 * sin(uTime * 14.7 + phase * 1.7));
  float size = uSize * length(instanceMatrix[0].xyz);
  vec4 centre = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  centre.xyz *= 1.0 - min(uPull * size / length(centre.xyz), 0.5);
  centre.xy += (uv - 0.5) * size * vFlicker;
  gl_Position = projectionMatrix * centre;
}
