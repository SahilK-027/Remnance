uniform float uFoamTravel; // how soon a spreading ring slows down

varying vec2 vPoint;
varying vec4 vForm;
varying vec4 vLife;

#include <common>
#include <fog_pars_fragment>
#include "./foamCommon.glsl"

float strokeRing(float radius, vec2 direction, float around, float grain) {
  float age = vLife.x;
  float width = vForm.z;
  float isArc = step(vForm.w, 3.1);
  float travelled = vForm.y * uFoamTravel * (1.0 - exp(-age * vLife.w / uFoamTravel));
  float edge = vForm.x + travelled + (around - 0.5) * width * 2.2;
  float thick = width * smoothstep(0.0, 0.10, age) * mix(1.0, 0.8, age) * (0.72 + around * 0.6);
  float gone = smoothstep(mix(-0.25, 0.25, isArc), 1.0, age);
  float value = 1.0 - abs(radius - edge) / max(thick, 1e-4) + (grain - 0.5) * (0.9 + gone);
  value -= gone * 1.35 + (around - 0.35) * gone * mix(4.2, 2.4, isArc);
  float behind = acos(clamp(-direction.y, -1.0, 1.0));
  return value - 3.0 * smoothstep(vForm.w * 0.72, vForm.w, behind + (around - 0.5) * 0.7) * isArc;
}

float splashFoam(float radius, float around, float grain) {
  float age = vLife.x;
  float seed = vLife.z;
  float width = vForm.z;
  float reach = 1.0 - pow(1.0 - min(age * 1.35, 1.0), 3.0);
  float edge = vForm.x * (0.22 + 0.78 * reach) + (around - 0.5) * width * 2.0;
  float share = radius / edge;
  float tear = smoothstep(0.42, 1.0, age);
  float ring = 1.0 - abs(radius - edge) / (width * mix(1.15, 0.55, age)) + (grain - 0.5) * (0.9 + tear);
  ring -= tear * 0.9 + (around - 0.4) * tear * 3.0;
  vec2 shifted = vPoint + (vec2(fract(seed * 13.7), fract(seed * 5.3)) - 0.5) * vForm.x * 0.16;
  float innerRadius = length(shifted);
  float innerAround = foamCoarse(shifted / max(innerRadius, 1e-4) * 0.3 + seed * 2.7 + 0.4);
  float innerEdge = edge * mix(0.40, 0.66, reach) + (innerAround - 0.5) * width * 2.0;
  float inner = 1.0 - abs(innerRadius - innerEdge) / (width * 0.8) + (grain - 0.5);
  inner -= smoothstep(0.32, 0.85, age) * 1.4 + (innerAround - 0.35) * tear * 3.0;
  inner -= 2.0 * (1.0 - smoothstep(0.06, 0.18, age));
  float fill = smoothstep(0.05, 0.24, age) * (1.0 - smoothstep(0.34, 0.72, age));
  float mottle = mix(foamCoarse(vPoint * (0.030 / width) + seed), grain, 0.4);
  float foam = mottle - 1.0 + fill * 0.60 - (1.0 - share) * smoothstep(0.22, 0.6, age) * 0.7;
  foam -= 3.0 * smoothstep(0.92, 1.08, share);
  return max(max(ring, inner), foam * 2.0);
}

float churnedFoam(float radius, float grain) {
  float age = vLife.x;
  float seed = vLife.z;
  float width = vForm.z;
  float edge = vForm.x * mix(0.6, 1.2, 1.0 - pow(1.0 - age, 2.0));
  float share = (radius + (foamCoarse(vPoint * (0.03 / width) + seed * 1.7) - 0.5) * vForm.x * 0.9) / edge;
  float lace = 1.0 - abs(foamCoarse(vPoint * (0.028 / width) + seed) - 0.5) * 3.4;
  float value = mix(lace, grain, 0.45) + 0.30 * (1.0 - share * share) - 0.34;
  return 2.0 * (value - 0.80 * smoothstep(0.0, 1.0, age) - 2.5 * smoothstep(0.75, 1.15, share));
}

void main() {
  float radius = length(vPoint);
  vec2 direction = vPoint / max(radius, 1e-4);
  float around = foamCoarse(direction * 0.33 + vLife.z * 7.3 + vLife.x * 0.05);
  float grain = foamFine(vPoint * (0.062 / vForm.z) + vLife.z * 3.1);
  float value;
  if (vLife.y < 0.5) value = strokeRing(radius, direction, around, grain);
  else if (vLife.y < 1.5) value = splashFoam(radius, around, grain);
  else value = churnedFoam(radius, grain);
  float alpha = foamCut(value);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(uFoamColor, alpha);

  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
