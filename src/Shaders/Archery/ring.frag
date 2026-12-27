uniform float uProgress;
uniform vec3 uColor;
uniform float uOpacity;

varying vec2 vUv;

void main() {
  float radius = length(vUv - 0.5) * 2.0;
  float band = 0.22 * (1.0 - uProgress * 0.5);
  float ring = smoothstep(band, 0.0, abs(radius - uProgress));
  float alpha = ring * (1.0 - uProgress) * uOpacity;
  if (alpha <= 0.003) discard;
  gl_FragColor = vec4(uColor, alpha);

  #include <colorspace_fragment>
}
