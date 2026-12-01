attribute vec4 aFlight;
attribute vec4 aGlow;
attribute vec4 aFear;
uniform float uTime;
uniform float uFade;
uniform vec3 uPlayerPosition;
uniform float uScareHeight;
uniform float uScareDistance;
uniform float uEmber;
uniform float uFlashRise;
uniform float uFlashHold;
uniform float uFlashFall;

#include "../Chunks/insect.glsl"

vec3 fireflyPath(float time, float radius, float vertical) {
  float wander = time + 1.9 * sin(time * 0.5);
  return vec3(
    sin(wander) * radius + sin(wander * 2.3) * radius * 0.3,
    sin(wander * 0.9) * vertical + sin(wander * 2.7) * vertical * 0.3,
    cos(wander * 0.83) * radius + cos(wander * 1.9) * radius * 0.25
  );
}

void fireflyMotion(out vec3 offset, out float yaw) {
  float time = uTime * aFlight.y + aFlight.x;
  offset = fireflyPath(time, aFlight.z, aFlight.w);
  vec3 ahead = fireflyPath(time + 0.05, aFlight.z, aFlight.w);
  yaw = atan(ahead.x - offset.x, ahead.z - offset.z);
  vec2 flee = fleeDirection(instanceMatrix[3].xz, uPlayerPosition.xz, aFlight.x) * aFear.x * uScareDistance;
  offset += vec3(flee.x, aFear.x * uScareHeight, flee.y);
}

float fireflyGlow() {
  float moment = mod(uTime + aGlow.z, aGlow.y);
  float flash = smoothstep(0.0, uFlashRise, moment)
    * (1.0 - smoothstep(uFlashRise + uFlashHold, uFlashRise + uFlashHold + uFlashFall, moment));
  return mix(uEmber, 1.0, flash) * aGlow.w * uFade;
}
