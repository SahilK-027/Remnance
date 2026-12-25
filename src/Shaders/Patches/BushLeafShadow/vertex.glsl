BushLeaf leaf = readLeaf(leafIndex);
float size = leaf.size * leafGrowth(leafSpawnT) * leafLeft(leaf.center, leafBurnt(leaf.center));
#ifdef CROWN_LEAVES
  size *= leafFade(leafFadeOutT);
#endif
vec3 lightRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
vec3 lightUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
vec3 worldPosition = leaf.center + (lightRight * position.x + lightUp * position.y) * size;
vec4 mvPosition = viewMatrix * vec4(worldPosition, 1.0);
gl_Position = projectionMatrix * mvPosition;
vLeafUv = uv;
