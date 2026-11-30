vec4 waterWorldPosition = modelMatrix * vec4(transformed, 1.0);
vHeightUv = waterWorldPosition.xz * uHeightUv.x + uHeightUv.y;
vWorldPosition = waterWorldPosition.xyz;
vReflectionCoord = uReflectionMatrix * (modelMatrix * vec4(position, 1.0));
