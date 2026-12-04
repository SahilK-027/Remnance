#if defined(USE_INSTANCING)
vDissolvePosition = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
vDissolveInstance = float(gl_InstanceID);
#elif defined(USE_BATCHING)
vDissolvePosition = (modelMatrix * batchingMatrix * vec4(transformed, 1.0)).xyz;
vDissolveInstance = getIndirectIndex(gl_DrawID);
#else
vDissolvePosition = (modelMatrix * vec4(transformed, 1.0)).xyz;
vDissolveInstance = -1.0;
#endif
