#include "../Chunks/loaderSeason.glsl"

uniform sampler2D uPlate;
uniform sampler2D uNoise;
uniform vec2 uResolution; // css px
uniform vec2 uParallax; // px
uniform vec2 uArt; // art px
uniform float uTime;
uniform float uScale;

varying vec2 vUv;

void main() {
  vec2 px = vec2(vUv.x, 1.0 - vUv.y) * uResolution;
  float fromBottom = (uResolution.y - px.y) / uScale;
  float mirrorY = abs(uArt.y - fromBottom);
  float leftX = px.x / uScale;
  float rightX = uArt.x - (uResolution.x - px.x) / uScale;
  vec2 q = vec2(vUv.x * uResolution.x / uResolution.y, vUv.y);
  float sky = smoothstep(0.55, 0.92, vUv.y);
  float trees = smoothstep(0.55, 0.2, vUv.y) * smoothstep(0.12, 0.42, abs(vUv.x - 0.5));
  vec2 flow = texture2D(uNoise, q * 0.35 + vec2(uTime * 0.006, 0.0)).rg - 0.5;
  vec2 offset = flow * 34.0 * sky + vec2(sin(uTime * 0.8 + mirrorY * 0.018 + leftX * 0.011), cos(uTime * 0.65 + leftX * 0.016)) * 2.6 * trees + uParallax;
  vec3 left = texture2D(uPlate, vec2((leftX + offset.x) / uArt.x, 1.0 - (mirrorY + offset.y) / uArt.y)).rgb;
  vec3 right = texture2D(uPlate, vec2((rightX + offset.x) / uArt.x, 1.0 - (mirrorY + offset.y) / uArt.y)).rgb;
  vec3 color = mix(left, right, smoothstep(0.3, 0.7, vUv.x));
  vec2 p = q * vec2(0.55, 1.05) + vec2(uTime * 0.0045, 0.0);
  vec2 warp = (texture2D(uNoise, p * 1.7 - vec2(uTime * 0.003, 0.0)).rg - 0.5) * 0.16;
  float density = texture2D(uNoise, p + warp).r;
  float above = texture2D(uNoise, p + warp + vec2(0.0, 0.035)).r;
  float cloud = smoothstep(0.47, 0.68, density) * smoothstep(0.5, 0.86, vUv.y);
  float lit = clamp((density - above) * 7.0 + 0.5, 0.0, 1.0);
  color = mix(color, mix(vec3(0.79, 0.82, 0.8), vec3(1.0, 0.965, 0.875), lit), cloud * 0.72);
  gl_FragColor = vec4(seasonColor(color, vUv), 1.0);
}
