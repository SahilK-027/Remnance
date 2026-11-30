float terrainSlope(vec2 terrainUV) {
  float offset = 1.0 / 512.0;
  float heightPX = texture2D(uBakedHeightMap, terrainUV + vec2(offset, 0.0)).r;
  float heightNX = texture2D(uBakedHeightMap, terrainUV - vec2(offset, 0.0)).r;
  float heightPZ = texture2D(uBakedHeightMap, terrainUV + vec2(0.0, offset)).r;
  float heightNZ = texture2D(uBakedHeightMap, terrainUV - vec2(0.0, offset)).r;
  float gradient = length(vec2(heightPX - heightNX, heightPZ - heightNZ)) / (uTerrainSize * offset * 2.0);
  return 1.0 - inversesqrt(1.0 + gradient * gradient);
}

float rockSlopeNoise(vec2 worldXZ) {
  return (texture2D(uDisplacementMap, worldXZ * uRockNoiseUvScale).g - 0.5) * uRockBreakup;
}

float beachEdgeNoise(vec2 worldXZ) {
  return (texture2D(uDisplacementMap, worldXZ * 0.012).r - 0.5) * 0.45;
}
