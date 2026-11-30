uniform vec3 uColor; // air tint, never white
uniform float uOpacity;
uniform float uAirScale; // night and weather damping
uniform float uTime;
uniform float uPhase;
uniform float uEnvMix; // share left to the scene behind

varying float vAlpha;
varying float vSide;
varying float vRatio;

#include <common>
#include <fog_pars_fragment>

void main() {
  float edge = abs(vSide);
  float soft = 1.0 - smoothstep(0.35, 1.0, edge);
  float core = exp(-edge * edge * 6.0);
  float flow = 0.6 + 0.4 * sin(vRatio * 90.0 - uTime * 6.0 + vSide * 2.5 + uPhase);
  float alpha = vAlpha * (soft * 0.7 + core * 0.3) * flow * uOpacity * uAirScale;
  gl_FragColor = vec4(uColor, 1.0);

  #include <fog_fragment>
  #include <tonemapping_fragment>
  #include <colorspace_fragment>

  vec3 light = gl_FragColor.rgb;
  light = vec3(light.r >= 0.0 ? light.r : 0.0, light.g >= 0.0 ? light.g : 0.0, light.b >= 0.0 ? light.b : 0.0);
  gl_FragColor.rgb = light * max(alpha, 0.0) * (1.0 - uEnvMix);
  gl_FragColor.a = 0.0;
}
