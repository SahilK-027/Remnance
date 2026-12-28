varying vec3 vTerrainWorldPosition;
varying vec3 vTerrainWorldNormal;

uniform float uAlbedoProbe; // 1 while the landing dust probe reads the unlit ground: rgb albedo, alpha 1 + grass
uniform vec3 uPaintColor1;
uniform vec3 uPaintColor2;
uniform float uMeadowTint;
uniform float uSeasonTint;
uniform float uDriftRusset;
uniform float uDriftStrength;
uniform float uGrassNoiseThreshold;
uniform float uGrassNoiseSoftness;
uniform sampler2D uDisplacementMap;
uniform sampler2D uGrassDistributionMap; // r g presence noise, b meadow, a drift
uniform sampler2D uBakedHeightMap;
uniform float uTerrainSize;
uniform float uRockSlopeStart;
uniform float uRockSlopeEnd;
uniform float uRockBreakup;
uniform float uRockNoiseUvScale;
uniform float uIslandRadius;
uniform float uBeachRingWidth;
uniform float uBeachSandHeight;
uniform float uBeachGrassCut;
uniform float uWaterLevel;

uniform vec3 uDirtColor1;
uniform vec3 uDirtColor2;
uniform float uDirtStrength;
uniform vec3 uStoneColor;
uniform vec4 uDirtParams; // stone cell m, stone share, damp amount, worn rim darken
uniform vec4 uDirtScales; // blotch 1/m, mid 1/m, grain 1/m, grain amount
uniform vec2 uStoneCluster; // cluster noise 1/m, threshold
uniform vec3 uRockColor1;
uniform vec3 uRockColor2;
uniform float uShoreRockCut; // m above water where rock may start
uniform sampler2D uCliffColorMap;
uniform sampler2D uCliffNormalMap;
uniform sampler2D uCliffAoMap;
uniform float uCliffTiling;
uniform float uCliffColorStrength;
uniform float uCliffNormalStrength;
uniform float uCliffAoStrength;
uniform vec3 uSandColor1;
uniform vec3 uSandColor2;
uniform sampler2D uSandColorMap;
uniform sampler2D uSandNormalMap;
uniform sampler2D uSandAoMap;
uniform float uSandTiling;
uniform float uSandColorStrength;
uniform float uSandNormalStrength;
uniform float uSandAoStrength;
uniform float uSandDepthFade; // m below water where sand grain is gone
uniform sampler2D uShoreDistanceMap; // land metres to the waterline over uShoreDistanceRange
uniform float uShoreDistanceRange; // m at texel value 1
uniform vec3 uUnderwaterShallow;
uniform vec3 uUnderwaterDeep;
uniform float uUnderwaterDepthRange;
uniform float uWaterlineBlend; // m either side of the waterline
uniform float uBedTime;
uniform vec4 uBedStone; // strength, cell m, fade start depth, fade end depth
uniform float uBedRefract;
uniform float uBedStoneDensity;
uniform float uRainIntensity;
uniform float uWetnessScale;
uniform float uWetnessThreshold;
uniform float uWetnessDarken;
uniform float uWetnessSpecular;
uniform float uWetnessShininess;
uniform float uWetnessSaturation;
uniform float uWetnessRimPower;

vec3 gCliffNormal = vec3(0.0, 1.0, 0.0);
float gCliffAmount = 0.0;
float gRockBlend = 0.0;
vec3 gSandNormal = vec3(0.0, 1.0, 0.0);
float gSandAmount = 0.0;
float gSandPaint = 0.0;

#include "../../Chunks/burnMap.glsl"
#include "../../Chunks/groundTint.glsl"
#include "../../Chunks/groundSlope.glsl"
#include "../../Chunks/seaWaves.glsl"
#include "../../Chunks/beachSand.glsl"
#ifdef TERRAIN_MESH_SLOPE
#include "../../Chunks/creepingMoss.glsl"
#endif

float dirtHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

vec3 triplanarBlend(vec3 n) {
  vec3 weights = pow(abs(n), vec3(4.0));
  return weights / max(weights.x + weights.y + weights.z, 1e-4);
}

vec3 triplanarSample(sampler2D map, vec3 position, vec3 blend, float scale) {
  return texture2D(map, position.zy * scale).rgb * blend.x
       + texture2D(map, position.xz * scale).rgb * blend.y
       + texture2D(map, position.xy * scale).rgb * blend.z;
}

vec3 triplanarNormal(sampler2D map, vec3 position, vec3 n, vec3 blend, float scale, float strength) {
  vec3 nx = texture2D(map, position.zy * scale).xyz * 2.0 - 1.0;
  vec3 ny = texture2D(map, position.xz * scale).xyz * 2.0 - 1.0;
  vec3 nz = texture2D(map, position.xy * scale).xyz * 2.0 - 1.0;
  nx.xy *= strength;
  ny.xy *= strength;
  nz.xy *= strength;
  nx = vec3(nx.xy + n.zy, abs(nx.z) * n.x);
  ny = vec3(ny.xy + n.xz, abs(ny.z) * n.y);
  nz = vec3(nz.xy + n.xy, abs(nz.z) * n.z);
  return normalize(nx.zyx * blend.x + ny.xzy * blend.y + nz.xyz * blend.z);
}

vec3 paintDirt(vec2 position, float bare) {
  float big = texture2D(uDisplacementMap, position * uDirtScales.x + vec2(0.13, 0.71)).r;
  float mid = texture2D(uDisplacementMap, position * uDirtScales.y + vec2(0.57, 0.29)).g;
  float fine = texture2D(uDisplacementMap, position * uDirtScales.z).b;
  float dry = smoothstep(0.32, 0.62, big * 0.65 + mid * 0.35);
  vec3 color = mix(uDirtColor1, uDirtColor2, mix(1.0, dry, uDirtParams.z));
  color *= 1.0 - uDirtScales.w * 0.5 + uDirtScales.w * fine;

  float cell = uDirtParams.x;
  vec2 cellId = floor(position / cell);
  float hash0 = dirtHash(cellId);
  float cluster = texture2D(uDisplacementMap, position * uStoneCluster.x + vec2(0.61, 0.33)).b;
  float inCluster = smoothstep(uStoneCluster.y, uStoneCluster.y + 0.04, cluster);
  if (hash0 < uDirtParams.y * inCluster * smoothstep(0.55, 0.95, bare)) {
    float hash1 = dirtHash(cellId + 17.3);
    float hash2 = dirtHash(cellId + 41.9);
    float hash3 = dirtHash(cellId + 73.1);
    float size = cell * mix(0.09, 0.2, hash1 * hash1) * (hash3 > 0.85 ? 1.5 : 1.0);
    vec2 extent = size * vec2(1.0, 0.6 + 0.35 * hash2);
    vec2 center = (cellId + 0.5) * cell + (vec2(hash1, hash2) - 0.5) * (cell - 3.2 * extent.x);
    float angle = hash0 * 31.4159;
    vec2 q = position - center;
    q = vec2(q.x * cos(angle) - q.y * sin(angle), q.x * sin(angle) + q.y * cos(angle));
    float around = atan(q.y, q.x);
    float wobble = 1.0
      + 0.16 * sin(around * 3.0 + hash1 * 6.283)
      + 0.08 * sin(around * 5.0 + hash2 * 6.283)
      + (texture2D(uDisplacementMap, position * 3.1).r - 0.5) * 0.22;
    float edge = length(q / extent) / wobble;
    float aa = max(fwidth(edge), 1e-3);
    vec2 lightDir = normalize(vec2(-0.6, 0.8));
    float dropShadow = length((q + lightDir * size * 0.35) / extent) / wobble;
    color *= 1.0 - 0.3 * (1.0 - smoothstep(0.95, 1.35, dropShadow));
    vec2 peak = vec2(hash2 - 0.5, hash1 - 0.5) * extent * 0.5;
    float facetAngle = atan(q.y - peak.y, q.x - peak.x);
    float facet = floor((facetAngle + 3.14159) / 6.28318 * 5.0 + hash3 * 5.0);
    float facetTurn = (facet + 0.5) * 1.2566 - hash3 * 6.283;
    float lit = dot(vec2(cos(facetTurn), sin(facetTurn)), lightDir) * smoothstep(0.15, 0.6, edge);
    vec3 stone = uStoneColor * (0.85 + 0.25 * hash1) * (1.0 + 0.22 * lit);
    stone = mix(stone, color * 1.1, smoothstep(0.8, 1.0, edge) * 0.35);
    color = mix(color, stone, 1.0 - smoothstep(1.0 - aa, 1.0 + aa, edge));
  }
  return color;
}

vec2 bedStone(vec2 position, float cell, float seed, float density) {
  vec2 cellId = floor(position / cell);
  float hash0 = dirtHash(cellId + seed);
  if (hash0 > density) return vec2(0.0);
  float hash1 = dirtHash(cellId + seed + 17.3);
  float hash2 = dirtHash(cellId + seed + 41.9);
  float size = cell * mix(0.2, 0.36, hash1);
  vec2 extent = size * vec2(1.0, 0.62 + 0.33 * hash2);
  vec2 center = (cellId + 0.5) * cell + (vec2(hash1, hash2) - 0.5) * (cell - 2.4 * size);
  float angle = hash0 * 31.4159;
  vec2 q = position - center;
  q = vec2(q.x * cos(angle) - q.y * sin(angle), q.x * sin(angle) + q.y * cos(angle));
  float around = atan(q.y, q.x);
  float wobble = 1.0 + 0.13 * sin(around * 3.0 + hash1 * 6.283) + 0.07 * sin(around * 5.0 + hash2 * 6.283);
  float edge = length(q / extent) / wobble;
  float aa = max(fwidth(edge), 1e-3);
  float coverage = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, edge);
  float dome = 1.0 - smoothstep(0.0, 1.0, length((q + vec2(-0.2, 0.25) * size) / extent));
  float shade = 0.55 + 0.3 * hash1 + 0.45 * dome - 0.3 * smoothstep(0.75, 1.0, edge);
  coverage *= 1.0 - smoothstep(0.25, 0.6, aa);
  return vec2(coverage, shade);
}

vec3 rgbToHsv(vec3 c) {
  vec4 k = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
  vec4 p = mix(vec4(c.bg, k.wz), vec4(c.gb, k.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y);
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + 1.0e-10)), d / (q.x + 1.0e-10), q.x);
}

vec3 hsvToRgb(vec3 c) {
  vec4 k = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
  vec3 p = abs(fract(c.xxx + k.xyz) * 6.0 - k.www);
  return c.z * mix(k.xxx, clamp(p - k.xxx, 0.0, 1.0), c.y);
}
