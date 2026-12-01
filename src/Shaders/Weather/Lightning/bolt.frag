uniform float uTime;
uniform float uStrikeDuration;
uniform float uFadeDuration;

varying vec3 vColor;
varying float vAlpha;
varying float vRatio;
varying float vStrikeOffset;

void main() {
  float strikeProgress = clamp(uTime / uStrikeDuration, 0.0, 1.0);
  float fadeProgress = clamp((uTime - uStrikeDuration) / uFadeDuration, 0.0, 1.0);
  float window = max(1.0 - vStrikeOffset, 0.001);
  float localProgress = clamp((strikeProgress - vStrikeOffset) / window, 0.0, 1.0);
  float reveal = step(vRatio, localProgress);
  float alpha = reveal * (1.0 - fadeProgress * fadeProgress) * vAlpha;
  gl_FragColor = vec4(vColor, alpha);
}
