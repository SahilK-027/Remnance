uniform vec3 uColor; // air tint, never white
uniform float uOpacity;
uniform float uAirScale; // night and weather damping

varying float vAlpha;
varying float vSide;

#include <common>
#include <fog_pars_fragment>

void main() {
  float soft = smoothstep(0.0, 0.6, 1.0 - abs(vSide));
  gl_FragColor = vec4(uColor, vAlpha * soft * uOpacity * uAirScale);

  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
