uniform vec3 uColor;
uniform float uOpacity;
varying vec2 vUv;
varying float vFlicker;

#include ../Chunks/glowFloor.glsl;

void main() {
  float reach = max(1.0 - length(vUv - 0.5) * 2.0, 0.0);
  float alpha = reach * reach * uOpacity * vFlicker;
  if (alpha < 0.003) discard;
  gl_FragColor = liftGlow(vec4(uColor * alpha, 1.0));
}
