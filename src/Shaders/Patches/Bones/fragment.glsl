{
  float stain = smoothstep(0.35, 0.75, solidFbm(vBoneWorldPos * uBoneGrainScale));
  vec3 bone = mix(diffuseColor.rgb, uBoneStain, stain * 0.5);

  float cavity = 1.0 - vBoneAo;
  bone = mix(bone, uBoneCavity, smoothstep(0.1, 0.8, cavity) * uBoneAoStrength);

  float dirtEdge = uBoneDirtHeight * (0.6 + 0.8 * solidFbm(vBoneWorldPos * 0.8));
  float dirt = 1.0 - smoothstep(0.0, dirtEdge, vBoneHeight);
  bone = mix(bone, uBoneDirt, dirt * 0.85);

  float shade = solidFbm(vBoneWorldPos * 2.2);
  vec3 leaf = mix(uLeafMid, uLeafBright, smoothstep(0.4, 0.85, shade));
  leaf = mix(uLeafDeep, leaf, smoothstep(0.08, 0.42, shade));
  leaf *= uLeafSeasonMul;
  vec3 ice = mix(vec3(0.74, 0.82, 0.9), vec3(0.95, 0.98, 1.0), shade);
  leaf = mix(leaf, ice, uLeafIce);
  leaf *= vBoneLeafShade;

  float leafCover = smoothstep(0.25, 0.65, vBoneLeaf);
  diffuseColor.rgb = mix(bone, leaf, leafCover);
  diffuseColor.rgb *= mix(1.0, 0.55 + 0.45 * vBoneAo, uBoneAoStrength);
}
