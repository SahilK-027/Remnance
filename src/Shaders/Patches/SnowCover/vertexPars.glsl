#include "../Trail/vertexPars.glsl"
uniform sampler2D uPerlinNoise;
uniform float uBaseThickness; // m
uniform float uMaxSlope;
uniform float uMaxHeight; // m
uniform float uGeoPrintMix;
varying float vSnowCover;
#include "../../Chunks/snowCoverage.glsl"
#include "mound.glsl"
