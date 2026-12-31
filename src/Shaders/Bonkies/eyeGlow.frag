uniform vec3 uWideColor;
uniform vec3 uCoreColor;
varying vec2 vCorner;
varying float vPower;

#include ../Chunks/glowFloor.glsl;

void main() {
  float near = max(0.0, 1.0 - length(vCorner));
  float wide = near * near * near;
  float core = wide * wide;
  gl_FragColor = liftGlow(vec4((uWideColor * wide * 0.2 + uCoreColor * core * 0.5) * vPower, 1.0));

  #include <colorspace_fragment>
}
