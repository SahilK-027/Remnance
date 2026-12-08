uniform float uTime;
uniform float uDpr;

varying float vAlpha;
varying float vCyan;

void main() {
  vec3 seed = position;
  float x = fract(seed.x + uTime * (0.004 + seed.z * 0.008) + sin(uTime * 0.4 + seed.y * 20.0) * 0.012);
  float y = fract(seed.y + uTime * (0.008 + seed.x * 0.012));
  gl_Position = vec4(x * 2.0 - 1.0, y * 2.0 - 1.0, 0.0, 1.0);
  vCyan = step(0.86, seed.z);
  gl_PointSize = (3.0 + seed.z * 7.0) * uDpr;
  vAlpha = (0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * (1.0 + seed.x * 2.0) + seed.z * 30.0), 2.0)) * smoothstep(0.0, 0.1, y) * smoothstep(1.0, 0.85, y);
}
