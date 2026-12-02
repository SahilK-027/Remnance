uniform float uProgress;
uniform vec3 uColor;
varying float vSide;

void main() {
  float distance = abs(vSide);
  float core = smoothstep(0.4, 0.0, distance);
  float glow = (1.0 - distance) * (1.0 - distance);
  float fade = 1.0 - uProgress * uProgress;
  float alpha = (core + glow * 0.7) * fade;
  if (alpha <= 0.004) discard;
  gl_FragColor = vec4(mix(uColor, vec3(1.0), core), alpha);
}
