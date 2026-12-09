#include "../Chunks/loaderSeason.glsl"

uniform sampler2D uMap;
uniform sampler2D uNoise;
uniform vec2 uSize; // art px
uniform float uTime;
uniform float uRight;
uniform float uPhase;

varying vec2 vUv;

void main() {
  vec2 p = vUv * uSize;
  float edge = mix(p.x, uSize.x - p.x, uRight);
  float free = smoothstep(0.0, 230.0, edge) * smoothstep(0.0, 160.0, p.y) + smoothstep(200.0, 600.0, p.y) * 0.45;
  float n = texture2D(uNoise, p / 900.0 + uPhase).g * 12.0;
  float gust = 0.7 + 0.3 * sin(uTime * 0.37 + uPhase * 5.0);
  vec2 bend = vec2(sin(uTime * 1.15 + n) * 7.0 + sin(uTime * 2.6 + n * 2.3) * 1.6, cos(uTime * 0.95 + n * 1.4) * 4.5) * free * gust;
  vec2 uv = (p + bend) / uSize;
  vec4 color = texture2D(uMap, uv);
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y > 1.0) color.a = 0.0;
  float light = texture2D(uNoise, vUv * 1.3 + vec2(uTime * 0.02, uPhase)).r - 0.5;
  color.rgb += vec3(0.1, 0.085, 0.03) * light;
  gl_FragColor = vec4(seasonColor(color.rgb, vUv), color.a);
}
