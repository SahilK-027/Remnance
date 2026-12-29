varying vec3 vBoneNormal;
varying vec3 vBonePosition;
uniform float uBoneUnder; // albedo kept on faces turned down, the crevices and jaw undersides
uniform float uBoneGlow; // self-lit share on faces turned up, so the bone stays pale under red light
uniform float uBoneStain; // 0 to 1 darkness of the painted blotches

#include ../../Chunks/sineNoise.glsl;
