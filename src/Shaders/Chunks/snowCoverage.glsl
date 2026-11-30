uniform vec2 uSnowMask; // x 1/m coverage scale, y threshold

float snowCoverage(vec2 worldXZ) {
  float noise = texture2D(uPerlinNoise, worldXZ * uSnowMask.x).r * 0.6
              + texture2D(uPerlinNoise, worldXZ * uSnowMask.x * 3.7 + vec2(0.31, 0.67)).g * 0.4;
  return smoothstep(uSnowMask.y - 0.1, uSnowMask.y + 0.12, noise);
}
