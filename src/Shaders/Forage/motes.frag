uniform vec3 uColor;

varying float vAlpha;
varying float vSeed;

#include ../Chunks/glowFloor.glsl;

void main() {
  vec2 offset = gl_PointCoord - 0.5;
  float core = smoothstep(0.5, 0.0, length(offset));
  float star = max(0.0, 1.0 - abs(offset.x) * 14.0) * max(0.0, 1.0 - abs(offset.y) * 3.0)
    + max(0.0, 1.0 - abs(offset.y) * 14.0) * max(0.0, 1.0 - abs(offset.x) * 3.0);
  float alpha = (core * core + star * 0.6) * vAlpha;
  if (alpha < 0.01) discard;
  gl_FragColor = liftGlow(vec4(mix(uColor, vec3(1.0, 0.97, 0.85), core * core), alpha));
}
