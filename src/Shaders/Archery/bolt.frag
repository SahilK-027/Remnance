uniform float uProgress;
uniform float uFlicker; // 1 dims the bolt twice before it goes, 0 fades it straight out
uniform vec3 uColor;
varying float vSide;

void main() {
  float distance = abs(vSide);
  float core = smoothstep(0.32, 0.0, distance);
  float glow = (1.0 - distance) * (1.0 - distance);
  float fade = 1.0 - uProgress * uProgress;
  float dips = smoothstep(0.09, 0.03, abs(uProgress - 0.3)) + smoothstep(0.09, 0.03, abs(uProgress - 0.62));
  fade *= 1.0 - 0.85 * uFlicker * dips;
  float alpha = (core + glow * 0.7) * fade;
  if (alpha <= 0.004) discard;
  gl_FragColor = vec4(mix(uColor, vec3(0.62, 0.92, 1.0), core), alpha);

  #include <colorspace_fragment>
}
