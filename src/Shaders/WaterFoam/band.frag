uniform sampler2D uFoamWeb;
uniform float uCell; // one hole of the web
uniform float uEdge; // width of the lines along both sides
uniform float uFill;
uniform float uWander; // share of the width the sides swing in by

varying vec4 vLine;
varying float vWidth;

#include <common>
#include <fog_pars_fragment>
#include "./foamCommon.glsl"

void main() {
  float age = vLine.z;
  float across = vLine.y * vWidth;
  float sway = foamCoarse(vec2(vLine.x * 0.12, sign(vLine.y) * 0.31)) - 0.5;
  float inside = vWidth * (1.0 - uWander * (0.5 + sway)) - abs(across);
  vec2 point = vec2(across, vLine.x) / uCell;
  float bend = foamCoarse(point * 0.05) - 0.5;
  float grain = foamFine(point * 0.16) - 0.5;
  float web = texture2D(uFoamWeb, point / 9.0 + bend * 0.12).r;
  float patches = smoothstep(0.42, 0.72, foamCoarse(point * 0.05 + 0.4));
  float gone = smoothstep(0.45, 1.0, age);
  float faint = (1.0 - vLine.w) * 0.8;
  float lace = (uFill + patches * 0.36) * mix(1.0, 0.6, smoothstep(0.0, 0.7, age)) + bend * 0.10;
  float value = (lace - web - gone * 0.45 - faint) * 4.0 + grain * 0.12;
  value = min(value, inside / uEdge + grain * 0.2);
  float line = 1.0 - abs(inside - uEdge) / (uEdge * mix(1.0, 0.6, age)) + grain * 0.25;
  line -= gone * (1.3 + bend * 1.6) + faint * 3.0;
  float alpha = foamCut(max(value, line));
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(uFoamColor, alpha);

  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
