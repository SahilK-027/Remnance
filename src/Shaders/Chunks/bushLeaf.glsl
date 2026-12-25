#include "./burnMap.glsl"
uniform sampler2D uLeaves;
uniform float uGrowTime;

struct BushLeaf {
  vec3 center;
  float size;
  vec3 normal;
  float palette;
};

BushLeaf readLeaf(float leafIndex) {
  int index = int(leafIndex);
  ivec2 texel = ivec2((index % LEAVES_PER_ROW) * 2, index / LEAVES_PER_ROW);
  vec4 placement = texelFetch(uLeaves, texel, 0);
  BushLeaf leaf;
  leaf.center = placement.xyz;
  leaf.size = placement.w;
  vec4 facing = texelFetch(uLeaves, texel + ivec2(1, 0), 0);
  leaf.normal = facing.xyz;
  leaf.palette = facing.w;
  return leaf;
}

float leafGrowth(float spawnT) {
  float grow = clamp((uGrowTime - spawnT) / 0.6, 0.0, 1.0);
  return 1.0 - (1.0 - grow) * (1.0 - grow) * (1.0 - grow);
}

#ifdef CROWN_LEAVES
float leafFade(float fadeOutT) {
  if (fadeOutT < -999.0) return 1.0;
  float fade = clamp((uGrowTime - fadeOutT) / 0.6, 0.0, 1.0);
  return 1.0 - fade * fade * (3.0 - 2.0 * fade);
}
#endif

float leafBurnt(vec3 center) {
  #ifdef CROWN_LEAVES
    return burnAt(center.xz).a;
  #else
    return burnAt(center.xz).g;
  #endif
}

const float LEAVES_LOST = 0.25; // share of its leaves a burnt plant drops

float leafRandom(vec3 center) {
  return fract(sin(dot(center, vec3(12.9898, 39.346, 78.233))) * 43758.5453);
}

float leafLeft(vec3 center, float burnt) {
  float random = leafRandom(center);
  if (random > LEAVES_LOST) return 1.0 - 0.14 * burnt;
  return 1.0 - smoothstep(random * 2.0 + 0.1, random * 2.0 + 0.4, burnt);
}
