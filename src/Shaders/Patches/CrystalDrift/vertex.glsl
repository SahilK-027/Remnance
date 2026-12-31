{
  float turn = uDriftTime * aDrift.x;
  float turnCos = cos(turn);
  float turnSin = sin(turn);
  transformed.xz = mat2(turnCos, -turnSin, turnSin, turnCos) * transformed.xz;
  transformed.y += sin(uDriftTime * 0.7 + aDrift.z) * aDrift.y;

  float flash = pow(max(sin(uDriftTime * aGlint.w + aGlint.z), 0.0), uGlintSharpness);
  mat3 toScreen = mat3(modelViewMatrix);
  vec3 onScreen = vec3(aGlint.xy, 0.0) * toScreen / dot(toScreen[0], toScreen[0]);
  transformed += onScreen * flash;
  vColor.rgb += uGlintGlow * flash;
}
