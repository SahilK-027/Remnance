varying vec4 vColor;

#include <common>
#include <fog_pars_fragment>

void main() {
  gl_FragColor = vColor;

  #include <fog_fragment>
}
