{
  float patchNoise = spireFbm(vSpireWorldPos * PATCH_SCALE);
  float up = smoothstep(UP_FROM, UP_TO, vSpireWorldNormal.y);
  float mossMask = up * smoothstep(COVER_FROM, COVER_TO, patchNoise);
  float light = spireFbm(vSpireWorldPos * TONE_SCALE + 31.7);
  vec3 mossColor = mix(uPaintColor1, uPaintColor2, smoothstep(MOSS_SHADE_FROM, MOSS_SHADE_TO, light));

  vec3 rockColor = mix(uRockColor1, uRockColor2, clamp(0.25 + (light - STONE_LIGHT_MID) * STONE_LIGHT_GAIN + 0.25, 0.0, 1.0));
  vec3 cliffAlbedo = triplanarColor(uCliffColorMap, vSpireWorldPos, vSpireWorldNormal, uCliffTiling);
  float cliffAo = triplanarColor(uCliffAoMap, vSpireWorldPos, vSpireWorldNormal, uCliffTiling).r;
  vec3 cliffTinted = cliffAlbedo * mix(vec3(1.0), rockColor / max(dot(cliffAlbedo, vec3(0.333)), 0.05), 0.5);
  rockColor = mix(rockColor, cliffTinted, uCliffColorStrength);
  rockColor *= mix(1.0, cliffAo, uCliffAoStrength);

  diffuseColor.rgb = mix(rockColor, mossColor, mossMask);
}
