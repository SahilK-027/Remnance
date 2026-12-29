uniform vec4 uBoat;
uniform vec2 uHull;
uniform float uWidth;
uniform float uRun; // distance travelled
varying vec2 vPoint;
#include <common>
#include <fog_pars_fragment>
#include "./foamCommon.glsl"

float slimDistance(vec2 point, vec2 hull) {
  float bow = dot(hull, hull) / (2.0 * hull.x), middle = bow - hull.x;
  vec2 corner = abs(point);
  return corner.y * middle > hull.y * (corner.x + middle) ? length(corner - vec2(0.0, hull.y)) : length(corner + vec2(middle, 0.0)) - bow;
}

void main() {
  float power = uBoat.w;
  float away = slimDistance(vPoint, uHull);
  float back = (uHull.y - vPoint.y) / (2.0 * uHull.y);
  float side = vPoint.x < 0.0 ? 0.0 : 0.47;
  float flow = vPoint.y + uRun * 0.85;
  float broad = foamCoarse(vec2(flow * 0.16, side)) - 0.5;
  float grain = foamFine(vec2(flow, away * 1.6 + side) * 1.1) - 0.5;
  float at = uWidth * 0.2 + power * (0.015 + 0.17 * smoothstep(0.02, 0.6, back)) + broad * 0.05;
  float thick = uWidth * power * smoothstep(-0.10, 0.12, back) * (1.0 - smoothstep(0.24, 0.62, back)) * (1.0 + broad * 1.3);
  float value = 1.0 - abs(away - at) / max(thick, 1e-3) + grain * 0.9;
  float second = 1.0 - abs(away - at - 0.075 - 0.05 * back) / max(thick * 0.34, 1e-3) + grain * 0.6 - smoothstep(0.1, 0.45, broad + 0.35) * 0.5;
  value = max(value, second);
  if (thick < 0.004 || back < -0.2) discard;
  float alpha = foamCut(value);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(uFoamColor, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
