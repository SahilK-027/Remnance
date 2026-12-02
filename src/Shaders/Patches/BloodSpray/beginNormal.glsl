vec3 dropForward = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
vec3 objectNormal = normalize(dropForward + vec3(0.0, 0.5, 0.0));
