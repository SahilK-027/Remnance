#include <color_fragment>
{
  vec2 clod = texture2D(uClods, vPuffUv).rg;
  float cover = smoothstep(0.08 + vPuffAge * 0.5, 0.75 + vPuffAge * 0.35, clod.r);
  float fade = (1.0 - vPuffAge) * smoothstep(0.0, 0.12, vPuffAge);
  diffuseColor = vec4(vPuffTint.rgb * (0.85 + 0.3 * clod.g), vPuffTint.a * cover * fade);
}
