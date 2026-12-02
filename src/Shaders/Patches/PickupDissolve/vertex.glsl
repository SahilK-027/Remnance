#ifdef USE_INSTANCING
vDissolvePosition = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
vDissolveInstance = float(gl_InstanceID);
#else
vDissolvePosition = (modelMatrix * vec4(transformed, 1.0)).xyz;
vDissolveInstance = -1.0;
#endif
