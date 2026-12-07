const float SHADOW_FADE_START = 0.6; // share of the shadow map radius that keeps full shadow
const float SHADOW_FADE_END = 1.0; // shadow gone at the map edge, in a circle so no corners

float shadowEdgeFade(vec2 uv) {
  float radius = length(uv * 2.0 - 1.0);
  return 1.0 - smoothstep(SHADOW_FADE_START, SHADOW_FADE_END, radius);
}
