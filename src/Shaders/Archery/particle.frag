varying vec3 vColor;
varying float vAlpha;

void main() {
  if (vAlpha <= 0.001) discard;
  float centreDistance = length(gl_PointCoord - 0.5);
  float alpha = vAlpha * smoothstep(0.5, 0.12, centreDistance);
  if (alpha <= 0.001) discard;
  gl_FragColor = vec4(vColor, alpha);
}
