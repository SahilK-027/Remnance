#include <beginnormal_vertex>
vBoneNormal = mat3(modelMatrix) * objectNormal;
vBonePosition = (modelMatrix * vec4(position, 1.0)).xyz;
