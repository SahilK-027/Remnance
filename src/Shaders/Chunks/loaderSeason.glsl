uniform float uSeasonHue;
uniform float uSeasonMix;
uniform float uSeasonSaturation;
uniform float uSeasonLift;
uniform vec3 uSeasonWarm;

vec3 rgbToHsv(vec3 c) {
  vec4 k = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
  vec4 p = mix(vec4(c.bg, k.wz), vec4(c.gb, k.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y);
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + 1e-10)), d / (q.x + 1e-10), q.x);
}

vec3 hsvToRgb(vec3 c) {
  vec3 p = abs(fract(c.xxx + vec3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0);
  return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y);
}

vec3 seasonColor(vec3 color) {
  vec3 hsv = rgbToHsv(color);
  float green = smoothstep(0.11, 0.17, hsv.x) * (1.0 - smoothstep(0.55, 0.62, hsv.x)) * smoothstep(0.05, 0.16, hsv.y);
  float vary = sin(gl_FragCoord.x * 0.006 + gl_FragCoord.y * 0.004) * 0.5 + 0.5;
  float target = uSeasonHue + (vary - 0.5) * 0.07 + (hsv.x - 0.3) * -0.08 * uSeasonMix;
  hsv.x = mix(hsv.x, target, green * uSeasonMix);
  hsv.y = clamp(hsv.y * mix(1.0, uSeasonSaturation, green * uSeasonMix + 0.35), 0.0, 1.0);
  vec3 result = hsvToRgb(hsv) * uSeasonWarm;
  return result + uSeasonLift * (1.0 - result) * 0.5;
}
