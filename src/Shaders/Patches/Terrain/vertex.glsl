vec4 terrainWorldPosition = modelMatrix * vec4(transformed, 1.0);
vTerrainWorldPosition = terrainWorldPosition.xyz;
vTerrainWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
