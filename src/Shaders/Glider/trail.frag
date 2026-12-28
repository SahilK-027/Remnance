uniform vec3 uColor; // air tint, never white
uniform float uOpacity;
uniform float uAirScale; // night and weather damping

varying float vAlpha;
varying float vSide;
varying vec2 vAir;

#include <common>
#include <fog_pars_fragment>

float wisp(float centre, float reach) {
  float share = clamp(1.0 - abs(vSide - centre) / reach, 0.0, 1.0);
  return share * share;
}

void main() {
  float flown = vAir.x;
  float age = vAir.y;
  float bend = 0.17 * sin(flown * 1.7) + 0.07 * sin(flown * 4.1 + 1.3);
  float split = age * (0.3 + 0.06 * sin(flown * 2.3 + 0.6));
  float air = wisp(bend - split, 0.5) + 0.55 * wisp(bend + split, 0.32);

  float streaks = 0.5 + 0.3 * sin(flown * 1.1 + 2.0) + 0.2 * sin(flown * 3.7);
  air *= mix(1.0, smoothstep(0.25, 0.7, streaks), 0.35 + 0.65 * age);

  gl_FragColor = vec4(uColor, min(1.0, air) * vAlpha * uOpacity * uAirScale);

  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
