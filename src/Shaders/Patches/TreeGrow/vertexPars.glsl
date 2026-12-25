#include "../../Chunks/burnMap.glsl"
attribute float aSpawnT;
attribute float aFadeInT;
attribute float aFadeOutT;
uniform float uGrowTime;
uniform float uTreeHalfHeight;
varying float vLodVisibility;
varying float vLodFadingOut;
varying vec2 vTreeBurn; // burnt, leaf share of this height
uniform float uLeavesFrom;
