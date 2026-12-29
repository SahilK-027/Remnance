#include <emissivemap_fragment>
float boneUp = normalize(vBoneNormal).y;
float blotch = sineNoise(vBonePosition * 3.0) * 0.65 + sineNoise(vBonePosition * 9.0) * 0.35;
diffuseColor.rgb *= 1.0 - uBoneStain * smoothstep(0.5, 0.58, blotch);
diffuseColor.rgb *= mix(uBoneUnder, 1.0, smoothstep(-0.6, 0.5, boneUp));
totalEmissiveRadiance += diffuseColor.rgb * uBoneGlow * smoothstep(0.0, 0.8, boneUp);
