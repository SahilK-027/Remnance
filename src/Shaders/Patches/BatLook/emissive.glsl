{
  vec3 batView = normalize(vViewPosition);
  float batRim = pow(1.0 - clamp(abs(dot(normal, batView)), 0.0, 1.0), 3.0);
  totalEmissiveRadiance += uRim * batRim;
  totalEmissiveRadiance += uEyeColor * batEye * uEye;
  totalEmissiveRadiance += uVeinColor * batVein * uVein;
}
