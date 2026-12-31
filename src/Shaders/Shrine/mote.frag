uniform vec3 uColor;
varying float vTwinkle;

#include ../Chunks/glowFloor.glsl;

void main() {
  float radius = length(gl_PointCoord - 0.5) * 2.0;
  if (radius > 1.0) discard;
  float core = smoothstep(0.45, 0.0, radius);
  float halo = (1.0 - radius) * (1.0 - radius);
  float alpha = (core + halo * 0.5) * (0.25 + 0.75 * vTwinkle);
  gl_FragColor = liftGlow(vec4(uColor * (1.0 + core * vTwinkle), alpha * 0.85));
  #include <colorspace_fragment>
}
