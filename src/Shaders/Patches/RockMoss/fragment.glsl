{
  float topness = smoothstep(0.2, 0.72, vMossNormal.y);

  float macro = mossFbm(vMossWorldPos * uMossNoiseScale);
  float micro = mossFbm(vMossWorldPos * uMossNoiseScale * 2.6);
  float breakup = macro * 0.6 + micro * 0.4;

  float signal = topness - (1.0 - breakup) * (0.2 + uMossSharpness * 0.6);

  float thresh = mix(0.78, 0.16, uMossAmount);
  float coverage = smoothstep(thresh - 0.06, thresh + 0.06, signal);

  float centreDistance = length(vMossWorldPos.xz);
  float nearRim = smoothstep(uIslandRadius - uBeachRingWidth * 1.6,
                             uIslandRadius - uBeachRingWidth, centreDistance);
  coverage *= 1.0 - nearRim;

  float shade = mossFbm(vMossWorldPos * uMossDetailScale);
  vec3 mossCol = mix(uMossMid, uMossBright, smoothstep(0.4, 0.85, shade));
  mossCol = mix(uMossDeep, mossCol, smoothstep(0.08, 0.42, shade));
  mossCol = mix(mossCol, uMossBright, topness * 0.22);

  float speckle = mossNoise(vMossWorldPos * (uMossDetailScale * 3.5));
  mossCol *= 0.94 + 0.12 * speckle;

  mossCol *= uMossSeasonMul;
  vec3 iceCol = mix(vec3(0.74, 0.82, 0.9), vec3(0.95, 0.98, 1.0), shade);
  iceCol = mix(iceCol, vec3(1.0), topness * 0.3);
  mossCol = mix(mossCol, iceCol, uMossIce);

  diffuseColor.rgb = mix(diffuseColor.rgb, mossCol, coverage);

  float fringe = smoothstep(0.25, 0.5, coverage) *
                 (1.0 - smoothstep(0.5, 0.8, coverage));
  diffuseColor.rgb += fringe * uMossBright * uMossSeasonMul * (1.0 - uMossIce) * 0.12;
}
