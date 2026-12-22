uniform int uKind; // matches PHOTO.filters
uniform float uStrength;
uniform float uFocus;
uniform float uView; // picture height at a distance of 1
uniform float uLines; // detail is measured in picture lines, so every photo size looks alike
uniform int uGlowSamples;
uniform float uBrightness;
uniform float uContrast;
uniform float uWarmth;
uniform float uSaturation;
uniform float uVignette;
uniform float uGrain;
uniform int uParticle; // matches PHOTO.effects
uniform float uAmount;
uniform float uSize;
uniform float uSeed;
uniform int uFrame; // matches PHOTO.frames

#include "./common.glsl"
#include "./filters.glsl"
#include "./particles.glsl"
#include "./frames.glsl"

vec3 graded(vec3 color, vec2 uv, vec2 sheet) {
  color = pow(max(color, 0.0), vec3(exp2(-uBrightness)));
  color = (color - 0.5) * (1.0 + uContrast * 0.7) + 0.5;
  color *= 1.0 + uWarmth * vec3(0.2, 0.02, -0.24);
  color = saturated(max(color, 0.0), 1.0 + uSaturation);
  color += speckle(sheet) * uGrain * 0.25;
  return clamp(color * corners(uv, uVignette), 0.0, 1.0);
}

void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  vec2 sheet = uv * vec2(aspect, 1.0);
  vec3 plain = toDisplay(inputColor.rgb);
  Page page = Page(plain, uv, sheet, vec2(1.0 / aspect, 1.0) / uLines, -getViewZ(depth));
  vec3 color = plain;
  if (uKind > 0) color = clamp(mix(plain, filtered(page), uStrength), 0.0, 1.0);
  color = graded(color, uv, sheet);
  if (uParticle > 0) color = withParticles(color, sheet, page.span);
  if (uFrame > 0) color = framed(color, uv, sheet);
  outputColor = vec4(toLinear(color), inputColor.a);
}
