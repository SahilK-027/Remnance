#include "../Chunks/loaderSeason.glsl"

uniform sampler2D uNoise;
uniform float uTime;
uniform float uAlpha;
uniform float uSpeed;
uniform float uOffset;
uniform vec3 uTint;

varying vec2 vUv;

void main() {
  vec2 p = vUv * vec2(1.5, 0.55) + vec2(uOffset, uOffset * 0.37);
  vec2 warp = texture2D(uNoise, p * 0.8 + vec2(uTime * uSpeed * 0.5, 0.0)).rg - 0.5;
  float fog = texture2D(uNoise, p + vec2(uTime * uSpeed, 0.0) + warp * 0.28).r * 0.65 + texture2D(uNoise, p * 2.1 - vec2(uTime * uSpeed * 0.7, 0.0) + warp * 0.15).g * 0.35;
  float band = smoothstep(0.0, 0.5, vUv.y) * smoothstep(1.0, 0.42, vUv.y);
  gl_FragColor = vec4(seasonColor(uTint, vUv), smoothstep(0.38, 0.68, fog) * band * uAlpha);
}
