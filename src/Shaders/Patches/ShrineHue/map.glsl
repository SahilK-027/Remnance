#ifdef USE_MAP
  vec4 sampledDiffuseColor = texture2D(map, vMapUv);
  sampledDiffuseColor.rgb = shrineHue(sampledDiffuseColor.rgb, uShrineHue.x);
  diffuseColor *= sampledDiffuseColor;
#endif
