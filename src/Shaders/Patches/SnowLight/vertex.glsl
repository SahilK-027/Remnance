#if defined(SNOW_ON_GRASS)
  vec2 moundPlace = centerWorld.xz;
#elif defined(SNOW_ON_COVER)
  vec2 moundPlace = patchWorld;
#else
  vec2 moundPlace = (modelMatrix * vec4(transformed, 1.0)).xz;
#endif
vMound = (texture2D(uShoreMap, moundPlace / uTerrainSize + 0.5).ba - 0.5) * uMoundStrength * (1.0 - smoothstep(uMoundReach.x, uMoundReach.y, -mvPosition.z));
