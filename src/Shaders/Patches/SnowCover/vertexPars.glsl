#include "../Trail/vertexPars.glsl"
uniform sampler2D uPerlinNoise;
uniform float uBaseThickness;
uniform float uMaxSlope;
uniform float uMaxHeight;
uniform float uGeoPrintMix;
varying float vSnowCover;
#include "../../Chunks/snowCoverage.glsl"
#include "../../Chunks/villageFloors.glsl"
#include "mound.glsl"
