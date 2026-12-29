uniform float uSeed;
uniform float uGrainWidth; // line width that sets the grain size, so the grain never slides
uniform float uHead; // extra thickness beside the swimmer
uniform float uTorn; // 1 ragged, 0 smooth edges
uniform float uOpacity;
uniform float uSoftStart; // 1 grows from a hair and fades in, 0 starts at full width

varying vec4 vLine;
varying float vWidth;

#include <common>
#include <fog_pars_fragment>
#include "./foamCommon.glsl"

void main() {
  float age = min(1.0, vLine.z);
  float width = max(vWidth, 0.004);
  float side = vLine.y * width * 2.4;
  float body = foamCoarse(vec2(vLine.x * 0.022 / uGrainWidth + uSeed, uSeed + vLine.y * 0.03));
  float grain = foamFine(vec2(vLine.x * 0.036, side * 0.045) / uGrainWidth + uSeed);
  float gone = smoothstep(0.30, 1.0, age);
  float thick = width * mix(1.0, 0.45, age);
  thick *= mix(smoothstep(0.0, 0.05, age + 0.02), mix(0.12, 1.0, smoothstep(0.0, 0.16, age)), uSoftStart);
  thick *= 1.0 + uHead * (1.0 - smoothstep(0.02, 0.22, age));
  float value = 1.0 - abs(side + (body - 0.5) * width * 1.5) / thick + (grain - 0.5) * uTorn * (1.25 + gone * 0.9);
  value -= gone * 1.15 + (body - 0.35) * gone * 2.6 + (1.0 - vLine.w) * 2.4;
  float alpha = foamCut(value) * uOpacity * mix(1.0, smoothstep(0.005, 0.10, age), uSoftStart);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(uFoamColor, alpha);

  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
