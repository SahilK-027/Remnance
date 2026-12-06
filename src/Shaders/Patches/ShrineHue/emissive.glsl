#ifdef USE_EMISSIVEMAP
  vec4 emissiveColor = texture2D(emissiveMap, vEmissiveMapUv);
  emissiveColor.rgb = shrineHue(emissiveColor.rgb, uShrineHue.y);
  totalEmissiveRadiance *= emissiveColor.rgb;
#endif
