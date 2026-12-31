uniform vec4 uGlowSource; // xyz = place in the world, w = reach
uniform vec3 uGlowColor;
uniform float uGlowRainbow; // share of prism over its colour
uniform float uGlowStrength; // 0 by day
varying vec3 vGlowPlace;
varying vec3 vGlowNormal;
