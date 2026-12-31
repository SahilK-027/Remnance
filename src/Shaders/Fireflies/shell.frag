uniform vec3 uGlowColor;
uniform float uShellSharpness;
uniform float uShellIntensity;
varying vec3 vViewNormal;
varying vec3 vViewPosition;
varying float vGlow;

#include ../Chunks/glowFloor.glsl;

void main() {
  float facing = abs(dot(normalize(vViewNormal), normalize(-vViewPosition)));
  float glow = pow(facing, uShellSharpness) * vGlow * uShellIntensity;
  gl_FragColor = liftGlow(vec4(uGlowColor * glow, 1.0));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
