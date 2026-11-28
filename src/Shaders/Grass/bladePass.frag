
uniform sampler2D uBladeInA; // xy blade centre in tile space, zw tuft offset
uniform sampler2D uBladeInB; // r blade geometry height

layout(location = 0) out vec4 bladeOut0; // ground height, disc scale (0 culled), height mul, meadow
layout(location = 1) out vec4 bladeOut1; // wind xy, relative height, snow
layout(location = 2) out vec4 bladeOut2; // lean angle, beach sand, raw meadow, drift
layout(location = 3) out vec4 bladeOut3; // palette sample, terrain normal xyz

void main() {
  ivec2 cell = ivec2(gl_FragCoord.xy);
  vec4 inA = texelFetch(uBladeInA, cell, 0);
  vec2 center = inA.xy;
  vec2 tuft = inA.zw;
  float bladeHeight = texelFetch(uBladeInB, cell, 0).r;

  vec2 centerXZ = wrapToCenter(center);
  vec3 centerWorld = vec3(centerXZ.x, 0.0, centerXZ.y);

  vec2 terrainUV = fract((centerWorld.xz + uTerrainSize * 0.5) / uTerrainSize);
  float terrainHeight = 0.0;
  float visible = 1.0;
  float beachSand = 0.0;
  float groundSlope = 0.0;

  float discDistance = length(centerWorld.xz - uGrassCenter);
  float discScale = pow(1.0 - smoothstep(uGrassFadeRadius * 0.6, uGrassFadeRadius, discDistance), 0.5);
  if (discScale < 0.01) visible = 0.0;

  if (visible > 0.5) terrainHeight = bakedMeshHeight(terrainUV);
  if (terrainHeight <= uBeachLevel) visible = 0.0;
  if (visible > 0.5) {
    float rimDistance = length(centerWorld.xz);
    float nearRim = smoothstep(uIslandRadius - uBeachRingWidth * 1.6, uIslandRadius - uBeachRingWidth, rimDistance);
    float beachEdgeNoise = (texture2D(uDisplacementMap, centerWorld.xz * 0.012).r - 0.5) * 0.45;
    float aboveWaterEdge = terrainHeight - uWaterLevel + beachEdgeNoise;
    float heightBand = 1.0 - smoothstep(uBeachSandHeight - 0.6, uBeachSandHeight, aboveWaterEdge);
    float beachFactor = smoothstep(uBeachGrassCut - 0.30, uBeachGrassCut + 0.30, nearRim * heightBand);
    float beachRandom = fract(sin(bladeHeight * 91.17) * 24634.6345);
    if (beachRandom < beachFactor) visible = 0.0;
    beachSand = smoothstep(uBeachGrassCut + 0.04, uBeachGrassCut + 0.28, nearRim * heightBand);
  }

  if (visible > 0.5) {
    float slopeStep = 1.0 / 512.0;
    float heightPX = texture2D(uBakedHeightMap, terrainUV + vec2(slopeStep, 0.0)).r;
    float heightNX = texture2D(uBakedHeightMap, terrainUV - vec2(slopeStep, 0.0)).r;
    float heightPZ = texture2D(uBakedHeightMap, terrainUV + vec2(0.0, slopeStep)).r;
    float heightNZ = texture2D(uBakedHeightMap, terrainUV - vec2(0.0, slopeStep)).r;
    float gradient = length(vec2(heightPX - heightNX, heightPZ - heightNZ)) / (uTerrainSize * slopeStep * 2.0);
    float slope = 1.0 - inversesqrt(1.0 + gradient * gradient);
    groundSlope = slope;
    float slopeNoise = (texture2D(uDisplacementMap, centerWorld.xz * uRockNoiseUvScale).g - 0.5) * uRockBreakup;
    if (slope + slopeNoise > mix(uRockSlopeStart, uRockSlopeEnd, 0.5)) visible = 0.0;
  }

  vec2 distributionUV = centerWorld.xz / uTerrainSize + 0.5;
  vec4 distribution = visible > 0.5 ? texture2D(uGrassDistributionMap, distributionUV) : vec4(0.0);
  float grassNoise = dot(distribution.rg, vec2(0.7, 0.3));
  float meadow = distribution.b;
  float drift = distribution.a;

  float meadowEffect = meadow;
  vec2 forest = visible > 0.5 ? texture2D(uForestCover, distributionUV).rg : vec2(0.0);
  meadowEffect += (1.0 - meadowEffect) * (1.0 - forest.g) * uMeadowOpen;
  meadowEffect *= 1.0 - uForestShade * forest.r;
  float aboveWater = terrainHeight - uWaterLevel;
  meadowEffect *= 1.0 - uMeadowAlt.z * smoothstep(uMeadowAlt.x, uMeadowAlt.y, aboveWater);
  meadowEffect *= 1.0 - uMeadowSlopeShort * smoothstep(uRockSlopeStart * 0.4, uRockSlopeStart, groundSlope);
  meadowEffect *= 1.0 - uMeadowLow.x * (1.0 - smoothstep(0.6, uMeadowLow.y, aboveWater));
  meadowEffect = mix(meadowEffect, max(meadowEffect, 0.7), uMeadowWet * (1.0 - smoothstep(0.4, 5.0, aboveWater)));
  meadowEffect = clamp(meadowEffect, 0.0, 1.0);

  float snow = 0.0;
#ifdef USE_SNOW
  if (uSnowGrass > 0.001 && visible > 0.5) snow = snowCoverage(centerWorld.xz) * uSnowGrass;
#endif

  float clump = visible > 0.5 ? texture2D(uDisplacementMap, centerWorld.xz * uMeadowClump.x).b : 0.5;
  float tuftNoise = 0.5;
  float patchNoise = 0.5;
  if (visible > 0.5) {
    tuftNoise = texture2D(uDisplacementMap, centerWorld.xz * uMeadowTuft.x + vec2(0.37, 0.61)).b;
    patchNoise = texture2D(uDisplacementMap, centerWorld.xz * uMeadowTuft.z + vec2(0.83, 0.19)).r;
  }
  float clumpMul = 1.0 + (clump - 0.5) * 2.0 * uMeadowClump.y;
  float clusterMul = mix(1.0 - uMeadowTuft.y, 1.0, smoothstep(0.3, 0.7, tuftNoise))
                   * mix(1.0 - uMeadowTuft.w, 1.0, smoothstep(0.3, 0.7, patchNoise));
  float presence = smoothstep(uGrassNoiseThreshold - uGrassNoiseSoftness, uGrassNoiseThreshold + uGrassNoiseSoftness, grassNoise);
  float sharpPresence = smoothstep(0.35, 0.65, presence);
  float edgeScale = mix(1.0 - uMeadowEdgeShort, 1.0, smoothstep(0.5, 0.95, presence));
  float tuftRandom = fract(sin(dot(center - tuft, vec2(12.9898, 78.233))) * 43758.5453);
  float bladeRandom = mix(fract(sin(bladeHeight * 78.233) * 43758.5453), tuftRandom, 0.85);
  float borderThin = mix(0.5, 1.0, smoothstep(0.5, 0.9, presence));
  float meadowDensity = mix(uMeadowDensity.x, uMeadowDensity.y, meadowEffect) * clusterMul * borderThin * uSeasonDensity * mix(1.0, 0.45, snow);
  if (sharpPresence < 0.5 || bladeRandom > sharpPresence * meadowDensity) visible = 0.0;

  if (visible < 0.5) {
    bladeOut0 = vec4(0.0);
    bladeOut1 = vec4(0.0);
    bladeOut2 = vec4(0.0);
    bladeOut3 = vec4(0.0, 0.0, 1.0, 0.0);
    return;
  }

  centerWorld.y = terrainHeight;

  vec3 normalSample = texture2D(uTerrainNormalMap, terrainUV * uTerrainNormalScale).rgb * 2.0 - 1.0;
  vec3 tangent = vec3(1, 0, 0);
  mat3 tangentFrame = mat3(tangent, normalize(cross(vec3(0, 1, 0), tangent)), vec3(0, 1, 0));
  vec3 terrainNormal = normalize(mix(vec3(0, 1, 0), normalize(tangentFrame * normalSample), uNormalStrength));

  vec2 wind = calculateWindVector(centerWorld);
  float worldHeight = bladeHeight * uGrassHeight * uSeasonHeight * mix(1.0, 0.5, snow) * mix(uMeadowHeight.x, uMeadowHeight.y, meadowEffect) * clumpMul;
  float relativeHeight = clamp(worldHeight / 0.3, 0.6, 2.2);

  float clearing = 1.0;
  for (int i = 0; i < 3; i++) {
    if (uShrines[i].w > 0.5) {
      float distance = length(centerWorld.xz - uShrines[i].xy);
      clearing = min(clearing, mix(uShrineMinHeight, 1.0, smoothstep(uShrines[i].z * 0.5, uShrines[i].z, distance)));
    }
  }
  for (int i = 0; i < 4; i++) {
    if (uSprings[i].w > 0.5) {
      float distance = length(centerWorld.xz - uSprings[i].xy);
      clearing = min(clearing, mix(uShrineMinHeight, 1.0, smoothstep(uSprings[i].z * 0.5, uSprings[i].z, distance)));
    }
  }
  float heightMul = uGrassHeight * uSeasonHeight * mix(1.0, 0.5, snow) * mix(uMeadowHeight.x, uMeadowHeight.y, meadowEffect) * clumpMul * mix(0.7, 1.2, tuftNoise) * edgeScale * clearing;

  float leanJitter = fract(sin(bladeHeight * 53.719) * 12345.6789) - 0.5;
  float leanAngle = patchNoise * 6.2831853 + tuftNoise * 1.2 + leanJitter * 0.9;
  float palette = texture2D(uDisplacementMap, terrainUV * 30.0).r;

  bladeOut0 = vec4(terrainHeight, discScale, heightMul, meadowEffect);
  bladeOut1 = vec4(wind, relativeHeight, snow);
  bladeOut2 = vec4(leanAngle, beachSand, meadow, drift);
  bladeOut3 = vec4(palette, terrainNormal);
}
