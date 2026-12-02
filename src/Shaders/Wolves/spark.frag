uniform vec3 uColor;

varying float vAlpha;

void main() {
  float radius = length(gl_PointCoord - 0.5) * 2.0;
  float alpha = vAlpha * (1.0 - smoothstep(0.4, 1.0, radius));
  if (alpha <= 0.004) discard;
  gl_FragColor = vec4(mix(uColor, vec3(1.0), (1.0 - radius) * 0.5), alpha);
}
