{
  vec3 toSource = uGlowSource.xyz - vGlowPlace;
  float away = max(length(toSource), 0.001);
  float facing = max(dot(normalize(vGlowNormal), toSource / away), 0.0);
  float near = max(1.0 - away / uGlowSource.w, 0.0);
  float turn = atan(toSource.z, toSource.x) / 6.2831853 + toSource.y * 0.5;
  vec3 glow = mix(uGlowColor, prism(turn), uGlowRainbow);
  totalEmissiveRadiance += diffuseColor.rgb * glow * (facing * near * near * uGlowStrength);
}
