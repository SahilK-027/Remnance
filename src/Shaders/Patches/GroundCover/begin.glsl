vPlant = plant;
vPick = 0.0;
vec3 transformed = vec3(0.0, -1000.0, 0.0);

float tile = uKind.y;
vec2 world = mod(instanceOffset - uGrassCenter + tile * 0.5, tile) - tile * 0.5 + uGrassCenter;
float fade = 1.0 - smoothstep(uKind.x * 0.7, uKind.x, length(world - uGrassCenter));
float keep = uShow * fade;

if (instanceSeed.x < keep) {
  vec2 distributionUV = world / uTerrainSize + 0.5;
  vec4 distribution = texture2D(uGrassDistributionMap, distributionUV);
  float distributionNoise = dot(distribution.rg, vec2(0.7, 0.3));
  float presence = smoothstep(uGrassNoiseThreshold - uGrassNoiseSoftness,
                              uGrassNoiseThreshold + uGrassNoiseSoftness, distributionNoise);
  float onGrass = step(0.5, smoothstep(0.35, 0.65, presence));
  vec3 forest = texture2D(uForestCover, distributionUV).rgb;
  float meadowEffect = distribution.b + (1.0 - distribution.b) * (1.0 - forest.g) * uMeadowOpen;
  meadowEffect = clamp(meadowEffect * (1.0 - uForestShade * forest.r), 0.0, 1.0);
  float open = (1.0 - forest.g) * (1.0 - forest.r);
  float patchNoise = texture2D(uDisplacementMap, world * uPatch.x + uPatchOffset).r;

  float habitat = 0.0;
#if defined(KIND_DAISY) || defined(KIND_CARPET)
  float zone = 1.0;
  if (uZone.x > 0.0) {
    float zoneNoise = texture2D(uDisplacementMap, world * uZone.x + uPatchOffset.yx * 3.7).r;
    zone = smoothstep(uZone.y, uZone.z, zoneNoise);
  }
  float detailNoise = texture2D(uDisplacementMap, world * uPatch.x * 2.73 + uPatchOffset * 1.9).r;
  float clump = smoothstep(uPatch.y, uPatch.z, patchNoise * 0.65 + detailNoise * 0.35);
  float density = zone * max(clump * clump, uPatch.w);
  habitat = onGrass * smoothstep(0.2, 0.6, open) * density;
#elif defined(KIND_HERB)
  float woodEdge = forest.g * (1.0 - forest.r * 0.8);
  float pathEdge = smoothstep(0.5, 0.6, presence) * (1.0 - smoothstep(0.75, 0.9, presence));
  habitat = onGrass * max(smoothstep(0.3, 0.7, woodEdge), pathEdge * 0.6) * smoothstep(uPatch.y, uPatch.z, patchNoise);
#elif defined(KIND_LEAFY)
  habitat = smoothstep(0.25, 0.7, forest.r) * smoothstep(uPatch.y, uPatch.z, patchNoise);
#elif defined(KIND_FERN)
  habitat = smoothstep(0.15, 0.6, forest.b) * smoothstep(0.2, 0.6, forest.r) * smoothstep(uPatch.y, uPatch.z, patchNoise);
#endif

  if (instanceSeed.x < keep * habitat) {
    vec2 terrainUV = fract((world + uTerrainSize * 0.5) / uTerrainSize);
    float terrainHeight = bakedMeshHeight(terrainUV);
    float aboveWater = terrainHeight - uWaterLevel;
    bool grows = terrainHeight > uBeachLevel;
    float nearRim = smoothstep(uIslandRadius - uBeachRingWidth * 1.6,
                               uIslandRadius - uBeachRingWidth, length(world));
    float shelf = 1.0 - smoothstep(uBeachSandHeight - 0.6, uBeachSandHeight + 0.6, aboveWater);
    if (nearRim * shelf > 0.02) grows = false;
    if (floorAt(world) > 0.5) grows = false;
    if (grows) {
      float slopeStep = 1.0 / 512.0;
      float heightPX = texture2D(uBakedHeightMap, terrainUV + vec2(slopeStep, 0.0)).r;
      float heightNX = texture2D(uBakedHeightMap, terrainUV - vec2(slopeStep, 0.0)).r;
      float heightPZ = texture2D(uBakedHeightMap, terrainUV + vec2(0.0, slopeStep)).r;
      float heightNZ = texture2D(uBakedHeightMap, terrainUV - vec2(0.0, slopeStep)).r;
      float gradient = length(vec2(heightPX - heightNX, heightPZ - heightNZ)) / (uTerrainSize * slopeStep * 2.0);
      float slope = 1.0 - inversesqrt(1.0 + gradient * gradient);
      float slopeNoise = (texture2D(uDisplacementMap, world * uRockNoiseUvScale).g - 0.5) * uRockBreakup;
      grows = slope + slopeNoise < mix(uRockSlopeStart, uRockSlopeEnd, 0.35);
    }
    for (int i = 0; i < 3; i++) {
      if (uShrines[i].w > 0.5 && length(world - uShrines[i].xy) < uShrines[i].z) grows = false;
    }
    for (int i = 0; i < 4; i++) {
      if (uSprings[i].w > 0.5 && length(world - uSprings[i].xy) < uSprings[i].z) grows = false;
    }

    if (grows) {
      float scale = 0.85 + 0.3 * instanceSeed.z;
      vec3 shape = position * scale * (1.0 - smoothstep(0.15, 0.7, burnAt(world).g));
      if (uFit.z > 0.0) {
        float grassHeight = uGrassBaseHeight * uGrassHeight * uSeasonHeight * mix(uMeadowHeight.x, uMeadowHeight.y, meadowEffect);
        float target = grassHeight * uFit.x + uFit.y;
        shape.y *= clamp(target / (uFit.z * scale), 0.7, 2.6);
      }
      float yaw = instanceSeed.y * 6.2831853;
      float yawCos = cos(yaw);
      float yawSin = sin(yaw);
      shape.xz = vec2(shape.x * yawCos - shape.z * yawSin, shape.x * yawSin + shape.z * yawCos);

      vec2 windDirection = normalize(uWindDirection);
      float phase = dot(world, vec2(0.37, 0.21)) + instanceSeed.w * 6.2831853;
      vec2 gustPosition = (world - uWindScroll * 4.0) * 0.15;
      float gust = 0.6 + 0.2 * (sin(gustPosition.x + gustPosition.y * 0.6) + sin(gustPosition.y - gustPosition.x * 0.4 + 1.7));
      float sway = (sin(uCoverTime * 1.6 + uWindPhase * 0.6 + phase) * 0.6 + 0.4) * gust * uSway * (1.0 + uCoverWindSpeed * 0.5);
      float bendWeight = plant.y * plant.y;
      vec2 offset = windDirection * sway * bendWeight;
      vec2 fromPlayer = world - uPlayerPosition.xz;
      float playerDistance = length(fromPlayer);
      if (playerDistance < uPush) {
        float falloff = 1.0 - playerDistance / uPush;
        offset += (fromPlayer / max(playerDistance, 1e-3)) * falloff * falloff * bendWeight * max(shape.y, 0.15) * 1.2;
      }
      shape.xz += offset;
      shape.y -= length(offset) * 0.4 * plant.y;

      transformed = vec3(world.x, terrainHeight, world.y) + shape;

#if defined(KIND_DAISY) || defined(KIND_CARPET)
      float colorField = texture2D(uDisplacementMap, world * uColorNoise + vec2(0.31, 0.87)).r;
      float band = fract(colorField * 5.3);
  #if defined(KIND_DAISY)
      vPick = band < 0.5 ? 0.0 : (band < 0.8 ? 2.0 : 1.0);
  #else
      vPick = floor(band * 4.0);
  #endif
      if (instanceSeed.z > 0.9) vPick = floor(instanceSeed.w * 3.99);
#elif defined(KIND_HERB)
      vPick = step(0.5, instanceSeed.w);
#endif
    }
  }
}
