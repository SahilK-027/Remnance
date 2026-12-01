vec2 mistSeed = vColor.gb;
vec2 mistUv = vec2(mistSeed.x > 0.5 ? 1.0 - vMapUv.x : vMapUv.x, vMapUv.y);
vec4 mistNear = texture2D(map, mistUv * 0.7 + mistSeed - uMistScroll);
vec4 mistFar = texture2D(map, mistUv * 1.3 + mistSeed.yx * 3.7 - uMistScroll * 2.0);
float mistCoverage = mistNear.r * mistNear.a * 0.6 + mistFar.r * mistFar.a * 0.4;
mistCoverage = 1.0 - exp(-mistCoverage * uMistGain);
mistCoverage *= 1.0 - smoothstep(0.15, 0.5, length(vMapUv - 0.5));
mistCoverage *= smoothstep(0.0, 0.3, vMapUv.y);
diffuseColor.a *= mistCoverage;
vec3 mistSkyColor = mix(
  uMistHorizon,
  uMistSky,
  smoothstep(-0.2, 0.5, vMistElevation - 0.04)
);
diffuseColor.rgb = mix(diffuseColor.rgb, mistSkyColor, uMistTune.x);
