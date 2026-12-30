if (isBark) {
  float sunlit = 1.0;
  #if NUM_DIR_LIGHTS > 0
    sunlit = smoothstep(-0.3, 0.3, dot(normal, directionalLights[0].direction) - 0.05);
  #endif
  reflectedLight.directDiffuse = diffuseColor.rgb * flatLight(sunlit, BARK_SHADE);
} else {
  #include <lights_fragment_begin>
  #include <lights_fragment_maps>
  #include <lights_fragment_end>
}
