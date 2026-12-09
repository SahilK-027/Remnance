#include "../Chunks/loaderSeason.glsl"

uniform float uHaze;

void main() {
  gl_FragColor = vec4(seasonColor(mix(vec3(0.27, 0.24, 0.2), vec3(0.8, 0.81, 0.74), uHaze), vec2(0.5)), 0.94 - uHaze * 0.25);
}
