#include <common>
#include <fog_pars_fragment>
#include <lights_pars_begin>

uniform sampler2D uLeafMask;
uniform vec3 uLightDirection;

#ifdef CROWN_LEAVES
  varying vec3 vShadowColor;
  varying vec3 vMidColor;
  varying vec3 vHighlightColor;
  #define SHADOW_COLOR vShadowColor
  #define MID_COLOR vMidColor
  #define HIGHLIGHT_COLOR vHighlightColor
#else
  uniform vec3 uShadowColor;
  uniform vec3 uMidColor;
  uniform vec3 uHighlightColor;
  #define SHADOW_COLOR uShadowColor
  #define MID_COLOR uMidColor
  #define HIGHLIGHT_COLOR uHighlightColor
#endif

varying vec2 vUv;
varying vec3 vLeafNormal;
varying float vBrightness;
varying vec2 vBurnt; // how burnt, and how dark its brown is

#include ../Chunks/scorch.glsl;

vec3 colorRamp(float light) {
  return light < 0.5
    ? mix(SHADOW_COLOR, MID_COLOR, light * 2.0)
    : mix(MID_COLOR, HIGHLIGHT_COLOR, (light - 0.5) * 2.0);
}

void main() {
  if (smoothstep(0.4, 0.6, texture2D(uLeafMask, vUv).a) < 0.01) discard;

  float light = abs(dot(normalize(vLeafNormal), normalize(uLightDirection)));
  vec3 color = colorRamp(light);
  color = mix(color, scorchColor(light, vBurnt.y), vBurnt.x) * vBrightness;

  vec3 irradiance = ambientLightColor;
  #if NUM_DIR_LIGHTS > 0
    for (int i = 0; i < NUM_DIR_LIGHTS; i++) irradiance += directionalLights[i].color;
  #endif
  float luminance = dot(irradiance, vec3(0.2126, 0.7152, 0.0722));
  float intensity = mix(0.05, 1.0, smoothstep(0.25, 2.5, luminance));
  color *= normalize(irradiance + vec3(0.001)) * intensity * 0.75;

  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
