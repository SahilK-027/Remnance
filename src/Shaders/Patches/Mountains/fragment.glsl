{
  float upness = clamp(vMountainWorldNormal.y, 0.0, 1.0);
  float steepness = 1.0 - upness;

  float baseNoise = texture(uSnowNoise, vMountainWorldPosition * uSnowNoiseScale).r;
  float detailNoise = texture(uSnowNoise, vMountainWorldPosition * uSnowNoiseScale * uSnowDetailRatio).r;
  float breakup = baseNoise * 0.6 + detailNoise * 0.4;

  float steepSignal = steepness + (breakup - 0.5) * (0.25 + uSnowSharpness * 0.7);
  float snowThreshold = mix(0.12, 0.62, uSnowCover);
  float snowMask = smoothstep(snowThreshold - 0.12, snowThreshold + 0.12, steepSignal);

  vec3 rockColor = mix(uRockColor, uRockDarkColor, smoothstep(0.0, 0.55, steepness));
  rockColor *= 0.97 + 0.06 * detailNoise;

  vec3 snowColor = mix(uSnowShadowColor, uSnowColor, smoothstep(0.2, 0.8, detailNoise));
  snowColor = mix(snowColor, uSnowShadowColor, smoothstep(0.65, 1.0, steepness));

  vec3 mountainColor = mix(rockColor, snowColor, snowMask);

  float viewDistance = length(vMountainWorldPosition - cameraPosition);
  float aerial = smoothstep(uHazeNear, uHazeFar, viewDistance);
  float baseBand = (1.0 - smoothstep(uHazeBandLow, uHazeBandHigh, vMountainWorldPosition.y)) * uHazeBandStrength;
  aerial = max(aerial, baseBand);

  float luma = dot(mountainColor, MOUNTAIN_LUMA);
  mountainColor = mix(mountainColor, vec3(luma), aerial * uHazeDesaturate);
  float hazeLuma = dot(uHazeColor, MOUNTAIN_LUMA);
  float targetLuma = mix(luma, hazeLuma, aerial * uHazeFlatten);
  mountainColor *= targetLuma / max(luma, 1e-3);

  float sunFacing = clamp(dot(normalize(vMountainWorldNormal), uHazeSunDirection), 0.0, 1.0);
  vec3 hazeTint = mix(uHazeColor, uHazeWarmColor, sunFacing * uHazeWarmth);
  mountainColor = mix(mountainColor, hazeTint, aerial * uHazeStrength);

  diffuseColor.rgb = mountainColor;
}
