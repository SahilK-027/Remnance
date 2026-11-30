#include <normal_fragment_begin>
if (gRockBlend > 0.001) {
  vec3 rockNormal = normalize(mix(vTerrainWorldNormal, gCliffNormal, gCliffAmount * 0.8));
  rockNormal = normalize(rockNormal + vTerrainWorldNormal * max(0.0, -dot(rockNormal, vTerrainWorldNormal)));
  normal = normalize(mix(normal, normalize((viewMatrix * vec4(rockNormal, 0.0)).xyz), gRockBlend));
}
if (gSandPaint > 0.001) {
  vec3 sandNormal = normalize(mix(vTerrainWorldNormal, gSandNormal, gSandAmount));
  normal = normalize(mix(normal, normalize((viewMatrix * vec4(sandNormal, 0.0)).xyz), gSandPaint));
}
