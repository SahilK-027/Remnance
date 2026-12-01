varying float vAge;

const vec3 HOT = vec3(1.0, 0.9, 0.68);
const vec3 MID = vec3(1.0, 0.56, 0.3);
const vec3 COOL = vec3(1.0, 0.35, 0.07);

void main() {
  float radius = length(gl_PointCoord - 0.5);
  if (radius > 0.5) discard;
  float heat = 1.0 - vAge * 0.8;
  float core = max(0.0, 1.0 - radius * 5.0) * heat;
  float glow = max(0.0, 1.0 - radius * 2.2);
  vec3 color = mix(COOL, mix(MID, HOT, core), glow);
  float alpha = (core + glow * 0.45) * max(0.0, 1.0 - vAge * vAge);
  if (alpha <= 0.003) discard;
  gl_FragColor = vec4(pow(color, vec3(2.2)) * 0.8, alpha);
}
