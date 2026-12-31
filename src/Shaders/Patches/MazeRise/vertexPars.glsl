attribute float aNear; // place in the wave, below 0 for stones that never move
attribute float aTop; // how far the stone goes down for good
uniform float uFinish;
uniform float uSinkClock;
uniform float uRiseClock;
uniform float uMode;
varying float vStir;
varying vec3 vStone;
#include ../../Chunks/mazeMotion.glsl;
