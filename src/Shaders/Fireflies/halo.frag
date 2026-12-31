uniform vec3 uGlowColor;
uniform float uHaloIntensity;
varying vec2 vUv;
varying float vGlow;

#include ../Chunks/glowFloor.glsl;

void main() {
  float distance = length(vUv - 0.5) * 2.0;
  float falloff = exp(-distance * distance * 40.0) * 0.2 + exp(-distance * distance * 4.0) * 0.8;
  float glow = falloff * (1.0 - smoothstep(0.75, 1.0, distance)) * vGlow * uHaloIntensity;
  gl_FragColor = liftGlow(vec4(uGlowColor * glow, 1.0));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
