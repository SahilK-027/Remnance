#define MAX_RINGS 3
#define ARM_NOW 3
#define RING_RATE 0.33
#define SPAN_OPEN 1e8
#define ARM_THICKNESS 0.045

uniform float uFoamTime;

varying vec2 vPoint;
varying float vStrength;
varying vec4 vHull;
varying vec3 vRings;
varying vec2 vSpan;
varying mat4 vArms;

#include <common>
#include <fog_pars_fragment>
#include "./foamCommon.glsl"

float slimDistance(vec2 point, vec2 hull) {
  float bow = dot(hull, hull) / (2.0 * hull.x);
  float middle = bow - hull.x;
  vec2 corner = abs(point);
  return corner.y * middle > hull.y * (corner.x + middle)
    ? length(corner - vec2(0.0, hull.y))
    : length(corner + vec2(middle, 0.0)) - bow;
}

float ovalDistance(vec2 point, vec2 hull) {
  float share = length(point / hull);
  return share * (share - 1.0) / max(length(point / (hull * hull)), 1e-4);
}

float slimRing(vec2 point, vec2 hull, float away) {
  return slimDistance(point, hull + away * vec2(0.1, 0.55)) - away * 0.6;
}

float joinRound(float first, float second, float blend) {
  float mixed = max(blend - abs(first - second), 0.0) / blend;
  return min(first, second) - mixed * mixed * blend * 0.25;
}

float animalDistance(vec2 point, vec2 hull, float waist, float spread) {
  float blend = 0.08 + spread * 0.6;
  vec2 side = vec2(abs(point.x), length(vec2(point.y, spread * 0.6)));
  float past = side.y - (hull.y - hull.x);
  float ends = length(vec2(side.x, past)) - hull.x;
  float middle = length(vec2(side.x, max(past, 0.0))) - waist;
  return joinRound(ends, middle, blend);
}

float boneDistance(vec2 point, vec2 from, vec2 to) {
  vec2 bone = to - from;
  float along = clamp(dot(point - from, bone) / max(dot(bone, bone), 1e-5), 0.0, 1.0);
  return length(point - from - bone * along);
}

float swimmerDistance(vec2 point, vec2 hull, vec4 arm, float blend) {
  float body = ovalDistance(point, hull);
  if (arm.z < 0.001) return body;
  vec2 side = vec2(abs(point.x), point.y);
  float limb = min(boneDistance(side, hull * vec2(0.6, 0.2), arm.xy), boneDistance(side, arm.xy, arm.zw)) - ARM_THICKNESS;
  return joinRound(body, limb, blend);
}

float bodyDistance(vec2 point, vec2 hull, vec4 arm, float spread) {
  return vRings.z > 0.0
    ? animalDistance(point, hull, vRings.z, spread)
    : swimmerDistance(point, hull, arm, 0.18 + spread * 0.6);
}

void main() {
  vec2 hull = vHull.xy;
  float width = vHull.z;
  float seed = vRings.y;
  bool isSlim = hull.y > hull.x * 2.6 && vRings.z <= 0.0;
  float away = isSlim ? slimDistance(vPoint, hull) : bodyDistance(vPoint, hull, vArms[ARM_NOW], 0.0);
  vec2 direction = normalize(vPoint / (isSlim ? hull + 0.35 : hull) + 1e-5);
  float around = foamCoarse(direction * 0.3 + vec2(0.035, -0.02) * uFoamTime + seed);
  float grain = foamFine(vPoint * (0.07 / width) + uFoamTime * 0.03);
  float value = 1.0 - abs(away - width * 0.15) / (width * (0.62 + around * 0.8)) + (grain - 0.5) * 0.5;
  value = min(value, 1.0) - (1.0 - vStrength) * 2.0;
  float hugging = vSpan.y > SPAN_OPEN ? smoothstep(0.02, 0.4, vStrength) : 0.0;
  float cover = foamCut(value) * hugging;
  float pixel = max(fwidth(away), 1e-4);
  for (int i = 0; i < MAX_RINGS; i++) {
    if (float(i) >= vRings.x - 0.5) break;
    float turn = uFoamTime * RING_RATE + float(i) / vRings.x + seed;
    float spread = fract(turn);
    float born = uFoamTime - spread / RING_RATE;
    if (born < vSpan.x || born > vSpan.y) continue;
    float torn = foamCoarse(direction * 0.34 + float(i) * 0.37 + floor(turn) * 0.61);
    float at = width + spread * (vHull.w - width * 2.5) + (torn - 0.5) * width;
    float thick = width * 0.34 * (1.0 - spread) * smoothstep(0.0, 0.12, spread);
    float off = isSlim ? slimRing(vPoint, hull, at) : bodyDistance(vPoint, hull, vArms[i], at) - at;
    float drawn = max(thick, pixel * 0.5);
    float ring = 1.0 - abs(off) / drawn - (torn - 0.42) * 4.5 - spread * 0.5;
    cover = max(cover, foamCut(ring) * smoothstep(0.0, 1.0, thick / drawn));
  }
  float alpha = cover;
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(uFoamColor, alpha);

  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
