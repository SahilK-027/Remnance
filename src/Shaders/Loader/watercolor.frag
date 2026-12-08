uniform sampler2D uWash;
uniform vec2 uResolution; // device px
uniform float uTime;
uniform vec3 uTint;

vec3 ramp(float lightness) {
  vec3 paper = vec3(0.07, 0.08, 0.1) + uTint * 0.04;
  vec3 pigment = uTint * 0.3 + vec3(0.03, 0.035, 0.045);
  vec3 bloom = uTint * 0.48 + vec3(0.05);
  float k = 1.0 - lightness;
  vec3 color = mix(paper, pigment, smoothstep(0.0, 0.55, k));
  return mix(color, bloom, smoothstep(0.55, 1.0, k) * 0.5);
}

void main() {
  vec2 p = gl_FragCoord.xy / uResolution;
  vec2 cover = vec2(uResolution.x / uResolution.y / (16.0 / 9.0), 1.0);
  vec2 uv = (p - 0.5) * min(cover, vec2(1.0)) / max(cover.x, 1.0) * 0.86 + 0.5;
  float t = uTime;
  vec2 drift = vec2(t * 0.012 + sin(t * 0.13) * 0.03, cos(t * 0.11) * 0.03);
  vec2 warp = (vec2(texture2D(uWash, uv * 0.6 + vec2(t * 0.02, t * 0.01)).r, texture2D(uWash, uv * 0.6 + vec2(0.37, 0.61) - vec2(t * 0.015, t * 0.02)).r) - 0.5) * 0.12;
  float a = dot(texture2D(uWash, uv + drift + warp).rgb, vec3(0.33));
  float b = dot(texture2D(uWash, uv.yx * vec2(1.0, -1.0) + 0.5 - drift * 1.3 - warp).rgb, vec3(0.33));
  float blend = 0.5 + 0.5 * sin(t * 0.35);
  float lightness = smoothstep(0.25, 0.95, mix(a, mix(a, b, 0.5), blend * 0.6));
  vec3 color = ramp(lightness);
  vec2 fromCrest = p - vec2(0.5, 0.56);
  color += uTint * exp(-dot(fromCrest, fromCrest * vec2(1.8, 1.0)) * 7.0) * 0.05;
  float vignette = smoothstep(0.95, 0.25, length((p - 0.5) * vec2(1.0, 0.9)));
  gl_FragColor = vec4(color * mix(0.55, 1.0, vignette), 1.0);
}
