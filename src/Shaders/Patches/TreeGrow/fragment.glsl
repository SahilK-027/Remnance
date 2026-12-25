if (vLodVisibility < 0.999) {
  float ignNoise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float threshold = mix(ignNoise, 1.0 - ignNoise, vLodFadingOut);
  if (vLodVisibility < threshold) discard;
}
if (vTreeBurn.x > 0.004) {
#ifdef TREE_LEAVES
  float leafRandom = fract(sin(dot(floor(vMapUv * 48.0), vec2(127.1, 311.7))) * 43758.5453);
  float leafShare = step(0.5, vTreeBurn.y);
  if (leafShare > 0.5 && leafRandom < vTreeBurn.x * 0.3 - 0.06) discard;
#else
  float leafRandom = 0.0;
  float leafShare = 0.0;
#endif
  float leafLight = clamp(dot(diffuseColor.rgb, vec3(0.6, 1.6, 0.6)), 0.0, 1.0);
  vec3 scorched = mix(diffuseColor.rgb * 0.3, scorchColor(leafLight, fract(leafRandom * 7.0)), leafShare);
  diffuseColor.rgb = mix(diffuseColor.rgb, scorched, smoothstep(0.05, 0.75, vTreeBurn.x));
}
