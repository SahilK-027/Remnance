varying vec3 vMossWorldPos;
varying vec3 vMossNormal;
uniform float uMossAmount;
uniform float uMossSharpness;
uniform float uMossNoiseScale;
uniform float uMossDetailScale;
uniform vec3 uPaintColor1;
uniform vec3 uPaintColor2;
uniform float uMossCreepScale;
uniform float uMossCreep;
uniform float uMossGrainScale;
uniform float uMossGrainLight;
uniform float uMossIce;
uniform float uIslandRadius;
uniform float uBeachRingWidth;

#include ./noise.glsl;
#include ../../Chunks/creepingMoss.glsl;
