attribute vec4 aFoot;
attribute vec4 aDrift;
uniform float uSinkClock;
uniform float uRiseClock;
uniform float uRising;
uniform float uPixel;
varying float vGlow;
void main() {
  float start = uRising > 0.5 ? aFoot.w * MAZE_RISE_SPREAD - 0.1 : (1.0 - aFoot.w) * MAZE_SINK_SPREAD;
  float clock = uRising > 0.5 ? uRiseClock : uSinkClock;
  float age = (clock - start - aDrift.w * 0.9) / (1.0 + aDrift.w * 0.9);
  if (age <= 0.0 || age >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vGlow = 0.0; return; }
  vec3 spot = aFoot.xyz;
  spot.y += age * (0.7 + aDrift.z * 0.9);
  spot.xz += aDrift.xy * age * 0.35 + 0.06 * vec2(sin(age * 9.0 + aDrift.w * 40.0), cos(age * 7.0 + aDrift.w * 23.0));
  vec4 view = modelViewMatrix * vec4(spot, 1.0);
  gl_Position = projectionMatrix * view;
  gl_PointSize = clamp(uPixel * (0.02 + 0.025 * aDrift.w) / -view.z, 1.0, uPixel * 0.012);
  vGlow = smoothstep(0.0, 0.15, age) * pow(1.0 - age, 1.4);
}
