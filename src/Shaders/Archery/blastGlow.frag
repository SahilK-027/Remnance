uniform float uOpacity;
uniform vec3 uBody;

varying vec2 vUv;

#include ../Chunks/paint.glsl;

#include ../Chunks/glowFloor.glsl;

void main() {
  float radius = length(vUv - 0.5) * 2.0;
  if (radius > 1.0) discard;
  float alpha = pow(1.0 - radius, 2.6);
  gl_FragColor = liftGlow(vec4(paintColor(uBody), alpha * uOpacity));

  #include <colorspace_fragment>
}
