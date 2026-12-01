uniform vec3 uGlowColor;
uniform float uHaloIntensity;
varying vec2 vUv;
varying float vGlow;

void main() {
  float distance = length(vUv - 0.5) * 2.0;
  float falloff = exp(-distance * distance * 14.0) * 0.6 + exp(-distance * distance * 3.5) * 0.4;
  float glow = falloff * (1.0 - smoothstep(0.75, 1.0, distance)) * vGlow * uHaloIntensity;
  gl_FragColor = vec4(uGlowColor * glow, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
