struct SunSample {
  vec3 target;    // color the sky is pulled toward near the sun
  float amount;   // 0..1 pull strength (soft-saturating, never clips)
  vec3 discColor; // HDR disc color
  float disc;     // disc coverage 0..1
  float backlit;  // glow strength for cloud silver lining
};

SunSample sampleSun(
  vec3 viewDir, vec3 sunDir, float radius, float glowIntensity,
  vec3 sunColor, vec3 glowColor, vec3 horizonColor, float visible
) {
  SunSample s;

  float sunCos = dot(viewDir, sunDir);
  float theta = sqrt(max(0.0, 2.0 - 2.0 * sunCos));

  float vis = smoothstep(-0.12, 0.06, sunDir.y) * visible;
  float low = 1.0 - smoothstep(0.0, 0.26, sunDir.y);

  vec3 extinction = mix(vec3(1.0), vec3(1.0, 0.62, 0.38), low);

  float discR = radius * 0.0048;
  float aa = max(fwidth(theta) * 1.5, discR * 0.06);
  s.disc = (1.0 - smoothstep(discR - aa, discR + aa, theta)) * vis;

  float r = clamp(theta / discR, 0.0, 1.0);
  float mu = sqrt(1.0 - r * r);
  float limb = 0.8 + 0.2 * mu;
  vec3 limbTint = mix(glowColor * 0.15 + sunColor * 0.35, sunColor, mu);
  s.discColor = limbTint * limb * mix(vec3(1.0), extinction, 0.35) * mix(1.0, 0.6, low);

  float dv = viewDir.y - sunDir.y;
  float dh2 = max(theta * theta - dv * dv, 0.0);
  float stretch = mix(1.0, 2.4, low);
  float thetaH = sqrt(dh2 + dv * dv * stretch * stretch);

  vec2 vh = normalize(viewDir.xz + 1e-5);
  vec2 sh = normalize(sunDir.xz + 1e-5);
  float azim = pow(dot(vh, sh) * 0.5 + 0.5, 3.0);
  float band = exp(-abs(viewDir.y) / 0.07) * azim * low;

  float g =
      2.2 * exp(-theta / 0.06)
    + 0.9 * exp(-thetaH / 0.18)
    + 0.35 * exp(-thetaH / 0.5)
    + 0.6 * band;
  g *= glowIntensity * vis * mix(0.6, 1.0, low);

  s.amount = 1.0 - exp(-g);

  vec3 gold = mix(glowColor, vec3(1.0, 0.86, 0.45), 0.55) * mix(vec3(1.0), extinction, 0.4);
  vec3 outer = mix(glowColor, horizonColor, 0.25);
  vec3 col = mix(outer, gold, exp(-thetaH / 0.25));
  col = mix(col, vec3(1.0, 0.96, 0.86) * 1.6, exp(-theta / 0.07));
  s.target = col;

  s.backlit = exp(-thetaH / 0.22) * vis;
  return s;
}
