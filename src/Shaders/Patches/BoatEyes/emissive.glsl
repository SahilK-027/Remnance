{
  vec3 fromEye = vec3(vBoatPoint.xy, abs(vBoatPoint.z)) - uEye;
  float fromMiddle = length(fromEye.xy / uEyeSize);
  float eyeArea = 1.0 - smoothstep(0.9, 1.1, fromMiddle);
  float eyeSide = 1.0 - smoothstep(0.004, 0.01, abs(fromEye.z));
  float eyeWhite = smoothstep(0.3, 0.6, diffuseColor.b / max(diffuseColor.r, 0.001));
  float eye = eyeArea * eyeSide * eyeWhite;
  float near = max(0.0, 1.0 - length(fromEye) / uSpillReach);
  vec3 eyeLight = mix(uEyeCore, uEyeColor, smoothstep(0.1, 0.7, fromMiddle));
  totalEmissiveRadiance += eyeLight * eye * uEyeGlow;
  totalEmissiveRadiance += uEyeColor * diffuseColor.rgb * near * near * (1.0 - eye) * uEyeSpill;
  diffuseColor.rgb *= mix(vec3(1.0), eyeLight, eye * min(1.0, uEyeGlow * 2.0));
}
