#include "../Chunks/loaderSeason.glsl"

uniform sampler2D uMap;

varying vec2 vUv;
varying float vShade;
varying vec2 vLook;

void main() {
  vec4 texel = texture2D(uMap, vUv);
  if (texel.a < 0.02) discard;
  vec3 color = texel.rgb * (1.0 + vShade) * (gl_FrontFacing ? 1.0 : 0.86);
  gl_FragColor = vec4(seasonColor(mix(color, vec3(0.9, 0.89, 0.78), vLook.x), vUv), texel.a * vLook.y);
}
