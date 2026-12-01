#ifdef USE_MAP
  vec4 sampledDiffuseColor = mix(
    texture2D(uSeasonFrom, vMapUv),
    texture2D(uSeasonTo, vMapUv),
    uSeasonBlend
  );
  diffuseColor *= sampledDiffuseColor;
#endif
