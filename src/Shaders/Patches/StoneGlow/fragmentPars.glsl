uniform vec4 uGlowSource; // xyz = place in the world, w = reach
uniform vec3 uGlowColor;
uniform float uGlowStrength; // 0 by day
varying vec3 vGlowPlace;
varying vec3 vGlowNormal;
