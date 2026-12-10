uniform float uTime;
uniform float uAmount;
varying vec2 vUv;

void main() {
  if (uAmount <= 0.0) discard;
  float alpha = 0.0;
  for (int wisp = 0; wisp < 3; wisp++) {
    float index = float(wisp);
    float phase = index * 2.1;
    float centre = 0.5 + (index - 1.0) * 0.15;
    float x = centre
      + sin(vUv.y * 5.5 + uTime * 1.1 + phase) * 0.05 * (0.4 + vUv.y * 1.4)
      + sin(vUv.y * 13.0 - uTime * 1.7 + phase) * 0.012;
    float puff = fract(vUv.y * 0.8 - uTime * 0.22 + phase * 0.37);
    float width = 0.03 * sin(puff * 3.1416) * (0.55 + 0.45 * uAmount) * (0.7 + vUv.y * 0.8);
    alpha = max(alpha, 1.0 - smoothstep(width * 0.45, width, abs(vUv.x - x)));
  }
  alpha *= smoothstep(0.0, 0.12, vUv.y) * (1.0 - smoothstep(0.6, 1.0, vUv.y));
  if (alpha < 0.02) discard;
  gl_FragColor = vec4(1.0, 1.0, 1.0, alpha * (0.35 + 0.3 * uAmount));
}
