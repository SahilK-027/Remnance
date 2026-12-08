uniform float uRain;
uniform float uSnow;
uniform float uTime;
uniform vec2 uResolution;

varying vec2 vUv;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float streaks(vec2 uv, float scale, float speed, float seed) {
  uv.x += uv.y * 0.18;
  uv *= vec2(scale, scale * 0.18);
  uv.y += uTime * speed;
  vec2 cell = floor(uv);
  vec2 f = fract(uv);
  float r = hash(cell + seed);
  float x = abs(f.x - (0.2 + 0.6 * r));
  return step(0.72, r) * smoothstep(0.06, 0.0, x) * smoothstep(0.0, 0.25, f.y) * smoothstep(1.0, 0.55, f.y);
}

float flakes(vec2 uv, float scale, float speed, float seed) {
  uv *= scale;
  uv.y += uTime * speed;
  uv.x += sin(uv.y * 0.7 + seed + uTime * 0.6) * 0.35;
  vec2 cell = floor(uv);
  vec2 f = fract(uv);
  vec2 r = vec2(hash(cell + seed), hash(cell + seed + 3.1));
  float d = length(f - (0.25 + 0.5 * r));
  return step(0.55, r.x) * smoothstep(0.09 * (0.5 + r.y), 0.0, d);
}

void main() {
  vec2 uv = vUv * vec2(uResolution.x / uResolution.y, 1.0);
  float rain = streaks(uv, 40.0, 2.6, 1.0) * 0.55;
#if RAIN_LAYERS > 1
  rain += streaks(uv, 70.0, 3.4, 7.0) * 0.35;
#endif
  float snow = flakes(uv, 9.0, 0.12, 2.0);
#if SNOW_LAYERS > 1
  snow += flakes(uv, 16.0, 0.08, 5.0) * 0.6;
#endif
#if SNOW_LAYERS > 2
  snow += flakes(uv, 28.0, 0.05, 9.0) * 0.35;
#endif
  float top = smoothstep(0.2, 1.0, vUv.y);
  float amount = rain * uRain * 0.35 + snow * uSnow * 0.8;
  float dark = uRain * 0.22 * (0.4 + 0.6 * top);
  float alpha = clamp(amount + dark, 0.0, 1.0);
  vec3 color = (vec3(0.9, 0.94, 1.0) * amount + vec3(0.25, 0.28, 0.34) * dark) / max(alpha, 0.001);
  gl_FragColor = vec4(color, alpha);
}
