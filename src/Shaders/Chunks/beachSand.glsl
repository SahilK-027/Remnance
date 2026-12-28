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

// x = foam, y = shadow under its lip, z = wetness
vec3 sandWaves(vec2 worldXZ, vec4 worldStep, float climb, float climbStep, float aboveWater) {
  float damp = 1.0 - smoothstep(0.0, 3.0, climb);
  float sea = seaShare(worldXZ);
  if (sea < 0.01 || climb > 4.0 || aboveWater < -0.02) return vec3(0.0, 0.0, damp);
  vec3 foam = seaSandFoam(seaPoint(worldXZ, worldStep.xy, worldStep.zw, climb, climbStep));
  return vec3(foam.xy * sea, mix(damp, max(foam.z * 0.85, damp * 0.5), sea));
}

vec3 sandFoamColor(vec3 color, vec3 waves) {
  return mix(color * (1.0 - waves.y * 0.35), vec3(1.0), waves.x);
}
