attribute vec3 aWingMask;
uniform float uFlapAngle;
uniform float uFlapFrequency;
uniform float uWingHinge;
uniform float uCoverAngle;
uniform float uCoverHinge;
varying float vGlow;

#include "../../Fireflies/motion.glsl"
uniform vec3 uLanternOffset;
uniform float uSelfLightReach;
varying float vLanternReach;
