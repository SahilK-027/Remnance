uniform vec3 uPlayerPosition;
uniform vec2 uGrassCenter;
uniform float uGrassDistance;
uniform float uGrassFadeRadius;
uniform vec3 uGrassColorDark;
uniform vec3 uGrassColorLight;
uniform vec3 uPaintColor1;
uniform vec3 uPaintColor2;
uniform float uMeadowTint;
uniform float uSeasonDry;
uniform float uSeasonTint;
uniform float uDriftRusset;
uniform float uDriftStrength;
uniform float uTerrainSize;
uniform sampler2D uTerrainNormalMap;
uniform float uNormalStrength;
uniform float uTerrainNormalScale;
uniform vec2 uWindDirection;
uniform float uWindPhase;
uniform vec2 uWindScroll;
uniform float uWindAmplitude;
uniform float uWindWaveTiling;
uniform float uWindWaveStrength;
uniform float uWindBaseTiling;
uniform float uWindBaseStrength;
uniform vec2 uPlayerVelocity;
uniform float uPlayerRadius;
uniform float uPlayerBendStrength;
uniform float uWaterLevel;
uniform float uBeachLevel;
uniform float uBeachRingWidth;
uniform float uBeachSandHeight;
uniform float uBeachGrassCut;
uniform sampler2D uDisplacementMap;
uniform float uRockSlopeStart;
uniform float uRockSlopeEnd;
uniform float uRockBreakup;
uniform float uRockNoiseUvScale;
uniform float uIslandRadius;
uniform float uGrassNoiseThreshold;
uniform float uGrassNoiseSoftness;
uniform float uGrassHeight;
uniform vec2 uMeadowHeight;
uniform vec2 uMeadowWidth;
uniform vec2 uMeadowDensity;
uniform float uMeadowLean;
uniform sampler2D uForestCover;
uniform float uForestShade;
uniform vec3 uMeadowAlt;
uniform float uMeadowSlopeShort;
uniform float uMeadowWet;
uniform vec2 uMeadowClump;
uniform float uMeadowEdgeShort;
uniform float uMeadowOpen;
uniform float uTuftFan;
uniform vec2 uMeadowLow;
uniform float uSeasonHeight;
uniform float uSeasonDensity;
uniform float uBladeHalfW;
uniform vec4 uMeadowTuft; // x tuft scale, y tuft amount, z patch scale, w patch amount
uniform vec4 uShrines[3]; // xy world xz, z falloff radius, w active
uniform vec4 uSprings[4]; // same layout, the 4 spring pads nearest Inyo
uniform float uShrineMinHeight;
uniform sampler2D uGrassDistributionMap;
uniform sampler2D uBakedHeightMap;
uniform float uBakedHeightSize; // texels per side, one per mesh vertex

#ifdef USE_SNOW
uniform float uSnowGrass;
uniform sampler2D uPerlinNoise;
uniform vec2 uSnowMask;

float snowCoverage(vec2 worldXZ) {
  float noise = texture2D(uPerlinNoise, worldXZ * uSnowMask.x).r * 0.6
              + texture2D(uPerlinNoise, worldXZ * uSnowMask.x * 3.7 + vec2(0.31, 0.67)).g * 0.4;
  return smoothstep(uSnowMask.y - 0.1, uSnowMask.y + 0.12, noise);
}
#endif

#include "../Chunks/groundTint.glsl"
#include "../Chunks/groundSlope.glsl"

float bakedMeshHeight(vec2 uv) {
  float size = uBakedHeightSize;
  float segments = size - 1.0;
  vec2 grid = clamp(uv, 0.0, 1.0) * segments;
  vec2 cell = clamp(floor(grid), 0.0, segments - 1.0);
  vec2 local = clamp(grid - cell, 0.0, 1.0);
  float heightA = texture2D(uBakedHeightMap, (cell + vec2(0.5, 0.5)) / size).r;
  float heightB = texture2D(uBakedHeightMap, (cell + vec2(1.5, 0.5)) / size).r;
  float heightC = texture2D(uBakedHeightMap, (cell + vec2(0.5, 1.5)) / size).r;
  float heightD = texture2D(uBakedHeightMap, (cell + vec2(1.5, 1.5)) / size).r;
  if (local.x + local.y <= 1.0) return heightA + (heightB - heightA) * local.x + (heightC - heightA) * local.y;
  return heightD + (heightB - heightD) * (1.0 - local.y) + (heightC - heightD) * (1.0 - local.x);
}

vec2 rotateUV(vec2 uv, float angle, vec2 pivot) {
  float s = sin(angle);
  float c = cos(angle);
  uv -= pivot;
  uv = vec2(uv.x * c - uv.y * s, uv.x * s + uv.y * c);
  return uv + pivot;
}

float noise2D(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

float smoothNoise2D(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(noise2D(i), noise2D(i + vec2(1, 0)), f.x),
             mix(noise2D(i + vec2(0, 1)), noise2D(i + vec2(1, 1)), f.x), f.y);
}

float windNoise(vec2 p) {
  return 0.5 * smoothNoise2D(p);
}

vec2 calculateWindVector(vec3 worldPos) {
  vec2 direction = normalize(uWindDirection);
  vec2 wavePos = worldPos.xz * uWindWaveTiling - uWindScroll;
  float waveA = windNoise(wavePos);
  float waveB = windNoise(wavePos * 0.7 + vec2(5.3, 1.7));
  float primary = (waveA + waveB) * 0.5 * uWindWaveStrength;
  vec2 basePos = worldPos.xz * uWindBaseTiling - uWindScroll * 0.93;
  float base = windNoise(basePos) * uWindBaseStrength;
  float strength = (primary + base) * uWindAmplitude;
  vec2 crossWind = vec2(-direction.y, direction.x);
  return direction * strength + crossWind * strength * 0.25 * sin(uWindPhase * 0.5);
}

vec2 calculatePlayerPush(vec3 bladeCenter) {
  vec2 toPlayer = uPlayerPosition.xz - bladeCenter.xz;
  float distance = length(toPlayer);
  if (distance >= uPlayerRadius) return vec2(0.0);

  float falloff = 1.0 - smoothstep(0.0, uPlayerRadius, distance);
  falloff *= falloff;
  vec2 pushDir = distance > 0.001 ? -toPlayer / distance : vec2(0.0, 1.0);
  float speed = length(uPlayerVelocity);
  vec2 moveDir = speed > 0.001 ? uPlayerVelocity / speed : vec2(0.0);
  float forward = clamp(dot(pushDir, moveDir) * 0.5 + 0.5, 0.2, 1.0);
  float strength = max(speed * 0.8, 0.6);
  return pushDir * falloff * forward * strength * uPlayerBendStrength;
}

mat3 rotateAxis(vec3 axis, float angle) {
  axis = normalize(axis);
  float s = sin(angle);
  float c = cos(angle);
  float oc = 1.0 - c;
  return mat3(
    oc * axis.x * axis.x + c, oc * axis.x * axis.y - axis.z * s, oc * axis.z * axis.x + axis.y * s,
    oc * axis.x * axis.y + axis.z * s, oc * axis.y * axis.y + c, oc * axis.y * axis.z - axis.x * s,
    oc * axis.z * axis.x - axis.y * s, oc * axis.y * axis.z + axis.x * s, oc * axis.z * axis.z + c
  );
}

vec2 wrapToCenter(vec2 center) {
  vec2 wrapped = center - uGrassCenter;
  float halfSize = uGrassDistance * 0.5;
  wrapped = mod(wrapped + halfSize, uGrassDistance) - halfSize;
  return wrapped + uGrassCenter;
}
