#include "../Trail/ground.glsl"
float groundRise = length(vec2(heightEast - groundHeight, heightSouth - groundHeight)) / normalStep;
float cover = snowCoverage(patchWorld) * (1.0 - smoothstep(uMaxSlope * 0.7, uMaxSlope * 1.2, groundRise)) * (1.0 - floorAt(patchWorld));
vSnowCover = cover;
float thickness = 0.0;
if (cover > 0.001) {
  thickness = min(max(uBaseThickness + snowMound(patchWorld), 0.02), uMaxHeight) * cover;
  float trail = trailAt(patchWorld);
  thickness += (-max(trail, 0.0) * min(uFootDepth, thickness * 0.85) + max(-trail, 0.0) * uRimHeight * cover) * uGeoPrintMix;
}
vec3 objectNormal = normalize(vec3(-(heightEast - groundHeight) / normalStep, 1.0, -(heightSouth - groundHeight) / normalStep));
float surfaceHeight = groundHeight + thickness;
