vec3 meadowTint(float meadow) {
  return mix(vec3(1.0), mix(vec3(1.10, 1.04, 0.80), vec3(0.93, 0.98, 0.95), meadow), uMeadowTint * uSeasonTint);
}

vec3 driftTint(float drift) {
  vec3 warm = mix(vec3(1.10, 1.04, 0.80), vec3(1.12, 0.80, 0.66), uDriftRusset);
  vec3 cool = mix(vec3(0.88, 1.0, 1.08), vec3(0.86, 1.06, 0.74), uDriftRusset);
  float amount = uDriftStrength * mix(uSeasonTint, 1.0, uDriftRusset);
  return mix(vec3(1.0), mix(warm, cool, drift), amount);
}
