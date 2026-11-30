vec3 sandBaseColor(vec2 worldXZ) {
  float broad = texture2D(uDisplacementMap, worldXZ * 0.05).r;
  float fine = texture2D(uDisplacementMap, worldXZ * 0.9).g;
  return mix(uSandColor1, uSandColor2, clamp(broad * 0.65 + fine * 0.35, 0.0, 1.0));
}

vec2 sandTextureUv(vec2 worldXZ) {
  return vec2(atan(worldXZ.y, worldXZ.x) * uIslandRadius, length(worldXZ)) * uSandTiling;
}

vec3 sandPhotoColor(vec3 baseColor, vec2 sandUV) {
  vec3 photo = mix(texture2D(uSandColorMap, sandUV).rgb, texture2D(uSandColorMap, sandUV * 0.23 + vec2(0.37, 0.71)).rgb, 0.35);
  float ao = mix(1.0, texture2D(uSandAoMap, sandUV).r, 0.7);
  return mix(baseColor, photo, uSandColorStrength) * mix(1.0, ao, uSandAoStrength);
}

vec3 sandWetColor(vec3 color, float shoreDistance) {
  float wet = 1.0 - smoothstep(0.0, 3.0, shoreDistance);
  vec3 wetSand = color * 0.3;
  wetSand = mix(wetSand, vec3(dot(wetSand, vec3(0.299, 0.587, 0.114))), 0.25);
  color = mix(color, wetSand, wet);
  float swash = smoothstep(0.55, 0.25, abs(shoreDistance - 1.6));
  return mix(color, color * 1.06, swash * 0.35);
}
