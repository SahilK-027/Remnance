#include "../Trail/pars.glsl"
#include "../Trail/slope.glsl"
uniform float uTerrainSize;
uniform sampler2D uDisplacementMap;
uniform float uRockNoiseUvScale;
uniform float uRockBreakup;
uniform sampler2D uSandColorMap;
uniform sampler2D uSandAoMap;
uniform sampler2D uShoreDistanceMap;
uniform float uShoreDistanceRange;
uniform vec3 uSandColor1;
uniform vec3 uSandColor2;
uniform float uSandTiling;
uniform float uSandColorStrength;
uniform float uSandAoStrength;
uniform float uIslandRadius;
uniform float uBeachRingWidth;
uniform float uBeachSandHeight;
uniform float uPrintDarken;
varying float vSandSlope;
#include "../../Chunks/meshHeight.glsl"
#include "../../Chunks/groundSlope.glsl"
#include "../../Chunks/seaWaves.glsl"
#include "../../Chunks/beachSand.glsl"
