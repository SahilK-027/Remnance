uniform float uTime;
uniform float uSolved;
uniform vec2 uHalf; // half extents of the grid
uniform float uMargin;
uniform vec3 uDormant;
uniform vec3 uCyan;
uniform vec3 uGold;
varying vec2 vPlane;

#include ../Chunks/glowFloor.glsl;

void main() {
  vec2 outside = abs(vPlane) - uHalf;
  float reach = length(max(outside, 0.0)) + min(max(outside.x, outside.y), 0.0);
  if (reach < 0.0) discard;
  float halo = smoothstep(uMargin, 0.0, reach);
  halo *= halo;
  float flow = 0.5 + 0.5 * sin(reach * 2.4 - uTime * 1.2);
  float rim = smoothstep(0.4, 0.0, reach);
  float breathe = 0.85 + 0.15 * sin(uTime * 1.3);
  float entrance = smoothstep(-0.5, 1.2, vPlane.y - uHalf.y + 0.6);
  float far = smoothstep(-0.5, 1.2, -vPlane.y - uHalf.y + 0.6);
  vec3 color = mix(uDormant, uCyan, entrance);
  color = mix(color, uGold, far);
  color = mix(color, mix(uCyan, uGold, 0.5), uSolved * 0.45);
  float alpha = (halo * (0.12 + 0.16 * flow) + rim * 0.22) * breathe * (1.0 - 0.4 * uSolved);
  gl_FragColor = liftGlow(vec4(color * (0.8 + rim * 0.8), alpha));
  #include <colorspace_fragment>
}
