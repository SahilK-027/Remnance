uniform vec4 uScorches[SCORCH_SLOTS]; // x, y, z, radius
uniform int uScorchCount;
varying vec3 vScorchPoint;

// soot from fire arrows, 0 to 1, drawn upwards from each hit
float scorchShare() {
  if (uScorchCount == 0) return 0.0;
  vec2 grain = vScorchPoint.xz * vec2(9.0, 8.0) + vScorchPoint.y * vec2(5.0, 7.0);
  float rough = planeNoise(grain) * 0.6 + planeNoise(grain * 2.7) * 0.4 - 0.5;
  float soot = 0.0;
  for (int i = 0; i < SCORCH_SLOTS; i++) {
    vec4 mark = uScorches[i];
    if (i >= uScorchCount || mark.w <= 0.0) continue;
    vec3 away = vScorchPoint - mark.xyz;
    away.y *= away.y > 0.0 ? 0.62 : 1.25;
    float reach = length(away) / mark.w + rough * 0.55;
    soot = max(soot, 1.0 - smoothstep(0.2, 1.0, reach));
  }
  return soot;
}
