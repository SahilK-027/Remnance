#include <color_fragment>
{
  vec2 uv = (vDustUv - 0.5) * 2.0;
  float r = length(uv);
  float angle = atan(uv.y, uv.x);
  float t = uProgress;
  float s = uSeed * 6.2831;
  float grow = 1.0 - pow(1.0 - t, 3.0);
  float wobble = 0.10 * sin(angle * 2.0 + s)
               + 0.07 * sin(angle * 3.0 - s * 1.7)
               + 0.04 * sin(angle * 5.0 + s * 2.3)
               + 0.025 * sin(angle * 9.0 + s * 3.1);
  float outer = mix(0.27, 0.8, grow) * (1.0 + wobble * (0.35 + 0.65 * grow));
  float rag = (dustNoise(uv * 13.0 + s * 3.0) - 0.5) * 0.07;
  float m = 0.5 + 0.3 * sin(angle * 5.0 + s * 1.7) + 0.2 * sin(angle * 11.0 - s);
  float gap = clamp((m - t * 0.75) / 0.35, 0.0, 1.0);
  float thick = mix(0.18, 0.04, t) * gap * (0.6 + 0.8 * dustNoise(uv * 1.8 + s * 7.0));
  float inner = outer - thick;
  float f = min(outer + rag - r, r - inner - rag * 0.6);
  if (f < 0.0 || thick < 0.004) discard;
  float clump = dustNoise(uv * 6.0 + s * 5.0) * 0.7 + dustNoise(uv * 15.0 - s) * 0.3;
  if (clump < t * 0.75 - 0.05) discard;
  float k = (r - inner) / max(thick, 1e-3);
  diffuseColor.rgb = uDustColor * (k > 0.4 ? uLitMul : uShadeMul);
}
