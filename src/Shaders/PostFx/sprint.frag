uniform float uStrength;
uniform float uAspect;
uniform float uBlurRadius;
uniform float uFogSoftness;
uniform float uRadiusInnerRest;
uniform float uRadiusInnerSprint;
uniform float uRadiusOuterRest;
uniform float uRadiusOuterSprint;

const int BLUR_SAMPLES = 6;
const float OFFSETS[BLUR_SAMPLES] = float[BLUR_SAMPLES](-0.5, -0.3, -0.1, 0.1, 0.3, 0.5);
const float WEIGHTS[BLUR_SAMPLES] = float[BLUR_SAMPLES](0.04379, 0.1575, 0.2987, 0.2987, 0.1575, 0.04379);

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec2 centred = (uv - 0.5) * vec2(uAspect, 1.0);
  float distanceFromCentre = length(centred);
  vec2 direction = normalize(centred + vec2(0.0001));

  float innerRadius = mix(uRadiusInnerRest, uRadiusInnerSprint, uStrength);
  float outerRadius = mix(uRadiusOuterRest, uRadiusOuterSprint, uStrength);
  float edgeMask = smoothstep(innerRadius, outerRadius, distanceFromCentre);

  if (uStrength < 0.01 || edgeMask < 0.001) {
    outputColor = inputColor;
    return;
  }

  float blurAmount = edgeMask * uStrength * uBlurRadius;
  vec4 blurred = vec4(0.0);
  for (int i = 0; i < BLUR_SAMPLES; i++) {
    blurred += texture2D(inputBuffer, uv + direction * OFFSETS[i] * blurAmount) * WEIGHTS[i];
  }

  float spread = uFogSoftness * edgeMask;
  vec4 smeared =
    texture2D(inputBuffer, uv - direction * spread) * 0.25 +
    inputColor * 0.5 +
    texture2D(inputBuffer, uv + direction * spread) * 0.25;
  vec4 soft = mix(smeared, blurred, smoothstep(0.0, 0.25, uStrength));

  vec4 sharp = texture2D(inputBuffer, uv);
  outputColor = inputColor + (mix(soft, blurred, edgeMask * uStrength) - sharp);
}
