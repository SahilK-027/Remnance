#include "../../Chunks/burnMap.glsl"

attribute vec2 center;
attribute float bladeHeight;
attribute vec2 tuft; // blade offset from its tuft root, m
attribute vec2 bladeCell; // this blade's texel in the blade pass targets

uniform sampler2D uBladeOut0;
uniform sampler2D uBladeOut1;
uniform sampler2D uBladeOut2;
uniform sampler2D uBladeOut3;

varying vec3 vBladeColor;
varying vec3 vBladeTint;
varying vec3 vPaintColor;
varying float vBeachSand;
varying float vTip;
varying float vSide;
varying float vEdge;
varying float vSnow;
