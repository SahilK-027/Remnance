{
  float eyeDistance = min(distance(vRestPosition, uEyeLeft), distance(vRestPosition, uEyeRight));
  float eyeArea = 1.0 - smoothstep(uEyeRadius * 0.9, uEyeRadius, eyeDistance);
  float eyeGrey = 1.0 - smoothstep(1.3, 2.0, diffuseColor.r / max(diffuseColor.b, 0.001));
  float eyeInside = smoothstep(0.006, 0.03, diffuseColor.b);
  totalEmissiveRadiance += uEyeColor * eyeArea * eyeGrey * eyeInside * uEyeGlow;
}
