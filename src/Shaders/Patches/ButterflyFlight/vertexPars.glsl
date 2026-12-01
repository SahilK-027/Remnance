attribute vec4 aFlight;
attribute vec4 aWing;
attribute vec4 aFear;
attribute float aWingMask;
uniform float uTime;
uniform float uFlapAngle;
uniform float uScareHeight;
uniform float uScareDistance;
uniform vec3 uPlayerPosition;
uniform vec3 uWingColors[PALETTE_COUNT];
uniform vec3 uMarkColors[PALETTE_COUNT];
varying vec2 vWingUv;
varying vec3 vWingColor;
varying vec3 vMarkColor;
varying vec4 vPattern;

#include "../../Chunks/insect.glsl"

vec3 butterflyPath(float time, float sideTime, float radius, float vertical) {
  return vec3(
    sin(time) * radius + sin(time * 2.73) * radius * 0.25,
    sin(time * 1.3) * vertical + sin(time * 0.7) * vertical * 0.4,
    cos(sideTime) * radius * 0.7 + cos(time * 1.47) * radius * 0.2
  );
}

vec3 hslToRgb(vec3 hsl) {
  vec3 rgb = clamp(abs(mod(hsl.x * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
  return hsl.z + hsl.y * (rgb - 0.5) * (1.0 - abs(2.0 * hsl.z - 1.0));
}
