vec3 neon(Page page) {
  float light = lightness(page.plain);
  float edge = inkedLine(page, 1.2);
  float glow = 0.0;
  for (int i = 0; i < 20; i++) {
    float turn = float(i) * GOLDEN_ANGLE;
    float reach = sqrt((float(i) + 0.5) / 20.0);
    vec2 spot = page.uv + vec2(cos(turn) / aspect, sin(turn)) * reach * 0.022;
    glow += drawnLine(spot, page.lineStep, 1.6) * (1.0 - reach * 0.7);
  }
  glow /= 10.0;
  float side = softNoise(page.sheet * 2.2 + floor(log2(max(page.span, 1.0))) * 3.7);
  vec3 tube = mix(vec3(1.0, 0.1, 0.62), vec3(0.05, 0.85, 1.0), smoothstep(0.4, 0.6, side));
  tube = mix(tube, vec3(1.0, 0.72, 0.15), subjectAt(page.uv, page.span) * 0.75);
  vec3 dark = mix(vec3(0.015, 0.008, 0.045), vec3(0.12, 0.05, 0.24), light) + page.plain * page.plain * 0.12;
  return (dark + tube * glow * 1.25 + mix(tube, vec3(1.0), 0.6) * edge) * corners(page.uv, 0.35);
}

vec3 echo(Page page) {
  vec3 color = page.plain;
  for (int i = 5; i >= 1; i--) {
    vec2 spot = page.uv - vec2(uTrail * float(i), 0.0);
    if (spot.x < 0.0 || spot.x > 1.0) continue;
    float span = distanceAt(spot);
    float ghost = subjectAt(spot, span) * step(span + 0.5, page.span);
    vec3 past = pictureAt(spot);
    float light = lightness(past);
    past = mix(past, mix(vec3(0.1, 0.3, 0.6), vec3(0.75, 0.95, 1.0), light), 0.25 + float(i) * 0.12);
    past += vec3(0.4, 0.75, 1.0) * outlineAt(spot, page.lineStep * 1.8) * 0.5;
    color = mix(color, past, ghost * (0.86 - float(i) * 0.135));
  }
  return color;
}
