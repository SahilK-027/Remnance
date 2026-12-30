#include <color_fragment>
vec4 worldStep = vec4(dFdx(vTrailWorld), dFdy(vTrailWorld));
float trail = trailAt(vTrailWorld);
float printMask = smoothstep(0.015, 0.06, abs(trail));
printMask *= 1.0 - smoothstep(0.82, 0.98, length(vTrailLocal) / uTrailHalf);
printMask *= smoothstep(uWaterLevel - 0.45, uWaterLevel - 0.15, vTrailHeight);
float aboveWater = vTrailHeight - uWaterLevel;
float nearRim = smoothstep(uIslandRadius - uBeachRingWidth * 1.6, uIslandRadius - uBeachRingWidth, length(vTrailWorld));
float beachFlat = max(1.0 - smoothstep(0.16, 0.30, vSandSlope), 1.0 - smoothstep(0.4, 1.2, aboveWater));
float heightBand = 1.0 - smoothstep(uBeachSandHeight - 0.6, uBeachSandHeight, aboveWater + beachEdgeNoise(vTrailWorld));
printMask *= smoothstep(0.25, 0.6, nearRim * beachFlat * heightBand);
if (uDebugPatch < 0.5 && printMask < 0.004) discard;

vec3 sandColor = sandPhotoColor(sandBaseColor(vTrailWorld), sandTextureUv(vTrailWorld));
vec2 shore = texture2D(uShoreMap, vTrailWorld / uTerrainSize + 0.5).rg;
float climb = sandClimb(shore.r * uShoreDistanceRange, aboveWater);
float sea = seaShare(vTrailWorld);
sandColor = sandWetColor(sandColor, riverDamp(climb, sea));
sandColor *= mix(1.0, uPrintDarken, smoothstep(0.1, 0.9, clamp(trail, 0.0, 1.0)));
if (sea > 0.01 && climb < WAVE_REACH) {
  SeaPaint strand = paintSea(vTrailWorld, worldStep.xy, worldStep.zw, climb, shore.g);
  vec3 foamColor = seaFoamColor(vTrailWorld, seaBlur(worldStep.xy, worldStep.zw), strand.thick);
  sandColor = mix(sandColor, mix(strandColor(sandColor, strand, climb), foamColor, strand.foam), sea);
}
diffuseColor.rgb = sandColor;
diffuseColor.a = printMask;

if (uDebugPatch > 0.5) {
  float edgeRing = 1.0 - smoothstep(0.82, 0.98, length(vTrailLocal) / uTrailHalf);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.45, 0.1), 0.35);
  diffuseColor.a = max(diffuseColor.a, mix(0.12, 0.3, edgeRing));
}
