uniform float uTime;
uniform vec3 uColor;
uniform float uOpacity;
varying vec2 vUv;
varying vec3 vWorld;

#include ../Chunks/glowFloor.glsl;

void main() {
  float phase = fract(dot(floor(vWorld.xz), vec2(0.37, 0.71))) * 100.0;
  float flicker = 1.0 + 0.07 * sin(uTime * 6.3 + phase) + 0.05 * sin(uTime * 14.7 + phase * 1.7);
  float radius = length(vUv - 0.5) * 2.0;
  float falloff = exp(-radius * radius * 5.0) * (1.0 - radius);
  gl_FragColor = liftGlow(vec4(uColor * max(falloff, 0.0) * uOpacity * flicker, 1.0));
  #include <colorspace_fragment>
}
