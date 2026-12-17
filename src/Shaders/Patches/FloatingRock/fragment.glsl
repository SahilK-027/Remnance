{
  vec3 tone = sqrt(diffuseColor.rgb);
  float light = dot(tone, vec3(0.3, 0.59, 0.11));
  float mossMask = smoothstep(MOSS_GREEN_FROM, MOSS_GREEN_TO, tone.g - max(tone.r, tone.b));
  vec3 mossColor = mix(uPaintColor1, uPaintColor2, smoothstep(MOSS_SHADE_FROM, MOSS_SHADE_TO, light));

  vec3 rockColor = mix(uRockColor1, uRockColor2, clamp(0.25 + (light - STONE_LIGHT_MID) * STONE_LIGHT_GAIN + 0.25, 0.0, 1.0));
  vec3 cliffAlbedo = rockTriplanarSample(uCliffColorMap, vRockWorldPos, vRockWorldNormal, uCliffTiling);
  float cliffAo = rockTriplanarSample(uCliffAoMap, vRockWorldPos, vRockWorldNormal, uCliffTiling).r;
  vec3 cliffTinted = cliffAlbedo * mix(vec3(1.0), rockColor / max(dot(cliffAlbedo, vec3(0.333)), 0.05), 0.5);
  rockColor = mix(rockColor, cliffTinted, uCliffColorStrength);
  rockColor *= mix(1.0, cliffAo, uCliffAoStrength);

  diffuseColor.rgb = mix(rockColor, mossColor, mossMask);
}
