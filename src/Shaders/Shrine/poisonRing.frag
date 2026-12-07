uniform vec3 uRim;
varying vec2 vUv;
varying float vRing;

void main() {
  float radius = length(vUv - 0.5) * 2.0;
  float band = 1.0 - smoothstep(0.0, 0.12 + 0.1 * vRing, abs(radius - 0.8));
  float alpha = band * (1.0 - vRing) * 0.55;
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(uRim, alpha);
  #include <colorspace_fragment>
}
