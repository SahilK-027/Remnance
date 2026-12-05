uniform float uTime;
uniform float uSolved;
uniform vec2 uCells; // cols, rows
uniform float uSeam; // seam width in cells
uniform vec3 uDormant;
uniform vec3 uCyan;
uniform vec3 uGold;
varying vec2 vUv;

void main() {
  vec2 cell = vUv * uCells;
  vec2 inCell = fract(cell);
  vec2 toSeam = min(inCell, 1.0 - inCell);
  float seam = 1.0 - smoothstep(uSeam * 0.5, uSeam * 0.5 + 0.045, min(toSeam.x, toSeam.y));
  float band = smoothstep(0.35, 0.0, abs(fract((cell.x + cell.y) * 0.09 - uTime * 0.12) - 0.5) - 0.12);
  float runner = smoothstep(0.35, 0.0, abs(fract(cell.y * 0.07 - uTime * 0.2) - 0.5) - 0.15);
  vec3 live = mix(uDormant, uCyan, uSolved);
  live = mix(live, uGold, smoothstep(0.6, 1.0, uSolved) * runner);
  float energy = 0.04 + 0.16 * band + 0.5 * uSolved * runner;
  gl_FragColor = vec4(vec3(0.018, 0.014, 0.026) + live * seam * energy, 1.0);
  #include <colorspace_fragment>
}
