{
  vec3 plant = diffuseColor.rgb;
  float leaf = max(leafShare, plantShare(plant) * uGreenStain);
  float shade = dot(plant, vec3(0.3, 0.59, 0.11));
  vec3 gold = mix(vec3(0.3, 0.085, 0.012), vec3(0.95, 0.48, 0.07), smoothstep(0.02, 0.34, shade));
  vec3 frost = mix(vec3(0.15, 0.3, 0.12), vec3(0.84, 0.95, 0.78), smoothstep(0.03, 0.36, shade));
  plant = mix(plant * uGreenTint, gold, uGreenGold);
  plant = mix(plant, frost, uGreenFrost);
  diffuseColor.rgb = mix(diffuseColor.rgb, plant, leaf);
}
