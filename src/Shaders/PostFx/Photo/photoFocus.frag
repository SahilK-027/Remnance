uniform float uFocus;
uniform float uKeep;
uniform float uRadius; // uv by height
uniform int uSamples;

const float GOLDEN_ANGLE = 2.39996;
const float SOFT_EDGE = 0.09;
const float NEAR_LIMIT = 0.6; // the front blurs less than the back
const float BRIGHTEST = 6.0; // keeps the sun and sparks from filling the whole blur

float distanceAt(vec2 spot) {
  return -getViewZ(readDepth(spot));
}

float blurAt(float span) {
  float away = max(abs(span - uFocus) - uKeep, 0.0) / max(span, 0.01);
  return span < uFocus ? min(away, NEAR_LIMIT) : min(away, 1.0);
}

void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  float ownSpan = -getViewZ(depth);
  float ownBlur = blurAt(ownSpan);
  vec3 sum = inputColor.rgb;
  float total = 1.0;
  for (int i = 0; i < uSamples; i++) {
    float reach = sqrt((float(i) + 0.5) / float(uSamples));
    float turn = float(i) * GOLDEN_ANGLE;
    vec2 spot = uv + vec2(cos(turn) / aspect, sin(turn)) * reach * uRadius;
    vec3 color = min(texture2D(inputBuffer, spot).rgb, vec3(BRIGHTEST));
    float span = distanceAt(spot);
    float blur = blurAt(span);
    if (span > ownSpan) blur = min(blur, ownBlur);
    float share = smoothstep(reach - SOFT_EDGE, reach + SOFT_EDGE, blur);
    sum += mix(sum / total, color, share);
    total += 1.0;
  }
  outputColor = vec4(sum / total, inputColor.a);
}
