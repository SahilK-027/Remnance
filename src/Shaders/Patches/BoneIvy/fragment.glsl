{
  float shade = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
  vec3 ice = mix(vec3(0.5, 0.6, 0.72), vec3(0.93, 0.97, 1.0), smoothstep(0.02, 0.4, shade));
  diffuseColor.rgb = mix(diffuseColor.rgb * uLeafSeasonMul, ice, uLeafIce * 0.85);
}
