#ifdef USE_FOG
vFogWorldPosition = (uFogViewInverse * vec4(mvPosition.xyz, 1.0)).xyz;
vFogDepth = -mvPosition.z;
#ifdef FOG_PER_VERTEX
fogTerms(vFogWorldPosition, vFogA, vFogB);
#endif
#endif
