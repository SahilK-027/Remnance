{
  vec2 pixel = vMapUv * uTextureSize;
  float left = length((pixel - uEyeSpots.xy) / uEyeSize);
  float right = length((pixel - uEyeSpots.zw) / uEyeSize);
  float socket = 1.0 - smoothstep(0.75, 1.0, min(left, right));
  diffuseColor.rgb *= mix(1.0, 0.12 + 0.88 * uEyes, socket);
  bonkieEye = socket * uEyes * smoothstep(0.1, 0.5, diffuseColor.r - diffuseColor.b);
}
