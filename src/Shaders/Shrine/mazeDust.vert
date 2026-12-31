attribute vec4 aFoot; // xyz where it starts, w near
attribute vec4 aDrift; // xy way it rolls, z size, w random
uniform float uSinkClock;
uniform float uRiseClock;
uniform float uRising;
varying vec2 vUv;
varying float vAge;
varying float vRandom;
varying float vShow;
void main() {
  float start = uRising > 0.5 ? aFoot.w * MAZE_RISE_SPREAD + 0.05 : (1.0 - aFoot.w) * MAZE_SINK_SPREAD + 0.2;
  float life = 1.7 + aDrift.w * 0.7;
  float clock = uRising > 0.5 ? uRiseClock : uSinkClock;
  vAge = (clock - start - aDrift.w * 0.45) / life;
  vRandom = aDrift.w;
  vUv = uv;
  if (vAge <= 0.0 || vAge >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float ease = 1.0 - pow(1.0 - vAge, 2.6);
  float size = aDrift.z * (0.45 + ease * 0.95);
  vec3 middle = aFoot.xyz + vec3(aDrift.x, 0.0, aDrift.y) * ease * 1.5;
  middle.y += size * 0.2 + ease * 0.25;
  vec4 view = modelViewMatrix * vec4(middle, 1.0);
  vShow = smoothstep(1.2, 3.5, -view.z);
  float turn = aDrift.w * 6.283 + vAge * (aDrift.w - 0.5) * 1.2;
  vec2 corner = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * position.xy;
  view.xy += corner * size * vec2(1.35, 0.6);
  gl_Position = projectionMatrix * view;
}
