const float FLAT_LIGHT_GAIN = 0.3;

vec3 flatLight(float sunlit, vec3 shade) {
  vec3 light = ambientLightColor;
  #if NUM_DIR_LIGHTS > 0
    light += directionalLights[0].color;
  #endif
  #if NUM_HEMI_LIGHTS > 0
    light += hemisphereLights[0].skyColor;
  #endif
  return light * mix(shade, vec3(1.0), sunlit) * FLAT_LIGHT_GAIN;
}
