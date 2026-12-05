#if NUM_DIR_LIGHT_SHADOWS > 0
  DirectionalLightShadow bakedShadowLight = directionalLightShadows[0];
  float bakedShadow = getShadow(directionalShadowMap[0], bakedShadowLight.shadowMapSize, bakedShadowLight.shadowIntensity, bakedShadowLight.shadowBias, bakedShadowLight.shadowRadius, vDirectionalShadowCoord[0]);
  irradiance *= mix(1.0 - uBakedShadow, 1.0, bakedShadow);
#endif
