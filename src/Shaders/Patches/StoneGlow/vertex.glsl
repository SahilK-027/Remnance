vGlowPlace = (modelMatrix * vec4(transformed, 1.0)).xyz;
vGlowNormal = mat3(modelMatrix) * objectNormal;
