uniform vec3 uColor; // air tint, never white
uniform float uOpacity;
uniform float uAirScale; // night and weather damping

varying float vAlpha;
varying float vAcross;

#include <common>
#include <fog_pars_fragment>

void main() {
  float body = smoothstep(0.0, 0.8, vAcross) * (1.0 - smoothstep(0.84, 1.0, vAcross));
  float wisps = 0.72 + 0.28 * sin(vAcross * 30.0);
  gl_FragColor = vec4(uColor, vAlpha * body * wisps * uOpacity * uAirScale);

  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
