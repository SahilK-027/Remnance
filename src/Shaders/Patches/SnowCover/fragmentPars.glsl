#include "../Trail/pars.glsl"
#include "../Trail/slope.glsl"
uniform sampler2D uPerlinNoise;
uniform float uBumpStrength;
uniform float uSnowOpacity;
uniform float uTrailDarkness;
uniform vec3 uTrailTint;
uniform vec3 uSnowColor;
uniform float uSparkle;
uniform sampler2D uSnowMap;
uniform sampler2D uSnowNormalMap;
uniform sampler2D uSnowAoMap;
uniform float uSnowNormalStrength;
uniform float uSnowAoStrength;
uniform float uSnowMapTiling; // 1/m
varying float vSnowCover;
#include "mound.glsl"
