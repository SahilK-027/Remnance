#ifdef USE_INSTANCING
  vWaterlineWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
#else
  vWaterlineWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
#endif
