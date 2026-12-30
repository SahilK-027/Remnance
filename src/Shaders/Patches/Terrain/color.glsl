#include <color_fragment>
{
  vec3 position = vTerrainWorldPosition;
  float aboveWater = position.y - uWaterLevel;
  float sea = seaShare(position.xz);
  vec2 terrainUV = position.xz / uTerrainSize + 0.5;
  vec4 distribution = texture2D(uGrassDistributionMap, terrainUV);
  float presence = distribution.r * 0.7 + distribution.g * 0.3;
  float grass = smoothstep(uGrassNoiseThreshold - uGrassNoiseSoftness, uGrassNoiseThreshold + uGrassNoiseSoftness, presence);
  grass = smoothstep(0.35, 0.65, grass);

  #ifdef TERRAIN_MESH_SLOPE
  float slope = 1.0 - clamp(vTerrainWorldNormal.y, 0.0, 1.0);
  #else
  float slope = terrainSlope(terrainUV);
  #endif
  float rockSlope = slope + rockSlopeNoise(position.xz);
  #ifdef TERRAIN_MESH_SLOPE
  rockSlope -= creepEdge(position, MOSS_CREEP_SCALE) * MOSS_CREEP * (uRockSlopeEnd - uRockSlopeStart) * 2.0;
  #endif
  grass *= 1.0 - smoothstep(0.35, 0.65, smoothstep(uRockSlopeStart, uRockSlopeEnd, rockSlope));

  float palette = texture2D(uDisplacementMap, terrainUV * 30.0).r;
  vec3 grassColor = mix(uPaintColor1, uPaintColor2, palette) * meadowTint(distribution.b) * driftTint(distribution.a);
  #ifdef TERRAIN_MESH_SLOPE
  grassColor = mix(grassColor, uPaintColor2 * 1.15, creepGrain(position, MOSS_GRAIN_SCALE) * MOSS_GRAIN_LIGHT);
  #endif

  float bare = 1.0 - grass;
  float dirtAmount = bare * uDirtStrength;
  vec3 groundColor = vec3(0.0);
  if (dirtAmount > 0.001) {
    groundColor = paintDirt(position.xz, bare);
    float rim = smoothstep(0.05, 0.3, grass) * (1.0 - smoothstep(0.3, 0.75, grass));
    groundColor *= mix(vec3(1.0), vec3(0.8, 0.86, 0.74), rim * uDirtParams.w);
  }
  vec3 surface = mix(grassColor, groundColor, dirtAmount);

  float rockBlend = smoothstep(0.35, 0.65, smoothstep(uRockSlopeStart, uRockSlopeEnd, rockSlope));
  rockBlend *= max(smoothstep(0.0, uShoreRockCut, aboveWater), sea);
  if (rockBlend > 0.001) {
    vec4 rockMap = texture2D(uDisplacementMap, position.xz * 0.045);
    float rockShade = rockMap.r * 0.7 + rockMap.g * 0.3;
    vec3 rockColor = mix(uRockColor1, uRockColor2, 0.25 + rockShade * 0.5);
    float strata = 0.95 + 0.05 * sin(position.y * 1.6 + rockMap.b * 5.0);
    vec3 blend = triplanarBlend(vTerrainWorldNormal);
    vec3 cliffAlbedo = triplanarSample(uCliffColorMap, position, blend, uCliffTiling);
    float cliffAo = triplanarSample(uCliffAoMap, position, blend, uCliffTiling).r;
    vec3 cliffTinted = cliffAlbedo * mix(vec3(1.0), rockColor / max(dot(cliffAlbedo, vec3(0.333)), 0.05), 0.5);
    rockColor = mix(rockColor, cliffTinted, uCliffColorStrength);
    rockColor *= mix(1.0, cliffAo, uCliffAoStrength);
    surface = mix(surface, rockColor * strata, rockBlend);
    gRockBlend = rockBlend * smoothstep(uRockSlopeEnd, uRockSlopeEnd + 0.2, rockSlope);
    gCliffNormal = triplanarNormal(uCliffNormalMap, position, vTerrainWorldNormal, blend, uCliffTiling, uCliffNormalStrength);
    gCliffAmount = rockBlend;
  }

  float radial = length(position.xz);
  float nearRim = smoothstep(uIslandRadius - uBeachRingWidth * 1.6, uIslandRadius - uBeachRingWidth, radial);
  float beachFlat = 1.0 - smoothstep(0.16, 0.30, slope);
  float heightBand = 1.0 - smoothstep(uBeachSandHeight - 0.6, uBeachSandHeight, aboveWater + beachEdgeNoise(position.xz));
  float depthFade = 1.0 - smoothstep(0.0, uSandDepthFade, -aboveWater);
  float sandBand = nearRim * beachFlat * heightBand * depthFade;
  vec3 sandColor = sandBaseColor(position.xz);
  if (sandBand > 0.001) {
    vec2 radialDir = position.xz / max(radial, 1e-3);
    vec2 tangentDir = vec2(-radialDir.y, radialDir.x);
    vec2 sandUV = sandTextureUv(position.xz);
    sandColor = sandPhotoColor(sandColor, sandUV);
    vec3 tangentNormal = texture2D(uSandNormalMap, sandUV).xyz * 2.0 - 1.0;
    gSandNormal = normalize(
      vec3(tangentDir.x, 0.0, tangentDir.y) * (tangentNormal.x * uSandNormalStrength) +
      vec3(radialDir.x, 0.0, radialDir.y) * (tangentNormal.y * uSandNormalStrength) +
      vec3(0.0, tangentNormal.z, 0.0)
    );
    gSandAmount = sandBand;
  }
  vec2 shore = texture2D(uShoreMap, terrainUV).rg;
  float climb = sandClimb(shore.r * uShoreDistanceRange, aboveWater);
  vec4 worldStep = vec4(dFdx(position.xz), dFdy(position.xz));
  gSandPaint = smoothstep(uBeachGrassCut - 0.30, uBeachGrassCut + 0.30, sandBand);
  float strandShare = aboveWater > 0.0 && climb < WAVE_REACH && gSandPaint > 0.001 ? sea : 0.0;
  SeaPaint strand;
  if (gSandPaint > 0.001) sandColor = sandWetColor(sandColor, riverDamp(climb, sea));
  if (strandShare > 0.01) {
    strand = paintSea(position.xz, worldStep.xy, worldStep.zw, climb, shore.g);
    sandColor = mix(sandColor, strandColor(sandColor, strand, climb), strandShare);
  }
  surface = mix(surface, sandColor, gSandPaint);
  if (sea > 0.01 && aboveWater > 0.0 && climb < 3.0) {
    float bareFoot = (1.0 - gSandPaint) * (1.0 - rockBlend) * sea;
    surface = mix(surface, sandWetColor(surface, 0.62 * (1.0 - smoothstep(0.0, 3.0, climb))), bareFoot);
  }
  if (strandShare > 0.01) {
    vec3 foamColor = seaFoamColor(position.xz, seaBlur(worldStep.xy, worldStep.zw), strand.thick);
    surface = mix(surface, foamColor, strand.foam * strandShare * smoothstep(0.45, 0.6, gSandPaint));
  }

  vec3 ground;
  if (aboveWater < -uWaterlineBlend) {
    ground = mix(uUnderwaterShallow, uUnderwaterDeep, smoothstep(0.0, uUnderwaterDepthRange, -aboveWater));
  } else if (aboveWater > uWaterlineBlend) {
    ground = surface;
  } else {
    ground = mix(uUnderwaterShallow, surface, (aboveWater + uWaterlineBlend) / (2.0 * uWaterlineBlend));
  }
  if (aboveWater > 0.0) ground = mix(ground, surface, max(gSandPaint, sea));
  else if (sea > 0.01) ground = mix(ground, seaBedColor(sandColor, -aboveWater), sea);

  if (aboveWater < 0.0) {
    float bedDepth = -aboveWater;
    vec2 wobble = texture2D(uDisplacementMap, position.xz * 0.19 + uBedTime * vec2(1.3, 0.9)).rg - 0.5;
    vec2 bedPosition = position.xz + wobble * uBedRefract * min(bedDepth * 2.0, 2.0);
    float stoneVisible = uBedStone.x * (1.0 - smoothstep(uBedStone.z, uBedStone.w, bedDepth));
    if (stoneVisible > 0.01) {
      vec2 stone = bedStone(bedPosition, uBedStone.y, 3.7, uBedStoneDensity);
      vec2 pebble = bedStone(bedPosition + 11.3, uBedStone.y * 0.47, 9.1, uBedStoneDensity * 0.6);
      if (stone.x < 0.01) stone = pebble;
      vec3 stoneColor = mix(ground, vec3(dot(ground, vec3(0.299, 0.587, 0.114))), 0.35) * stone.y * 0.8;
      ground = mix(ground, stoneColor, stone.x * stoneVisible);
    }
  }

  if (uRainIntensity > 0.001 && aboveWater > 0.0) {
    float puddleNoise = texture2D(uDisplacementMap, position.xz * uWetnessScale).r * 0.7
                      + texture2D(uDisplacementMap, position.xz * uWetnessScale * 2.3).g * 0.3;
    float puddle = smoothstep(uWetnessThreshold + 0.25, uWetnessThreshold - 0.05, puddleNoise);
    puddle *= smoothstep(0.3, 0.7, texture2D(uDisplacementMap, position.xz * 0.05).b);
    puddle *= uRainIntensity;
    if (puddle > 0.01) {
      vec3 hsv = rgbToHsv(ground);
      hsv.y *= mix(1.0, uWetnessSaturation, puddle * 0.7);
      ground = hsvToRgb(hsv);
      ground *= mix(1.0, 1.0 - uWetnessDarken, puddle);
      ground = mix(ground, ground * vec3(0.92, 0.95, 1.0), puddle * 0.15);
      #if NUM_DIR_LIGHTS > 0
      vec3 viewNormal = normalize(vNormal);
      vec3 toCamera = normalize(vViewPosition);
      vec3 specular = vec3(0.0);
      for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
        vec3 halfDir = normalize(directionalLights[i].direction + toCamera);
        float highlight = pow(max(dot(halfDir, viewNormal), 0.0), uWetnessShininess);
        float rim = pow(1.0 - max(dot(viewNormal, toCamera), 0.0), uWetnessRimPower);
        specular += directionalLights[i].color * mix(highlight, rim, 0.4) * uWetnessSpecular * puddle;
      }
      ground += specular;
      #endif
    }
  }

  if (uBurn.w > 0.5 && aboveWater > 0.0) {
    float ashNoise = texture2D(uDisplacementMap, position.xz * 0.4).r;
    float burnt = burnAt(position.xz).g;
    burnt = smoothstep(0.12, 0.55, burnt + (ashNoise - 0.5) * 0.6 * step(0.004, burnt));
    vec3 ash = mix(vec3(0.014, 0.012, 0.011), vec3(0.06, 0.053, 0.047), ashNoise);
    ground = mix(ground, ash, burnt * 0.35);
    float warmth = 0.5 * (burnSample(position.xz, 1.0).r + burnSample(position.xz, 2.4).r);
    ground = mix(ground, vec3(0.9, 0.2, 0.012), min(0.6, warmth * 0.75) * (1.0 - burnt * 0.6));
    totalEmissiveRadiance += vec3(0.2, 0.035, 0.001) * warmth;
  }

  diffuseColor.rgb *= ground;
  if (uAlbedoProbe > 0.5) {
    gl_FragColor = vec4(diffuseColor.rgb, 1.0 + grass);
    return;
  }
}
