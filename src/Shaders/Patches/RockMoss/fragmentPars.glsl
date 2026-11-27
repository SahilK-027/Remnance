varying vec3 vMossWorldPos;
varying vec3 vMossNormal;
uniform float uMossAmount;
uniform float uMossSharpness;
uniform float uMossNoiseScale;
uniform float uMossDetailScale;
uniform vec3 uMossDeep;
uniform vec3 uMossMid;
uniform vec3 uMossBright;
uniform vec3 uMossSeasonMul;
uniform float uMossIce;
uniform float uIslandRadius;
uniform float uBeachRingWidth;

#include ./noise.glsl;
