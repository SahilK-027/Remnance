{
  vec3 texel = diffuseColor.rgb;
  float redness = (texel.r - max(texel.g, texel.b)) / (max(texel.r, max(texel.g, texel.b)) + 1e-5);
  float patchShare = smoothstep(uCoat.z, uCoat.w, redness);
  float luma = dot(texel, vec3(0.2126, 0.7152, 0.0722));
  vec3 skin = mix(vBase * luma / uCoat.x, vPatch * luma / uCoat.y, patchShare);
  diffuseColor.rgb = min(skin, vec3(1.0));
}
