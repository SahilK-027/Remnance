#include <color_fragment>
{
  float t = uProgress;
  float u = vDustUv.x;
  float v = vDustUv.y;
  float s = uSeed * 6.2831;
  float cell = u * uLumps;
  float cellIndex = floor(cell);
  float top = 0.0;
  for (int k = -1; k <= 1; k++) {
    float id = mod(cellIndex + float(k), uLumps);
    float h = 0.35 + 0.65 * crownHash(id * 7.31 + uSeed * 91.7);
    float w = 0.6 + 0.6 * crownHash(id * 3.17 + uSeed * 13.3);
    float dx = (cell - (cellIndex + float(k) + 0.5)) / w;
    top = max(top, h * sqrt(max(0.0, 1.0 - dx * dx)));
  }
  float m = 0.5 + 0.3 * sin(u * 6.2831 * 3.0 + s) + 0.2 * sin(u * 6.2831 * 7.0 - s * 1.3);
  float gap = clamp((m - t * 0.85) / 0.3, 0.0, 1.0);
  top *= gap * (1.0 - 0.55 * t);
  top += (crownNoise(vec2(cell * 2.0, v * 3.0 + s), uLumps * 2.0) - 0.5) * 0.22 * top;
  float base = top * smoothstep(0.45, 1.0, t) * (0.5 + 0.4 * crownNoise(vec2(cell, s), uLumps));
  if (v > top || v < base || top < 0.02) discard;
  float clump = crownNoise(vec2(cell, v * 4.0 - t * 2.0 + s), uLumps) * 0.7
              + crownNoise(vec2(cell * 3.0, v * 9.0 + s), uLumps * 3.0) * 0.3;
  if (clump < t * 0.7 - 0.08) discard;
  diffuseColor.rgb = uDustColor * (v > top * 0.45 ? uLitMul : uShadeMul);
}
