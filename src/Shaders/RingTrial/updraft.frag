uniform vec3 uColor;
uniform float uOpacity;

varying float vAlpha;
varying vec2 vUv;

#include <common>
#include <fog_pars_fragment>

void main() {
  float across = 1.0 - abs(vUv.x * 2.0 - 1.0);
  float along = sin(vUv.y * PI);
  float alpha = vAlpha * uOpacity * across * along * along;
  if (alpha < 0.003) discard;
  gl_FragColor = vec4(uColor, alpha);

  #include <fog_fragment>
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
