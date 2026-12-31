uniform vec3 uColor;
uniform float uOpacity;
varying vec2 vUv;
varying float vFlicker;

#include ../Chunks/glowFloor.glsl;

void main() {
  float radius = length(vUv - 0.5) * 2.0;
  float falloff = exp(-radius * radius * 5.0) * (1.0 - radius);
  gl_FragColor = liftGlow(vec4(uColor * max(falloff, 0.0) * uOpacity * vFlicker, 1.0));
  #include <colorspace_fragment>
}
