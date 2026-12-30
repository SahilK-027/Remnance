if (uSnowWinter > 0.01) {
  #ifdef SNOW_ON_COVER
    float snowShare = 1.0;
  #else
    float snowShare = smoothstep(0.42, 0.68, min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b))) * uSnowWinter;
  #endif
  if (snowShare > 0.01) outgoingLight = snowLight(outgoingLight, snowShare, vViewPosition * mat3(viewMatrix));
}
