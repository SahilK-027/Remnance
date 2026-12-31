vGemPlace = transformed;
vGemFacet = normal.x + normal.z;
vGemNormal = mat3(modelMatrix) * normal;
vGemView = cameraPosition - (modelMatrix * vec4(transformed, 1.0)).xyz;
