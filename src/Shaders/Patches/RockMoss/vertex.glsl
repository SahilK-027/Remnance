vMossNormal = normalize(normal);
#ifdef USE_INSTANCING
  vMossWorldPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
#else
  vMossWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
#endif
