{
  vec3 texel = diffuseColor.rgb;
  float high = max(texel.r, max(texel.g, texel.b));
  float saturation = (high - min(texel.r, min(texel.g, texel.b))) / (high + 1e-5);
  float plumage = 1.0 - smoothstep(uHeronSaturation.x, uHeronSaturation.y, saturation);
  float luma = dot(texel, vec3(0.2126, 0.7152, 0.0722));
  float shade = mix(luma, uHeronLuma, uHeronFlatten);
  diffuseColor.rgb = mix(texel, min(uHeronBody * shade, vec3(1.0)), plumage);
}
