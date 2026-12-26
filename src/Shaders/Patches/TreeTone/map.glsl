#ifdef USE_MAP
  vec4 toneSample = texture2D(map, vMapUv);
  float tone = vTone + (toneSample.r - uToneDetail.x) * uToneDetail.y;
  vec3 toneStops = mix(uToneFromStops, uToneToStops, uSeasonBlend);
  vec3 toneColor = mix(
    mix(uToneFrom[0], uToneTo[0], uSeasonBlend),
    mix(uToneFrom[1], uToneTo[1], uSeasonBlend),
    clamp((tone - toneStops.x) / (toneStops.y - toneStops.x), 0.0, 1.0)
  );
  toneColor = mix(
    toneColor,
    mix(uToneFrom[2], uToneTo[2], uSeasonBlend),
    clamp((tone - toneStops.y) / (toneStops.z - toneStops.y), 0.0, 1.0)
  );
  diffuseColor *= vec4(toneColor, toneSample.a);
#endif
