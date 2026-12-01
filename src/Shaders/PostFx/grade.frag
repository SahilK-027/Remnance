uniform vec3 uShadowTint;
uniform vec3 uHighlightTint;
uniform float uSplit;
uniform float uSaturation;
uniform float uContrast;
uniform float uVignette;

const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
const float CONTRAST_PIVOT = 0.4;

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 color = inputColor.rgb;
  float luminance = dot(color, LUMA);

  float shadowShare = 1.0 - smoothstep(0.0, 0.35, luminance);
  float highlightShare = smoothstep(0.3, 0.9, luminance);
  color *= mix(vec3(1.0), uShadowTint, shadowShare * uSplit);
  color *= mix(vec3(1.0), uHighlightTint, highlightShare * uSplit);

  color = mix(vec3(dot(color, LUMA)), color, uSaturation);
  color = max((color - CONTRAST_PIVOT) * uContrast + CONTRAST_PIVOT, 0.0);

  float corner = length(uv - 0.5) * 1.4142;
  color *= 1.0 - uVignette * smoothstep(0.45, 1.0, corner);

  outputColor = vec4(color, inputColor.a);
}
