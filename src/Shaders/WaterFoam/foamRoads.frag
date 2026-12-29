uniform sampler2D uFoamWeb;
uniform float uCell;
uniform float uSide; // wheel distance from the middle
uniform float uHalf; // half width of a road where it starts
uniform float uGrow;
uniform float uBlade; // travel between two blades
varying vec4 vLine;
varying float vHurry;
#include <common>
#include <fog_pars_fragment>
#include "./foamCommon.glsl"

void main() {
  float along = vLine.x, across = vLine.y, age = vLine.z;
  float old = min(1.0, age + vHurry);
  float side = across < 0.0 ? -1.0 : 1.0;
  float opened = 1.0 - (1.0 - age) * (1.0 - age);
  float road = uHalf + uGrow * opened;
  float sway = foamCoarse(vec2(along * 0.10, side * 0.31)) - 0.5;
  float off = abs(across) - uSide - sway * 0.12 * (0.4 + age);
  float edge = off < 0.0 ? 0.17 : 0.63;
  float slow = foamCoarse(vec2(along * 0.12, edge + side * 0.11)) - 0.5;
  float lobe = abs(sin(along * 2.6 + side * 1.3 + edge * 9.0 + slow * 8.0));
  float bulge = (off < 0.0 ? 0.50 : 0.32) * smoothstep(0.0, 0.08, age);
  float inside = road * (1.16 + 0.35 * sway + bulge * (lobe - 0.75 + slow * 1.2)) - abs(off);
  inside = min(inside, road - max(0.0, 0.05 - age) * 22.0 * abs(off));
  float meet = smoothstep(uSide * 0.55, uSide * 1.05, road);
  if (off < 0.0) inside = mix(inside, max(inside, road * 0.5), meet);

  vec2 point = vec2(across, along) / uCell;
  float bend = foamCoarse(point * 0.05) - 0.5;
  float grain = foamFine(point * 0.16) - 0.5;
  float web = texture2D(uFoamWeb, point / 9.0 + bend * 0.12).r;
  float patches = smoothstep(0.40, 0.70, foamCoarse(point * 0.05 + 0.4));

  float beat = (along - off * off * 1.5) / uBlade + bend * 0.5;
  float crest = 0.5 + 0.5 * cos(beat * 6.2831853);
  float fresh = 1.0 - smoothstep(0.04, 0.42, old);

  float gone = smoothstep(0.42, 1.0, old);
  float faint = (1.0 - vLine.w) * 0.9;
  float lace = 0.17 + patches * 0.34 * mix(1.0, 0.62, old) + bend * 0.10;
  lace += fresh * (0.10 + 0.34 * crest * crest);
  lace -= meet * 0.10 * smoothstep(0.0, -uSide, off);
  float rim = 1.0 - smoothstep(0.0, road * 0.5, inside);
  lace = mix(lace, -0.10, rim * rim);
  float value = (lace - web - gone * 0.46 - faint) * 4.0 + grain * 0.14;
  value = min(value, inside / 0.03 + grain * 0.5);
  float alpha = foamCut(value);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(uFoamColor, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
