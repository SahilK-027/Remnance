{
  vec3 toSource = uGlowSource.xyz - vGlowPlace;
  float away = max(length(toSource), 0.001);
  float facing = max(dot(normalize(vGlowNormal), toSource / away), 0.0);
  float near = max(1.0 - away / uGlowSource.w, 0.0);
  totalEmissiveRadiance += diffuseColor.rgb * uGlowColor * (facing * near * near * uGlowStrength);
}
