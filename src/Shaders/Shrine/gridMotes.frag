uniform float uSolved;
uniform vec3 uDormant;
uniform vec3 uCyan;
uniform vec3 uGold;

varying float vAlpha;
varying float vTwinkle;
varying float vRise;

#include ../Chunks/glowFloor.glsl;

void main() {
  float soft = smoothstep(0.5, 0.12, length(gl_PointCoord - 0.5));
  vec3 color = mix(mix(uDormant, uCyan, vRise), uGold, uSolved);
  float alpha = soft * vAlpha * vTwinkle * 0.9;
  gl_FragColor = liftGlow(vec4(color * 1.5, alpha));
}
