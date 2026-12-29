varying vec3 vSpireWorldPos;
varying vec3 vSpireWorldNormal;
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

#include ../../Chunks/solidNoise.glsl;

float spireFbm(vec3 p) {
  return solidNoise(p) * 0.55 + solidNoise(p * 2.1 + 7.3) * 0.3 + solidNoise(p * 4.3 + 13.1) * 0.15;
}
