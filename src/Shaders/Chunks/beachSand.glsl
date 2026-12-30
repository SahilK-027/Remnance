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

vec3 sandWetColor(vec3 color, float wet) {
  vec3 wetSand = color * 0.3;
  wetSand = mix(wetSand, vec3(dot(wetSand, vec3(0.299, 0.587, 0.114))), 0.25);
  return mix(color, wetSand, wet);
}

float sandClimb(float shoreDistance, float aboveWater) {
  return max(shoreDistance, aboveWater * 2.0);
}

const float WAVE_REACH = 6.3; // climb no wave gets past

vec3 underFilm(vec3 wetSand) {
  return wetSand * vec3(0.94, 1.0, 0.98) + vec3(0.025, 0.035, 0.03);
}

vec3 strandColor(vec3 dry, SeaPaint sea, float climb) {
  float damp = 0.62 * max(sea.wet, 1.0 - smoothstep(0.0, 1.2, climb));
  vec3 color = sandWetColor(dry, damp);
  color = mix(color, underFilm(color), max(sea.film, 1.0 - smoothstep(0.0, 0.8, climb)));
  return color * mix(vec3(1.0), vec3(0.55, 0.58, 0.86), sea.lip * smoothstep(0.0, 0.5, climb));
}

float riverDamp(float climb, float sea) {
  return (1.0 - smoothstep(0.0, 3.0, climb)) * (1.0 - sea);
}

vec3 seaBedColor(vec3 sand, float depth) {
  vec3 bed = mix(underFilm(sandWetColor(sand, 0.62)), vec3(0.216, 0.252, 0.150), smoothstep(0.1, 1.2, depth));
  return mix(bed, vec3(0.042, 0.180, 0.168), smoothstep(0.8, 3.6, depth));
}
