vMountainWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;
vMountainWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
