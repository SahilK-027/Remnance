uniform float uTime;

varying vec2 vUv;

#include ../Chunks/glowFloor.glsl;

void main() {
  float distance = length(vUv - 0.5) * 2.0;
  float ring = smoothstep(0.08, 0.0, abs(distance - 0.55 - 0.08 * sin(uTime * 1.4)));
  float alpha = (pow(max(0.0, 1.0 - distance), 2.2) * 0.45 + ring * 0.18) * (0.8 + 0.2 * sin(uTime * 2.0));
  gl_FragColor = liftGlow(vec4(1.0, 0.78, 0.3, alpha));
}
