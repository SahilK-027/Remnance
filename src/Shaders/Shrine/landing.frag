uniform float uTime;
uniform vec3 uColor;
varying vec2 vUv;

void main() {
  float radius = length(vUv - 0.5) * 2.0;
  float breathe = 0.85 + 0.15 * sin(uTime * 0.8);
  float centre = exp(-radius * radius * 3.0);
  float rim = smoothstep(0.03, 0.0, abs(radius - 0.94));
  float glow = 0.05 + centre * 0.14 * breathe + rim * 0.25;
  gl_FragColor = vec4(uColor * glow, 1.0);
  #include <colorspace_fragment>
}
