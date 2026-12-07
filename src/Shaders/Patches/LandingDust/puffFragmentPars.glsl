uniform float uLitMul;
uniform float uShadeMul;
varying vec2 vDustUv;
varying float vDustT;
varying float vDustSeed;
varying float vDustKind;
varying vec3 vDustColor;

float puffHash(float n) {
  return fract(sin(n) * 43758.5453);
}

float puffNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n = i.x + i.y * 57.0;
  return mix(mix(puffHash(n), puffHash(n + 1.0), f.x),
             mix(puffHash(n + 57.0), puffHash(n + 58.0), f.x), f.y);
}

// > 0 inside: a seeded core plus 3 to 6 lobes, max reach stays inside the quad
float puffBlob(vec2 p, float spread) {
  float coreRadius = 0.2 + 0.1 * puffHash(vDustSeed * 3.3);
  vec2 coreOffset = vec2(puffHash(vDustSeed * 5.1) - 0.5, -0.4 - 0.4 * puffHash(vDustSeed * 9.7)) * 0.12;
  float d = coreRadius - length(p - coreOffset);
  float lobes = 3.0 + floor(puffHash(vDustSeed * 2.9) * 3.99);
  float upBias = 0.02 + 0.14 * puffHash(vDustSeed * 4.3);
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi >= lobes) break;
    float a = fi * 6.2831 / lobes + puffHash(vDustSeed * 13.1 + fi) * 1.2;
    float r = 0.08 + 0.11 * puffHash(vDustSeed * 7.7 + fi * 3.1);
    vec2 c = vec2(cos(a), sin(a) * 0.8 + upBias) * (0.14 + 0.08 * puffHash(vDustSeed + fi * 5.3)) * spread;
    d = max(d, r - length(p - c));
  }
  return d;
}
