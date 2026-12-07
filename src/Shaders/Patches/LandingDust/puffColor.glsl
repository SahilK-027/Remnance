#include <color_fragment>
{
  vec2 p = vDustUv - 0.5;
  float t = vDustT;
  float f;
  float band;
  if (vDustKind < 0.5) {
    float spread = 1.0 + 0.3 * t;
    f = puffBlob(p, spread);
    float n = puffNoise(p * 9.0 + vDustSeed * 31.0);
    float erosion = smoothstep(0.35, 1.0, t) * 0.34 + (n - 0.5) * 0.09 * smoothstep(0.2, 1.0, t);
    f -= erosion;
    float lit = puffBlob(p - vec2(-0.045, 0.06), spread) - erosion - 0.035;
    band = lit > 0.0 ? uLitMul : uShadeMul;
  } else {
    float outer = 0.42 - length(p);
    float inner = (0.36 + 0.06 * t) - length(p - vec2(0.09 + 0.12 * t, 0.06));
    f = min(outer, -inner);
    f = min(f, p.y + 0.18 - 0.35 * t);
    band = uLitMul;
  }
  if (f < 0.0) discard;
  diffuseColor.rgb = vDustColor * band;
}
