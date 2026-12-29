varying vec3 vRockWorldPos;
varying vec3 vRockWorldNormal;
uniform vec3 uPaintColor1;
uniform vec3 uPaintColor2;
uniform vec3 uRockColor1;
uniform vec3 uRockColor2;
uniform sampler2D uCliffColorMap;
uniform sampler2D uCliffAoMap;
uniform float uCliffTiling;
uniform float uCliffColorStrength;
uniform float uCliffAoStrength;

#include ../../Chunks/triplanarColor.glsl;
