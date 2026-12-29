varying vec3 vBoneWorldPos;
varying float vBoneHeight;
varying float vBoneAo;
varying float vBoneLeaf;
varying float vBoneLeafShade;
uniform vec3 uBoneStain;
uniform vec3 uBoneCavity;
uniform vec3 uBoneDirt;
uniform float uBoneGrainScale;
uniform float uBoneAoStrength;
uniform float uBoneDirtHeight;
uniform vec3 uLeafDeep;
uniform vec3 uLeafMid;
uniform vec3 uLeafBright;
uniform vec3 uLeafSeasonMul;
uniform float uLeafIce;

#include ../../Chunks/solidNoise.glsl;
