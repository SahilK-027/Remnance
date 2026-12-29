#include <color_fragment>
{
  vec2 clod = texture2D(uClods, vPuffUv).rg;
  if (clod.r < mix(0.24, 0.98, vPuffAge * vPuffAge)) discard;
  float lit = smoothstep(0.3, 0.42, clod.g) * 0.5 + smoothstep(0.56, 0.7, clod.g) * 0.5;
  diffuseColor.rgb = vPuffTint.rgb * mix(0.5, 1.18, lit);
}
